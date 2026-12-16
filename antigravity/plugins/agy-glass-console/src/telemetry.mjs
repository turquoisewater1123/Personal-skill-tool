import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const HOME_DIR = os.homedir();
const DEFAULT_GEMINI_DIR = path.join(HOME_DIR, '.gemini', 'antigravity');

// Known model context specs: native context window & Antigravity compaction budget.
// Locally observed CHECKPOINT compactions in ~/.gemini/antigravity/brain confirm:
// - gemini-3.8-flash-medium compacts at ~256K tokens (native 1M)
// - gemini-4-hydrogen / neon / carbon compact at ~506K–520K tokens (native 1M)
// - claude-opus-5-5-high compacts at ~756K–771K tokens (native 1M)
const MODEL_SPECS = [
  {
    match: /gemini-4-hydrogen/i,
    family: 'gemini-4-hydrogen',
    displayName: (raw) => formatGeminiName(raw, 'Gemini 4 Hydrogen'),
    nativeLimit: 1_048_576,
    compactionBudget: 512_000,
  },
  {
    match: /gemini-4-neon/i,
    family: 'gemini-4-neon',
    displayName: (raw) => formatGeminiName(raw, 'Gemini 4 Neon'),
    nativeLimit: 1_048_576,
    compactionBudget: 512_000,
  },
  {
    match: /gemini-4-carbon/i,
    family: 'gemini-4-carbon',
    displayName: (raw) => formatGeminiName(raw, 'Gemini 4 Carbon'),
    nativeLimit: 1_048_576,
    compactionBudget: 512_000,
  },
  {
    match: /gemini-3\.8-flash/i,
    family: 'gemini-3.8-flash',
    displayName: (raw) => formatGeminiName(raw, 'Gemini 3.8 Flash'),
    nativeLimit: 1_048_576,
    compactionBudget: 256_000,
  },
  {
    match: /gemini-2\.5-pro|gemini-3/i,
    family: 'gemini-pro',
    displayName: (raw) => formatGeminiName(raw, 'Gemini Pro'),
    nativeLimit: 1_000_000,
    compactionBudget: 256_000,
  },
  {
    match: /claude-opus-5[-.]5/i,
    family: 'claude-opus-5.5',
    displayName: (raw) => formatGeminiName(raw, 'Claude Opus 5.5'),
    nativeLimit: 1_000_000,
    compactionBudget: 768_000,
  },
  {
    match: /claude-sonnet-5[-.]5/i,
    family: 'claude-sonnet-5.5',
    displayName: (raw) => formatGeminiName(raw, 'Claude Sonnet 5.5'),
    nativeLimit: 1_000_000,
    compactionBudget: 768_000,
  },
  {
    match: /claude-opus-4-6/i,
    family: 'claude-opus-4.6',
    displayName: () => 'Claude Opus 4.6 Thinking',
    nativeLimit: 200_000,
    compactionBudget: 160_000,
  },
  {
    match: /claude-sonnet-4/i,
    family: 'claude-sonnet-4',
    displayName: () => 'Claude Sonnet 4',
    nativeLimit: 200_000,
    compactionBudget: 160_000,
  },
  {
    match: /claude/i,
    family: 'claude-generic',
    displayName: (raw) => titleCase(raw),
    nativeLimit: 200_000,
    compactionBudget: 160_000,
  },
];

function formatGeminiName(raw, base) {
  const lower = String(raw || '').toLowerCase();
  const qualifiers = [];
  if (lower.includes('tiered')) qualifiers.push('Tiered');
  if (lower.includes('xhigh')) qualifiers.push('XHigh');
  else if (lower.includes('extra')) qualifiers.push('Extra');
  else if (lower.includes('high')) qualifiers.push('High');
  else if (lower.includes('medium')) qualifiers.push('Medium');
  else if (lower.includes('low')) qualifiers.push('Low');
  return qualifiers.length ? `${base} (${qualifiers.join(' ')})` : base;
}

function titleCase(raw) {
  return String(raw || 'Unknown Model')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function resolveModelSpec(rawModel) {
  const id = rawModel || 'unknown';
  for (const spec of MODEL_SPECS) {
    if (spec.match.test(id)) {
      return {
        rawId: id,
        family: spec.family,
        displayName: spec.displayName(id),
        nativeLimit: spec.nativeLimit,
        compactionBudget: spec.compactionBudget,
      };
    }
  }
  return {
    rawId: id,
    family: String(id).toLowerCase(),
    displayName: rawModel ? titleCase(rawModel) : 'Antigravity Model',
    nativeLimit: 1_000_000,
    compactionBudget: 256_000,
  };
}

// Estimate tokens from character length (conservative mixed CJK + ASCII heuristic)
function estimateTokensFromText(text) {
  if (!text || typeof text !== 'string') return 0;
  let cjkCount = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x4e00 && code <= 0x9fff) cjkCount++;
  }
  const nonCjk = text.length - cjkCount;
  return Math.max(1, Math.round(cjkCount * 0.75 + nonCjk / 3.8));
}

// Sanitize a local path so we never expose raw usernames or sensitive full directories unnecessarily
export function sanitizePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return null;
  let cleaned = filePath.trim();
  if (cleaned.startsWith('file://')) {
    try {
      cleaned = decodeURIComponent(new URL(cleaned).pathname);
    } catch {
      cleaned = cleaned.replace(/^file:\/\//, '');
    }
  }
  if (cleaned.startsWith(HOME_DIR)) {
    cleaned = '~' + cleaned.slice(HOME_DIR.length);
  }
  // Keep tail concise if very deep
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length > 5) {
    const prefix = cleaned.startsWith('~') ? '~' : '';
    return `${prefix}/…/${parts.slice(-3).join('/')}`;
  }
  return cleaned;
}

function unwrapJsonString(val) {
  if (typeof val !== 'string') return null;
  let s = val.trim();
  if (s.startsWith('"') && s.endsWith('"')) {
    try {
      const parsed = JSON.parse(s);
      if (typeof parsed === 'string') s = parsed.trim();
    } catch {
      s = s.slice(1, -1).trim();
    }
  }
  return s;
}

function extractFilePathFromToolArgs(args) {
  if (!args || typeof args !== 'object') return null;
  const candidates = [
    args.Path,
    args.path,
    args.TargetFile,
    args.AbsolutePath,
    args.file_path,
    args.filePath,
    args.ScriptPath,
    args.DirectoryPath,
  ];
  for (const raw of candidates) {
    const c = unwrapJsonString(raw);
    if (c && c.startsWith('/')) {
      return c;
    }
  }
  return null;
}

function extractToolSummary(args) {
  if (!args || typeof args !== 'object') return null;
  const summary = unwrapJsonString(args.toolSummary || args.Description || args.focus);
  if (summary && summary.length > 0) {
    return summary.length > 48 ? summary.slice(0, 47) + '…' : summary;
  }
  return null;
}

