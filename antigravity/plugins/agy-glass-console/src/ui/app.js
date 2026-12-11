import {
  App,
  applyDocumentTheme,
} from '@modelcontextprotocol/ext-apps';
import { z } from 'zod';

const state = {
  telemetry: null,
  lastTelemetrySig: '',
  lastSessionsSig: '',
  selectedConversationId: '',
  userPinnedSession: false,
  lastPinRendered: null,
  scaleMode: 'compaction', // 'compaction' | 'native'
  viewMode: 'bar', // 'bar' | 'grid'
  orchSelectedRoundIndex: null, // null = latest round
  currentTheme: 'dark',
  userThemeOverride: null, // null | 'dark' | 'light'
  mountedChipIds: new Set(),
  mountedAtConvId: '',
  mountedAtTurnCount: 0,
  mountedAtStepCount: 0,
  mountedAtTranscriptBytes: 0,
  mountedAtLatestMs: 0,
  mountedSessionSteps: new Map(),
  pendingCompactChip: null,
  showPreview: false,
  isConnectedToHost: false,
  canUpdateModelContext: false,
  canSendMessage: false,
  canCallServerTools: false,
  isFetching: false,
};

// Disable SDK autoResize loop (which mutates html.style.height = "max-content" on every rAF/ResizeObserver)
const app = new App({ name: 'Agy Glass Console', version: '1.0.0' }, {}, { autoResize: false });

const $ = (id) => document.getElementById(id);

const els = {
  sessionSelect: $('sessionSelect'),
  sessionPinBtn: $('sessionPinBtn'),
  sessionPinIcon: $('sessionPinIcon'),
  sessionPinText: $('sessionPinText'),
  chipStatusPill: $('chipStatusPill'),
  chipStatusText: $('chipStatusText'),
  clearChipsTopBtn: $('clearChipsTopBtn'),
  clearChipsBtn: $('clearChipsBtn'),
  themeToggleBtn: $('themeToggleBtn'),
  refreshBtn: $('refreshBtn'),
  scaleBtnCompaction: $('scaleBtnCompaction'),
  scaleBtnNative: $('scaleBtnNative'),
  compactionBadge: $('compactionBadge'),
  gaugePercent: $('gaugePercent'),
  gaugeRatio: $('gaugeRatio'),
  rulerCardCompaction: $('rulerCardCompaction'),
  rulerCardNative: $('rulerCardNative'),
  compactionRulerMeta: $('compactionRulerMeta'),
  compactionBarFill: $('compactionBarFill'),
  nativeRulerMeta: $('nativeRulerMeta'),
  nativeBarFill: $('nativeBarFill'),
  breakdownTotalTitle: $('breakdownTotalTitle'),
  stackedBarContainer: $('stackedBarContainer'),
  visualGridContainer: $('visualGridContainer'),
  breakdownLegend: $('breakdownLegend'),
  modelName: $('modelName'),
  kpiLastHit: $('kpiLastHit'),
  kpiLastHitNote: $('kpiLastHitNote'),
  kpiAvgHit: $('kpiAvgHit'),
  kpiAvgHitNote: $('kpiAvgHitNote'),
  kpiColdMiss: $('kpiColdMiss'),
  kpiColdMissNote: $('kpiColdMissNote'),
  kpiTurns: $('kpiTurns'),
  kpiCompactions: $('kpiCompactions'),
  modelMixBox: $('modelMixBox'),
  modelCountBadge: $('modelCountBadge'),
  modelSwitchMeta: $('modelSwitchMeta'),
  modelMixList: $('modelMixList'),
  chartRangeLabel: $('chartRangeLabel'),
  trendChart: $('trendChart'),
  heavyList: $('heavyList'),
  orchSummaryTag: $('orchSummaryTag'),
  orchRoundSelect: $('orchRoundSelect'),
  orchSingleCard: $('orchSingleCard'),
  chipsGrid: $('chipsGrid'),
  chipCapabilityHint: $('chipCapabilityHint'),
  lastUpdatedMeta: $('lastUpdatedMeta'),
  togglePreviewBtn: $('togglePreviewBtn'),
  chipPreviewBox: $('chipPreviewBox'),
  confirmModal: $('confirmModal'),
  confirmModalDesc: $('confirmModalDesc'),
  confirmCancelBtn: $('confirmCancelBtn'),
  confirmOkBtn: $('confirmOkBtn'),
  toast: $('toast'),
};

let toastTimer = null;
function showToast(msg) {
  if (!els.toast) return;
  els.toast.textContent = msg;
  els.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('visible');
  }, 2400);
}

function updateThemeButtonIcon(theme) {
  if (!els.themeToggleBtn) return;
  if (theme === 'dark') {
    els.themeToggleBtn.title = '当前：曜石深色玻璃（点击切换磨砂浅色玻璃）';
    els.themeToggleBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  } else {
    els.themeToggleBtn.title = '当前：磨砂浅色玻璃（点击切换曜石深色玻璃）';
    els.themeToggleBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  }
}

function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  state.currentTheme = normalized;
  document.documentElement.setAttribute('data-theme', normalized);
  document.body.classList.toggle('theme-dark', normalized === 'dark');
  document.body.classList.toggle('theme-light', normalized === 'light');
  updateThemeButtonIcon(normalized);
  try {
    applyDocumentTheme(normalized);
  } catch {
    // ignore outside host
  }
}

function fmtCompact(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString('en-US');
}

