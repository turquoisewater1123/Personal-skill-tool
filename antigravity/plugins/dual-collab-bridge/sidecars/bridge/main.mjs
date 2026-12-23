/**
 * @fileoverview Antigravity 桌面端原生会话桥接 Sidecar 守护进程（v1.1.0）。
 *
 * 职责：
 * 1. 在 Antigravity Desktop 托管环境中运行，读取官方注入的 ANTIGRAVITY_LS_ADDRESS、
 *    ANTIGRAVITY_CSRF_TOKEN 与 ANTIGRAVITY_AGENTAPI_EXE；
 * 2. 在 ~/.gemini/antigravity/dual-collab-bridge.sock 暴露 0600 仅属主可访问的本地 UNIX Socket；
 * 3. 支持跨进程（如 Codex 桌面端/CLI）直接在指定 AGV 桌面项目下新建干净标题会话、
 *    同会话互斥多轮续聊、回读真实侧栏元数据与 transcript_full.jsonl 回复及自动归档。
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const BRIDGE_VERSION = '1.1.0';
const APP_DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity');
const BRAIN_DIR = path.join(APP_DATA_DIR, 'brain');
const SOCKET_PATH = path.join(APP_DATA_DIR, 'dual-collab-bridge.sock');
const POLL_INTERVAL_MS = 450;
const DEFAULT_TURN_TIMEOUT_MS = 15 * 60 * 1000;
const ABORTED_IDLE_MAX_POLLS = 14;

/** 同一桌面会话并发互斥锁集合，防止并发请求串话。 */
const activeConversations = new Set();

/**
 * 调用 Antigravity Language Server 的 ConversationService Connect HTTP+JSON 接口。
 *
 * @param {string} method ConversationService 方法名。
 * @param {Record<string, unknown>} payload 请求 JSON 体。
 * @returns {Promise<Record<string, any>>} 响应 JSON 对象。
 */