function parseTimestampMs(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function parseCompletedAtFromGeneric(content) {
  if (!content || typeof content !== 'string') return null;
  const m = content.match(/Completed At:\s*([0-9T:+-]+)/);
  if (!m) return null;
  return parseTimestampMs(m[1]);
}

// Incremental JSONL + quickStats cache keyed by transcript absolute path (bounded LRU)
const transcriptCache = new Map();
const MAX_TRANSCRIPT_CACHE = 30;

function readTranscriptIncremental(transcriptPath) {
  let stat;
  try {
    stat = fs.statSync(transcriptPath);
  } catch {
    return { entries: [], quick: null, mtimeMs: 0 };
  }

  const cached = transcriptCache.get(transcriptPath);
  if (cached && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) {
    // Touch LRU order
    transcriptCache.delete(transcriptPath);
    transcriptCache.set(transcriptPath, cached);
    return { entries: cached.entries, quick: cached.quick, mtimeMs: cached.mtimeMs };
  }

  let entries = [];
  let offset = 0;
  let remainder = '';

  if (cached && stat.size > cached.size && cached.inode === stat.ino) {
    entries = cached.entries;
    offset = cached.offset;
    remainder = cached.remainder;
  }

  const fd = fs.openSync(transcriptPath, 'r');
  try {
    const bytesToRead = stat.size - offset;
    if (bytesToRead > 0) {
      const buf = Buffer.allocUnsafe(bytesToRead);
      const readBytes = fs.readSync(fd, buf, 0, bytesToRead, offset);
      const chunk = remainder + buf.toString('utf8', 0, readBytes);
      const lines = chunk.split('\n');
      remainder = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          entries.push(JSON.parse(trimmed));
        } catch {
          // Skip malformed partial line safely
        }
      }
      offset += readBytes;
    }
  } finally {
    fs.closeSync(fd);
  }

  const quick = extractQuickStats(entries);
  transcriptCache.delete(transcriptPath);
  transcriptCache.set(transcriptPath, {
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    inode: stat.ino,
    offset,
    remainder,
    entries,
    quick,
  });

  if (transcriptCache.size > MAX_TRANSCRIPT_CACHE) {
    const oldestKey = transcriptCache.keys().next().value;
    if (oldestKey) transcriptCache.delete(oldestKey);
  }

  return { entries, quick, mtimeMs: stat.mtimeMs };
}

export class LocalTelemetryStore {
  constructor(geminiDir = DEFAULT_GEMINI_DIR) {
    this.geminiDir = geminiDir;
  }

  getSummaryDbPath() {
    return path.join(this.geminiDir, 'conversation_summaries.db');
  }

  getTranscriptPath(conversationId) {
    return path.join(
      this.geminiDir,
      'brain',
      conversationId,
      '.system_generated',
      'logs',
      'transcript.jsonl',
    );
  }

  listSessions(limit = 20) {
    const dbPath = this.getSummaryDbPath();
    const rows = [];
    const allDbIds = new Set();

    if (fs.existsSync(dbPath)) {
      let db;
      try {
        db = new DatabaseSync(dbPath, { readOnly: true });
        const stmt = db.prepare(`
          SELECT
            conversation_id,
            title,
            step_count,
            last_modified_time,
            workspace_uris,
            status,
            project_id,
            nesting_depth
          FROM conversation_summaries
          WHERE nesting_depth = 0
          ORDER BY last_modified_time DESC
          LIMIT ?
        `);
        for (const r of stmt.all(Math.max(1, Math.min(limit, 50)))) {
          rows.push(r);
        }
        // Track all known DB conversation IDs (both depth=0 and subagents) in one pass
        for (const r of db.prepare('SELECT conversation_id FROM conversation_summaries').all()) {
          allDbIds.add(r.conversation_id);
        }
      } catch {
        // Fallback to brain directory scan if DB is momentarily locked
      } finally {
        try {
          db?.close();
        } catch {
          // ignore
        }
      }
    }

    const sessions = [];

    for (const r of rows) {
      const id = r.conversation_id;
      const tp = this.getTranscriptPath(id);
      const hasTranscript = fs.existsSync(tp);
      let quick = null;
      let transcriptMtimeMs = 0;
      let transcriptEntryCount = 0;
      if (hasTranscript) {
        let entries;
        ({ entries, quick, mtimeMs: transcriptMtimeMs } = readTranscriptIncremental(tp));
        transcriptEntryCount = entries.length;
      }
      const dbTimeMs = parseTimestampMs(r.last_modified_time) || 0;
      const latestMs = Math.max(dbTimeMs, transcriptMtimeMs || 0);
      const lastModifiedTime =
        latestMs > 0 ? new Date(latestMs).toISOString() : r.last_modified_time || null;
      sessions.push({
        conversationId: id,
        title: (r.title || 'Untitled Session').trim(),
        stepCount: Math.max(Number(r.step_count || 0), transcriptEntryCount),
        lastModifiedTime,
        status: normalizeStatus(r.status),
        projectId: r.project_id || '',
        hasTranscript,
        modelDisplay: quick?.modelDisplay || '—',
        contextTokens: quick?.contextTokens || 0,
        compactionPercent: quick?.compactionPercent || 0,
        cacheHitRate: quick?.cacheHitRate ?? null,
      });
    }

    // Only inspect brand-new brain folders that are not yet indexed in SQLite
    const brainDir = path.join(this.geminiDir, 'brain');
    if (fs.existsSync(brainDir)) {
      for (const dir of fs.readdirSync(brainDir)) {
        if (dir.startsWith('.') || allDbIds.has(dir)) continue;
        const tp = this.getTranscriptPath(dir);
        if (!fs.existsSync(tp)) continue;
        const stat = fs.statSync(tp);
        const { entries, quick } = readTranscriptIncremental(tp);
        sessions.push({
          conversationId: dir,
          title: `Session ${dir.slice(0, 8)}`,
          stepCount: entries.length,
          lastModifiedTime: stat.mtime.toISOString(),
          status: 'active',
          projectId: '',
          hasTranscript: true,
          modelDisplay: quick?.modelDisplay || '—',
          contextTokens: quick?.contextTokens || 0,
          compactionPercent: quick?.compactionPercent || 0,
          cacheHitRate: quick?.cacheHitRate ?? null,
        });
      }
    }

    sessions.sort((a, b) => {
      const ta = parseTimestampMs(a.lastModifiedTime) || 0;
      const tb = parseTimestampMs(b.lastModifiedTime) || 0;
      return tb - ta;
    });

    return sessions.slice(0, limit);
  }

  getFocusedSessionFilePath() {
    return path.join(this.geminiDir, 'sidecar_data', 'agy-focused-session.json');
  }

  readFocusedConversationId(sessions = []) {
    try {
      const fp = this.getFocusedSessionFilePath();
      if (!fs.existsSync(fp)) return null;
      const raw = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const updatedAt = Number(raw?.updatedAt || 0);
      if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > 24 * 3600 * 1000) return null;
      const cid = typeof raw?.conversationId === 'string' ? raw.conversationId.trim().toLowerCase() : '';
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cid)) return null;
      if (sessions.some((s) => s.conversationId === cid) || fs.existsSync(this.getTranscriptPath(cid))) {
        return cid;
      }
      return null;
    } catch {
      return null;
    }
  }

  getTelemetry(conversationId) {
    const sessions = this.listSessions(20);
    let targetId = conversationId;
    let selectionSource = targetId ? 'explicit' : 'recent-mtime';
    if (!targetId) {
      const focusedId = this.readFocusedConversationId(sessions);
      if (focusedId) {
        targetId = focusedId;
        selectionSource = 'focused-window';
      } else {
        const preferred = sessions.find((s) => s.hasTranscript && s.contextTokens > 0) || sessions[0];
        targetId = preferred?.conversationId;
      }
    }

    if (!targetId) {
      return buildEmptyTelemetry();
    }

    const sessionMeta = sessions.find((s) => s.conversationId === targetId) || {
      conversationId: targetId,
      title: `Session ${targetId.slice(0, 8)}`,
      stepCount: 0,
      lastModifiedTime: null,
      status: 'unknown',
    };
    if (!sessions.some((s) => s.conversationId === targetId)) {
      sessions.unshift({
        ...sessionMeta,
        projectId: '',
        hasTranscript: fs.existsSync(this.getTranscriptPath(targetId)),
        modelDisplay: '—',
        contextTokens: 0,
        compactionPercent: 0,
        cacheHitRate: null,
      });
    }

    const tp = this.getTranscriptPath(targetId);
    const { entries } = fs.existsSync(tp) ? readTranscriptIncremental(tp) : { entries: [] };
    const transcriptBytes = fs.existsSync(tp) ? fs.statSync(tp).size : 0;

    return analyzeTranscript({
      sessionMeta,
      selectionSource,
      entries,
      transcriptBytes,
      sessions,
      geminiDir: this.geminiDir,
    });
  }
}