function fmtExact(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtBytes(bytes) {
  const b = Number(bytes || 0);
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
}

function warningMeta(level) {
  switch (level) {
    case 'critical':
      return { text: '即将压缩', cls: 'critical' };
    case 'warning':
      return { text: '压缩预警', cls: 'warning' };
    case 'elevated':
      return { text: '平稳增长', cls: 'elevated' };
    default:
      return { text: '上下文充裕', cls: 'healthy' };
  }
}

function chipIconSvg(id) {
  switch (id) {
    case 'health_checkup':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;
    case 'compact_with_summary':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></svg>`;
    case 'top_cost_files':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
    default:
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16"/><path d="M14 6l6 6-6 6"/></svg>`;
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateSessionPinUI() {
  if (!els.sessionPinBtn) return;
  const pinned = Boolean(state.userPinnedSession);
  if (state.lastPinRendered === pinned) return;
  state.lastPinRendered = pinned;
  els.sessionPinBtn.classList.toggle('pinned', pinned);
  els.sessionPinBtn.setAttribute('aria-pressed', String(pinned));
  if (pinned) {
    els.sessionPinBtn.title = '已锁定在此会话，不受任何并行会话或窗口切换影响（点击恢复跟随当前窗口）';
    if (els.sessionPinText) els.sessionPinText.textContent = '已锁定';
    if (els.sessionPinIcon) {
      els.sessionPinIcon.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
    }
  } else {
    els.sessionPinBtn.title = '自动绑定当前聚焦窗口的对话（点击可死锁在当前会话不变）';
    if (els.sessionPinText) els.sessionPinText.textContent = '跟随窗口';
    if (els.sessionPinIcon) {
      els.sessionPinIcon.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/></svg>`;
    }
  }
}

function renderSessionSelector(t) {
  updateSessionPinUI();
  const sessions = Array.isArray(t.sessions) ? t.sessions : [];
  if (!sessions.length) {
    if (state.lastSessionsSig !== 'empty') {
      state.lastSessionsSig = 'empty';
      els.sessionSelect.innerHTML = `<option value="">未发现本地会话</option>`;
    }
    return;
  }
  const activeId = t.session?.conversationId || '';
  state.selectedConversationId = activeId;
  const sig =
    activeId +
    '|' +
    sessions.map((s) => `${s.conversationId}:${s.title}`).join(',');
  if (sig === state.lastSessionsSig) return;
  state.lastSessionsSig = sig;
  els.sessionSelect.innerHTML = sessions
    .map((s) => {
      const selected = s.conversationId === activeId ? 'selected' : '';
      const shortId = s.conversationId.slice(0, 6);
      return `<option value="${escapeHtml(s.conversationId)}" ${selected}>${escapeHtml(s.title)} (${shortId}…)</option>`;
    })
    .join('');
}

function renderContextGauge(t) {
  const ctx = t.context;
  const model = t.model;
  const isNative = state.scaleMode === 'native';
  const denom = isNative ? model.nativeLimit : model.compactionBudget;
  const pct = isNative ? ctx.nativePercent : ctx.compactionPercent;
  const remaining = Math.max(0, denom - ctx.totalContextTokens);

  els.scaleBtnCompaction.textContent = `压缩预算 ${fmtCompact(model.compactionBudget)}`;
  els.scaleBtnNative.textContent = `原生上限 ${fmtCompact(model.nativeLimit)}`;

  const wm = warningMeta(ctx.compactionWarningLevel);
  els.compactionBadge.textContent = wm.text;
  els.compactionBadge.className = `badge ${wm.cls}`;

  els.gaugePercent.textContent = `${pct.toFixed(1)}%`;
  els.gaugeRatio.textContent = `${fmtExact(ctx.totalContextTokens)} / ${fmtExact(denom)} tok · 剩余 ${fmtCompact(remaining)}`;

  // Dual glowing ruler bars
  els.rulerCardCompaction.classList.toggle('focused', !isNative);
  els.rulerCardNative.classList.toggle('focused', isNative);
  els.compactionRulerMeta.textContent = `${ctx.compactionPercent.toFixed(1)}% · ${fmtCompact(ctx.totalContextTokens)} / ${fmtCompact(model.compactionBudget)}`;
  els.compactionBarFill.style.width = `${Math.min(100, ctx.compactionPercent).toFixed(1)}%`;

  els.nativeRulerMeta.textContent = `${ctx.nativePercent.toFixed(1)}% · ${fmtCompact(ctx.totalContextTokens)} / ${fmtCompact(model.nativeLimit)}`;
  els.nativeBarFill.style.width = `${Math.min(100, ctx.nativePercent).toFixed(1)}%`;

  // Breakdown stacked bar (relative to totalVisualTokens so every segment is clearly visible)
  const breakdown = Array.isArray(ctx.breakdown) ? ctx.breakdown : [];
  const totalVisual = Math.max(1, ctx.totalVisualTokens || ctx.totalContextTokens);
  els.breakdownTotalTitle.textContent = `最新轮次构成拆解 (${fmtExact(ctx.totalVisualTokens)} tok)`;

  for (const seg of breakdown) {
    const el = document.getElementById(`seg-${seg.id}`);
    if (!el) continue;
    const rawW = (seg.tokens / totalVisual) * 100;
    const visualW = seg.tokens > 0 ? Math.max(1.4, rawW) : 0;
    el.style.width = `${visualW.toFixed(2)}%`;
    el.title = `${seg.label} (${seg.labelZh}): ${fmtExact(seg.tokens)} tokens (${seg.percent.toFixed(1)}%)`;
  }

  // 100-Cell Visual Grid
  els.stackedBarContainer.classList.toggle('hidden', state.viewMode !== 'bar');
  els.visualGridContainer.classList.toggle('hidden', state.viewMode !== 'grid');

  if (state.viewMode === 'grid') {
    const safeDenom = Math.max(1, denom);
    const totalCells = 100;
    const cellClasses = [];
    for (const seg of breakdown) {
      const count = Math.round((seg.tokens / safeDenom) * totalCells);
      for (let i = 0; i < count && cellClasses.length < totalCells; i++) {
        cellClasses.push(seg.id);
      }
    }
    while (cellClasses.length < totalCells) cellClasses.push('empty');
    const boundaryIdx =
      isNative && model.nativeLimit > 0
        ? Math.min(99, Math.max(0, Math.round((model.compactionBudget / model.nativeLimit) * 100) - 1))
        : -1;
    els.visualGridContainer.innerHTML = cellClasses
      .map((c, idx) => {
        const cls = [
          'grid-cell',
          c === 'empty' ? '' : c,
          idx === boundaryIdx ? 'compaction-boundary' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const title = idx === boundaryIdx ? ' title="Antigravity 压缩触发预算线"' : '';
        return `<div class="${cls}"${title}></div>`;
      })
      .join('');
  }

  // 5-Part Breakdown Tiles
  els.breakdownLegend.innerHTML = breakdown
    .map(
      (seg) => `
      <div class="legend-item">
        <div class="legend-head">
          <span class="legend-dot ${escapeHtml(seg.id)}"></span>
          <span>${escapeHtml(seg.label)}</span>
        </div>
        <div class="legend-val num">${fmtCompact(seg.tokens)}</div>
        <div class="legend-pct num">${seg.percent.toFixed(1)}% · ${escapeHtml(seg.labelZh)}</div>
      </div>`,
    )
    .join('');
}

function renderTelemetryAndChart(t) {
  const distinctModels = t.modelUsage?.distinctModelCount || 0;
  els.modelName.textContent =
    distinctModels > 1
      ? `${t.model.displayName} · 共 ${distinctModels} 模型`
      : t.model.displayName;

  els.kpiLastHit.textContent = `${t.cache.lastTurnHitRate.toFixed(1)}%`;
  els.kpiLastHitNote.textContent = `命中 ${fmtCompact(t.context.cachedPrefixTokens)} tok`;

  els.kpiAvgHit.textContent = `${t.cache.sessionAvgHitRate.toFixed(1)}%`;
  els.kpiAvgHitNote.textContent = `累计命中 ${fmtCompact(t.cache.totalCacheReadTokens)}`;

  const coldCount = Number(t.modelUsage?.coldSwitchCount || 0);
  const coldTok = Number(t.modelUsage?.coldSwitchFreshTokens || 0);
  els.kpiColdMiss.textContent = String(coldCount);
  els.kpiColdMissNote.textContent =
    coldCount > 0 ? `重读 ${fmtCompact(coldTok)} tok` : '缓存全程热命中';

  els.kpiTurns.textContent = String(t.session.plannerTurnCount || 0);
  els.kpiCompactions.textContent = `已压缩 ${t.session.compactionCount || 0} 次`;

  // Session Model Mix & Switch Cache Impact (global session overview inside Card 2)
  renderModelMix(t);

  const trend = Array.isArray(t.trend) ? t.trend : [];
  if (trend.length === 0) {
    els.chartRangeLabel.textContent = '暂无轮次数据';
    els.trendChart.innerHTML = `<text x="230" y="62" text-anchor="middle" fill="currentColor" opacity="0.4" font-size="12">等待首轮对话记录</text>`;
    return;
  }

  const firstTurn = trend[0].turnNumber;
  const lastTurn = trend[trend.length - 1].turnNumber;
  const hasSwitchInWindow = trend.some((p) => p.isModelSwitch);
  els.chartRangeLabel.textContent = hasSwitchInWindow
    ? `Turn ${firstTurn}–${lastTurn} · 含切换`
    : `Turn ${firstTurn}–${lastTurn}`;

  const W = 460;
  const H = 116;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 18;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const peak = Math.max(...trend.map((p) => p.totalIn));
  const maxVal = Math.max(10_000, peak * 1.12);

  const xAt = (idx) =>
    trend.length === 1 ? padL + innerW / 2 : padL + (idx / (trend.length - 1)) * innerW;
  const yAt = (val) => padT + innerH - Math.min(1, val / maxVal) * innerH;

  const totalPts = trend.map((p, i) => [xAt(i), yAt(p.totalIn)]);
  const cachePts = trend.map((p, i) => [xAt(i), yAt(p.cacheReadTokens)]);

  const linePath = (pts) =>
    pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaPath = (pts) =>
    `${linePath(pts)} L${pts[pts.length - 1][0].toFixed(1)},${(padT + innerH).toFixed(1)} L${pts[0][0].toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const gridLines = [0.25, 0.5, 0.75, 1].map((frac) => {
    const y = padT + innerH * (1 - frac);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.08" stroke-dasharray="3 4"/>`;
  });

  const compactionMarkers = trend
    .map((p, i) =>
      p.isPostCompaction
        ? `<line x1="${xAt(i).toFixed(1)}" y1="${padT}" x2="${xAt(i).toFixed(1)}" y2="${padT + innerH}" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="3 3"/>`
        : '',
    )
    .join('');

  const switchMarkers = trend
    .map((p, i) => {
      if (!p.isModelSwitch) return '';
      const x = xAt(i).toFixed(1);
      const yCache = yAt(p.cacheReadTokens).toFixed(1);
      const strokeColor = p.isColdSwitchMiss ? '#fb7185' : '#a78bfa';
      const title = escapeHtml(
        p.isColdSwitchMiss
          ? `Turn ${p.turnNumber} 切换至 ${p.modelDisplay || p.model}（冷启动，命中 ${p.hitRate}%）`
          : `Turn ${p.turnNumber} 切换至 ${p.modelDisplay || p.model}（热缓存，命中 ${p.hitRate}%）`,
      );
      return `<g><title>${title}</title><line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + innerH}" stroke="${strokeColor}" stroke-opacity="0.72" stroke-width="1.4" stroke-dasharray="2 2"/><circle cx="${x}" cy="${yCache}" r="3.4" fill="${strokeColor}" stroke="#ffffff" stroke-width="1.2"/></g>`;
    })
    .join('');

  const lastPt = totalPts[totalPts.length - 1];
  els.trendChart.innerHTML = `
    <defs>
      <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#818cf8" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#818cf8" stop-opacity="0.01"/>
      </linearGradient>
      <linearGradient id="gradCache" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.01"/>
      </linearGradient>
    </defs>
    ${gridLines.join('')}
    ${compactionMarkers}
    <path d="${areaPath(totalPts)}" fill="url(#gradTotal)"/>
    <path d="${areaPath(cachePts)}" fill="url(#gradCache)"/>
    <path d="${linePath(totalPts)}" fill="none" stroke="#818cf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${linePath(cachePts)}" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    ${switchMarkers}
    <circle cx="${lastPt[0].toFixed(1)}" cy="${lastPt[1].toFixed(1)}" r="4" fill="#38bdf8" stroke="#ffffff" stroke-width="1.5"/>
    <text x="${padL}" y="${H - 3}" fill="currentColor" opacity="0.45" font-size="10">0</text>
    <text x="${W - padR}" y="${H - 3}" text-anchor="end" fill="currentColor" opacity="0.45" font-size="10">峰值 ${fmtCompact(peak)}</text>
  `;
}

function renderTopHeavy(t) {
  const items = Array.isArray(t.topHeavyItems) ? t.topHeavyItems : [];
  if (!items.length) {
    els.heavyList.innerHTML = `<div class="kpi-note">当前会话尚未记录高开销文件或工具步骤。</div>`;
    return;
  }

  els.heavyList.innerHTML = items
    .map((item) => {
      const clickable = Boolean(item.fileUri);
      const cls = clickable ? 'heavy-row clickable' : 'heavy-row';
      const dataAttr = clickable ? `data-file-uri="${escapeHtml(item.fileUri)}"` : '';
      const openIcon = clickable
        ? `<svg class="heavy-open-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`
        : '';
      return `
        <div class="${cls}" ${dataAttr} ${clickable ? 'role="button" tabindex="0" title="点击在 Antigravity 侧栏打开该文件"' : ''}>
          <div class="heavy-rank num">${item.rank}</div>
          <div class="heavy-main">
            <div class="heavy-title-line">
              <span class="heavy-label">${escapeHtml(item.label)}</span>
              <span class="heavy-tool-tag">${escapeHtml(item.toolName)}</span>
            </div>
            <div class="heavy-path">${escapeHtml(item.sanitizedPath)}</div>
          </div>
          <div class="heavy-right">
            <div>
              <div class="heavy-tokens num">~${fmtCompact(item.estimatedTokens)}</div>
              <div class="heavy-size num">${fmtBytes(item.sizeBytes)}</div>
            </div>
            ${openIcon}
          </div>
        </div>
      `;
    })
    .join('');

  els.heavyList.querySelectorAll('.heavy-row.clickable').forEach((row) => {
    const open = () => openFileInAuxPane(row.getAttribute('data-file-uri'));
    row.addEventListener('click', open);
    row.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        open();
      }
    });
  });
}

function fmtShortTime(iso) {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderModelMix(t) {
  const mu = t.modelUsage || {};
  const models = Array.isArray(mu.models) ? mu.models : [];
  const distinctCount = mu.distinctModelCount || models.length || 0;
  els.modelCountBadge.textContent = `${distinctCount || 1} 个模型`;

  const swCount = Number(mu.switchCount || 0);
  const coldCount = Number(mu.coldSwitchCount || 0);
  const coldTok = Number(mu.coldSwitchFreshTokens || 0);
  els.modelSwitchMeta.className = 'model-switch-meta num';
  if (swCount === 0) {
    els.modelSwitchMeta.textContent = '单模型运行 · 无切换损耗';
  } else if (coldCount === 0) {
    els.modelSwitchMeta.classList.add('ok');
    els.modelSwitchMeta.textContent = `切换 ${swCount} 次 · 双缓存热命中`;
  } else {
    els.modelSwitchMeta.classList.add('warn');
    els.modelSwitchMeta.textContent = `切换 ${swCount} 次 · 冷启动 ${coldCount} 次 (+${fmtCompact(coldTok)} tok)`;
  }

  const mixPalette = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24'];
  if (models.length === 0) {
    els.modelMixList.innerHTML = `<div class="kpi-note">等待模型调用记录…</div>`;
    return;
  }

  els.modelMixList.innerHTML = models
    .map((m, idx) => {
      const dotColor = mixPalette[idx % mixPalette.length];
      const latestTag = m.isLatest ? `<span class="model-mix-latest">最新</span>` : '';
      const barW = Math.max(4, Math.min(100, Number(m.sharePercent || 0)));
      return `
        <div class="model-mix-item ${m.isLatest ? 'is-latest' : ''}">
          <div class="model-mix-top">
            <span class="model-mix-left">
              <span class="model-mix-dot" style="background:${dotColor}"></span>
              <span class="model-mix-name">${escapeHtml(m.displayName)}</span>
              ${latestTag}
            </span>
            <span class="model-mix-stats num">${m.turns} 轮 · 占 ${m.sharePercent.toFixed(1)}% · 均命中 ${m.avgHitRate.toFixed(1)}%</span>
          </div>
          <div class="model-mix-bar">
            <div class="model-mix-bar-fill" style="width:${barW}%;background:${dotColor}"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderOrchestrationTimeline(t) {
  const orch = t.orchestration || {};
  const totalRounds = Number(orch.totalRounds || 0);
  const dispatchedCount = Number(orch.dispatchedRoundCount || 0);
  els.orchSummaryTag.textContent =
    dispatchedCount > 0 ? `${totalRounds} 轮 · ${dispatchedCount} 次分派` : `${totalRounds} 轮`;

  const list = Array.isArray(orch.recentRounds) ? orch.recentRounds : [];

  if (list.length === 0) {
    state.orchSelectedRoundIndex = null;
    els.orchRoundSelect.innerHTML = `<option value="">暂无轮次</option>`;
    els.orchRoundSelect.disabled = true;
    els.orchSingleCard.innerHTML = `<div class="kpi-note">当前会话尚未记录多轮对话步骤。</div>`;
    return;
  }

  els.orchRoundSelect.disabled = false;
  const selectedExists =
    state.orchSelectedRoundIndex != null &&
    list.some((item) => item.roundIndex === state.orchSelectedRoundIndex);
  const activeRound = selectedExists
    ? list.find((item) => item.roundIndex === state.orchSelectedRoundIndex)
    : list[0];
  state.orchSelectedRoundIndex = activeRound.roundIndex;

  els.orchRoundSelect.innerHTML = list
    .map((item, idx) => {
      const dispatchSuffix = item.kind !== 'direct' ? ' · 分派' : '';
      const label = idx === 0 ? `最新轮${dispatchSuffix}` : `上 ${idx} 轮${dispatchSuffix}`;
      const selectedAttr = item.roundIndex === activeRound.roundIndex ? 'selected' : '';
      return `<option value="${item.roundIndex}" ${selectedAttr}>${escapeHtml(label)}</option>`;
    })
    .join('');

  const r = activeRound;
  const timeLabel = fmtShortTime(r.timestamp);
  const timeHtml = timeLabel ? `<span class="orch-time num">${escapeHtml(timeLabel)}</span>` : '';

  const lanes = [];
  if (r.planner) {
    const coldHtml =
      r.planner.coldMissCount > 0
        ? `<span class="orch-cold-tag">${r.planner.coldMissCount} 次冷启动</span>`
        : '';
    lanes.push(`
      <div class="orch-duty-row">
        <div class="orch-duty-top">
          <span class="orch-lane-left">
            <span class="orch-role-tag planner">主脑</span>
            <span class="orch-model-name">${escapeHtml(r.planner.modelDisplay)}</span>
          </span>
          <span class="orch-lane-stats num">
            <span>${r.planner.turns} 步 · 当轮均命中 ${r.planner.avgHitRate.toFixed(1)}%</span>
            ${coldHtml}
          </span>
        </div>
        <div class="orch-duty-desc">负责：${escapeHtml(r.plannerTask || '纯文本问答回复（无工具调用）')}</div>
      </div>
    `);
  }

  if (r.executor) {
    const coldHtml =
      r.executor.coldMissCount > 0
        ? `<span class="orch-cold-tag">${r.executor.coldMissCount} 次冷启动</span>`
        : '';
    lanes.push(`
      <div class="orch-duty-row">
        <div class="orch-duty-top">
          <span class="orch-lane-left">
            <span class="orch-role-tag executor">执行</span>
            <span class="orch-model-name">${escapeHtml(r.executor.modelDisplay)}</span>
          </span>
          <span class="orch-lane-stats num">
            <span>${r.executor.turns} 步 · 当轮均命中 ${r.executor.avgHitRate.toFixed(1)}%</span>
            ${coldHtml}
          </span>
        </div>
        <div class="orch-duty-desc">负责：${escapeHtml(r.executorTask || '执行常规操作与验证')}</div>
      </div>
    `);
  }

  for (const sa of r.subagents || []) {
    const modelLabel = sa.actualModelDisplay
      ? `${sa.actualModelDisplay} · ${sa.typeName}`
      : `${sa.typeName} (${sa.model})`;
    const statsHtml =
      sa.turns > 0 && sa.avgHitRate != null
        ? `<span class="orch-lane-stats num">${sa.turns} 步 · 独立缓存均命中 ${sa.avgHitRate.toFixed(1)}%</span>`
        : `<span class="orch-lane-stats">独立子任务</span>`;
    lanes.push(`
      <div class="orch-duty-row">
        <div class="orch-duty-top">
          <span class="orch-lane-left">
            <span class="orch-role-tag subagent">子体</span>
            <span class="orch-model-name">${escapeHtml(modelLabel)}</span>
          </span>
          ${statsHtml}
        </div>
        <div class="orch-duty-desc">负责：${escapeHtml(sa.role)}</div>
      </div>
    `);
  }

  els.orchSingleCard.innerHTML = `
    <div class="orch-head">
      <div class="orch-head-left">
        <span class="orch-round-num num">第 ${r.roundIndex} 轮</span>
        <span class="orch-prompt">${escapeHtml(r.userPromptPreview)}</span>
      </div>
      <div class="orch-head-right">
        ${timeHtml}
        <span class="orch-kind-badge ${escapeHtml(r.kind)}">${escapeHtml(r.kindLabel)}</span>
      </div>
    </div>
    <div class="orch-lanes">${lanes.join('')}</div>
  `;
}

async function openFileInAuxPane(fileUri) {
  if (!fileUri) return;
  if (!state.isConnectedToHost) {
    showToast('预览模式：将在宿主侧栏打开文件');
    return;
  }
  try {
    const res = await app.request(
      {
        method: 'com.google.antigravity/toggle-aux-pane',
        params: { tabType: 'fileView', uri: fileUri },
      },
      z.object({ isError: z.boolean().optional() }).passthrough(),
    );
    if (res?.isError) {
      showToast(
        state.canUpdateModelContext
          ? '该文件不在当前工作区内，宿主不支持侧栏直接打开'
          : '当前全屏视图不支持侧栏打开，请在侧栏面板中使用',
      );
    } else {
      showToast('已在侧栏打开文件');
    }
  } catch {
    showToast('当前宿主视图不支持 toggle-aux-pane');
  }
}

function renderChips(t) {
  const chips = Array.isArray(t.chips) ? t.chips : [];
  els.chipsGrid.innerHTML = chips
    .map((chip) => {
      const mounted = state.mountedChipIds.has(chip.id);
      return `
        <button type="button" class="glass-chip ${mounted ? 'mounted' : ''}" data-chip-id="${escapeHtml(chip.id)}" aria-pressed="${mounted}">
          <div class="chip-top">
            <span class="chip-icon">${chipIconSvg(chip.id)}</span>
            <span class="chip-check" aria-hidden="true">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </span>
          </div>
          <div class="chip-title">${escapeHtml(chip.title)}</div>
          <div class="chip-sub">${escapeHtml(chip.subtitle)}</div>
        </button>
      `;
    })
    .join('');

  els.chipsGrid.querySelectorAll('.glass-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleChip(btn.getAttribute('data-chip-id'));
    });
  });

  updateChipStatusUI();
}

function getMountedChipBlocks() {
  const chips = state.telemetry?.chips || [];
  return chips
    .filter((c) => state.mountedChipIds.has(c.id))
    .map((c) => ({ type: 'text', text: c.text }));
}

function updateChipStatusUI() {
  const count = state.mountedChipIds.size;
  els.chipStatusPill.classList.toggle('active', count > 0);
  els.chipStatusText.textContent = count > 0 ? `已挂载 ${count} Chip` : '未挂载 Chip';
  els.clearChipsTopBtn.classList.toggle('hidden', count === 0);
  els.clearChipsBtn.classList.toggle('hidden', count === 0);

  if (state.isConnectedToHost && !state.canUpdateModelContext) {
    els.chipCapabilityHint.textContent =
      '当前为全局全屏视图（无绑定对话）；切换至侧栏 aux_pane 打开即可实时挂载到聊天输入框。';
  } else if (count > 0) {
    els.chipCapabilityHint.textContent = `已通过 app.updateModelContext() 挂载 ${count} 个结构化 Chip 至下一条消息。`;
  } else {
    els.chipCapabilityHint.textContent =
      '面板默认零 Token；点卡片才会把数据喂给 AI。';
  }

  const blocks = getMountedChipBlocks();
  if (state.showPreview) {
    els.chipPreviewBox.classList.remove('hidden');
    els.chipPreviewBox.textContent =
      blocks.length > 0
        ? blocks.map((b) => b.text).join('\n\n────────────────────────\n\n')
        : '尚未勾选任何 Chip。点击上方卡片即可预览将注入下一条消息的精简结构化载荷。';
  } else {
    els.chipPreviewBox.classList.add('hidden');
  }
}

async function syncMountedChipsToHost() {
  const blocks = getMountedChipBlocks();
  updateChipStatusUI();

  if (!state.isConnectedToHost) {
    showToast(
      blocks.length > 0
        ? `已挂载 ${blocks.length} 个 Context Chip（预览模式）`
        : '已清空所有挂载 Chip',
    );
    return;
  }

  if (!state.canUpdateModelContext) {
    showToast('全局视图仅支持预览，请在侧栏面板挂载到输入框');
    return;
  }

  try {
    await app.updateModelContext({ content: blocks });
    showToast(
      blocks.length > 0
        ? `已同步 ${blocks.length} 个 Chip 至聊天输入框`
        : '已清空输入框挂载的 Chip',
    );
  } catch (err) {
    showToast(`挂载失败：${err?.message || '宿主拒绝'}`);
  }
}

function openCompactConfirmModal(chip) {
  state.pendingCompactChip = chip;
  if (els.confirmModalDesc) {
    els.confirmModalDesc.textContent =
      '将向你当前正在聊的窗口附带通用摘要要求并直接发送 /compact，仅作用于当前对话，绝不会压缩错或串入其他会话内容。';
  }
  els.confirmModal?.classList.remove('hidden');
  els.confirmOkBtn?.focus();
}

function closeCompactConfirmModal() {
  state.pendingCompactChip = null;
  els.confirmModal?.classList.add('hidden');
}

async function executeCompactWithSummary(chip) {
  if (!chip) return;
  if (!state.isConnectedToHost) {
    state.mountedChipIds.add(chip.id);
    if (state.telemetry) renderChips(state.telemetry);
    showToast('预览模式：已确认，将挂载摘要并发送 /compact');
    return;
  }

  if (!state.canUpdateModelContext || !state.canSendMessage) {
    state.mountedChipIds.add(chip.id);
    if (state.telemetry) renderChips(state.telemetry);
    if (state.canUpdateModelContext) {
      await syncMountedChipsToHost();
    }
    showToast('当前视图不支持直发，请在侧栏使用或手动输入 /compact');
    return;
  }

  try {
    await app.updateModelContext({ content: [{ type: 'text', text: chip.text }] });
    await app.sendMessage({
      role: 'user',
      content: [{ type: 'text', text: '/compact' }],
    });
    state.mountedChipIds.delete(chip.id);
    if (state.telemetry) renderChips(state.telemetry);
    showToast('已附带摘要指令并发送 /compact');
  } catch (err) {
    if (state.telemetry) renderChips(state.telemetry);
    showToast(`一键压缩失败：${err?.message || '宿主拒绝'}`);
  }
}

function toggleChip(chipId) {
  if (!chipId) return;
  const chip = (state.telemetry?.chips || []).find((c) => c.id === chipId);
  if (chip?.action === 'compact') {
    openCompactConfirmModal(chip);
    return;
  }
  if (state.mountedChipIds.has(chipId)) {
    state.mountedChipIds.delete(chipId);
    if (state.mountedChipIds.size === 0) {
      state.mountedAtConvId = '';
      state.mountedAtTurnCount = 0;
      state.mountedAtStepCount = 0;
      state.mountedAtTranscriptBytes = 0;
      state.mountedAtLatestMs = 0;
      state.mountedSessionSteps.clear();
    }
  } else {
    state.mountedChipIds.add(chipId);
    const sess = state.telemetry?.session;
    state.mountedAtConvId = sess?.conversationId || '';
    state.mountedAtTurnCount = Number(sess?.plannerTurnCount || 0);
    state.mountedAtStepCount = Number(sess?.stepCount || 0);
    state.mountedAtTranscriptBytes = Number(sess?.transcriptBytes || 0);
    state.mountedAtLatestMs = Math.max(
      0,
      ...(state.telemetry?.sessions || []).map((s) => Date.parse(s?.lastModifiedTime || '') || 0),
    );
    state.mountedSessionSteps.clear();
    for (const s of state.telemetry?.sessions || []) {
      if (s?.conversationId) {
        state.mountedSessionSteps.set(s.conversationId, {
          stepCount: Number(s.stepCount || 0),
          lastModifiedMs: Date.parse(s.lastModifiedTime || '') || 0,
          contextTokens: Number(s.contextTokens || 0),
        });
      }
    }
  }
  if (state.telemetry) renderChips(state.telemetry);
  syncMountedChipsToHost();
}

function clearAllChips() {
  if (state.mountedChipIds.size === 0) return;
  state.mountedChipIds.clear();
  state.mountedAtConvId = '';
  state.mountedAtTurnCount = 0;
  state.mountedAtStepCount = 0;
  state.mountedAtTranscriptBytes = 0;
  state.mountedAtLatestMs = 0;
  state.mountedSessionSteps.clear();
  if (state.telemetry) renderChips(state.telemetry);
  syncMountedChipsToHost();
}

function computeTelemetrySignature(t) {
  const s = t.session || {};
  const c = t.context || {};
  const ca = t.cache || {};
  const sp = t.speed || {};
  const mu = t.modelUsage || {};
  const orch = t.orchestration || {};
  const muSig = (mu.models || [])
    .map((m) => `${m.rawId}:${m.turns}:${m.avgHitRate}`)
    .join(',');
  const orchLatest = (orch.recentRounds || [])[0];
  const orchSubSig = (orchLatest?.subagents || [])
    .map((x) => `${x.conversationId || ''}:${x.turns || 0}:${x.avgHitRate ?? ''}`)
    .join(',');
  const orchSig = `${orch.totalRounds || 0}:${orch.dispatchedRoundCount || 0}:${orchLatest?.roundIndex || 0}:${orchLatest?.executor?.turns || 0}:${orchLatest?.planner?.turns || 0}:${orchSubSig}`;
  const topIds = (t.topHeavyItems || [])
    .map((i) => `${i.sanitizedPath}:${i.estimatedTokens}`)
    .join(',');
  const sessSig = (t.sessions || [])
    .map((x) => `${x.conversationId}:${x.title}:${x.stepCount}:${x.lastModifiedTime || ''}:${x.contextTokens || 0}`)
    .join(',');
  return [
    s.conversationId,
    s.stepCount,
    s.plannerTurnCount,
    s.compactionCount,
    s.transcriptBytes,
    t.model?.rawId,
    c.totalContextTokens,
    c.totalVisualTokens,
    ca.lastTurnHitRate,
    ca.sessionAvgHitRate,
    sp.lastTurnTokPerSec,
    mu.distinctModelCount,
    mu.switchCount,
    mu.coldSwitchCount,
    muSig,
    orchSig,
    topIds,
    sessSig,
  ].join('|');
}

function renderAll(telemetry) {
  if (!telemetry) return;
  state.telemetry = telemetry;
  const sig = computeTelemetrySignature(telemetry);
  if (sig === state.lastTelemetrySig) {
    return;
  }
  state.lastTelemetrySig = sig;

  if (state.mountedChipIds.size > 0) {
    const sess = telemetry.session || {};
    const sameConvAdvanced =
      state.mountedAtConvId &&
      sess.conversationId === state.mountedAtConvId &&
      (Number(sess.plannerTurnCount || 0) > state.mountedAtTurnCount ||
        Number(sess.stepCount || 0) > state.mountedAtStepCount ||
        Number(sess.transcriptBytes || 0) > state.mountedAtTranscriptBytes);
    const anySessionAdvanced = (telemetry.sessions || []).some((s) => {
      if (!s?.conversationId) return false;
      const lastModifiedMs = Date.parse(s.lastModifiedTime || '') || 0;
      const prev = state.mountedSessionSteps.get(s.conversationId);
      if (!prev) {
        return lastModifiedMs > state.mountedAtLatestMs;
      }
      return (
        Number(s.stepCount || 0) > prev.stepCount ||
        lastModifiedMs > prev.lastModifiedMs ||
        Number(s.contextTokens || 0) !== prev.contextTokens
      );
    });
    const activeSwitched =
      Boolean(sess.conversationId) &&
      Boolean(state.mountedAtConvId) &&
      sess.conversationId !== state.mountedAtConvId;
    if (sameConvAdvanced || anySessionAdvanced || activeSwitched) {
      state.mountedChipIds.clear();
      state.mountedAtConvId = '';
      state.mountedAtTurnCount = 0;
      state.mountedAtStepCount = 0;
      state.mountedAtTranscriptBytes = 0;
      state.mountedAtLatestMs = 0;
      state.mountedSessionSteps.clear();
      if (state.isConnectedToHost && state.canUpdateModelContext) {
        app.updateModelContext({ content: [] }).catch(() => {});
      }
    }
  }

  renderSessionSelector(telemetry);
  renderContextGauge(telemetry);
  renderTelemetryAndChart(telemetry);
  renderTopHeavy(telemetry);
  renderOrchestrationTimeline(telemetry);
  renderChips(telemetry);

  const timeStr = telemetry.generatedAt
    ? new Date(telemetry.generatedAt).toLocaleTimeString('zh-CN', { hour12: false })
    : '';
  els.lastUpdatedMeta.textContent = `本地只读 · ${timeStr}`;
}

async function fetchTelemetry(conversationId, manual = false) {
  if (state.isFetching && !manual) return;
  state.isFetching = true;
  if (manual) els.refreshBtn.classList.add('spinning');
  try {
    if (state.isConnectedToHost && state.canCallServerTools) {
      const res = await app.callServerTool({
        name: 'glass_get_telemetry',
        arguments: conversationId ? { conversationId } : {},
      });
      if (res?.structuredContent) {
        renderAll(res.structuredContent);
      }
    } else if (typeof window !== 'undefined' && window.__AGY_PREVIEW_MODE__) {
      const q = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : '';
      const resp = await fetch(`/api/telemetry${q}`);
      if (resp.ok) {
        const data = await resp.json();
        renderAll(data);
      }
    }
  } catch {
    if (manual) showToast('刷新遥测失败，请稍后重试');
  } finally {
    state.isFetching = false;
    if (manual) setTimeout(() => els.refreshBtn.classList.remove('spinning'), 320);
  }
}

function bindControls() {
  document.querySelectorAll('[data-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scaleMode = btn.getAttribute('data-scale');
      document.querySelectorAll('[data-scale]').forEach((b) =>
        b.classList.toggle('active', b === btn),
      );
      if (state.telemetry) renderContextGauge(state.telemetry);
    });
  });

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.getAttribute('data-view');
      document.querySelectorAll('[data-view]').forEach((b) =>
        b.classList.toggle('active', b === btn),
      );
      if (state.telemetry) renderContextGauge(state.telemetry);
    });
  });

  els.orchRoundSelect.addEventListener('change', () => {
    const val = Number(els.orchRoundSelect.value);
    state.orchSelectedRoundIndex = Number.isFinite(val) && val > 0 ? val : null;
    if (state.telemetry) renderOrchestrationTimeline(state.telemetry);
  });

  els.sessionSelect.addEventListener('change', () => {
    const id = els.sessionSelect.value;
    state.selectedConversationId = id;
    state.userPinnedSession = Boolean(id);
    state.orchSelectedRoundIndex = null;
    updateSessionPinUI();
    fetchTelemetry(state.userPinnedSession ? id : '', true);
  });

  els.sessionPinBtn?.addEventListener('click', () => {
    state.userPinnedSession = !state.userPinnedSession;
    updateSessionPinUI();
    if (state.userPinnedSession) {
      state.selectedConversationId = els.sessionSelect?.value || state.selectedConversationId;
      showToast('已死锁在此会话，切换窗口或并行会话均不再变动');
    } else {
      state.orchSelectedRoundIndex = null;
      showToast('已恢复自动绑定当前聚焦窗口的对话');
      fetchTelemetry('', true);
    }
  });

  els.refreshBtn.addEventListener('click', () => {
    const targetId = state.userPinnedSession ? state.selectedConversationId : '';
    fetchTelemetry(targetId, true);
  });

  els.themeToggleBtn.addEventListener('click', () => {
    const next = state.currentTheme === 'dark' ? 'light' : 'dark';
    state.userThemeOverride = next;
    applyTheme(next);
    showToast(next === 'dark' ? '已切换至曜石光感玻璃（深色）' : '已切换至磨砂光感玻璃（浅色）');
  });

  els.clearChipsTopBtn.addEventListener('click', clearAllChips);
  els.clearChipsBtn.addEventListener('click', clearAllChips);

  els.togglePreviewBtn.addEventListener('click', () => {
    state.showPreview = !state.showPreview;
    els.togglePreviewBtn.textContent = state.showPreview ? '收起预览' : '预览载荷';
    updateChipStatusUI();
  });

  els.confirmCancelBtn?.addEventListener('click', closeCompactConfirmModal);
  els.confirmOkBtn?.addEventListener('click', () => {
    const chip = state.pendingCompactChip;
    closeCompactConfirmModal();
    executeCompactWithSummary(chip);
  });
  els.confirmModal?.addEventListener('click', (ev) => {
    if (ev.target === els.confirmModal) closeCompactConfirmModal();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !els.confirmModal?.classList.contains('hidden')) {
      closeCompactConfirmModal();
    }
  });

  // Zero-polling, flicker-free silent sync on focus/visibility/pointer return
  let lastAutoRefreshAt = 0;
  const triggerSilentRefresh = () => {
    if (state.isFetching) return;
    const canRead =
      (state.isConnectedToHost && state.canCallServerTools) ||
      (typeof window !== 'undefined' && Boolean(window.__AGY_PREVIEW_MODE__));
    if (!canRead) return;
    const now = Date.now();
    if (now - lastAutoRefreshAt < 400) return;
    lastAutoRefreshAt = now;
    const targetId = state.userPinnedSession ? state.selectedConversationId : '';
    fetchTelemetry(targetId, false);
  };
  window.addEventListener('blur', () => {
    lastAutoRefreshAt = 0;
  });
  window.addEventListener('focus', triggerSilentRefresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) triggerSilentRefresh();
  });
  document.documentElement.addEventListener('pointerleave', () => {
    lastAutoRefreshAt = 0;
  });
  document.documentElement.addEventListener('pointerenter', triggerSilentRefresh);
}

async function bootstrap() {
  bindControls();
  updateSessionPinUI();

  app.ontoolinput = ({ arguments: args }) => {
    if (args?.conversationId) {
      state.selectedConversationId = args.conversationId;
      state.userPinnedSession = true;
      updateSessionPinUI();
    }
  };

  app.ontoolresult = (result) => {
    if (result?.structuredContent) {
      renderAll(result.structuredContent);
    }
  };

  app.onhostcontextchanged = (ctx) => {
    if (ctx?.theme && !state.userThemeOverride) {
      applyTheme(ctx.theme);
    }
  };

  const params = new URLSearchParams(window.location.search);
  const queryTheme = params.get('theme');
  if (queryTheme === 'light' || queryTheme === 'dark') {
    applyTheme(queryTheme);
  } else {
    applyTheme('dark');
  }

  if (window.__AGY_PREVIEW_MODE__) {
    await fetchTelemetry(params.get('conversationId') || '', false);
    if (params.get('demoChips') === '1') {
      state.mountedChipIds.add('health_checkup');
      state.mountedChipIds.add('session_handoff');
      if (state.telemetry) renderChips(state.telemetry);
    }
    return;
  }

  try {
    await app.connect();
    state.isConnectedToHost = true;

    const ctx = app.getHostContext();
    if (ctx?.theme && !state.userThemeOverride) {
      applyTheme(ctx.theme);
    }

    const caps = app.getHostCapabilities() || {};
    state.canUpdateModelContext = Boolean(caps.updateModelContext);
    state.canSendMessage = Boolean(caps.message);
    state.canCallServerTools = Boolean(caps.serverTools);

    updateChipStatusUI();

    if (!state.telemetry && state.canCallServerTools) {
      await fetchTelemetry(state.selectedConversationId, false);
    }
    // Zero background polling: refresh only on user click or session switch to prevent any idle repaint/flicker.
  } catch {
    updateChipStatusUI();
  }
}

bootstrap();
