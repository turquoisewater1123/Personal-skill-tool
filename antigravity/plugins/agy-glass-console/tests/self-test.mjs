import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { LocalTelemetryStore, resolveModelSpec, sanitizePath } from '../src/telemetry.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function stripCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '');
}

test('resolveModelSpec maps known models and fallback cleanly', () => {
  const neon = resolveModelSpec('gemini-4-neon-medium');
  assert.equal(neon.displayName, 'Gemini 4 Neon (Medium)');
  assert.equal(neon.compactionBudget, 512_000);
  assert.equal(neon.nativeLimit, 1_048_576);

  const hydro = resolveModelSpec('gemini-4-hydrogen-tiered-high');
  assert.equal(hydro.displayName, 'Gemini 4 Hydrogen (Tiered High)');
  assert.equal(hydro.compactionBudget, 512_000);

  const opus = resolveModelSpec('claude-opus-4-6-thinking');
  assert.equal(opus.displayName, 'Claude Opus 4.6 Thinking');
  assert.equal(opus.nativeLimit, 200_000);

  const opus55 = resolveModelSpec('claude-opus-5-5-medium');
  assert.equal(opus55.displayName, 'Claude Opus 5.5 (Medium)');
  assert.equal(opus55.family, 'claude-opus-5.5');
  assert.equal(opus55.compactionBudget, 768_000);
});

test('sanitizePath strips HOME directory and truncates deep paths', () => {
  const home = os.homedir();
  const sample = path.join(home, 'a', 'b', 'c', 'd', 'e', 'secret.ts');
  const sanitized = sanitizePath(sample);
  assert.ok(sanitized.startsWith('~/'), `Expected ~/ prefix, got ${sanitized}`);
  assert.ok(!sanitized.includes(home), 'Sanitized path must not expose raw HOME path');
  assert.ok(sanitized.endsWith('d/e/secret.ts'));
});