async function callConversationService(method, payload) {
  const lsAddr = (process.env.ANTIGRAVITY_LS_ADDRESS || '').trim();
  const csrf = (process.env.ANTIGRAVITY_CSRF_TOKEN || '').trim();
  if (!lsAddr || !csrf) {
    throw new Error('缺少 ANTIGRAVITY_LS_ADDRESS 或 ANTIGRAVITY_CSRF_TOKEN，当前未处于桌面 Sidecar 环境');
  }

  const resp = await fetch(`http://${lsAddr}/product.v1.ConversationService/${method}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Connect-Protocol-Version': '1',
      'x-antigravity-csrf-token': csrf,
    },
    body: JSON.stringify(payload),
  });

  const rawText = await resp.text();
  let parsed = {};
  if (rawText.trim()) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { raw: rawText };
    }
  }
  if (!resp.ok) {
    const code = String(parsed?.code || '').toLowerCase();
    const detail = parsed?.message || parsed?.error || rawText.slice(0, 400);
    const err = new Error(`ConversationService/${method} HTTP ${resp.status}: ${detail}`);
    err.httpStatus = resp.status;
    err.connectCode = code;
    throw err;
  }
  return parsed;
}

/**
 * 通过官方 agentapi --as-user 向已有桌面端会话追加用户消息。
 *
 * @param {object} opts 续聊参数。
 * @param {string} opts.conversationId 目标会话 UUID。
 * @param {string} opts.prompt 用户消息正文。
 * @param {string} opts.model 锁定的模型 ID。
 * @param {string} [opts.projectId] 所属项目 UUID。
 */
async function sendFollowupAsUser({ conversationId, prompt, model, projectId }) {
  const exe = (process.env.ANTIGRAVITY_AGENTAPI_EXE || '').trim();
  const file = exe || 'agentapi';
  const args = exe ? ['agentapi'] : [];
  args.push('send-message', '--as-user');
  if (model) {
    args.push(`--model=${model}`);
  }
  args.push(conversationId, prompt);

  const env = { ...process.env };
  if (projectId) {
    env.ANTIGRAVITY_PROJECT_ID = projectId;
  }

  await execFileAsync(file, args, {
    encoding: 'utf8',
    env,
    maxBuffer: 4 * 1024 * 1024,
  });
}

/**
 * 读取指定桌面会话当前的 transcript 日志列表与实际命中的日志路径。
 *
 * @param {string} conversationId 会话 UUID。
 * @returns {{entries: Array<Record<string, any>>, logPath: string}}
 */
function readTranscriptSnapshot(conversationId) {
  const logsDir = path.join(BRAIN_DIR, conversationId, '.system_generated', 'logs');
  const fullPath = path.join(logsDir, 'transcript_full.jsonl');
  const compactPath = path.join(logsDir, 'transcript.jsonl');
  const target = fs.existsSync(fullPath) ? fullPath : compactPath;
  if (!fs.existsSync(target)) {
    return { entries: [], logPath: fullPath };
  }

  const content = fs.readFileSync(target, 'utf8');
  const entries = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      entries.push(JSON.parse(trimmed));
    } catch {
      // 忽略正在刷盘的半行，后续轮询读取完整行
    }
  }
  return { entries, logPath: target };
}

/**
 * 计算日志中的当前最大 step_index。
 *
 * @param {string} conversationId 会话 UUID。
 * @returns {number} 当前最大 step_index（无日志时为 -1）。
 */
function getMaxStepIndex(conversationId) {
  const { entries } = readTranscriptSnapshot(conversationId);
  let maxStep = -1;
  for (const item of entries) {
    if (typeof item.step_index === 'number' && item.step_index > maxStep) {
      maxStep = item.step_index;
    }
  }
  return maxStep;
}

/**
 * 轮询等待目标桌面会话完成本轮推理，严格校验终态 PLANNER_RESPONSE 落盘后才返回。
 *
 * 竞态防护规则：
 * 1. 任何非 `RUN_STATE_IDLE` 状态（如 `RUN_STATE_RUNNING`、`RUN_STATE_CANCELLING`）立即清零连续空闲计数；
 * 2. 正常返回必须同时满足：连续 2 次 `RUN_STATE_IDLE` + 已出现 `step_index > preMaxStep` 的终态
 *    `PLANNER_RESPONSE`（`status === 'DONE'` 且无 `tool_calls`）；绝不把工具调用前的中间文本误当最终回复；
 * 3. 若已观测到 `sawRunning` 转回 `RUN_STATE_IDLE` 但连续等待超过 `ABORTED_IDLE_MAX_POLLS` 仍无终态回复，
 *    判定为回合异常中止并显式报错，避免返回空串或死等。
 *
 * @param {string} conversationId 会话 UUID。
 * @param {number} preMaxStep 投递消息前的最大 step_index。
 * @param {number} timeoutMs 最大等待毫秒数。
 */
async function waitForTurnCompletion(conversationId, preMaxStep, timeoutMs) {
  const deadline = Date.now() + (timeoutMs || DEFAULT_TURN_TIMEOUT_MS);
  let sawRunning = false;
  let consecutiveIdleWithFinal = 0;
  let consecutiveIdleWithoutFinalAfterRun = 0;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

    const convResp = await callConversationService('GetConversation', { conversationId });
    const conv = convResp?.conversation || convResp;
    const runState = conv?.state?.runState || '';

    if (runState !== 'RUN_STATE_IDLE') {
      if (runState === 'RUN_STATE_RUNNING') {
        sawRunning = true;
      }
      consecutiveIdleWithFinal = 0;
      consecutiveIdleWithoutFinalAfterRun = 0;
      continue;
    }

    const { entries, logPath } = readTranscriptSnapshot(conversationId);
    const newPlanners = entries.filter(
      (e) =>
        typeof e.step_index === 'number' &&
        e.step_index > preMaxStep &&
        e.type === 'PLANNER_RESPONSE' &&
        e.status === 'DONE'
    );
    const lastPlanner = newPlanners.length > 0 ? newPlanners[newPlanners.length - 1] : null;
    const hasFinalReplyStep = Boolean(
      lastPlanner &&
        (!Array.isArray(lastPlanner.tool_calls) || lastPlanner.tool_calls.length === 0) &&
        typeof lastPlanner.content === 'string'
    );

    if (hasFinalReplyStep) {
      consecutiveIdleWithFinal += 1;
      consecutiveIdleWithoutFinalAfterRun = 0;
      if (consecutiveIdleWithFinal < 2) {
        continue;
      }

      const freshInput = Number(lastPlanner.input_tokens || 0);
      const cacheRead = Number(lastPlanner.cache_read_tokens || 0);
      return {
        response: lastPlanner.content.trim(),
        usage: {
          input_tokens: freshInput + cacheRead,
          fresh_input_tokens: freshInput,
          cache_read_tokens: cacheRead,
          output_tokens: Number(lastPlanner.output_tokens || 0),
        },
        transcriptPath: logPath,
        conversation: conv,
      };
    }

    consecutiveIdleWithFinal = 0;
    if (sawRunning) {
      consecutiveIdleWithoutFinalAfterRun += 1;
      if (consecutiveIdleWithoutFinalAfterRun >= ABORTED_IDLE_MAX_POLLS) {
        throw new Error(`AGV 桌面会话 (${conversationId}) 已回到空闲态但未产出终态回复（可能被中止或触发配额错误）`);
      }
    }
  }

  throw new Error(`等待 AGV 桌面会话 (${conversationId}) 完成超时 (${timeoutMs}ms)`);
}

/**
 * 执行一轮创建或续聊桌面会话的完整互斥闭环，并回读确认真实侧栏元数据。
 *
 * @param {Record<string, any>} req 客户端请求对象。
 * @returns {Promise<Record<string, any>>} 执行结果。
 */
async function handleRunTurn(req) {
  const projectId = String(req.projectId || '').trim();
  let conversationId = String(req.conversationId || '').trim();
  const title = String(req.title || '').trim();
  const model = String(req.model || 'gemini-4-carbon-high').trim();
  const prompt = String(req.prompt || '').trim();
  const timeoutMs = Number(req.timeoutMs || DEFAULT_TURN_TIMEOUT_MS);

  if (!prompt) {
    throw new Error('prompt 不能为空');
  }

  let preMaxStep = -1;
  let lockId = '';

  try {
    if (conversationId) {
      if (activeConversations.has(conversationId)) {
        throw new Error(`目标 AGV 桌面会话 (${conversationId}) 已有并发请求正在执行，拒绝并发串话`);
      }
      activeConversations.add(conversationId);
      lockId = conversationId;

      const existingResp = await callConversationService('GetConversation', { conversationId });
      const existing = existingResp?.conversation || existingResp;
      const runState = existing?.state?.runState || '';
      if (runState === 'RUN_STATE_RUNNING' || runState === 'RUN_STATE_CANCELLING') {
        throw new Error(
          `目标 AGV 桌面会话 (${conversationId}) 正处于运行态 (${runState})，` +
            '禁止在同一同步调用链内反向套娃回调该会话；请直接在本轮返回结果，或使用 --ephemeral / --new-session。'
        );
      }
      if (existing?.annotations?.archived) {
        throw new Error(`目标 AGV 桌面会话 (${conversationId}) 已处于归档态，请传 --new-session 新建活跃会话`);
      }
      const existingProj = String(existing?.metadata?.projectId || '').trim();
      if (
        projectId &&
        existingProj &&
        existingProj !== 'outside-of-project' &&
        existingProj !== projectId
      ) {
        throw new Error(
          `目标 AGV 桌面会话 (${conversationId}) 隶属项目 ${existingProj}，与请求的目标项目 ${projectId} 不一致；请传 --new-session 切换项目会话`
        );
      }
      if (req.forceTitle && title && existing?.annotations?.title !== title) {
        await callConversationService('UpdateConversation', {
          conversationId,
          annotations: { title },
        });
      }
      preMaxStep = getMaxStepIndex(conversationId);
      await sendFollowupAsUser({ conversationId, prompt, model, projectId });
    } else {
      const createPayload = {
        model,
        tags: ['dual-agent-collab'],
        prompt: [{ text: prompt }],
      };
      if (projectId) {
        createPayload.projectId = projectId;
      }
      if (title) {
        createPayload.title = title;
      }
      const createdResp = await callConversationService('CreateConversation', createPayload);
      const created = createdResp?.conversation || createdResp;
      conversationId = String(created?.id || '').trim();
      if (!conversationId) {
        throw new Error('CreateConversation 未返回有效的 conversation.id');
      }
      activeConversations.add(conversationId);
      lockId = conversationId;
    }

    const turnResult = await waitForTurnCompletion(conversationId, preMaxStep, timeoutMs);
    const verifiedConv = turnResult.conversation || {};
    return {
      ok: true,
      backend: 'agv-desktop',
      conversation_id: conversationId,
      verified_project_id: verifiedConv?.metadata?.projectId || projectId,
      verified_title: verifiedConv?.annotations?.title || verifiedConv?.state?.summary || title,
      verified_archived: Boolean(verifiedConv?.annotations?.archived),
      response: turnResult.response,
      usage: turnResult.usage,
      transcript_path: turnResult.transcriptPath,
    };
  } finally {
    if (lockId) {
      activeConversations.delete(lockId);
    }
  }
}

/**
 * 分发单条 JSON Socket 请求。
 *
 * @param {Record<string, any>} req 请求参数。
 */
async function dispatchRequest(req) {
  const action = String(req?.action || '').trim();
  if (action === 'ping') {
    const lsReady = Boolean(
      (process.env.ANTIGRAVITY_LS_ADDRESS || '').trim() &&
        (process.env.ANTIGRAVITY_CSRF_TOKEN || '').trim()
    );
    return {
      ok: true,
      version: BRIDGE_VERSION,
      pid: process.pid,
      ls_address_present: lsReady,
    };
  }
  if (action === 'get_conversation') {
    try {
      const resp = await callConversationService('GetConversation', {
        conversationId: String(req.conversationId || '').trim(),
      });
      return { ok: true, found: true, conversation: resp?.conversation || resp };
    } catch (err) {
      if (err?.httpStatus === 404 || err?.connectCode === 'not_found') {
        return { ok: true, found: false, conversation: null };
      }
      throw err;
    }
  }
  if (action === 'update_conversation') {
    const resp = await callConversationService('UpdateConversation', {
      conversationId: String(req.conversationId || '').trim(),
      annotations: req.annotations || {},
    });
    return { ok: true, conversation: resp?.conversation || resp };
  }
  if (action === 'delete_conversation') {
    await callConversationService('DeleteConversation', {
      conversationId: String(req.conversationId || '').trim(),
    });
    return { ok: true };
  }
  if (action === 'run_turn') {
    return await handleRunTurn(req);
  }
  throw new Error(`未知 action: ${action}`);
}

/**
 * 探测已有 Socket 文件上的存活实例版本。
 *
 * @param {string} sockPath UNIX Socket 路径。
 * @returns {Promise<Record<string, any> | null>} 存活实例 ping 结果；无存活实例返回 null。
 */
function probeExistingSocket(sockPath) {
  return new Promise((resolve) => {
    if (!fs.existsSync(sockPath)) {
      resolve(null);
      return;
    }
    const client = net.createConnection(sockPath);
    let buf = '';
    const timer = setTimeout(() => {
      client.destroy();
      resolve(null);
    }, 700);
    client.on('connect', () => {
      client.write(JSON.stringify({ action: 'ping' }) + '\n');
    });
    client.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      if (buf.includes('\n')) {
        clearTimeout(timer);
        client.destroy();
        try {
          resolve(JSON.parse(buf.split('\n')[0]));
        } catch {
          resolve(null);
        }
      }
    });
    client.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
  });
}

async function startServer() {
  fs.mkdirSync(APP_DATA_DIR, { recursive: true });
  const existingPing = await probeExistingSocket(SOCKET_PATH);
  if (existingPing?.ok && existingPing?.version === BRIDGE_VERSION && existingPing?.ls_address_present) {
    // 已有同版本健康实例在线，避免抢占误删 Socket；保持静默待命直至被宿主终止
    console.log(`[dual-collab-bridge] healthy v${BRIDGE_VERSION} already running (pid=${existingPing.pid})`);
    setInterval(() => {}, 60 * 60 * 1000);
    return;
  }

  if (fs.existsSync(SOCKET_PATH)) {
    try {
      fs.unlinkSync(SOCKET_PATH);
    } catch {}
  }

  let boundInode = null;

  const server = net.createServer((conn) => {
    let buffer = '';
    let handled = false;
    conn.setEncoding('utf8');
    conn.on('error', () => {});
    conn.on('data', (chunk) => {
      if (handled) return;
      buffer += chunk;
      const nlIndex = buffer.indexOf('\n');
      if (nlIndex === -1) return;
      handled = true;
      conn.pause();
      const rawLine = buffer.slice(0, nlIndex).trim();

      (async () => {
        let reply;
        try {
          const req = rawLine ? JSON.parse(rawLine) : {};
          reply = await dispatchRequest(req);
        } catch (err) {
          reply = { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
        try {
          conn.end(JSON.stringify(reply) + '\n');
        } catch {}
      })();
    });
  });

  server.listen(SOCKET_PATH, () => {
    fs.chmodSync(SOCKET_PATH, 0o600);
    boundInode = fs.statSync(SOCKET_PATH).ino;
    console.log(`[dual-collab-bridge] v${BRIDGE_VERSION} listening on ${SOCKET_PATH} (pid=${process.pid})`);
  });

  const cleanup = () => {
    try {
      server.close();
      if (boundInode !== null && fs.existsSync(SOCKET_PATH)) {
        const curInode = fs.statSync(SOCKET_PATH).ino;
        if (curInode === boundInode) {
          fs.unlinkSync(SOCKET_PATH);
        }
      }
    } catch {}
    process.exit(0);
  };
  process.on('SIGTERM', cleanup);
  process.on('SIGINT', cleanup);
}

startServer().catch((err) => {
  console.error('[dual-collab-bridge] fatal:', err);
  process.exit(1);
});