function normalizeStatus(raw) {
  if (!raw) return 'idle';
  const upper = String(raw).toUpperCase();
  if (upper.includes('RUNNING') || upper.includes('ACTIVE')) return 'running';
  if (upper.includes('ERROR') || upper.includes('FAILED')) return 'error';
  return 'idle';
}

function extractQuickStats(entries) {
  let lastPlanner = null;
  let lastPlannerIdx = -1;
  let lastCheckpoint = null;
  let lastCheckpointIdx = -1;
  let firstPlannerTotal = 0;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e?.type === 'PLANNER_RESPONSE') {
      const tot = Number(e.input_tokens || 0) + Number(e.cache_read_tokens || 0);
      if (firstPlannerTotal === 0 && tot > 0) firstPlannerTotal = tot;
      lastPlanner = e;
      lastPlannerIdx = i;
    } else if (e?.type === 'CHECKPOINT') {
      lastCheckpoint = e;
      lastCheckpointIdx = i;
    }
  }
  if (!lastPlanner) return null;
  const spec = resolveModelSpec(lastPlanner.model);
  const inTok = Number(lastPlanner.input_tokens || 0);
  const cacheTok = Number(lastPlanner.cache_read_tokens || 0);
  const rawTotalIn = inTok + cacheTok;

  // 若最新事件是已完成的 CHECKPOINT（用户刚执行 /compact，尚未发下一句话），立即回落至压缩后上下文体积
  if (lastCheckpointIdx > lastPlannerIdx && lastCheckpoint) {
    const baseSys = firstPlannerTotal > 0 ? Math.min(60_000, Math.max(24_000, firstPlannerTotal)) : 40_000;
    const cpOut =
      Number(lastCheckpoint.output_tokens || 0) ||
      estimateTokensFromText(lastCheckpoint.content || '') ||
      6_000;
    const postCompactIn = rawTotalIn > 0 ? Math.min(rawTotalIn, baseSys + cpOut) : baseSys + cpOut;
    const budget =
      rawTotalIn > 40_000 ? Math.round(rawTotalIn / 1000) * 1000 : spec.compactionBudget;
    return {
      modelDisplay: spec.displayName,
      contextTokens: postCompactIn,
      compactionPercent: Math.round((postCompactIn / budget) * 1000) / 10,
      cacheHitRate: 0,
    };
  }

  return {
    modelDisplay: spec.displayName,
    contextTokens: rawTotalIn,
    compactionPercent: Math.round((rawTotalIn / spec.compactionBudget) * 1000) / 10,
    cacheHitRate: rawTotalIn > 0 ? Math.round((cacheTok / rawTotalIn) * 1000) / 10 : 0,
  };
}