test('LocalTelemetryStore parses incremental JSONL appends and CHECKPOINT peak calibration', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-glass-self-test-'));
  try {
    const convId = '11111111-2222-3333-4444-555555555555';
    const logsDir = path.join(tmpDir, 'brain', convId, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const tp = path.join(logsDir, 'transcript.jsonl');

    const turn1 = {
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      model: 'gemini-4-neon-medium',
      input_tokens: 12000,
      cache_read_tokens: 80000,
      output_tokens: 300,
      created_at: '2026-12-08T09:00:00Z',
    };
    const cp = {
      step_index: 2,
      type: 'CHECKPOINT',
      created_at: '2026-12-08T09:00:05Z',
      content: '# Resuming from a compaction',
    };
    fs.writeFileSync(tp, JSON.stringify(turn1) + '\n' + JSON.stringify(cp) + '\n', 'utf8');

    const store = new LocalTelemetryStore(tmpDir);
    const first = store.getTelemetry(convId);
    assert.equal(first.session.compactionCount, 1);
    assert.equal(first.model.compactionBudget, 92_000);
    assert.equal(first.model.budgetSource, 'observed');
    // Immediately after CHECKPOINT (before next PLANNER_RESPONSE), context drops instead of staying at 92K
    assert.ok(first.context.totalContextTokens < 92_000, 'trailing CHECKPOINT must drop context tokens immediately');

    // Append turn 2 with a real file tool call and verify incremental offset pick-up
    const secretFile = path.join(tmpDir, 'notes.md');
    fs.writeFileSync(secretFile, 'demo', 'utf8');
    const turn2 = {
      step_index: 3,
      type: 'PLANNER_RESPONSE',
      model: 'gemini-4-neon-medium',
      input_tokens: 4000,
      cache_read_tokens: 16000,
      output_tokens: 240,
      created_at: '2026-12-08T09:00:10Z',
      tool_calls: [{ name: 'read_file', args: { Path: JSON.stringify(secretFile) } }],
    };
    const generic = {
      step_index: 4,
      type: 'GENERIC',
      created_at: '2026-12-08T09:00:12Z',
      content: 'x'.repeat(800),
    };
    fs.appendFileSync(tp, JSON.stringify(turn2) + '\n' + JSON.stringify(generic) + '\n', 'utf8');

    const second = store.getTelemetry(convId);
    assert.equal(second.session.plannerTurnCount, 2);
    assert.equal(second.context.totalContextTokens, 20_000);
    assert.equal(second.cache.lastTurnHitRate, 80);
    assert.equal(second.topHeavyItems[0].kind, 'file');
    assert.equal(second.topHeavyItems[0].label, 'notes.md');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Anti-flicker invariants hold across styles.css, app.js, and bundled dist/app.html', () => {
  const css = stripCssComments(fs.readFileSync(path.join(ROOT, 'src/ui/styles.css'), 'utf8'));
  const js = fs.readFileSync(path.join(ROOT, 'src/ui/app.js'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'dist/app.html'), 'utf8');
  const styleBlockMatch = html.match(/<style>([\s\S]*?)<\/style>/);
  assert.ok(styleBlockMatch, 'dist/app.html must inline <style>');
  const bundledCss = stripCssComments(styleBlockMatch[1]);

  assert.equal(/backdrop-filter/i.test(css), false, 'styles.css must not use backdrop-filter');
  assert.equal(/backdrop-filter/i.test(bundledCss), false, 'dist/app.html CSS must not use backdrop-filter');
  assert.equal(/background-attachment\s*:\s*fixed/i.test(css), false, 'must avoid background-attachment: fixed');
  assert.equal(/position\s*:\s*sticky/i.test(css), false, 'must avoid position: sticky inside sandbox iframe');
  assert.equal(/@keyframes\s+breathGlow/i.test(css), false, 'must avoid infinite breathGlow keyframes');

  assert.ok(js.includes('autoResize: false'), 'app.js must explicitly disable ext-apps autoResize');
  assert.ok(html.includes('autoResize:!1'), 'dist/app.html must bundle autoResize:!1');
  assert.ok(js.includes('computeTelemetrySignature'), 'app.js must diff telemetry before DOM writes');
  assert.equal(/setInterval\s*\(/.test(js), false, 'app.js must not run background setInterval polling');
  assert.equal(/sendSizeChanged\s*\(/.test(js), false, 'app.js must not call sendSizeChanged');
  assert.equal(/@keyframes\b/i.test(css), false, 'styles.css must not define CSS keyframe animations');
});

test('Real local ~/.gemini/antigravity telemetry warm read stays under 25ms', () => {
  const store = new LocalTelemetryStore();
  store.getTelemetry(); // warm
  const t0 = performance.now();
  const tel = store.getTelemetry();
  const warmMs = performance.now() - t0;
  assert.ok(warmMs < 25, `Warm telemetry read took ${warmMs.toFixed(2)} ms (>= 25 ms)`);
  assert.ok(Array.isArray(tel.chips) && tel.chips.length === 4);
});

test('MCP stdio server enforces visibility:["app"] and returns valid open_glass_console result', async () => {
  const serverPath = path.join(ROOT, 'bin/agy-glass-server.mjs');
  const child = spawn(process.execPath, ['--experimental-sqlite', '--no-warnings', serverPath], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let buf = '';
  const pending = new Map();
  child.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id != null && pending.has(msg.id)) {
          pending.get(msg.id)(msg);
          pending.delete(msg.id);
        }
      } catch {
        // ignore
      }
    }
  });

  const rpc = (id, method, params = {}) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout on ${method}`)), 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });

  try {
    const init = await rpc(1, 'initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'self-test', version: '1.0.0' },
    });
    assert.ok(init?.result?.capabilities?.tools);
    assert.ok(init?.result?.capabilities?.resources);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} }) + '\n');

    const tools = (await rpc(2, 'tools/list')).result.tools;
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    assert.deepEqual(byName.glass_list_sessions._meta.ui.visibility, ['app']);
    assert.deepEqual(byName.glass_get_telemetry._meta.ui.visibility, ['app']);
    assert.equal(byName.open_glass_console._meta.ui.resourceUri, 'ui://agy-glass-console/app.html');
    assert.deepEqual(
      byName.open_glass_console._meta['com.google.antigravity/ui'].entrypoints.map((e) => e.type).sort(),
      ['aux_pane', 'global'],
    );

    const openRes = await rpc(3, 'tools/call', { name: 'open_glass_console', arguments: {} });
    assert.ok(openRes?.result?.structuredContent?.model?.displayName);
    const listRes = await rpc(4, 'tools/call', { name: 'glass_list_sessions', arguments: { limit: 5 } });
    assert.ok(Array.isArray(listRes?.result?.structuredContent?.sessions));
  } finally {
    child.kill();
  }
});

test('LocalTelemetryStore tracks multi-model usage mix and cold switch cache misses', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-glass-model-mix-'));
  try {
    const convId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const logsDir = path.join(tmpDir, 'brain', convId, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const tp = path.join(logsDir, 'transcript.jsonl');

    const turns = [
      {
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 2180,
        cache_read_tokens: 249302,
        output_tokens: 550,
        created_at: '2026-12-10T10:00:00Z',
      },
      {
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-hydrogen-high',
        input_tokens: 209147,
        cache_read_tokens: 0,
        output_tokens: 213,
        created_at: '2026-12-10T10:00:10Z',
      },
      {
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-hydrogen-high',
        input_tokens: 2285,
        cache_read_tokens: 207098,
        output_tokens: 68,
        created_at: '2026-12-10T10:00:20Z',
      },
      {
        step_index: 4,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 4773,
        cache_read_tokens: 251356,
        output_tokens: 828,
        created_at: '2026-12-10T10:00:30Z',
      },
      {
        step_index: 5,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-hydrogen-high',
        input_tokens: 2049,
        cache_read_tokens: 213491,
        output_tokens: 679,
        created_at: '2026-12-10T10:00:40Z',
      },
    ];
    fs.writeFileSync(tp, turns.map((t) => JSON.stringify(t)).join('\n') + '\n', 'utf8');

    const store = new LocalTelemetryStore(tmpDir);
    const tel = store.getTelemetry(convId);

    assert.equal(tel.modelUsage.distinctModelCount, 2);
    assert.equal(tel.modelUsage.switchCount, 3);
    assert.equal(tel.modelUsage.coldSwitchCount, 1);
    assert.equal(tel.modelUsage.coldSwitchFreshTokens, 209147);

    assert.equal(tel.modelUsage.models.length, 2);
    const hydro = tel.modelUsage.models[0];
    const neon = tel.modelUsage.models[1];
    assert.equal(hydro.rawId, 'gemini-4-hydrogen-high');
    assert.equal(hydro.turns, 3);
    assert.equal(hydro.isLatest, true);
    assert.equal(hydro.avgHitRate, 66.3);
    assert.equal(neon.rawId, 'gemini-4-neon-high');
    assert.equal(neon.turns, 2);
    assert.equal(neon.isLatest, false);
    assert.equal(neon.avgHitRate, 98.6);

    assert.equal(tel.trend[0].isModelSwitch, false);
    assert.equal(tel.trend[1].isModelSwitch, true);
    assert.equal(tel.trend[1].isColdSwitchMiss, true);
    assert.equal(tel.trend[2].isModelSwitch, false);
    assert.equal(tel.trend[3].isModelSwitch, true);
    assert.equal(tel.trend[3].isColdSwitchMiss, false);
    assert.equal(tel.trend[4].isModelSwitch, true);
    assert.equal(tel.trend[4].isColdSwitchMiss, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('LocalTelemetryStore extracts planner/executor rounds, plans, actions, and subagents', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-glass-orch-'));
  try {
    const convId = 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff';
    const subConvId = 'cccccccc-dddd-eeee-ffff-000000000001';
    const logsDir = path.join(tmpDir, 'brain', convId, '.system_generated', 'logs');
    const subLogsDir = path.join(tmpDir, 'brain', subConvId, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    fs.mkdirSync(subLogsDir, { recursive: true });
    const tp = path.join(logsDir, 'transcript.jsonl');
    const subTp = path.join(subLogsDir, 'transcript.jsonl');

    const entries = [
      {
        step_index: 1,
        type: 'USER_INPUT',
        created_at: '2026-12-11T01:40:00Z',
        content: '<USER_REQUEST>\n加一个主脑与分派追踪板块\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>',
      },
      {
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 2000,
        cache_read_tokens: 98000,
        output_tokens: 300,
        created_at: '2026-12-11T01:40:02Z',
        tool_calls: [
          {
            name: 'exit_plan_mode',
            args: {
              plan: '为 Agy Glass Console 新增主脑与分派追踪面板。\n1. 扩展 telemetry.mjs 解析每轮分派。\n2. 更新前端面板并跑真浏览器自检。\nRe-plan if: test fails',
            },
          },
        ],
      },
      {
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-hydrogen-high',
        input_tokens: 90000,
        cache_read_tokens: 0,
        output_tokens: 240,
        created_at: '2026-12-11T01:40:08Z',
        tool_calls: [
          {
            name: 'edit_file',
            args: { Path: '/tmp/agy-glass-console/src/telemetry.mjs' },
          },
          {
            name: 'run_command',
            args: { toolSummary: 'Build UI and run strict tests' },
          },
          {
            name: 'invoke_subagent',
            args: { TypeName: 'browser', Model: 'flash', Role: 'Visual QA Inspector' },
          },
        ],
      },
      {
        step_index: 3.5,
        type: 'GENERIC',
        content: `Created the following subagent:\n{\n  "conversationId": "${subConvId}",\n  "logAbsoluteUri": "file:///tmp/sub.jsonl"\n}`,
      },
      {
        step_index: 4,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-hydrogen-high',
        input_tokens: 2100,
        cache_read_tokens: 92000,
        output_tokens: 80,
        created_at: '2026-12-11T01:40:15Z',
        tool_calls: [{ name: 'enter_plan_mode', args: { reason: 'review' } }],
      },
      {
        step_index: 5,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 1500,
        cache_read_tokens: 100000,
        output_tokens: 150,
        created_at: '2026-12-11T01:40:22Z',
      },
      {
        step_index: 6,
        type: 'USER_INPUT',
        created_at: '2026-12-11T01:41:00Z',
        content:
          '<USER_REQUEST>\nAttached context: @[MCP App: open_glass_console (agy-glass-console_agy-glass-console)]\n@[Quote] 这个好使吗\n</USER_REQUEST>',
      },
      {
        step_index: 7,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 1200,
        cache_read_tokens: 102000,
        output_tokens: 120,
        created_at: '2026-12-11T01:41:04Z',
        tool_calls: [{ name: 'run_command', args: { CommandLine: 'ls -la' } }],
      },
      {
        step_index: 8,
        type: 'USER_INPUT',
        created_at: '2026-12-11T01:42:00Z',
        content: '<USER_REQUEST>\n收到\n</USER_REQUEST>',
      },
      {
        step_index: 9,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 800,
        cache_read_tokens: 103000,
        output_tokens: 60,
        created_at: '2026-12-11T01:42:02Z',
      },
    ];
    fs.writeFileSync(tp, entries.map((e) => JSON.stringify(e)).join('\n') + '\n', 'utf8');
    fs.writeFileSync(
      subTp,
      [
        {
          step_index: 1,
          type: 'PLANNER_RESPONSE',
          model: 'gemini-4-hydrogen-tiered-high',
          input_tokens: 10000,
          cache_read_tokens: 0,
        },
        {
          step_index: 2,
          type: 'PLANNER_RESPONSE',
          model: 'gemini-4-hydrogen-tiered-high',
          input_tokens: 2000,
          cache_read_tokens: 18000,
        },
      ]
        .map((e) => JSON.stringify(e))
        .join('\n') + '\n',
      'utf8',
    );

    const store = new LocalTelemetryStore(tmpDir);
    const tel = store.getTelemetry(convId);

    assert.equal(tel.orchestration.totalRounds, 3);
    assert.equal(tel.orchestration.dispatchedRoundCount, 1);
    assert.equal(tel.orchestration.recentRounds.length, 3);
    assert.equal(tel.orchestration.recentRounds[0].kind, 'direct');
    assert.equal(tel.orchestration.recentRounds[0].userPromptPreview, '收到');
    assert.equal(tel.orchestration.recentRounds[0].plannerTask, '纯文本问答回复（无工具调用）');
    assert.equal(tel.orchestration.recentRounds[1].userPromptPreview, '这个好使吗');
    assert.ok(tel.orchestration.recentRounds[1].plannerTask.includes('跑 1 次终端命令'));

    const dispatched = tel.orchestration.dispatchedRounds[0];
    assert.equal(dispatched.kind, 'orchestrated');
    assert.equal(dispatched.userPromptPreview, '加一个主脑与分派追踪板块');
    assert.equal(dispatched.planner.modelRaw, 'gemini-4-neon-high');
    assert.equal(dispatched.planner.turns, 2);
    assert.equal(dispatched.executor.modelRaw, 'gemini-4-hydrogen-high');
    assert.equal(dispatched.executor.turns, 2);
    assert.equal(dispatched.executor.coldMissCount, 1);
    assert.equal(dispatched.plannerTask, '方案规划、调度与复核');
    assert.ok(dispatched.executorTask.includes('telemetry.mjs'));
    assert.ok(dispatched.executorTask.includes('构建'));
    assert.ok(!dispatched.executorTask.includes(os.homedir()));
    assert.equal(dispatched.planSummary, '为 Agy Glass Console 新增主脑与分派追踪面板。');
    assert.deepEqual(dispatched.modifiedFiles, ['telemetry.mjs']);
    assert.deepEqual(dispatched.commandSummaries, ['Build UI and run strict tests']);
    assert.equal(dispatched.subagents.length, 1);
    assert.equal(dispatched.subagents[0].typeName, 'browser');
    assert.equal(dispatched.subagents[0].model, 'flash');
    assert.equal(dispatched.subagents[0].role, 'Visual QA Inspector');
    assert.equal(dispatched.subagents[0].conversationId, subConvId);
    assert.equal(dispatched.subagents[0].actualModelRaw, 'gemini-4-hydrogen-tiered-high');
    assert.equal(dispatched.subagents[0].actualModelDisplay, 'Gemini 4 Hydrogen (Tiered High)');
    assert.equal(dispatched.subagents[0].turns, 2);
    assert.equal(dispatched.subagents[0].avgHitRate, 60);

    assert.deepEqual(
      tel.chips.map((c) => c.id),
      ['health_checkup', 'compact_with_summary', 'session_handoff', 'top_cost_files'],
    );
    assert.deepEqual(
      tel.chips.map((c) => c.title),
      ['上下文体检', '一键压缩', '会话交接单', '高耗文件瘦身'],
    );
    const handoffChip = tel.chips.find((c) => c.id === 'session_handoff');
    assert.ok(handoffChip?.text.includes('按需轻量只读核验'));
    assert.ok(handoffChip?.text.includes('新会话首步启动动作'));
    assert.ok(handoffChip?.text.includes('````markdown'));
    assert.ok(!handoffChip?.text.includes('bbbbbbbb'));

    for (const cid of ['health_checkup', 'top_cost_files']) {
      const chip = tel.chips.find((c) => c.id === cid);
      assert.ok(chip?.text.includes('会话防串味自检'), `${cid} must include self-check guard`);
      assert.ok(chip?.text.includes(convId), `${cid} must include full conversationId`);
      assert.ok(chip?.text.includes('LocalTelemetryStore'), `${cid} must include fallback command`);
      assert.ok(!chip?.text.includes(os.homedir()), `${cid} must not embed raw HOME path`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('listSessions defeats lagged SQLite step_count/mtime and UI tracks lastModifiedMs & unpinning', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-glass-sqlite-lag-'));
  try {
    const convA = '11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    const convB = '22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    for (const id of [convA, convB]) {
      fs.mkdirSync(path.join(tmpDir, 'brain', id, '.system_generated', 'logs'), {
        recursive: true,
      });
    }

    const dbPath = path.join(tmpDir, 'conversation_summaries.db');
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE conversation_summaries (
        conversation_id TEXT PRIMARY KEY,
        title TEXT,
        step_count INTEGER,
        last_modified_time TEXT,
        workspace_uris TEXT,
        status TEXT,
        project_id TEXT,
        nesting_depth INTEGER
      );
    `);
    const insert = db.prepare(`
      INSERT INTO conversation_summaries (
        conversation_id, title, step_count, last_modified_time, workspace_uris, status, project_id, nesting_depth
      ) VALUES (?, ?, ?, ?, '[]', 'active', 'proj', 0)
    `);
    insert.run(convA, 'Session A', 1, '2026-12-11T08:00:00.000Z');
    insert.run(convB, 'Session B', 10, '2026-12-11T08:05:00.000Z');
    db.close();

    const tpB = path.join(tmpDir, 'brain', convB, '.system_generated', 'logs', 'transcript.jsonl');
    fs.writeFileSync(
      tpB,
      JSON.stringify({ step_index: 1, type: 'USER_INPUT', content: '<USER_REQUEST>B</USER_REQUEST>' }) + '\n',
      'utf8',
    );
    const tB = new Date('2026-12-11T08:05:00.000Z');
    fs.utimesSync(tpB, tB, tB);

    const tpA = path.join(tmpDir, 'brain', convA, '.system_generated', 'logs', 'transcript.jsonl');
    fs.writeFileSync(
      tpA,
      [
        { step_index: 1, type: 'USER_INPUT', content: '<USER_REQUEST>A1</USER_REQUEST>' },
        { step_index: 2, type: 'PLANNER_RESPONSE', model: 'gemini-4-neon-high', input_tokens: 1000, cache_read_tokens: 0 },
        { step_index: 3, type: 'PLANNER_RESPONSE', model: 'gemini-4-neon-high', input_tokens: 500, cache_read_tokens: 1000 },
      ]
        .map((x) => JSON.stringify(x))
        .join('\n') + '\n',
      'utf8',
    );
    const tA = new Date('2026-12-11T08:10:00.000Z');
    fs.utimesSync(tpA, tA, tA);

    const store = new LocalTelemetryStore(tmpDir);
    const sessions = store.listSessions(10);
    assert.equal(sessions[0].conversationId, convA);
    assert.equal(sessions[0].stepCount, 3);

    const uiJs = fs.readFileSync(path.join(ROOT, 'src/ui/app.js'), 'utf8');
    assert.ok(uiJs.includes('lastModifiedMs'));
    assert.ok(uiJs.includes('sessionPinBtn'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('LocalTelemetryStore binds to agy-focused-session.json instead of being hijacked by newer background session logs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-glass-focused-bind-'));
  try {
    const convFocused = 'aaaa1111-1111-4111-8111-111111111111';
    const convBgNewer = 'bbbb2222-2222-4222-8222-222222222222';
    for (const id of [convFocused, convBgNewer]) {
      fs.mkdirSync(path.join(tmpDir, 'brain', id, '.system_generated', 'logs'), { recursive: true });
    }
    const tpFocused = path.join(tmpDir, 'brain', convFocused, '.system_generated', 'logs', 'transcript.jsonl');
    const tpBgNewer = path.join(tmpDir, 'brain', convBgNewer, '.system_generated', 'logs', 'transcript.jsonl');

    fs.writeFileSync(
      tpFocused,
      JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', model: 'gemini-4-neon-medium', input_tokens: 3000, cache_read_tokens: 28000, output_tokens: 120, created_at: '2026-12-11T10:00:00Z' }) + '\n',
      'utf8',
    );
    const tOld = new Date('2026-12-11T10:00:00Z');
    fs.utimesSync(tpFocused, tOld, tOld);

    fs.writeFileSync(
      tpBgNewer,
      JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', model: 'gemini-4-hydrogen-high', input_tokens: 5000, cache_read_tokens: 140000, output_tokens: 300, created_at: '2026-12-11T10:05:00Z' }) + '\n',
      'utf8',
    );
    const tNew = new Date('2026-12-11T10:05:00Z');
    fs.utimesSync(tpBgNewer, tNew, tNew);

    const store = new LocalTelemetryStore(tmpDir);
    // Without focused-session file, falls back to newer mtime (convBgNewer)
    const fallbackTel = store.getTelemetry();
    assert.equal(fallbackTel.session.conversationId, convBgNewer);
    assert.equal(fallbackTel.session.selectionSource, 'recent-mtime');

    // With focused-session file pointing to convFocused, binds strictly to convFocused!
    const sidecarDir = path.join(tmpDir, 'sidecar_data');
    fs.mkdirSync(sidecarDir, { recursive: true });
    fs.writeFileSync(
      path.join(sidecarDir, 'agy-focused-session.json'),
      JSON.stringify({ conversationId: convFocused, isBlank: false, updatedAt: Date.now() }),
      'utf8',
    );

    const boundTel = store.getTelemetry();
    assert.equal(boundTel.session.conversationId, convFocused);
    assert.equal(boundTel.session.selectionSource, 'focused-window');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Observed compaction peaks stay isolated per model family and over-budget percentage is not clamped to 100%', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-glass-family-peak-'));
  try {
    const convId = 'cccc3333-3333-4333-8333-333333333333';
    const logsDir = path.join(tmpDir, 'brain', convId, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    const tp = path.join(logsDir, 'transcript.jsonl');

    // Gemini 4 Neon compacted at 506K, then conversation switched to Claude Opus 5.5 at 753.5K
    const entries = [
      {
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        model: 'gemini-4-neon-high',
        input_tokens: 6028,
        cache_read_tokens: 500000,
        output_tokens: 200,
        created_at: '2026-12-10T08:06:20Z',
      },
      {
        step_index: 2,
        type: 'CHECKPOINT',
        created_at: '2026-12-10T08:06:21Z',
      },
      {
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        model: 'claude-opus-5-5-high',
        input_tokens: 482,
        cache_read_tokens: 753044,
        output_tokens: 282,
        created_at: '2026-12-14T05:06:54Z',
      },
    ];
    fs.writeFileSync(tp, entries.map((e) => JSON.stringify(e)).join('\n') + '\n', 'utf8');

    const store = new LocalTelemetryStore(tmpDir);
    const opusTel = store.getTelemetry(convId);
    // Opus must use its own calibrated 768K budget, NOT Gemini's observed 506K peak
    assert.equal(opusTel.model.compactionBudget, 768_000);
    assert.equal(opusTel.model.budgetSource, 'calibrated');
    assert.equal(opusTel.context.compactionPercent, 98.1);

    // After Opus compacts at 757K and switches back to Gemini, Gemini must still use its own 506K observed peak
    fs.appendFileSync(
      tp,
      [
        { step_index: 4, type: 'CHECKPOINT', created_at: '2026-12-14T05:14:20Z' },
        {
          step_index: 5,
          type: 'PLANNER_RESPONSE',
          model: 'gemini-4-neon-high',
          input_tokens: 2000,
          cache_read_tokens: 550000,
          output_tokens: 200,
          created_at: '2026-12-14T05:16:00Z',
        },
      ]
        .map((e) => JSON.stringify(e))
        .join('\n') + '\n',
      'utf8',
    );
    const geminiOverTel = store.getTelemetry(convId);
    assert.equal(geminiOverTel.model.compactionBudget, 506_000);
    assert.equal(geminiOverTel.model.budgetSource, 'observed');
    // 552,000 / 506,000 = 109.1% (must NOT be silently clamped to 100%)
    assert.equal(geminiOverTel.context.compactionPercent, 109.1);
    assert.equal(geminiOverTel.context.tokensUntilCompaction, 0);

    // Verify UI never mounts a capsule or sends fake /compact on compact chip click
    const compactChip = geminiOverTel.chips.find((c) => c.id === 'compact_with_summary');
    assert.equal(compactChip?.action, 'compact');
    assert.equal(compactChip?.text, '', 'compact chip must carry empty text so no MCP capsule blocks /compact');
    const uiJs = fs.readFileSync(path.join(ROOT, 'src/ui/app.js'), 'utf8');
    assert.equal(uiJs.includes("text: '/compact'"), false, 'must not auto-send fake /compact via app.sendMessage');
    assert.ok(uiJs.includes("copyTextToClipboard('/compact')"), 'must copy pure /compact to clipboard');
    assert.ok(uiJs.includes('updateModelContext({ content: [] })'), 'must clear mounted capsules before /compact');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