function analyzeTranscript({ sessionMeta, selectionSource = 'recent-mtime', entries, transcriptBytes, sessions, geminiDir }) {
  let latestModelRaw = null;
  let compactionCount = 0;
  let lastCompactionStep = -1;
  let lastCompactionAt = null;
  let lastCheckpointEntry = null;
  let lastCheckpointEntryIdx = -1;
  let lastPlannerEntryIdx = -1;
  // 按模型族独立记录实测压缩峰值，防止跨模型切换（如 Gemini <-> Claude）时分母互相污染
  const observedPeakByFamily = new Map();

  const plannerTurns = [];
  let pendingToolCalls = [];
  const heavyMap = new Map();
  const modelStatsMap = new Map();

  let totalCacheReadAll = 0;
  let totalPromptAll = 0;
  let totalOutputAll = 0;
  let switchCount = 0;
  let coldSwitchCount = 0;
  let coldSwitchFreshTokens = 0;

  // Track cumulative tool output estimate since last compaction for breakdown visualization
  let sinceCompactionToolTokens = 0;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e || typeof e !== 'object') continue;

    if (e.type === 'CHECKPOINT') {
      compactionCount++;
      lastCompactionStep = e.step_index ?? i;
      lastCompactionAt = e.created_at || null;
      lastCheckpointEntry = e;
      lastCheckpointEntryIdx = i;
      const prevTurn = plannerTurns[plannerTurns.length - 1];
      if (prevTurn && prevTurn.totalIn > 40_000) {
        const prevFamily = resolveModelSpec(prevTurn.model).family;
        const existingPeak = observedPeakByFamily.get(prevFamily) || 0;
        if (prevTurn.totalIn > existingPeak) {
          observedPeakByFamily.set(prevFamily, prevTurn.totalIn);
        }
      }
      sinceCompactionToolTokens = 0;
      continue;
    }

    if (e.type === 'PLANNER_RESPONSE') {
      lastPlannerEntryIdx = i;
      if (e.model) latestModelRaw = e.model;
      const rawModel = e.model || latestModelRaw || 'unknown';
      const turnModelSpec = resolveModelSpec(rawModel);
      const inputTokens = Number(e.input_tokens || 0);
      const cacheReadTokens = Number(e.cache_read_tokens || 0);
      const outputTokens = Number(e.output_tokens || 0);
      const totalIn = inputTokens + cacheReadTokens;

      totalCacheReadAll += cacheReadTokens;
      totalPromptAll += totalIn;
      totalOutputAll += outputTokens;

      const thinkingEst = estimateTokensFromText(e.thinking || '');
      const boundedThinking = Math.min(thinkingEst, Math.max(outputTokens, thinkingEst));

      // Compute generation speed if we have timestamp of this step and next step
      let tokPerSec = null;
      const startMs = parseTimestampMs(e.created_at);
      const nextEntry = entries[i + 1];
      let endMs = nextEntry ? parseTimestampMs(nextEntry.created_at) : null;
      if (!endMs && nextEntry?.type === 'GENERIC') {
        endMs = parseCompletedAtFromGeneric(nextEntry.content);
      }
      if (startMs && endMs && endMs > startMs && outputTokens >= 12) {
        const dtSec = (endMs - startMs) / 1000;
        if (dtSec >= 0.4 && dtSec <= 180) {
          const speed = outputTokens / dtSec;
          if (speed >= 2 && speed <= 600) {
            tokPerSec = Math.round(speed * 10) / 10;
          }
        }
      }

      const hitRate = totalIn > 0 ? Math.round((cacheReadTokens / totalIn) * 1000) / 10 : 0;
      const prevTurn = plannerTurns[plannerTurns.length - 1];
      const isModelSwitch = Boolean(
        prevTurn && prevTurn.model && prevTurn.model !== turnModelSpec.rawId,
      );
      const isColdSwitchMiss = Boolean(isModelSwitch && totalIn >= 10_000 && hitRate < 25);
      if (isModelSwitch) switchCount++;
      if (isColdSwitchMiss) {
        coldSwitchCount++;
        coldSwitchFreshTokens += inputTokens;
      }

      const statKey = turnModelSpec.rawId;
      let modelStat = modelStatsMap.get(statKey);
      if (!modelStat) {
        modelStat = {
          rawId: turnModelSpec.rawId,
          displayName: turnModelSpec.displayName,
          turns: 0,
          totalPromptTokens: 0,
          totalCacheReadTokens: 0,
          totalOutputTokens: 0,
        };
        modelStatsMap.set(statKey, modelStat);
      }
      modelStat.turns += 1;
      modelStat.totalPromptTokens += totalIn;
      modelStat.totalCacheReadTokens += cacheReadTokens;
      modelStat.totalOutputTokens += outputTokens;

      const isPostCompaction =
        lastCompactionStep >= 0 &&
        plannerTurns.length > 0 &&
        plannerTurns[plannerTurns.length - 1].stepIndex < lastCompactionStep;

      plannerTurns.push({
        turnNumber: plannerTurns.length + 1,
        stepIndex: e.step_index ?? i,
        model: turnModelSpec.rawId,
        modelDisplay: turnModelSpec.displayName,
        inputTokens,
        cacheReadTokens,
        outputTokens,
        thinkingEst: boundedThinking,
        totalIn,
        hitRate,
        tokPerSec,
        isPostCompaction,
        isModelSwitch,
        isColdSwitchMiss,
        timestamp: e.created_at || null,
      });

      pendingToolCalls = Array.isArray(e.tool_calls) ? e.tool_calls.slice() : [];

      // Record heavy planner step if large output or large tool args
      const callArgsSize = pendingToolCalls.reduce(
        (acc, tc) => acc + JSON.stringify(tc.args || {}).length,
        0,
      );
      if (callArgsSize > 2400) {
        const primaryTool = pendingToolCalls[0];
        const rawPath = extractFilePathFromToolArgs(primaryTool?.args);
        const key = rawPath ? `file:${rawPath}` : `step:${e.step_index ?? i}`;
        accumulateHeavyItem(heavyMap, {
          key,
          kind: rawPath ? 'file' : 'tool_call',
          label: rawPath ? path.basename(rawPath) : primaryTool?.name || 'tool_call',
          rawPath,
          toolName: primaryTool?.name || 'planner',
          stepIndex: e.step_index ?? i,
          bytes: callArgsSize,
          tokens: Math.round(callArgsSize / 3.8),
        });
      }
      continue;
    }

    if (e.type === 'GENERIC' && typeof e.content === 'string') {
      const contentBytes = Buffer.byteLength(e.content, 'utf8');
      const estTok = estimateTokensFromText(e.content);
      sinceCompactionToolTokens += estTok;

      const matchedCall = pendingToolCalls.shift();
      const rawPath = extractFilePathFromToolArgs(matchedCall?.args);
      const toolName = matchedCall?.name || 'tool_output';
      const toolSummary = extractToolSummary(matchedCall?.args);

      // If tool read/edited a file, attribute to that file; otherwise attribute to step
      const key = rawPath ? `file:${rawPath}` : `step:${e.step_index ?? i}:${toolName}`;
      accumulateHeavyItem(heavyMap, {
        key,
        kind: rawPath ? 'file' : 'step',
        label: rawPath
          ? path.basename(rawPath)
          : toolSummary || `${toolName} #${e.step_index ?? i}`,
        rawPath,
        toolName,
        stepIndex: e.step_index ?? i,
        bytes: contentBytes,
        tokens: estTok,
      });
    }
  }

  const spec = resolveModelSpec(latestModelRaw);
  const familyObservedPeak = observedPeakByFamily.get(spec.family) || 0;
  const compactionBudget =
    familyObservedPeak > 40_000
      ? Math.round(familyObservedPeak / 1000) * 1000
      : spec.compactionBudget;
  const budgetSource = familyObservedPeak > 40_000 ? 'observed' : 'calibrated';

  const latestTurn = plannerTurns[plannerTurns.length - 1] || null;
  const awaitingPostCompactTurn =
    lastCheckpointEntryIdx > lastPlannerEntryIdx && Boolean(lastCheckpointEntry);
  let cachedPrefixTokens = latestTurn?.cacheReadTokens || 0;
  let freshInputRaw = latestTurn?.inputTokens || 0;
  let modelOutputTokens = latestTurn?.outputTokens || 0;
  if (awaitingPostCompactTurn) {
    // 刚执行完 /compact 生成 CHECKPOINT、尚未发送下一条消息时，立即估算压缩后上下文基线，不再停留在压缩前 99%/100%
    const firstTurnBase =
      plannerTurns.length > 0 && plannerTurns[0].totalIn > 0
        ? Math.min(60_000, Math.max(24_000, plannerTurns[0].totalIn))
        : 40_000;
    const cpOut =
      Number(lastCheckpointEntry.output_tokens || 0) ||
      estimateTokensFromText(lastCheckpointEntry.content || '') ||
      6_000;
    const estPostCompact =
      latestTurn && latestTurn.totalIn > 0
        ? Math.min(latestTurn.totalIn, firstTurnBase + cpOut)
        : firstTurnBase + cpOut;
    cachedPrefixTokens = 0;
    freshInputRaw = estPostCompact;
    modelOutputTokens = Number(lastCheckpointEntry.output_tokens || 0);
  }
  const totalContextTokens = cachedPrefixTokens + freshInputRaw;

  // Partition the active context window + latest generation cleanly into 5 categories:
  // 1. Cached Prefix (exact from cache_read_tokens)
  // 2. Tool Outputs (estimated tool payload share inside fresh/active context)
  // 3. Fresh Input (remaining non-cached input tokens)
  // 4. Thinking (estimated reasoning tokens from latest turn)
  // 5. Model Output (exact output_tokens from latest turn)
  const latestThinkingTokens = latestTurn?.thinkingEst || 0;
  const toolOutputShare = Math.min(
    Math.round(freshInputRaw * 0.72),
    sinceCompactionToolTokens,
  );
  const freshInputTokens = Math.max(0, freshInputRaw - toolOutputShare);
  const totalVisualTokens =
    cachedPrefixTokens +
    freshInputTokens +
    toolOutputShare +
    latestThinkingTokens +
    modelOutputTokens;

  // 不在数据层截断为 100%，如实反映超出估算预算的情况（仅进度条宽度在 UI 层限幅 100%）
  const compactionPercent =
    compactionBudget > 0
      ? Math.round((totalContextTokens / compactionBudget) * 1000) / 10
      : 0;
  const nativePercent =
    spec.nativeLimit > 0
      ? Math.round((totalContextTokens / spec.nativeLimit) * 1000) / 10
      : 0;

  let compactionWarningLevel = 'healthy';
  if (compactionPercent >= 90) compactionWarningLevel = 'critical';
  else if (compactionPercent >= 75) compactionWarningLevel = 'warning';
  else if (compactionPercent >= 55) compactionWarningLevel = 'elevated';

  const sessionAvgHitRate =
    totalPromptAll > 0 ? Math.round((totalCacheReadAll / totalPromptAll) * 1000) / 10 : 0;
  const lastTurnHitRate = latestTurn?.hitRate ?? 0;

  const speedSamples = plannerTurns
    .map((t) => t.tokPerSec)
    .filter((v) => typeof v === 'number' && Number.isFinite(v));
  const avgTokPerSec =
    speedSamples.length > 0
      ? Math.round((speedSamples.reduce((a, b) => a + b, 0) / speedSamples.length) * 10) / 10
      : null;
  const lastTurnTokPerSec =
    speedSamples.length > 0 ? speedSamples[speedSamples.length - 1] : null;

  // Top 5 heavy items (sanitized paths only, never leaking content)
  const heavyList = [...heavyMap.values()]
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, 5)
    .map((item, idx) => {
      let fileUri = null;
      if (item.rawPath && fs.existsSync(item.rawPath)) {
        try {
          fileUri = pathToFileURL(item.rawPath).href;
        } catch {
          fileUri = null;
        }
      }
      const shareBase = Math.max(1, totalContextTokens || totalVisualTokens);
      return {
        rank: idx + 1,
        kind: item.kind,
        label: item.label,
        sanitizedPath: item.rawPath ? sanitizePath(item.rawPath) : `Step #${item.stepIndex}`,
        fileUri,
        toolName: item.toolName,
        stepIndex: item.stepIndex,
        estimatedTokens: item.tokens,
        sizeBytes: item.bytes,
        sharePercent: Math.min(100, Math.round((item.tokens / shareBase) * 1000) / 10),
      };
    });

  const breakdown = [
    {
      id: 'cached_prefix',
      label: 'Cached Prefix',
      labelZh: '命中缓存',
      tokens: cachedPrefixTokens,
      percent: pct(cachedPrefixTokens, totalVisualTokens),
    },
    {
      id: 'fresh_input',
      label: 'Fresh Input',
      labelZh: '新增输入',
      tokens: freshInputTokens,
      percent: pct(freshInputTokens, totalVisualTokens),
    },
    {
      id: 'tool_outputs',
      label: 'Tool Outputs',
      labelZh: '工具输出',
      tokens: toolOutputShare,
      percent: pct(toolOutputShare, totalVisualTokens),
    },
    {
      id: 'thinking',
      label: 'Thinking',
      labelZh: '思考消耗',
      tokens: latestThinkingTokens,
      percent: pct(latestThinkingTokens, totalVisualTokens),
    },
    {
      id: 'model_output',
      label: 'Model Output',
      labelZh: '回复输出',
      tokens: modelOutputTokens,
      percent: pct(modelOutputTokens, totalVisualTokens),
    },
  ];

  const models = [...modelStatsMap.values()]
    .sort((a, b) => b.turns - a.turns || b.totalPromptTokens - a.totalPromptTokens)
    .map((m) => ({
      rawId: m.rawId,
      displayName: m.displayName,
      turns: m.turns,
      sharePercent:
        plannerTurns.length > 0 ? Math.round((m.turns / plannerTurns.length) * 1000) / 10 : 0,
      avgHitRate:
        m.totalPromptTokens > 0
          ? Math.round((m.totalCacheReadTokens / m.totalPromptTokens) * 1000) / 10
          : 0,
      totalPromptTokens: m.totalPromptTokens,
      totalCacheReadTokens: m.totalCacheReadTokens,
      totalOutputTokens: m.totalOutputTokens,
      isLatest: m.rawId === spec.rawId,
    }));

  const telemetry = {
    generatedAt: new Date().toISOString(),
    session: {
      conversationId: sessionMeta.conversationId,
      title: sessionMeta.title,
      status: sessionMeta.status,
      selectionSource,
      stepCount: Math.max(sessionMeta.stepCount || 0, entries.length),
      plannerTurnCount: plannerTurns.length,
      lastModifiedTime: sessionMeta.lastModifiedTime,
      transcriptBytes,
      compactionCount,
      lastCompactionAt,
    },
    model: {
      rawId: spec.rawId,
      displayName: spec.displayName,
      nativeLimit: spec.nativeLimit,
      compactionBudget,
      budgetSource,
    },
    modelUsage: {
      distinctModelCount: models.length,
      switchCount,
      coldSwitchCount,
      coldSwitchFreshTokens,
      models,
    },
    context: {
      totalContextTokens,
      totalVisualTokens,
      cachedPrefixTokens,
      freshInputTokens,
      toolOutputTokens: toolOutputShare,
      thinkingTokens: latestThinkingTokens,
      modelOutputTokens,
      compactionPercent,
      nativePercent,
      tokensUntilCompaction: Math.max(0, compactionBudget - totalContextTokens),
      compactionWarningLevel,
      breakdown,
    },
    cache: {
      lastTurnHitRate,
      sessionAvgHitRate,
      totalCacheReadTokens: totalCacheReadAll,
      totalPromptTokens: totalPromptAll,
      totalOutputTokens: totalOutputAll,
    },
    speed: {
      lastTurnTokPerSec,
      avgTokPerSec,
      sampleCount: speedSamples.length,
      hasTimestamps: speedSamples.length > 0,
    },
    trend: plannerTurns.slice(-16),
    topHeavyItems: heavyList,
    orchestration: extractOrchestrationRounds(entries, geminiDir),
    sessions: sessions.slice(0, 12),
  };

  telemetry.chips = buildChipPayloads(telemetry);
  return telemetry;
}

function sanitizeInlineText(text) {
  if (!text || typeof text !== 'string') return '';
  let s = text;
  if (HOME_DIR && s.includes(HOME_DIR)) {
    s = s.split(HOME_DIR).join('~');
  }
  return s.replace(/\s+/g, ' ').trim();
}

function truncateText(text, maxLen) {
  if (!text || text.length <= maxLen) return text || '';
  return text.slice(0, Math.max(1, maxLen - 1)) + '…';
}

function extractUserPromptPreview(content) {
  if (!content || typeof content !== 'string') return '用户提问';
  const reqMatch = content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
  let raw = reqMatch ? reqMatch[1] : content;
  raw = raw
    .replace(/<ADDITIONAL_METADATA>[\s\S]*$/i, '')
    .replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, '')
    .replace(/^\s*Attached context:[^\n]*/gim, '')
    .replace(/@\[[^\]]+\]/g, ' ');
  const cleaned = sanitizeInlineText(raw).replace(/^[:：\s·]+/, '').trim();
  return cleaned ? truncateText(cleaned, 36) : '用户提问';
}

function parsePlanHighlights(planRaw) {
  let unwrapped = unwrapJsonString(planRaw) || (typeof planRaw === 'string' ? planRaw : '');
  if (!unwrapped) return { planSummary: '', planSteps: [] };
  if (unwrapped.startsWith('"') || unwrapped.includes('\\n')) {
    unwrapped = unwrapped
      .replace(/\n<truncated \d+ bytes>$/i, '')
      .replace(/^"/, '')
      .replace(/"$/, '')
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, ' ')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
  const rawLines = unwrapped.split(/\r?\n/);
  const cleanLines = [];
  for (const line of rawLines) {
    let s = line
      .replace(/^\s*#{1,6}\s*/, '')
      .replace(/^\s*[-*+]\s+/, '')
      .replace(/^\s*\d+[.)、]\s*/, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1');
    s = sanitizeInlineText(s);
    if (!s || /^re-plan if\s*:/i.test(s) || /^```/.test(s)) continue;
    cleanLines.push(s);
  }
  if (cleanLines.length === 0) return { planSummary: '', planSteps: [] };
  const planSummary = truncateText(cleanLines[0], 84);
  const planSteps = cleanLines.slice(0, 5).map((l) => truncateText(l, 68));
  return { planSummary, planSteps };
}

function createStageBucket() {
  return {
    modelRaw: '',
    modelDisplay: '',
    turns: 0,
    totalPrompt: 0,
    totalCacheRead: 0,
    avgHitRate: 0,
    coldMissCount: 0,
  };
}

function finalizeStageBucket(b) {
  if (!b || b.turns === 0) return null;
  return {
    modelRaw: b.modelRaw,
    modelDisplay: b.modelDisplay,
    turns: b.turns,
    totalPrompt: b.totalPrompt,
    totalCacheRead: b.totalCacheRead,
    avgHitRate:
      b.totalPrompt > 0 ? Math.round((b.totalCacheRead / b.totalPrompt) * 1000) / 10 : 0,
    coldMissCount: b.coldMissCount,
  };
}

function buildActionSummary({ modifiedFiles, commandSummaries, readCount, subagents }) {
  const parts = [];
  if (modifiedFiles.length > 0) {
    const shown = modifiedFiles.slice(0, 3).join(', ');
    const more = modifiedFiles.length > 3 ? ` 等${modifiedFiles.length}个` : '';
    parts.push(`改 ${modifiedFiles.length} 文件 (${shown}${more})`);
  }
  if (commandSummaries.length > 0) {
    const shownCmd = commandSummaries.slice(0, 2).join(' / ');
    parts.push(`跑 ${commandSummaries.length} 命令 (${shownCmd})`);
  }
  if (subagents.length > 0) {
    const roles = subagents
      .map((s) => `${s.typeName || 'subagent'}${s.model ? `/${s.model}` : ''}`)
      .slice(0, 2)
      .join(', ');
    parts.push(`调 ${subagents.length} 子体 (${roles})`);
  }
  if (parts.length === 0 && readCount > 0) {
    parts.push(`查 ${readCount} 文件`);
  }
  return parts.join(' · ');
}

function classifyCommandTag(summary) {
  const s = String(summary || '').toLowerCase();
  if (!s) return null;
  if (/build|bundle|compile/.test(s)) return '构建';
  if (/test|assert|unit/.test(s)) return '单测';
  if (/validat|lint|check/.test(s)) return '校验';
  if (/sync|push|commit|deploy/.test(s)) return '同步归档';
  if (/preview|serve|server/.test(s)) return '启动预览';
  if (/inspect|read|find|search|status|verify|compare|list|tail/.test(s)) return '只读排查';
  return truncateText(sanitizeInlineText(summary), 16);
}

function createStageTools() {
  return {
    modifiedFiles: [],
    modifiedFileSet: new Set(),
    commandSummaries: [],
    commandSummarySet: new Set(),
    commandCount: 0,
    readCount: 0,
    searchCount: 0,
    mcpCount: 0,
  };
}

function summarizeStageActivity(st) {
  if (!st) return [];
  const parts = [];
  if (st.modifiedFiles.length === 1 || st.modifiedFiles.length === 2) {
    parts.push(`改 ${st.modifiedFiles.join('、')}`);
  } else if (st.modifiedFiles.length > 2) {
    parts.push(`改 ${st.modifiedFiles.slice(0, 2).join('、')} 等 ${st.modifiedFiles.length} 个文件`);
  }

  const cmdTags = [];
  const seenTags = new Set();
  for (const cs of st.commandSummaries) {
    const tag = classifyCommandTag(cs);
    if (tag && !seenTags.has(tag)) {
      seenTags.add(tag);
      cmdTags.push(tag);
    }
    if (cmdTags.length >= 3) break;
  }
  if (cmdTags.length > 0) {
    parts.push(cmdTags.join(' / '));
  } else if (st.commandCount > 0) {
    parts.push(`跑 ${st.commandCount} 次终端命令`);
  }

  if (st.readCount > 0 && st.modifiedFiles.length === 0) {
    parts.push(`查 ${st.readCount} 个文件`);
  }
  if (st.searchCount > 0 && st.modifiedFiles.length === 0 && st.commandCount === 0) {
    parts.push(`检索 ${st.searchCount} 次`);
  }
  if (st.mcpCount > 0) {
    parts.push(`调 MCP/外部工具 ${st.mcpCount} 次`);
  }
  return parts;
}

function buildStageTasks({
  kind,
  planner,
  executor,
  sawEnterPlan,
  plannerTools,
  executorTools,
  subagents,
}) {
  const pActs = summarizeStageActivity(plannerTools);
  let plannerTask = '纯文本问答回复（无工具调用）';
  if (executor) {
    const planPhrase =
      (planner && planner.turns > 1) || sawEnterPlan ? '方案规划、调度与复核' : '方案规划与任务分派';
    plannerTask =
      pActs.length > 0 ? `先调研排查（${pActs.join(' · ')}）· ${planPhrase}` : planPhrase;
  } else if (kind === 'subagent') {
    plannerTask =
      pActs.length > 0 ? `${pActs.join(' · ')} · 统筹子体调度` : '任务统筹与子体调度';
  } else if (pActs.length > 0) {
    plannerTask = `${pActs.join(' · ')} · 整理并回复`;
  }

  let executorTask = '';
  if (executor) {
    const eActs = summarizeStageActivity(executorTools);
    if (eActs.length > 0) {
      executorTask = eActs.join(' · ');
    } else if (subagents.length > 0) {
      executorTask = `调度 ${subagents.length} 个子智能体`;
    } else {
      executorTask = '执行常规推理与输出';
    }
  }

  return { plannerTask, executorTask };
}

function extractSubagentMetrics(conversationId, geminiDir, memo) {
  if (!conversationId || !geminiDir) return null;
  if (memo.has(conversationId)) return memo.get(conversationId);

  const subPath = path.join(
    geminiDir,
    'brain',
    conversationId,
    '.system_generated',
    'logs',
    'transcript.jsonl',
  );
  if (!fs.existsSync(subPath)) {
    memo.set(conversationId, null);
    return null;
  }

  let subEntries = [];
  try {
    subEntries = readTranscriptIncremental(subPath).entries || [];
  } catch {
    memo.set(conversationId, null);
    return null;
  }

  let turns = 0;
  let totalPrompt = 0;
  let totalCacheRead = 0;
  let latestModel = null;

  for (const se of subEntries) {
    if (!se || se.type !== 'PLANNER_RESPONSE') continue;
    turns += 1;
    if (se.model) latestModel = se.model;
    const inTok = Number(se.input_tokens || 0);
    const cacheTok = Number(se.cache_read_tokens || 0);
    totalPrompt += inTok + cacheTok;
    totalCacheRead += cacheTok;
  }

  if (turns === 0) {
    memo.set(conversationId, null);
    return null;
  }

  const spec = resolveModelSpec(latestModel || 'unknown');
  const result = {
    actualModelRaw: spec.rawId,
    actualModelDisplay: spec.displayName,
    turns,
    avgHitRate: totalPrompt > 0 ? Math.round((totalCacheRead / totalPrompt) * 1000) / 10 : 0,
  };
  memo.set(conversationId, result);
  return result;
}

function enrichSubagentTelemetry(sa, geminiDir, memo) {
  const metrics = extractSubagentMetrics(sa?.conversationId, geminiDir, memo);
  if (!metrics) return sa;
  return {
    ...sa,
    actualModelRaw: metrics.actualModelRaw,
    actualModelDisplay: metrics.actualModelDisplay,
    turns: metrics.turns,
    avgHitRate: metrics.avgHitRate,
  };
}

function extractOrchestrationRounds(entries, geminiDir = '') {
  const rounds = [];
  let current = null;
  let roundCounter = 0;
  let lastGlobalModel = null;

  const ensureRound = (ts, preview) => {
    if (!current) {
      roundCounter += 1;
      current = {
        roundIndex: roundCounter,
        userPromptPreview: preview || '会话初始轮',
        timestamp: ts || null,
        phase: 'planner',
        planner: createStageBucket(),
        executor: createStageBucket(),
        plannerTools: createStageTools(),
        executorTools: createStageTools(),
        planSummary: '',
        planSteps: [],
        modifiedFiles: [],
        modifiedFileSet: new Set(),
        commandSummaries: [],
        commandSummarySet: new Set(),
        readCount: 0,
        sawEnterPlan: false,
        subagents: [],
        pendingSubagents: [],
      };
      rounds.push(current);
    }
    return current;
  };

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (!e || typeof e !== 'object') continue;

    if (e.type === 'USER_INPUT') {
      roundCounter += 1;
      current = {
        roundIndex: roundCounter,
        userPromptPreview: extractUserPromptPreview(e.content),
        timestamp: e.created_at || null,
        phase: 'planner',
        planner: createStageBucket(),
        executor: createStageBucket(),
        plannerTools: createStageTools(),
        executorTools: createStageTools(),
        planSummary: '',
        planSteps: [],
        modifiedFiles: [],
        modifiedFileSet: new Set(),
        commandSummaries: [],
        commandSummarySet: new Set(),
        readCount: 0,
        sawEnterPlan: false,
        subagents: [],
        pendingSubagents: [],
      };
      rounds.push(current);
      continue;
    }

    if (
      e.type === 'GENERIC' &&
      typeof e.content === 'string' &&
      e.content.includes('Created the following subagent:') &&
      current &&
      current.pendingSubagents.length > 0
    ) {
      const convMatch = e.content.match(/"conversationId"\s*:\s*"([0-9a-f-]+)"/i);
      if (convMatch) {
        const targetSa = current.pendingSubagents.shift();
        if (targetSa) targetSa.conversationId = convMatch[1];
      }
      continue;
    }

    if (e.type !== 'PLANNER_RESPONSE') continue;

    const r = ensureRound(e.created_at, '会话初始轮');
    if (!r.timestamp && e.created_at) r.timestamp = e.created_at;

    const spec = resolveModelSpec(e.model || lastGlobalModel || 'unknown');
    const inputTokens = Number(e.input_tokens || 0);
    const cacheReadTokens = Number(e.cache_read_tokens || 0);
    const totalIn = inputTokens + cacheReadTokens;
    const hitRate = totalIn > 0 ? Math.round((cacheReadTokens / totalIn) * 1000) / 10 : 0;
    const isModelSwitch = Boolean(lastGlobalModel && lastGlobalModel !== spec.rawId);
    const isColdMiss = Boolean(isModelSwitch && totalIn >= 10_000 && hitRate < 25);
    lastGlobalModel = spec.rawId;

    const bucket = r.phase === 'executor' ? r.executor : r.planner;
    const stTools = r.phase === 'executor' ? r.executorTools : r.plannerTools;
    bucket.modelRaw = spec.rawId;
    bucket.modelDisplay = spec.displayName;
    bucket.turns += 1;
    bucket.totalPrompt += totalIn;
    bucket.totalCacheRead += cacheReadTokens;
    if (isColdMiss) bucket.coldMissCount += 1;

    const toolCalls = Array.isArray(e.tool_calls) ? e.tool_calls : [];
    let sawExitPlan = false;
    let sawEnterPlan = false;

    for (const tc of toolCalls) {
      if (!tc || typeof tc !== 'object') continue;
      const name = String(tc.name || '');
      const args = tc.args && typeof tc.args === 'object' ? tc.args : {};

      if (name === 'exit_plan_mode') {
        sawExitPlan = true;
        const parsedPlan = parsePlanHighlights(args.plan);
        if (parsedPlan.planSummary) {
          r.planSummary = parsedPlan.planSummary;
          r.planSteps = parsedPlan.planSteps;
        }
      } else if (name === 'enter_plan_mode') {
        sawEnterPlan = true;
      } else if (name === 'write_file' || name === 'edit_file' || name === 'write_to_file' || name === 'replace_file_content' || name === 'multi_replace_file_content') {
        const fp = extractFilePathFromToolArgs(args);
        if (fp) {
          const base = path.basename(fp);
          if (!r.modifiedFileSet.has(base) && r.modifiedFiles.length < 8) {
            r.modifiedFileSet.add(base);
            r.modifiedFiles.push(base);
          }
          if (!stTools.modifiedFileSet.has(base) && stTools.modifiedFiles.length < 8) {
            stTools.modifiedFileSet.add(base);
            stTools.modifiedFiles.push(base);
          }
        }
      } else if (name === 'read_file' || name === 'view_file' || name === 'view_file_outline' || name === 'view_code_item') {
        r.readCount += 1;
        stTools.readCount += 1;
      } else if (name === 'grep_search' || name === 'find_by_name' || name === 'list_dir' || name === 'search_web' || name === 'read_url_content') {
        stTools.searchCount += 1;
      } else if (name === 'call_mcp_tool' || name === 'list_resources' || name === 'read_resource') {
        stTools.mcpCount += 1;
      } else if (name === 'run_command') {
        stTools.commandCount += 1;
        const summary = unwrapJsonString(args.toolSummary) || '';
        const cleaned = truncateText(sanitizeInlineText(summary), 36);
        if (cleaned && !r.commandSummarySet.has(cleaned) && r.commandSummaries.length < 6) {
          r.commandSummarySet.add(cleaned);
          r.commandSummaries.push(cleaned);
        }
        if (cleaned && !stTools.commandSummarySet.has(cleaned) && stTools.commandSummaries.length < 6) {
          stTools.commandSummarySet.add(cleaned);
          stTools.commandSummaries.push(cleaned);
        }
      } else if (name === 'invoke_subagent') {
        const role = truncateText(sanitizeInlineText(unwrapJsonString(args.Role) || ''), 36);
        const typeName = sanitizeInlineText(unwrapJsonString(args.TypeName) || '') || 'subagent';
        const model = sanitizeInlineText(unwrapJsonString(args.Model) || '') || 'inherit';
        const saObj = {
          role: role || typeName,
          typeName,
          model,
          conversationId: null,
          actualModelRaw: null,
          actualModelDisplay: null,
          turns: 0,
          avgHitRate: null,
        };
        r.subagents.push(saObj);
        r.pendingSubagents.push(saObj);
      }
    }

    if (sawExitPlan) r.phase = 'executor';
    else if (sawEnterPlan) {
      r.sawEnterPlan = true;
      r.phase = 'planner';
    }
  }

  const validRounds = [];
  for (const r of rounds) {
    const planner = finalizeStageBucket(r.planner);
    const executor = finalizeStageBucket(r.executor);
    if (!planner && !executor) continue;

    let kind = 'direct';
    let kindLabel = '单模型直出';
    if (executor && r.subagents.length > 0) {
      kind = 'orchestrated';
      kindLabel = '主脑 → 执行 + 子体';
    } else if (executor) {
      kind = 'delegated';
      kindLabel = '主脑 → 执行';
    } else if (r.subagents.length > 0) {
      kind = 'subagent';
      kindLabel = '主脑 + 子体';
    }

    const actionSummary = buildActionSummary({
      modifiedFiles: r.modifiedFiles,
      commandSummaries: r.commandSummaries,
      readCount: r.readCount,
      subagents: r.subagents,
    });

    const { plannerTask, executorTask } = buildStageTasks({
      kind,
      planner,
      executor,
      sawEnterPlan: r.sawEnterPlan,
      plannerTools: r.plannerTools,
      executorTools: r.executorTools,
      subagents: r.subagents,
    });

    validRounds.push({
      roundIndex: r.roundIndex,
      userPromptPreview: r.userPromptPreview,
      timestamp: r.timestamp,
      kind,
      kindLabel,
      planner,
      executor,
      plannerTask,
      executorTask,
      subagents: r.subagents,
      planSummary: r.planSummary,
      planSteps: r.planSteps,
      modifiedFiles: r.modifiedFiles,
      commandSummaries: r.commandSummaries,
      readCount: r.readCount,
      actionSummary,
    });
  }

  const subMemo = new Map();
  const hydrateRounds = (list) =>
    list.map((r) =>
      r.subagents.length > 0 && geminiDir
        ? { ...r, subagents: r.subagents.map((sa) => enrichSubagentTelemetry(sa, geminiDir, subMemo)) }
        : r,
    );

  const dispatched = validRounds.filter((r) => r.kind !== 'direct');
  return {
    totalRounds: validRounds.length,
    dispatchedRoundCount: dispatched.length,
    recentRounds: hydrateRounds(validRounds.slice(-8).reverse()),
    dispatchedRounds: hydrateRounds(dispatched.slice(-8).reverse()),
  };
}

function accumulateHeavyItem(map, item) {
  const existing = map.get(item.key);
  if (existing) {
    existing.bytes += item.bytes;
    existing.tokens += item.tokens;
    existing.stepIndex = item.stepIndex;
  } else {
    map.set(item.key, { ...item });
  }
}

function pct(part, total) {
  if (!total || total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function buildSessionSelfCheckGuard(t, scopeLabel) {
  const cid = t.session.conversationId || 'unknown';
  const fallbackCmd =
    `node --experimental-sqlite --no-warnings -e "import(process.env.HOME+'/.gemini/config/plugins/agy-glass-console/src/telemetry.mjs').then(({LocalTelemetryStore})=>{const d=new LocalTelemetryStore().getTelemetry('<你的Conversation ID>');console.log(JSON.stringify({session:d.session,model:d.model,context:d.context,cache:d.cache,modelUsage:d.modelUsage,topHeavyItems:d.topHeavyItems},null,2));})"`;
  return [
    `[会话防串味自检] 下方快照采自面板当前选中的会话 ${cid}（${t.session.title}）。`,
    `回答前必须先核对你当前系统上下文中的 Conversation ID：`,
    `1. 若与 ${cid} 完全一致：直接基于下方快照输出中文${scopeLabel}结论（零额外读盘）；`,
    `2. 若不一致（说明你开了多条并行会话导致面板跟随到了别的会话）：严禁分析下方其他会话快照，立即运行 1 条只读命令读取你当前真实会话数据：${fallbackCmd}，再严格针对【当前正在进行的这段对话】输出中文${scopeLabel}结论，并在末尾提醒用户将面板顶栏切回当前会话。`,
  ];
}

function buildChipPayloads(t) {
  const topLines =
    t.topHeavyItems.length > 0
      ? t.topHeavyItems
          .map(
            (x) =>
              `${x.rank}. ${x.sanitizedPath} (${x.toolName}, ~${fmtNum(x.estimatedTokens)} tok, ${(
                x.sizeBytes / 1024
              ).toFixed(1)} KB)`,
          )
          .join('\n')
      : 'No heavy file/tool steps recorded yet.';

  return [
    {
      id: 'health_checkup',
      title: '上下文体检',
      subtitle: `${t.context.compactionPercent}% · 命中 ${t.cache.lastTurnHitRate}%`,
      accent: 'blue',
      text: [
        `[Agy Glass Console · Context & Cache Health Checkup]`,
        ...buildSessionSelfCheckGuard(t, '上下文体检'),
        `Session ID: ${t.session.conversationId}`,
        `Session: ${t.session.title} (${t.session.conversationId.slice(0, 8)})`,
        `Model: ${t.model.displayName}`,
        `Active Context: ${fmtNum(t.context.totalContextTokens)} tokens`,
        `Compaction Budget: ${t.context.compactionPercent}% of ${fmtNum(t.model.compactionBudget)} (${
          t.context.totalContextTokens > t.model.compactionBudget
            ? `exceeded by ${fmtNum(t.context.totalContextTokens - t.model.compactionBudget)}`
            : `${fmtNum(t.context.tokensUntilCompaction)} remaining`
        }, status: ${t.context.compactionWarningLevel})`,
        `Native Window: ${t.context.nativePercent}% of ${fmtNum(t.model.nativeLimit)}`,
        `Breakdown: Cached ${fmtNum(t.context.cachedPrefixTokens)} | Fresh ${fmtNum(t.context.freshInputTokens)} | Tools ~${fmtNum(t.context.toolOutputTokens)} | Thinking ~${fmtNum(t.context.thinkingTokens)} | Output ${fmtNum(t.context.modelOutputTokens)}`,
        `Last Turn Cache Hit: ${t.cache.lastTurnHitRate}% (${fmtNum(t.context.cachedPrefixTokens)} cached / ${fmtNum(t.context.totalContextTokens)} total)`,
        `Session Avg Cache Hit: ${t.cache.sessionAvgHitRate}% (${fmtNum(t.cache.totalCacheReadTokens)} / ${fmtNum(t.cache.totalPromptTokens)} cumulative prompt tokens)`,
        ...(t.modelUsage?.distinctModelCount > 1
          ? [
              `Model Mix (${t.modelUsage.distinctModelCount} models): ${t.modelUsage.models
                .map((m) => `${m.displayName} ${m.turns}t/${m.avgHitRate}%`)
                .join(' | ')}`,
              `Switches: ${t.modelUsage.switchCount} (${t.modelUsage.coldSwitchCount} cold miss, ${fmtNum(t.modelUsage.coldSwitchFreshTokens)} fresh tok)`,
            ]
          : []),
        `Generation Speed: ${t.speed.avgTokPerSec ? `${t.speed.avgTokPerSec} tok/s avg (${t.speed.lastTurnTokPerSec} tok/s last)` : 'N/A (insufficient timestamp delta)'}`,
        `Guidance: Diagnose whether context pressure or cache drops require compaction or a fresh session.`,
      ].join('\n'),
    },
    {
      id: 'compact_with_summary',
      title: '一键压缩',
      action: 'compact',
      subtitle:
        t.context.compactionWarningLevel === 'critical' ||
        t.context.compactionWarningLevel === 'warning'
          ? '建议压缩 · 复制 /compact'
          : '清胶囊 + 复制 /compact',
      accent: 'violet',
      text: '',
    },
    {
      id: 'session_handoff',
      title: '会话交接单',
      subtitle: '换新会话用',
      accent: 'emerald',
      text: [
        `[Agy Glass Console · New Session Handoff Directive]`,
        `任务：仅基于【当前正在进行的这段对话】，生成一份可直接复制粘贴到全新会话无缝续跑的自包含中文「会话交接单」。`,
        ``,
        `执行要求：`,
        `1. 按需轻量只读核验：若本会话涉及本地目录、代码仓库、分支或运行中服务，动笔前必须先用只读方式核对当前真实路径、未提交改动与运行态，以最新核验结果为准（纯讨论类任务自动跳过；严禁凭旧记忆编造，也严禁借核验修改文件或重启服务）。`,
        `2. 高信噪比提纯：按任务复杂度自然展开、不限死字数；删去探索过程中的试错流水账，但不得省略关键路径、已定约束、验证结论与已踩坑事实；严禁包含 API Key、Token 或密码等敏感凭证。`,
        ``,
        `输出格式（全文包在单个四反引号 \`\`\`\`markdown 代码块内，内部避免嵌套三反引号代码块；不涉及项写“无”）：`,
        `- 首行固定写：「请接手以下任务，不要复述交接单，直接按末尾「新会话首步启动动作」开始：」`,
        `1. 核心目标与当前进展：一句话目标、已完成事项与当前停靠节点。`,
        `2. 已拍板决策与约束红线：最终选定方案、用户明确偏好及不可触发的禁区。`,
        `3. 核验后的现状与关键路径：精确路径、改动／分支或版本状态、运行态及最近真实验证结论。`,
        `4. 剩余待办与避坑要点：按优先级排列的后续事项，以及已踩过的坑与根因。`,
        `5. 新会话首步启动动作：明确新会话收到后第 1 步先只读核对什么，或先向用户确认哪个问题再动手。`,
      ].join('\n'),
    },
    {
      id: 'top_cost_files',
      title: '高耗文件瘦身',
      subtitle: `Top ${t.topHeavyItems.length} 喂给 AI`,
      accent: 'amber',
      text: [
        `[Agy Glass Console · Top Token-Heavy Steps & Files (Sanitized)]`,
        ...buildSessionSelfCheckGuard(t, '高耗文件瘦身'),
        `Session ID: ${t.session.conversationId}`,
        `Session: ${t.session.title}`,
        topLines,
        `Please review these top token-consuming files/steps and suggest which ones can be skipped, read by smaller line ranges, or excluded to save context budget.`,
        `Note: Paths are sanitized and volumes are metadata-only; no raw file contents included.`,
      ].join('\n'),
    },
  ];
}

function buildEmptyTelemetry() {
  return {
    generatedAt: new Date().toISOString(),
    session: {
      conversationId: '',
      title: 'No Local Sessions Found',
      status: 'idle',
      selectionSource: 'none',
      stepCount: 0,
      plannerTurnCount: 0,
      lastModifiedTime: null,
      transcriptBytes: 0,
      compactionCount: 0,
      lastCompactionAt: null,
    },
    model: {
      rawId: 'unknown',
      displayName: 'Antigravity Model',
      nativeLimit: 1_000_000,
      compactionBudget: 256_000,
      budgetSource: 'calibrated',
    },
    modelUsage: {
      distinctModelCount: 0,
      switchCount: 0,
      coldSwitchCount: 0,
      coldSwitchFreshTokens: 0,
      models: [],
    },
    context: {
      totalContextTokens: 0,
      totalVisualTokens: 0,
      cachedPrefixTokens: 0,
      freshInputTokens: 0,
      toolOutputTokens: 0,
      thinkingTokens: 0,
      modelOutputTokens: 0,
      compactionPercent: 0,
      nativePercent: 0,
      tokensUntilCompaction: 256_000,
      compactionWarningLevel: 'healthy',
      breakdown: [],
    },
    cache: {
      lastTurnHitRate: 0,
      sessionAvgHitRate: 0,
      totalCacheReadTokens: 0,
      totalPromptTokens: 0,
      totalOutputTokens: 0,
    },
    speed: {
      lastTurnTokPerSec: null,
      avgTokPerSec: null,
      sampleCount: 0,
      hasTimestamps: false,
    },
    trend: [],
    topHeavyItems: [],
    orchestration: {
      totalRounds: 0,
      dispatchedRoundCount: 0,
      recentRounds: [],
      dispatchedRounds: [],
    },
    sessions: [],
    chips: [],
  };
}
