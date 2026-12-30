(function () {
  const METER_VERSION = '0.9.0';
  const METER_DISPLAY_VERSION = '0.9.0';

  'use strict';
  if ((location.protocol !== 'https:' && location.protocol !== 'http:') || location.hostname !== '127.0.0.1') return;

  const HOT_RELOAD_SCROLL_IDS = ['panel', 'panel-tokens', 'panel-quota', 'ctx-model-list', 'view-quota', 'quota-view-body'];

  // 在替换或重载旧实例之前捕获当前打开面板、滚动位置与未保存设置草稿（同时兼容无 captureHotReloadState 的旧版本）
  let inheritedHotReloadState = null;
  try {
    if (typeof globalThis.__AGContextMeter?.captureHotReloadState === 'function') {
      inheritedHotReloadState = globalThis.__AGContextMeter.captureHotReloadState();
      const quotaScrollTop = document.getElementById('ag-context-meter')?.shadowRoot?.getElementById('view-quota')?.scrollTop;
      if (inheritedHotReloadState && quotaScrollTop > 0) {
        inheritedHotReloadState = {
          ...inheritedHotReloadState,
          scrollTops: { ...inheritedHotReloadState.scrollTops, 'view-quota': quotaScrollTop }
        };
      }
    } else if (typeof document !== 'undefined') {
      const prevHost = document.getElementById('ag-context-meter');
      const prevRoot = prevHost?.shadowRoot;
      if (prevRoot) {
        const readVal = id => prevRoot.getElementById(id)?.value;
        const readChk = id => Boolean(prevRoot.getElementById(id)?.checked);
        const pCtx = prevRoot.getElementById('panel');
        const pTokens = prevRoot.getElementById('panel-tokens');
        const pQuota = prevRoot.getElementById('panel-quota');
        const openPanel = (pQuota && !pQuota.hidden) ? 'quota'
          : ((pTokens && !pTokens.hidden) ? 'tokens'
            : ((pCtx && !pCtx.hidden) ? 'context' : 'none'));
        const activeTab = ['session', 'speed', 'models', 'accounts', 'settings'].find(
          k => prevRoot.getElementById(`tab-ctx-${k}`)?.classList?.contains('active')
        ) || null;
        const scrollTops = {};
        for (const sId of HOT_RELOAD_SCROLL_IDS) {
          const n = prevRoot.getElementById(sId);
          if (n && Number(n.scrollTop) > 0) scrollTops[sId] = Number(n.scrollTop);
        }
        const openDrawers = [];
        for (const btnId of [
          'btn-toggle-details', 'btn-toggle-card-details', 'btn-toggle-unlock-details',
          'btn-toggle-enhance-details', 'btn-toggle-rehydrate-details', 'btn-toggle-proxy', 'btn-toggle-colors', 'btn-toggle-token-colors'
        ]) {
          if (prevRoot.getElementById(btnId)?.getAttribute?.('aria-expanded') === 'true') {
            openDrawers.push(btnId);
          }
        }
        const proxySaveBtn = prevRoot.getElementById('btn-save-proxy-config');
        const enhanceSaveBtn = prevRoot.getElementById('btn-enhance-preset-apply');
        const prevUpdatePop = prevRoot.getElementById('update-popover');
        inheritedHotReloadState = {
          capturedAt: Date.now(),
          openPanel,
          activeContextTab: activeTab === 'settings' ? 'accounts' : activeTab,
          isContextSettingsView: activeTab === 'settings',
          updatePopoverOpen: Boolean(prevUpdatePop && prevUpdatePop.style && prevUpdatePop.style.display === 'block'),
          updatePopoverTrigger: 'ctx',
          scrollTops,
          openDrawers,
          drafts: {
            proxyInputDirty: Boolean(proxySaveBtn && !proxySaveBtn.hidden),
            proxyUrl: readVal('input-proxy-url'),
            proxyBypass: readVal('input-proxy-bypass'),
            ctxDraftDirty: Boolean(readVal('ctx-custom-limit-input')),
            ctxCustomValue: readVal('ctx-custom-limit-input'),
            enhanceTitleDirty: Boolean(enhanceSaveBtn && !enhanceSaveBtn.hidden),
            enhanceTitleDraft: readChk('chk-enhance-chinese-title')
          }
        };
      }
    }
  } catch { }

  globalThis.__AGContextMeter?.dispose?.();
  const activeDisposers = (globalThis.__AGContextMeterDisposers = globalThis.__AGContextMeterDisposers || new Set());
  for (const fn of Array.from(activeDisposers)) {
    try { fn(); } catch { }
  }
  activeDisposers.clear();
  // 清理此前初始化异常或重复挂载遗留的孤儿宿主容器（含顶层径向宿主），保证页面内永远仅有唯一实例
  try {
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('#ag-context-meter, #ag-context-meter-radial-host, #ag-context-meter-modal-host, [data-ag-radial-top-layer], [data-ag-modal-top-layer]').forEach(node => {
        try {
          const isRadialTopNode = node.id === 'ag-context-meter-radial-host'
            || node.id === 'ag-context-meter-modal-host'
            || node.getAttribute?.('data-ag-radial-top-layer') === 'true'
            || node.getAttribute?.('data-ag-modal-top-layer') === 'true';
          if (typeof node.__agForceDispose === 'function') {
            node.__agForceDispose();
          }
          if (node.shadowRoot && typeof node.shadowRoot.innerHTML === 'string') {
            node.shadowRoot.innerHTML = '';
          }
          node.remove?.();
          if (isRadialTopNode) {
            return;
          }
          // 无主历史主宿主闭包节点：若无法完整卸载则剥离 ID 并维持静默，避免重插死循环
          node.removeAttribute?.('id');
          node.setAttribute?.('data-ag-retired', '1');
          if (node.style) {
            node.style.cssText = 'display:none!important;width:0!important;height:0!important;overflow:hidden!important;pointer-events:none!important;position:absolute!important;';
          }
        } catch { }
      });
    }
  } catch { }
  const {
    summarize,
    sanitizeErrorDiagnostic,
    formatQuotaPercentText,
    extractGeneratorMaxStep,
    isCheckpointNewerThanGenerator,
    buildPostCompactSummary,
    detectContextChangeEvents,
    parseGeneratorCall,
    calculateRequestApiCost,
    summarizeSessionRequestCosts,
    setDynamicPricingCatalog,
    setCustomPricingCatalog,
    getDynamicPricingCatalog,
    normalizeModelId,
    resolveStableModelId,
    resolveRequestedModelDisplay,
    formatEffortLabel,
    detectModelVendor,
    groupModelProduct,
    formatTokensK,
    isValidSpeedSample,
    resolveRequestRowSpeed,
    summarizeSessionSpeed,
    computeMedian,
    summarizeSpeedByModel,
    parseSpeedDateRange,
    computeCacheReadStats,
    summarizeCacheReadStats,
    computeCacheHitSummary,
    normalizeSessionCallRecord,
    sanitizeTurnPreviewText,
    groupSessionCallsByTurns,
    ELV91_SCORE_RULE_VERSION,
    formatHumanDuration,
    computeStreamStability,
    calculateExperienceScore,
    evaluateGenerationExperience,
    getLvlForRange,
    getDailyModelCost,
    calculateIntervalCost,
    convertToCNY,
    resolveEffectivePlanStatus,
    selectPrimaryQuotaBucket,
    resolveQuotaWindowBucketPair,
    evaluateQuotaPace,
    splitModelDisplayAndEffort,
    resolvePlaceholderModelInfo,
    buildSessionCompositionBreakdown,
    sanitizeCompositionPreview,
    evaluateSessionRuntimeStatus,
    computeContextSegments,
    buildContextTrendSeries,
    buildExecutionTrace,
    SUBSCRIPTION_TIER_SPECS,
    SUBSCRIPTION_TIER_REGION_PRICES,
    resolvePlanSpecKey,
    getPlanTierSpec,
    getRegionPlanReferencePrice
  } = (globalThis.__AGContextMeterCore || {});
  const VALID_DOCK_POSITIONS = ['flow', 'compact'];
  const VALID_QUOTA_WINDOW_MODES = ['auto', '5h', 'weekly', 'both'];
  const DEFAULT_VIEW_PREFS_KEY = 'ag_default_view_prefs_v1';
  const DEFAULT_VIEW_PREFS_FALLBACK = Object.freeze({
    heatView: 'daily',
    modelUsagePeriodDays: 7,
    speedRangeDays: '7',
    costScope: 'period',
    contextTrendMode: 'total',
    contextTrendGranularity: 'step',
    timelineDeltaOnly: false,
    timelineSortOrder: 'newest',
    reqLogSortBy: 'time_desc'
  });

  function normalizeDefaultViewPrefs(raw, fallbackHeatView = null) {
    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const validHeat = new Set(['daily', 'weekly', 'monthly', 'yearly', 'cum']);
    const fbHeat = (typeof fallbackHeatView === 'string' && validHeat.has(fallbackHeatView))
      ? fallbackHeatView
      : DEFAULT_VIEW_PREFS_FALLBACK.heatView;
    const rawPeriod = Number(src.modelUsagePeriodDays);
    const rawSpeed = src.speedRangeDays != null ? String(src.speedRangeDays) : '';
    return {
      heatView: validHeat.has(src.heatView) ? src.heatView : fbHeat,
      modelUsagePeriodDays: (rawPeriod === 7 || rawPeriod === 30) ? rawPeriod : DEFAULT_VIEW_PREFS_FALLBACK.modelUsagePeriodDays,
      speedRangeDays: ['1', '3', '5', '7', '30', 'all', 'custom'].includes(rawSpeed) && (rawSpeed !== 'custom' || parseSpeedDateRange?.(src.speedDateRange)) ? rawSpeed : DEFAULT_VIEW_PREFS_FALLBACK.speedRangeDays,
      ...(parseSpeedDateRange?.(src.speedDateRange) ? { speedDateRange: { start: src.speedDateRange.start, end: src.speedDateRange.end } } : {}),
      costScope: ['period', 'all'].includes(src.costScope) ? src.costScope : DEFAULT_VIEW_PREFS_FALLBACK.costScope,
      contextTrendMode: ['total', 'delta'].includes(src.contextTrendMode) ? src.contextTrendMode : DEFAULT_VIEW_PREFS_FALLBACK.contextTrendMode,
      contextTrendGranularity: ['step', 'turn'].includes(src.contextTrendGranularity) ? src.contextTrendGranularity : DEFAULT_VIEW_PREFS_FALLBACK.contextTrendGranularity,
      timelineDeltaOnly: typeof src.timelineDeltaOnly === 'boolean' ? src.timelineDeltaOnly : DEFAULT_VIEW_PREFS_FALLBACK.timelineDeltaOnly,
      timelineSortOrder: ['newest', 'oldest', 'delta_desc'].includes(src.timelineSortOrder) ? src.timelineSortOrder : DEFAULT_VIEW_PREFS_FALLBACK.timelineSortOrder,
      reqLogSortBy: ['time_desc', 'tokens_desc', 'cost_desc', 'duration_desc', 'speed_desc'].includes(src.reqLogSortBy) ? src.reqLogSortBy : DEFAULT_VIEW_PREFS_FALLBACK.reqLogSortBy
    };
  }

  function readInitialDefaultViewPrefs() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(DEFAULT_VIEW_PREFS_KEY);
        if (raw) return normalizeDefaultViewPrefs(JSON.parse(raw));
      }
    } catch { }
    return { ...DEFAULT_VIEW_PREFS_FALLBACK };
  }
  let defaultViewPrefs = readInitialDefaultViewPrefs();
  let lastPreciseDashboardUrl = '';
  let showTurnFooterStats = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_show_turn_footer_stats') : null;
      return saved === 'false' ? false : true;
    } catch { return true; }
  })();
  let scrollPositionMemoryEnabled = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_scroll_position_memory_enabled') : null;
      return saved === 'false' ? false : true;
    } catch { return true; }
  })();
  let scrollMemoryCtrl = null;
  const quotaExpandedPoolKeys = new Set();
  let lastComputedQuotaView = null;
  const VALID_TOPBAR_MODES = ['full', 'compact', 'hidden'];
  let topbarMode = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_topbar_mode') : null;
      if (VALID_TOPBAR_MODES.includes(saved)) return saved;
      const hideSaved = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_hide_topbar') : null;
      const dock = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_dock_position') : null;
      if (hideSaved === 'true' || dock === 'hide') return 'hidden';
      if (dock === 'compact' || dock === 'fixed') return 'compact';
      return 'full';
    } catch { return 'full'; }
  })();
  let isTopbarHidden = topbarMode === 'hidden';
  let dockPosition = topbarMode === 'compact' ? 'compact' : 'flow';
  let dockFallbackReason = '';
  let quotaBadgeWindowMode = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_quota_badge_window_mode') : null;
      return VALID_QUOTA_WINDOW_MODES.includes(saved) ? saved : 'auto';
    } catch { return 'auto'; }
  })();

  const host = document.createElement('div');
  host.id = 'ag-context-meter';
  host.setAttribute('data-layout', 'wide');
  host.setAttribute('data-dock', dockPosition);
  host.setAttribute('data-topbar-mode', topbarMode);
  if (topbarMode === 'hidden') host.setAttribute('data-topbar-hidden', 'true');
  host.setAttribute('data-window-active', 'true');

  const shadow = host.attachShadow({ mode: 'open' });
  // 防止点击插件顶栏、额度/上下文/速度/用量入口或右栏面板时抢走宿主分屏窗格焦点并跳回左窗格（PR #79）
  const bindShadowFocusGuard = (rootNode) => {
    if (typeof rootNode?.addEventListener !== 'function') return;
    const EDITABLE_TARGET_SELECTOR = 'input, textarea, select, option, label, [contenteditable]';
    rootNode.addEventListener('mousedown', (e) => {
      const target = e?.target;
      const targetEl = target && typeof target.closest === 'function' ? target : target?.parentElement;
      const isEditable = Boolean(targetEl?.closest?.(EDITABLE_TARGET_SELECTOR));
      if (!isEditable) e?.preventDefault?.();
      e?.stopPropagation?.();
    });
    rootNode.addEventListener('pointerdown', (e) => {
      e?.stopPropagation?.();
    });
    rootNode.addEventListener('click', (e) => {
      e?.stopPropagation?.();
    });
  };
  bindShadowFocusGuard(shadow);

  // Antigravity 本地真实 Token 统计基准数据（纯净初始状态，启动时由宿主实时扫描本地实际账本注入）
  const ANTIGRAVITY_TOKEN_DATA = {
    updatedAt: "",
    firstUseDate: null,
    recentRequestLogs: [],
    summary: {
      grandTotalTokens: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCacheTokens: 0,
      todayTokens: 0,
      monthTokens: 0,
      yearTokens: 0,
      totalSteps: 0,
      totalConversations: 0,
      firstUseDate: null,
      activeDaysCount: 0
    },
    dailyMap: {},
    dailyModelMap: {},
    dailyModelMapBySource: null,
    dailyCostMap: null,
    dailyCostBySource: null,
    modelMetaByKey: null,
    speedRecords: []
  };

  const RING_RADIUS = 6.5;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  /* @INSERT_STYLES_AND_TEMPLATE */

  (document.body || document.documentElement).appendChild(host);

  const MODAL_TOP_HOST_ID = 'ag-context-meter-modal-host';
  let modalTopHost = null;
  let modalTopShadow = null;
  const getPluginSearchRoots = () => {
    const roots = [shadow];
    if (modalTopShadow && !roots.includes(modalTopShadow)) roots.push(modalTopShadow);
    return roots;
  };
  const syncModalThemeAttrs = (targetNode = null) => {
    if (!targetNode) return;
    try {
      const themeAttr = host.getAttribute?.('data-theme');
      if (themeAttr) targetNode.setAttribute?.('data-theme', themeAttr);
      else targetNode.removeAttribute?.('data-theme');
    } catch { }
  };
  const el = id => shadow.getElementById(id) || modalTopShadow?.getElementById?.(id) || null;
  /* @INSERT_I18N_MODULE */
  const fmt = v => v == null ? '—' : Math.round(v).toLocaleString('en-US');
  const short = v => {
    if (v == null) return '—';
    if (v >= 1e9) return `${parseFloat((v / 1e9).toFixed(2))}B`;
    if (v >= 1e6) return `${parseFloat((v / 1e6).toFixed(2))}M`;
    if (v >= 1000) return `${parseFloat((v / 1000).toFixed(1))}K`;
    return fmt(v);
  };
  // 悬停信息气泡专用紧凑计数格式（如 37k、475k、1.05M）
  const fmtBubbleToken = v => {
    if (v == null) return t('common.unknown');
    if (v >= 1e9) return `${parseFloat((v / 1e9).toFixed(2))}B`;
    if (v >= 1e6) return `${parseFloat((v / 1e6).toFixed(2))}M`;
    if (v >= 1000) {
      const k = v / 1000;
      return k >= 10 ? `${Math.round(k)}k` : `${parseFloat(k.toFixed(1))}k`;
    }
    return String(Math.round(v));
  };
  const range = value => value ? `≈ ${short(value.low)}–${short(value.high)}` : '—';
  const token = value => value == null ? t('common.notProvided') : `${fmt(value)} tokens`;
  const state = {
    route: null, count: 0, latest: null, requestAt: 0, requestError: '',
    requestBusy: false, requestNext: 0, scanBusy: false, scanNext: 0,
    scanError: '', scan: null, generation: 0, controllers: new Set(),
    disposed: false, layoutMode: 'wide', tooltipOpen: false,
    callsHydrated: false, syncedFinalMap: new Map(), pendingFinalCalls: new Map(),
    quarantinedOversizeMap: new Map(), flushFinalsBusy: false, pendingFlushForceSync: false,
    nextFlushRetryAt: 0, nextOversizeRetryAt: 0,
    displayedCallRecord: null, displayedCallSig: '', pendingLatestCallRecord: null,
    pinnedCallRecord: null, latestCallDetailOpen: false, lastAnimatedCallSig: '',
    historyDrawerOpen: false, sessionTimeline: null, timelineLoading: false,
    timelineError: '', expandedTurnKeys: new Set(), timelinePageLimit: 10,
    timelineAutoExpandedRoute: null, timelineRenderedRoute: null,
    timelineInsightTab: 'turns', timelineDeltaOnly: Boolean(defaultViewPrefs.timelineDeltaOnly),
    timelineSortOrder: defaultViewPrefs.timelineSortOrder,
    contextTrendMode: defaultViewPrefs.contextTrendMode,
    contextTrendGranularity: defaultViewPrefs.contextTrendGranularity,
    selectedTrendCallId: null, lastTrendSeries: null,
    timelineFileFilter: 'all', timelineFileQuery: '',
    timelineCmdFilter: 'all', timelineCmdQuery: '',
    ctxSubtrackMode: null, ctxZerosExpanded: false, ctxHoveredCategory: null,
    ctxTreeMode: 'full', ctxCompareBase: 'prev_step', expandedTreeCats: new Set(),
    ctxFocusedTreeCat: null, ctxCockpitTab: 'tree', ctxWidthTier: 'narrow', ctxAutoExpandedAuxRoute: null,
    timingDiagExpanded: false, trendCompressAll: false, trendLatencyOverlay: false,
    inspectorViewMode: 'tree', inspectorSearchQuery: '', inspectorSortBy: 'size',
    inspectorAsstSubFilter: 'all', inspectorPreviewMode: 'raw',
    traceMode: 'duration', traceCatFilter: 'all', traceSearchQuery: '',
    eventsTypeFilter: 'all', radarOpFilter: 'all', radarSearchQuery: '',
    cmdAuditFilter: 'all', cmdAuditQuery: '',
    collabSelectedAgent: null, collabSelectedReceiptId: null,
    csiSelectedDate: null, csiWorkspaceFilter: 'all', csiSearchQuery: '', csiSortBy: 'recent',
    forcedPanelWidthForTest: null,
    radialMenuOpen: false, radialClosing: false, radialAnchorMode: 'floating', radialCloseTimer: null, radialAlignTimer: null,
    orbLinkedPanel: null, orbCliFeedbackUntil: 0, orbCliFeedbackTimer: null, orbSwapAnimTimer: null,
    orbLastSnapshotKey: '', orbOverrideForTest: null,
    lastTimelineFetchAt: 0, lastTimelineAttemptAt: 0, lastTimelineCallSig: '', callRenderTimer: null,
    callEnterAnimTimer: null,
    speedBreakdownOpen: false, livePendingRequest: null, liveWaitTickTimer: null,
    lastRequestedModelByCascade: new Map(),
    streamSampleTracker: null, liveSpeed: null, turnState: null, lastSpeedEval: null, speedOverrideForTest: null,
    runtimeStatusOverrideForTest: null, lastRuntimeStatus: null,
    compacting: null, compactProbeTimer: null, pendingCompactForceScan: false,
    lastCompactForceScanAt: 0, hostContextWindowUsage: null,
    lastDomCompactingActive: false, lastDomCompactedBannerCount: -1,
    layout: null, lastLayoutKey: '', lastHostFocusedRoute: null, lastActiveSideChatId: null, pinnedViewRoute: null, restoredFromCache: false
  };
  const UUID_STRICT_RE = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
  const SIDE_CHAT_TAB_PREFIXES = [
    { prefix: 'subagent_convo__', kind: 'subagent' },
    { prefix: 'side_question__', kind: 'side_question' },
    { prefix: 'subagent__', kind: 'browser_subagent' }
  ];
  const SNAPSHOT_STATE_KEYS = [
    'count', 'latest', 'sessionCostTotal', 'requestAt', 'requestError',
    'scan', 'scanError', 'displayedCallRecord', 'displayedCallSig',
    'sessionTimeline', 'timelineRenderedRoute', 'lastSpeedEval'
  ];
  const SESSION_SNAPSHOT_TTL_MS = 10 * 60 * 1000;
  const sessionSnapshotCache = new Map();
  let lastScopeRenderSig = '';
  const safeDecode = raw => { try { return decodeURIComponent(raw); } catch { return raw; } };
  const sameRouteId = (a, b) => Boolean(a && b && String(a).toLowerCase() === String(b).toLowerCase());

  function parseSideChatTabId(raw) {
    const val = String(raw || '').trim();
    for (const { prefix, kind } of SIDE_CHAT_TAB_PREFIXES) {
      if (!val.startsWith(prefix)) continue;
      const id = val.slice(prefix.length).trim();
      return UUID_STRICT_RE.test(id) ? { id, kind, tabId: val } : null;
    }
    return null;
  }

  // 解析同屏会话拓扑：支持 Split 多窗格 (/c/<id1>+<id2>?focused=<id>) 与右侧 Side Chat (?tab= 及 DOM [data-tab-id])
  function parseConversationLayout(
    loc = (typeof location !== 'undefined' ? location : null),
    doc = (typeof document !== 'undefined' ? document : null)
  ) {
    const pathname = String(loc?.pathname || '');
    const search = String(loc?.search || '');
    const segMatch = pathname.match(/^\/c\/([^/?#]+)(?:\/|$)/i) || search.match(/[?&]cascadeId=([^&#]*)/i);
    const rawTokens = segMatch ? safeDecode(segMatch[1]).split('+').map(s => s.trim()).filter(Boolean) : [];
    const hasBlankSplitPane = rawTokens.includes('_new');
    const panes = [];
    const seenPane = new Set();
    for (const tok of rawTokens) {
      const lower = tok.toLowerCase();
      if (UUID_STRICT_RE.test(tok) && !seenPane.has(lower)) {
        seenPane.add(lower);
        panes.push(tok);
      }
    }

    const focusMatch = search.match(/[?&]focused=([^&#]*)/i);
    const rawFocused = focusMatch ? safeDecode(focusMatch[1]).trim() : null;
    const focusedIsBlankPane = rawFocused === '_new';
    const focusedPaneId = (rawFocused && panes.find(id => sameRouteId(id, rawFocused))) || panes[0] || null;

    const sideChats = [];
    const pushSideChat = (parsed, title = '', active = false) => {
      if (!parsed || seenPane.has(parsed.id.toLowerCase())) return;
      const cleanTitle = String(title || '').replace(/\s+tab$/i, '').trim();
      const hit = sideChats.find(s => sameRouteId(s.id, parsed.id));
      if (hit) {
        if (active) hit.isActiveTab = true;
        if (!hit.titleHint && cleanTitle) hit.titleHint = cleanTitle;
        return;
      }
      sideChats.push({ id: parsed.id, kind: parsed.kind, tabId: parsed.tabId, titleHint: cleanTitle, isActiveTab: Boolean(active) });
    };

    const tabMatch = search.match(/[?&]tab=([^&#]*)/i);
    const urlTab = tabMatch ? parseSideChatTabId(safeDecode(tabMatch[1])) : null;
    try {
      const nodes = doc?.querySelectorAll?.('[data-tab-id]') || [];
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const parsed = parseSideChatTabId(node?.getAttribute?.('data-tab-id'));
        if (!parsed) continue;
        const cls = String(node.className || node.getAttribute?.('class') || '').split(/\s+/);
        const domActive = node.getAttribute?.('aria-selected') === 'true'
          || node.getAttribute?.('data-active') === 'true'
          || (cls.includes('bg-secondary') && !cls.includes('bg-transparent'));
        const title = node.getAttribute?.('title') || node.getAttribute?.('aria-label') || node.textContent || '';
        pushSideChat(parsed, title, urlTab ? sameRouteId(parsed.id, urlTab.id) : domActive);
      }
    } catch { }
    if (urlTab) pushSideChat(urlTab, '', true);

    const sideChat = sideChats.find(s => s.isActiveTab) || sideChats[0] || null;
    const targets = [
      ...panes.map((id, index) => ({ id, role: 'pane', kind: 'pane', index, isFocused: Boolean(id === focusedPaneId && !focusedIsBlankPane) })),
      ...sideChats.map((s, sIdx) => ({ ...s, role: 'sidechat', sideIndex: sIdx, index: panes.length + sIdx, isFocused: false }))
    ];
    const sideKey = sideChats.map(s => `${s.kind}:${s.id}${s.isActiveTab ? '*' : ''}`).join(',');
    return {
      panes, focusedPaneId, focusedIsBlankPane, hasBlankSplitPane,
      sideChat, sideChats, activeSideChatId: sideChat?.id || null,
      targets, isMultiSession: targets.length > 1,
      layoutKey: `${panes.join('+')}|${focusedPaneId || ''}|${focusedIsBlankPane ? 'blank' : ''}|${sideKey}`
    };
  }

  function resolveEffectiveRoute(layout, commit = false) {
    if (!layout) return null;
    let pinned = state.pinnedViewRoute || null;
    if (pinned && state.lastHostFocusedRoute && layout.focusedPaneId && !sameRouteId(state.lastHostFocusedRoute, layout.focusedPaneId)) {
      pinned = null;
    }
    if (
      pinned && state.lastActiveSideChatId && layout.activeSideChatId &&
      !sameRouteId(state.lastActiveSideChatId, layout.activeSideChatId) &&
      layout.sideChats.some(s => sameRouteId(s.id, pinned))
    ) {
      pinned = layout.activeSideChatId;
    }
    if (pinned) {
      pinned = layout.targets.find(t => sameRouteId(t.id, pinned))?.id || null;
      if (pinned && layout.focusedPaneId && !layout.focusedIsBlankPane && sameRouteId(pinned, layout.focusedPaneId)) {
        pinned = null;
      }
    }
    if (commit) {
      state.pinnedViewRoute = pinned;
      state.lastHostFocusedRoute = layout.focusedPaneId || null;
      state.lastActiveSideChatId = layout.activeSideChatId || null;
      state.layout = layout;
    }
    return pinned || layout.focusedPaneId || layout.sideChat?.id || null;
  }

  const route = () => resolveEffectiveRoute(parseConversationLayout(), true);

  function saveSessionSnapshotToCache(routeId) {
    if (!routeId || (!state.latest && !state.scan && !state.sessionCalls?.length)) return;
    const patch = { sessionCalls: Array.isArray(state.sessionCalls) ? state.sessionCalls.slice() : [] };
    for (const k of SNAPSHOT_STATE_KEYS) {
      if (state[k] !== undefined) patch[k] = state[k];
    }
    sessionSnapshotCache.delete(routeId);
    sessionSnapshotCache.set(routeId, {
      savedAt: Date.now(),
      accountScope: quotaState.accountScopeKey || null,
      patch,
      callsEntries: state.sessionCallsMap ? Array.from(state.sessionCallsMap.entries()) : []
    });
    if (sessionSnapshotCache.size > 10) {
      sessionSnapshotCache.delete(sessionSnapshotCache.keys().next().value);
    }
  }

  function readSessionSnapshotFromCache(routeId) {
    const snap = routeId ? sessionSnapshotCache.get(routeId) : null;
    if (!snap) return null;
    if (
      Date.now() - snap.savedAt > SESSION_SNAPSHOT_TTL_MS ||
      (snap.accountScope && quotaState.accountScopeKey && snap.accountScope !== quotaState.accountScopeKey)
    ) {
      sessionSnapshotCache.delete(routeId);
      return null;
    }
    return snap;
  }

  function isSameScreenSessionSwitch(prevLayout, nextLayout, prevId, nextId) {
    if (!prevId || !nextId || prevId === nextId || !prevLayout || !nextLayout) return false;
    const prevIds = new Set(prevLayout.targets.map(item => item.id.toLowerCase()));
    const nextIds = new Set(nextLayout.targets.map(item => item.id.toLowerCase()));
    const p = prevId.toLowerCase();
    const n = nextId.toLowerCase();
    // 只有新旧会话在切换前后同时处于当前同屏挂载布局中（纯焦点切换，未卸载/新挂载），才跳过滚动恢复
    return prevIds.has(p) && prevIds.has(n) && nextIds.has(p) && nextIds.has(n);
  }

  function getScopeTargetLabel(target, layout) {
    if (!target) return '';
    if (target.role !== 'sidechat') {
      return (layout?.panes?.length || 0) <= 1 ? t('scope.pane.single') : t('scope.pane.indexed', { n: (target.index || 0) + 1 });
    }
    const base = target.kind === 'side_question'
      ? t('scope.side.question')
      : (target.kind === 'browser_subagent' ? t('scope.side.browser') : t('scope.side.subagent'));
    const peers = (layout?.sideChats || []).filter(s => s.kind === target.kind);
    const idx = peers.length > 1 ? peers.findIndex(s => sameRouteId(s.id, target.id)) : -1;
    return idx >= 0 ? `${base} ${idx + 1}` : base;
  }

  function selectConversationScopeView(targetId) {
    if (state.disposed || !targetId) return false;
    const cur = state.layout || parseConversationLayout();
    const hit = cur.targets.find(item => sameRouteId(item.id, targetId));
    if (!hit) return false;
    state.pinnedViewRoute = (cur.focusedPaneId && !cur.focusedIsBlankPane && sameRouteId(hit.id, cur.focusedPaneId)) ? null : hit.id;
    lastScopeRenderSig = '';
    tick();
    return true;
  }

  function resumeFollowFocusView() {
    if (state.disposed) return false;
    const wasPinned = Boolean(state.pinnedViewRoute);
    state.pinnedViewRoute = null;
    lastScopeRenderSig = '';
    if (wasPinned) tick(); else renderConversationScopeUI(true);
    return true;
  }

  const paneCloseSelection = new Set();
  let paneBatch = false;
  let paneCloseBusy = false;
  let paneMenuId = null;
  let paneHoverId = null;
  let paneHighlightFrame = 0;
  let paneLastPaint = 0;

  function findNativePane(id) {
    const views = document.querySelectorAll?.('[data-testid="conversation-view"][data-cascade-id]') || [];
    const view = Array.from(views).find(node => sameRouteId(node.getAttribute('data-cascade-id'), id));
    const content = view?.closest?.('[data-pane-id]');
    const paneId = content?.getAttribute('data-pane-id');
    if (!paneId) return null;
    let container = content;
    let close = null;
    while (container?.getAttribute('data-pane-id') === paneId) {
      close = Array.from(container.querySelectorAll('[data-testid="close-pane-button"]'))
        .find(button => button.closest('[data-pane-id]')?.getAttribute('data-pane-id') === paneId);
      if (close) break;
      const parent = container.parentElement?.closest('[data-pane-id]');
      if (parent?.getAttribute('data-pane-id') !== paneId) break;
      container = parent;
    }
    return { content, container, close };
  }

  function setScopeTopLayer(node, open) {
    if (!node) return;
    if (!open && !node.hidden) {
      try { node.hidePopover?.(); } catch { }
    }
    if (open && node.hidden) {
      node.hidden = false;
      try { node.showPopover?.(); } catch { }
    }
    node.hidden = !open;
  }

  function dismissPaneMenu() {
    paneMenuId = null;
    setScopeTopLayer(el('ctx-scope-menu'), false);
  }

  function syncPaneHighlights() {
    if (paneHighlightFrame || typeof requestAnimationFrame !== 'function') return;
    paneHighlightFrame = requestAnimationFrame(now => {
      paneHighlightFrame = 0;
      const overlay = el('ctx-scope-highlights');
      if (!overlay) return;
      const visible = !state.disposed && !el('panel')?.hidden && !el('pane-ctx-session')?.hidden && !el('ctx-scope-bar')?.hidden;
      if (!visible) {
        paneHoverId = null;
        paneBatch = false;
        paneCloseSelection.clear();
        dismissPaneMenu();
        syncPaneBatchControls();
      }
      const hover = paneMenuId || paneHoverId;
      const marked = visible ? new Set([...paneCloseSelection, hover].filter(Boolean)) : new Set();
      if (marked.size && now - paneLastPaint < 48) {
        syncPaneHighlights();
        return;
      }
      paneLastPaint = now;
      const boxes = [];
      for (const id of marked) {
        const pane = findNativePane(id);
        const rect = pane?.container.getBoundingClientRect();
        if (!rect?.width || !rect.height) continue;
        const verticalPad = Math.min(4, rect.height / 2);
        const box = document.createElement('div');
        box.className = 'ctx-scope-highlight';
        box.style.left = `${Math.max(0, rect.left + 2)}px`;
        box.style.width = `${Math.max(0, Math.min(window.innerWidth, rect.right) - Math.max(0, rect.left + 2) - 2)}px`;
        box.style.top = `${Math.max(0, rect.top + verticalPad)}px`;
        box.style.height = `${Math.max(0, Math.min(window.innerHeight, rect.bottom) - Math.max(0, rect.top + verticalPad) - verticalPad)}px`;
        if (id === hover) {
          const row = Array.from(document.querySelectorAll('[data-testid="conversation-row-sidebar"][data-cascade-id]'))
            .find(node => sameRouteId(node.getAttribute('data-cascade-id'), id));
          const message = pane.content.querySelector('[data-testid="user-message"], [data-testid="user-input"], [data-testid="chat-message-user"]');
          const title = (row?.textContent?.trim() || message?.textContent?.trim() || '').replace(/[（）()]/g, '').slice(0, 180);
          if (title) {
            const label = document.createElement('span');
            label.textContent = title;
            box.appendChild(label);
          }
        }
        boxes.push(box);
      }
      const signature = boxes.map(box => box.getAttribute('style') + box.textContent).join('|');
      if (overlay._paneSig !== signature) {
        overlay.replaceChildren(...boxes);
        overlay._paneSig = signature;
      }
      setScopeTopLayer(overlay, boxes.length > 0);
      if (marked.size) syncPaneHighlights();
    });
  }

  function syncPaneBatchControls(layout = state.layout || parseConversationLayout()) {
    const toggle = el('ctx-scope-batch');
    const actions = el('ctx-scope-batch-actions');
    const close = el('ctx-scope-batch-close');
    if (!toggle || !actions || !close) return;
    for (const id of paneCloseSelection) {
      if (!layout.panes.includes(id)) paneCloseSelection.delete(id);
    }
    toggle.hidden = layout.panes.length < 2;
    if (toggle.hidden) {
      paneBatch = false;
      paneCloseSelection.clear();
    }
    toggle.setAttribute('aria-pressed', String(paneBatch));
    actions.hidden = !paneBatch;
    close.disabled = paneCloseBusy || !paneCloseSelection.size;
    close.textContent = t('scope.closeSelected', { n: Math.min(paneCloseSelection.size, Math.max(0, layout.panes.length - 1)) });
    for (const pill of el('ctx-scope-pills')?.children || []) {
      if (pill.getAttribute?.('data-scope-role') !== 'pane') continue;
      const selected = paneCloseSelection.has(pill.getAttribute('data-scope-id'));
      pill.classList?.toggle?.('is-marked', selected);
      if (paneBatch) {
        pill.setAttribute('role', 'checkbox');
        pill.setAttribute('aria-checked', String(selected));
        pill.removeAttribute('aria-selected');
      }
    }
  }

  async function closeNativePanes(ids, keepId) {
    if (paneCloseBusy) return;
    paneCloseBusy = true;
    syncPaneBatchControls();
    let skipped = false;
    try {
      for (const id of ids) {
        const { panes } = parseConversationLayout();
        if (!panes.includes(id)) continue;
        if (panes.length < 2 || id === keepId) { skipped = true; continue; }
        const button = findNativePane(id)?.close;
        if (!button?.isConnected || button.disabled) { skipped = true; continue; }
        button.click();
        for (let retry = 0; retry < 24 && parseConversationLayout().panes.includes(id); retry++) {
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        if (parseConversationLayout().panes.includes(id)) { skipped = true; break; }
      }
    } finally {
      paneCloseBusy = false;
      paneBatch = false;
      paneCloseSelection.clear();
      lastScopeRenderSig = '';
      tick();
      syncPaneHighlights();
    }
  }

  function openPaneMenu(event, item) {
    if (!findNativePane(item.id)) return;
    event.preventDefault();
    const menu = el('ctx-scope-menu');
    if (!menu) return;
    paneMenuId = item.id;
    const { panes } = parseConversationLayout();
    for (const button of menu.querySelectorAll('[data-pane-action]')) {
      const action = button.getAttribute('data-pane-action');
      button.disabled = action === 'right' ? panes.indexOf(item.id) === panes.length - 1 : action !== 'focus' && panes.length < 2;
    }
    menu.style.left = '0px';
    menu.style.top = '0px';
    setScopeTopLayer(menu, true);
    const anchor = event.currentTarget.getBoundingClientRect();
    menu.style.left = `${Math.max(4, Math.min(event.clientX || anchor.left, window.innerWidth - menu.offsetWidth - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(event.clientY || anchor.bottom, window.innerHeight - menu.offsetHeight - 4))}px`;
    menu.querySelector('button')?.focus();
    syncPaneHighlights();
  }

  function renderConversationScopeUI(force = false) {
    const layout = state.layout || parseConversationLayout();
    const activeId = state.route || null;
    const activeTarget = (layout?.isMultiSession && activeId)
      ? (layout.targets.find(item => sameRouteId(item.id, activeId)) || null)
      : null;
    const isLocked = Boolean(state.pinnedViewRoute && activeTarget);
    const sig = `${layout?.layoutKey || ''}|${activeId || ''}|${isLocked ? 1 : 0}|${currentPanelLanguage}`;
    if (!force && sig === lastScopeRenderSig) return;
    lastScopeRenderSig = sig;

    const badgeTag = el('badge-scope-tag');
    if (badgeTag) {
      const shortTag = !activeTarget ? ''
        : (activeTarget.role === 'sidechat' ? t('scope.badge.sideShort')
          : (layout.panes.length > 1 ? `${activeTarget.index + 1}/${layout.panes.length}`
            : (layout.sideChat ? t('scope.badge.plusSide') : '')));
      badgeTag.textContent = shortTag;
      badgeTag.hidden = !shortTag;
      if (shortTag) badgeTag.setAttribute('data-scope-locked', isLocked ? 'true' : 'false');
      else badgeTag.removeAttribute?.('data-scope-locked');
    }

    const keyChip = el('key-scope-chip');
    if (keyChip) {
      keyChip.textContent = activeTarget ? getScopeTargetLabel(activeTarget, layout) : '';
      keyChip.hidden = !activeTarget;
      if (activeTarget) keyChip.setAttribute('data-scope-kind', activeTarget.role === 'sidechat' ? 'sidechat' : 'pane');
      else keyChip.removeAttribute?.('data-scope-kind');
    }

    const scopeBar = el('ctx-scope-bar');
    const pillsWrap = el('ctx-scope-pills');
    if (!scopeBar || !pillsWrap) return;
    pillsWrap.replaceChildren();
    scopeBar.hidden = !activeTarget;
    if (!activeTarget) return;

    for (const item of layout.targets) {
      const btn = document.createElement('button');
      const selected = sameRouteId(item.id, activeTarget.id);
      const label = getScopeTargetLabel(item, layout);
      const displayLabel = (item.role === 'sidechat' && item.titleHint && item.titleHint !== label) ? `${label} · ${item.titleHint}` : label;
      btn.type = 'button';
      btn.className = `ctx-scope-pill${selected ? ' is-active' : ''}${item.role === 'sidechat' ? ' is-sidechat' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.setAttribute('data-scope-id', item.id);
      btn.setAttribute('data-scope-role', item.role);
      btn.title = t(item.isFocused ? 'scope.pill.titleFocused' : 'scope.pill.titleOther', { label: displayLabel, id: `${item.id.slice(0, 8)}…` });
      if (item.isFocused || (item.role === 'sidechat' && item.isActiveTab)) {
        const dot = document.createElement('span');
        dot.className = 'ctx-scope-pill-dot';
        dot.setAttribute('aria-hidden', 'true');
        btn.appendChild(dot);
      }
      const txt = document.createElement('span');
      txt.textContent = label;
      btn.appendChild(txt);
      btn.addEventListener('click', () => {
        if (!paneBatch || item.role !== 'pane') return selectConversationScopeView(item.id);
        if (!paneCloseSelection.delete(item.id)) paneCloseSelection.add(item.id);
        syncPaneBatchControls(layout);
        syncPaneHighlights();
      });
      if (item.role === 'pane' && layout.panes.length > 1) {
        const hover = () => { paneHoverId = item.id; syncPaneHighlights(); };
        const leave = () => { if (paneHoverId === item.id) paneHoverId = null; syncPaneHighlights(); };
        btn.addEventListener('pointerenter', hover);
        btn.addEventListener('pointerleave', leave);
        btn.addEventListener('focus', hover);
        btn.addEventListener('blur', leave);
        btn.addEventListener('contextmenu', event => openPaneMenu(event, item));
      }
      pillsWrap.appendChild(btn);
    }

    syncPaneBatchControls(layout);
    const followBtn = el('btn-ctx-scope-follow');
    const followLabel = el('ctx-scope-follow-label');
    if (followBtn && followLabel) {
      followBtn.setAttribute('data-following', isLocked ? 'false' : 'true');
      followLabel.textContent = t(isLocked ? 'scope.follow.locked' : 'scope.follow.auto');
      followBtn.title = isLocked
        ? t('scope.follow.lockedTitle')
        : (layout.focusedIsBlankPane ? t('scope.pill.titleBlankFallback', { label: getScopeTargetLabel(activeTarget, layout) }) : t('scope.follow.title'));
    }
  }
  let activeHeatView = defaultViewPrefs.heatView;
  let heatPageOffset = 0;
  let heatMonthOffset = 0;
  let heatYearOffset = 0;
  let activeCostModel = 'gemini-3.8-flash';
  let activeCostMode = 'hybrid';

  function resolveDailyModelKeyForPricing(rawKey, metaMap = {}, fallbackModelKey = 'gemini-3.8-flash') {
    const raw = String(rawKey || '').trim();
    if (!raw || raw === '__unattributed__') return fallbackModelKey;
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    const metaKey = metaMap?.[raw]?.modelKey;
    if (metaKey && !/^__/.test(metaKey) && metaKey !== 'orchestrator') return metaKey;
    if (raw.startsWith('orchestrator:')) {
      const sub = raw.slice('orchestrator:'.length).split(':')[0].trim().toLowerCase();
      if (sub === 'helium') return 'gemini-helium';
      if (sub === 'neon' || sub === 'carbon' || sub === 'argon' || sub === 'hydrogen') return `gemini-4-${sub}`;
      if (core && typeof core.normalizeModelId === 'function') {
        const dynKey = core.normalizeModelId(`gemini-${sub}`) || (typeof core.inferModelPeerFallback === 'function' ? core.inferModelPeerFallback(`gemini-${sub}`) : null);
        if (dynKey) return dynKey;
      }
    }
    const base = raw.split(':')[0].trim();
    // 裸 orchestrator 默认映射为 Carbon（Argon 已于 2026-12-15 退役且两者全历史费率完全一致），严禁错降级至 3.8 Flash
    if (base === 'orchestrator') return 'gemini-4-carbon';
    if (!base || base === 'unknown') return fallbackModelKey;
    return base;
  }

  function unpricedCostNote(cost) {
    const tokens = Number(cost?.unpricedTokens || 0);
    const count = Number(cost?.unpricedCallsCount || 0);
    const ref = Number(cost?.residualCostUSD || 0);
    const legacyMixed = cost?.pricedCostUnknown ? Number(cost?.legacyHybridOnlyUSD || 0) : 0;
    if (!tokens && !count && !ref && !cost?.pricedCostUnknown) return '';
    const en = currentPanelLanguage === 'en';
    const tw = currentPanelLanguage === 'zh-TW';
    const parts = [];
    if (cost?.pricedCostUnknown) {
      parts.push(en
        ? `Legacy mixed ≈ $${legacyMixed.toFixed(4)} (priced split unavailable)`
        : (tw
          ? `舊版混合值 ≈ $${legacyMixed.toFixed(4)}（未拆分已計價金額）`
          : `旧版混合值 ≈ $${legacyMixed.toFixed(4)}（未拆分已计价金额）`));
    }
    if (tokens || count || ref) {
      const uParts = [en ? 'Unpriced' : (tw ? '未計價' : '未计价')];
      if (count) uParts.push(count + (en ? ' calls' : ' 次'));
      if (tokens) uParts.push(tokens.toLocaleString('en-US') + ' Tokens');
      if (ref) uParts.push((en ? 'Flash reference' : (tw ? 'Flash 參考估值' : 'Flash 参考估值')) + ' ≈ $' + ref.toFixed(4));
      parts.push(uParts.join(' / '));
    }
    return ' · ' + parts.join(' · ');
  }

  function calculateDailyHybridCost(dayRecord, dateKey, fallbackModelKey = 'gemini-3.8-flash', options = {}) {
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    const authDailyCost = options.mode !== 'ref' ? ANTIGRAVITY_TOKEN_DATA?.dailyCostMap?.[dateKey] : null;
    const hasExplicitPriced = authDailyCost && typeof authDailyCost === 'object'
      && authDailyCost.pricedCostUSD !== null && authDailyCost.pricedCostUSD !== undefined && authDailyCost.pricedCostUSD !== ''
      && Number.isFinite(Number(authDailyCost.pricedCostUSD));
    const hasLegacyHybridOnly = !hasExplicitPriced && authDailyCost && typeof authDailyCost === 'object'
      && authDailyCost.hybridCostUSD !== null && authDailyCost.hybridCostUSD !== undefined && authDailyCost.hybridCostUSD !== ''
      && Number.isFinite(Number(authDailyCost.hybridCostUSD));
    if (hasExplicitPriced) {
      const cat = authDailyCost.byCategoryCostUSD || {};
      return {
        costUSD: Number(authDailyCost.pricedCostUSD) || 0,
        hybridCostUSD: Number(authDailyCost.hybridCostUSD) || 0,
        unpricedTokens: Number(authDailyCost.unpricedTokens) || 0,
        unpricedCallsCount: Number(authDailyCost.unpricedEffectiveCallsCount) || 0,
        pricedCostUSD: Number(authDailyCost.pricedCostUSD) || 0,
        pricedCostUnknown: false,
        residualCostUSD: Number(authDailyCost.residualCostUSD) || 0,
        failedCostUSD: Number(authDailyCost.failedCostUSD) || 0,
        failedCallsCount: Number(authDailyCost.failedCallsCount) || 0,
        effectiveCallsCount: Number(authDailyCost.effectiveCallsCount) || 0,
        coldMissLossUSD: Number(authDailyCost.coldMissLossUSD) || 0,
        coldMissCallsCount: Number(authDailyCost.coldMissCallsCount) || 0,
        inputCost: Number(cat.inputUSD) || 0,
        cacheWriteCost: Number(cat.cacheWriteUSD) || 0,
        cacheCost: Number(cat.cacheReadUSD) || 0,
        outputCost: Number(cat.outputUSD) || 0,
        byModelCostUSD: authDailyCost.byModelCostUSD || null,
        fromAuthoritativeLedger: true
      };
    }
    const dModelDay = ANTIGRAVITY_TOKEN_DATA?.dailyModelMap?.[dateKey];
    const hasModelEntries = Boolean(dModelDay && typeof dModelDay === 'object'
      && Object.values(dModelDay).some(r => r && (Number(r.total) > 0 || Number(r.input) > 0 || Number(r.output) > 0 || Number(r.cache) > 0)));
    if (hasLegacyHybridOnly && (!hasModelEntries || !core || typeof core.calculateReferenceModelCost !== 'function')) {
      const legacyHybrid = Number(authDailyCost.hybridCostUSD) || 0;
      return {
        costUSD: null,
        pricedCostUSD: null,
        pricedCostUnknown: true,
        legacyHybridOnlyUSD: legacyHybrid,
        hybridCostUSD: legacyHybrid,
        unpricedTokens: Number(authDailyCost.unpricedTokens) || 0,
        unpricedCallsCount: Number(authDailyCost.unpricedEffectiveCallsCount) || 0,
        residualCostUSD: Number(authDailyCost.residualCostUSD) || 0,
        failedCostUSD: Number(authDailyCost.failedCostUSD) || 0,
        failedCallsCount: Number(authDailyCost.failedCallsCount) || 0,
        effectiveCallsCount: Number(authDailyCost.effectiveCallsCount) || 0,
        coldMissLossUSD: Number(authDailyCost.coldMissLossUSD) || 0,
        coldMissCallsCount: Number(authDailyCost.coldMissCallsCount) || 0,
        inputCost: null,
        cacheWriteCost: null,
        cacheCost: null,
        outputCost: null,
        byModelCostUSD: authDailyCost.byModelCostUSD || null,
        fromAuthoritativeLedger: true
      };
    }
    const metaMap = ANTIGRAVITY_TOKEN_DATA?.modelMetaByKey || {};
    if (dModelDay && typeof dModelDay === 'object' && core && typeof core.calculateReferenceModelCost === 'function') {
      const entries = Object.entries(dModelDay).filter(([, r]) => r && (Number(r.total) > 0 || Number(r.input) > 0 || Number(r.output) > 0 || Number(r.cache) > 0));
      if (entries.length > 0) {
        let costUSD = 0, inputCost = 0, cacheWriteCost = 0, cacheCost = 0, outputCost = 0;
        let residualCostUSD = 0, unpricedTokens = 0, unpricedCallsCount = 0;
        for (const [rawKey, rec] of entries) {
          const resolvedKey = resolveDailyModelKeyForPricing(rawKey, metaMap, null);
          const cw = Math.max(0, Number(rec.cacheWrite) || 0);
          const rawInp = Math.max(0, Number(rec.input) || 0);
          const pureInp = cw > 0 ? Math.max(0, rawInp - cw) : rawInp;
          const usage = {
            inputTokens: pureInp,
            cacheWriteTokens: cw,
            cacheTokens: Math.max(0, Number(rec.cache) || 0),
            outputTokens: Math.max(0, Number(rec.output) || 0),
            totalTokens: Math.max(0, Number(rec.total) || (rawInp + (Number(rec.cache) || 0) + (Number(rec.output) || 0)))
          };
          const normResolvedKey = resolvedKey && (typeof core.normalizeModelId === 'function' ? core.normalizeModelId(resolvedKey) : resolvedKey);
          const calc = normResolvedKey && core.calculateReferenceModelCost(usage, normResolvedKey, { pricingDate: dateKey, mode: 'all', isAggregate: true, allowPeerFallback: false });
          if (!calc || calc.isPriced === false || calc.totalCostUSD == null) {
            const ref = core.calculateReferenceModelCost(usage, 'gemini-3.8-flash', { pricingDate: dateKey, mode: 'all', isAggregate: true });
            residualCostUSD += Number(ref?.totalCostUSD || 0);
            unpricedTokens += usage.totalTokens;
            unpricedCallsCount += Number(rec.steps || 0);
            continue;
          }
          costUSD += Number(calc?.totalCostUSD || 0);
          inputCost += Number(calc?.inputCostUSD ?? calc?.breakdownCostUSD?.input ?? 0);
          cacheWriteCost += Number(calc?.cacheWriteCostUSD || 0);
          cacheCost += Number(calc?.cacheCostUSD ?? calc?.breakdownCostUSD?.cache ?? 0);
          outputCost += Number(calc?.outputCostUSD ?? calc?.breakdownCostUSD?.output ?? 0);
        }
        return { costUSD, pricedCostUSD: costUSD, hybridCostUSD: costUSD + residualCostUSD, residualCostUSD, unpricedTokens, unpricedCallsCount, inputCost, cacheWriteCost, cacheCost, outputCost };
      }
    }
    const ref = getDailyModelCost(dayRecord, dateKey, 'gemini-3.8-flash', { ...options, mode: 'ref' });
    if (options.mode === 'ref') return ref;
    return { costUSD: 0, pricedCostUSD: 0, hybridCostUSD: ref.costUSD, residualCostUSD: ref.costUSD,
      unpricedTokens: Number(dayRecord?.total || 0), unpricedCallsCount: 0 };
  }

  function calculateIntervalHybridCost(dailyMap = {}, dateKeys = [], fallbackModelKey = 'gemini-3.8-flash', options = {}) {
    const todayStr = options.todayStr || getTodayLocalYmd();
    let totalTokens = 0, inputTokens = 0, cacheTokens = 0, outputTokens = 0, totalCostUSD = 0;
    let pricedCostUSD = 0, residualCostUSD = 0, failedCostUSD = 0, failedCallsCount = 0;
    let unpricedTokens = 0, unpricedCallsCount = 0, hybridCostUSD = 0;
    let pricedCostUnknown = false, legacyHybridOnlyUSD = 0, pricedKnownDays = 0;
    let effectiveCallsCount = 0, coldMissLossUSD = 0, coldMissCallsCount = 0;
    let inputCostUSD = 0, cacheWriteCostUSD = 0, cacheReadCostUSD = 0, outputCostUSD = 0;
    let pastDays = 0, activeDays = 0;
    let knownPastDays = 0, knownActiveDays = 0;
    for (const key of dateKeys) {
      if (key > todayStr) continue;
      pastDays++;
      const rec = dailyMap?.[key];
      const dModelDay = ANTIGRAVITY_TOKEN_DATA?.dailyModelMap?.[key];
      const dCostDay = ANTIGRAVITY_TOKEN_DATA?.dailyCostMap?.[key];
      const hasModelEntries = Boolean(dModelDay && typeof dModelDay === 'object' && Object.values(dModelDay).some(r => r && Number(r.total) > 0));
      const hasAuthCost = Boolean(dCostDay && (Number(dCostDay.unpricedTokens) > 0 || Number(dCostDay.pricedCostUSD) > 0 || Number(dCostDay.hybridCostUSD) > 0 || Number(dCostDay.failedCallsCount) > 0));
      if ((rec && rec.total > 0) || hasModelEntries || hasAuthCost) {
        const isActiveDay = Boolean((rec && rec.total > 0) || hasModelEntries);
        if (isActiveDay) activeDays++;
        totalTokens += Number(rec?.total || 0);
        inputTokens += Number(rec?.input || 0);
        cacheTokens += Number(rec?.cache || 0);
        outputTokens += Number(rec?.output || 0);
        const c = calculateDailyHybridCost(rec, key, fallbackModelKey, options);
        if (c?.pricedCostUnknown) {
          pricedCostUnknown = true;
          legacyHybridOnlyUSD += Number(c.legacyHybridOnlyUSD || 0);
        } else {
          const isFailedOnlyDay = !isActiveDay
            && Number(c?.costUSD || 0) <= 0
            && Number(c?.effectiveCallsCount || 0) <= 0
            && Number(c?.unpricedTokens || 0) <= 0
            && Number(c?.failedCallsCount || 0) > 0;
          if (!isFailedOnlyDay) {
            pricedKnownDays++;
            knownPastDays++;
            if (isActiveDay) knownActiveDays++;
          }
          totalCostUSD += Number(c?.costUSD || 0);
          pricedCostUSD += Number(c?.pricedCostUSD ?? c?.costUSD ?? 0);
        }
        residualCostUSD += Number(c?.residualCostUSD || 0);
        unpricedTokens += Number(c?.unpricedTokens || 0);
        unpricedCallsCount += Number(c?.unpricedCallsCount || 0);
        hybridCostUSD += Number(c?.hybridCostUSD ?? c?.costUSD ?? 0);
        failedCostUSD += Number(c?.failedCostUSD || 0);
        failedCallsCount += Number(c?.failedCallsCount || 0);
        effectiveCallsCount += Number(c?.effectiveCallsCount || 0);
        coldMissLossUSD += Number(c?.coldMissLossUSD || 0);
        coldMissCallsCount += Number(c?.coldMissCallsCount || 0);
        inputCostUSD += Number(c?.inputCost || 0);
        cacheWriteCostUSD += Number(c?.cacheWriteCost || 0);
        cacheReadCostUSD += Number(c?.cacheCost || 0);
        outputCostUSD += Number(c?.outputCost || 0);
      } else {
        knownPastDays++;
      }
    }
    const allPricedUnknown = pricedCostUnknown && pricedKnownDays === 0;
    const safePastDays = Math.max(1, pastDays);
    const avgPastDenom = pricedCostUnknown ? Math.max(1, knownPastDays) : safePastDays;
    const avgActiveDenom = pricedCostUnknown ? knownActiveDays : activeDays;
    const dailyAverageUSD = allPricedUnknown ? null : Number((totalCostUSD / avgPastDenom).toFixed(4));
    const activeDailyAverageUSD = allPricedUnknown ? null : (avgActiveDenom > 0 ? Number((totalCostUSD / avgActiveDenom).toFixed(4)) : 0);
    return {
      totalTokens,
      inputTokens,
      cacheTokens,
      outputTokens,
      totalCostUSD: allPricedUnknown ? null : totalCostUSD,
      pricedCostUSD: allPricedUnknown ? null : pricedCostUSD,
      pricedCostUnknown,
      allPricedUnknown,
      legacyHybridOnlyUSD,
      residualCostUSD,
      unpricedTokens, unpricedCallsCount, hybridCostUSD,
      failedCostUSD,
      failedCallsCount,
      effectiveCallsCount,
      coldMissLossUSD,
      coldMissCallsCount,
      inputCostUSD,
      cacheWriteCostUSD,
      cacheReadCostUSD,
      outputCostUSD,
      pastDays: safePastDays,
      activeDays,
      knownPastDays,
      knownActiveDays,
      dailyAverageUSD,
      activeDailyAverageUSD
    };
  }
  const FX_YESTERDAY_STORAGE_KEY = 'ag_fx_usd_cny_yesterday_v1';
  let cachedYesterdayUsdToCny = null;
  let fxRefreshStarted = false;

  function getYesterdayLocalYmd() {
    const d = new Date(Date.now() - 86400000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getEffectiveUsdToCnyRate() {
    if (cachedYesterdayUsdToCny && Number.isFinite(cachedYesterdayUsdToCny.rate) && cachedYesterdayUsdToCny.rate > 0) {
      return cachedYesterdayUsdToCny.rate;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(FX_YESTERDAY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Number.isFinite(Number(parsed.rate)) && Number(parsed.rate) > 0) {
            cachedYesterdayUsdToCny = { date: String(parsed.date || ''), rate: Number(parsed.rate) };
            return cachedYesterdayUsdToCny.rate;
          }
        }
      }
    } catch { }
    const fallback = typeof convertToCNY === 'function' ? convertToCNY(1, 'USD', 'US') : 7.18;
    return Number.isFinite(Number(fallback)) && Number(fallback) > 0 ? Number(fallback) : 7.18;
  }

  function formatCnyFromUsd(usd, opts = {}) {
    const num = Number(usd);
    if (!Number.isFinite(num) || num <= 0) return opts.zeroText || '¥0.00';
    const cny = num * getEffectiveUsdToCnyRate();
    const prefix = opts.prefix !== undefined ? opts.prefix : '约 ';
    if (cny > 0 && cny < 0.01) return `${prefix}<¥0.01`;
    return `${prefix}¥${cny.toFixed(2)}`;
  }

  function syncCleanEmojiVisualLabels(rootNode) {
    try {
      const scope = rootNode || (typeof shadow !== 'undefined' ? shadow : null);
      if (!scope || typeof scope.querySelectorAll !== 'function') return;
      const emojiStripRe = /[\p{Extended_Pictographic}\u2600-\u27BF]\uFE0F?/gu;
      scope.querySelectorAll('[data-strip-emoji-visual="true"]').forEach(node => {
        const raw = String(node.textContent || '');
        const clean = raw.replace(emojiStripRe, '').replace(/\s{2,}/g, ' ').trim();
        if (clean) node.setAttribute('data-clean-label', clean);
      });
    } catch { }
  }

  async function refreshYesterdayUsdToCnyRate() {
    if (fxRefreshStarted) return;
    if (typeof fetch !== 'function' || typeof window === 'undefined' || isHostMockedEnv()) return;
    const yesterday = getYesterdayLocalYmd();
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(FX_YESTERDAY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.date === yesterday && Number(parsed.rate) > 0) {
            cachedYesterdayUsdToCny = { date: yesterday, rate: Number(parsed.rate) };
            return;
          }
        }
      }
    } catch { }
    fxRefreshStarted = true;
    try {
      let nextRate = null;
      try {
        const res = await fetch(`https://api.frankfurter.app/${yesterday}?from=USD&to=CNY`);
        if (res && res.ok) {
          const data = await res.json();
          const r = Number(data?.rates?.CNY);
          if (Number.isFinite(r) && r > 0) nextRate = r;
        }
      } catch { }
      if (!nextRate) {
        const res2 = await fetch('https://open.er-api.com/v6/latest/USD');
        if (res2 && res2.ok) {
          const data2 = await res2.json();
          const r2 = Number(data2?.rates?.CNY);
          if (Number.isFinite(r2) && r2 > 0) nextRate = r2;
        }
      }
      if (nextRate) {
        cachedYesterdayUsdToCny = { date: yesterday, rate: Number(nextRate.toFixed(4)) };
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(FX_YESTERDAY_STORAGE_KEY, JSON.stringify(cachedYesterdayUsdToCny));
          }
        } catch { }
        if (typeof renderSessionCost === 'function') renderSessionCost();
        if (typeof ANTIGRAVITY_TOKEN_DATA !== 'undefined' && ANTIGRAVITY_TOKEN_DATA && typeof applyTokenHistoryPayload === 'function') {
          
        }
      }
    } catch { }
  }
  function isHostMockedEnv() {
    return typeof process !== 'undefined' && Boolean(process?.env?.NODE_TEST_CONTEXT);
  }
  if (typeof setTimeout === 'function' && typeof window !== 'undefined' && !isHostMockedEnv()) {
    setTimeout(() => { void refreshYesterdayUsdToCnyRate(); }, 400);
  }
  let autoCheckUpdate = false;
  let allowBetaUpdates = false;
  let cachedLatestRelease = null;
  let updateActionPhase = 'idle';
  let lastCheckUpdateResult = null;
  let lastApplyUpdateResult = null;
  let updateTargetVersion = null;
  let updateActivatedTarget = false;
  let lastUpdateError = null;
  let cachedStrictUpdateState = null;

  const METER_RENDERER_VERSION = typeof METER_VERSION !== 'undefined' ? METER_VERSION : '0.9.0-beta.1';
  function formatDisplayVersion(rawVer) {
    const clean = String(rawVer ?? METER_RENDERER_VERSION).replace(/^v/i, '').trim();
    const buildDisplay = typeof METER_DISPLAY_VERSION !== 'undefined' && METER_DISPLAY_VERSION
      ? String(METER_DISPLAY_VERSION).trim()
      : '0.9.0 beta1';
    if (!clean) return buildDisplay;
    const normalizedCurrent = String(METER_RENDERER_VERSION || '').replace(/^v/i, '').trim();
    if (normalizedCurrent && clean === normalizedCurrent) return buildDisplay;
    if (clean === '0.8.8') return '0.8.8 α';
    const betaMatch = clean.match(/^(\d+\.\d+\.\d+)-beta(?:\.(\d+))?$/i);
    if (betaMatch) {
      return `${betaMatch[1]} beta${betaMatch[2] || '1'}`;
    }
    return `v${clean}`;
  }
  const backendStatus = {
    rendererVersion: METER_RENDERER_VERSION,
    backendSource: null,
    backendVersion: null,
    backendPid: null,
    ipcBackendVersion: (typeof window !== 'undefined' && window.__AGContextMeterBootBackend?.backendVersion)
      ? String(window.__AGContextMeterBootBackend.backendVersion)
      : null,
    liveHostVersion: (typeof window !== 'undefined' && window.__AGContextMeterLive?.version)
      ? String(window.__AGContextMeterLive.version)
      : null,
    liveHealthy: null,
    hotReloadFallback: false,
    backendVersionMismatch: false,
    lastVerifiedAtMs: null,
    lastQuotaDurationMs: null,
    lastError: null
  };

  function hasLiveHttpBridge() {
    return typeof window !== 'undefined' && Boolean(window.__AGContextMeterLive?.port && window.__AGContextMeterLive?.token);
  }

  function hasLiveRouteCapability(routePath) {
    if (!hasLiveHttpBridge()) return false;
    const caps = window.__AGContextMeterLive?.capabilities;
    if (!caps || typeof caps !== 'object') return true;
    const map = {
      '/quota': 'quota',
      '/scan': 'scan',
      '/token-history': 'tokenHistory',
      '/session-timeline': 'sessionTimeline',
      '/record-calls': 'recordCalls',
      '/get-settings': 'settings',
      '/save-settings': 'settings',
      '/launch-cli': 'launchCli',
      '/context-unlock-status': 'contextUnlock',
      '/context-unlock-apply': 'contextUnlock',
      '/context-unlock-restore': 'contextUnlock',
      '/enhance-status': 'enhance',
      '/enhance-apply': 'enhance',
      '/enhance-restore': 'enhance',
      '/restart-language-servers': 'enhance',
      '/rehydrate-status': 'rehydrate',
      '/rehydrate-apply': 'rehydrate',
      '/rehydrate-disable': 'rehydrate',
      '/rehydrate-restore': 'rehydrate',
      '/rehydrate-install-python': 'rehydrate',
      '/modules-status': 'modules',
      '/toggle-module': 'modules',
      '/test-proxy': 'modules',
      '/accounts-overview': 'accounts',
      '/accounts-action': 'accounts',
      '/check-update': 'checkUpdate',
      '/apply-update': 'applyUpdate'
    };
    const key = map[routePath];
    if (!key) return true;
    if (key === 'rehydrate') {
      if (!caps || typeof caps !== 'object') return false;
      return Array.isArray(caps) ? caps.includes('rehydrate') : caps.rehydrate === true;
    }
    if (Array.isArray(caps)) return caps.includes(key);
    return caps[key] !== false;
  }

  function shouldPreferLiveHost(ipcAvailable = false, routePath = '') {
    if (!hasLiveHttpBridge()) return false;
    if (routePath && !hasLiveRouteCapability(routePath)) return false;
    if (!ipcAvailable) return true;
    if (backendStatus.liveHealthy === false) return false;
    const live = window.__AGContextMeterLive || {};
    if (backendStatus.ipcBackendVersion === METER_RENDERER_VERSION) {
      return false;
    }
    if (live.version && live.version === METER_RENDERER_VERSION) {
      return true;
    }
    if (typeof window !== 'undefined' && window.__AGContextMeterHotReloadContext?.preferLiveHost) {
      return true;
    }
    return false;
  }

  async function postLiveHttpEndpoint(routePath, body = {}, opts = {}) {
    const live = typeof window !== 'undefined' ? window.__AGContextMeterLive : null;
    if (!live?.port || !live?.token) {
      throw new Error('LIVE_BRIDGE_UNAVAILABLE');
    }
    const headers = { 'Content-Type': 'application/json', 'X-AG-Context-Token': live.token };
    const fetchOpts = {
      method: 'POST',
      headers,
      body: JSON.stringify(body || {})
    };
    if (opts.signal) fetchOpts.signal = opts.signal;
    const r = await fetch(`http://127.0.0.1:${live.port}${routePath}`, fetchOpts);
    if (!r.ok) {
      const errBody = typeof r.json === 'function' ? await r.json().catch(() => null) : null;
      const err = new Error(errBody?.error || `HTTP ${r.status}`);
      err.httpStatus = r.status;
      err.responseData = errBody;
      throw err;
    }
    return await r.json();
  }

  function syncObservedBackendMeta(source, payloadOrRes, durationMs = null) {
    if (Number.isFinite(durationMs)) backendStatus.lastQuotaDurationMs = durationMs;
    const ver = payloadOrRes?.collectorVersion || payloadOrRes?.backendVersion || payloadOrRes?.version || payloadOrRes?.data?.collectorVersion || payloadOrRes?.data?.backendVersion || null;
    if (source === 'live-host') {
      backendStatus.liveHealthy = true;
      backendStatus.backendSource = 'live-host';
      backendStatus.hotReloadFallback = false;
      if (ver) {
        backendStatus.backendVersion = String(ver);
        backendStatus.liveHostVersion = String(ver);
      } else if (window.__AGContextMeterLive?.version) {
        backendStatus.backendVersion = String(window.__AGContextMeterLive.version);
      }
      if (payloadOrRes?.pid) backendStatus.backendPid = payloadOrRes.pid;
    } else if (source === 'electron-ipc') {
      backendStatus.backendSource = 'electron-ipc';
      if (ver) {
        backendStatus.backendVersion = String(ver);
        backendStatus.ipcBackendVersion = String(ver);
      }
    }
    backendStatus.backendVersionMismatch = Boolean(
      backendStatus.backendVersion &&
      backendStatus.backendVersion !== METER_RENDERER_VERSION
    );
    backendStatus.lastVerifiedAtMs = Date.now();
    if (!backendStatus.backendVersionMismatch && backendStatus.backendVersion === METER_RENDERER_VERSION) {
      if (lastApplyUpdateResult?.liveInjected || (updateActivatedTarget && lastApplyUpdateResult?.diskInstalled !== false)) {
        pendingUpdateRestart = false;
      }
    }
    if (typeof recomputeStrictUpdateState === 'function') {
      recomputeStrictUpdateState();

    }
  }

  async function callBackendWithPriority({ ipcCall = null, liveRoute = '', liveBody = {}, liveFetchOpts = {}, onFallback = null } = {}) {
    const hasIpc = typeof ipcCall === 'function';
    const preferLive = shouldPreferLiveHost(hasIpc, liveRoute);
    if (preferLive && liveRoute) {
      try {
        const res = await postLiveHttpEndpoint(liveRoute, liveBody, liveFetchOpts);
        syncObservedBackendMeta('live-host', res?.data || res);
        return { source: 'live-host', result: res };
      } catch (liveErr) {
        if (liveErr?.name === 'AbortError') throw liveErr;
        backendStatus.liveHealthy = false;
        backendStatus.lastError = liveErr?.message || String(liveErr || '');
        if (!hasIpc) throw liveErr;
        backendStatus.hotReloadFallback = true;
        if (typeof onFallback === 'function') onFallback(liveErr);
      }
    }
    if (hasIpc) {
      const res = await ipcCall();
      syncObservedBackendMeta('electron-ipc', res?.data || res);
      return { source: 'electron-ipc', result: res };
    }
    if (hasLiveHttpBridge() && liveRoute) {
      const res = await postLiveHttpEndpoint(liveRoute, liveBody, liveFetchOpts);
      syncObservedBackendMeta('live-host', res?.data || res);
      return { source: 'live-host', result: res };
    }
    return { source: 'none', result: null };
  }

  /**
   * 获取当前有效设备像素比，用于跨屏混合 DPI 下的物理像素网格对齐
   */
  function getEffectiveDpr() {
    try {
      const dpr = typeof window !== 'undefined' ? Number(window.devicePixelRatio) : 1;
      return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
    } catch {
      return 1;
    }
  }

  /**
   * 将 CSS 逻辑坐标对齐到最近的物理设备像素边界，防止 100%/175% 混合缩放下出现亚像素偏移发虚
   */
  function snapToDevicePixel(px) {
    const num = Number(px);
    if (!Number.isFinite(num)) return 0;
    const dpr = getEffectiveDpr();
    return Math.round(num * dpr) / dpr;
  }

  /* @INSERT_THEME_MODULE */
  // =========================================================================
  // 模块 2: 宿主布局挂载、右上角原生窗口控制区预留、渐进式宽度收缩与悬浮层定位
  // =========================================================================
  let resizeObserver = null;
  let hostDomObserver = null;
  let brandObserver = null;
  let observedTitlebar = null;
  let layoutRaf = 0;
  const earlyDisposeHooks = [];
  const disconnectBrandObserver = () => {
    try { brandObserver?.disconnect?.(); } catch { }
    if (brandObserver && globalThis.__AGContextMeterBrandObserver === brandObserver) {
      globalThis.__AGContextMeterBrandObserver = null;
    }
    brandObserver = null;
  };
  const earlyForceDispose = () => {
    state.disposed = true;
    for (const controller of state.controllers) {
      try { controller.abort(); } catch { }
    }
    if (layoutRaf && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(layoutRaf); } catch { }
      layoutRaf = 0;
    }
    while (earlyDisposeHooks.length) {
      const hook = earlyDisposeHooks.pop();
      try { hook(); } catch { }
    }
    try { resizeObserver?.disconnect?.(); } catch { }
    try { hostDomObserver?.disconnect?.(); } catch { }
    if (globalThis.__AGContextMeterActiveHost === host) {
      globalThis.__AGContextMeterActiveHost = null;
    }
    activeDisposers.delete(earlyForceDispose);
    try { host.remove?.(); } catch { }
  };
  globalThis.__AGContextMeterActiveHost = host;
  host.__agForceDispose = earlyForceDispose;
  activeDisposers.add(earlyForceDispose);

  function findHostTitlebar() {
    try {
      if (typeof document.querySelector !== 'function') return null;
      const candidates = typeof document.querySelectorAll === 'function'
        ? Array.from(document.querySelectorAll('[class*="@container/titlebar"]'))
        : [];
      if (candidates.length > 1) {
        // 多窗格下优先停靠最右上角窗格顶栏，避免被夹在分割线或下层窗格
        let best = null, bestTop = Infinity, bestRight = -Infinity;
        for (const node of candidates) {
          const rect = node?.getBoundingClientRect?.();
          if (!rect || (rect.width <= 0 && rect.height <= 0)) continue;
          const top = Number.isFinite(rect.top) ? rect.top : 0;
          const right = Number.isFinite(rect.right) ? rect.right : 0;
          if (!best || top < bestTop - 4 || (Math.abs(top - bestTop) <= 4 && right > bestRight)) {
            best = node; bestTop = top; bestRight = right;
          }
        }
        if (best) return best;
      }
      if (candidates.length === 1) return candidates[0];

      const byClass = document.querySelector('[class*="@container/titlebar"]');
      if (byClass) return byClass;

      // 回退方案：通过 "打开 IDE" / "Open IDE" 按钮反查其所属标题栏容器
      const allBtns = Array.from(document.querySelectorAll('button, a, [role="button"]') || []);
      const ideBtn = allBtns.find(b => {
        const text = (b?.textContent || '').trim();
        return text === 'Open IDE' || text === '打开 IDE' || text.includes('Open IDE') || text.includes('打开 IDE');
      });
      if (ideBtn) {
        const bar = ideBtn.closest('header, nav, [class*="titlebar"], [class*="toolbar"], div.flex.items-center');
        if (bar) return bar;
      }
      return null;
    } catch {
      return null;
    }
  }

  function isTopRightToolbarCluster(el) {
    if (!el || typeof el.getAttribute !== 'function') return false;
    const cls = el.className || '';
    if (typeof cls !== 'string') return false;
    const classList = typeof el.classList?.contains === 'function'
      ? el.classList
      : { contains: c => cls.split(/\s+/).includes(c) };
    if (!classList.contains('absolute') || !classList.contains('right-0')) return false;

    const styleTop = el.style?.top || el.getAttribute('style') || '';
    const hasTopClass = classList.contains('top-0');
    const hasTopStyle = /(?:^|;)\s*top:\s*0(?:px)?(?:\s*;|$)/i.test(styleTop);
    const rectTop = el.getBoundingClientRect ? el.getBoundingClientRect().top : 0;
    if (el.getBoundingClientRect && rectTop >= 20) return false;
    const isAtTop = hasTopClass || hasTopStyle || (rectTop <= 10 && rectTop >= 0);
    if (!isAtTop) return false;

    // 排除明显非顶栏容器（右侧全高抽屉、全屏浮层或带有明确非零高度下沉定位的浮层）
    if (classList.contains('bottom-0') || classList.contains('h-screen') || classList.contains('h-full')) {
      return false;
    }

    // 排除右侧滚动条滑槽（特征：包含 top-0.5 / bottom-0.5 / w-3 等滚动条特征）
    if (classList.contains('w-3') || classList.contains('right-0.5')) {
      return false;
    }

    // 必须符合顶栏控制按钮容器特征：
    // a) 包含右侧栏切换按钮
    // b) 或包含 z-50 并具有 flex / items-center 水平布局
    const hasAuxToggle = Boolean(el.querySelector && el.querySelector('[data-testid="toggle-aux-sidebar"]'));
    const hasToolbarLayout = classList.contains('z-50') && (classList.contains('items-center') || classList.contains('flex'));

    return hasAuxToggle || hasToolbarLayout;
  }

  function findTopRightCluster() {
    try {
      if (typeof document.querySelector !== 'function') return null;
      // 1. 优先从右侧栏切换按钮向上寻找最近的顶栏容器
      const auxToggle = document.querySelector('[data-testid="toggle-aux-sidebar"]');
      if (auxToggle?.closest) {
        // 先尝试带 top-0 的经典结构（Antigravity 1.x）
        let cluster = auxToggle.closest('div.absolute.right-0.top-0');
        if (cluster && isTopRightToolbarCluster(cluster)) return cluster;
        // 兼容 Antigravity 2.x（top: 0px 写在内联 style，class 无 top-0）
        cluster = auxToggle.closest('div.absolute.right-0');
        if (cluster && isTopRightToolbarCluster(cluster)) return cluster;
      }

      // 2. 备用安全探测：当 auxToggle 尚未挂载或被动态卸载时，精确匹配顶栏容器
      // 严格检查顶部坐标与容器特征，绝不误伤滚动条、侧栏抽屉或模态弹窗
      const selectors = [
        'div.h-screen.w-screen > div.flex-1 > div.absolute.right-0.top-0.z-50',
        'div.h-screen.w-screen > div.flex-1 > div.absolute.right-0.z-50',
        'div.absolute.right-0.z-50'
      ];
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el && isTopRightToolbarCluster(el)) return el;
      }
      return null;
    } catch {
      return null;
    }
  }

  // 动态计算右上角原生窗口控制区（Minimize / Maximize / Close）独占宽度（CSS px）
  function computeWindowControlsWidth(topRight) {
    if (!topRight) return 0;
    try {
      const plat = (typeof navigator !== 'undefined' && navigator.platform) || '';
      if (/^Mac|iPhone|iPad/i.test(plat)) return 0;
      if (topRight?.getBoundingClientRect) {
        const tr = topRight.getBoundingClientRect();
        // 若顶部已单独渲染菜单栏（top >= 20），则 40px 工具栏不在窗口顶边，无需重复留白
        if (tr.height > 0 && tr.top >= 20) return 0;
      }
      const vw = (typeof window !== 'undefined' && window.innerWidth) || 0;
      // 优先 1: 标准 WCO 接口 navigator.windowControlsOverlay
      const wco = typeof navigator !== 'undefined' ? navigator.windowControlsOverlay : null;
      if (wco?.visible && typeof wco.getTitlebarAreaRect === 'function') {
        const rect = wco.getTitlebarAreaRect();
        if (rect && rect.width > 0 && vw > 0 && rect.width < vw) {
          return Math.max(0, Math.ceil(vw - rect.right));
        }
      }
      // 优先 2: 根据 Electron titleBarOverlay 几何规格（Windows 3 颗原生控制按钮共 138 OS DIP）与实时缩放比动态换算
      let zoomFactor = 1;
      if (typeof window !== 'undefined') {
        const nativeZoom = window.electronNative?.getZoomLevel?.();
        if (typeof nativeZoom === 'number' && nativeZoom >= 0.25 && nativeZoom <= 5) {
          zoomFactor = nativeZoom;
        } else if (window.outerWidth > 0 && window.innerWidth > 0) {
          const ratio = window.outerWidth / window.innerWidth;
          if (ratio >= 0.25 && ratio <= 5) zoomFactor = ratio;
        }
      }
      const rawCssWidth = Math.ceil(138 / zoomFactor);
      let existingSpacerWidth = 0;
      if (topRight?.querySelectorAll) {
        const spacers = topRight.querySelectorAll('div[aria-hidden="true"]');
        for (const sp of spacers) {
          if (sp.id !== 'ag-wco-spacer' && sp.getBoundingClientRect) {
            existingSpacerWidth += Math.round(sp.getBoundingClientRect().width || parseFloat(sp.style?.width) || 0);
          }
        }
      }
      return Math.max(0, rawCssWidth - existingSpacerWidth);
    } catch {
      return 98;
    }
  }

  function syncWindowControlsOverlay() {
    if (state.disposed) return;
    try {
      const topRight = findTopRightCluster();
      const wcoWidth = computeWindowControlsWidth(topRight);
      const spacer = typeof document.getElementById === 'function' ? document.getElementById('ag-wco-spacer') : null;
      if (topRight && typeof document.createElement === 'function' && wcoWidth > 0) {
        let activeSpacer = spacer;
        if (!activeSpacer || activeSpacer.parentElement !== topRight) {
          activeSpacer?.remove?.();
          activeSpacer = document.createElement('div');
          activeSpacer.id = 'ag-wco-spacer';
          activeSpacer.setAttribute('aria-hidden', 'true');
          topRight.appendChild(activeSpacer);
        }
        const targetCss = `width:${wcoWidth}px;height:100%;flex-shrink:0;pointer-events:none;`;
        if (activeSpacer.style.cssText !== targetCss) {
          activeSpacer.style.cssText = targetCss;
        }
      } else {
        if (spacer) {
          spacer.remove();
        }
        if (topRight?.querySelectorAll) {
          const oldSpacers = topRight.querySelectorAll('#ag-wco-spacer');
          for (const s of oldSpacers) {
            s.remove?.();
          }
        }
      }

      // 主对话区顶栏若处于窗口最顶行（无独立菜单栏，top < 20）且靠最右边，需同步避让系统控制按钮及右侧独立浮动簇
      let titlebarWcoPad = 0;
      const titlebar = findHostTitlebar();
      if (titlebar?.getBoundingClientRect) {
        const tbRect = titlebar.getBoundingClientRect();
        const vw = (typeof window !== 'undefined' && window.innerWidth) || 0;
        if (tbRect.height > 0 && tbRect.top < 20 && (vw <= 0 || tbRect.right >= vw - 16)) {
          const baseWco = computeWindowControlsWidth(titlebar);
          if (baseWco > 0) {
            titlebarWcoPad = baseWco;
            if (topRight && topRight !== titlebar && !titlebar.contains?.(topRight) && topRight.getBoundingClientRect) {
              const trRect = topRight.getBoundingClientRect();
              if (trRect.width > 0 && trRect.top < 20 && vw > 0 && trRect.left < vw) {
                titlebarWcoPad = Math.max(titlebarWcoPad, Math.ceil(vw - trRect.left) + 6);
              }
            }
          }
        }
      }

      if (typeof document.head !== 'undefined' && document.head && typeof document.createElement === 'function') {
        let styleEl = typeof document.getElementById === 'function' ? document.getElementById('ag-topbar-host-fix') : null;
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'ag-topbar-host-fix';
          document.head.appendChild(styleEl);
        }
        const isMacPlatform = /^Mac/i.test((typeof navigator !== 'undefined' && navigator.platform) || '');
        const hasStandaloneMenuBar = (() => {
          try {
            const mb = typeof document.querySelector === 'function' ? document.querySelector('[data-testid="title-menu-bar"]') : null;
            const r = mb?.getBoundingClientRect?.();
            return Boolean(r && r.height >= 16);
          } catch {
            return false;
          }
        })();
        const isStandaloneWeb = Boolean(typeof window !== 'undefined' && window.__AG_CM_STANDALONE_BROWSER__);
        const activeWco = wcoWidth > 0 || titlebarWcoPad > 0;
        // 桌面宿主窗口（无论是否显示顶部独立菜单栏）均开启标题栏与菜单栏空白区拖动，
        // 同时将交互控件与可见插件入口精确标记为 no-drag，不遮挡系统四边四角缩放热区与控制按钮
        const enableTitlebarDrag = !isStandaloneWeb && (activeWco || isMacPlatform || hasStandaloneMenuBar || !hasStandaloneMenuBar);
        const cssText = [
          '[data-aux-pane-focus-scope="true"] > div[data-active-tab-id] {',
          '  padding-right: calc(var(--right-cluster-width, 140px) - 4px) !important;',
          '}',
          titlebarWcoPad > 0 ? [
            '[class*="@container/titlebar"] {',
            `  padding-right: ${titlebarWcoPad}px !important;`,
            '}'
          ].join('\n') : '',
          enableTitlebarDrag ? [
            '[class*="@container/titlebar"]:not([style*="cursor: grab"]),',
            '[data-testid="titlebar-service-announcement-slot"],',
            '[data-testid="title-menu-bar"],',
            '[data-aux-pane-focus-scope="true"] > div[data-active-tab-id],',
            'div[role="navigation"][aria-label] > div.shrink-0:first-child {',
            '  -webkit-app-region: drag;',
            '}',
            '[class*="@container/titlebar"] button,',
            '[class*="@container/titlebar"] a,',
            '[class*="@container/titlebar"] input,',
            '[class*="@container/titlebar"] select,',
            '[class*="@container/titlebar"] textarea,',
            '[class*="@container/titlebar"] [role="button"],',
            '[class*="@container/titlebar"] [role="tab"],',
            '[data-testid="title-menu-bar"] button,',
            '[data-testid="title-menu-bar"] a,',
            '[data-testid="title-menu-bar"] input,',
            '[data-testid="title-menu-bar"] [role="button"],',
            '[data-testid="title-menu-bar"] [role="menuitem"],',
            '[data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"],',
            '[data-testid="pane-titlebar-toolbar"] > :not([aria-hidden="true"]),',
            '[data-aux-pane-focus-scope="true"] > div[data-active-tab-id] button,',
            '[data-aux-pane-focus-scope="true"] > div[data-active-tab-id] [data-tab-id],',
            'div[role="navigation"][aria-label] > div.shrink-0:first-child button,',
            'div[role="navigation"][aria-label] > div.shrink-0:first-child a,',
            '#ag-context-meter:not([hidden]):not([data-collapsed-hidden="true"]) {',
            '  -webkit-app-region: no-drag;',
            '}'
          ].join('\n') : '',
          // 仅对可见且非隐藏的插件宿主及其内部控件保持可点击，避免隐藏占位吞掉顶栏拖动或边缘缩放
          '#ag-context-meter[hidden], #ag-context-meter[data-collapsed-hidden="true"] { pointer-events: none !important; }',
          '#ag-context-meter:not([hidden]):not([data-collapsed-hidden="true"]), #ag-context-meter:not([hidden]):not([data-collapsed-hidden="true"]) *:not([hidden]) { -webkit-app-region: no-drag !important; pointer-events: auto; }'
        ].join('\n');
        if (styleEl.textContent !== cssText) {
          styleEl.textContent = cssText;
        }
      }
      syncNativeOverlayTheme();
    } catch { }
  }

  let layoutMeasurementDirty = true;
  let cachedMeasuredAvailWidth = null;
  let cachedMeasuredAvailAt = 0;
  let cachedMeasuredWinWidth = 0;

  function isSearchOrFilterTextbox(node) {
    if (!node) return false;
    try {
      const type = String(node.type || node.getAttribute?.('type') || '').toLowerCase();
      if (type === 'search') return true;
      const meta = [
        node.getAttribute?.('placeholder'),
        node.getAttribute?.('aria-label'),
        node.getAttribute?.('name'),
        node.getAttribute?.('data-testid')
      ].filter(Boolean).join(' ').toLowerCase();
      if (/\b(search|filter|find|extension|plugin|marketplace)\b|搜索|过滤|筛选|扩展|插件/.test(meta)) return true;
      if (node.closest?.('[data-testid*="customization"], [data-testid*="marketplace"], [class*="customization"], [class*="marketplace"]')) {
        return true;
      }
    } catch { }
    return false;
  }

  function hasRealChatComposer() {
    try {
      const selectors = '[data-testid="composer"], [data-testid="chat-input"], [data-testid="prompt-input"], textarea, [contenteditable="true"], [role="textbox"]';
      let candidates = [];
      if (typeof document?.querySelectorAll === 'function') {
        candidates = Array.from(document.querySelectorAll(selectors) || []);
      }
      if (!candidates.length && typeof document?.querySelector === 'function') {
        for (const singleSel of selectors.split(',')) {
          const hit = document.querySelector(singleSel.trim());
          if (hit) candidates.push(hit);
        }
      }
      for (const node of candidates) {
        if (!node) continue;
        if (typeof host?.contains === 'function' && host.contains(node)) continue;
        if (node.closest?.('#ag-context-meter')) continue;
        if (isSearchOrFilterTextbox(node)) continue;
        if (typeof node.getBoundingClientRect === 'function') {
          const rect = node.getBoundingClientRect();
          if (rect && Number(rect.width) === 0 && Number(rect.height) === 0) continue;
        }
        return true;
      }
    } catch { }
    return false;
  }

  function isHostNavOrSideUtilityNode(node) {
    if (!node) return false;
    try {
      if (typeof host?.contains === 'function' && host.contains(node)) return true;
      if (node.closest?.('#ag-context-meter')) return true;
      if (node.closest?.('nav, aside, [data-side-panel-open], [data-side-panel-focus-scope]')) return true;
      if (node.tagName === 'A' && node.getAttribute?.('href')) return true;
    } catch { }
    return false;
  }

  function hasActiveConversationContentInDom() {
    try {
      if (typeof document?.querySelector !== 'function') return false;
      return Boolean(
        document.querySelector('[data-testid="conversation-view"], [data-testid="cascade-system-message-toolbar"], .ag-cm-turn-footer')
      );
    } catch { return false; }
  }

  function isNonConversationSubview() {
    return isHostMarketplaceActive();
  }

  function isHostMarketplaceActive() {
    try {
      const locPath = String(typeof location !== 'undefined' ? (location.pathname || '') : '');
      const locHash = String(typeof location !== 'undefined' ? (location.hash || '') : '');
      const locCombined = `${locPath} ${locHash}`.toLowerCase();
      if (/(?:^|\/|#)(?:extensions|marketplace|customizations|installed|plugin|plugins)(?:\/|$|\?|#)/i.test(locCombined)) {
        return true;
      }
      if (typeof document?.querySelector !== 'function') return false;
      const customNav = document.querySelector(
        '[data-testid*="customization"].active, [data-testid*="marketplace"].active, [data-testid*="installed"].active, '
        + '[aria-label*="自定义"].active, [aria-label*="Customization"].active, '
        + 'button[aria-selected="true"][data-testid*="customization"], button[aria-selected="true"][data-testid*="marketplace"], '
        + '[role="tab"][aria-selected="true"][data-testid*="customization"], [role="tab"][aria-selected="true"][data-testid*="marketplace"], '
        + '[aria-current="page"][data-testid*="customization"], [aria-current="page"][data-testid*="marketplace"]'
      );
      if (customNav && !host?.contains?.(customNav) && !customNav.closest?.('#ag-context-meter')) return true;

      // 仅把真正的对话输入框视为聊天视图，自定义扩展/插件市场中的搜索框不得触发误放行
      const hasComposer = hasRealChatComposer();
      if (hasComposer) return false;

      // 排除左侧常驻导航/右侧工具栏；移除单字泛词防止命中无关菜单标签
      const headings = typeof document?.querySelectorAll === 'function'
        ? Array.from(document.querySelectorAll('h1, h2, h3, [role="heading"], [role="tab"][aria-selected="true"], button[aria-selected="true"]'))
        : [];
      const CUSTOMIZATION_TITLES = new Set([
        '自定义扩展', '插件市场', '已安装', '自定义扩展与技能',
        'Marketplace', 'Customizations', 'Customizations & Skills', 'Installed', 'Plugins', 'Extensions',
        'Browse the Marketplace'
      ]);
      const hasHeading = headings.some(node => {
        if (!node || isHostNavOrSideUtilityNode(node)) return false;
        const txt = String(node.textContent || '').trim();
        return CUSTOMIZATION_TITLES.has(txt);
      });
      if (hasHeading) return true;

      // 若页面明确处于带消息记录的会话视图（含无输入框的已归档历史会话 /c/...），不再走宽松的全局 Back 猜测
      if (hasActiveConversationContentInDom()) return false;

      // 兼容插件详情子页：顶部标题切换为具体插件名，出现 Back 返回按钮且存在扩展容器或安装/启用操作
      const backBtn = document.querySelector('button[aria-label*="Back"], button[aria-label*="返回"], [data-testid*="back"]');
      const hasHostBack = Boolean(backBtn && !isHostNavOrSideUtilityNode(backBtn));
      if (hasHostBack) {
        const customContainerNodes = typeof document?.querySelectorAll === 'function'
          ? Array.from(document.querySelectorAll('[data-testid*="customization"], [class*="customization"], [data-testid*="marketplace"], [class*="marketplace"]'))
          : [];
        const hasMainCustomContainer = customContainerNodes.some(node => node && !isHostNavOrSideUtilityNode(node));
        if (hasMainCustomContainer) {
          return true;
        }
        const actionNodes = typeof document?.querySelectorAll === 'function'
          ? Array.from(document.querySelectorAll('button, [role="button"]'))
          : [];
        const hasPluginDetailAction = actionNodes.some(btn => {
          if (!btn || isHostNavOrSideUtilityNode(btn)) return false;
          const label = String(btn.textContent || '').trim();
          return /^(Install|Uninstall|Enable|Disable|Configure|Connect|\+\s*Add|Details|安装|卸载|启用|禁用|移除|配置|详情)$/i.test(label);
        });
        if (hasPluginDetailAction && !document.querySelector('[data-testid="conversation-view"]')) {
          return true;
        }
      }
      return false;
    } catch { return false; }
  }

  function enforceMarketplaceAvoidance(forceActive) {
    const active = typeof forceActive === 'boolean' ? forceActive : isHostMarketplaceActive();
    if (active && host.getAttribute?.('data-marketplace-active') === 'true') return true;
    try {
      if (active) {
        host.setAttribute('data-marketplace-active', 'true');
        if (typeof cancelClosePanelPicker === 'function') cancelClosePanelPicker();
        state.tooltipOpen = false;
        for (const id of ['panel', 'panel-tokens', 'panel-quota', 'overflow-menu']) {
          const node = el(id);
          if (node) {
            node.hidden = true;
            if (node.style && id === 'overflow-menu') {
              node.style.display = 'none';
              node.style.pointerEvents = 'none';
            }
          }
        }
        const tip = el('context-tooltip');
        if (tip) tip.setAttribute('data-visible', 'false');
        const upPop = el('update-popover');
        if (upPop && upPop.style) upPop.style.display = 'none';
        if (typeof hidePopover === 'function') hidePopover();
        for (const bid of ['badge', 'badge-speed', 'badge-tokens', 'badge-quota', 'badge-overflow', 'badge-dock-wake']) {
          const btn = el(bid);
          btn?.setAttribute?.('aria-expanded', 'false');
          btn?.removeAttribute?.('data-picker-open');
        }
        if (typeof syncHostStackingElevation === 'function') syncHostStackingElevation(false);
        if (typeof syncPanelPickerActiveState === 'function') syncPanelPickerActiveState();
      } else {
        const hadAttr = host.getAttribute?.('data-marketplace-active') === 'true';
        if (hadAttr) {
          host.removeAttribute('data-marketplace-active');
          const ovMenu = el('overflow-menu');
          if (ovMenu && ovMenu.style) {
            ovMenu.style.display = '';
            ovMenu.style.pointerEvents = '';
          }
        }
      }
    } catch { }
    return active;
  }

  function syncDockPositionUi() {
    const topbarSeg = el('topbar-mode-segmented');
    if (topbarSeg) {
      for (const btn of Array.from(topbarSeg.children || [])) {
        const mode = btn.getAttribute?.('data-topbar-mode');
        const active = mode === topbarMode;
        btn.classList?.toggle?.('active', active);
        btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
      }
    }
    const topbarDescEl = el('topbar-mode-desc');
    if (topbarDescEl) {
      topbarDescEl.textContent = t(`settings.topbarMode.${topbarMode}Desc`) || '';
    }
    const wakeBtn = el('badge-dock-wake');
    if (wakeBtn) {
      wakeBtn.hidden = !(isTopbarHidden || topbarMode === 'hidden');
    }
  }

  function setTopbarMode(mode, opts = {}) {
    const next = VALID_TOPBAR_MODES.includes(mode) ? mode : 'full';
    topbarMode = next;
    isTopbarHidden = next === 'hidden';
    dockPosition = topbarMode === 'compact' ? 'compact' : 'flow';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ag_topbar_mode', topbarMode);
        localStorage.setItem('ag_hide_topbar', isTopbarHidden ? 'true' : 'false');
        localStorage.setItem('ag_dock_position', dockPosition);
      }
    } catch { }
    host.setAttribute('data-topbar-mode', topbarMode);
    if (isTopbarHidden) host.setAttribute('data-topbar-hidden', 'true');
    else host.removeAttribute('data-topbar-hidden');
    host.setAttribute('data-dock', dockPosition);
    layoutMeasurementDirty = true;
    ensureHostDocked();
    syncDockPositionUi();
    if (opts.persist !== false && (typeof window?.contextMeterAPI?.saveSettings === 'function' || hasLiveHttpBridge())) {
      void saveSettingsPayloadBridge({ topbarMode, hideTopbar: isTopbarHidden, dockPosition });
    }
    return topbarMode;
  }

  function setDockPosition(mode, opts = {}) {
    if (mode === 'hide' || mode === 'hidden') { setTopbarMode('hidden', opts); return 'hidden'; }
    if (mode === 'compact' || mode === 'fixed') { setTopbarMode('compact', opts); return 'compact'; }
    setTopbarMode('full', opts);
    return 'flow';
  }

  function setHideTopbar(hidden, opts = {}) {
    setTopbarMode(hidden ? 'hidden' : 'full', opts);
  }

  function ensureHostDocked() {
    if (state.disposed) return;
    if (globalThis.__AGContextMeterActiveHost && globalThis.__AGContextMeterActiveHost !== host) {
      earlyForceDispose();
      return;
    }
    dockFallbackReason = '';

    if (enforceMarketplaceAvoidance()) {
      if (isAnyPanelOpen()) showPanel('none');
    }

    try {
      host.style.removeProperty?.('z-index');
      host.style.removeProperty?.('pointer-events');
      host.style.removeProperty?.('left');
    } catch { }
    host.style.zIndex = '';
    host.style.pointerEvents = '';
    host.style.left = '';

    if (isTopbarHidden) {
      host.setAttribute('data-topbar-hidden', 'true');
    } else {
      host.removeAttribute('data-topbar-hidden');
    }

    // 常态 (flow) 与 缩略态 (compact)：
    // 始终内联锚定在会话标题栏右侧工具组内，宿主原生 ⋮ 的紧左侧！从左往右：插件 -> 宿主 ⋮ -> 打开 IDE
    syncWindowControlsOverlay();
    const effectiveDock = dockPosition === 'compact' ? 'compact' : 'flow';
    const titlebar = findHostTitlebar();
    if (titlebar) {
      try {
        const convPane = titlebar.closest?.('div.flex[style*="min-width"]');
        if (convPane?.style && (!convPane.style.flexGrow || convPane.style.flexGrow === '0')) {
          convPane.style.flexGrow = '1';
        }
      } catch { }

      let targetContainer = titlebar;
      try {
        const rightGroup = titlebar.querySelector(':scope > div.shrink-0') || titlebar.lastElementChild;
        if (rightGroup && rightGroup !== titlebar.firstElementChild) {
          targetContainer = rightGroup;
        }
      } catch { }

      // 在 targetContainer 内部寻找原生 ⋮ 和 打开 IDE 按钮
      let anchorBtn = null;
      try {
        const btns = Array.from(targetContainer.querySelectorAll('button, a, [role="button"]'));
        const openIdeBtn = btns.find(b => {
          const text = (b.textContent || '').trim();
          return text === 'Open IDE' || text === '打开 IDE' || text.includes('Open IDE') || text.includes('打开 IDE');
        });
        if (openIdeBtn) {
          const prevBtn = openIdeBtn.previousElementSibling;
          if (prevBtn && prevBtn !== host && prevBtn.tagName === 'BUTTON') {
            anchorBtn = prevBtn; // 锚定在原生 ⋮ 的紧左侧
          } else {
            anchorBtn = openIdeBtn; // 紧贴在打开 IDE 前面
          }
        }
      } catch { }

      // 确定实际要挂入的容器 actualParent 和参考子节点 actualRef
      let actualParent = targetContainer;
      let actualRef = anchorBtn;

      if (anchorBtn) {
        if (anchorBtn.parentElement && anchorBtn.parentElement !== targetContainer) {
          actualParent = anchorBtn.parentElement;
        }
        actualRef = anchorBtn;
      } else {
        // 无原生按钮锚点时挂到队首：跳过 host 自身，防止 actualRef === host 时重复触发 insertBefore(host, host)
        // 导致 Chromium 重新连接 Shadow DOM 并清空所有打开面板的 scrollTop。
        let firstNonHost = targetContainer.firstElementChild || targetContainer.firstChild || null;
        while (firstNonHost && firstNonHost === host) {
          firstNonHost = firstNonHost.nextElementSibling || firstNonHost.nextSibling || null;
        }
        actualRef = firstNonHost;
      }

      const isDirectChild = (p, c) => {
        if (!p || !c) return false;
        if (c.parentElement === p || c.parentNode === p) return true;
        if (Array.isArray(p.children) && p.children.includes(c)) return true;
        return false;
      };

      const alreadyInPosition = host.parentElement === actualParent && (
        actualRef
          ? (host.nextElementSibling === actualRef || host.nextSibling === actualRef)
          : !host.nextElementSibling
      );

      if (!alreadyInPosition && actualRef !== host) {
        const savedPanelScrolls = [];
        for (const sId of ['panel', 'panel-tokens', 'panel-quota', 'view-quota', 'ctx-model-list', 'files']) {
          const n = el(sId);
          if (n && typeof n.scrollTop === 'number' && n.scrollTop > 0) {
            savedPanelScrolls.push([n, n.scrollTop]);
          }
        }
        try {
          if (actualRef && isDirectChild(actualParent, actualRef)) {
            actualParent.insertBefore(host, actualRef);
          } else {
            actualParent.appendChild(host);
          }
        } catch {
          try { actualParent.appendChild(host); } catch { }
        }
        if (savedPanelScrolls.length > 0) {
          for (const [n, topVal] of savedPanelScrolls) {
            try { n.scrollTop = topVal; } catch { }
          }
        }
      }
      host.setAttribute('data-dock', effectiveDock);
      try {
        host.style.removeProperty?.('right');
        host.style.removeProperty?.('top');
        host.style.removeProperty?.('bottom');
        host.style.removeProperty?.('position');
      } catch { }
      host.style.right = '';
      host.style.top = '';
      host.style.bottom = '';
      host.style.position = '';

      if (observedTitlebar !== titlebar) {
        observedTitlebar = titlebar;
        try {
          if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver.observe(titlebar);
            if (document.body) resizeObserver.observe(document.body);
          }
        } catch { }
      }
    } else {
      const nativeAnchor = findNativeTopRightAnchor();
      if (nativeAnchor && nativeAnchor !== document.body && nativeAnchor !== document.documentElement) {
        if (host.parentElement !== nativeAnchor) {
          if (nativeAnchor.firstChild) nativeAnchor.insertBefore(host, nativeAnchor.firstChild);
          else nativeAnchor.appendChild(host);
        }
        host.setAttribute('data-dock', effectiveDock);
        host.style.right = '';
        host.style.top = '';
        host.style.bottom = '';
        host.style.position = '';
      } else {
        const fallbackParent = document.body || document.documentElement;
        if (fallbackParent && host.parentElement !== fallbackParent) {
          fallbackParent.appendChild(host);
        }
        host.setAttribute('data-dock', effectiveDock);
        host.style.position = 'relative';
        host.style.top = '';
        host.style.right = '';
        host.style.bottom = '';
      }
    }
    syncDockPositionUi();
    updateResponsiveLayout(layoutMeasurementDirty);
  }

  function findNativeTopRightAnchor() {
    try {
      if (typeof document.querySelector !== 'function') return null;
      const buttons = Array.from(document.querySelectorAll('button, a, [role="button"]'));
      const openIdeBtn = buttons.find(b => {
        const text = (b.textContent || '').trim();
        return (text === 'Open IDE' || text === '打开 IDE' || text.includes('Open IDE') || text.includes('打开 IDE')) && b.getBoundingClientRect?.().top < 50;
      });
      if (openIdeBtn) {
        const parentGroup = openIdeBtn.closest('div.flex.items-center, div.absolute.right-0') || openIdeBtn;
        return parentGroup;
      }
      const auxToggle = document.querySelector('[data-testid="toggle-aux-sidebar"]');
      if (auxToggle?.closest) {
        return auxToggle.closest('div.absolute.right-0.top-0') || auxToggle;
      }
      return document.querySelector('div.absolute.right-0.top-0');
    } catch {
      return null;
    }
  }

  function updateFixedFallbackPosition() {
    // 彻底废除 fixed 模式，宿主始终内联锚定，严禁设置 top: 6px 飞至最上方标题栏
    try {
      host.style.removeProperty?.('right');
      host.style.removeProperty?.('top');
    } catch { }
    host.style.right = '';
    host.style.top = '';
  }

  // 带迟滞区间（Hysteresis）的四阶段渐进收缩计算，防止临界宽度抖动
  function computeNextLayoutMode(availWidth, currentMode) {
    // 阈值设计：
    // wide <-> compact: 收缩 < 195px, 恢复 >= 210px
    // compact <-> minimal: 收缩 < 135px, 恢复 >= 150px
    // minimal <-> ring-only: 收缩 < 68px, 恢复 >= 82px
    if (availWidth == null || Number.isNaN(availWidth)) return 'wide';
    if (currentMode === 'wide') {
      if (availWidth < 68) return 'ring-only';
      if (availWidth < 135) return 'minimal';
      if (availWidth < 195) return 'compact';
      return 'wide';
    }
    if (currentMode === 'compact') {
      if (availWidth >= 210) return 'wide';
      if (availWidth < 68) return 'ring-only';
      if (availWidth < 135) return 'minimal';
      return 'compact';
    }
    if (currentMode === 'minimal') {
      if (availWidth >= 210) return 'wide';
      if (availWidth >= 150) return 'compact';
      if (availWidth < 68) return 'ring-only';
      return 'minimal';
    }
    // currentMode === 'ring-only'
    if (availWidth >= 210) return 'wide';
    if (availWidth >= 150) return 'compact';
    if (availWidth >= 82) return 'minimal';
    return 'ring-only';
  }

  function measureAvailableWidth(force = false) {
    try {
      const now = Date.now();
      const curWinW = typeof window !== 'undefined' ? (window.innerWidth || 0) : 0;
      if (
        !force
        && !layoutMeasurementDirty
        && cachedMeasuredAvailWidth !== null
        && curWinW === cachedMeasuredWinWidth
        && now - cachedMeasuredAvailAt < 300
      ) {
        return cachedMeasuredAvailWidth;
      }
      const titlebar = findHostTitlebar();
      if (titlebar?.getBoundingClientRect) {
        const tbRect = titlebar.getBoundingClientRect();
        if (tbRect.width > 0) {
          const inSubview = isNonConversationSubview();
          const titleEl = titlebar.firstElementChild;
          const titleInner = titleEl?.firstElementChild;
          const contentStart = titleInner?.getBoundingClientRect
            ? Math.max(inSubview ? 48 : 8, titleInner.getBoundingClientRect().left - tbRect.left)
            : (inSubview ? 56 : (tbRect.left < 168 ? (168 - tbRect.left) : 12));
          const titleRealW = titleEl?.scrollWidth ? Math.min(320, titleEl.scrollWidth) : 160;
          const minTitleWidth = inSubview
            ? Math.max(160, titleRealW)
            : (tbRect.width < 760 ? Math.max(96, Math.min(180, titleRealW)) : Math.max(150, titleRealW));
          let nativeButtonsWidth = inSubview ? 120 : 64;
          let rightPad = inSubview ? 16 : 8;
          let titlebarOwnPadRight = 0;
          if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
            titlebarOwnPadRight = parseFloat(window.getComputedStyle(titlebar).paddingRight) || 0;
          }
          const rightGroup = host.parentElement;
          if (rightGroup && rightGroup !== titlebar) {
            const auxOpen = typeof document.querySelector === 'function'
              && !!document.querySelector('[data-testid="aux-pane-sash"]');
            const root = typeof document.querySelector === 'function'
              ? document.querySelector('div.h-screen.w-screen')
              : null;
            const rightClusterVar = root?.style?.getPropertyValue?.('--right-cluster-width')?.trim() || '';
            if (auxOpen) {
              rightPad = inSubview ? 16 : 8;
            } else if (rightClusterVar) {
              rightPad = Math.max(inSubview ? 16 : 8, (parseFloat(rightClusterVar) || 44) - 4);
            } else if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
              rightPad = parseFloat(window.getComputedStyle(rightGroup).paddingRight) || 0;
            }
            if (rightGroup.children) {
              let sum = 0;
              for (const child of rightGroup.children) {
                if (child !== host && child.getBoundingClientRect) {
                  sum += child.getBoundingClientRect().width;
                }
              }
              if (sum > 0) nativeButtonsWidth = sum + (inSubview ? 14 : 6);
            }
          }
          const effectiveRightReserve = Math.max(rightPad, titlebarOwnPadRight);
          const avail = tbRect.width - contentStart - minTitleWidth - effectiveRightReserve - nativeButtonsWidth;
          cachedMeasuredAvailWidth = avail;
          cachedMeasuredAvailAt = now;
          cachedMeasuredWinWidth = curWinW;
          layoutMeasurementDirty = false;
          return avail;
        }
      }
      if (typeof window !== 'undefined' && window.innerWidth) {
        const avail = window.innerWidth - 360;
        cachedMeasuredAvailWidth = avail;
        cachedMeasuredAvailAt = now;
        cachedMeasuredWinWidth = curWinW;
        layoutMeasurementDirty = false;
        return avail;
      }
    } catch { }
    return 400;
  }

  function isRendererFailedCall(c) {
    if (!c || typeof c !== 'object') return false;
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    if (core && typeof core.isFailedOrCanceledCall === 'function') return core.isFailedOrCanceledCall(c);
    if (typeof c.error === 'string' && c.error.trim().length > 0) return true;
    if (c.error && typeof c.error === 'object') return true;
    const out = String(c.outcomeStatus || '').trim().toLowerCase();
    return Boolean(out && out !== 'success' && out !== 'final' && out !== 'streaming');
  }

  function summarizeCallsCostDetail(calls = []) {
    const emptyRes = {
      billedUSD: 0,
      inputUSD: 0,
      cacheWriteUSD: 0,
      cacheReadUSD: 0,
      outputUSD: 0,
      failedUSD: 0,
      failedCount: 0,
      unpricedCount: 0,
      effectiveCount: 0,
      totalInputTokens: 0,
      totalUncachedTokens: 0,
      totalCacheWriteTokens: 0,
      totalCacheReadTokens: 0,
      totalOutputTokens: 0,
      totalThinkingTokens: 0,
      coldMissLossUSD: 0,
      coldMissCount: 0,
      byModel: new Map()
    };
    if (!Array.isArray(calls) || calls.length === 0) return emptyRes;
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    const todayYmd = getTodayLocalYmd();
    const seenSessions = new Set();

    for (const c of calls) {
      if (!c || typeof c !== 'object') continue;
      const isFailed = isRendererFailedCall(c);
      const inp = Math.max(0, Number(c.inputTokens || 0));
      const cw = Math.max(0, Number(c.cacheWriteTokens ?? c.cacheCreationInputTokens ?? 0));
      const cw1h = Math.max(0, Number(c.cacheWrite1hTokens ?? c.cacheCreation1hInputTokens ?? 0));
      const cr = Math.max(0, Number(c.cacheReadTokens ?? c.cacheTokens ?? 0));
      const out = Math.max(0, Number(c.outputTokens || 0));
      const think = Math.min(out, Math.max(0, Number(c.thinkingTokens || 0)));
      const tot = inp + cw + cr + out;

      let dStr = todayYmd;
      if (c.date && /^\d{4}-\d{2}-\d{2}/.test(String(c.date))) {
        dStr = String(c.date).slice(0, 10);
      } else if (c.timestamp) {
        const dt = new Date(c.timestamp);
        if (!Number.isNaN(dt.getTime())) {
          dStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        }
      }

      let calc = null;
      if (core && typeof core.calculateRequestApiCost === 'function') {
        const reqCalc = core.calculateRequestApiCost({
          ...c,
          inputTokens: inp,
          cacheWriteTokens: cw,
          ...(cw1h > 0 ? { cacheWrite1hTokens: cw1h } : {}),
          cacheReadTokens: cr,
          cacheTokens: cr,
          outputTokens: out,
          thinkingTokens: think,
          date: dStr
        });
        if (reqCalc && reqCalc.isPriced) calc = reqCalc;
      }
      const rawCallUsd = calc ? Number(calc.costUSD || 0) : (c.isPriced && Number.isFinite(Number(c.costUSD)) ? Number(c.costUSD) : 0);
      if (isFailed) {
        emptyRes.failedCount += 1;
        emptyRes.failedUSD += Math.max(0, Number(c.failedCostUSD || rawCallUsd || 0));
        continue;
      }
      if (tot <= 0 && rawCallUsd <= 0) continue;

      if (!calc && !(c.isPriced && Number.isFinite(c.costUSD))) emptyRes.unpricedCount++;
      emptyRes.effectiveCount += 1;
      emptyRes.billedUSD += rawCallUsd;
      emptyRes.inputUSD += Number(calc?.inputCostUSD || 0);
      emptyRes.cacheWriteUSD += Number(calc?.cacheWriteCostUSD || 0);
      emptyRes.cacheReadUSD += Number(calc?.cacheReadCostUSD || 0);
      emptyRes.outputUSD += Number(calc?.outputCostUSD || 0);
      emptyRes.totalUncachedTokens += inp + cw;
      emptyRes.totalCacheWriteTokens += cw;
      emptyRes.totalCacheReadTokens += cr;
      emptyRes.totalInputTokens += inp + cw + cr;
      emptyRes.totalOutputTokens += out;
      emptyRes.totalThinkingTokens += think;

      const modelLabel = String(c.attributedModelLabel || c.modelLabel || c.model || calc?.modelKey || '未知模型').trim();
      const prevM = emptyRes.byModel.get(modelLabel) || { label: modelLabel, calls: 0, usd: 0, tokens: 0, totalIn: 0, cacheRead: 0 };
      prevM.calls += 1;
      prevM.usd += rawCallUsd;
      prevM.tokens += tot;
      prevM.totalIn += inp + cw + cr;
      prevM.cacheRead += cr;
      emptyRes.byModel.set(modelLabel, prevM);

      const sessionKey = String(c.cascadeId || c.agentRole || 'main').toLowerCase();
      const isFirstStep = !seenSessions.has(sessionKey);
      seenSessions.add(sessionKey);
      const callTotIn = inp + cw + cr;
      const callHit = callTotIn > 0 ? cr / callTotIn : 1;
      if (!isFirstStep && callTotIn >= 20000 && callHit < 0.80 && calc?.matchedTier) {
        const rateDelta = Math.max(0, Number(calc.matchedTier.inputPerMillion || 0) - Number(calc.matchedTier.cacheReadPerMillion || 0));
        const extraCold = Math.max(0, (inp + cw) - callTotIn * 0.05);
        const loss = (extraCold * rateDelta) / 1e6;
        if (loss > 0) {
          emptyRes.coldMissLossUSD += loss;
          emptyRes.coldMissCount += 1;
        }
      }
    }
    return emptyRes;
  }

  function summarizeCallsRealModelCostUsd(calls = []) {
    return summarizeCallsCostDetail(calls).billedUSD;
  }

  function belongsToChild(c) {
    return c?.agentRole === 'subagent' && !sameRouteId(c.cascadeId, state.route);
  }

  // Use one set of canonical child records for both the footer and the session card.
  // Only the collector can project a descendant step onto the root conversation.
  function attachSubagentsToTurns(turns = []) {
    const remaining = new Set(collectDeduplicatedSessionSubagentCalls(turns.flatMap(t => t.calls || [])));
    for (const turn of turns) {
      turn.subagentCalls = (turn.verifiedSubagentCalls || []).filter(c =>
        c.turnAttribution !== 'ambiguous' && remaining.delete(c));
    }
    return turns;
  }

  function collectDeduplicatedSessionSubagentCalls(mainCalls = []) {
    const tl = state.sessionTimeline;
    if (!tl || (state.route && tl.cascadeId && !sameRouteId(tl.cascadeId, state.route))) return [];
    const ids = new Set();
    const extraSubs = [];
    function remember(c) {
      if (!c) return false;
      const cid = String(c.cascadeId || '').toLowerCase();
      const id = c.callId && c.callId !== 'unknown' ? String(c.callId).replace(/@1$/, '') : '';
      const key = id && cid + '|' + id;
      if (key && ids.has(key)) return false;
      if (key) ids.add(key);
      // The timeline already reconciled fallback aliases and numbered retries.
      return true;
    }
    for (const c of mainCalls) remember(c);
    for (const turn of tl.turns || []) {
      for (const c of turn?.calls || []) if (belongsToChild(c) && remember(c)) extraSubs.push(c);
    }
    for (const c of tl.unlinkedSubagentCalls || []) {
      if (c && !sameRouteId(c.cascadeId, state.route) && remember(c)) extraSubs.push(c);
    }
    return extraSubs;
  }

  function renderSessionCost() {
    const roundCostText = el('round-cost-text');
    const sessionCostText = el('session-cost-text');
    if (!roundCostText || !sessionCostText) return;
    const mainView = buildAuthoritativeMainTurns();
    const authTurns = attachSubagentsToTurns(mainView.turns);
    const en = currentPanelLanguage === 'en';
    const tw = currentPanelLanguage === 'zh-TW';
    const syncNote = mainView.source === 'pending' || state.timelineError
      ? (en ? ' · pending sync' : (tw ? ' · 待同步' : ' · 待同步')) : '';
    const activeCalls = authTurns.flatMap(t => t.calls);
    const latestCall = activeCalls[activeCalls.length - 1];
    const subagentCalls = collectDeduplicatedSessionSubagentCalls(activeCalls);
    const assigned = new Set(authTurns.flatMap(t => t.subagentCalls));
    const pending = subagentCalls.filter(c => !assigned.has(c) && !isRendererFailedCall(c));
    const mainDet = summarizeCallsCostDetail(activeCalls);
    const subDet = summarizeCallsCostDetail(subagentCalls);
    const mainTotal = mainDet.billedUSD;
    const subTotal = subDet.billedUSD;
    const sessTotal = mainTotal + subTotal;
    if (state.sessionTimeline && sameRouteId(state.sessionTimeline.cascadeId, state.route)) state.sessionCostTotal = sessTotal;
    const sessFailedDet = {
      failedCount: mainDet.failedCount + subDet.failedCount,
      failedUSD: mainDet.failedUSD + subDet.failedUSD
    };
    const unpriced = mainDet.unpricedCount + subDet.unpricedCount;
    const pendingUSD = summarizeCallsRealModelCostUsd(pending);
    const pendingNote = !pending.length ? '' : en
      ? ` · pending assignment ${pending.length} · $${pendingUSD.toFixed(4)}`
      : (tw
        ? ` · 其中待分輪 ${pending.length} 次 $${pendingUSD.toFixed(4)}`
        : ` · 其中待分轮 ${pending.length} 次 ${formatCnyFromUsd(pendingUSD)}`);
    const sessionNote = syncNote + pendingNote + (!unpriced ? '' : en ? ` · unpriced ${unpriced}` : (tw ? ` · 未計價 ${unpriced} 次` : ` · 未计价 ${unpriced} 次`));

    // 「本轮」与页脚使用同一组已归属调用。
    const latestTurn = authTurns.length > 0 ? authTurns[authTurns.length - 1] : null;
    const latestTurnMainDet = latestTurn ? summarizeCallsCostDetail(latestTurn.calls || []) : (latestCall ? summarizeCallsCostDetail([latestCall]) : { billedUSD: 0, failedCount: 0, failedUSD: 0 });
    const latestTurnSubDet = latestTurn && Array.isArray(latestTurn.subagentCalls) && latestTurn.subagentCalls.length > 0
      ? summarizeCallsCostDetail(latestTurn.subagentCalls)
      : { billedUSD: 0, failedCount: 0, failedUSD: 0 };
    const latestTurnMainUsd = latestTurnMainDet.billedUSD;
    const latestTurnSubUsd = latestTurnSubDet.billedUSD;
    const roundTotalUsd = latestTurnMainUsd + latestTurnSubUsd;
    const roundFailedCnt = latestTurnMainDet.failedCount + latestTurnSubDet.failedCount;
    const roundFailedUsd = latestTurnMainDet.failedUSD + latestTurnSubDet.failedUSD;

    if (roundTotalUsd > 0) {
      const roundCostStr = roundTotalUsd < 0.01 ? '<$0.01' : `≈$${roundTotalUsd.toFixed(4)}`;
      const roundUnknown = (latestTurnMainDet.unpricedCount || 0) + (latestTurnSubDet.unpricedCount || 0);
      const estLabel = latestCall?.status === 'streaming' ? t('cost.streamingEst') : t('cost.returnedEst');
      roundCostText.textContent = t('cost.latestTurn', { val: roundCostStr, label: estLabel });
      if (currentPanelLanguage === 'zh-CN') {
        const subPart = latestTurnSubUsd > 0 ? `（含子代理 ${formatCnyFromUsd(latestTurnSubUsd, { prefix: '' })}）` : '';
        roundCostText.setAttribute('data-cny-display', `本轮：${formatCnyFromUsd(roundTotalUsd)}${subPart}${roundUnknown ? ` · 未计价 ${roundUnknown} 次` : ''}`);
      } else {
        roundCostText.removeAttribute('data-cny-display');
      }
      const turnCallCnt = latestTurnMainDet.effectiveCount || 0;
      const turnSubCnt = latestTurnSubDet.effectiveCount || 0;
      const failNote = roundFailedCnt > 0
        ? (tw
          ? ` · 已剔除 ${roundFailedCnt} 次失敗/逾時 ($${roundFailedUsd.toFixed(4)})`
          : ` · 已剔除 ${roundFailedCnt} 次失败/超时 (${formatCnyFromUsd(roundFailedUsd)})`)
        : '';
      roundCostText.title = en
        ? `Main ${turnCallCnt} · subagent ${turnSubCnt} · $${roundTotalUsd.toFixed(4)} · excluded ${roundFailedCnt}${roundUnknown ? ` · unpriced ${roundUnknown}` : ''}`
        : tw
        ? (turnSubCnt > 0
          ? `本輪主對話 ${turnCallCnt} 次 ($${latestTurnMainUsd.toFixed(4)}) + 子代理 ${turnSubCnt} 次 ($${latestTurnSubUsd.toFixed(4)}，1:1 同口徑計費)${failNote}`
          : `本輪共 ${turnCallCnt} 次呼叫 · 合計 $${roundTotalUsd.toFixed(4)}${failNote}`)
        : turnSubCnt > 0
        ? `本轮主对话 ${turnCallCnt} 次 (${formatCnyFromUsd(latestTurnMainUsd)}) + 子代理 ${turnSubCnt} 次 (${formatCnyFromUsd(latestTurnSubUsd)}，1:1 同口径计费)${failNote}`
        : `本轮共 ${turnCallCnt} 次调用 · 合计 ${formatCnyFromUsd(roundTotalUsd)}${failNote}`;
    } else if (roundFailedCnt && !latestTurnMainDet.effectiveCount && !latestTurnSubDet.effectiveCount) {
      roundCostText.textContent = t('cost.latestDash');
      roundCostText.removeAttribute('data-cny-display');
      roundCostText.title = en
        ? `Failed or canceled requests excluded · ${roundFailedCnt}`
        : (tw ? `已剔除 ${roundFailedCnt} 次失敗、逾時或取消請求` : `已剔除 ${roundFailedCnt} 次失败、超时或取消请求`);
    } else if (latestCall || latestTurn) {
      roundCostText.textContent = t('cost.unpriced');
      roundCostText.removeAttribute('data-cny-display');
      roundCostText.title = latestCall?.model ? t('cost.unpricedTip', { model: latestCall.model }) : t('cost.missingModel');
    } else {
      roundCostText.textContent = t('cost.latestDash');
      roundCostText.removeAttribute('data-cny-display');
      roundCostText.title = '';
    }
    sessionCostText.textContent = sessTotal > 0 ? t('cost.sessionTotal', { val: sessTotal.toFixed(4) }) : t('session.sessionCost.dash');
    if (!sessTotal && unpriced) sessionCostText.textContent = t('cost.unpriced');
    if (sessTotal > 0 && currentPanelLanguage === 'zh-CN') {
      const subSuffix = subTotal > 0 ? `（含子代理 ${formatCnyFromUsd(subTotal, { prefix: '' })}）` : '';
      sessionCostText.setAttribute('data-cny-display', `当前会话合计：${formatCnyFromUsd(sessTotal)}${subSuffix}${sessionNote}`);
    } else {
      sessionCostText.removeAttribute('data-cny-display');
    }
    const sessFailTip = sessFailedDet.failedCount > 0
      ? (tw
        ? ` · 另剔除 ${sessFailedDet.failedCount} 次失敗/逾時 ($${sessFailedDet.failedUSD.toFixed(4)})`
        : ` · 另剔除 ${sessFailedDet.failedCount} 次失败/超时 (${formatCnyFromUsd(sessFailedDet.failedUSD)})`)
      : '';
    sessionCostText.title = en
      ? `Main $${mainTotal.toFixed(4)} · subagents ${subDet.effectiveCount} · $${subTotal.toFixed(4)} · excluded ${sessFailedDet.failedCount}`
      : tw
      ? (subTotal > 0
        ? `主對話 $${mainTotal.toFixed(4)} + 子代理 $${subTotal.toFixed(4)}（${subDet.effectiveCount} 次呼叫，與主對話 1:1 同口徑計費）${sessFailTip}`
        : (sessFailTip ? `主對話 $${mainTotal.toFixed(4)}${sessFailTip}` : ''))
      : subTotal > 0
      ? `主对话 ${formatCnyFromUsd(mainTotal)} + 子代理 ${formatCnyFromUsd(subTotal)}（${subDet.effectiveCount} 次调用，与主对话 1:1 同口径计费）${sessFailTip}`
      : (sessFailTip ? `主对话 ${formatCnyFromUsd(mainTotal)}${sessFailTip}` : '');
    if (sessionNote) sessionCostText.title += sessionNote;
    if (syncNote) {
      for (const node of [roundCostText, sessionCostText]) {
        const shown = node.getAttribute('data-cny-display');
        if (shown && !shown.includes(syncNote)) node.setAttribute('data-cny-display', shown + syncNote);
        if (!shown && !node.textContent.includes(syncNote)) node.textContent += syncNote;
      }
    }
    if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard();
  }

  function getTodayLocalYmd() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function resolveLiveModelRates(modelKey, todayYmd, promptTokens = 0) {
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    if (core && typeof core.calculateReferenceModelCost === 'function') {
      const pTok = Math.max(1000, Number(promptTokens) || 1000);
      const res = core.calculateReferenceModelCost({
        inputTokens: pTok,
        outputTokens: 1000,
        cacheTokens: 0,
        totalTokens: pTok + 1000
      }, modelKey, { pricingDate: todayYmd, mode: 'all', promptTokens: pTok, singleRequest: true });
      const tTier = res?.matchedTier;
      if (tTier && Number.isFinite(Number(tTier.inputPerMillion)) && Number.isFinite(Number(tTier.outputPerMillion))) {
        return {
          modelKey: res.modelKey || modelKey,
          displayName: res.modelDisplayName || modelKey,
          inputPerMillion: Number(tTier.inputPerMillion),
          cacheReadPerMillion: Number(tTier.cacheReadPerMillion ?? 0),
          outputPerMillion: Number(tTier.outputPerMillion),
          isPromo: Boolean(tTier.effectiveTo && todayYmd <= tTier.effectiveTo),
          effectiveTo: tTier.effectiveTo || null,
          isPeerFallback: Boolean(res.isPeerFallback),
          peerFallbackKey: res.peerFallbackKey || null
        };
      }
    }
    return null;
  }

  function renderRouteAdvisorCard() {
    const badgeEl = el('ctx-ra-badge');
    const reasonEl = el('ctx-ra-reason');
    const gridEl = el('ctx-ra-grid');
    const ruleEl = el('ctx-ra-rule');
    if (!badgeEl || !gridEl) return;

    const todayYmd = getTodayLocalYmd();
    const isEn = currentPanelLanguage === 'en';
    const isTw = currentPanelLanguage === 'zh-TW';
    const useUsd = isEn || isTw;
    const fx = getEffectiveUsdToCnyRate();
    const fmtMoney = (usd) => {
      if (useUsd) {
        const u = Number(usd || 0);
        if (u <= 0) return '$0.00';
        return u < 0.01 ? '<$0.01' : `$${u.toFixed(2)}`;
      }
      const cny = Number(usd || 0) * fx;
      if (cny <= 0) return '¥0.00';
      return cny < 0.01 ? '<¥0.01' : `¥${cny.toFixed(2)}`;
    };

    const mainCalls = buildAuthoritativeMainTurns().turns.flatMap(t => t.calls);
    const subCalls = collectDeduplicatedSessionSubagentCalls(mainCalls);
    const allCalls = [...mainCalls, ...subCalls];
    const det = summarizeCallsCostDetail(allCalls);
    const hitPct = det.totalInputTokens > 0
      ? Number(((det.totalCacheReadTokens / det.totalInputTokens) * 100).toFixed(1))
      : null;

    if (det.effectiveCount === 0 && det.failedCount === 0) {
      badgeEl.setAttribute('data-winner', 'neon');
      badgeEl.textContent = isEn ? 'Awaiting first call' : (isTw ? '等待首次呼叫實測' : '等待首次调用实测');
      if (reasonEl) {
        reasonEl.textContent = isEn
          ? 'Once a conversation starts, this card displays measured cost breakdown, top models, non-first-step cache misses, and excluded failed/timed-out calls.'
          : (isTw
            ? '開始對話後將 100% 依本工作階段真實請求顯示費用構成、高耗模型分布、非首步斷快取冷讀損耗及逾時失敗剔除統計。'
            : '开始对话后将 100% 按本会话真实请求展示费用构成、高耗模型分布、非首步断缓存冷读损耗及超时失败剔除统计。');
      }
      if (typeof gridEl.replaceChildren === 'function') gridEl.replaceChildren();
      if (ruleEl) {
        ruleEl.textContent = isEn
          ? `Measured usage only · calculated with official ${todayYmd} USD rates`
          : (isTw
            ? `純實測口徑 · 依今日 ${todayYmd} 官方美元費率計算`
            : `纯实测口径 · 按今日 ${todayYmd} 官方费率与汇率 ${fx.toFixed(2)} 计算（零经验倍率假设）`);
      }
      return;
    }

    const sortedModels = Array.from(det.byModel.values()).sort((a, b) => b.usd - a.usd);
    const topModel = sortedModels[0] || null;
    const topModelsText = sortedModels.slice(0, 3).map(m => {
      const share = det.billedUSD > 0 ? Math.round((m.usd / det.billedUSD) * 100) : 0;
      return `${m.label} ${share}%`;
    }).join(' · ');

    const outSharePct = det.billedUSD > 0 ? Math.round((det.outputUSD / det.billedUSD) * 100) : 0;
    const thinkSharePct = det.totalOutputTokens > 0 && det.totalThinkingTokens > 0
      ? Math.round((det.totalThinkingTokens / det.totalOutputTokens) * 100)
      : 0;
    const coldLossThreshold = useUsd ? (0.5 / fx) : 0.5;
    const coldLossMetric = useUsd ? det.coldMissLossUSD : (det.coldMissLossUSD * fx);

    const costBreakdownMeta = isEn ? [
      `Cold in ${fmtMoney(det.inputUSD)}`,
      ...(det.cacheWriteUSD > 0 ? [`Cache write ${fmtMoney(det.cacheWriteUSD)}`] : []),
      `Cache read ${fmtMoney(det.cacheReadUSD)}`,
      `Output ${fmtMoney(det.outputUSD)}`
    ].join(' · ') : isTw ? [
      `冷輸入 ${fmtMoney(det.inputUSD)}`,
      ...(det.cacheWriteUSD > 0 ? [`快取寫 ${fmtMoney(det.cacheWriteUSD)}`] : []),
      `快取讀 ${fmtMoney(det.cacheReadUSD)}`,
      `輸出 ${fmtMoney(det.outputUSD)}`
    ].join(' · ') : [
      `冷输入 ${fmtMoney(det.inputUSD)}`,
      ...(det.cacheWriteUSD > 0 ? [`缓存写 ${fmtMoney(det.cacheWriteUSD)}`] : []),
      `缓存读 ${fmtMoney(det.cacheReadUSD)}`,
      `输出 ${fmtMoney(det.outputUSD)}`
    ].join(' · ');

    const cards = isEn ? [
      {
        label: 'Cost Breakdown',
        val: fmtMoney(det.billedUSD),
        meta: costBreakdownMeta,
        highlight: coldLossMetric < coldLossThreshold && det.failedCount === 0
      },
      {
        label: 'Top Spend Model',
        val: topModel ? `${topModel.label}` : '—',
        meta: topModel
          ? `${fmtMoney(topModel.usd)} (${topModel.calls} calls) · ${topModelsText}`
          : 'No priced model calls yet',
        highlight: false
      },
      {
        label: 'Cache-Miss Cold Input Loss',
        val: fmtMoney(det.coldMissLossUSD),
        meta: det.coldMissCount > 0
          ? `${det.coldMissCount} non-first-step calls ≥20K with <80% hit rate`
          : `Hit ${hitPct != null ? `${hitPct}%` : '—'} · no large-context miss`,
        highlight: false
      },
      {
        label: det.failedCount > 0 ? 'Output Share · Excluded' : 'Output & Thinking Share',
        val: `${fmtMoney(det.outputUSD)} (${outSharePct}%)`,
        meta: det.failedCount > 0
          ? `Excluded ${det.failedCount} failed/timed-out (${fmtMoney(det.failedUSD)} unbilled)`
          : (thinkSharePct > 0
            ? `Thinking ${thinkSharePct}% of output · 0 failed`
            : `${det.effectiveCount} valid calls · 0 failed`),
        highlight: false
      }
    ] : isTw ? [
      {
        label: '費用構成拆解',
        val: fmtMoney(det.billedUSD),
        meta: costBreakdownMeta,
        highlight: coldLossMetric < coldLossThreshold && det.failedCount === 0
      },
      {
        label: '實測主要開銷模型',
        val: topModel ? `${topModel.label}` : '—',
        meta: topModel
          ? `${fmtMoney(topModel.usd)} (${topModel.calls}次) · ${topModelsText}`
          : '暫無已計價模型記錄',
        highlight: false
      },
      {
        label: '斷快取冷輸入實測損耗',
        val: fmtMoney(det.coldMissLossUSD),
        meta: det.coldMissCount > 0
          ? `${det.coldMissCount} 次非首步 ≥20K 且命中 <80% 呼叫`
          : `命中 ${hitPct != null ? `${hitPct}%` : '—'} · 無大上下文斷快取`,
        highlight: false
      },
      {
        label: det.failedCount > 0 ? '輸出佔比 · 異常已剔除' : '輸出與思考費用佔比',
        val: `${fmtMoney(det.outputUSD)} (${outSharePct}%)`,
        meta: det.failedCount > 0
          ? `已剔除 ${det.failedCount} 次失敗/逾時 (${fmtMoney(det.failedUSD)} 未計費)`
          : (thinkSharePct > 0
            ? `思考佔輸出 Token ${thinkSharePct}% · 0 次失敗`
            : `有效呼叫 ${det.effectiveCount} 次 · 0 次失敗`),
        highlight: false
      }
    ] : [
      {
        label: '费用构成拆解',
        val: fmtMoney(det.billedUSD),
        meta: costBreakdownMeta,
        highlight: coldLossMetric < coldLossThreshold && det.failedCount === 0
      },
      {
        label: '实测主要开销模型',
        val: topModel ? `${topModel.label}` : '—',
        meta: topModel
          ? `${fmtMoney(topModel.usd)} (${topModel.calls}次) · ${topModelsText}`
          : '暂无已计价模型记录',
        highlight: false
      },
      {
        label: '断缓存冷输入实测损耗',
        val: fmtMoney(det.coldMissLossUSD),
        meta: det.coldMissCount > 0
          ? `${det.coldMissCount} 次非首步 ≥20K 且命中 <80% 调用`
          : `命中 ${hitPct != null ? `${hitPct}%` : '—'} · 无大上下文断缓存`,
        highlight: false
      },
      {
        label: det.failedCount > 0 ? '输出占比 · 异常已剔除' : '输出与思考费用占比',
        val: `${fmtMoney(det.outputUSD)} (${outSharePct}%)`,
        meta: det.failedCount > 0
          ? `已剔除 ${det.failedCount} 次失败/超时 (${fmtMoney(det.failedUSD)} 未计费)`
          : (thinkSharePct > 0
            ? `思考占输出 Token ${thinkSharePct}% · 0 次失败`
            : `有效调用 ${det.effectiveCount} 次 · 0 次失败`),
        highlight: false
      }
    ];

    if (typeof document?.createElement === 'function' && typeof gridEl.replaceChildren === 'function') {
      const cols = cards.map(item => {
        const col = document.createElement('div');
        col.className = `ctx-ra-col${item.highlight ? ' is-winner' : ''}`;
        const lbl = document.createElement('div');
        lbl.className = 'ctx-ra-col-lbl';
        lbl.textContent = item.label;
        const val = document.createElement('div');
        val.className = 'ctx-ra-col-val';
        val.textContent = item.val;
        const meta = document.createElement('div');
        meta.className = 'ctx-ra-col-meta';
        meta.textContent = item.meta;
        col.appendChild(lbl);
        col.appendChild(val);
        col.appendChild(meta);
        return col;
      });
      gridEl.replaceChildren(...cols);
    }

    if (coldLossMetric >= coldLossThreshold) {
      badgeEl.setAttribute('data-winner', 'orch');
      badgeEl.textContent = isEn
        ? `Cache miss ${fmtMoney(det.coldMissLossUSD)} (${det.coldMissCount}x)`
        : (isTw ? `斷快取冷讀 ${fmtMoney(det.coldMissLossUSD)} (${det.coldMissCount}次)` : `断缓存冷读 ${fmtMoney(det.coldMissLossUSD)} (${det.coldMissCount}次)`);
    } else if (det.failedCount > 0) {
      badgeEl.setAttribute('data-winner', 'neon');
      badgeEl.textContent = isEn
        ? `Measured ${fmtMoney(det.billedUSD)} · ${det.failedCount} excluded`
        : (isTw ? `實測 ${fmtMoney(det.billedUSD)} · 剔除 ${det.failedCount} 異常` : `实测 ${fmtMoney(det.billedUSD)} · 剔除 ${det.failedCount} 异常`);
    } else {
      badgeEl.setAttribute('data-winner', 'neon');
      badgeEl.textContent = isEn
        ? `Measured ${fmtMoney(det.billedUSD)} · Hit ${hitPct != null ? `${hitPct}%` : '—'}`
        : (isTw ? `實測 ${fmtMoney(det.billedUSD)} · 命中 ${hitPct != null ? `${hitPct}%` : '—'}` : `实测 ${fmtMoney(det.billedUSD)} · 命中 ${hitPct != null ? `${hitPct}%` : '—'}`);
    }

    if (reasonEl) {
      const mainEffCnt = summarizeCallsCostDetail(mainCalls).effectiveCount;
      const subEffCnt = subCalls.length > 0 ? summarizeCallsCostDetail(subCalls).effectiveCount : 0;
      if (isEn) {
        const parts = [
          `${det.effectiveCount} valid calls (main ${mainEffCnt}${subEffCnt > 0 ? ` + subagents ${subEffCnt}` : ''}), measured total ${fmtMoney(det.billedUSD)} at official API rates${hitPct != null ? `, weighted cache hit ${hitPct}%` : ''}.`
        ];
        if (det.failedCount > 0) {
          parts.push(` Excluded ${det.failedCount} failed/timed-out/canceled requests (~${fmtMoney(det.failedUSD)} unbilled).`);
        }
        parts.push(' Note: subscription quota weights are private; API reference amounts may not scale linearly with 5h/7d bar changes.');
        reasonEl.textContent = parts.join('');
      } else if (isTw) {
        const parts = [
          `本工作階段有效呼叫 ${det.effectiveCount} 次（主對話 ${mainEffCnt} 次${subEffCnt > 0 ? ` + 子代理 ${subEffCnt} 次` : ''}），依官方 API 單價實測合計 ${fmtMoney(det.billedUSD)}${hitPct != null ? `，加權快取命中 ${hitPct}%` : ''}。`
        ];
        if (det.failedCount > 0) {
          parts.push(`已自動剔除 ${det.failedCount} 次失敗/逾時/取消請求（約 ${fmtMoney(det.failedUSD)} 不計入有效花費）。`);
        }
        parts.push('註：訂閱額度內部扣費權重非公開，API 參考金額與 5h/7d 進度條變動並非嚴格線性比例。');
        reasonEl.textContent = parts.join('');
      } else {
        const parts = [
          `本会话有效调用 ${det.effectiveCount} 次（主对话 ${mainEffCnt} 次${subEffCnt > 0 ? ` + 子代理 ${subEffCnt} 次` : ''}），按官方 API 单价实测合计 ${fmtMoney(det.billedUSD)}${hitPct != null ? `，加权缓存命中 ${hitPct}%` : ''}。`
        ];
        if (det.failedCount > 0) {
          parts.push(`已自动剥离 ${det.failedCount} 次失败/超时/取消请求（约 ${fmtMoney(det.failedUSD)} 不计入有效花费）。`);
        }
        parts.push('注：订阅额度内部扣费权重非公开，API 参考金额与 5h/7d 进度条变动并非严格线性比例。');
        reasonEl.textContent = parts.join('');
      }
    }
    if (ruleEl) {
      ruleEl.textContent = isEn
        ? `100% based on real calls in this session · calculated with ${todayYmd} official USD rates`
        : (isTw
          ? `100% 基於本工作階段真實請求 · 依 ${todayYmd} 官方美元費率核算`
          : `100% 基于本会话真实请求 · 按 ${todayYmd} 官方费率与汇率 ${fx.toFixed(2)} 核算（零拍脑袋倍率与伪对比）`);
    }
  }

  function applyLayoutMode(nextMode) {
    if (!nextMode) return;
    const prev = state.layoutMode;
    state.layoutMode = nextMode;
    host.setAttribute('data-layout', nextMode);
    if (prev !== nextMode) {
      if (nextMode !== 'minimal' && nextMode !== 'ring-only') {
        const om = el('overflow-menu');
        if (om) om.hidden = true;
        el('badge-overflow')?.setAttribute('aria-expanded', 'false');
      }
      syncSpeedBadgeText();
    }
    renderSessionCost();
  }

  function updateResponsiveLayout(forceMeasure = false) {
    if (state.disposed) return;
    if (forceMeasure) layoutMeasurementDirty = true;
    syncWindowControlsOverlay();
    const avail = measureAvailableWidth(forceMeasure);
    const nextMode = computeNextLayoutMode(avail, state.layoutMode);
    applyLayoutMode(nextMode);
    if (state.tooltipOpen) positionContextTooltip();
    if (isAnyPanelOpen() || !el('overflow-menu')?.hidden) positionFloatingPanels();
  }

  function scheduleLayoutSync() {
    if (state.disposed) return;
    if (typeof requestAnimationFrame === 'function') {
      if (layoutRaf) return;
      layoutRaf = requestAnimationFrame(() => {
        layoutRaf = 0;
        ensureHostDocked();
      });
    } else {
      ensureHostDocked();
    }
  }

  // 定位上下文悬停气泡：空间足够时优先在圆环上方，顶部空间不足时自动翻转至下方，左右防裁切
  function positionContextTooltip() {
    const tip = el('context-tooltip');
    const badge = el('badge');
    if (!tip || !badge || !badge.getBoundingClientRect) return;
    try {
      const bRect = badge.getBoundingClientRect();
      if (bRect.width === 0 && bRect.height === 0) return;
      const tRect = tip.getBoundingClientRect ? tip.getBoundingClientRect() : { width: 190, height: 66 };
      const tipW = tRect.width || 190;
      const tipH = tRect.height || 66;
      const vw = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      const vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
      const gap = 7;

      const spaceAbove = bRect.top;
      const spaceBelow = vh - bRect.bottom;
      let top;
      if (spaceAbove >= tipH + gap + 6 || spaceAbove > spaceBelow) {
        top = bRect.top - tipH - gap;
        tip.setAttribute('data-placement', 'top');
      } else {
        top = bRect.bottom + gap;
        tip.setAttribute('data-placement', 'bottom');
      }
      top = snapToDevicePixel(Math.max(6, Math.min(vh - tipH - 6, top)));

      let left = bRect.left + bRect.width / 2 - tipW / 2;
      const om = el('overflow-menu');
      if (om && !om.hidden && typeof om.getBoundingClientRect === 'function') {
        const omRect = om.getBoundingClientRect();
        if (omRect && omRect.width > 0 && omRect.left - tipW - 8 >= 8) {
          left = omRect.left - tipW - 8;
          if (Number.isFinite(omRect.top) && omRect.top > 0) {
            top = snapToDevicePixel(Math.max(6, Math.min(vh - tipH - 6, omRect.top)));
          }
        }
      }
      left = snapToDevicePixel(Math.max(8, Math.min(vw - tipW - 8, left)));

      tip.style.top = `${top}px`;
      tip.style.left = `${left}px`;
    } catch { }
  }

  function showContextTooltip() {
    if (enforceMarketplaceAvoidance()) return;
    const tip = el('context-tooltip');
    if (!tip || isAnyPanelOpen()) return;
    state.tooltipOpen = true;
    tip.setAttribute('data-visible', 'true');
    positionContextTooltip();
  }

  function hideContextTooltip() {
    const tip = el('context-tooltip');
    if (!tip) return;
    state.tooltipOpen = false;
    tip.setAttribute('data-visible', 'false');
  }

  let elevatedStackAncestor = null;

  function syncHostStackingElevation(elevate) {
    try {
      if (elevate) {
        const z0 = host.closest?.('div.relative.z-0');
        if (z0?.style) {
          elevatedStackAncestor = z0;
          z0.style.zIndex = '40';
        }
      } else if (elevatedStackAncestor?.style) {
        elevatedStackAncestor.style.zIndex = '';
        elevatedStackAncestor = null;
      }
    } catch { }
  }

  function getLeftProjectSidebarRight(vw) {
    try {
      if (typeof document.querySelector === 'function') {
        const navEl = document.querySelector('div[role="navigation"]');
        if (navEl?.getBoundingClientRect) {
          const nr = navEl.getBoundingClientRect();
          if (nr.width > 0 && nr.left <= 8 && nr.right > 0 && nr.right < vw - 260) {
            return Math.ceil(nr.right);
          }
        }
      }
    } catch { }
    return 0;
  }

  function positionFloatingPanels() {
    if (!host.getBoundingClientRect) return;
    try {
      const hRect = host.getBoundingClientRect();
      if (hRect.width === 0 && hRect.height === 0) return;
      const vw = (typeof window !== 'undefined' && window.innerWidth) || 1280;
      const vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
      const navRight = getLeftProjectSidebarRight(vw);
      const minLeft = navRight > 0 ? Math.max(12, navRight + 12) : 12;

      const placePanel = (panelEl, targetW, anchorBtn) => {
        if (!panelEl) return;
        const effectiveDock = host.getAttribute?.('data-dock') || 'fixed';
        if ((effectiveDock === 'aux' || effectiveDock === 'page') && panelEl.id !== 'overflow-menu') {
          panelEl.setAttribute?.('data-panel-docked', 'true');
          panelEl.style.position = 'static';
          panelEl.style.top = '';
          panelEl.style.left = '';
          panelEl.style.right = '';
          panelEl.style.maxWidth = '100%';
          panelEl.style.maxHeight = '';
          panelEl._lastPlacedGeomKey = null;
          return;
        }
        panelEl.removeAttribute?.('data-panel-docked');
        panelEl.style.position = '';
        const isCsbAnchor = Boolean(anchorBtn?.id?.startsWith?.('csb-'));
        const anchorRect = anchorBtn && anchorBtn.getBoundingClientRect ? anchorBtn.getBoundingClientRect() : null;
        const bRect = (anchorRect && anchorBtn !== host && (isCsbAnchor || anchorRect.right > hRect.left))
          ? anchorRect
          : hRect;
        const dpr = getEffectiveDpr();
        const isPickerMenu = panelEl.id === 'overflow-menu';
        const openAbove = isPickerMenu
          ? Boolean(bRect.bottom > vh * 0.62)
          : (isCsbAnchor && bRect.bottom > vh * 0.52);
        const top = openAbove
          ? snapToDevicePixel(Math.max(40, bRect.top - (isPickerMenu ? 210 : Math.max(220, Math.min(540, bRect.top - 52))) - 8))
          : snapToDevicePixel(Math.max(36, Math.min(vh - 120, (bRect.bottom || hRect.bottom) + 6)));
        const isCompact = panelEl.classList?.contains?.('cost-compact-view') || panelEl.getAttribute?.('class')?.includes?.('cost-compact-view');
        const isWideRequests = panelEl.classList?.contains?.('requests-wide-view') || panelEl.getAttribute?.('class')?.includes?.('requests-wide-view');
        const effW = isCompact ? 400 : (isWideRequests ? 1040 : targetW);

        const maxAvailW = Math.max(260, vw - minLeft - 12);
        const finalW = Math.min(effW, maxAvailW);

        // 核心锚点：右侧精确对齐到触发按钮右边缘，并按当前 DPI 物理像素网格对齐
        let left = snapToDevicePixel(bRect.right - finalW);
        left = Math.min(left, snapToDevicePixel(vw - finalW - 12));
        left = Math.max(snapToDevicePixel(minLeft), left);

        const maxWidthPx = Math.max(260, vw - left - 12);
        const maxHeightPx = openAbove
          ? Math.max(220, Math.min(540, bRect.top - top - 8))
          : Math.max(160, vh - top - 16);
        const anchorKey = anchorBtn?.id || '';
        const geomKey = `${anchorKey}|${top}|${left}|${maxWidthPx}|${maxHeightPx}|${isCompact ? 1 : 0}|${openAbove ? 1 : 0}|${dpr}`;
        if (panelEl._lastPlacedGeomKey === geomKey) return;
        panelEl._lastPlacedGeomKey = geomKey;

        panelEl.style.top = `${top}px`;
        panelEl.style.left = `${left}px`;
        panelEl.style.right = 'auto';
        panelEl.style.maxWidth = `${maxWidthPx}px`;
        panelEl.style.maxHeight = `${maxHeightPx}px`;
        panelEl.style.transformOrigin = openAbove ? 'bottom right' : 'top right';
        if (isPickerMenu) panelEl.setAttribute?.('data-placement', openAbove ? 'top' : 'bottom');
      };

      placePanel(el('panel'), 472, el(activeContextAnchorId) || el('badge'));
      placePanel(el('panel-quota'), 460, el(activeQuotaAnchorId) || el('badge-quota'));
      placePanel(el('panel-tokens'), 730, el(activeTokensAnchorId) || el('badge-tokens'));
      placePanel(el('overflow-menu'), 220, el(activePickerAnchorId || 'badge-overflow') || el('badge-overflow'));
    } catch { }
  }

  let lastObservedHostModelSig = null;
  let hostModelSyncTimer = null;
  let domMutationThrottleTimer = null;
  function scheduleHostModelSync() {
    try {
      if (state.disposed || typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
      if (hostModelSyncTimer) return;
      hostModelSyncTimer = setTimeout(() => {
        hostModelSyncTimer = null;
        try {
          if (state.disposed || typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
          const trig = document.querySelector('[data-testid="model-selector-trigger"]');
          const nextSig = trig ? `${trig.getAttribute?.('aria-label') || ''}|${trig.textContent || ''}` : '';
          if (nextSig === lastObservedHostModelSig) return;
          lastObservedHostModelSig = nextSig;
          if (typeof syncContextModelSelectionFromState === 'function') {
            syncContextModelSelectionFromState();
          }
        } catch { }
      }, 60);
    } catch { }
  }

  // 兼容宿主压缩提示及其动态读秒后缀（如 "Compacting"、"Compacting · 46s"、"Compacting · 1m 12s"、"正在压缩上下文 · 46s" 等）
  const HOST_COMPACTING_TIMER_TAIL = '(?:\\s*(?:[·•|\\-–—]|\\()\\s*<?\\d[\\d\\s.:hms分秒钟鐘小时小時/]*\\)?|\\s+\\(?<?\\d+(?:\\.\\d+)?\\s*(?:h|hr|m|min|s|sec|秒|分(?:钟|鐘)?)[\\d\\s.:hms分秒钟鐘]*\\)?)?';
  const HOST_COMPACTING_TEXT_RE = new RegExp(
    `^(?:compacting(?:\\s+(?:conversation|context))?(?:\\.{1,3}|…)?${HOST_COMPACTING_TIMER_TAIL}|正在压缩(?:上下文|对话|会话)?(?:\\.{1,3}|…)?${HOST_COMPACTING_TIMER_TAIL}|正在壓縮(?:上下文|對話|工作階段)?(?:\\.{1,3}|…)?${HOST_COMPACTING_TIMER_TAIL})$`,
    'i'
  );

  let lastCompactionDomCheckAt = 0;
  let lastCompactionCheckedRoute = null;

  function checkHostDomCompactionSignals(opts = {}) {
    if (state.disposed || !state.route || typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    try {
      const nowMs = Date.now();
      const isInitialRouteCheck = state.lastDomCompactedBannerCount < 0;
      if (!isInitialRouteCheck && !opts?.force && !opts?.urgent) {
        const latestCallRec = typeof resolveLatestSessionCallRecord === 'function' ? resolveLatestSessionCallRecord() : null;
        const isActivelyBusy = Boolean(
          state.compacting ||
          state.lastDomCompactingActive ||
          state.livePendingRequest ||
          (latestCallRec && latestCallRec.status === 'streaming')
        );
        const minIntervalMs = isActivelyBusy ? 250 : 5000;
        if (nowMs - lastCompactionDomCheckAt < minIntervalMs) return;
      }
      lastCompactionCheckedRoute = state.route;
      lastCompactionDomCheckAt = nowMs;
      const convRoot = typeof document.querySelector === 'function'
        ? document.querySelector('[data-testid="conversation-view"]')
        : null;
      const nodes = (convRoot && typeof convRoot.querySelectorAll === 'function')
        ? convRoot.querySelectorAll('span, div, p')
        : document.querySelectorAll('span, div, p');
      if (!Array.isArray(nodes) && typeof nodes?.length !== 'number') return;
      let sawCompacting = false;
      let compactedBannerCount = 0;
      const totalNodes = nodes.length;
      const minIdx = Math.max(0, totalNodes - 4000);
      for (let i = totalNodes - 1; i >= minIdx; i--) {
        const n = nodes[i];
        if (!n || n === host || n.className === 'ag-cm-turn-footer') continue;
        if (n.hasAttribute && (
          n.hasAttribute('data-markdown-root') ||
          n.hasAttribute('data-markdown-virtualized') ||
          n.hasAttribute('data-markdown-block-index') ||
          n.hasAttribute('data-quotable') ||
          n.hasAttribute('data-turn-index') ||
          n.hasAttribute('data-bubble-side')
        )) continue;
        if (!convRoot && n.closest?.('[role="dialog"], .settings-modal-container')) continue;
        const childCount = n.childElementCount !== undefined ? n.childElementCount : (n.children ? n.children.length : 0);
        if (childCount > 40) continue;
        if (childCount > 3) {
          const firstChildEl = n.firstElementChild || (n.children && n.children[0]);
          const grandChildCount = firstChildEl
            ? (firstChildEl.childElementCount !== undefined ? firstChildEl.childElementCount : (firstChildEl.children ? firstChildEl.children.length : 0))
            : 0;
          if (grandChildCount > 0) continue;
        }
        if (typeof host.contains === 'function' && host.contains(n)) continue;
        const rawTxt = n.textContent;
        if (typeof rawTxt !== 'string' || rawTxt.length < 4 || rawTxt.length > 140) continue;
        const txt = rawTxt.replace(/[\u200b-\u200d\ufeff]/g, '').trim();
        if (!txt || txt.length < 4 || txt.length > 120) continue;
        if (HOST_COMPACTING_TEXT_RE.test(txt)) {
          // 若父节点与子节点均包含相同文本，仅需标记布尔位即可，不受重复嵌套影响
          sawCompacting = true;
        } else if (
          childCount <= 3 && (
            txt.includes('The conversation was compacted') ||
            txt.includes('会话已被压缩以适应上下文窗口') ||
            txt.includes('会话上下文已执行压缩') ||
            txt.includes('工作階段已被壓縮以適應上下文視窗')
          )
        ) {
          compactedBannerCount++;
        }
      }
      const prevCompacting = Boolean(state.lastDomCompactingActive);
      state.lastDomCompactingActive = sawCompacting;
      let needUrgentCompactScan = false;
      if (sawCompacting) {
        if (!state.compacting || state.compacting.cascadeId !== state.route) {
          beginCompactingTransition(state.route);
        } else {
          state.compacting.domEndedAtMs = 0;
          state.compacting.postDomEndScans = 0;
        }
      } else if (prevCompacting) {
        if (state.compacting && state.compacting.cascadeId === state.route) {
          state.compacting.domEndedAtMs = Date.now();
          state.compacting.postDomEndScans = 0;
        }
        needUrgentCompactScan = true;
      }
      const prevBanners = state.lastDomCompactedBannerCount;
      state.lastDomCompactedBannerCount = compactedBannerCount;
      if (prevBanners >= 0 && compactedBannerCount > prevBanners) {
        needUrgentCompactScan = true;
      }
      if (needUrgentCompactScan) {
        triggerImmediateCompactScan(state.route, { urgent: true });
      }
    } catch { }
  }

  function flushHostDomMutationCheck() {
    domMutationThrottleTimer = null;
    if (state.disposed) return;
    if (!host.isConnected || !findHostTitlebar()?.contains?.(host)) {
      ensureHostDocked();
    }
    const marketplaceActive = isHostMarketplaceActive();
    scheduleHostModelSync();
    checkHostDomCompactionSignals();
    if (enforceMarketplaceAvoidance(marketplaceActive)) {
      if (isAnyPanelOpen()) showPanel('none');
    }
  }

  try {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateResponsiveLayout(true));
      if (document.body) resizeObserver.observe(document.body);
    }
    if (typeof MutationObserver !== 'undefined' && document.body) {
      hostDomObserver = new MutationObserver((mutations) => {
        if (state.disposed) return;
        // host 自身的属性更新来自本插件的布局/避让逻辑，不是宿主页面变化。
        // 忽略这批记录，避免插件页隐藏面板时自触发下一轮全页检测。
        if (mutations?.length && Array.from(mutations).every(m => m?.type === 'attributes' && m?.target === host)) return;
        if (!host.isConnected) {
          layoutMeasurementDirty = true;
          ensureHostDocked();
        } else if (Array.isArray(mutations) && mutations.length > 0) {
          const isIdleConv = !state.compacting && !state.lastDomCompactingActive && !state.livePendingRequest && state.lastDomCompactedBannerCount >= 0;
          const shouldIgnore = (m) => {
            const target = m.target;
            if (!target) return false;
            const elNode = target.nodeType === 1 ? target : target.parentElement;
            if (!elNode) return false;
            if (elNode === host || (typeof host.contains === 'function' && host.contains(elNode))) return true;
            if (elNode.id === 'ag-composer-status-bar' || elNode.id === 'ag-cm-host-settings-nav' || elNode.id === 'ag-cm-host-settings-page' || elNode.className === 'ag-cm-turn-footer') return true;
            if (elNode.closest?.('#ag-context-meter, #ag-composer-status-bar, .ag-cm-turn-footer, #ag-cm-host-settings-nav, #ag-cm-host-settings-page')) return true;
            if (isIdleConv && elNode.closest?.('[data-testid="conversation-view"]')) return true;
            return false;
          };
          if (mutations.every(shouldIgnore)) return;
        }
        if (!domMutationThrottleTimer) {
          domMutationThrottleTimer = setTimeout(flushHostDomMutationCheck, 60);
        }
      });
      hostDomObserver.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['aria-label', 'aria-selected', 'aria-current', 'data-state', 'data-side-panel-open', 'data-aux-pane-open', 'hidden', 'class']
      });
    }
  } catch { }

  const onWindowResize = () => {
    updateResponsiveLayout(true);
    try { syncCumResponsiveNarrowState(); } catch { }
  };
  const handleDpiOrZoomChange = () => {
    try {
      for (const id of ['panel', 'panel-quota', 'panel-tokens', 'overflow-menu']) {
        const node = el(id);
        if (node) node._lastPlacedGeomKey = '';
      }
      layoutMeasurementDirty = true;
      updateResponsiveLayout(true);
      const upPop = el('update-popover');
      if (upPop && upPop.style.display === 'block') {
        positionUpdatePopover();
      }
      if (state.tooltipOpen) positionContextTooltip();
    } catch { }
  };
  let removeDpiWatcher = null;
  const attachDpiWatcher = () => {
    try {
      if (removeDpiWatcher) {
        removeDpiWatcher();
        removeDpiWatcher = null;
      }
      if (state.disposed || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const mql = window.matchMedia(`(resolution: ${getEffectiveDpr()}dppx)`);
      if (!mql) return;
      const onChange = () => {
        if (state.disposed) return;
        attachDpiWatcher();
        handleDpiOrZoomChange();
      };
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
        removeDpiWatcher = () => {
          try { mql.removeEventListener?.('change', onChange); } catch { }
        };
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(onChange);
        removeDpiWatcher = () => {
          try { mql.removeListener?.(onChange); } catch { }
        };
      }
    } catch { }
  };
  const onWindowFocus = () => {
    host.setAttribute('data-window-active', 'true');
    if (typeof onQuotaWindowFocus === 'function') onQuotaWindowFocus();
  };
  const onWindowBlur = () => {
    host.setAttribute('data-window-active', 'false');
    if (typeof onQuotaWindowBlur === 'function') onQuotaWindowBlur();
  };
  try {
    window.addEventListener?.('resize', onWindowResize);
    window.addEventListener?.('focus', onWindowFocus);
    window.addEventListener?.('blur', onWindowBlur);
    navigator?.windowControlsOverlay?.addEventListener?.('geometrychange', onWindowResize);
    attachDpiWatcher();
    earlyDisposeHooks.push(() => {
      try {
        window.removeEventListener?.('resize', onWindowResize);
        window.removeEventListener?.('focus', onWindowFocus);
        window.removeEventListener?.('blur', onWindowBlur);
        navigator?.windowControlsOverlay?.removeEventListener?.('geometrychange', onWindowResize);
        if (removeDpiWatcher) {
          removeDpiWatcher();
          removeDpiWatcher = null;
        }
        if (hostModelSyncTimer) { clearTimeout(hostModelSyncTimer); hostModelSyncTimer = null; }
        if (domMutationThrottleTimer) { clearTimeout(domMutationThrottleTimer); domMutationThrottleTimer = null; }
      } catch { }
    });
  } catch { }

  ensureHostDocked();

  // =========================================================================
  // 模块 3: 面板、气泡与溢出菜单交互
  // =========================================================================
  function withStepError(value, metadata) {
    const error = state.scan?.session?.currentError;
    if (!error || value?.error) return value;
    const lastStep = Math.max(
      -1,
      ...(metadata?.stepIndices || []),
      metadata?.chatModel?.chatStartMetadata?.startStepIndex ?? -1,
      (value?.compacted && Number.isInteger(value?.checkpointIndex)) ? value.checkpointIndex : -1
    );
    if (lastStep > error.index) return value;
    const failure = summarize({ chatModel: { retryInfos: [{ error: error.text }] } }, {
      currentModel: value?.model || state.latest?.model || '',
      cascadeModelConfigs: state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [],
      previousValidContext: value
    });
    return {
      ...(value || {}),
      error: failure.error,
      errorClassification: failure.errorClassification,
      exceeded: failure.exceeded,
      network: failure.network,
      upstreamTimeout: failure.upstreamTimeout,
      serviceLimit: failure.serviceLimit || value?.serviceLimit || null,
      status: failure.status,
      // 解耦：保留已有有效上下文数据，不归零、不清空
      used: value?.used ?? failure?.used ?? null,
      actual: failure.exceeded ? null : (value?.actual ?? null),
      estimate: value?.estimate ?? failure?.estimate ?? null,
      budget: value?.budget ?? failure?.budget ?? null,
      percent: failure.exceeded ? 100 : (value?.percent ?? null),
      estimated: value?.actual == null
    };
  }

  function isAnyPanelOpen() {
    return !el('panel').hidden || !el('panel-tokens').hidden || Boolean(el('panel-quota') && !el('panel-quota').hidden);
  }

  function showPanel(target) {
    if (target !== 'none' && enforceMarketplaceAvoidance()) {
      target = 'none';
    }
    if (target !== 'quota' && typeof cancelQuotaScrollRestore === 'function') {
      cancelQuotaScrollRestore();
    }
    const pContext = el('panel');
    const pTokens = el('panel-tokens');
    const pQuota = el('panel-quota');
    const pOverflow = el('overflow-menu');
    const bContext = el('badge');
    const bSpeed = el('badge-speed');
    const bTokens = el('badge-tokens');
    const bQuota = el('badge-quota');
    const bOverflow = el('badge-overflow');

    hideUpdatePopover();
    if (pOverflow) pOverflow.hidden = true;
    bOverflow?.setAttribute('aria-expanded', 'false');
    if (target !== 'quota' && typeof clearQuotaBarChargeAnimations === 'function') {
      clearQuotaBarChargeAnimations();
    }

    if (target === 'tokens') {
      hideContextTooltip();
      pContext.hidden = true;
      if (pQuota) pQuota.hidden = true;
      bContext.setAttribute('aria-expanded', 'false');
      bSpeed?.setAttribute('aria-expanded', 'false');
      bQuota?.setAttribute('aria-expanded', 'false');
      bTokens.setAttribute('aria-expanded', 'true');
      syncHostStackingElevation(true);
      positionFloatingPanels();
      pTokens.hidden = false;
      if (activeTokenView === 'models') renderModelUsageView();
      else if (activeTokenView === 'requests') renderRequestsLiveView({ force: true });
      else if (activeTokenView === 'tokens') renderActiveHeatView();
      const hasCachedHistory = Boolean(ANTIGRAVITY_TOKEN_DATA.updatedAt || ANTIGRAVITY_TOKEN_DATA.summary?.grandTotalTokens);
      if (!hasCachedHistory || !lastHistorySync || (Date.now() - lastHistorySync) > 15000) {
        void syncTokenHistoryFromHost(false);
      }
    } else if (target === 'quota') {
      hideContextTooltip();
      pContext.hidden = true;
      pTokens.hidden = true;
      bContext.setAttribute('aria-expanded', 'false');
      bSpeed?.setAttribute('aria-expanded', 'false');
      bTokens.setAttribute('aria-expanded', 'false');
      bQuota?.setAttribute('aria-expanded', 'true');
      syncHostStackingElevation(true);
      positionFloatingPanels();
      if (pQuota) pQuota.hidden = false;
      if (typeof renderQuotaBoard === 'function') renderQuotaBoard();
      if (typeof maybeRefreshQuotaOnOpen === 'function') void maybeRefreshQuotaOnOpen();
    } else if (target === 'context') {
      hideContextTooltip();
      pTokens.hidden = true;
      if (pQuota) pQuota.hidden = true;
      bContext.setAttribute('aria-expanded', String(activeContextAnchorId === 'badge'));
      bSpeed?.setAttribute('aria-expanded', String(activeContextAnchorId === 'badge-speed'));
      bTokens.setAttribute('aria-expanded', 'false');
      bQuota?.setAttribute('aria-expanded', 'false');
      syncHostStackingElevation(true);
      positionFloatingPanels();
      pContext.hidden = false;
      applyContextViewVisibility?.();
      if (activeContextTab === 'session' && !isContextSettingsView) {
        if (typeof renderSessionBentoSections === 'function') renderSessionBentoSections();
        if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard();
        scheduleLatestCallRefresh({ allowTimelineRefresh: true });
      }
      if (isContextSettingsView) {
        if (typeof refreshRehydrateStatus === 'function') void refreshRehydrateStatus();
      }
    } else {
      pContext.hidden = true;
      pTokens.hidden = true;
      if (pQuota) pQuota.hidden = true;
      bContext.setAttribute('aria-expanded', 'false');
      bSpeed?.setAttribute('aria-expanded', 'false');
      bTokens.setAttribute('aria-expanded', 'false');
      bQuota?.setAttribute('aria-expanded', 'false');
      hidePopover();
      syncHostStackingElevation(false);
    }
    syncPanelPickerActiveState();
  }

  let activeTokenView = 'tokens';
  let activeContextTab = 'session';
  let isContextSettingsView = false;
  let activeContextAnchorId = 'badge';
  let activeTokensAnchorId = 'badge-tokens';
  let activeQuotaAnchorId = 'badge-quota';
  let activePickerAnchorId = 'badge-overflow';
  let panelPickerCloseTimer = null;
  let suppressFocusPickerUntil = 0;
  let lastPickerHoverOpen = { anchorId: '', ts: 0 };

  function canOpenPickerOnFocus(elm) {
    if (Date.now() < suppressFocusPickerUntil) return false;
    if (typeof elm?.matches === 'function') {
      try { return elm.matches(':focus-visible'); } catch { return true; }
    }
    return true;
  }

  function getCurrentPickerTarget() {
    if (el('panel-quota') && !el('panel-quota').hidden) return 'quota';
    if (el('panel-tokens') && !el('panel-tokens').hidden) {
      return activeTokenView === 'requests' ? 'requests' : 'tokens';
    }
    if (el('panel') && !el('panel').hidden) {
      if (isContextSettingsView || activeContextTab === 'settings') return 'settings';
      if (activeContextTab === 'accounts') return 'accounts';
      if (activeContextTab === 'models') return 'models';
      if (activeContextTab === 'speed') return 'speed';
      if (activeContextTab === 'session' && state.historyDrawerOpen) return 'context_detail';
      return 'context';
    }
    return null;
  }

  function syncPanelPickerActiveState() {
    const om = el('overflow-menu');
    if (!om) return;
    const currentTarget = getCurrentPickerTarget();
    const btns = Array.from(om.children || []);
    for (const btn of btns) {
      const target = btn?.getAttribute?.('data-picker-target');
      const isCur = Boolean(target && target === currentTarget);
      if (isCur) {
        btn.setAttribute?.('data-active', 'true');
        btn.setAttribute?.('aria-current', 'true');
      } else {
        btn?.removeAttribute?.('data-active');
        btn?.removeAttribute?.('aria-current');
      }
    }
  }

  function cancelClosePanelPicker() {
    if (panelPickerCloseTimer) {
      clearTimeout(panelPickerCloseTimer);
      panelPickerCloseTimer = null;
    }
  }

  function closePanelPicker() {
    cancelClosePanelPicker();
    const pOverflow = el('overflow-menu');
    if (pOverflow) pOverflow.hidden = true;
    el('badge-overflow')?.setAttribute('aria-expanded', 'false');
    for (const tid of ['badge-quota', 'badge', 'badge-overflow', 'badge-dock-wake']) {
      el(tid)?.removeAttribute?.('data-picker-open');
    }
    syncHostStackingElevation(isAnyPanelOpen());
  }

  function scheduleClosePanelPicker(delayMs = 180) {
    cancelClosePanelPicker();
    panelPickerCloseTimer = setTimeout(() => {
      panelPickerCloseTimer = null;
      closePanelPicker();
    }, delayMs);
  }

  function openPanelPicker(anchorId = 'badge-overflow', opts = null) {
    if (enforceMarketplaceAvoidance()) return;
    cancelClosePanelPicker();
    const pOverflow = el('overflow-menu');
    if (!pOverflow) return;
    if (anchorId) activePickerAnchorId = anchorId;
    if (opts && opts.viaHover) {
      lastPickerHoverOpen = { anchorId: activePickerAnchorId, ts: Date.now() };
    } else {
      lastPickerHoverOpen = { anchorId: '', ts: 0 };
    }
    syncOverflowMenuMetrics?.();
    syncPanelPickerActiveState();
    positionFloatingPanels();
    pOverflow.hidden = false;
    pOverflow.setAttribute?.('data-anchor', activePickerAnchorId);
    el('badge-overflow')?.setAttribute('aria-expanded', activePickerAnchorId === 'badge-overflow' ? 'true' : 'false');
    for (const tid of ['badge-quota', 'badge', 'badge-overflow', 'badge-dock-wake']) {
      const btn = el(tid);
      if (btn) {
        if (tid === activePickerAnchorId) btn.setAttribute?.('data-picker-open', 'true');
        else btn.removeAttribute?.('data-picker-open');
      }
    }
    syncHostStackingElevation(true);
  }

  function resolvePickerTargetAnchor(defaultId) {
    if (state.layoutMode === 'minimal' || state.layoutMode === 'ring-only') {
      if (defaultId !== 'badge' && el('badge-overflow')) return 'badge-overflow';
    }
    const anchor = activePickerAnchorId || defaultId;
    return (anchor && el(anchor)) ? anchor : defaultId;
  }

  function switchPanelFromPicker(target) {
    if (!target) return;
    if (enforceMarketplaceAvoidance()) return;
    const current = getCurrentPickerTarget();
    if (current && current === target) {
      closePanelPicker();
      return;
    }
    if (target === 'quota') {
      activeQuotaAnchorId = resolvePickerTargetAnchor('badge-quota');
      showPanel('quota');
    } else if (target === 'context' || target === 'context_detail' || target === 'speed') {
      openContextSessionPanel(resolvePickerTargetAnchor('badge'), { toggleWhenSameAnchor: false });
    } else if (target === 'tokens') {
      activeTokensAnchorId = resolvePickerTargetAnchor('badge-tokens');
      if (typeof switchTokenView === 'function') switchTokenView('tokens');
      showPanel('tokens');
    } else if (target === 'requests' || target === 'cache') {
      openRequestsLivePanel(resolvePickerTargetAnchor('badge-tokens'), { toggleWhenSameAnchor: false });
    }
    closePanelPicker();
  }

  function openRequestsLivePanel(anchorId = 'badge-tokens', opts = {}) {
    if (enforceMarketplaceAvoidance()) {
      showPanel('none');
      return false;
    }
    const pTokens = el('panel-tokens');
    const alreadyOnRequests = Boolean(pTokens && !pTokens.hidden && activeTokenView === 'requests');
    if (opts.toggleWhenSameAnchor && alreadyOnRequests && activeTokensAnchorId === anchorId) {
      showPanel('none');
      return false;
    }
    activeTokensAnchorId = anchorId || 'badge-tokens';
    if (typeof switchTokenView === 'function') {
      switchTokenView('requests');
    }
    showPanel('tokens');
    positionFloatingPanels();
    syncPanelPickerActiveState();
    return true;
  }

  /**
   * 零闪烁直达上下文面板「当前会话」第一屏：先切换内部标签至 session 再置面板可见；
   * 仅当面板已打开且当前正处于「当前会话」时，再次点击同一入口才关闭面板。
   */
  function openContextSessionPanel(anchorId = 'badge', opts = {}) {
    if (enforceMarketplaceAvoidance()) {
      showPanel('none');
      return false;
    }
    const resolvedAnchor = anchorId || 'badge';
    const pContext = el('panel');
    const alreadyOnSession = Boolean(
      pContext && !pContext.hidden && activeContextTab === 'session' && !isContextSettingsView
    );
    if (opts.toggleWhenSameAnchor && alreadyOnSession && activeContextAnchorId === resolvedAnchor) {
      showPanel('none');
      return false;
    }
    activeContextAnchorId = resolvedAnchor;
    if (typeof opts.historyDrawerOpen === 'boolean') {
      state.historyDrawerOpen = opts.historyDrawerOpen;
    }
    if (typeof switchContextTab === 'function') {
      switchContextTab('session');
    }
    showPanel('context');
    positionFloatingPanels();
    syncPanelPickerActiveState();
    return true;
  }

  function toggle(open, tab = 'context') {
    if (!open) {
      showPanel('none');
    } else {
      showPanel(tab === 'tokens' ? 'tokens' : (tab === 'quota' ? 'quota' : 'context'));
    }
  }

  function toggleContext(anchorId = 'badge') {
    return openContextSessionPanel(anchorId, { toggleWhenSameAnchor: true });
  }

  function toggleTokens(anchorId = 'badge-tokens') {
    if (enforceMarketplaceAvoidance()) {
      showPanel('none');
      return;
    }
    if (!el('panel-tokens').hidden && activeTokensAnchorId === anchorId) {
      showPanel('none');
    } else {
      activeTokensAnchorId = anchorId || 'badge-tokens';
      showPanel('tokens');
    }
  }

  function toggleQuota(anchorId = 'badge-quota') {
    if (enforceMarketplaceAvoidance()) {
      showPanel('none');
      return;
    }
    if (el('panel-quota') && !el('panel-quota').hidden && activeQuotaAnchorId === anchorId) {
      showPanel('none');
    } else {
      activeQuotaAnchorId = anchorId || 'badge-quota';
      showPanel('quota');
    }
  }

  function toggleOverflowMenu() {
    if (enforceMarketplaceAvoidance()) return;
    const pOverflow = el('overflow-menu');
    if (!pOverflow) return;
    if (pOverflow.hidden) {
      openPanelPicker('badge-overflow');
      return;
    }
    // 鼠标移入触发 mouseenter 刚打开选择器后紧接着 click 时保持展开，避免同一次点击动作立刻反关
    if (lastPickerHoverOpen.anchorId === 'badge-overflow' && (Date.now() - lastPickerHoverOpen.ts) < 600) {
      lastPickerHoverOpen = { anchorId: '', ts: 0 };
      cancelClosePanelPicker();
      return;
    }
    closePanelPicker();
  }

  // =========================================================================
  // =========================================================================
  // 插件极简内置设置项事件绑定（顶栏模式 / 主题 / 额度窗口 / 底部统计 / 滚动记忆）
  // =========================================================================
  el('theme-mode-segmented')?.addEventListener('click', e => {
    const btn = e.target?.closest?.('[data-theme-mode]');
    const mode = btn?.getAttribute?.('data-theme-mode');
    if (mode && typeof setThemeMode === 'function') setThemeMode(mode, { persist: true });
  });
  el('topbar-mode-segmented')?.addEventListener('click', e => {
    const btn = e.target?.closest?.('[data-topbar-mode]');
    const mode = btn?.getAttribute?.('data-topbar-mode');
    if (mode) setTopbarMode(mode, { persist: true });
  });
  el('btn-quick-settings')?.addEventListener('click', () => { openContextSettings(); });
  el('btn-settings-back')?.addEventListener('click', () => { closeContextSettings(); });
  el('badge-dock-wake')?.addEventListener('click', () => { toggleOverflowMenu(); });
  el('btn-settings-sync-pricing')?.addEventListener('click', () => { void triggerSyncPricingCatalog({ manual: true }); });

  function setToggleFeedbackUi(statusId, tone, text) {
    const node = el(statusId);
    if (!node) return;
    if (tone) node.setAttribute?.('data-tone', tone);
    else node.removeAttribute?.('data-tone');
    node.textContent = String(text || '');
  }
  const prefToggleTracker = new Map();
  const prefToggleFeedbackMap = new Map();
  async function persistBooleanPreferenceToggle({
    payloadKey, next, prev, checkboxEl, statusId, localStorageKey = '', buildPayload = null, onApplyState, onUiSync
  }) {
    const tracker = prefToggleTracker.get(payloadKey) || { seq: 0, inFlight: 0, lastConfirmed: Boolean(prev) };
    if (tracker.inFlight === 0) tracker.lastConfirmed = Boolean(prev);
    tracker.seq += 1;
    tracker.inFlight += 1;
    prefToggleTracker.set(payloadKey, tracker);
    const mySeq = tracker.seq;
    const targetVal = Boolean(next);
    onApplyState(targetVal);
    if (checkboxEl) {
      checkboxEl.checked = targetVal;
      checkboxEl.setAttribute?.('aria-busy', 'true');
    }
    if (localStorageKey) {
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(localStorageKey, targetVal ? 'true' : 'false'); } catch { }
    }
    const savingText = t('prefs.saving');
    prefToggleFeedbackMap.set(payloadKey, { busy: true, tone: 'busy', text: savingText });
    setToggleFeedbackUi(statusId, 'busy', savingText);
    onUiSync();
    const hasBridge = typeof window?.contextMeterAPI?.saveSettings === 'function' || hasLiveHttpBridge();
    if (!hasBridge) {
      tracker.inFlight = Math.max(0, tracker.inFlight - 1);
      if (mySeq === tracker.seq) {
        tracker.lastConfirmed = targetVal;
        if (checkboxEl) checkboxEl.removeAttribute?.('aria-busy');
        const idleText = targetVal ? t('prefs.stateOn') : t('prefs.stateOff');
        prefToggleFeedbackMap.set(payloadKey, { busy: false, tone: 'idle', text: idleText });
        setToggleFeedbackUi(statusId, 'idle', idleText);
        onUiSync();
      }
      return { ok: true, enabled: targetVal };
    }
    let res = { ok: false, error: t('msg.noHostBridge') };
    try {
      const saveBody = typeof buildPayload === 'function' ? buildPayload(targetVal) : { [payloadKey]: targetVal };
      res = await saveSettingsPayloadBridge(saveBody);
    } catch (err) {
      res = { ok: false, error: err?.message || t('msg.unknownErr') };
    } finally {
      tracker.inFlight = Math.max(0, tracker.inFlight - 1);
    }
    if (mySeq !== tracker.seq) return { ok: true, stale: true, enabled: targetVal };
    if (checkboxEl) checkboxEl.removeAttribute?.('aria-busy');
    if (!res?.ok) {
      const revertVal = Boolean(tracker.lastConfirmed);
      const reason = res?.error || t('msg.unknownErr');
      onApplyState(revertVal);
      if (checkboxEl) checkboxEl.checked = revertVal;
      if (localStorageKey) {
        try { if (typeof localStorage !== 'undefined') localStorage.setItem(localStorageKey, revertVal ? 'true' : 'false'); } catch { }
      }
      const failText = t('prefs.toggleFailed', { reason });
      prefToggleFeedbackMap.set(payloadKey, { busy: false, tone: 'error', text: failText });
      setToggleFeedbackUi(statusId, 'error', failText);
      onUiSync();
      return { ok: false, enabled: revertVal, error: reason };
    }
    tracker.lastConfirmed = targetVal;
    const okText = targetVal ? t('prefs.stateOn') : t('prefs.stateOff');
    prefToggleFeedbackMap.set(payloadKey, { busy: false, tone: 'idle', text: okText });
    setToggleFeedbackUi(statusId, 'idle', okText);
    onUiSync();
    return { ok: true, enabled: targetVal };
  }
  const onShowTurnFooterToggle = (e) => {
    const chk = el('chk-show-turn-footer-stats');
    const prev = showTurnFooterStats;
    const next = e?.target ? Boolean(e.target.checked) : (chk ? Boolean(chk.checked) : prev);
    void persistBooleanPreferenceToggle({
      payloadKey: 'showTurnFooterStats', next, prev, checkboxEl: chk, statusId: 'status-turn-footer',
      localStorageKey: 'ag_show_turn_footer_stats',
      onApplyState: (val) => { showTurnFooterStats = val; },
      onUiSync: () => { renderTurnFooterStats(); }
    });
  };
  el('chk-show-turn-footer-stats')?.addEventListener('change', onShowTurnFooterToggle);
  const onScrollPositionMemoryToggle = (e) => {
    const chk = el('chk-scroll-position-memory');
    const prev = scrollPositionMemoryEnabled;
    const next = e?.target ? Boolean(e.target.checked) : (chk ? Boolean(chk.checked) : prev);
    void persistBooleanPreferenceToggle({
      payloadKey: 'scrollPositionMemoryEnabled', next, prev, checkboxEl: chk, statusId: 'status-scroll-memory',
      localStorageKey: 'ag_scroll_position_memory_enabled',
      buildPayload: (val) => ({ uiPreferences: { scrollPositionMemoryEnabled: val } }),
      onApplyState: (val) => { scrollPositionMemoryEnabled = val; scrollMemoryCtrl?.setEnabled?.(val); },
      onUiSync: () => { }
    });
  };
  el('chk-scroll-position-memory')?.addEventListener('change', onScrollPositionMemoryToggle);
  el('quota-mode-segmented')?.addEventListener('click', e => {
    const btn = e.target?.closest?.('[data-quota-window-mode]');
    const mode = btn?.getAttribute?.('data-quota-window-mode');
    if (mode) setQuotaBadgeWindowMode(mode, { persist: true });
  });
  const onVersionBadgeActivate = () => {
    void checkAppUpdate(true, 'ctx');
  };
  el('v')?.addEventListener('click', onVersionBadgeActivate);
  el('v')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onVersionBadgeActivate(); }
  });

  function hasClass(node, cls) {
    if (!node) return false;
    if (node.classList?.contains) return node.classList.contains(cls);
    return String(node.getAttribute?.('class') || '').split(/\s+/).includes(cls);
  }
  function addClass(node, cls) {
    if (!node) return;
    if (node.classList?.add) { node.classList.add(cls); return; }
    if (!hasClass(node, cls)) node.setAttribute?.('class', `${node.getAttribute?.('class') || ''} ${cls}`.trim());
  }
  function removeClass(node, cls) {
    if (!node) return;
    if (node.classList?.remove) { node.classList.remove(cls); return; }
    node.setAttribute?.('class', String(node.getAttribute?.('class') || '').split(/\s+/).filter(c => c && c !== cls).join(' '));
  }
  function runWithUiHydration(fn) { return typeof fn === 'function' ? fn() : undefined; }

  function setPillActive(node, active) {
    if (!node) return;
    node.classList?.toggle?.('active', active);
    const cur = node.getAttribute('class') || 'switch-pill-btn';
    if (active) {
      if (!cur.includes('active')) node.setAttribute('class', (cur + ' active').trim());
    } else {
      node.setAttribute('class', cur.replace(/\bactive\b/g, '').trim());
    }
  }

  function formatCompactTokenCount(v) {
    const n = Number(v) || 0;
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return String(n);
  }

  // 本机全量账本默认自动合并所有账号（不再按 CLI 或手工下拉切账本）
  let activeTokenSource = 'all';
  let activeTokenAccountFilter = 'all';
  function resetAccountScopedViewOffsets() {
    heatPageOffset = 0;
    heatMonthOffset = 0;
    heatYearOffset = 0;
    modelUsageOffsetDays = 0;
    modelUsageLockedKey = null;
    modelUsageHoveredKey = null;
    if (typeof resetCumSelectionState === 'function') resetCumSelectionState();
  }
  activeTokenView = 'tokens';

  // 按模型 Token 统计状态与视图渲染
  let modelUsagePeriodDays = defaultViewPrefs.modelUsagePeriodDays;
  let modelUsageOffsetDays = 0;
  let modelUsageGroupBy = 'model';
  let modelUsageMetric = 'total';
  let modelUsageHideUnattr = false;
  let modelUsageScaleMode = 'mixed'; // 'mixed' | 'linear'
  let modelUsageLockedKey = null;
  let modelUsageHoveredKey = null;
  const OTHER_SERIES_KEY = '__other_series__';

  function formatModelDateShort(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return dateStr || '';
    const [y, m, d] = parts;
    if (currentPanelLanguage === 'en') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[m - 1] || m} ${d}`;
    }
    return `${m}/${String(d).padStart(2, '0')}`;
  }

  function formatModelRangeLabel(startStr, endStr) {
    const sp = String(startStr || '').split('-').map(Number);
    const ep = String(endStr || '').split('-').map(Number);
    if (sp.length !== 3 || ep.length !== 3) return `${startStr} – ${endStr}`;
    if (currentPanelLanguage === 'en') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (sp[0] === ep[0] && sp[1] === ep[1]) {
        return `${months[sp[1] - 1]} ${sp[2]} – ${ep[2]}, ${ep[0]}`;
      }
      if (sp[0] === ep[0]) {
        return `${months[sp[1] - 1]} ${sp[2]} – ${months[ep[1] - 1]} ${ep[2]}, ${ep[0]}`;
      }
      return `${months[sp[1] - 1]} ${sp[2]}, ${sp[0]} – ${months[ep[1] - 1]} ${ep[2]}, ${ep[0]}`;
    }
    return sp[0] === ep[0]
      ? `${startStr} – ${String(ep[1]).padStart(2, '0')}-${String(ep[2]).padStart(2, '0')}`
      : `${startStr} – ${endStr}`;
  }

  function setClassFlag(node, cls, active) {
    if (!node || !node.classList) return;
    if (active) node.classList.add(cls);
    else node.classList.remove(cls);
  }

  function applyModelSeriesFocusHighlight() {
    const focusKey = modelUsageHoveredKey || modelUsageLockedKey || null;
    const barsEl = el('model-usage-bars');
    const legendEl = el('model-usage-legend');
    if (barsEl && barsEl.children) {
      for (const col of Array.from(barsEl.children)) {
        for (const child of Array.from(col.children || [])) {
          if (String(child.className || '').includes('model-usage-stack')) {
            for (const seg of Array.from(child.children || [])) {
              const k = seg.getAttribute?.('data-series-key');
              setClassFlag(seg, 'is-dimmed', Boolean(focusKey && k !== focusKey));
            }
          }
        }
      }
    }
    if (legendEl && legendEl.children) {
      for (const card of Array.from(legendEl.children)) {
        const k = card.getAttribute?.('data-series-key');
        setClassFlag(card, 'is-dimmed', Boolean(focusKey && k !== focusKey));
        setClassFlag(card, 'is-locked', Boolean(modelUsageLockedKey && k === modelUsageLockedKey));
      }
    }
  }

  function renderModelUsageView() {
    const viewEl = el('model-usage-view');
    if (!viewEl) return;

    setPillActive(el('model-period-7d'), modelUsagePeriodDays === 7);
    setPillActive(el('model-period-30d'), modelUsagePeriodDays === 30);
    setPillActive(el('model-group-model'), modelUsageGroupBy === 'model');
    setPillActive(el('model-group-variant'), modelUsageGroupBy === 'variant');
    setPillActive(el('model-metric-total'), modelUsageMetric === 'total');
    setPillActive(el('model-metric-nocache'), modelUsageMetric === 'noCache');
    setPillActive(el('model-scale-mixed'), modelUsageScaleMode === 'mixed');
    setPillActive(el('model-scale-linear'), modelUsageScaleMode === 'linear');

    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    if (!core || typeof core.summarizeModelUsageWindow !== 'function') return;

    const todayStr = formatLocalYmd(new Date());
    const todayDate = new Date(todayStr + 'T00:00:00');
    const endDt = new Date(todayDate.getTime() - modelUsageOffsetDays * 86400000);
    const endDate = formatLocalYmd(endDt);

    const bySrcModel = ANTIGRAVITY_TOKEN_DATA.dailyModelMapBySource || {};
    const dailyModelMap = bySrcModel[activeTokenSource] || bySrcModel.all || ANTIGRAVITY_TOKEN_DATA.dailyModelMap || {};

    const isLightTone = host.getAttribute?.('data-theme') === 'light' || host.getAttribute?.('data-panel-tone') === 'light';
    const themeAccent = customColors?.tokenAccent || (typeof heatPreset !== 'undefined' && heatPreset !== 'purple' && typeof getEffectiveHeatmapScale === 'function'
      ? getEffectiveHeatmapScale()[3]
      : '');
    const summary = core.summarizeModelUsageWindow(dailyModelMap, {
      periodDays: modelUsagePeriodDays,
      endDate,
      groupBy: modelUsageGroupBy,
      metric: modelUsageMetric,
      hideUnattributed: modelUsageHideUnattr,
      theme: isLightTone ? 'light' : 'dark',
      accentColor: themeAccent || undefined,
      modelMetaByKey: ANTIGRAVITY_TOKEN_DATA.modelMetaByKey,
      unattributedLabel: t('modelsUsage.unattributed')
    });

    // 长尾折叠：图例大于 6 项时保留 Top 5 独立颜色 + 第 6 项「其他模型/档位」
    let effectiveLegend = Array.isArray(summary.legend) ? summary.legend.slice() : [];
    const foldedKeys = new Set();
    if (effectiveLegend.length > 6) {
      const top5 = effectiveLegend.slice(0, 5);
      const tail = effectiveLegend.slice(5);
      let otherTokens = 0;
      let otherSteps = 0;
      tail.forEach(item => {
        foldedKeys.add(item.key);
        otherTokens += Number(item.tokens) || 0;
        otherSteps += Number(item.steps) || 0;
      });
      const winTot = Math.max(1, Number(summary.windowTotalTokens) || 0);
      const otherPct = (otherTokens / winTot) * 100;
      top5.push({
        key: '__other_series__',
        label: t('modelsUsage.otherSeries'),
        color: '#71717a',
        tokens: otherTokens,
        steps: otherSteps,
        pct: otherPct,
        pctLabel: otherPct < 0.1 && otherTokens > 0 ? '<0.1%' : `${otherPct.toFixed(1)}%`
      });
      effectiveLegend = top5;
    }

    if (modelUsageLockedKey && !effectiveLegend.some(it => it.key === modelUsageLockedKey)) {
      modelUsageLockedKey = null;
    }

    const rangeLbl = el('model-usage-range-label');
    if (rangeLbl) rangeLbl.textContent = formatModelRangeLabel(summary.startDate, summary.endDate);
    const winTotEl = el('model-usage-window-total');
    if (winTotEl) winTotEl.textContent = `${formatCompactTokenCount(summary.windowTotalTokens)} Tokens`;

    const unattrBtn = el('model-toggle-unattr');
    if (unattrBtn) {
      const showBtn = summary.hasUnattributed || modelUsageHideUnattr;
      unattrBtn.style.display = showBtn ? 'inline-flex' : 'none';
      setPillActive(unattrBtn, modelUsageHideUnattr);
      unattrBtn.textContent = modelUsageHideUnattr ? t('modelsUsage.showUnattr') : t('modelsUsage.hideUnattr');
    }

    const firstUse = ANTIGRAVITY_TOKEN_DATA.firstUseDate || ANTIGRAVITY_TOKEN_DATA.summary?.firstUseDate || null;
    const todayModelStr = formatLocalYmd(new Date());
    const allModelDates = Object.keys(dailyModelMap || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayModelStr).sort();
    const earliestKnown = allModelDates[0] && (!firstUse || allModelDates[0] < firstUse) ? allModelDates[0] : firstUse;
    const prevBtn = el('btn-model-win-prev');
    const nextBtn = el('btn-model-win-next');
    if (prevBtn) prevBtn.disabled = Boolean(earliestKnown && summary.startDate <= earliestKnown);
    if (nextBtn) nextBtn.disabled = modelUsageOffsetDays <= 0;

    const chartPxHeight = 140;
    const env = typeof core.resolveScaleEnvelope === 'function'
      ? core.resolveScaleEnvelope(summary.maxDayTotal, 'dailyBar')
      : { tier: '500M', anchor: 500e6, hCap: 1.0, refTicks: [1e6, 10e6, 100e6, 500e6], overflowThreshold: 500e6 };

    const gridWrap = el('model-usage-gridlines');
    const maxLblEl = el('model-chart-max-lbl');
    if (gridWrap) {
      const childrenArr = Array.from(gridWrap.children || []);
      const baseLines = [];
      childrenArr.forEach(node => {
        const cls = String(node.className || '');
        if (cls.includes('model-usage-tick-line')) {
          node.remove?.();
        } else {
          baseLines.push(node);
        }
      });
      if (modelUsageScaleMode === 'mixed' && typeof core.mapBarHeightPx === 'function') {
        gridWrap.style.display = 'block';
        baseLines.forEach(gl => { gl.style.display = 'none'; });
        const ticks = Array.isArray(env.refTicks) ? env.refTicks : [];
        const lastTick = ticks.length ? ticks[ticks.length - 1] : 0;
        ticks.forEach(tVal => {
          if (!(tVal > 0)) return;
          const pos = core.mapBarHeightPx(tVal, env, chartPxHeight, { mode: 'mixed', scaleKind: 'dailyBar' });
          const tickLine = document.createElement('div');
          tickLine.className = 'model-usage-tick-line';
          tickLine.style.bottom = `${pos.height.toFixed(1)}px`;
          const tickLbl = document.createElement('span');
          tickLbl.className = 'model-usage-tick-lbl';
          const isOverflowTop = Boolean(env.overflow && tVal === lastTick);
          tickLbl.textContent = isOverflowTop ? `${formatCompactTokenCount(tVal)}+` : formatCompactTokenCount(tVal);
          tickLine.appendChild(tickLbl);
          gridWrap.appendChild(tickLine);
        });
        if (maxLblEl) {
          maxLblEl.textContent = (env.overflow && summary.maxDayTotal > 0)
            ? formatCompactTokenCount(summary.maxDayTotal)
            : '';
        }
      } else {
        gridWrap.style.display = 'flex';
        gridWrap.style.flexDirection = 'column';
        gridWrap.style.justifyContent = 'space-between';
        baseLines.forEach(gl => { gl.style.display = 'block'; });
        if (maxLblEl) {
          maxLblEl.textContent = summary.maxDayTotal > 0 ? formatCompactTokenCount(summary.maxDayTotal) : '';
        }
      }
    } else if (maxLblEl) {
      maxLblEl.textContent = summary.maxDayTotal > 0 ? formatCompactTokenCount(summary.maxDayTotal) : '';
    }

    const barsEl = el('model-usage-bars');
    const xaxisEl = el('model-usage-xaxis');
    const legendEl = el('model-usage-legend');
    const emptyEl = el('model-usage-empty');
    const chartWrap = el('model-usage-chart-wrap');

    const hasAnyData = summary.windowTotalTokens > 0;
    if (emptyEl) emptyEl.style.display = hasAnyData ? 'none' : 'block';
    if (chartWrap) chartWrap.style.display = hasAnyData ? 'block' : 'none';
    if (chartWrap) chartWrap.setAttribute('data-scale-mode', modelUsageScaleMode);
    if (chartWrap) chartWrap.setAttribute('data-scale-tier', env.tier || '');

    const isCompact30 = modelUsagePeriodDays === 30;
    if (barsEl) {
      if (isCompact30) barsEl.classList?.add('compact-30');
      else barsEl.classList?.remove('compact-30');
      barsEl.replaceChildren();
    }
    if (xaxisEl) {
      if (isCompact30) xaxisEl.classList?.add('compact-30');
      else xaxisEl.classList?.remove('compact-30');
      xaxisEl.replaceChildren();
    }

    const anchorIndices = isCompact30
      ? new Set([0, 7, 14, 21, 29])
      : new Set([0, 1, 2, 3, 4, 5, 6]);
    const focusKey = modelUsageHoveredKey || modelUsageLockedKey || null;

    summary.days.forEach((day, idx) => {
      if (barsEl) {
        const col = document.createElement('div');
        col.className = 'model-usage-col';
        col.setAttribute('data-date', day.date);
        col.setAttribute('data-tokens', String(day.total || 0));

        // 折叠长尾段并保持真实 Top 顺序（column-reverse 下 index 0 在零基线底部）
        const segList = [];
        let otherSegTok = 0;
        (day.segments || []).forEach(seg => {
          if (foldedKeys.has(seg.key)) {
            otherSegTok += Number(seg.tokens) || 0;
          } else {
            segList.push({ ...seg, value: Number(seg.tokens) || 0 });
          }
        });
        if (otherSegTok > 0) {
          segList.push({
            key: '__other_series__',
            label: t('modelsUsage.otherSeries'),
            color: '#71717a',
            tokens: otherSegTok,
            value: otherSegTok,
            pct: day.total > 0 ? (otherSegTok / day.total) * 100 : 0
          });
        }
        // 点击锁定单系列时将该系列移至 0 基线底部（数组首位）
        if (modelUsageLockedKey) {
          const lockIdx = segList.findIndex(s => s.key === modelUsageLockedKey);
          if (lockIdx > 0) {
            const [lockedSeg] = segList.splice(lockIdx, 1);
            segList.unshift(lockedSeg);
          }
        }

        if (day.total > 0 && summary.maxDayTotal > 0 && segList.length > 0) {
          const barInfo = typeof core.mapBarHeightPx === 'function'
            ? core.mapBarHeightPx(day.total, env, chartPxHeight, { mode: modelUsageScaleMode, linearMax: summary.maxDayTotal, scaleKind: 'dailyBar' })
            : { height: Math.max(4, (day.total / summary.maxDayTotal) * chartPxHeight), overflow: false };
          const totalH = barInfo.height;
          const stack = document.createElement('div');
          stack.className = `model-usage-stack${barInfo.overflow && modelUsageScaleMode === 'mixed' ? ' is-overflow' : ''}`;
          stack.style.height = `${totalH.toFixed(4)}px`;
          stack.setAttribute('data-total-height', totalH.toFixed(4));

          const alloc = typeof core.allocateStackedSegmentHeights === 'function'
            ? core.allocateStackedSegmentHeights(segList, totalH, 1.5)
            : segList.map(s => ({ ...s, heightPx: (s.value / Math.max(1, day.total)) * totalH, rawRatio: s.value / Math.max(1, day.total) }));

          alloc.forEach(seg => {
            const segEl = document.createElement('div');
            segEl.className = `model-usage-seg${focusKey && seg.key !== focusKey ? ' is-dimmed' : ''}`;
            segEl.setAttribute('data-series-key', seg.key);
            segEl.setAttribute('data-raw-pct', (seg.rawRatio * 100).toFixed(2));
            segEl.style.height = `${seg.heightPx.toFixed(4)}px`;
            segEl.style.background = seg.color;
            stack.appendChild(segEl);
          });
          col.appendChild(stack);
        } else {
          const emptyBar = document.createElement('div');
          emptyBar.className = 'model-usage-empty-bar';
          col.appendChild(emptyBar);
        }

        const showBarPop = () => {
          const hp = el('heat-pop');
          const hpDate = el('heat-pop-date');
          const hpVal = el('heat-pop-val');
          const hpDet = el('heat-pop-det');
          if (!hp || !hpDate || !hpVal || !hpDet) return;
          hpDate.textContent = day.date + (day.date === todayStr ? t('heat.today') : '');
          hpVal.textContent = day.total > 0 ? `${formatCompactTokenCount(day.total)} Tokens` : '0 Tokens';
          hpDet.replaceChildren();
          if (day.segments.length > 0) {
            hpDet.style.display = 'flex';
            hpDet.style.flexDirection = 'column';
            hpDet.style.gap = '3px';
            day.segments.slice(0, 6).forEach(seg => {
              const row = document.createElement('div');
              row.style.display = 'flex';
              row.style.justifyContent = 'space-between';
              row.style.alignItems = 'center';
              row.style.gap = '10px';
              row.style.fontSize = '10.5px';
              const left = document.createElement('span');
              left.style.display = 'inline-flex';
              left.style.alignItems = 'center';
              left.style.gap = '5px';
              const dot = document.createElement('span');
              dot.style.display = 'inline-block';
              dot.style.width = '6px';
              dot.style.height = '6px';
              dot.style.borderRadius = '999px';
              dot.style.background = seg.color;
              const nm = document.createElement('span');
              nm.textContent = seg.label;
              left.appendChild(dot);
              left.appendChild(nm);
              const right = document.createElement('span');
              right.textContent = `${formatCompactTokenCount(seg.tokens)} (${Math.round(seg.pct * 10) / 10}%)`;
              row.appendChild(left);
              row.appendChild(right);
              hpDet.appendChild(row);
            });
          } else {
            hpDet.style.display = 'none';
          }
          const r = col.getBoundingClientRect();
          hp.style.left = `${r.left + r.width / 2}px`;
          hp.style.top = `${r.top - 6}px`;
          hp.style.opacity = '1';
        };
        col.addEventListener('mouseenter', showBarPop);
        col.addEventListener('mouseleave', hidePopover);
        col.addEventListener('click', showBarPop);
        barsEl.appendChild(col);
      }

      if (xaxisEl) {
        const lbl = document.createElement('div');
        lbl.className = 'model-usage-xlabel';
        lbl.textContent = anchorIndices.has(idx) ? formatModelDateShort(day.date) : '';
        xaxisEl.appendChild(lbl);
      }
    });

    if (legendEl) {
      legendEl.replaceChildren();
      effectiveLegend.forEach(item => {
        const card = document.createElement('div');
        card.className = `model-legend-item${focusKey && item.key !== focusKey ? ' is-dimmed' : ''}${modelUsageLockedKey === item.key ? ' is-locked' : ''}`;
        card.setAttribute('data-series-key', item.key);
        const bar = document.createElement('div');
        bar.className = 'model-legend-bar';
        bar.style.background = item.color;

        const textWrap = document.createElement('div');
        textWrap.className = 'model-legend-text';

        const nameEl = document.createElement('div');
        nameEl.className = 'model-legend-name';
        nameEl.textContent = item.label;
        nameEl.title = item.label;

        const valRow = document.createElement('div');
        valRow.className = 'model-legend-val-row';

        const pctEl = document.createElement('span');
        pctEl.className = 'model-legend-pct';
        pctEl.textContent = item.pctLabel;

        const metaEl = document.createElement('span');
        metaEl.className = 'model-legend-meta';
        metaEl.textContent = `${formatCompactTokenCount(item.tokens)} · ${t('modelsUsage.stepsSuffix', { n: item.steps })}`;

        valRow.appendChild(pctEl);
        valRow.appendChild(metaEl);
        textWrap.appendChild(nameEl);
        textWrap.appendChild(valRow);
        card.appendChild(bar);
        card.appendChild(textWrap);

        card.addEventListener('mouseenter', () => {
          modelUsageHoveredKey = item.key;
          applyModelSeriesFocusHighlight();
        });
        card.addEventListener('mouseleave', () => {
          if (modelUsageHoveredKey === item.key) modelUsageHoveredKey = null;
          applyModelSeriesFocusHighlight();
        });
        card.addEventListener('click', () => {
          modelUsageLockedKey = (modelUsageLockedKey === item.key) ? null : item.key;
          renderModelUsageView();
        });
        legendEl.appendChild(card);
      });
    }
  }

  let reqLogStatusFilter = 'all'; // 'all' | 'success' | 'error'
  let reqLogSortBy = defaultViewPrefs.reqLogSortBy;
  let reqLogPageLimit = 50;
  let reqLogLastRenderedSig = '';
  let lastRequestsLiveSyncAt = 0;

  // Antigravity 彩色静态矢量图标（构建期由 assets/antigravity-color.svg 离线内嵌）
  const AG_METER_AGENT_SVG_DATA_URI = '__AG_ANTIGRAVITY_COLOR_SVG_DATA_URI__';

  function createAntigravityAgentIcon() {
    const wrap = document.createElement('span');
    wrap.className = 'req-agent-icon';
    wrap.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = AG_METER_AGENT_SVG_DATA_URI;
    img.width = 14;
    img.height = 14;
    img.alt = 'Antigravity';
    img.style.cssText = 'width:100%;height:100%;object-fit:contain;display:block;background:transparent;';
    wrap.appendChild(img);
    return wrap;
  }

  function formatReqCompactTokens(val) {
    if (val == null || !Number.isFinite(Number(val))) return '—';
    const n = Math.max(0, Number(val));
    if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(Math.round(n));
  }

  function formatReqCacheHit(rec) {
    const inp = Math.max(0, Number(rec?.inputTokens || 0)) + Math.max(0, Number(rec?.cacheWriteTokens ?? rec?.cacheCreationInputTokens ?? 0));
    const cache = Math.max(0, Number(rec?.cacheReadTokens || 0));
    const totalIn = inp + cache;
    if (totalIn <= 0) return '—';
    const rawPct = rec?.cacheReadPct != null && Number.isFinite(Number(rec.cacheReadPct))
      ? Number(rec.cacheReadPct)
      : ((cache / totalIn) * 100);
    if (rawPct <= 0) return '0%';
    const rounded1 = Math.round(rawPct * 10) / 10;
    if (rounded1 >= 100) return '100%';
    if (Math.abs(rounded1 - Math.round(rounded1)) < 0.05) return `${Math.round(rounded1)}%`;
    if (rounded1 >= 99) return `${rounded1.toFixed(1)}%`;
    return `${Math.round(rounded1)}%`;
  }

  function formatReqCost(rec) {
    if (rec && isRendererFailedCall(rec)) {
      const fUsd = Number(rec.failedCostUSD || 0);
      const tip = currentPanelLanguage === 'en'
        ? (fUsd > 0 ? `Failed/canceled — excluded from billed spend (~$${fUsd.toFixed(3)})` : 'Failed/canceled — excluded from billed spend')
        : (fUsd > 0 ? `失败/超时未计入有效花费（理论未计费约 $${fUsd.toFixed(3)}）` : '失败/超时未计入有效花费');
      return { text: '$0.000', unpriced: true, tooltip: tip };
    }
    let isPriced = Boolean(rec?.isPriced && rec.costUSD != null && Number.isFinite(Number(rec.costUSD)));
    let usd = isPriced ? Math.max(0, Number(rec.costUSD)) : null;
    if (!isPriced && rec && typeof calculateRequestApiCost === 'function') {
      const calc = calculateRequestApiCost(rec);
      if (calc?.isPriced && calc.costUSD != null && Number.isFinite(Number(calc.costUSD))) {
        isPriced = true;
        usd = Math.max(0, Number(calc.costUSD));
      }
    }
    if (!isPriced || usd == null) {
      return { text: '—', unpriced: true, tooltip: '' };
    }
    const text = usd >= 10 ? ('$' + usd.toFixed(2)) : ('$' + usd.toFixed(3));
    const tooltip = typeof formatUsdMetricTooltip === 'function' ? formatUsdMetricTooltip(usd) : text;
    return { text, unpriced: false, tooltip };
  }

  function formatReqDurationSec(sec) {
    if (sec == null || !Number.isFinite(Number(sec)) || Number(sec) <= 0) return '—';
    const s = Number(sec);
    if (s >= 60) {
      const m = Math.floor(s / 60);
      const rem = Math.round(s % 60);
      return t('reqLog.unit.minSec', { m, s: rem });
    }
    const val = s < 10 ? String(Number(s.toFixed(1))) : String(Math.round(s));
    return t('reqLog.unit.sec', { val });
  }

  function getReqDurationToneClass(sec) {
    if (sec == null || !Number.isFinite(Number(sec)) || Number(sec) <= 0) return '';
    const s = Number(sec);
    if (s < 8) return 'req-dur-fast';
    if (s < 20) return 'req-dur-mid';
    return 'req-dur-slow';
  }

  function resolveReqSpeedDisplayInfo(rec) {
    if (!rec) return { text: '—', tooltip: '', calculable: false, rawSpeed: null, source: 'unavailable', reasonCode: 'missing_record', isShortStream: false };
    const info = typeof resolveRequestRowSpeed === 'function'
      ? resolveRequestRowSpeed(rec)
      : null;
    if (!info) return { text: '—', tooltip: '', calculable: false, rawSpeed: null, source: 'unavailable', reasonCode: 'missing_record', isShortStream: false };
    if (info.calculable && info.speed != null && Number.isFinite(info.speed) && info.speed > 0) {
      const displayVal = Number(info.speed.toFixed(1));
      let tooltip = '';
      if (info.isShortStream && info.streamingSec != null) {
        tooltip = t('reqLog.speedShortNote', { sec: Number(Number(info.streamingSec).toFixed(4)) });
      } else if (info.source === 'overall') {
        tooltip = t('reqLog.speedOverallNote');
      }
      return {
        text: t('reqLog.unit.tps', { val: displayVal }),
        tooltip,
        calculable: true,
        rawSpeed: info.rawSpeed ?? info.speed,
        source: info.source,
        reasonCode: null,
        isShortStream: Boolean(info.isShortStream)
      };
    }
    const reasonKey = info.reasonCode ? `reqLog.speedReason.${info.reasonCode}` : 'reqLog.speedReason.missing_duration';
    return {
      text: '—',
      tooltip: t(reasonKey),
      calculable: false,
      rawSpeed: null,
      source: info.source || 'unavailable',
      reasonCode: info.reasonCode || 'missing_duration',
      isShortStream: false
    };
  }

  function formatReqSpeed(rec) {
    return resolveReqSpeedDisplayInfo(rec).text;
  }

  function resolveReqStatusInfo(rec) {
    const out = String(rec?.outcomeStatus || '').toLowerCase();
    const isStreaming = rec?.status === 'streaming' || out === 'streaming';
    if (isStreaming) {
      return { cls: 'is-streaming', label: t('reqLog.status.streaming'), isError: false, isStreaming: true };
    }
    if (!rec?.error && (!out || out === 'success' || out === 'final')) {
      return { cls: 'is-ok', label: t('reqLog.status.success'), isError: false, isStreaming: false };
    }
    if (out === 'exceeded') return { cls: 'is-err', label: t('reqLog.status.exceeded'), isError: true, isStreaming: false };
    if (out === 'rate_limited_temp') return { cls: 'is-warn', label: t('reqLog.status.rateLimitedTemp'), isError: true, isStreaming: false };
    if (out === 'rate_limited') return { cls: 'is-warn', label: t('reqLog.status.rateLimited'), isError: true, isStreaming: false };
    if (out === 'upstream_stall_timeout') return { cls: 'is-warn', label: t('reqLog.status.upstreamTimeout'), isError: true, isStreaming: false };
    if (out === 'quota_exhausted') return { cls: 'is-err', label: t('reqLog.status.quotaExhausted'), isError: true, isStreaming: false };
    if (out === 'network' || out === 'service_unavailable') return { cls: 'is-err', label: t('reqLog.status.network'), isError: true, isStreaming: false };
    if (out === 'network_or_unknown') {
      const sub = String(rec?.errorClassification?.subKind || '').toLowerCase();
      return { cls: 'is-err', label: sub === 'network' ? t('reqLog.status.network') : t('reqLog.status.unknown'), isError: true, isStreaming: false };
    }
    if (out === 'auth_error') return { cls: 'is-err', label: t('reqLog.status.authError'), isError: true, isStreaming: false };
    if (out === 'canceled') return { cls: 'is-err', label: t('reqLog.status.canceled'), isError: true, isStreaming: false };
    return { cls: 'is-err', label: t('reqLog.status.failed'), isError: true, isStreaming: false };
  }

  function formatReqRequestedModel(rec, actualInfo = null) {
    if (!rec) return { text: '—', tooltip: '' };
    const configs = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
    const avail = state.scan?.userStatus?.availableModels || null;
    const rawCand = rec.requestedModel || rec.requestedModelRaw || null;
    if (!rawCand) return { text: '—', tooltip: '' };
    const meta = typeof resolveRequestedModelDisplay === 'function'
      ? resolveRequestedModelDisplay(rawCand, configs, avail)
      : { text: String(rawCand), rawId: String(rawCand), stableId: null };
    const dispText = meta.text || '—';
    const tipParts = [];
    const rawOrigin = rec.requestedModelRaw || meta.rawId || '';
    if (rawOrigin && rawOrigin !== dispText) {
      tipParts.push(t('reqLog.requestedRawTip', { raw: rawOrigin }));
    }
    if (dispText !== '—' && actualInfo?.text && actualInfo.text !== '—') {
      const normReq = typeof normalizeModelId === 'function' ? (normalizeModelId(meta.stableId || dispText) || dispText.toLowerCase()) : dispText.toLowerCase();
      const normAct = typeof normalizeModelId === 'function' ? (normalizeModelId(actualInfo.text) || actualInfo.text.toLowerCase()) : actualInfo.text.toLowerCase();
      if (normReq && normAct && normReq !== normAct) {
        tipParts.push(t('reqLog.requestedDiffTip', { req: dispText, act: actualInfo.text }));
      }
    }
    return { text: dispText, tooltip: tipParts.join(' · ') };
  }

  function formatReqActualModel(rec) {
    if (!rec) return { text: '—', tooltip: '' };
    const cleanId = (v) => {
      const s = String(v || '').trim();
      if (!s || s === 'unattributed' || /^model_placeholder_/i.test(s) || /^unknown$/i.test(s)) return '';
      return s;
    };
    const key = cleanId(rec.modelKey);
    const exact = cleanId(rec.modelExactId);
    const rawM = cleanId(rec.model);
    const displayText = key || exact || rawM || (typeof formatCallModelTitle === 'function' ? formatCallModelTitle(rec) : '—');
    const tipParts = [];
    if (rec.modelLabel) tipParts.push(rec.modelLabel);
    if (rec.effort) tipParts.push(rec.effort);
    if (exact && exact !== displayText) tipParts.push(exact);
    else if (displayText && displayText !== '—' && !tipParts.length) tipParts.push(displayText);
    return { text: displayText || '—', tooltip: tipParts.join(' · ') };
  }

  function formatReqLocalYmd(d) {
    const dt = d instanceof Date ? d : new Date(d || Date.now());
    const pad2 = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function formatReqTimeParts(rec) {
    const rawTs = Number(rec?.timestamp) || (rec?.created_at ? Date.parse(rec.created_at) : NaN);
    if (!Number.isFinite(rawTs) || rawTs <= 0) return { text: '—', tooltip: '', dateKey: rec?.date || '' };
    const d = new Date(rawTs);
    const pad2 = n => String(n).padStart(2, '0');
    const hhmmss = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    const ymd = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    return { text: hhmmss, tooltip: `${ymd} ${hhmmss}`, dateKey: ymd };
  }

  function resolveReqProviderDisplay(rec) {
    const baseText = t('reqLog.provider.localSession');
    const tipParts = [baseText];
    if (rec?.cascadeId) tipParts.push(`#${String(rec.cascadeId).slice(0, 8)}`);
    return { text: baseText, tooltip: tipParts.join(' · ') };
  }

  function buildLiveCallOverlayRecord(rawCall, fallbackScopeKey) {
    if (!rawCall || typeof rawCall !== 'object') return null;
    const inp = Math.max(0, Number(rawCall.inputTokens ?? 0) || 0);
    const cw = Math.max(0, Number(rawCall.cacheWriteTokens ?? rawCall.cacheCreationInputTokens ?? 0) || 0);
    const cache = Math.max(0, Number(rawCall.cacheReadTokens ?? rawCall.cacheTokens ?? 0) || 0);
    const outp = Math.max(0, Number(rawCall.outputTokens ?? 0) || 0);
    const tot = inp + cw + cache + outp;
    const isStreaming = rawCall.status === 'streaming' || rawCall.outcomeStatus === 'streaming';
    if (tot <= 0 && !rawCall.error && !isStreaming) return null;
    const ts = Number(rawCall.timestamp) || (rawCall.created_at ? Date.parse(rawCall.created_at) : Date.now());
    const ttftSec = (rawCall.ttftSec != null && Number.isFinite(Number(rawCall.ttftSec)) && Number(rawCall.ttftSec) >= 0)
      ? Number(Number(rawCall.ttftSec).toFixed(4))
      : null;
    const streamingSec = (rawCall.streamingSec != null && Number.isFinite(Number(rawCall.streamingSec)) && Number(rawCall.streamingSec) >= 0)
      ? Number(Number(rawCall.streamingSec).toFixed(4))
      : null;
    let durationSec = (rawCall.durationSec != null && Number.isFinite(Number(rawCall.durationSec)) && Number(rawCall.durationSec) > 0)
      ? Number(Number(rawCall.durationSec).toFixed(4))
      : ((ttftSec !== null && streamingSec !== null) ? Number((ttftSec + streamingSec).toFixed(4)) : (streamingSec || ttftSec || null));
    if (isStreaming && durationSec == null && Number.isFinite(ts)) {
      const liveElapsed = (Date.now() - ts) / 1000;
      if (liveElapsed > 0 && liveElapsed < 3600) durationSec = Number(liveElapsed.toFixed(4));
    }
    const tps = (rawCall.tps != null && Number.isFinite(Number(rawCall.tps)) && Number(rawCall.tps) > 0)
      ? Number(Number(rawCall.tps).toFixed(1))
      : ((outp > 0 && durationSec > 0) ? Number((outp / durationSec).toFixed(1)) : null);
    const streamingTps = (rawCall.streamingTps != null && Number.isFinite(Number(rawCall.streamingTps)) && Number(rawCall.streamingTps) > 0)
      ? Number(Number(rawCall.streamingTps).toFixed(1))
      : ((outp > 0 && streamingSec != null && streamingSec > 0) ? Number((outp / streamingSec).toFixed(1)) : null);
    const configsList = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
    const availMap = state.scan?.userStatus?.availableModels || null;
    const reqMeta = typeof resolveRequestedModelDisplay === 'function'
      ? resolveRequestedModelDisplay(rawCall.requestedModel || rawCall.requestedModelRaw || null, configsList, availMap)
      : { text: rawCall.requestedModel ? String(rawCall.requestedModel) : null, rawId: rawCall.requestedModelRaw || null };
    const totalIn = inp + cw + cache;
    const cacheReadPct = totalIn > 0 ? Number(((cache / totalIn) * 100).toFixed(1)) : null;
    const isFailed = isRendererFailedCall(rawCall);
    let isPriced = Boolean(rawCall.isPriced);
    let costUSD = isPriced && Number.isFinite(Number(rawCall.costUSD)) ? Number(rawCall.costUSD) : null;
    let failedCostUSD = isFailed ? Math.max(0, Number(rawCall.failedCostUSD || costUSD || 0)) : 0;
    let modelKey = rawCall.modelKey || null;
    if ((!isPriced || isFailed) && typeof calculateRequestApiCost === 'function' && (rawCall.model || rawCall.modelExactId || modelKey) && tot > 0) {
      const calc = calculateRequestApiCost({
        ...rawCall,
        inputTokens: inp,
        cacheWriteTokens: cw,
        cacheReadTokens: cache,
        cacheTokens: cache,
        outputTokens: outp,
        totalTokens: tot
      });
      if (calc?.isPriced) {
        isPriced = true;
        if (isFailed) {
          costUSD = 0;
          failedCostUSD = Number(calc.costUSD || 0);
        } else {
          costUSD = Number(calc.costUSD || 0);
        }
        if (!modelKey && calc.modelKey) modelKey = calc.modelKey;
      }
    } else if (isFailed) {
      costUSD = 0;
    }
    return {
      callId: rawCall.callId || null,
      cascadeId: rawCall.cascadeId || state.route || null,
      stepIndex: Number.isInteger(rawCall.stepIndex) ? rawCall.stepIndex : null,
      timestamp: Number.isFinite(ts) && ts > 0 ? ts : Date.now(),
      created_at: rawCall.created_at || new Date(Number.isFinite(ts) && ts > 0 ? ts : Date.now()).toISOString(),
      date: rawCall.date || formatReqLocalYmd(new Date(Number.isFinite(ts) && ts > 0 ? ts : Date.now())),
      source: rawCall.source === 'cli' ? 'cli' : (rawCall.source === 'ide' ? 'ide' : 'desktop'),
      agentRole: rawCall.agentRole || 'main',
      subagentType: rawCall.subagentType || null,
      requestedModel: reqMeta?.text || null,
      ...(reqMeta?.rawId && reqMeta.rawId !== reqMeta.text ? { requestedModelRaw: reqMeta.rawId } : (rawCall.requestedModelRaw ? { requestedModelRaw: rawCall.requestedModelRaw } : {})),
      model: rawCall.model || rawCall.modelExactId || modelKey || '',
      modelExactId: rawCall.modelExactId || null,
      modelKey: modelKey || (typeof normalizeModelId === 'function' ? normalizeModelId(rawCall.modelExactId || rawCall.model || '') : null),
      modelLabel: rawCall.modelLabel || null,
      effort: rawCall.effort || null,
      accountScopeKey: rawCall.accountScopeKey || (rawCall.liveRealtimeConfirmed === true ? fallbackScopeKey : null) || null,
      inputTokens: inp,
      ...(cw > 0 ? { cacheWriteTokens: cw, cacheCreationInputTokens: cw } : {}),
      cacheReadTokens: cache,
      outputTokens: outp,
      ...(isFailed ? { isFailed: true, failedCostUSD } : {}),
      thinkingTokens: Math.max(0, Number(rawCall.thinkingTokens || 0) || 0),
      totalTokens: tot,
      cacheReadPct,
      costUSD,
      isPriced,
      ttftSec,
      streamingSec,
      durationSec,
      tps,
      streamingTps,
      status: isStreaming ? 'streaming' : 'final',
      outcomeStatus: rawCall.outcomeStatus || (rawCall.error ? 'failed' : (isStreaming ? 'streaming' : 'success')),
      error: rawCall.error ? String(rawCall.error).slice(0, 200) : null
    };
  }

  function collectMergedRequestLogs() {
    const byId = new Map();
    const stepKeyToId = new Map();
    const makeStepLookupKey = (rec) => {
      if (!rec || !rec.cascadeId || !Number.isInteger(rec.stepIndex) || rec.stepIndex < 0) return '';
      return `${rec.source || 'desktop'}:${String(rec.cascadeId).toLowerCase()}#${rec.stepIndex}`;
    };
    const persisted = Array.isArray(ANTIGRAVITY_TOKEN_DATA.recentRequestLogs) ? ANTIGRAVITY_TOKEN_DATA.recentRequestLogs : [];
    for (const r of persisted) {
      if (!r || typeof r !== 'object') continue;
      const k = String(r.callId || `${r.source || 'desktop'}:${r.cascadeId || ''}:${r.stepIndex ?? ''}:${r.timestamp || 0}`);
      byId.set(k, r);
      const sk = makeStepLookupKey(r);
      if (sk && !stepKeyToId.has(sk)) stepKeyToId.set(sk, k);
    }

    const curAcctScope = ANTIGRAVITY_TOKEN_DATA.rawPayload?.accountScopeKey || null;
    if (Array.isArray(state.sessionCalls) && state.sessionCalls.length > 0) {
      for (const raw of state.sessionCalls) {
        const liveRec = buildLiveCallOverlayRecord(raw, curAcctScope);
        if (!liveRec) continue;
        let k = String(liveRec.callId || `${liveRec.source}:${liveRec.cascadeId || ''}:${liveRec.stepIndex ?? ''}:${liveRec.timestamp}`);
        let prev = byId.get(k);
        if (!prev) {
          const sk = makeStepLookupKey(liveRec);
          const mappedKey = sk ? stepKeyToId.get(sk) : null;
          if (mappedKey && byId.has(mappedKey)) {
            const cand = byId.get(mappedKey);
            const candIsFallback = String(cand?.callId || '').includes('#');
            const liveIsFallback = String(liveRec.callId || '').includes('#');
            const sameUsage = Number(cand?.inputTokens || 0) === Number(liveRec.inputTokens || 0)
              && Number(cand?.outputTokens || 0) === Number(liveRec.outputTokens || 0);
            if (candIsFallback || liveIsFallback || sameUsage) {
              prev = cand;
              if (candIsFallback && !liveIsFallback && liveRec.callId) {
                byId.delete(mappedKey);
                stepKeyToId.set(sk, k);
              } else {
                k = mappedKey;
              }
            }
          }
        }
        if (!prev) {
          byId.set(k, liveRec);
          const sk = makeStepLookupKey(liveRec);
          if (sk && !stepKeyToId.has(sk)) stepKeyToId.set(sk, k);
        } else {
          // 合并实时流式或更完整数据，不丢已有账号归属与计时
          byId.set(k, {
            ...prev,
            ...liveRec,
            callId: (!String(prev.callId || '').includes('#') && prev.callId) ? prev.callId : (liveRec.callId || prev.callId),
            accountScopeKey: prev.accountScopeKey || liveRec.accountScopeKey || null,
            ttftSec: liveRec.ttftSec ?? prev.ttftSec ?? null,
            streamingSec: liveRec.streamingSec ?? prev.streamingSec ?? null,
            durationSec: liveRec.durationSec ?? prev.durationSec ?? null,
            tps: liveRec.tps ?? prev.tps ?? null,
            streamingTps: liveRec.streamingTps ?? prev.streamingTps ?? null,
            requestedModel: liveRec.requestedModel || prev.requestedModel || null,
            requestedModelRaw: liveRec.requestedModelRaw || prev.requestedModelRaw || null,
            modelKey: liveRec.modelKey || prev.modelKey || null,
            modelExactId: liveRec.modelExactId || prev.modelExactId || null,
            modelLabel: liveRec.modelLabel || prev.modelLabel || null
          });
        }
      }
    }

    if (state.livePendingRequest && state.route && state.livePendingRequest.cascadeId === state.route) {
      const isQueuedWait = state.livePendingRequest.stage === 'queued';
      const refStartedAt = Number(state.livePendingRequest.dispatchedAtMs || state.livePendingRequest.startedAtMs || 0);
      const elapsedSec = (!isQueuedWait && refStartedAt > 0)
        ? Math.max(0.1, Number(((Date.now() - refStartedAt) / 1000).toFixed(4)))
        : null;
      const hasNewStreaming = Array.from(byId.values()).some(
        r => r.cascadeId === state.route && r.status === 'streaming' && r.callId !== state.livePendingRequest.baselineCallId
      );
      if (!hasNewStreaming && !isQueuedWait && refStartedAt > 0) {
        const activeModel = state.latest?.model || state.selectedModelId || '';
        const trackedReq = state.lastRequestedModelByCascade?.get?.(state.route)?.requestedModel || null;
        const pendingKey = `__live_pending_${state.route}_${refStartedAt}`;
        byId.set(pendingKey, {
          callId: pendingKey,
          cascadeId: state.route,
          stepIndex: null,
          timestamp: refStartedAt,
          created_at: new Date(refStartedAt).toISOString(),
          date: formatReqLocalYmd(new Date(refStartedAt)),
          source: 'desktop',
          agentRole: 'main',
          subagentType: null,
          requestedModel: trackedReq,
          model: activeModel,
          modelExactId: activeModel || null,
          modelKey: typeof normalizeModelId === 'function' ? normalizeModelId(activeModel) : (activeModel || null),
          modelLabel: null,
          effort: null,
          accountScopeKey: curAcctScope,
          inputTokens: null,
          cacheReadTokens: null,
          outputTokens: null,
          thinkingTokens: 0,
          totalTokens: 0,
          cacheReadPct: null,
          costUSD: null,
          isPriced: false,
          ttftSec: elapsedSec,
          streamingSec: null,
          durationSec: elapsedSec,
          tps: null,
          streamingTps: null,
          status: 'streaming',
          outcomeStatus: 'streaming',
          error: null
        });
      }
    }

    const resolveReqTotalTokens = (rec) => (Number(rec?.inputTokens) || 0) + (Number(rec?.cacheReadTokens) || 0) + (Number(rec?.outputTokens) || 0);
    const allRows = Array.from(byId.values()).sort((a, b) => {
      const aStream = a.status === 'streaming' ? 1 : 0;
      const bStream = b.status === 'streaming' ? 1 : 0;
      if (bStream !== aStream) return bStream - aStream;
      const ta = Number(a.timestamp) || 0;
      const tb = Number(b.timestamp) || 0;
      if (reqLogSortBy === 'tokens_desc') {
        const diff = resolveReqTotalTokens(b) - resolveReqTotalTokens(a);
        if (diff !== 0) return diff;
      } else if (reqLogSortBy === 'cost_desc') {
        const diff = (Number(b.costUSD) || 0) - (Number(a.costUSD) || 0);
        if (Math.abs(diff) > 1e-12) return diff > 0 ? 1 : -1;
      } else if (reqLogSortBy === 'duration_desc') {
        const diff = (Number(b.durationSec) || 0) - (Number(a.durationSec) || 0);
        if (Math.abs(diff) > 1e-9) return diff > 0 ? 1 : -1;
      } else if (reqLogSortBy === 'speed_desc') {
        const sa = resolveReqSpeedDisplayInfo(a);
        const sb = resolveReqSpeedDisplayInfo(b);
        if (sb.calculable !== sa.calculable) return sb.calculable ? 1 : -1;
        const diff = (Number(sb.rawSpeed) || 0) - (Number(sa.rawSpeed) || 0);
        if (Math.abs(diff) > 1e-9) return diff > 0 ? 1 : -1;
      }
      if (tb !== ta) return tb - ta;
      return String(b.callId || '').localeCompare(String(a.callId || ''));
    });

    const filteredByScope = allRows.filter((rec) => {
      if (activeTokenSource === 'desktop' && rec.source !== 'desktop') return false;
      if (activeTokenSource === 'cli' && rec.source !== 'cli') return false;
      if (activeTokenAccountFilter === 'unattributed') {
        if (rec.accountScopeKey) return false;
      } else if (activeTokenAccountFilter !== 'all') {
        if (rec.accountScopeKey !== activeTokenAccountFilter) return false;
      }
      return true;
    });

    const filtered = filteredByScope.filter((rec) => {
      if (reqLogStatusFilter === 'all') return true;
      const st = resolveReqStatusInfo(rec);
      if (reqLogStatusFilter === 'success') return !st.isError;
      if (reqLogStatusFilter === 'error') return st.isError;
      return true;
    });

    return { totalInScope: filteredByScope.length, rows: filtered };
  }

  function renderRequestsLiveView({ force = false } = {}) {
    const viewEl = el('requests-live-view');
    const tbody = el('req-live-tbody');
    const emptyEl = el('req-live-empty');
    const summaryEl = el('req-live-summary');
    const moreWrap = el('req-live-more-wrap');
    const moreBtn = el('btn-req-live-more');
    if (!viewEl || !tbody) return;

    setPillActive(el('req-filter-all'), reqLogStatusFilter === 'all');
    setPillActive(el('req-filter-success'), reqLogStatusFilter === 'success');
    setPillActive(el('req-filter-error'), reqLogStatusFilter === 'error');
    el('req-sort-bar')?.querySelectorAll?.('[data-req-sort]').forEach(btn => {
      const active = btn.getAttribute('data-req-sort') === reqLogSortBy;
      setPillActive(btn, active);
      btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
    });

    const { totalInScope, rows } = collectMergedRequestLogs();
    const oReqVal = el('overflow-requests-val');
    if (oReqVal) oReqVal.textContent = rows.length > 0 ? String(rows.length) : '--';
    const todayStr = formatReqLocalYmd(new Date());
    const todayCount = rows.reduce((acc, r) => acc + ((r.date === todayStr || formatReqTimeParts(r).dateKey === todayStr) ? 1 : 0), 0);
    const limit = Math.max(20, Number(reqLogPageLimit) || 50);
    const visible = rows.slice(0, limit);
    const remaining = Math.max(0, rows.length - visible.length);

    const pricingCat = typeof getDynamicPricingCatalog === 'function' ? getDynamicPricingCatalog() : null;
    const sig = [
      currentPanelLanguage,
      activeTokenSource,
      activeTokenAccountFilter,
      reqLogStatusFilter,
      reqLogSortBy,
      limit,
      totalInScope,
      rows.length,
      todayCount,
      pricingCat?.updatedAt || '',
      pricingCat?.modelCount || 0,
      pricingCat?.customCount || 0,
      visible.slice(0, 6).map(r => `${r.callId || ''}:${r.status}:${r.outcomeStatus}:${r.requestedModel || ''}:${r.inputTokens}:${r.outputTokens}:${r.streamingSec}:${r.streamingTps}:${r.durationSec}:${r.costUSD}`).join(',')
    ].join('|');

    if (!force && sig === reqLogLastRenderedSig) return;
    reqLogLastRenderedSig = sig;

    if (summaryEl) {
      summaryEl.textContent = reqLogStatusFilter === 'all'
        ? t('reqLog.summary', { total: rows.length, today: todayCount })
        : t('reqLog.summaryFiltered', { shown: rows.length, total: totalInScope });
    }

    tbody.replaceChildren();
    if (!visible.length) {
      if (emptyEl) emptyEl.style.display = 'block';
      if (moreWrap) moreWrap.style.display = 'none';
      return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    for (const rec of visible) {
      const tr = document.createElement('tr');
      const statusInfo = resolveReqStatusInfo(rec);
      if (statusInfo.isStreaming) tr.className = 'is-streaming';

      // 1. 时间
      const timeInfo = formatReqTimeParts(rec);
      const tdTime = document.createElement('td');
      tdTime.className = 'req-td-time';
      tdTime.textContent = timeInfo.text;
      if (timeInfo.tooltip) tdTime.title = timeInfo.tooltip;
      tr.appendChild(tdTime);

      // 2. AGENT
      const tdAgent = document.createElement('td');
      const agentWrap = document.createElement('span');
      agentWrap.className = 'req-agent-cell';
      agentWrap.appendChild(createAntigravityAgentIcon());
      const agentLbl = document.createElement('span');
      agentLbl.textContent = rec.source === 'cli' ? 'Antigravity CLI' : (rec.source === 'ide' ? 'Antigravity IDE' : 'Antigravity');
      agentWrap.appendChild(agentLbl);
      if (rec.agentRole === 'subagent') {
        tdAgent.title = rec.subagentType ? `${t('reqLog.tipSubagent')} (${rec.subagentType})` : t('reqLog.tipSubagent');
      }
      tdAgent.appendChild(agentWrap);
      tr.appendChild(tdAgent);

      const modelInfo = formatReqActualModel(rec);

      // 3. 请求模型
      const reqModelInfo = formatReqRequestedModel(rec, modelInfo);
      const tdReqModel = document.createElement('td');
      tdReqModel.className = reqModelInfo.text !== '—' ? 'req-td-model' : 'req-td-muted';
      tdReqModel.textContent = reqModelInfo.text;
      if (reqModelInfo.tooltip) tdReqModel.title = reqModelInfo.tooltip;
      tr.appendChild(tdReqModel);

      // 4. 供应商 · 账号
      const provInfo = resolveReqProviderDisplay(rec);
      const tdProv = document.createElement('td');
      tdProv.className = 'req-td-provider';
      tdProv.textContent = provInfo.text;
      if (provInfo.tooltip) tdProv.title = provInfo.tooltip;
      tr.appendChild(tdProv);

      // 5. 实际模型
      const tdModel = document.createElement('td');
      tdModel.className = 'req-td-model';
      tdModel.textContent = modelInfo.text;
      if (modelInfo.tooltip) tdModel.title = modelInfo.tooltip;
      tr.appendChild(tdModel);

      // 6. 输入
      const tdIn = document.createElement('td');
      tdIn.className = 'req-td-num';
      tdIn.textContent = formatReqCompactTokens(rec.inputTokens);
      if (rec.inputTokens != null) {
        const cacheVal = Math.max(0, Number(rec.cacheReadTokens || 0));
        tdIn.title = t('reqLog.tipInputBreakdown', {
          inp: fmt(rec.inputTokens),
          cache: fmt(cacheVal),
          total: fmt(Number(rec.inputTokens) + cacheVal)
        });
      }
      tr.appendChild(tdIn);

      // 7. 输出
      const tdOut = document.createElement('td');
      tdOut.className = 'req-td-num';
      tdOut.textContent = formatReqCompactTokens(rec.outputTokens);
      if (rec.outputTokens != null && rec.thinkingTokens > 0) {
        tdOut.title = t('reqLog.tipOutputBreakdown', {
          out: fmt(rec.outputTokens),
          think: fmt(rec.thinkingTokens)
        });
      }
      tr.appendChild(tdOut);

      // 8. 缓存命中率
      const tdCache = document.createElement('td');
      tdCache.className = 'req-td-num';
      tdCache.textContent = formatReqCacheHit(rec);
      tr.appendChild(tdCache);

      // 9. 费用
      const costInfo = formatReqCost(rec);
      const tdCost = document.createElement('td');
      tdCost.className = `req-td-cost${costInfo.unpriced ? ' is-unpriced' : ''}`;
      tdCost.textContent = costInfo.text;
      if (costInfo.tooltip) tdCost.title = costInfo.tooltip;
      tr.appendChild(tdCost);

      // 10. 首字耗时
      const tdTtft = document.createElement('td');
      tdTtft.className = 'req-td-num';
      tdTtft.textContent = formatReqDurationSec(rec.ttftSec);
      tr.appendChild(tdTtft);

      // 11. 耗时
      const durTone = getReqDurationToneClass(rec.durationSec);
      const tdDur = document.createElement('td');
      tdDur.className = `req-td-num${durTone ? ` ${durTone}` : ''}`;
      tdDur.textContent = formatReqDurationSec(rec.durationSec);
      tr.appendChild(tdDur);

      // 12. 速度
      const tdSpd = document.createElement('td');
      const spdInfo = resolveReqSpeedDisplayInfo(rec);
      tdSpd.className = spdInfo.calculable ? 'req-td-num' : 'req-td-num req-td-muted';
      tdSpd.textContent = spdInfo.text;
      if (spdInfo.tooltip) tdSpd.title = spdInfo.tooltip;
      if (!spdInfo.calculable && spdInfo.reasonCode) tdSpd.setAttribute('data-speed-reason', spdInfo.reasonCode);
      tr.appendChild(tdSpd);

      // 13. 状态
      const tdStatus = document.createElement('td');
      const stWrap = document.createElement('span');
      stWrap.className = `req-status-cell ${statusInfo.cls}`;
      const stDot = document.createElement('span');
      stDot.className = 'req-status-dot';
      stDot.setAttribute('aria-hidden', 'true');
      const stTxt = document.createElement('span');
      stTxt.textContent = statusInfo.label;
      stWrap.appendChild(stDot);
      stWrap.appendChild(stTxt);
      if (rec.errorClassification?.detail || rec.error) {
        const cleanTip = rec.errorClassification?.detail
          || (typeof sanitizeErrorDiagnostic === 'function' ? sanitizeErrorDiagnostic(rec.error, 140) : rec.error);
        const retryTip = rec.errorClassification?.nextRetryText
          ? ` · ${t('runtime.diag.nextRetry', { time: rec.errorClassification.nextRetryText })}`
          : '';
        tdStatus.title = `${cleanTip}${retryTip}`;
      }
      tdStatus.appendChild(stWrap);
      tr.appendChild(tdStatus);

      tbody.appendChild(tr);
    }

    if (moreWrap && moreBtn) {
      if (remaining > 0) {
        moreWrap.style.display = 'flex';
        moreBtn.textContent = t('reqLog.loadMore', { n: remaining });
      } else {
        moreWrap.style.display = 'none';
      }
    }
  }


  // =========================================================================
  // 输入栏紧凑状态条 (Composer Status Bar) 与 5 行悬停卡
  // =========================================================================
  function computeSessionCacheHitSummarySafe(calls) {
    const cacheFn = typeof computeCacheHitSummary === 'function' ? computeCacheHitSummary : core?.computeCacheHitSummary;
    if (cacheFn) return cacheFn(calls);
    let u = 0, cr = 0, outp = 0, hasData = false, hasDenom = false;
    for (const c of (Array.isArray(calls) ? calls : [])) {
      if (!c || typeof c !== 'object') continue;
      const cc = Math.max(0, Number(c.cacheCreationInputTokens ?? c.cache_creation_input_tokens ?? 0) || 0);
      const inp = Math.max(0, Number(c.inputTokens ?? c.input_tokens ?? c.input ?? 0) || 0) + cc;
      const crv = Math.max(0, Number(c.cacheReadTokens ?? c.cacheTokens ?? c.cache_read_tokens ?? c.cached ?? 0) || 0);
      const ov = Math.max(0, Number(c.outputTokens ?? c.output_tokens ?? c.output ?? 0) || 0);
      if (inp > 0 || crv > 0 || ov > 0) hasData = true;
      if (inp + crv > 0) hasDenom = true;
      u += inp;
      cr += crv;
      outp += ov;
    }
    const ti = u + cr;
    const hitRatio = hasDenom && ti > 0 ? Math.max(0, Math.min(1, cr / ti)) : null;
    const hitPct = hitRatio !== null ? Math.round(hitRatio * 100) : null;
    return {
      hasRealUsageData: hasData,
      uncachedInput: u,
      cacheRead: cr,
      totalInput: ti,
      output: outp,
      grandTotal: ti + outp,
      hitRatio,
      hitPct,
      cacheHitPct: hitPct,
      cacheStatus: !hasData ? 'missing' : (ti <= 0 ? 'missing' : (cr > 0 ? 'hit' : 'zero'))
    };
  }

  function resolveSessionCacheHitDisplay(calls = state.sessionCalls) {
    const summary = computeSessionCacheHitSummarySafe(calls);
    if (summary?.hitRatio === null || summary?.hitRatio === undefined || !Number.isFinite(Number(summary.hitRatio))) {
      return '--';
    }
    const pctVal = Math.max(0, Math.min(100, Number(summary.hitRatio) * 100));
    if (pctVal <= 0) return '0%';
    if (pctVal >= 99.95) return '100%';
    return `${pctVal.toFixed(1)}%`;
  }

  function syncOverflowMenuMetrics() {
    try {
      const d = state.latest;
      const stale = state.requestError || (state.requestAt && Date.now() - state.requestAt > 20000);
      let pct = null;
      if (d?.exceeded) pct = 100;
      else if (d?.percent != null && !stale) pct = Math.min(100, Math.max(0, d.percent));
      else if (d?.actual != null && d?.budget && !stale) pct = Math.min(100, Math.max(0, (d.actual / d.budget) * 100));
      const oCtx = el('overflow-context-val');
      if (oCtx) oCtx.textContent = pct != null ? `${Math.round(pct)}%` : '--%';
      const oDetail = el('overflow-context-detail-val');
      if (oDetail) {
        const tl = state.sessionTimeline;
        const turnN = Array.isArray(tl?.turns) ? tl.turns.length : 0;
        const callN = Array.isArray(state.sessionCalls) ? state.sessionCalls.length : 0;
        oDetail.textContent = turnN > 0 ? `${turnN}轮` : (callN > 0 ? `${callN}次` : '--');
      }
      const oCache = el('overflow-cache-val');
      if (oCache) {
        oCache.textContent = resolveSessionCacheHitDisplay();
      }
      const oReq = el('overflow-requests-val');
      if (oReq) {
        const callN = Array.isArray(state.sessionCalls) ? state.sessionCalls.length : 0;
        oReq.textContent = callN > 0 ? String(callN) : '--';
      }
    } catch { }
  }

  function buildAuthoritativeMainTurns() {
    const tl = state.sessionTimeline;
    const routeLower = state.route ? String(state.route).toLowerCase() : '';
    const timelineMatchesRoute = !routeLower || !tl?.cascadeId || String(tl.cascadeId).toLowerCase() === routeLower;
    if (timelineMatchesRoute && Array.isArray(tl?.turns) && tl.turns.length > 0) {
      const validTurns = [];
      for (const turn of tl.turns) {
        if (!turn) continue;
        const tCalls = Array.isArray(turn.calls) ? turn.calls.filter(c => c && c.agentRole !== 'subagent') : [];
        const tSubs = Array.isArray(turn.calls) ? turn.calls.filter(belongsToChild) : [];
        if (tCalls.length || tSubs.length) {
          validTurns.push({
            turnKey: `turn-${turn.turnIndex ?? turn.stepIndex ?? validTurns.length}`,
            turnIndex: turn.turnIndex,
            stepIndex: turn.stepIndex,
            calls: tCalls,
            verifiedSubagentCalls: tSubs
          });
        }
      }
      if (validTurns.length > 0) {
        const live = (state.sessionCalls || []).filter(c => c?.callId && !belongsToChild(c)
          && (!c.cascadeId || !state.route || sameRouteId(c.cascadeId, state.route)));
        const byId = new Map(validTurns.flatMap(t => t.calls).map(c => [c.callId, c]));
        for (const c of Array.from(byId.values())) if (c.mergedFallbackKey && !byId.has(c.mergedFallbackKey)) byId.set(c.mergedFallbackKey, c);
        const added = [];
        let pending = false;
        for (const call of live) {
          let known = byId.get(call.callId);
          if (known && /#\d+$/.test(call.callId) && !call.dateIsProvisional && call.timestamp && call.timestamp !== known.timestamp) {
            const prefixAt = call.callId + '@';
            const mirrors = Array.from(new Set(byId.values())).filter(c =>
              (c.callId?.startsWith(prefixAt) || c.mergedFallbackKey?.startsWith(prefixAt)) &&
              !c.dateIsProvisional && c.timestamp === call.timestamp &&
              (c.inputTokens || 0) === (call.inputTokens || 0) &&
              (c.cacheReadTokens ?? c.cacheTokens ?? 0) === (call.cacheReadTokens ?? call.cacheTokens ?? 0) &&
              (c.cacheWriteTokens ?? c.cacheCreationInputTokens ?? 0) === (call.cacheWriteTokens ?? call.cacheCreationInputTokens ?? 0) &&
              (c.cacheWrite1hTokens ?? c.cacheCreation1hInputTokens ?? 0) === (call.cacheWrite1hTokens ?? call.cacheCreation1hInputTokens ?? 0) &&
              (c.outputTokens || 0) === (call.outputTokens || 0));
            if (mirrors.length === 1) known = mirrors[0];
            else if (known.status === 'final' && call.status === 'final' && !known.dateIsProvisional) {
              const kRev = extractSourceRevision(known), cRev = extractSourceRevision(call);
              if (!(kRev !== null && cRev !== null && cRev > kRev)) known = null;
            }
          }
          const knownRev = known ? extractSourceRevision(known) : null;
          const callRev = extractSourceRevision(call);
          const hasExplicitRevPair = knownRev !== null && callRev !== null;
          const revision = compareSourceRevision(callRev, knownRev);
          const callTot = (Number(call.inputTokens) || 0) + (Number(call.cacheWriteTokens ?? call.cacheCreationInputTokens) || 0)
            + (Number(call.cacheReadTokens ?? call.cacheTokens) || 0) + (Number(call.outputTokens) || 0);
          const knownTot = known ? ((Number(known.inputTokens) || 0) + (Number(known.cacheWriteTokens ?? known.cacheCreationInputTokens) || 0)
            + (Number(known.cacheReadTokens ?? known.cacheTokens) || 0) + (Number(known.outputTokens) || 0)) : 0;
          const callExplicitSuccess = Boolean(call.explicitSuccess ?? (call.outcomeStatus === 'success'));
          const knownExplicitSuccess = Boolean(known?.explicitSuccess ?? (known?.outcomeStatus === 'success'));
          const usageGrew = Boolean(known && !isRendererFailedCall(known) && !isRendererFailedCall(call) && (
            callTot > knownTot
            || Number(call.outputTokens || 0) > Number(known.outputTokens || 0)
            || Number(call.inputTokens || 0) > Number(known.inputTokens || 0)
            || Number(call.cacheWriteTokens ?? call.cacheCreationInputTokens ?? 0) > Number(known.cacheWriteTokens ?? known.cacheCreationInputTokens ?? 0)
            || Number(call.cacheWrite1hTokens ?? call.cacheCreation1hInputTokens ?? 0) > Number(known.cacheWrite1hTokens ?? known.cacheCreation1hInputTokens ?? 0)
          ));
          if (!known) {
            added.push(call);
          } else if (call.status !== 'streaming' && !(hasExplicitRevPair && revision < 0) && revision >= 0 && (
            known.status === 'streaming'
            || (hasExplicitRevPair && revision > 0)
            || revision > 0
            || (isRendererFailedCall(known) && !isRendererFailedCall(call) && call.status === 'final' && callExplicitSuccess)
            || (isRendererFailedCall(call) && !isRendererFailedCall(known) && !knownExplicitSuccess)
            || usageGrew
          )) {
            const turn = validTurns.find(t => t.calls.includes(known));
            if (turn) turn.calls[turn.calls.indexOf(known)] = { ...call, callId: known.callId };
            pending = true;
          }
        }
        if (added.length) {
          // Reuse the core's one-to-one identity rules for live fallback aliases.
          const canonical = validTurns.flatMap(t => t.calls);
          let missing = added;
          if (typeof groupSessionCallsByTurns === 'function') {
            const union = groupSessionCallsByTurns([], [...canonical, ...added], { cascadeId: state.route });
            const unionCalls = union.turns.flatMap(t => t.calls);
            const ids = new Map(unionCalls.map(c => [c.callId, c]));
            missing = added.filter(c => ids.has(c.callId) && !byId.has(ids.get(c.callId).mergedFallbackKey));
            for (const c of unionCalls) {
              const old = byId.get(c.mergedFallbackKey);
              if (!old || old.status !== 'streaming' || c.status === 'streaming') continue;
              const turn = validTurns.find(t => t.calls.includes(old));
              if (turn) {
                turn.calls[turn.calls.indexOf(old)] = c;
                pending = true;
              }
            }
          }
          if (missing.length) {
            pending = true;
            const visible = Array.from(document.querySelectorAll('[data-testid="cascade-system-message-toolbar"]'))
              .filter(tb => !tb.closest?.('[data-testid="side-question-tab-conversation"], [data-side-question], .side-question-container')
                && tb.getAttribute?.('data-side-question') !== 'true').length;
            if (visible > validTurns.length) {
              validTurns.push({ turnKey: 'pending-' + missing[0].callId, calls: missing, pending: true });
            } else {
              validTurns.at(-1).calls.push(...missing);
              validTurns.at(-1).pending = true;
            }
          }
        }
        return { source: pending ? 'pending' : 'timeline', turns: validTurns };
      }
    }
    const calls = (Array.isArray(state.sessionCalls) ? state.sessionCalls : []).filter(c => c && !belongsToChild(c));
    if (calls.length === 0) return { source: 'empty', turns: [] };
    if (typeof groupSessionCallsByTurns === 'function') {
      const grouped = groupSessionCallsByTurns([], calls, { cascadeId: state.route || null });
      const turns = (Array.isArray(grouped?.turns) ? grouped.turns : [])
        .filter(tr => Array.isArray(tr?.calls) && tr.calls.length > 0)
        .map((tr, idx) => ({
          turnKey: `fallback-${tr.turnIndex ?? idx}`,
          turnIndex: tr.turnIndex ?? idx + 1,
          stepIndex: tr.stepIndex ?? null,
          calls: tr.calls
        }));
      if (turns.length > 0) return { source: 'fallback', turns };
    }
    return {
      source: 'fallback',
      turns: [{ turnKey: `call-${calls[calls.length - 1]?.callId || 'latest'}`, turnIndex: 1, stepIndex: null, calls }]
    };
  }

  function desensitizeTurnCallId(callId) {
    const raw = String(callId || '').trim();
    if (!raw || raw === 'unknown') return '—';
    if (raw.length <= 12) return raw;
    return `${raw.slice(0, 4)}…${raw.slice(-4)}`;
  }

  const turnFooterScopeState = new Map();

  function ensureTurnFooterStyles() {
    try {
      if (typeof document === 'undefined' || !document.head) return;
      if (document.getElementById('ag-turn-footer-style')) return;
      const st = document.createElement('style');
      st.id = 'ag-turn-footer-style';
      st.textContent = `
        .ag-cm-turn-footer {
          display: inline-flex !important;
          align-items: center !important;
          gap: 3px !important;
          font-size: 11px !important;
          line-height: 1.2 !important;
          padding: 1px 4px !important;
          margin-right: 8px !important;
          border-radius: 4px !important;
          border: 0 !important;
          color: var(--muted-foreground, #94a3b8) !important;
          background: transparent !important;
          box-shadow: none !important;
          opacity: 0.82 !important;
          font-variant-numeric: tabular-nums !important;
          user-select: none !important;
          vertical-align: middle !important;
          min-width: 0 !important;
          max-width: min(100%, 560px) !important;
          flex: 0 1 auto !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          white-space: nowrap !important;
          cursor: pointer !important;
          transition: opacity .12s ease, color .12s ease, background-color .12s ease, transform .1s ease !important;
        }
        .ag-cm-turn-footer:hover,
        .ag-cm-turn-footer:focus-visible {
          opacity: 1 !important;
          outline: none !important;
          color: var(--foreground, #ececef) !important;
          background: rgba(255, 255, 255, 0.06) !important;
        }
        .ag-cm-turn-footer:active { transform: scale(0.98) !important; }
        .ag-cm-turn-footer:focus-visible { text-decoration: underline dotted currentColor !important; text-underline-offset: 2px !important; }
        .ag-cm-turn-footer ~ button, .ag-cm-turn-footer ~ [role="button"] { flex-shrink: 0 !important; }
        .ag-cm-turn-footer .ag-tf-lbl { display: inline-block !important; font-size: 0 !important; line-height: 0 !important; }
        .ag-cm-turn-footer .ag-tf-lbl::after { content: attr(data-zh-label) !important; font-size: 11px !important; line-height: 1.2 !important; }
        .ag-cm-turn-footer .ag-tf-price::after { content: attr(data-price-label) !important; font-size: 11px !important; line-height: 1.2 !important; }
      `;
      document.head.appendChild(st);
    } catch { }
  }

  function renderTurnFooterStats() {
    try {
      if (typeof document?.querySelectorAll !== 'function') return;
      const existing = document.querySelectorAll('.ag-cm-turn-footer');
    if (!showTurnFooterStats) {
        existing.forEach(n => n.remove?.());
        return;
      }
      ensureTurnFooterStyles();
      const rawToolbars = Array.from(document.querySelectorAll('[data-testid="cascade-system-message-toolbar"], [data-testid="side-question-tab-conversation"] [data-testid="cascade-system-message-toolbar"]'));
      const seenTb = new Set();
      const mainToolbars = [];
      const sideToolbars = [];
      for (const tb of rawToolbars) {
        if (!tb || seenTb.has(tb)) continue;
        seenTb.add(tb);
        const isSide = Boolean(
          tb.closest?.('[data-testid="side-question-tab-conversation"], [data-side-question], .side-question-container')
          || tb.getAttribute?.('data-side-question') === 'true'
        );
        if (isSide) sideToolbars.push(tb);
        else mainToolbars.push(tb);
      }
      if (mainToolbars.length === 0 && sideToolbars.length === 0) {
        existing.forEach(n => n.remove?.());
        return;
      }

      const { source, turns: rawTurns } = buildAuthoritativeMainTurns();
      const turns = attachSubagentsToTurns(rawTurns);
      if (mainToolbars.length) scheduleLatestCallRefresh({ allowTimelineRefresh: true, visibleTurns: mainToolbars.length });

      const cacheFn = typeof computeCacheHitSummary === 'function' ? computeCacheHitSummary : core?.computeCacheHitSummary;
      const boundTurnKeys = new Set();
      // 读写分离：在修改任何 DOM 节点前一次性批量读取工具栏宽度，消除 M 轮历史回复上的强制同步回流 (Layout Thrashing)
      const toolbarWidths = new Map();
      for (let i = 0; i < mainToolbars.length; i++) {
        const tb = mainToolbars[i];
        const row = tb.firstElementChild || tb;
        toolbarWidths.set(tb, Number(row.clientWidth || tb.clientWidth || 0));
      }
      for (let s = 0; s < sideToolbars.length; s++) {
        const tb = sideToolbars[s];
        const row = tb.firstElementChild || tb;
        toolbarWidths.set(tb, Number(row.clientWidth || tb.clientWidth || 0));
      }
      const applyFooterToToolbar = (tb, turnObj, forceFallbackScope = false) => {
        const row = tb.firstElementChild || tb;
        const removeOld = () => {
          const old = row.querySelector?.('.ag-cm-turn-footer') || tb.querySelector?.('.ag-cm-turn-footer');
          if (old) old.remove?.();
        };
        if (!turnObj || !Array.isArray(turnObj.calls)) {
          removeOld();
          return;
        }
        const turnCalls = turnObj.calls;
        const children = turnObj.subagentCalls || [];
        const lastCall = turnCalls.findLast(c => !isRendererFailedCall(c)) || turnCalls.at(-1) || children.at(-1);
        if (!lastCall) {
          removeOld();
          return;
        }
        const turnKey = String(turnObj.turnKey || '');
        const isMultiCall = !forceFallbackScope && turnCalls.length > 0 && turnCalls.length + children.length > 1;
        const requestedScope = isMultiCall ? (turnFooterScopeState.get(turnKey) || 'turn') : 'request';
        const isTurnAggregate = requestedScope === 'turn' || turnCalls.length === 0;
        const mainScope = isTurnAggregate ? turnCalls : [lastCall];
        const activeMain = mainScope.filter(c => !isRendererFailedCall(c));
        const turnSubCalls = isTurnAggregate ? children.filter(c => !isRendererFailedCall(c)) : [];
        const activeCalls = [...activeMain, ...turnSubCalls];
        const excluded = mainScope.length + (isTurnAggregate ? children.length : 0) - activeCalls.length;
        const cs = cacheFn
          ? cacheFn(activeCalls)
          : (() => {
            const inp = activeCalls.reduce((a, c) => a + Math.max(0, Number(c?.inputTokens || 0)) + Math.max(0, Number(c?.cacheWriteTokens ?? c?.cacheCreationInputTokens ?? 0)), 0);
            const cr = activeCalls.reduce((a, c) => a + Math.max(0, Number(c?.cacheReadTokens ?? c?.cacheTokens ?? 0)), 0);
            const outp = activeCalls.reduce((a, c) => a + Math.max(0, Number(c?.outputTokens || 0)), 0);
            const ti = inp + cr;
            return {
              hasRealUsageData: ti > 0 || outp > 0,
              uncachedInput: inp,
              cacheRead: cr,
              totalInput: ti,
              output: outp,
              cacheHitPct: ti > 0 ? Math.round((cr / ti) * 100) : null
            };
          })();

        const hasCalcUsage = Boolean(cs.hasConfirmedUsage || cs.hasRealUsageData || cs.output > 0);
        const rawHitPct = cs.hitPct ?? cs.cacheHitPct ?? null;
        const scopeLabel = isTurnAggregate ? t('turnFooter.scopeTurn') : t('turnFooter.scopeReq');
        const hitStr = rawHitPct !== null ? `${rawHitPct}%` : '—';
        const mName = lastCall.attributedModelLabel || lastCall.modelLabel || lastCall.model || '';
        const tpsNum = lastCall.streamingTps ?? lastCall.tps;
        const tpsStr = (tpsNum != null && Number.isFinite(Number(tpsNum)) && Number(tpsNum) > 0) ? `${Number(tpsNum).toFixed(0)} tok/s` : '';
        const inCompact = hasCalcUsage ? `In ${formatReqCompactTokens(cs.totalInput)}` : 'In —';
        const outCompact = hasCalcUsage ? `Out ${formatReqCompactTokens(cs.output)}` : 'Out —';
        const cacheCompact = `${t('turnFooter.cache')} ${hitStr}`;

        const rowW = toolbarWidths.has(tb) ? toolbarWidths.get(tb) : Number(row.clientWidth || tb.clientWidth || 0);
        let footerParts;
        if (rowW <= 0 || rowW >= 460) {
          footerParts = [scopeLabel, mName, inCompact, outCompact, cacheCompact, tpsStr];
        } else if (rowW >= 320) {
          footerParts = [scopeLabel, inCompact, outCompact, cacheCompact, tpsStr];
        } else if (rowW >= 245) {
          footerParts = [inCompact, outCompact, cacheCompact, tpsStr];
        } else if (rowW >= 205) {
          footerParts = [inCompact, cacheCompact, tpsStr];
        } else if (rowW >= 150) {
          footerParts = [inCompact, hitStr, tpsStr];
        } else {
          footerParts = tpsStr ? [inCompact, tpsStr] : [inCompact, hitStr];
        }
        const text = footerParts.filter(Boolean).join(' · ');

        let badge = row.querySelector?.('.ag-cm-turn-footer') || null;
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'ag-cm-turn-footer';
          badge.setAttribute('data-ag-turn-footer', '1');
          badge.setAttribute('role', 'button');
          badge.tabIndex = 0;
          row.prepend ? row.prepend(badge) : row.appendChild?.(badge);
        }
        badge.__turnObj = turnObj;
        badge.__forceFallback = forceFallbackScope;
        badge.__tb = tb;
        if (!badge.__agClickBound) {
          badge.__agClickBound = true;
          badge.addEventListener('click', (ev) => {
            ev.stopPropagation?.();
            const curObj = badge.__turnObj;
            if (!curObj || !Array.isArray(curObj.calls)) return;
            if (badge.getAttribute('data-multi-call') === 'true') {
              const curScope = badge.getAttribute('data-scope') || 'turn';
              const nextScope = curScope === 'turn' ? 'request' : 'turn';
              const k = String(curObj.turnKey || '');
              if (k) turnFooterScopeState.set(k, nextScope);
              applyFooterToToolbar(badge.__tb || tb, curObj, badge.__forceFallback);
            } else {
              openContextSessionPanel('badge', { toggleWhenSameAnchor: false });
            }
          });
          badge.addEventListener('dblclick', (ev) => {
            ev.stopPropagation?.();
            openContextSessionPanel('badge', { toggleWhenSameAnchor: false });
          });
          badge.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault?.();
              ev.stopPropagation?.();
              badge.click();
            }
          });
        }
        // 脏检查幂等写入：数值不变时不重复改写 textContent 与 aria-label，避免唤醒 MutationObserver
        const curText = badge.getAttribute('data-ag-text') || '';
        const nextLang = typeof currentPanelLanguage === 'string' ? currentPanelLanguage : 'zh-CN';
        const isTfEn = nextLang === 'en';
        const isTfTw = nextLang === 'zh-TW';
        const useTfUsd = isTfEn || isTfTw;
        const detail = summarizeCallsCostDetail(activeCalls);
        const turnCostUsd = detail.billedUSD;
        const subTurnCostUsd = summarizeCallsRealModelCostUsd(turnSubCalls);
        const partial = source === 'pending' || state.timelineError || (state.timelineLoading && source !== 'timeline');
        const fmtTfUsd = (u) => u < 0.01 ? '<$0.01' : `$${u.toFixed(2)}`;
        const priceDisplayLabel = ((hasCalcUsage && turnCostUsd > 0)
          ? (isTfEn
            ? ` · ~${fmtTfUsd(turnCostUsd)}${subTurnCostUsd > 0 ? ` · sub ~${fmtTfUsd(subTurnCostUsd)}` : ''}`
            : (isTfTw
              ? ` · 約 ${fmtTfUsd(turnCostUsd)}${subTurnCostUsd > 0 ? ` · 含子代理 ${fmtTfUsd(subTurnCostUsd)}` : ''}`
              : ` · ${formatCnyFromUsd(turnCostUsd)}${subTurnCostUsd > 0 ? ` · 含子代理 ${formatCnyFromUsd(subTurnCostUsd, { prefix: '' })}` : ''}`))
          : '') + (detail.unpricedCount ? (isTfEn ? ' · unpriced' : (isTfTw ? ' · 未計價' : ' · 未计价')) : '')
          + (!activeCalls.length && excluded ? (isTfEn ? ' · failed / excluded' : (isTfTw ? ' · 失敗已剔除' : ' · 失败已剔除')) : '')
          + (partial ? (isTfEn ? ' · partial' : ' · 待同步') : '');
        if (curText !== text || badge.getAttribute('data-ag-lang') !== nextLang || (badge.getAttribute('data-ag-price') || '') !== priceDisplayLabel) {
          badge.setAttribute('data-ag-text', text);
          badge.setAttribute('data-ag-lang', nextLang);
          badge.setAttribute('data-ag-price', priceDisplayLabel);
          if (!isTfEn && typeof document?.createElement === 'function' && typeof document?.createTextNode === 'function' && typeof badge.replaceChildren === 'function') {
            const frag = [];
            footerParts.filter(Boolean).forEach((part, idx) => {
              if (idx > 0) frag.push(document.createTextNode(' · '));
              if (part.startsWith('In ')) {
                const sp = document.createElement('span');
                sp.className = 'ag-tf-lbl';
                sp.setAttribute('data-zh-label', isTfTw ? '輸入' : '输入');
                sp.textContent = 'In';
                frag.push(sp, document.createTextNode(part.slice(2)));
              } else if (part.startsWith('Out ')) {
                const sp = document.createElement('span');
                sp.className = 'ag-tf-lbl';
                sp.setAttribute('data-zh-label', isTfTw ? '輸出' : '输出');
                sp.textContent = 'Out';
                frag.push(sp, document.createTextNode(part.slice(3)));
              } else {
                frag.push(document.createTextNode(part));
              }
            });
            if (priceDisplayLabel) {
              const pSp = document.createElement('span');
              pSp.className = 'ag-tf-price';
              pSp.setAttribute('data-price-label', priceDisplayLabel);
              frag.push(pSp);
            }
            badge.replaceChildren(...frag);
          } else if (badge.textContent !== text + priceDisplayLabel) {
            badge.textContent = text + priceDisplayLabel;
          }
        }
        const nextScope = isTurnAggregate ? 'turn' : 'request';
        if (badge.getAttribute('data-scope') !== nextScope) badge.setAttribute('data-scope', nextScope);
        if (badge.getAttribute('data-turn-key') !== turnKey) badge.setAttribute('data-turn-key', turnKey);
        const nextCallId = String(lastCall.callId || '');
        if (badge.getAttribute('data-call-id') !== nextCallId) badge.setAttribute('data-call-id', nextCallId);
        if (badge.getAttribute('data-multi-call') !== (isMultiCall ? 'true' : 'false')) {
          badge.setAttribute('data-multi-call', isMultiCall ? 'true' : 'false');
        }

        const tp = lastCall.timestamp ? formatReqTimeParts(lastCall) : null;
        const reqTimeStr = tp?.tooltip || tp?.text || (lastCall.date || '—');
        const safeCallId = desensitizeTurnCallId(lastCall.callId);
        const tipAction = isMultiCall ? t('turnFooter.tipMulti') : t('turnFooter.tipSingle');
        const modelGroups = new Map();
        for (const c of activeMain) {
          const mk = String(c?.attributedModelLabel || c?.modelLabel || c?.model || (isTfEn ? 'Unknown' : (isTfTw ? '未知模型' : '未知模型')));
          if (!modelGroups.has(mk)) modelGroups.set(mk, []);
          modelGroups.get(mk).push(c);
        }
        for (const sc of turnSubCalls) {
          const sk = `${isTfEn ? 'Subagent' : '子代理'}·${String(sc?.attributedModelLabel || sc?.modelLabel || sc?.model || 'Subagent')}`;
          if (!modelGroups.has(sk)) modelGroups.set(sk, []);
          modelGroups.get(sk).push(sc);
        }
        const perModelLines = [];
        if (modelGroups.size > 0 && hasCalcUsage) {
          for (const [mk, mCalls] of modelGroups.entries()) {
            const mIn = mCalls.reduce((a, c) => a + Math.max(0, Number(c?.inputTokens || 0)) + Math.max(0, Number(c?.cacheWriteTokens ?? c?.cacheCreationInputTokens ?? 0)) + Math.max(0, Number(c?.cacheReadTokens ?? c?.cacheTokens ?? 0)), 0);
            const mOut = mCalls.reduce((a, c) => a + Math.max(0, Number(c?.outputTokens || 0)), 0);
            const mUsd = summarizeCallsRealModelCostUsd(mCalls);
            const mPriceStr = mUsd > 0 ? (useTfUsd ? `$${mUsd.toFixed(4)}` : formatCnyFromUsd(mUsd)) : '—';
            if (isTfEn) {
              perModelLines.push(`  · ${mk} · ${mCalls.length} calls · In ${formatReqCompactTokens(mIn)} / Out ${formatReqCompactTokens(mOut)} · ${mPriceStr}`);
            } else if (isTfTw) {
              perModelLines.push(`  · ${mk} · ${mCalls.length}次: 輸入 ${formatReqCompactTokens(mIn)} / 輸出 ${formatReqCompactTokens(mOut)} · ${mPriceStr}`);
            } else {
              perModelLines.push(`  · ${mk} · ${mCalls.length}次: 输入 ${formatReqCompactTokens(mIn)} / 输出 ${formatReqCompactTokens(mOut)} · ${mPriceStr}`);
            }
          }
        }
        const titleLines = isTfEn ? [
          `${scopeLabel} · ${mName || 'Unknown'}${priceDisplayLabel}`,
          `Request ID ${safeCallId} · ${reqTimeStr}`,
          `Uncached input ${cs.uncachedInput.toLocaleString()} · Cache read ${cs.cacheRead.toLocaleString()} · Total input ${cs.totalInput.toLocaleString()} · Hit rate ${hitStr}`,
          `Output ${cs.output.toLocaleString()}${tpsStr ? ' · ' + tpsStr : ''}`,
          ...(excluded ? [`Failed or canceled requests excluded · ${excluded}`] : []),
          ...(activeCalls.some(c => c.status === 'streaming') ? ['Includes streaming estimates'] : []),
          ...perModelLines, tipAction
        ] : isTfTw ? [
          `${scopeLabel}${isTurnAggregate ? ` · ${activeMain.length} 次請求${turnSubCalls.length > 0 ? ` + ${turnSubCalls.length} 次子代理` : ''}` : ''} · 模型: ${mName || '未知'}${priceDisplayLabel}`,
          `請求 ID: ${safeCallId} · 時間: ${reqTimeStr}`,
          `未快取輸入: ${cs.uncachedInput.toLocaleString()} · 快取讀取: ${cs.cacheRead.toLocaleString()} · 總輸入: ${cs.totalInput.toLocaleString()} · 命中 ${hitStr}`,
          `輸出: ${cs.output.toLocaleString()}${tpsStr ? ` · 速度: ${tpsStr}` : ''}`,
          ...(excluded ? [`已剔除 ${excluded} 次失敗、逾時或取消請求`] : []),
          ...(activeCalls.some(c => c.status === 'streaming') ? ['含串流用量估算'] : []),
          ...(subTurnCostUsd > 0 ? [`子代理明細: 共 ${turnSubCalls.length} 次 · $${subTurnCostUsd.toFixed(4)} · 與主對話按 1:1 同口徑計費`] : []),
          ...(perModelLines.length > 1 || (perModelLines.length === 1 && turnCostUsd > 0) ? ['分模型明細:', ...perModelLines] : []),
          tipAction
        ] : [
          `${scopeLabel}${isTurnAggregate ? ` · ${activeMain.length} 次请求${turnSubCalls.length > 0 ? ` + ${turnSubCalls.length} 次子代理` : ''}` : ''} · 模型: ${mName || '未知'}${priceDisplayLabel}`,
          `请求 ID: ${safeCallId} · 时间: ${reqTimeStr}`,
          `未缓存输入: ${cs.uncachedInput.toLocaleString()} · 缓存读取: ${cs.cacheRead.toLocaleString()} · 总输入: ${cs.totalInput.toLocaleString()} · 命中 ${hitStr}`,
          `输出: ${cs.output.toLocaleString()}${tpsStr ? ` · 速度: ${tpsStr}` : ''}`,
          ...(excluded ? [`已剔除 ${excluded} 次失败、超时或取消请求`] : []),
          ...(activeCalls.some(c => c.status === 'streaming') ? ['含流式用量估算'] : []),
          ...(subTurnCostUsd > 0 ? [`子代理明细: 共 ${turnSubCalls.length} 次 · ${formatCnyFromUsd(subTurnCostUsd)} · 与主对话按 1:1 同口径计费`] : []),
          ...(perModelLines.length > 1 || (perModelLines.length === 1 && turnCostUsd > 0) ? ['分模型明细:', ...perModelLines] : []),
          tipAction
        ];
        const nextTitle = titleLines.join('\n');
        if (badge.title !== nextTitle) badge.title = nextTitle;
        const nextAria = isTfEn
          ? `${text}. ${titleLines.slice(1).join('; ')}`
          : `${text}。${titleLines.slice(1).join('；')}`;
        if (badge.getAttribute('aria-label') !== nextAria) badge.setAttribute('aria-label', nextAria);
      };

      const M = mainToolbars.length;
      const T = turns.length;
      if (M > 0) {
        if (M <= T) {
          // DOM 仅挂载末尾 M 条已生成回复时，从时间线尾部一对一精确对齐
          const offset = T - M;
          for (let i = 0; i < M; i++) {
            const tr = turns[offset + i];
            const k = tr?.turnKey;
            if (!tr || (k && boundTurnKeys.has(k))) {
              applyFooterToToolbar(mainToolbars[i], null);
              continue;
            }
            if (k) boundTurnKeys.add(k);
            applyFooterToToolbar(mainToolbars[i], tr);
          }
        } else {
          // A new reply may already have a toolbar while the backend is still on the previous turn.
          // If backend explicitly marks earlier turns truncated via turnIndex > 1, align from tail (bounded).
          const firstTurnIdx = Number.isInteger(turns[0]?.turnIndex) ? turns[0].turnIndex : 1;
          const startToolbarIdx = source === 'fallback'
            ? M - T
            : (firstTurnIdx > 1 ? Math.min(M - T, firstTurnIdx - 1) : 0);
          for (let i = 0; i < M; i++) {
            if (i < startToolbarIdx) {
              applyFooterToToolbar(mainToolbars[i], null);
              continue;
            }
            const tr = turns[i - startToolbarIdx];
            const k = tr?.turnKey;
            if (!tr || (k && boundTurnKeys.has(k))) {
              applyFooterToToolbar(mainToolbars[i], null);
              continue;
            }
            if (k) boundTurnKeys.add(k);
            applyFooterToToolbar(mainToolbars[i], tr);
          }
        }
      }

      if (sideToolbars.length > 0) {
        const rawCalls = Array.isArray(state.sessionCalls) ? state.sessionCalls : [];
        const latestCall = rawCalls[rawCalls.length - 1] || null;
        for (let s = 0; s < sideToolbars.length; s++) {
          if (s === sideToolbars.length - 1 && latestCall) {
            applyFooterToToolbar(sideToolbars[s], {
              turnKey: `side-${latestCall.callId || 'latest'}`,
              calls: [latestCall]
            }, true);
          } else {
            applyFooterToToolbar(sideToolbars[s], null);
          }
        }
      }
    } catch { }
  }


  function switchTokenView(v) {
    const nextView = (v === 'models' || v === 'requests') ? v : 'tokens';
    activeTokenView = nextView;
    if (typeof hidePopover === 'function') hidePopover();
    setPillActive(el('tok-view-tokens'), nextView === 'tokens');
    setPillActive(el('tok-view-models'), nextView === 'models');
    setPillActive(el('tok-view-requests'), nextView === 'requests');
    const modelView = el('model-usage-view');
    const reqView = el('requests-live-view');
    const tokensMain = el('tokens-main-view');
    const statCards = el('token-stat-cards');
    const titleTokens = el('panel-tokens-title');
    const pTokens = el('panel-tokens');

    if (modelView) {
      modelView.style.display = nextView === 'models' ? 'block' : 'none';
      if (nextView === 'models') {
        modelView.style.animation = 'agFadeIn .18s cubic-bezier(0.16,1,0.3,1)';
        renderModelUsageView();
      }
    }
    if (reqView) {
      reqView.style.display = nextView === 'requests' ? 'flex' : 'none';
      if (nextView === 'requests') {
        reqView.style.animation = 'agFadeIn .18s cubic-bezier(0.16,1,0.3,1)';
        renderRequestsLiveView({ force: true });
        if (!lastHistorySync || (Date.now() - lastHistorySync) > 5000) {
          lastRequestsLiveSyncAt = Date.now();
          void syncTokenHistoryFromHost(false);
        }
      }
    }
    if (tokensMain) {
      tokensMain.style.display = nextView === 'tokens' ? 'block' : 'none';
      if (nextView === 'tokens') {
        tokensMain.style.animation = 'agFadeIn .18s cubic-bezier(0.16,1,0.3,1)';
        renderActiveHeatView();
      }
    }
    if (statCards) statCards.style.display = nextView === 'tokens' ? 'grid' : 'none';
    if (titleTokens) {
      titleTokens.textContent = nextView === 'models'
        ? t('tokens.titleModels')
        : (nextView === 'requests' ? t('tokens.titleRequests') : t('tokens.title'));
    }
    if (pTokens) {
      const isWideRequests = nextView === 'requests';
      pTokens.classList?.toggle?.('requests-wide-view', isWideRequests);
      let curCls = pTokens.getAttribute?.('class') || '';
      if (isWideRequests) {
        if (!curCls.includes('requests-wide-view')) curCls = (curCls + ' requests-wide-view').trim();
      } else {
        curCls = curCls.replace(/\brequests-wide-view\b/g, '').trim();
      }
      pTokens.setAttribute?.('class', curCls);
    }
    positionFloatingPanels();
    syncPanelPickerActiveState();
  }

  el('tok-view-tokens')?.addEventListener('click', () => switchTokenView('tokens'));
  el('tok-view-models')?.addEventListener('click', () => switchTokenView('models'));
  el('tok-view-cost')?.addEventListener('click', () => switchTokenView('cost'));
  el('tok-view-requests')?.addEventListener('click', () => switchTokenView('requests'));
  el('req-filter-all')?.addEventListener('click', () => { reqLogStatusFilter = 'all'; reqLogPageLimit = 50; renderRequestsLiveView({ force: true }); });
  el('req-filter-success')?.addEventListener('click', () => { reqLogStatusFilter = 'success'; reqLogPageLimit = 50; renderRequestsLiveView({ force: true }); });
  el('req-filter-error')?.addEventListener('click', () => { reqLogStatusFilter = 'error'; reqLogPageLimit = 50; renderRequestsLiveView({ force: true }); });
  el('req-sort-bar')?.addEventListener('click', (e) => {
    const btn = e?.target?.closest?.('[data-req-sort]') || (e?.target?.getAttribute?.('data-req-sort') ? e.target : null);
    const sortVal = btn?.getAttribute?.('data-req-sort');
    if (sortVal && ['time_desc', 'tokens_desc', 'cost_desc', 'duration_desc', 'speed_desc'].includes(sortVal)) {
      reqLogSortBy = sortVal;
      reqLogPageLimit = 50;
      renderRequestsLiveView({ force: true });
    }
  });
  el('btn-req-live-more')?.addEventListener('click', () => { reqLogPageLimit = (Number(reqLogPageLimit) || 50) + 50; renderRequestsLiveView({ force: true }); });
  let pricingSyncBusy = false;
  let pricingSyncNoteState = null;
  let pricingSyncNoteTimer = null;
  earlyDisposeHooks.push(() => {
    if (pricingSyncNoteTimer) {
      clearTimeout(pricingSyncNoteTimer);
      pricingSyncNoteTimer = null;
    }
  });

  function formatPricingSyncShortTime(isoStr) {
    if (!isoStr) return '';
    const ts = Date.parse(isoStr);
    if (!Number.isFinite(ts)) return '';
    const d = new Date(ts);
    const pad2 = n => String(n).padStart(2, '0');
    return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function updatePricingSyncButtonTooltip(cat = null) {
    const info = cat || (typeof getDynamicPricingCatalog === 'function' ? getDynamicPricingCatalog() : null);
    const hasSynced = Boolean(info && Number(info.modelCount) > 0 && info.updatedAt);
    const tip = hasSynced
      ? t('reqLog.syncPricingTitleUpdated', {
        count: Number(info.modelCount) || 0,
        sources: Array.isArray(info.sources) && info.sources.length ? info.sources.join(' + ') : 'models.dev',
        time: formatPricingSyncShortTime(info.updatedAt)
      })
      : t('reqLog.syncPricingTitle');
    for (const id of ['btn-req-sync-pricing', 'btn-cost-sync-pricing']) {
      const btn = el(id);
      if (btn) btn.title = tip;
    }
  }

  function renderPricingSyncUiState() {
    for (const id of ['btn-req-sync-pricing', 'btn-cost-sync-pricing']) {
      const btn = el(id);
      if (!btn) continue;
      btn.disabled = pricingSyncBusy;
      btn.textContent = pricingSyncBusy ? t('reqLog.syncingPricing') : t('reqLog.syncPricing');
    }
    for (const id of ['req-pricing-sync-note', 'cost-pricing-sync-note']) {
      const noteEl = el(id);
      if (!noteEl) continue;
      const baseCls = id === 'req-pricing-sync-note' ? 'req-pricing-sync-note' : 'cost-pricing-sync-note';
      if (!pricingSyncNoteState || !pricingSyncNoteState.text) {
        noteEl.style.display = 'none';
        noteEl.textContent = '';
        noteEl.className = baseCls;
      } else {
        noteEl.style.display = id === 'req-pricing-sync-note' ? 'inline-flex' : 'block';
        noteEl.textContent = pricingSyncNoteState.text;
        const toneCls = pricingSyncNoteState.kind === 'err' ? ' is-err' : (pricingSyncNoteState.kind === 'ok' ? ' is-ok' : '');
        noteEl.className = `${baseCls}${toneCls}`;
      }
    }
    updatePricingSyncButtonTooltip();
  }

  async function triggerSyncPricingCatalog(opts = {}) {
    if (pricingSyncBusy) return { ok: false, busy: true };
    pricingSyncBusy = true;
    if (pricingSyncNoteTimer) {
      clearTimeout(pricingSyncNoteTimer);
      pricingSyncNoteTimer = null;
    }
    pricingSyncNoteState = { kind: 'busy', text: t('reqLog.syncingPricing') };
    renderPricingSyncUiState();
    try {
      const out = await callBackendWithPriority({
        ipcCall: typeof window?.contextMeterAPI?.syncPricing === 'function'
          ? () => window.contextMeterAPI.syncPricing({ force: opts.force !== false })
          : null,
        liveRoute: '/sync-pricing',
        liveBody: { force: opts.force !== false },
        liveFetchOpts: { timeoutMs: 20000 }
      });
      const res = out?.result || null;
      if (res && res.ok) {
        const count = Number(res.modelCount) || 0;
        const repriced = Number(res.repricedCount) || 0;
        pricingSyncNoteState = {
          kind: 'ok',
          text: repriced > 0
            ? t('reqLog.syncPricingDoneRepriced', { count, repriced })
            : t('reqLog.syncPricingDone', { count })
        };
        await syncTokenHistoryFromHost(true);
        renderRequestsLiveView({ force: true });
        pricingSyncNoteTimer = setTimeout(() => {
          pricingSyncNoteState = null;
          renderPricingSyncUiState();
        }, 8000);
        return res;
      }
      const errMsg = res?.error || 'network_error';
      pricingSyncNoteState = { kind: 'err', text: t('reqLog.syncPricingFailed', { error: errMsg }) };
      return { ok: false, error: errMsg };
    } catch (err) {
      const errMsg = err?.message || String(err || 'network_error');
      pricingSyncNoteState = { kind: 'err', text: t('reqLog.syncPricingFailed', { error: errMsg }) };
      return { ok: false, error: errMsg };
    } finally {
      pricingSyncBusy = false;
      renderPricingSyncUiState();
    }
  }

  el('btn-req-sync-pricing')?.addEventListener('click', () => {
    void triggerSyncPricingCatalog({ force: true });
  });
  el('btn-cost-sync-pricing')?.addEventListener('click', () => {
    void triggerSyncPricingCatalog({ force: true });
  });

  // 每日自动同步一次最新模型价格与限时优惠阶梯
  function ensureDailyPricingSync() {
    if (typeof window === 'undefined' || isHostMockedEnv()) return;
    const todayYmd = getTodayLocalYmd();
    try {
      const lastYmd = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_daily_pricing_sync_ymd_v1') : '';
      if (lastYmd === todayYmd) return;
      if (typeof localStorage !== 'undefined') localStorage.setItem('ag_daily_pricing_sync_ymd_v1', todayYmd);
    } catch { }
    void triggerSyncPricingCatalog({ force: true }).then(() => {
      try { if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard(); } catch { }
    }).catch(() => { });
  }
  if (typeof setTimeout === 'function' && typeof window !== 'undefined' && !isHostMockedEnv()) {
    setTimeout(() => { ensureDailyPricingSync(); }, 1200);
  }
  el('btn-req-live-refresh')?.addEventListener('click', () => {
    lastRequestsLiveSyncAt = Date.now();
    renderRequestsLiveView({ force: true });
    void syncTokenHistoryFromHost(true);
  });


  el('tok-view-tokens')?.addEventListener('click', () => switchTokenView('tokens'));
  el('tok-view-models')?.addEventListener('click', () => switchTokenView('models'));
  el('tok-view-cost')?.addEventListener('click', () => switchTokenView('cost'));
  el('model-period-7d')?.addEventListener('click', () => {
    modelUsagePeriodDays = 7;
    modelUsageOffsetDays = 0;
    renderModelUsageView();
  });
  el('model-period-30d')?.addEventListener('click', () => {
    modelUsagePeriodDays = 30;
    modelUsageOffsetDays = 0;
    renderModelUsageView();
  });
  el('model-group-model')?.addEventListener('click', () => {
    modelUsageGroupBy = 'model';
    renderModelUsageView();
  });
  el('model-group-variant')?.addEventListener('click', () => {
    modelUsageGroupBy = 'variant';
    renderModelUsageView();
  });
  el('model-metric-total')?.addEventListener('click', () => {
    modelUsageMetric = 'total';
    renderModelUsageView();
  });
  el('model-metric-nocache')?.addEventListener('click', () => {
    modelUsageMetric = 'noCache';
    renderModelUsageView();
  });
  el('model-scale-mixed')?.addEventListener('click', () => {
    modelUsageScaleMode = 'mixed';
    renderModelUsageView();
  });
  el('model-scale-linear')?.addEventListener('click', () => {
    modelUsageScaleMode = 'linear';
    renderModelUsageView();
  });
  el('model-toggle-unattr')?.addEventListener('click', () => {
    modelUsageHideUnattr = !modelUsageHideUnattr;
    renderModelUsageView();
  });
  el('btn-model-win-prev')?.addEventListener('click', () => {
    modelUsageOffsetDays += modelUsagePeriodDays;
    renderModelUsageView();
  });
  el('btn-model-win-next')?.addEventListener('click', () => {
    modelUsageOffsetDays = Math.max(0, modelUsageOffsetDays - modelUsagePeriodDays);
    renderModelUsageView();
  });

  // =========================================================================
  // 一键启动 CLI 模式（当前项目目录绑定 + 中文/空格路径兼容 + 错误提示）
  // =========================================================================
  let cliLaunchBusy = false;
  let cliToastTimer = null;
  let lastCliLaunchResult = null;

  function syncQuotaWindowModeUi() {
    const seg = el('quota-mode-segmented');
    if (seg) {
      for (const btn of Array.from(seg.children || [])) {
        const mode = btn.getAttribute?.('data-quota-window-mode');
        const active = mode === quotaBadgeWindowMode;
        btn.classList?.toggle?.('active', active);
        btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
      }
    }
  }

  function setQuotaBadgeWindowMode(mode, opts = {}) {
    const next = VALID_QUOTA_WINDOW_MODES.includes(mode) ? mode : 'auto';
    quotaBadgeWindowMode = next;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem('ag_quota_badge_window_mode', next);
    } catch { }
    syncQuotaWindowModeUi();
    if (typeof renderQuotaBoard === 'function') {
      renderQuotaBoard(Date.now(), { animate: false });
    }
    if (opts.persist !== false && (typeof window?.contextMeterAPI?.saveSettings === 'function' || hasLiveHttpBridge())) {
      void saveSettingsPayloadBridge({ quotaBadgeWindowMode: next });
    }
    return quotaBadgeWindowMode;
  }

  function cycleQuotaBadgeWindowMode() {
    const idx = VALID_QUOTA_WINDOW_MODES.indexOf(quotaBadgeWindowMode);
    const next = VALID_QUOTA_WINDOW_MODES[(idx + 1) % VALID_QUOTA_WINDOW_MODES.length];
    return setQuotaBadgeWindowMode(next, { persist: true });
  }

  el('badge-quota')?.addEventListener('click', e => {
    if (e?.altKey) {
      e?.preventDefault?.();
      cycleQuotaBadgeWindowMode();
      return;
    }
    toggleQuota('badge-quota');
  });
  el('badge').addEventListener('click', () => toggleContext('badge'));
  el('badge-speed')?.addEventListener('click', () => toggleContext('badge-speed'));
  el('badge-tokens').addEventListener('click', () => toggleTokens('badge-tokens'));
  el('badge-overflow')?.addEventListener('click', toggleOverflowMenu);

  el('overflow-quota-btn')?.addEventListener('click', () => switchPanelFromPicker('quota'));
  el('overflow-context-btn')?.addEventListener('click', () => switchPanelFromPicker('context'));
  el('overflow-tokens-btn')?.addEventListener('click', () => switchPanelFromPicker('tokens'));

  const overflowMenuEl = el('overflow-menu');
  if (overflowMenuEl) {
    overflowMenuEl.addEventListener('mouseenter', () => { cancelClosePanelPicker(); hideContextTooltip(); });
    overflowMenuEl.addEventListener('mouseleave', () => scheduleClosePanelPicker());
    overflowMenuEl.addEventListener('focusin', () => cancelClosePanelPicker());
    overflowMenuEl.addEventListener('focusout', () => scheduleClosePanelPicker(120));
    overflowMenuEl.addEventListener('keydown', (e) => {
      const items = Array.from(overflowMenuEl.children || []).filter(n => !n.hidden);
      if (!items.length) return;
      const curIdx = items.findIndex(n => n === shadow.activeElement || n === document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault?.(); items[curIdx >= 0 ? (curIdx + 1) % items.length : 0]?.focus?.(); }
      else if (e.key === 'ArrowUp') { e.preventDefault?.(); items[curIdx > 0 ? curIdx - 1 : items.length - 1]?.focus?.(); }
    });
  }

  for (const pickerTriggerId of ['badge-overflow', 'badge-dock-wake']) {
    const triggerEl = el(pickerTriggerId);
    if (!triggerEl) continue;
    triggerEl.addEventListener('mouseenter', () => { hideContextTooltip(); openPanelPicker(pickerTriggerId, { viaHover: true }); });
    triggerEl.addEventListener('mouseleave', () => scheduleClosePanelPicker());
    triggerEl.addEventListener('focus', () => { if (!canOpenPickerOnFocus(triggerEl)) return; hideContextTooltip(); openPanelPicker(pickerTriggerId); });
    triggerEl.addEventListener('blur', () => scheduleClosePanelPicker(120));
  }
  el('close').addEventListener('click', () => showPanel('none'));
  el('close-tokens')?.addEventListener('click', () => showPanel('none'));
  el('close-quota')?.addEventListener('click', () => showPanel('none'));
  el('badge-quota')?.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
    cycleQuotaBadgeWindowMode();
  });
  el('badge').addEventListener('mouseenter', () => {
    if (enforceMarketplaceAvoidance()) return;
    if (!isAnyPanelOpen()) showContextTooltip();
  });
  el('badge').addEventListener('mouseleave', () => { hideContextTooltip(); });
  el('badge').addEventListener('focus', () => {
    if (enforceMarketplaceAvoidance()) return;
    if (!isAnyPanelOpen()) showContextTooltip();
  });
  el('badge').addEventListener('blur', () => { hideContextTooltip(); });

  el('theme-toggle')?.addEventListener('click', cycleTheme);
  el('theme-toggle-tokens')?.addEventListener('click', cycleTheme);
  el('badge').addEventListener('contextmenu', e => { e.preventDefault(); cycleTheme(); });
  el('badge-tokens').addEventListener('contextmenu', e => { e.preventDefault(); cycleTheme(); });
  el('badge-speed')?.addEventListener('contextmenu', e => { e.preventDefault(); cycleTheme(); });

  // =========================================================================
  // 模块 3: 上下文面板分页、设置视图、模型产品偏好、重启验证与速度对比
  // =========================================================================
  const paneSession = el('pane-ctx-session');
  const paneSettings = el('pane-ctx-settings');
  const globalRestartModal = el('global-restart-modal');
  const modalRestartTitle = el('modal-restart-title');
  const modalRestartText = el('modal-restart-text');
  const modalRestartFeedback = el('modal-restart-feedback');
  const btnModalRestartCancel = el('btn-modal-restart-cancel');
  const btnModalRestartConfirm = el('btn-modal-restart-confirm');

  const CTX_DEFAULT_TOKENS = 256000;
  activeContextTab = 'session';
  isContextSettingsView = false;
  let activeSessionModelKey = null;
  let activeSessionProductKey = null;
  let activeSessionEffort = null;
  let activeSessionModelLabel = null;
  let activeSessionEffortUnknown = false;
  let activeSessionModelUnknown = false;
  let activeSessionModelRole = null;
  let activeSessionModelConfirmed = false;
  let pendingUpdateRestart = false;
  let restartTimeoutTimer = null;
  let hostSupportsRestart = true;

  function formatKShort(tokens) {
    const n = Number(tokens);
    if (!Number.isFinite(n) || n <= 0) return '—';
    if (typeof formatTokensK === 'function') return formatTokensK(n);
    return short(n);
  }

  function formatMonthDayTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${mi}`;
  }

  function formatEffortZh(effort) {
    if (!effort) return '';
    const lang = typeof getPanelLanguage === 'function' ? getPanelLanguage() : 'zh-CN';
    if (typeof formatEffortLabel === 'function') return formatEffortLabel(effort, lang);
    return String(effort);
  }

  /**
   * 合并模型产品名与档位后缀，严格剥离尾部重复档位括号，避免出现 "(High) (High)"。
   */
  function formatProductDisplayWithEffort(rawLabel, explicitEffort = null) {
    const text = String(rawLabel || '').trim();
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    if (core && typeof core.splitModelDisplayAndEffort === 'function') {
      const split = core.splitModelDisplayAndEffort(text, explicitEffort || null);
      const base = split.baseLabel || text;
      const eff = explicitEffort || split.effort;
      if (!eff) return base;
      const effDisp = formatEffortZh(eff);
      if (!effDisp) return base;
      return `${base} (${effDisp})`;
    }
    if (!explicitEffort) return text;
    const effDisp = formatEffortZh(explicitEffort);
    if (!effDisp) return text;
    const low = text.toLowerCase();
    const rawEff = String(explicitEffort).trim().toLowerCase();
    if (low.endsWith(`(${rawEff})`) || low.endsWith(`(${effDisp.toLowerCase()})`)) {
      return text;
    }
    return `${text} (${effDisp})`;
  }

  function groupProductSafe(input) {
    if (typeof groupModelProduct === 'function') return groupModelProduct(input || {});
    const rawId = String(input?.modelId || input?.label || 'unknown').trim();
    const low = rawId.toLowerCase();
    const vendor = low.includes('claude') ? 'Anthropic' : (low.includes('gpt') || low.includes('o1') || low.includes('o3')) ? 'OpenAI' : (low.includes('gemini') ? 'Google' : '其他');
    return { productKey: low, productLabel: input?.label || rawId, vendor, effort: input?.effort || null };
  }

  function resolveStableModelKeyClient(rawOrLatest) {
    if (!rawOrLatest) return null;
    if (typeof resolveStableModelId === 'function') {
      const resolved = resolveStableModelId(rawOrLatest, state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || []);
      if (resolved) return resolved;
    }
    if (typeof rawOrLatest === 'string') {
      const s = rawOrLatest.trim().toLowerCase();
      return s || null;
    }
    const str = String(rawOrLatest.modelId || rawOrLatest.modelRaw || rawOrLatest.model || '').trim().toLowerCase();
    return str || null;
  }

  // =========================================================================
  // ELV-41 / ELV-43: 官方模型选择器识别与多通道请求拦截注入器
  // 支持：主世界 LS 客户端装饰器、WebSocket (Lcc JSON)、Fetch/XHR (JSON / Envelope / Protobuf)
  // 严格过滤 StartCascade，仅拦截 SendUserCascadeMessage；不从面板配置卡猜测模型
  // =========================================================================
  function extractHostSelectedModel() {
    if (typeof document === 'undefined') return null;
    const triggers = typeof document.querySelectorAll === 'function'
      ? Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"]'))
      : (typeof document.querySelector === 'function' ? [document.querySelector('[data-testid="model-selector-trigger"]')].filter(Boolean) : []);
    if (!triggers.length) return null;

    const visibleTriggers = [];
    for (const candidate of triggers) {
      if (!candidate) continue;
      if (host && typeof host.contains === 'function' && host.contains(candidate)) continue;
      if (typeof candidate.closest === 'function' && candidate.closest('#ag-context-meter')) continue;
      if (typeof candidate.getBoundingClientRect === 'function') {
        const rect = candidate.getBoundingClientRect();
        if (rect && rect.width === 0 && rect.height === 0) continue;
      }
      visibleTriggers.push(candidate);
    }
    if (!visibleTriggers.length) return null;

    // 多分屏场景优先选取包含或最贴近当前宿主焦点的选择器
    let trigger = visibleTriggers[0];
    if (visibleTriggers.length > 1) {
      const activeEl = document.activeElement;
      const focusInsidePlugin = !activeEl
        || (host && (activeEl === host || host.contains?.(activeEl)))
        || Boolean(activeEl?.closest?.('#ag-context-meter'));
      if (!focusInsidePlugin) {
        const activeAncestors = new Set();
        let cur = activeEl;
        let guard = 0;
        while (cur && guard++ < 64) {
          activeAncestors.add(cur);
          cur = cur.parentElement || cur.parentNode || null;
        }
        let bestDist = Infinity;
        for (const cand of visibleTriggers) {
          let p = cand;
          let dist = 0;
          let found = false;
          while (p && dist < 64) {
            if (activeAncestors.has(p) || (typeof p.contains === 'function' && p.contains(activeEl))) {
              found = true;
              break;
            }
            p = p.parentElement || p.parentNode || null;
            dist++;
          }
          if (found && dist < bestDist) {
            bestDist = dist;
            trigger = cand;
          }
        }
      }
    }

    let rawEffortAttr = null;
    const effortEl = trigger.querySelector?.('[data-testid="model-selector-effort-option"]')
      || trigger.querySelector?.('[data-effort]');
    if (effortEl) {
      rawEffortAttr = effortEl.getAttribute?.('data-effort') || effortEl.textContent?.trim() || null;
    }

    const clone = trigger.cloneNode ? trigger.cloneNode(true) : trigger;
    const svgs = clone.querySelectorAll ? clone.querySelectorAll('svg, [aria-hidden="true"]') : [];
    if (svgs && svgs.forEach) svgs.forEach(s => s.remove());
    const rawText = (clone.textContent || '').trim();
    if (!rawText) return null;

    const effortCaseMap = {
      'extra high': 'Extra High',
      xhigh: 'XHigh',
      'x high': 'XHigh',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      extra: 'Extra',
      minimal: 'Minimal',
      max: 'Max'
    };
    const MODEL_SERIES_PAREN_RE = /^(?:carbon|argon|neon|orchestrator|hydrogen|flash|pro|preview|thinking|beta)$/i;

    let baseText = rawText;
    let effortToken = rawEffortAttr;
    let hasExplicitUnknownEffort = false;

    if (effortToken) {
      const eLo = String(effortToken).trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
      if (!effortCaseMap[eLo]) {
        hasExplicitUnknownEffort = true;
        effortToken = null;
      }
    }

    const mParen = rawText.match(/^(.*?)\s*[（(](Extra High|XHigh|Low|Medium|High|Extra|Minimal|Max)[)）]\s*$/i);
    if (mParen) {
      baseText = mParen[1].trim() || rawText;
      if (!effortToken && !hasExplicitUnknownEffort) effortToken = mParen[2];
    } else {
      const mTrail = rawText.match(/^(.*?)\s+(Extra High|XHigh|Low|Medium|High|Minimal|Max)\s*$/i);
      if (mTrail) {
        baseText = mTrail[1].trim() || rawText;
        if (!effortToken && !hasExplicitUnknownEffort) effortToken = mTrail[2];
      } else {
        const mAnyParen = rawText.match(/^(.*?)\s*[（(]([^()]{1,24})[)）]\s*$/);
        if (mAnyParen && !MODEL_SERIES_PAREN_RE.test(mAnyParen[2].trim())) {
          baseText = mAnyParen[1].trim() || rawText;
          hasExplicitUnknownEffort = true;
        }
      }
    }
    const normEffort = effortToken
      ? (effortCaseMap[String(effortToken).trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase()] || effortToken)
      : null;
    const parenLabel = (normEffort && baseText && !/[（(][^()]+[)）]\s*$/.test(baseText)) ? `${baseText} (${normEffort})` : rawText;

    const configs = Array.isArray(state.cascadeModelConfigs)
      ? state.cascadeModelConfigs
      : (Array.isArray(state.scan?.cascadeModelConfigs) ? state.scan.cascadeModelConfigs : []);

    const knownIdSet = new Set();
    for (const c of configs) {
      const c1 = String(c?.modelId || '').trim().toLowerCase();
      const c2 = String(c?.modelOrAlias?.model || '').trim().toLowerCase();
      if (c1) knownIdSet.add(c1);
      if (c2) knownIdSet.add(c2);
    }
    const BUILTIN_MODEL_RE = /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?m(?:40[0-5]|41[7-9]|427|437|438|52[5-8]|53[0-7]|578|66[7-9]|670|681)|m(?:40[0-5]|41[7-9]|427|437|438|52[5-8]|53[0-7]|578|66[7-9]|670|681)|gemini-flash-worker-agy|gemini[-.\s_]*(?:4|3\.8|3\.5|3\.1)[-\s_]*(?:neon|hydrogen|argon|carbon|flash|pro)|claude[-.\s_]*(?:opus|sonnet)[-\s_]*5[._-]5|gpt[-.\s_]*oss[-.\s_]*120b|orchestrator\s*[（(](?:neon|argon|carbon|hydrogen)[)）])(?=$|[^a-z0-9])/i;

    const resolveConfigMatchOnly = (cand) => {
      if (!cand) return null;
      const candLo = String(cand).trim().toLowerCase();
      if (!candLo) return null;
      const matchedCfg = configs.find(c =>
        String(c?.modelId || '').trim().toLowerCase() === candLo
        || String(c?.modelOrAlias?.model || '').trim().toLowerCase() === candLo
        || String(c?.label || '').trim().toLowerCase() === candLo
      );
      return matchedCfg
        ? (resolveStableModelKeyClient(matchedCfg) || String(matchedCfg.modelOrAlias?.model || matchedCfg.modelId || candLo).trim().toLowerCase())
        : null;
    };

    const rawCandidates = [parenLabel, rawText, baseText];
    // 带前缀标签拆解：例如 "Orchestrator · Gemini 4 Neon" / "Planning - Gemini 4 Argon" / "[Worker] Gemini 4 Hydrogen"
    for (const seg of baseText.split(/\s*(?:·|\||\/|:|—|–|->|»|\]|\s-\s)\s*/)) {
      const s = seg.trim();
      if (s && s !== baseText) {
        if (normEffort) rawCandidates.push(`${s} (${normEffort})`);
        rawCandidates.push(s);
      }
    }

    let stableId = null;
    for (const cand of rawCandidates) {
      const cfgHit = resolveConfigMatchOnly(cand);
      if (cfgHit) {
        stableId = cfgHit;
        break;
      }
    }
    if (!stableId) {
      for (const cand of rawCandidates) {
        if (BUILTIN_MODEL_RE.test(cand)) {
          stableId = typeof resolveStableModelId === 'function'
            ? (resolveStableModelId(cand, configs) || cand.toLowerCase())
            : cand.toLowerCase();
          break;
        }
      }
    }

    // 遍历宿主动态 configs（按标签长度降序，支持前缀修饰，且不误吞未知模型）
    let matchedProductConfigs = [];
    let matchedExactCfg = null;
    if (configs.length) {
      const hay = ` ${baseText.toLowerCase().replace(/\s+/g, ' ')} `;
      const hayWithEffort = ` ${parenLabel.toLowerCase().replace(/\s+/g, ' ')} `;
      const sortedCfgs = configs.slice().sort((a, b) => String(b?.label || b?.modelId || '').length - String(a?.label || a?.modelId || '').length);
      for (const c of sortedCfgs) {
        const cLabel = String(c?.label || '').trim().toLowerCase();
        const cId = String(c?.modelId || c?.modelOrAlias?.model || '').trim().toLowerCase();
        const gC = groupProductSafe({ modelId: c?.modelId || c?.modelOrAlias?.model || cLabel, label: c?.label });
        const prodBase = String(gC?.productLabel || '').trim().toLowerCase();
        const cEffort = gC?.effort ? String(gC.effort).trim().toLowerCase() : '';
        const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const labelHit = cLabel && new RegExp(`(?:^|[^a-z0-9])${esc(cLabel)}(?=$|[^a-z0-9])`).test(hayWithEffort);
        const prodHit = prodBase && new RegExp(`(?:^|[^a-z0-9])${esc(prodBase)}(?=$|[^a-z0-9])`).test(hay);
        const idHit = cId && new RegExp(`(?:^|[^a-z0-9])${esc(cId)}(?=$|[^a-z0-9])`).test(hay);
        if (labelHit || prodHit || idHit) {
          matchedProductConfigs.push({ cfg: c, group: gC, effortLo: cEffort });
          if (!matchedExactCfg) {
            if (normEffort && cEffort === normEffort.toLowerCase()) {
              matchedExactCfg = c;
            } else if (!normEffort && !cEffort && (labelHit || idHit)) {
              matchedExactCfg = c;
            }
          }
        }
      }
    }

    if (!stableId && matchedExactCfg) {
      stableId = resolveStableModelKeyClient(matchedExactCfg) || String(matchedExactCfg.modelOrAlias?.model || matchedExactCfg.modelId || '').trim().toLowerCase();
    } else if (!stableId && matchedProductConfigs.length > 0) {
      const firstHit = matchedProductConfigs[0].cfg;
      stableId = resolveStableModelKeyClient(firstHit) || String(firstHit.modelOrAlias?.model || firstHit.modelId || '').trim().toLowerCase();
    }

    const coreRef = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : (globalThis.__AGContextMeterCore || null);
    const poolKeyCandidate = coreRef?.getModelPoolKey ? coreRef.getModelPoolKey(stableId || baseText) : null;
    const isBuiltInMatch = BUILTIN_MODEL_RE.test(baseText) || (stableId && BUILTIN_MODEL_RE.test(stableId));
    const isKnownModel = Boolean(
      matchedExactCfg
      || matchedProductConfigs.length > 0
      || (stableId && knownIdSet.has(stableId.toLowerCase()))
      || isBuiltInMatch
      || (poolKeyCandidate && ['gemini-4-neon', 'gemini-4-hydrogen', 'gemini-4-argon', 'gemini-4-carbon', 'gemini-3.8-flash', 'claude-opus-5-5', 'claude-sonnet-5-5', 'gpt-oss-120b'].includes(poolKeyCandidate))
    );

    const roleHint = `${rawText} ${stableId || ''}`.toLowerCase();
    const role = (/\bworker\b/.test(roleHint) || roleHint.includes('gemini-flash-worker'))
      ? 'worker'
      : ((/\borchestrator\b/.test(roleHint) || /\bplanner\b|\bplanning\b/.test(roleHint)) ? 'orchestrator' : 'execution');

    if (!isKnownModel) {
      const slug = (baseText || rawText).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'model';
      return {
        rawText,
        modelId: rawText,
        productKey: `unknown:${slug}`,
        productLabel: baseText || rawText,
        effort: normEffort || null,
        effortUnknown: hasExplicitUnknownEffort,
        isUnknownModel: true,
        role,
        source: 'dom_trigger'
      };
    }

    const canonicalBaseLabel = matchedExactCfg?.label
      || matchedProductConfigs[0]?.group?.productLabel
      || baseText;
    const g = groupProductSafe({
      modelId: matchedExactCfg?.modelId || matchedExactCfg?.modelOrAlias?.model || stableId || canonicalBaseLabel,
      label: matchedExactCfg?.label || (normEffort ? `${canonicalBaseLabel} (${normEffort})` : canonicalBaseLabel),
      effort: normEffort || undefined
    });

    // 多档位配置存在但 UI 未带任何档位标签时（或明确带未知括弧档位时），显示未知档位且禁止偷借任意成员的档位
    const productEfforts = new Set(
      matchedProductConfigs
        .filter(x => x.group?.productKey === g.productKey && x.group?.effort)
        .map(x => String(x.group.effort).toLowerCase())
    );
    const hasEffortlessMember = matchedProductConfigs.some(x => x.group?.productKey === g.productKey && !x.group?.effort);
    const missingExpectedEffort = !normEffort && productEfforts.size > 0 && !hasEffortlessMember && !/orchestrator\s*[（(]/i.test(baseText);
    const effortUnknown = Boolean(hasExplicitUnknownEffort || missingExpectedEffort);
    const resolvedEffort = effortUnknown ? null : (normEffort || g.effort || null);

    return {
      rawText,
      modelId: stableId || parenLabel,
      productKey: g.productKey,
      productLabel: g.productLabel || baseText,
      effort: resolvedEffort,
      effortUnknown,
      isUnknownModel: false,
      role,
      source: 'dom_trigger'
    };
  }

  let activeScanController = null;
  let compactThrottleTimer = null;
  const compactDispatches = new Map();
  const hookedWebSockets = new Set();

  function clearCompactingTransition() {
    if (state.compactProbeTimer) {
      clearInterval(state.compactProbeTimer);
      state.compactProbeTimer = null;
    }
    if (compactThrottleTimer) {
      clearTimeout(compactThrottleTimer);
      compactThrottleTimer = null;
    }
    state.compacting = null;
  }
  earlyDisposeHooks.push(clearCompactingTransition);

  function triggerImmediateCompactScan(cascadeId = null, opts = {}) {
    if (state.disposed) return;
    const cid = cascadeId || state.route;
    if (!cid || cid !== state.route) return;
    const now = Date.now();
    const urgent = Boolean(opts && opts.urgent);
    if (urgent) {
      if (compactThrottleTimer) {
        clearTimeout(compactThrottleTimer);
        compactThrottleTimer = null;
      }
      if (activeScanController) {
        try { activeScanController.abort(); } catch { }
        activeScanController = null;
      }
      state.pendingCompactForceScan = false;
      state.lastCompactForceScanAt = now;
      void scan(state.generation, cid, true);
      return;
    }
    if (state.scanBusy) {
      state.pendingCompactForceScan = true;
      return;
    }
    if (now - (state.lastCompactForceScanAt || 0) < 250) {
      state.pendingCompactForceScan = true;
      if (!compactThrottleTimer) {
        compactThrottleTimer = setTimeout(() => {
          compactThrottleTimer = null;
          if (!state.disposed && state.pendingCompactForceScan && state.route === cid && !state.scanBusy) {
            state.pendingCompactForceScan = false;
            state.lastCompactForceScanAt = Date.now();
            void scan(state.generation, cid, true);
          }
        }, 260);
      }
      return;
    }
    state.pendingCompactForceScan = false;
    state.lastCompactForceScanAt = now;
    void scan(state.generation, cid, true);
  }

  function beginCompactingTransition(cascadeId = null) {
    if (state.disposed) return;
    const cid = cascadeId || state.route;
    if (!cid || cid !== state.route) return;
    clearLivePendingRequestWait();
    const nowMs = Date.now();
    if (state.compacting && state.compacting.cascadeId === cid) {
      if (state.lastDomCompactingActive) {
        state.compacting.domEndedAtMs = 0;
        state.compacting.postDomEndScans = 0;
      }
      render();
      return;
    }
    const hasBaselineScan = Boolean(state.scan?.session);
    const prevCpIdx = hasBaselineScan && Number.isInteger(state.scan.session.lastCheckpointIndex)
      ? state.scan.session.lastCheckpointIndex
      : -1;
    state.compacting = {
      cascadeId: cid,
      startedAtMs: nowMs,
      domEndedAtMs: 0,
      postDomEndScans: 0,
      baselineHydrated: hasBaselineScan,
      baselineCheckpointIndex: prevCpIdx
    };
    if (state.compactProbeTimer) clearInterval(state.compactProbeTimer);
    state.compactProbeTimer = setInterval(() => {
      if (state.disposed || !state.compacting || state.compacting.cascadeId !== state.route) {
        clearCompactingTransition();
        return;
      }
      checkHostDomCompactionSignals();
      if (!state.compacting) return;
      const now = Date.now();
      const backendCpRunning = Number.isInteger(state.scan?.session?.inProgressCheckpointIndex)
        && state.scan.session.inProgressCheckpointIndex >= 0;
      const hostActivelyCompacting = Boolean(state.lastDomCompactingActive || backendCpRunning);
      if (hostActivelyCompacting) {
        if (now - state.compacting.startedAtMs > 300000) {
          clearCompactingTransition();
          triggerImmediateCompactScan(state.route, { urgent: true });
          render();
          return;
        }
        if (!state.scanBusy && now - (state.lastCompactForceScanAt || 0) >= 3500) {
          triggerImmediateCompactScan(state.route);
        }
        return;
      }
      if (state.compacting.domEndedAtMs > 0) {
        if ((state.compacting.postDomEndScans || 0) >= 5 && now - state.compacting.domEndedAtMs > 25000) {
          clearCompactingTransition();
          render();
          return;
        }
      } else if (now - state.compacting.startedAtMs > 180000) {
        clearCompactingTransition();
        triggerImmediateCompactScan(state.route, { urgent: true });
        render();
        return;
      }
      if (!state.scanBusy) {
        triggerImmediateCompactScan(state.route);
      }
    }, 1500);
    render();
  }

  function handlePassiveHostWsMessage(ev) {
    if (state.disposed || !state.route || typeof ev?.data !== 'string') return;
    const raw = ev.data;
    const hasCwu = raw.includes('contextWindowUsage') || raw.includes('context_window_usage');
    const hasCheckpoint = raw.includes('"checkpoint"');
    if (!hasCwu && !hasCheckpoint) return;
    try {
      const parsed = JSON.parse(raw);
      const envelopePayload = (parsed && typeof parsed === 'object' && parsed.payload && typeof parsed.payload === 'object')
        ? parsed.payload
        : parsed;
      const update = (envelopePayload && typeof envelopePayload === 'object' && envelopePayload.update && typeof envelopePayload.update === 'object')
        ? envelopePayload.update
        : envelopePayload;
      if (!update || typeof update !== 'object') return;
      const convId = update.conversationId || update.conversation_id || update.cascadeId || update.cascade_id || state.route;
      if (!convId || String(convId).toLowerCase() !== String(state.route).toLowerCase()) return;

      const cwu = update.contextWindowUsage || update.context_window_usage;
      if (cwu && typeof cwu === 'object') {
        const estUsed = Number(cwu.estimatedTokensUsed ?? cwu.estimated_tokens_used);
        const maxCtx = Number(cwu.maxContextTokens ?? cwu.max_context_tokens);
        const lastStep = Number(cwu.lastStepIndex ?? cwu.last_step_index);
        const genIdx = Number(cwu.generatorMetadataIndex ?? cwu.generator_metadata_index);
        const afterCompact = Boolean(cwu.estimatedAfterCompaction ?? cwu.estimated_after_compaction);
        state.hostContextWindowUsage = {
          cascadeId: state.route,
          estimatedTokensUsed: Number.isFinite(estUsed) && estUsed >= 0 ? estUsed : null,
          maxContextTokens: Number.isFinite(maxCtx) && maxCtx > 0 ? maxCtx : null,
          lastStepIndex: Number.isInteger(lastStep) && lastStep >= 0 ? lastStep : -1,
          generatorMetadataIndex: Number.isInteger(genIdx) && genIdx >= 0 ? genIdx : -1,
          estimatedAfterCompaction: afterCompact,
          at: Date.now()
        };
        if (afterCompact) {
          clearCompactingTransition();
          state.latest = resolveEffectiveLatestWithCompaction(state.latest);
          state.requestAt = Date.now();
          state.requestError = '';
          render();
          triggerImmediateCompactScan(state.route);
          return;
        }
      }
      if (hasCheckpoint) {
        triggerImmediateCompactScan(state.route, { urgent: true });
      }
    } catch { }
  }

  let modelCapabilitiesVersion = 1;

  function mergeCapabilitiesMapClient(incomingMap) {
    if (!incomingMap || typeof incomingMap !== 'object') return;
    if (!state.modelCapabilitiesById || typeof state.modelCapabilitiesById !== 'object') {
      state.modelCapabilitiesById = {};
    }
    let updated = false;
    for (const [rawKey, rawVal] of Object.entries(incomingMap)) {
      if (!rawVal || typeof rawVal !== 'object') continue;
      const k = String(rawKey).trim().toLowerCase().replace(/^model_/, '');
      if (!k) continue;
      state.modelCapabilitiesById[k] = {
        ...(state.modelCapabilitiesById[k] || {}),
        ...rawVal
      };
      updated = true;
    }
    if (updated) modelCapabilitiesVersion++;
  }

  function applyContextViewVisibility() {
    const setPaneVis = (pane, active) => {
      if (!pane) return;
      pane.hidden = !active;
      if (pane.style) pane.style.display = active ? '' : 'none';
    };
    setPaneVis(paneSettings, activeContextTab === 'settings');
    setPaneVis(paneSession, activeContextTab !== 'settings');
  }

  function switchContextTab(tabName) {
    const normTab = tabName === 'settings' ? 'settings' : 'session';
    activeContextTab = normTab;
    isContextSettingsView = normTab === 'settings';
    applyContextViewVisibility();
    if (normTab === 'session') {
      if (typeof renderSessionBentoSections === 'function') renderSessionBentoSections();
      if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard();
      scheduleLatestCallRefresh({ allowTimelineRefresh: true });
    } else if (normTab === 'settings') {
      if (typeof syncThemeModeButtons === 'function') syncThemeModeButtons();
      if (typeof refreshRehydrateStatus === 'function') void refreshRehydrateStatus();
    }
    positionFloatingPanels();
    syncPanelPickerActiveState();
  }

  function openContextSettings(opts = {}) {
    if (el('panel')?.hidden) {
      activeContextTab = 'settings';
      isContextSettingsView = true;
      applyContextViewVisibility();
      showPanel('context');
    } else {
      switchContextTab('settings');
    }
    if (opts?.scrollToUpdate) el('settings-about-update-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    positionFloatingPanels();
    return { mode: 'builtin', section: opts?.scrollToUpdate ? 'settings-about-update-card' : null };
  }

  function closeContextSettings() {
    switchContextTab('session');
    positionFloatingPanels();
  }

  function syncContextModelSelectionFromState() {
    const prevProd = activeSessionProductKey;
    const activeConvId = state.activeConversationId || state.conversationId || state.route || null;

    // 1. 最高优先级：宿主输入框旁真实选中的模型（排除插件自身 DOM）
    const hostSelected = extractHostSelectedModel();
    let exactId = null;
    let detectedProduct = null;
    let detectedEffort = null;
    let isConfirmed = false;

    if (hostSelected && hostSelected.productKey) {
      exactId = hostSelected.modelId;
      detectedProduct = hostSelected.productKey;
      detectedEffort = hostSelected.effort || null;
      isConfirmed = true;
    } else if (state.latest && activeConvId) {
      // 2. 次优先级：检查 state.latest 是否属于当前活跃会话且非历史归档模型
      const candidateId = resolveStableModelKeyClient(state.latest);
      if (candidateId) {
        const configs = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
        const matchedCfg = Array.isArray(configs) && configs.length > 0
          ? configs.find(c => (resolveStableModelKeyClient(c) || c.modelId) === candidateId)
          : null;
        const isAllowedInCatalog = Array.isArray(configs) && configs.length > 0
          ? Boolean(matchedCfg && !matchedCfg.isHistorical)
          : true;
        if (isAllowedInCatalog) {
          const g = groupProductSafe({
            modelId: candidateId,
            label: state.latest?.model || candidateId,
            modelOrAlias: state.latest?.modelOrAlias,
            effort: state.latest?.effort
          });
          exactId = candidateId;
          detectedProduct = g.productKey;
          detectedEffort = g.effort || state.latest?.effort || null;
          isConfirmed = true;
        }
      }
    }

    if (isConfirmed && exactId && detectedProduct) {
      activeSessionModelKey = exactId;
      activeSessionProductKey = detectedProduct;
      activeSessionEffort = detectedEffort;
      activeSessionModelLabel = hostSelected?.productLabel || hostSelected?.rawText || state.latest?.model || null;
      activeSessionEffortUnknown = Boolean(hostSelected?.effortUnknown);
      activeSessionModelUnknown = Boolean(hostSelected?.isUnknownModel);
      activeSessionModelRole = hostSelected?.role || null;
      activeSessionModelConfirmed = true;
      // 严禁在此处用 Date.now() 伪造观测时间戳；仅当无观测记录且有明确后端快照时保留已有真实观测
    } else {
      activeSessionModelConfirmed = false;
      activeSessionModelKey = null;
      activeSessionProductKey = null;
      activeSessionEffort = null;
      activeSessionModelLabel = null;
      activeSessionEffortUnknown = false;
      activeSessionModelUnknown = false;
      activeSessionModelRole = null;
    }

    if (typeof renderQuotaBoard === 'function') renderQuotaBoard();
    if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard();
  }

  async function saveSettingsPayloadBridge(payload = {}) {
    const ipcFn = window.contextMeterAPI?.saveSettings
      ? () => window.contextMeterAPI.saveSettings(payload)
      : null;
    if (!ipcFn && !hasLiveHttpBridge()) {
      return reportSettingsSave({ ok: false, error: t('msg.noHostBridge') });
    }
    try {
      const out = await callBackendWithPriority({
        ipcCall: ipcFn,
        liveRoute: '/save-settings',
        liveBody: payload
      });
      return reportSettingsSave(out.result || { ok: false, error: t('msg.noHostBridge') });
    } catch (e) {
      return reportSettingsSave({ ok: false, error: e?.message || t('msg.noHostBridge') });
    }
  }

  function reportSettingsSave(result) {
    const status = el('prefs-save-status');
    if (status) status.textContent = result?.ok === true ? t('prefs.saved') : t('prefs.saveError', { reason: result?.error || t('msg.unknownErr') });
    return result;
  }

  async function invokeRestartHostApi() {
    if (typeof window !== 'undefined' && typeof window.contextMeterAPI?.restartHost === 'function') {
      return await window.contextMeterAPI.restartHost();
    }
    if (hasLiveHttpBridge()) {
      try {
        return await postLiveHttpEndpoint('/restart-host', {});
      } catch {
        return { ok: true, supported: false };
      }
    }
    return { ok: true, supported: false };
  }

  async function invokeRehydrateApi(endpoint, payload = {}) {
    const ipcMap = {
      status: window.contextMeterAPI?.getRehydrateStatus,
      apply: window.contextMeterAPI?.applyRehydrate,
      disable: window.contextMeterAPI?.disableRehydrate,
      restore: window.contextMeterAPI?.restoreRehydrate,
      installPython: window.contextMeterAPI?.installRehydratePython
    };
    const routeMap = {
      status: '/rehydrate-status',
      apply: '/rehydrate-apply',
      disable: '/rehydrate-disable',
      restore: '/rehydrate-restore',
      installPython: '/rehydrate-install-python'
    };
    const ipcFn = typeof ipcMap[endpoint] === 'function' ? () => ipcMap[endpoint](payload) : null;
    const liveRoute = routeMap[endpoint] || '';
    if ((!ipcFn && !hasLiveRouteCapability(liveRoute)) || !liveRoute) {
      return { ok: false, errorKey: 'rehydrate.result.noBridge', error: t('rehydrate.result.noBridge'), unavailable: true };
    }
    try {
      const out = await callBackendWithPriority({
        ipcCall: ipcFn,
        liveRoute,
        liveBody: payload
      });
      return out.result || { ok: false, errorKey: 'rehydrate.result.noBridge', error: t('rehydrate.result.noBridge'), unavailable: true };
    } catch (e) {
      return { ok: false, error: e?.message || t('rehydrate.result.noBridge') };
    }
  }


  function yieldForSettingsPaint() {
    if (typeof requestAnimationFrame === 'function') {
      return new Promise((resolve) => requestAnimationFrame(resolve));
    }
    if (typeof MessageChannel === 'function') {
      return new Promise((resolve) => {
        const mc = new MessageChannel();
        mc.port1.onmessage = () => resolve();
        mc.port2.postMessage(null);
      });
    }
    return Promise.resolve();
  }

  let isRestartInProgress = false;

  async function executeClientRestart(fromModal = false) {
    if (isRestartInProgress) return;
    isRestartInProgress = true;
    if (btnModalRestartConfirm) btnModalRestartConfirm.disabled = true;
    const feedbackEl = modalRestartFeedback;
    if (feedbackEl) {
      feedbackEl.textContent = t('client.restart.triggering');
      feedbackEl.hidden = false;
    }
    const res = await invokeRestartHostApi();
    if (!res || res.supported === false) {
      hostSupportsRestart = false;
      if (feedbackEl) {
        feedbackEl.textContent = t('client.restart.hostNotSupported');
        feedbackEl.hidden = false;
      }
      isRestartInProgress = false;
      if (btnModalRestartConfirm) btnModalRestartConfirm.disabled = false;
      return;
    }
    if (res.ok === false) {
      if (feedbackEl) {
        feedbackEl.textContent = t('client.restart.failed', { err: translateBackendText(res.error) || t('msg.unknownErr') });
        feedbackEl.hidden = false;
      }
      isRestartInProgress = false;
      if (btnModalRestartConfirm) btnModalRestartConfirm.disabled = false;
      return;
    }
    if (feedbackEl) {
      feedbackEl.textContent = t('models.restart.restarting');
      feedbackEl.hidden = false;
    }
    if (restartTimeoutTimer) clearTimeout(restartTimeoutTimer);
    restartTimeoutTimer = setTimeout(() => {
      if (!state.disposed && feedbackEl) {
        feedbackEl.textContent = t('models.restart.notExited');
        feedbackEl.hidden = false;
      }
      isRestartInProgress = false;
      if (btnModalRestartConfirm) btnModalRestartConfirm.disabled = false;
    }, 15000);
  }

  function disposeModalTopHost() {
    try {
      if (modalTopHost) {
        modalTopHost.remove?.();
      }
    } catch { }
    modalTopHost = null;
    modalTopShadow = null;
  }

  function ensureGlobalRestartModalTopLayer() {
    if (!globalRestartModal || typeof document === 'undefined' || !document.body) return;
    if (typeof document.createElement !== 'function') return;
    try {
      const activePortal = typeof document.querySelector === 'function'
        ? (document.querySelector('[data-base-ui-portal] .settings-modal-container')?.closest?.('[data-base-ui-portal]')
          || document.querySelector('.settings-modal-backdrop')?.closest?.('[data-base-ui-portal]')
          || null)
        : null;
      const targetParent = activePortal || document.body;
      if (!modalTopHost || !modalTopShadow) {
        const candidate = document.createElement('div');
        if (!candidate || typeof candidate.attachShadow !== 'function') return;
        const cShadow = candidate.attachShadow({ mode: 'open' });
        if (!cShadow || cShadow === shadow) return;
        candidate.id = MODAL_TOP_HOST_ID;
        candidate.setAttribute?.('data-ag-modal-top-layer', 'true');
        if (candidate.style) {
          candidate.style.cssText = 'position:fixed!important;inset:0!important;width:0!important;height:0!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;overflow:visible!important;pointer-events:none!important;z-index:2147483647!important;';
        }
        const srcStyle = shadow.querySelector?.('style')?.textContent || '';
        const stEl = document.createElement('style');
        if (stEl) {
          stEl.textContent = srcStyle;
          cShadow.appendChild?.(stEl);
        }
        cShadow.appendChild?.(globalRestartModal);
        modalTopHost = candidate;
        modalTopShadow = cShadow;
        earlyDisposeHooks.push(disposeModalTopHost);
      }
      if (modalTopHost.parentElement !== targetParent) {
        targetParent.appendChild?.(modalTopHost);
      }
      try {
        modalTopHost.inert = false;
        modalTopHost.removeAttribute?.('inert');
        modalTopHost.removeAttribute?.('aria-hidden');
        syncModalThemeAttrs(modalTopHost);
      } catch { }
    } catch { }
  }

  function openClientRestartConfirmFlow() {
    if (isRestartInProgress || globalRestartModal?.open) return;
    if (!hostSupportsRestart) {
      const upStatusEl = el('up-pop-status');
      const upPop = el('update-popover');
      if (upStatusEl && upPop && upPop.style.display === 'block') {
        upStatusEl.style.display = 'block';
        upStatusEl.textContent = t('client.restart.hostNotSupported');
      }
      renderQuotaBoard?.();
      return;
    }
    if (globalRestartModal) {
      ensureGlobalRestartModalTopLayer();
      if (modalRestartTitle) modalRestartTitle.textContent = t('models.restartConfirm.title');
      if (modalRestartText) modalRestartText.textContent = t('models.restartConfirm.text');
      if (btnModalRestartCancel) btnModalRestartCancel.textContent = t('models.restartConfirm.cancel');
      if (btnModalRestartConfirm) {
        btnModalRestartConfirm.textContent = t('models.restartConfirm.go');
        btnModalRestartConfirm.disabled = false;
      }
      if (modalRestartFeedback) {
        modalRestartFeedback.textContent = '';
        modalRestartFeedback.hidden = true;
      }
      globalRestartModal.hidden = false;
      try { if (typeof globalRestartModal.showModal === 'function' && !globalRestartModal.open) globalRestartModal.showModal(); } catch { }
      try { btnModalRestartConfirm?.focus?.(); } catch { }
    }
  }

  function closeClientRestartConfirm() {
    if (!globalRestartModal) return;
    try {
      if (globalRestartModal.open && typeof globalRestartModal.close === 'function') {
        globalRestartModal.close();
      }
    } catch { }
    globalRestartModal.hidden = true;
  }

  btnModalRestartCancel?.addEventListener('click', (e) => {
    e?.stopPropagation?.();
    closeClientRestartConfirm();
  });
  globalRestartModal?.addEventListener('click', (e) => {
    e?.stopPropagation?.();
    if (e.target === globalRestartModal) closeClientRestartConfirm();
  });
  globalRestartModal?.addEventListener('cancel', (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    closeClientRestartConfirm();
  });
  earlyDisposeHooks.push(closeClientRestartConfirm);

  btnModalRestartConfirm?.addEventListener('click', (e) => {
    e?.stopPropagation?.();
    void executeClientRestart(true);
  });

  let userActionSeq = 0;
  let restoreRequestSeq = 0;

  function createQuotaSvgEl(tag) {
    return createSvgEl(tag);
  }

  function createSvgEl(tag, attrs = {}) {
    const doc = typeof document !== 'undefined' ? document : null;
    if (!doc) return null;
    const node = typeof doc.createElementNS === 'function'
      ? doc.createElementNS('http://www.w3.org/2000/svg', tag)
      : (typeof doc.createElement === 'function' ? doc.createElement(tag) : null);
    if (!node) return null;
    for (const [k, v] of Object.entries(attrs)) {
      if (v != null && typeof node.setAttribute === 'function') node.setAttribute(k, String(v));
    }
    return node;
  }

  // -------------------------------------------------------------
  // 插件面板语言（仅控制插件自身弹窗文案，绝不干预宿主客户端语言）
  // -------------------------------------------------------------
  const panelLangBtns = {
    'zh-CN': el('btn-panel-lang-zh-CN'),
    en: el('btn-panel-lang-en')
  };
  let hasExplicitPanelLanguage = Boolean(resolveExplicitPanelLanguagePref());

  function syncPanelLanguageButtons(lang) {
    const normalized = normalizePanelLanguage(lang);
    for (const [k, btn] of Object.entries(panelLangBtns)) {
      if (!btn) continue;
      const active = k === normalized;
      if (active) addClass(btn, 'active');
      else removeClass(btn, 'active');
      btn.setAttribute?.('aria-pressed', String(active));
    }
  }

  function setPanelLanguageInternal(lang) {
    currentPanelLanguage = normalizePanelLanguage(lang);
  }

  async function applyPanelLanguage(lang, opts = {}) {
    const nextLang = normalizePanelLanguage(lang);
    const persist = opts.persist !== false;
    setPanelLanguageInternal(nextLang);
    syncPanelLanguageButtons(nextLang);
    applyStaticPanelTranslations(shadow);
    try { if (typeof applyTheme === 'function') applyTheme(); } catch { }
    try { syncCleanEmojiVisualLabels(); } catch { }
    try { render(); } catch { }
    try { renderSessionCost(); } catch { }
    try { if (typeof renderQuotaBoard === 'function') renderQuotaBoard(); } catch { }
    try { if (typeof renderSessionBentoSections === 'function') renderSessionBentoSections(); } catch { }
    try { if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard(); } catch { }
    try { if (typeof renderRehydrateSectionUI === 'function') renderRehydrateSectionUI(); } catch { }
    try {
      const basePayload = ANTIGRAVITY_TOKEN_DATA?.rawPayload || ANTIGRAVITY_TOKEN_DATA;
      if (typeof applyTokenHistoryPayload === 'function' && basePayload) applyTokenHistoryPayload(basePayload);
    } catch { }
    try {
      renderPricingSyncUiState();
      updatePricingSyncButtonTooltip();
      if (activeTokenView === 'requests') renderRequestsLiveView({ force: true });
    } catch { }
    if (persist) {
      hasExplicitPanelLanguage = true;
      userActionSeq++;
      try { localStorage?.setItem('ag_panel_language', nextLang); } catch { }
      await saveSettingsPayloadBridge({ panelLanguage: nextLang, uiPreferences: { panelLanguage: nextLang } });
    }
  }

  for (const [langCode, btn] of Object.entries(panelLangBtns)) {
    btn?.addEventListener('click', () => { void applyPanelLanguage(langCode, { persist: true }); });
  }

  // -------------------------------------------------------------
  // 项目 11（暂缓保留）：改善 AGY 有损压缩 (Post-Compact Rehydration Hook)
  // -------------------------------------------------------------
  const rehydrateBadge = el('rehydrate-badge');
  const rehydrateStatHook = el('rehydrate-stat-hook');
  const rehydrateStatScript = el('rehydrate-stat-script');
  const rehydrateStatPython = el('rehydrate-stat-python');
  const rehydrateStatSiblings = el('rehydrate-stat-siblings');
  const rehydrateStatMode = el('rehydrate-stat-mode');
  const rehydrateStatLast = el('rehydrate-stat-last');
  const btnRehydrateSwitch = el('btn-rehydrate-switch');
  const btnRehydrateInstallPython = el('btn-rehydrate-install-python');
  const btnRehydrateRefresh = el('btn-rehydrate-refresh');
  const btnRehydrateRemove = el('btn-rehydrate-remove');
  const rehydrateResultBox = el('rehydrate-result-box');
  const rehydrateResultText = el('rehydrate-result-text');
  const rehydratePathsMeta = el('rehydrate-paths-meta');
  let currentRehydrateStatus = null;
  let rehydrateStatusReqSeq = 0;
  let isRehydrateBusy = false;
  let rehydrateResultState = null;
  let rehydrateRemoveArmed = false;
  let rehydrateRemoveArmTimer = null;

  function resolveSettingsErrorText(rawOrRes, fallbackKey = 'msg.unknownErr') {
    if (rawOrRes && typeof rawOrRes === 'object') {
      if (rawOrRes.errorKey) return t(rawOrRes.errorKey, rawOrRes.errorVars || {});
      if (rawOrRes.error) return translateBackendText(rawOrRes.error) || t(fallbackKey);
      return t(fallbackKey);
    }
    return translateBackendText(rawOrRes) || t(fallbackKey);
  }

  function showRehydrateResult(ok, messageOrResolver, opts = {}) {
    if (!rehydrateResultBox || !rehydrateResultText) return;
    const resolveMessage = typeof messageOrResolver === 'function'
      ? messageOrResolver
      : () => String(messageOrResolver ?? '');
    rehydrateResultState = { ok, resolveMessage, isConfirmHint: Boolean(opts?.isConfirmHint) };
    rehydrateResultBox.style.display = 'block';
    rehydrateResultBox.className = `unlock-result-box ${ok ? 'result-success' : 'result-error'}`;
    rehydrateResultText.textContent = resolveMessage();
  }

  function disarmRehydrateRemove({ restoreText = true, clearConfirmHint = true } = {}) {
    if (rehydrateRemoveArmTimer) { clearTimeout(rehydrateRemoveArmTimer); rehydrateRemoveArmTimer = null; }
    const wasArmed = rehydrateRemoveArmed;
    rehydrateRemoveArmed = false;
    if (restoreText && btnRehydrateRemove && !isRehydrateBusy) btnRehydrateRemove.textContent = t('rehydrate.btn.remove');
    if (clearConfirmHint && rehydrateResultState?.isConfirmHint && rehydrateResultBox) {
      rehydrateResultBox.style.display = 'none';
      rehydrateResultState = null;
    }
    return wasArmed;
  }

  function syncRehydrateInteractiveState() {
    const d = currentRehydrateStatus;
    const busy = Boolean(isRehydrateBusy);
    const unavailable = Boolean(d && d.supported === false);
    const corrupt = Boolean(d && d.hooksFileValid === false);
    const modCfgCorrupt = Boolean(d && d.modulesConfigValid === false);
    const pyBlocked = Boolean(d && d.supported !== false && !d.pythonReady);
    if (btnRehydrateInstallPython) {
      btnRehydrateInstallPython.hidden = !pyBlocked;
      btnRehydrateInstallPython.disabled = busy || unavailable;
    }
    if (btnRehydrateSwitch) {
      const enabled = Boolean(d?.hookRegistered && d?.hookEnabled);
      btnRehydrateSwitch.setAttribute('aria-checked', String(enabled));
      btnRehydrateSwitch.disabled = !d || busy || unavailable || corrupt || modCfgCorrupt || (!enabled && pyBlocked);
    }
    if (btnRehydrateRemove) btnRehydrateRemove.disabled = busy || unavailable || corrupt || (!d?.hookRegistered && !d?.scriptInstalled);
    if (rehydrateRemoveArmed && btnRehydrateRemove?.disabled) disarmRehydrateRemove();
    if (btnRehydrateRefresh) btnRehydrateRefresh.disabled = busy;
  }

  function renderRehydrateSectionUI() {
    syncRehydrateInteractiveState();
    const d = currentRehydrateStatus;
    const unread = !d || d.supported === false;
    if (rehydrateBadge) {
      if (unread) { rehydrateBadge.textContent = t('rehydrate.status.unread'); rehydrateBadge.className = 'key-pill pill-muted'; }
      else if (d.status === 'enabled') { rehydrateBadge.textContent = t('rehydrate.status.enabled'); rehydrateBadge.className = 'key-pill pill-ok'; }
      else if (d.status === 'disabled') { rehydrateBadge.textContent = t('rehydrate.status.disabled'); rehydrateBadge.className = 'key-pill pill-muted'; }
      else if (d.status === 'broken') { rehydrateBadge.textContent = t('rehydrate.status.broken'); rehydrateBadge.className = 'key-pill pill-warn'; }
      else if (d.status === 'corrupt_hooks_json') { rehydrateBadge.textContent = t('rehydrate.status.corrupt'); rehydrateBadge.className = 'key-pill pill-warn'; }
      else { rehydrateBadge.textContent = t('rehydrate.status.notInstalled'); rehydrateBadge.className = 'key-pill pill-muted'; }
    }
    if (rehydrateStatHook) {
      rehydrateStatHook.textContent = unread ? t('rehydrate.status.unread') : (d.hookRegistered ? (d.hookEnabled ? t('rehydrate.state.hookEnabled') : t('rehydrate.state.hookDisabled')) : t('rehydrate.state.hookNone'));
    }
    if (rehydrateStatScript) {
      rehydrateStatScript.textContent = unread ? t('rehydrate.status.unread') : (d.scriptInstalled ? (d.scriptMatchesBundled ? t('rehydrate.state.scriptSynced') : t('rehydrate.state.scriptCustom')) : t('rehydrate.state.scriptMissing'));
    }
    if (rehydrateStatPython) {
      rehydrateStatPython.textContent = unread ? t('rehydrate.status.unread') : (d.pythonReady ? t('rehydrate.state.pythonOk', { ver: d.pythonVersion || '3.10+' }) : (d.pythonVersion ? t('rehydrate.state.pythonOld', { ver: d.pythonVersion }) : t('rehydrate.state.pythonMissing')));
    }
    if (rehydrateStatSiblings) {
      if (unread) rehydrateStatSiblings.textContent = t('rehydrate.status.unread');
      else if (d.hooksFileValid === false) rehydrateStatSiblings.textContent = t('rehydrate.state.siblingsBlocked');
      else if (Array.isArray(d.otherHookNames) && d.otherHookNames.length > 0) rehydrateStatSiblings.textContent = t('rehydrate.state.siblingsList', { names: d.otherHookNames.join(', ') });
      else rehydrateStatSiblings.textContent = t('rehydrate.state.siblingsNone');
    }
    if (rehydrateStatMode) {
      if (unread) rehydrateStatMode.textContent = t('rehydrate.status.unread');
      else rehydrateStatMode.textContent = d.mode === 'legacy' ? t('rehydrate.mode.legacy') : t('rehydrate.mode.structured');
    }
    if (rehydrateStatLast) {
      if (unread) {
        rehydrateStatLast.textContent = t('rehydrate.status.unread');
      } else {
        const cpState = d.lastCheckpointState || 'idle';
        const hasActivity = Boolean(
          d.lastCompactionAt ||
          d.lastInjectedBytes != null ||
          d.lastSkipReason ||
          d.lastFailureReason ||
          (cpState && cpState !== 'idle')
        );
        if (!hasActivity) {
          rehydrateStatLast.textContent = t('rehydrate.obs.idle');
        } else {
          const stateKeyMap = {
            pending: 'rehydrate.obs.statePending',
            sent: 'rehydrate.obs.stateSent',
            confirmed: 'rehydrate.obs.stateConfirmed',
            skipped: 'rehydrate.obs.stateSkipped',
            failed: 'rehydrate.obs.stateFailed'
          };
          const parts = [t(stateKeyMap[cpState] || 'rehydrate.obs.idle')];
          if (Number.isFinite(Number(d.lastInjectedBytes)) && Number(d.lastInjectedBytes) >= 0) {
            const b = Number(d.lastInjectedBytes);
            const sizeStr = b >= 1024 ? `${(b / 1024).toFixed(1)} KB` : `${b} B`;
            const tokStr = Number.isFinite(Number(d.lastInjectedTokensEst)) && Number(d.lastInjectedTokensEst) > 0
              ? ` (~${Number(d.lastInjectedTokensEst)} tok)`
              : '';
            parts.push(`${sizeStr}${tokStr}`);
          }
          if (typeof d.lastCompactionAt === 'string' && d.lastCompactionAt) {
            const shortTs = d.lastCompactionAt.replace('T', ' ').replace(/Z$/, '').slice(5, 16);
            parts.push(shortTs || d.lastCompactionAt);
          }
          if (Array.isArray(d.lastExternalChangedFiles) && d.lastExternalChangedFiles.length > 0) {
            parts.push(t('rehydrate.obs.extChanged', { n: d.lastExternalChangedFiles.length }));
          }
          const reason = d.lastFailureReason || d.lastSkipReason;
          if (reason) parts.push(String(reason));
          rehydrateStatLast.textContent = parts.join(' · ');
        }
      }
    }
    if (rehydratePathsMeta && d && (d.hooksJsonPath || d.deployedScriptPath)) {
      rehydratePathsMeta.textContent = t('rehydrate.paths.summary', { hooksJson: d.hooksJsonPath || '~/.gemini/config/hooks.json', script: d.deployedScriptPath || '~/.gemini/config/hooks/rehydrate_after_compact.py' });
    }
  }

  function applyRehydrateStatusPayload(statusData) {
    currentRehydrateStatus = statusData;
    renderRehydrateSectionUI();
    if (statusData && (statusData.status === 'corrupt_hooks_json' || statusData.status === 'broken' || statusData.modulesConfigValid === false) && statusData.errorKey) {
      showRehydrateResult(false, () => t(statusData.errorKey));
    }
  }

  async function refreshRehydrateStatus() {
    const seq = ++rehydrateStatusReqSeq;
    try {
      const res = await invokeRehydrateApi('status', {});
      if (seq !== rehydrateStatusReqSeq) return;
      if (res && res.ok && res.data) applyRehydrateStatusPayload(res.data);
      else if (res && res.unavailable) { currentRehydrateStatus = { supported: false }; renderRehydrateSectionUI(); }
      else renderRehydrateSectionUI();
    } catch {
      if (seq !== rehydrateStatusReqSeq) return;
      currentRehydrateStatus = null;
      renderRehydrateSectionUI();
    }
  }

  async function runRehydrateAction(endpoint, btnEl, busyKey, idleKey, onSuccess, payload = {}) {
    if (isRehydrateBusy) return;
    isRehydrateBusy = true;
    syncRehydrateInteractiveState();
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = t(busyKey); }
    showRehydrateResult(true, () => t(busyKey));
    try {
      await yieldForSettingsPaint();
      const res = await invokeRehydrateApi(endpoint, payload);
      if (!res || !res.ok) {
        if (res?.status) applyRehydrateStatusPayload(res.status);
        showRehydrateResult(false, () => t('rehydrate.result.fail', { err: resolveSettingsErrorText(res, 'msg.unknownErr') }));
      } else {
        if (res.status) applyRehydrateStatusPayload(res.status);
        else await refreshRehydrateStatus();
        showRehydrateResult(true, onSuccess(res));
      }
    } catch (e) {
      const rawErr = e?.message;
      showRehydrateResult(false, () => t('rehydrate.result.fail', { err: translateBackendText(rawErr) || t('msg.unknownErr') }));
    } finally {
      isRehydrateBusy = false;
      if (btnEl && idleKey) btnEl.textContent = t(idleKey);
      syncRehydrateInteractiveState();
    }
  }

  btnRehydrateInstallPython?.addEventListener('click', () => {
    disarmRehydrateRemove();
    void runRehydrateAction('installPython', btnRehydrateInstallPython, 'rehydrate.btn.installPythonBusy', 'rehydrate.btn.installPython', (res) => {
      const ver = res?.python?.version || res?.status?.pythonVersion || '3.12';
      return res?.alreadyInstalled ? () => t('rehydrate.result.pythonAlreadyReady', { ver }) : () => t('rehydrate.result.pythonInstalled', { ver });
    });
  });
  btnRehydrateSwitch?.addEventListener('click', () => {
    disarmRehydrateRemove();
    if (currentRehydrateStatus?.hookRegistered && currentRehydrateStatus?.hookEnabled) {
      void runRehydrateAction('disable', null, 'rehydrate.btn.disableBusy', null, () => () => t('rehydrate.result.disabled'));
      return;
    }
    void runRehydrateAction('apply', null, 'rehydrate.btn.enableBusy', null, (res) => {
      if (res.changed === false) return () => t('rehydrate.result.alreadyEnabled');
      const p = res.status?.hooksJsonPath || '~/.gemini/config/hooks.json';
      return () => t('rehydrate.result.enabled', { path: p });
    });
  });
  btnRehydrateRemove?.addEventListener('click', () => {
    if (isRehydrateBusy) return;
    if (!rehydrateRemoveArmed) {
      rehydrateRemoveArmed = true;
      if (rehydrateRemoveArmTimer) clearTimeout(rehydrateRemoveArmTimer);
      if (btnRehydrateRemove) btnRehydrateRemove.textContent = t('rehydrate.btn.removeConfirm');
      showRehydrateResult(true, () => t('rehydrate.result.confirmRemoveHint'), { isConfirmHint: true });
      rehydrateRemoveArmTimer = setTimeout(() => { rehydrateRemoveArmTimer = null; disarmRehydrateRemove({ restoreText: true, clearConfirmHint: true }); }, 4500);
      return;
    }
    disarmRehydrateRemove({ restoreText: false, clearConfirmHint: false });
    void runRehydrateAction('restore', btnRehydrateRemove, 'rehydrate.btn.removeBusy', 'rehydrate.btn.remove', () => () => t('rehydrate.result.removed'), { force: true });
  });
  btnRehydrateRefresh?.addEventListener('click', () => {
    if (isRehydrateBusy) return;
    disarmRehydrateRemove();
    void refreshRehydrateStatus();
  });

  let activeCostScope = defaultViewPrefs.costScope;
  let costModelMode = 'hybrid';

  const heatPop = el('heat-pop');
  const heatPopDate = el('heat-pop-date');
  const heatPopVal = el('heat-pop-val');
  const heatPopDet = el('heat-pop-det');

  function hidePopover() {
    if (heatPop) heatPop.style.opacity = '0';
  }

  function updateHeatTabThumb() {
    const thumb = el('heat-tab-thumb');
    const tabsBar = el('heat-tabs-bar');
    const activeBtn = el(`h-tab-${activeHeatView}`);
    if (!thumb || !tabsBar || !activeBtn) return;

    const offsetLeft = activeBtn.offsetLeft || 0;
    const offsetWidth = activeBtn.offsetWidth || 0;
    thumb.style.transform = `translateX(${offsetLeft}px)`;
    thumb.style.width = `${offsetWidth}px`;

    const thumbColor = customColors.tokenAccent || (typeof getEffectiveHeatmapScale === 'function' ? getEffectiveHeatmapScale()[4] : '#a78bfa');
    thumb.style.setProperty('--ag-tab-thumb-bg', thumbColor);
  }

  function renderActiveHeatView(forceRebuild = false) {
    if (activeHeatView === 'weekly') {
      renderHeatmapWeekly();
    } else if (activeHeatView === 'monthly') {
      renderHeatmapMonthly();
    } else if (activeHeatView === 'yearly') {
      renderHeatmapYearly();
    } else if (activeHeatView === 'cum') {
      renderHeatmapCum();
    } else {
      renderHeatmapGrid(forceRebuild);
    }
    computeTimelineWindow();
    updateHeatTabThumb();
  }

  function switchHeatView(view, save = true) {
    if (!['daily', 'weekly', 'monthly', 'yearly', 'cum'].includes(view)) view = 'daily';
    activeHeatView = view;

    const views = ['daily', 'weekly', 'monthly', 'yearly', 'cum'];
    views.forEach(v => {
      const tabBtn = el(`h-tab-${v}`);
      const box = el(`h-${v}-box`);
      const isActive = (v === view);
      if (tabBtn) {
        if (tabBtn.classList) {
          if (isActive) tabBtn.classList.add('active');
          else tabBtn.classList.remove('active');
        } else {
          const cls = (tabBtn.className || '').split(/\s+/).filter(c => c && c !== 'active');
          if (isActive) cls.push('active');
          tabBtn.className = cls.join(' ');
        }
        tabBtn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        tabBtn.setAttribute('tabindex', isActive ? '0' : '-1');
      }
      if (box) {
        if (isActive) {
          box.style.display = (v === 'weekly' || v === 'monthly' || v === 'yearly') ? 'flex' : 'block';
        } else {
          box.style.display = 'none';
        }
      }
    });

    setClassFlag(el('h-scroll-box'), 'is-cum-active', view === 'cum');

    hidePopover();
    renderActiveHeatView(true);
    updateHeatTabThumb();

    if (save && (typeof window?.contextMeterAPI?.saveSettings === 'function' || hasLiveHttpBridge())) {
      void saveSettingsPayloadBridge({ savedHeatView: view });
    }
  }

  ['daily', 'weekly', 'monthly', 'yearly', 'cum'].forEach(v => {
    el(`h-tab-${v}`)?.addEventListener('click', () => switchHeatView(v));
  });

  const tabsBarEl = el('heat-tabs-bar');
  tabsBarEl?.addEventListener('keydown', e => {
    const views = ['daily', 'weekly', 'monthly', 'yearly', 'cum'];
    const curIdx = views.indexOf(activeHeatView);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = (curIdx + 1) % views.length;
      switchHeatView(views[nextIdx]);
      el(`h-tab-${views[nextIdx]}`)?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = (curIdx - 1 + views.length) % views.length;
      switchHeatView(views[prevIdx]);
      el(`h-tab-${views[prevIdx]}`)?.focus();
    }
  });

  // 初始化默认热力图视图状态与药丸滑块
  switchHeatView('daily', false);

  /**
   * 仅在累计页可见宽度跨过 460px 窄窗阈值时重绘，自动切换 .is-narrow
   */
  function syncCumResponsiveNarrowState() {
    if (state.disposed || activeHeatView !== 'cum') return false;
    const cumBox = el('h-cum-box');
    const scrollBox = el('h-scroll-box') || cumBox?.parentElement;
    const panelTokens = el('panel-tokens');
    const rect = scrollBox && typeof scrollBox.getBoundingClientRect === 'function' ? scrollBox.getBoundingClientRect() : null;
    const panelRect = panelTokens && typeof panelTokens.getBoundingClientRect === 'function' ? panelTokens.getBoundingClientRect() : null;
    let width = (rect && rect.width > 120) ? rect.width : 0;
    if (!width && panelRect && panelRect.width > 120) {
      width = Math.max(121, panelRect.width - 56);
    }
    if (!width) return false;
    const nextNarrow = width < 460;
    const cumRoot = cumBox?.querySelector?.('.cum-root') || (cumBox?.children?.[0] || null);
    if (!cumRoot) return false;
    const curNarrow = hasClass(cumRoot, 'is-narrow');
    if (curNarrow === nextNarrow) return false;
    renderActiveHeatView(true);
    return true;
  }

  let panelTokensResizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    const pTokensObsTarget = el('panel-tokens');
    const hScrollObsTarget = el('h-scroll-box');
    if (pTokensObsTarget) {
      panelTokensResizeObserver = new ResizeObserver(() => {
        syncCumResponsiveNarrowState();
      });
      panelTokensResizeObserver.observe(pTokensObsTarget);
      if (hScrollObsTarget) panelTokensResizeObserver.observe(hScrollObsTarget);
      earlyDisposeHooks.push(() => {
        try { panelTokensResizeObserver?.disconnect?.(); } catch { }
        panelTokensResizeObserver = null;
      });
    }
  }

  el('h-page-prev')?.addEventListener('click', () => {
    if (activeHeatView === 'monthly') {
      heatMonthOffset -= 1;
    } else if (activeHeatView === 'yearly') {
      heatYearOffset -= 1;
    } else {
      heatPageOffset -= 1;
    }
    renderActiveHeatView(true);
  });
  el('h-page-next')?.addEventListener('click', () => {
    if (activeHeatView === 'monthly') {
      if (heatMonthOffset < 0) heatMonthOffset += 1;
    } else if (activeHeatView === 'yearly') {
      if (heatYearOffset < 0) heatYearOffset += 1;
    } else {
      if (heatPageOffset < 0) heatPageOffset += 1;
    }
    renderActiveHeatView(true);
  });

  el('refresh')?.addEventListener('click', () => { if (state.route && !state.scanBusy) void scan(state.generation, state.route, true); });
  const closePanelPickerIfOutside = (e) => {
    const om = el('overflow-menu');
    if (!om || om.hidden) return;
    const path = typeof e?.composedPath === 'function' ? e.composedPath() : [];
    const hitTriggerOrMenu = ['overflow-menu', 'badge-overflow', 'badge-dock-wake'].some((id) => {
      const node = el(id);
      return Boolean(node && (path.includes(node) || (e?.target && node.contains?.(e.target))));
    });
    if (!hitTriggerOrMenu) closePanelPicker();
  };
  if (typeof shadow?.addEventListener === 'function') {
    const onShadowOutsideUiClick = (e) => { closePanelPickerIfOutside(e); };
    shadow.addEventListener('click', onShadowOutsideUiClick);
    activeDisposers.add(() => { shadow?.removeEventListener?.('click', onShadowOutsideUiClick); });
  }
  const outside = e => {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    const insideHost = path.includes(host)
      || Boolean(modalTopHost && (path.includes(modalTopHost) || path.includes(modalTopShadow)));
    if (!insideHost) {
      toggle(false);
      syncHostStackingElevation(false);
      hideContextTooltip();
      closePanelPicker();
      return;
    }
    closePanelPickerIfOutside(e);
  };
  const isFocusInsidePlugin = () => typeof document !== 'undefined' && (document.activeElement === host || Boolean(shadow?.activeElement) || Boolean(modalTopHost && document.activeElement === modalTopHost) || Boolean(modalTopShadow?.activeElement));
  const escape = e => {
    if (e.key === 'Escape') {
      if (globalRestartModal?.open) return;
      if (activeHeatView === 'cum' && typeof hasActiveCumLock === 'function' && hasActiveCumLock()) {
        if (typeof clearCumLockAndRefresh === 'function') clearCumLockAndRefresh();
        return;
      }
      const om = el('overflow-menu');
      if (om && !om.hidden) {
        const returnTrigger = el(activePickerAnchorId || 'badge-overflow') || el('badge-overflow');
        suppressFocusPickerUntil = Date.now() + 300;
        closePanelPicker();
        if (isFocusInsidePlugin()) returnTrigger?.focus?.();
        return;
      }
      toggle(false);
      hideContextTooltip();
      closePanelPicker();
      syncHostStackingElevation(false);
      if (isFocusInsidePlugin()) el('badge')?.focus?.();
    }
  };
  document.addEventListener('click', outside);
  document.addEventListener('keydown', escape, true);

  function setHoverExtra(text) {
    const extra = el('hover-extra');
    if (extra && extra.textContent !== text) {
      extra.textContent = text;
    }
  }

  function fmtYi(n) {
    if (!n || n <= 0) return '0';
    if (n >= 1e9) return `${parseFloat((n / 1e9).toFixed(2))}B`;
    if (n >= 1e6) return `${parseFloat((n / 1e6).toFixed(2))}M`;
    if (n >= 1e3) return `${parseFloat((n / 1e3).toFixed(1))}K`;
    return n.toLocaleString('en-US');
  }

  function getLvl(t) {
    if (!t || t <= 0) return 0;
    if (t < 3e6) return 1;
    if (t < 15e6) return 2;
    if (t < 60e6) return 3;
    return 4;
  }

  function parseLocalYmd(ymd) {
    if (!ymd || typeof ymd !== 'string') return null;
    const m = ymd.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function formatLocalYmd(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDotYmd(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}.${m}.${day}`;
  }

  function formatZhYmd(ymd) {
    const d = parseLocalYmd(ymd);
    if (!d) return ymd || '—';
    if (currentPanelLanguage === 'en') {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function addDays(baseDate, deltaDays) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setDate(d.getDate() + deltaDays);
    return d;
  }

  function getFirstUseDateStr() {
    const map = ANTIGRAVITY_TOKEN_DATA.dailyMap || {};
    const todayStr = formatLocalYmd(new Date());
    const keys = Object.keys(map).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayStr && (map[k]?.total > 0)).sort();
    const isScopedView = activeTokenAccountFilter !== 'all' || activeTokenSource !== 'all';
    if (isScopedView) {
      return keys.length ? keys[0] : null;
    }
    const declared = ANTIGRAVITY_TOKEN_DATA.firstUseDate;
    if (declared && /^\d{4}-\d{2}-\d{2}$/.test(declared) && declared <= todayStr) {
      if (keys.length && keys[0] < declared) return keys[0];
      return declared;
    }
    if (keys.length) return keys[0];
    return null;
  }

  // 计算从「实际首次使用日」起算的 12 个月（52 周 = 364 天）展示窗口，绝不展示首次使用日之前的日期
  function computeTimelineWindow() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const firstStr = getFirstUseDateStr();
    const firstDate = firstStr ? (parseLocalYmd(firstStr) || today) : today;
    const totalDays = 52 * 7; // 364 天（12 个月 / 52 周）
    const elapsedDays = Math.max(0, Math.floor((today.getTime() - firstDate.getTime()) / 86400000)) + 1;

    let winStart;
    let winEnd;
    let canPrev = false;
    let canNext = false;

    if (elapsedDays <= totalDays) {
      // 使用未满一年：起点固定为实际首次使用日，向后铺满 12 个月（前置空白为 0）
      heatPageOffset = 0;
      winStart = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate());
      winEnd = addDays(winStart, totalDays - 1);
    } else {
      // 使用满一年后：默认窗口滚动为「以今天结尾的最近 12 个月」，且起点永不早于首次使用日；支持 ‹ / › 翻页回看更早归档
      const latestStart = addDays(today, -(totalDays - 1));
      const stepDays = 26 * 7; // 每次翻页半年度（26 周）
      let candidateStart = addDays(latestStart, heatPageOffset * stepDays);
      if (candidateStart.getTime() <= firstDate.getTime()) {
        candidateStart = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate());
        const maxBackSteps = -Math.ceil((latestStart.getTime() - firstDate.getTime()) / (stepDays * 86400000));
        if (heatPageOffset < maxBackSteps) heatPageOffset = maxBackSteps;
      }
      winStart = candidateStart;
      winEnd = addDays(winStart, totalDays - 1);
      canPrev = winStart.getTime() > firstDate.getTime();
      canNext = heatPageOffset < 0;
    }

    const firstBadge = el('first-use-badge');
    if (firstBadge) firstBadge.textContent = firstStr ? t('tokens.firstUse', { date: formatZhYmd(firstStr) }) : t('tokens.firstUseNone');
    const rangeEl = el('h-win-range');
    const prevBtn = el('h-page-prev');
    const nextBtn = el('h-page-next');

    if (activeHeatView === 'monthly') {
      const targetMonthDate = new Date(today.getFullYear(), today.getMonth() + heatMonthOffset, 1);
      const targetY = targetMonthDate.getFullYear();
      const targetM = targetMonthDate.getMonth();
      const firstY = firstDate.getFullYear();
      const firstM = firstDate.getMonth();
      const targetMonthKey = targetY * 12 + targetM;
      const firstMonthKey = firstY * 12 + firstM;
      canPrev = targetMonthKey > firstMonthKey;
      canNext = heatMonthOffset < 0;
      if (rangeEl) rangeEl.textContent = t('tokens.range.month', { y: targetY, m: currentPanelLanguage === 'en' ? String(targetM + 1).padStart(2, '0') : (targetM + 1) });
    } else if (activeHeatView === 'yearly') {
      const thisY = today.getFullYear();
      const targetY = thisY + heatYearOffset;
      const firstY = firstDate.getFullYear();
      canPrev = targetY > firstY;
      canNext = heatYearOffset < 0;
      if (rangeEl) {
        rangeEl.textContent = (targetY === thisY) ? t('tokens.range.yearToToday', { y: targetY }) : t('tokens.range.year', { y: targetY });
      }
    } else {
      if (rangeEl) rangeEl.textContent = `${formatDotYmd(winStart)} – ${formatDotYmd(winEnd)}`;
    }

    if (prevBtn) prevBtn.disabled = !canPrev;
    if (nextBtn) nextBtn.disabled = !canNext;

    return { firstStr, firstDate, today, winStart, winEnd, totalDays, canPrev, canNext };
  }

  function applyTokenHistoryPayload(payload, { renderTokenSubview = false } = {}) {
    if (!payload || typeof payload !== 'object') return false;
    const incomingScope = payload.accountScopeKey || (payload.planStatus?.email ? String(payload.planStatus.email).trim().toLowerCase() : null);
    if (payload.isAccountSwitched || (incomingScope && typeof handleQuotaAccountSwitch === 'function' && handleQuotaAccountSwitch(incomingScope))) {
      if (typeof handleQuotaAccountSwitch === 'function') handleQuotaAccountSwitch(incomingScope || null, { forceRefresh: true });
    }
    if (payload.loading) {
      if (Number(ANTIGRAVITY_TOKEN_DATA.summary?.grandTotalTokens) > 0) return false;
    }

    if (payload.isAccountSwitched) {
      ANTIGRAVITY_TOKEN_DATA.recentModelUsage = [];
      ANTIGRAVITY_TOKEN_DATA.quotaUsageCoverageStartMs = null;
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'quotaUsageCoverageStartMs')) {
      ANTIGRAVITY_TOKEN_DATA.quotaUsageCoverageStartMs = payload.quotaUsageCoverageStartMs ?? null;
    }
    if (Array.isArray(payload.recentModelUsage)) {
      ANTIGRAVITY_TOKEN_DATA.recentModelUsage = payload.recentModelUsage;
      if (typeof refreshQuotaTokenEstimates === 'function') {
        refreshQuotaTokenEstimates();
      }
    }
    if (payload.dynamicPricingCatalog && typeof setDynamicPricingCatalog === 'function') {
      setDynamicPricingCatalog(payload.dynamicPricingCatalog);
      if (typeof setCustomPricingCatalog === 'function') {
        setCustomPricingCatalog(payload.dynamicPricingCatalog.customModels || {});
      }
    }
    if (Array.isArray(payload.recentRequestLogs)) {
      ANTIGRAVITY_TOKEN_DATA.recentRequestLogs = payload.recentRequestLogs;
    }
    if (Array.isArray(payload.speedRecords)) {
      ANTIGRAVITY_TOKEN_DATA.speedRecords = payload.speedRecords;
      if (!el('panel')?.hidden && !isContextSettingsView && activeContextTab === 'speed') {

      } else if (!el('panel')?.hidden && !isContextSettingsView && activeContextTab === 'models') {

      }
    }
    if (payload.modelCapabilitiesById && typeof payload.modelCapabilitiesById === 'object') {
      mergeCapabilitiesMapClient(payload.modelCapabilitiesById);
    }
    if (Array.isArray(payload.cascadeModelConfigs) && payload.cascadeModelConfigs.length > 0) {
      const hasExisting = Array.isArray(state.cascadeModelConfigs) && state.cascadeModelConfigs.length > 0;
      const incomingHasCaps = payload.cascadeModelConfigs.some(c => Number.isFinite(c?.maxTokens) && c.maxTokens > 0);
      const existingHasCaps = hasExisting && state.cascadeModelConfigs.some(c => Number.isFinite(c?.maxTokens) && c.maxTokens > 0);
      if (!hasExisting || (incomingHasCaps && !existingHasCaps)) {
        state.cascadeModelConfigs = payload.cascadeModelConfigs;
        if (typeof __AGContextMeterCore !== 'undefined' && typeof __AGContextMeterCore.registerDynamicModelAliases === 'function') {
          __AGContextMeterCore.registerDynamicModelAliases(state.cascadeModelConfigs, null);
        }

        renderRouteAdvisorCard();

      }
    }

    if (payload.dynamicModelAliases && typeof __AGContextMeterCore !== 'undefined' && typeof __AGContextMeterCore.loadDynamicModelAliases === 'function') {
      try { __AGContextMeterCore.loadDynamicModelAliases(payload.dynamicModelAliases); } catch { }
    }

    const hasExistingData = Number(ANTIGRAVITY_TOKEN_DATA.summary?.grandTotalTokens) > 0;
    const incomingAllMap = payload.dailyMapBySource?.[activeTokenSource] || payload.dailyMapBySource?.all || payload.dailyMap || {};
    const incomingKeys = Object.keys(incomingAllMap);
    const incomingTotal = Number(payload.summary?.grandTotalTokens) || incomingKeys.reduce((acc, k) => acc + (Number(incomingAllMap[k]?.total) || 0), 0);
    const hasIncomingBySourceData = Boolean(
      payload.dailyMapBySource &&
      typeof payload.dailyMapBySource === 'object' &&
      Object.values(payload.dailyMapBySource).some(m => m && typeof m === 'object' && Object.keys(m).length > 0)
    );
    const hasIncomingCostData = Boolean(
      (payload.dailyCostMap && typeof payload.dailyCostMap === 'object' && Object.keys(payload.dailyCostMap).length > 0)
      || (payload.dailyCostBySource && typeof payload.dailyCostBySource === 'object'
        && Object.values(payload.dailyCostBySource).some(m => m && typeof m === 'object' && Object.keys(m).length > 0))
    );
    const hasIncomingModelData = Boolean(
      (payload.dailyModelMap && typeof payload.dailyModelMap === 'object' && Object.keys(payload.dailyModelMap).length > 0)
      || (payload.dailyModelMapBySource && typeof payload.dailyModelMapBySource === 'object'
        && Object.values(payload.dailyModelMapBySource).some(m => m && typeof m === 'object' && Object.keys(m).length > 0))
    );
    const hasIncomingRefCost = Boolean(payload.referenceCost?.currentMonth?.totalCostUSD || payload.referenceCost?.all?.totalCostUSD);
    const hasIncomingPayloadContent = incomingKeys.length > 0 || hasIncomingBySourceData || incomingTotal > 0 || hasIncomingRefCost || hasIncomingCostData || hasIncomingModelData;
    if (hasExistingData && !hasIncomingPayloadContent && !payload.isAccountSwitched && !payload.forceReset) {
      return false;
    }

    ANTIGRAVITY_TOKEN_DATA.rawPayload = payload;
    // A new payload can correct the cost of an existing day without adding a day.
    el('h-grid-cols')?.removeAttribute?.('data-sig');
    // 本机全量账本始终自动合并所有账号的历史与实时用量
    activeTokenAccountFilter = 'all';
    const isScopedAccountFilter = false;
    const viewPayload = payload;
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    const todayStr = formatLocalYmd(new Date());
    const normalized = core && typeof core.normalizeTokenHistoryPayload === 'function'
      ? core.normalizeTokenHistoryPayload(viewPayload, { source: activeTokenSource, todayStr, scopedAccountView: isScopedAccountFilter })
      : null;

    if (normalized) {
      ANTIGRAVITY_TOKEN_DATA.dailyMap = normalized.dailyMap;
      ANTIGRAVITY_TOKEN_DATA.dailyMapBySource = normalized.dailyMapBySource;
      ANTIGRAVITY_TOKEN_DATA.dailyModelMap = normalized.dailyModelMap || {};
      ANTIGRAVITY_TOKEN_DATA.dailyModelMapBySource = normalized.dailyModelMapBySource || (isScopedAccountFilter ? viewPayload.dailyModelMapBySource : payload.dailyModelMapBySource) || null;
      ANTIGRAVITY_TOKEN_DATA.dailyCostBySource = normalized.dailyCostBySource || payload.dailyCostBySource || null;
      ANTIGRAVITY_TOKEN_DATA.dailyCostMap = normalized.dailyCostMap || (ANTIGRAVITY_TOKEN_DATA.dailyCostBySource ? (ANTIGRAVITY_TOKEN_DATA.dailyCostBySource[activeTokenSource] || ANTIGRAVITY_TOKEN_DATA.dailyCostBySource.all || null) : (payload.dailyCostMap || null));
      ANTIGRAVITY_TOKEN_DATA.modelMetaByKey = normalized.modelMetaByKey || (isScopedAccountFilter ? viewPayload.modelMetaByKey : payload.modelMetaByKey) || null;
      ANTIGRAVITY_TOKEN_DATA.summary = normalized.summary;
      ANTIGRAVITY_TOKEN_DATA.referenceCost = normalized.referenceCost;
      ANTIGRAVITY_TOKEN_DATA.currentPeriod = normalized.currentPeriod;
      if (isScopedAccountFilter) {
        ANTIGRAVITY_TOKEN_DATA.firstUseDate = normalized.firstUseDate || viewPayload.firstUseDate || null;
        ANTIGRAVITY_TOKEN_DATA.costEstimate = viewPayload.costEstimate;
        ANTIGRAVITY_TOKEN_DATA.costEstimateCurrentMonth = viewPayload.costEstimateCurrentMonth;
        ANTIGRAVITY_TOKEN_DATA.costEstimateBySource = viewPayload.costEstimateBySource;
      } else {
        ANTIGRAVITY_TOKEN_DATA.firstUseDate = normalized.firstUseDate || null;
      }
      if (normalized.updatedAt) ANTIGRAVITY_TOKEN_DATA.updatedAt = normalized.updatedAt;
    } else {
      const newMap = {};
      if (payload.dailyMap && typeof payload.dailyMap === 'object') {
        for (const [dKey, rec] of Object.entries(payload.dailyMap)) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dKey) || !rec) continue;
          newMap[dKey] = {
            total: Number(rec.total) || 0,
            input: Number(rec.input) || 0,
            output: Number(rec.output) || 0,
            cache: Number(rec.cache) || 0,
            steps: Number(rec.steps) || 0
          };
        }
      }
      ANTIGRAVITY_TOKEN_DATA.dailyMap = newMap;
      if (payload.dailyMapBySource) ANTIGRAVITY_TOKEN_DATA.dailyMapBySource = payload.dailyMapBySource;
      if (payload.dailyModelMapBySource) {
        ANTIGRAVITY_TOKEN_DATA.dailyModelMapBySource = payload.dailyModelMapBySource;
        ANTIGRAVITY_TOKEN_DATA.dailyModelMap = payload.dailyModelMapBySource[activeTokenSource] || payload.dailyModelMapBySource.all || {};
      } else if (payload.dailyModelMap) {
        ANTIGRAVITY_TOKEN_DATA.dailyModelMap = payload.dailyModelMap;
      }
      if (payload.dailyCostBySource) {
        ANTIGRAVITY_TOKEN_DATA.dailyCostBySource = payload.dailyCostBySource;
        ANTIGRAVITY_TOKEN_DATA.dailyCostMap = payload.dailyCostBySource[activeTokenSource] || payload.dailyCostBySource.all || null;
      } else if (payload.dailyCostMap) {
        ANTIGRAVITY_TOKEN_DATA.dailyCostMap = payload.dailyCostMap;
      } else {
        ANTIGRAVITY_TOKEN_DATA.dailyCostMap = null;
      }
      if (payload.modelMetaByKey) ANTIGRAVITY_TOKEN_DATA.modelMetaByKey = payload.modelMetaByKey;
      if (payload.updatedAt) ANTIGRAVITY_TOKEN_DATA.updatedAt = payload.updatedAt;
      if (payload.currentPeriod) ANTIGRAVITY_TOKEN_DATA.currentPeriod = payload.currentPeriod;
      if (payload.referenceCost) ANTIGRAVITY_TOKEN_DATA.referenceCost = payload.referenceCost;

      const hasFutureDailyEntries = Object.keys(newMap).some(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k > todayStr);
      const keys = Object.keys(newMap).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayStr && newMap[k]?.total > 0).sort();
      const rawFirstUse = payload.firstUseDate || payload.summary?.firstUseDate || null;
      const safeFirstUse = (rawFirstUse && /^\d{4}-\d{2}-\d{2}$/.test(rawFirstUse) && rawFirstUse <= todayStr) ? rawFirstUse : null;
      const effectiveFirstUse = (safeFirstUse && keys.length)
        ? (keys[0] < safeFirstUse ? keys[0] : safeFirstUse)
        : (safeFirstUse || keys[0] || null);
      ANTIGRAVITY_TOKEN_DATA.firstUseDate = effectiveFirstUse;
      const monthPrefix = todayStr.slice(0, 7);
      const yearPrefix = todayStr.slice(0, 4);
      let totalTokens = 0, todayTokens = 0, monthTokens = 0, yearTokens = 0, monthDays = 0;
      let totalInput = 0, totalOutput = 0, totalCache = 0;
      let curMonthInput = 0, curMonthOutput = 0, curMonthCache = 0;
      for (const k of keys) {
        const r = newMap[k];
        const t = Number(r.total) || 0;
        totalTokens += t;
        totalInput += Number(r.input) || 0;
        totalOutput += Number(r.output) || 0;
        totalCache += Number(r.cache) || 0;
        if (k === todayStr) todayTokens += t;
        if (k.startsWith(monthPrefix)) {
          monthTokens += t;
          curMonthInput += Number(r.input) || 0;
          curMonthOutput += Number(r.output) || 0;
          curMonthCache += Number(r.cache) || 0;
          monthDays += 1;
        }
        if (k.startsWith(yearPrefix)) yearTokens += t;
      }
      const rawSum = payload.summary || {};
      ANTIGRAVITY_TOKEN_DATA.summary = {
        grandTotalTokens: hasFutureDailyEntries ? totalTokens : Math.max(totalTokens, Number(rawSum.grandTotalTokens) || 0),
        totalTokens: hasFutureDailyEntries ? totalTokens : Math.max(totalTokens, Number(rawSum.grandTotalTokens) || 0),
        todayTokens: hasFutureDailyEntries ? todayTokens : (todayTokens > 0 ? todayTokens : (Number(rawSum.todayTokens) || 0)),
        monthTokens: hasFutureDailyEntries ? monthTokens : Math.max(monthTokens, Number(rawSum.monthTokens) || 0),
        yearTokens: hasFutureDailyEntries ? yearTokens : Math.max(yearTokens, Number(rawSum.yearTokens) || 0),
        totalInputTokens: hasFutureDailyEntries ? totalInput : Math.max(totalInput, Number(rawSum.totalInputTokens) || 0),
        totalOutputTokens: hasFutureDailyEntries ? totalOutput : Math.max(totalOutput, Number(rawSum.totalOutputTokens) || 0),
        totalCacheTokens: hasFutureDailyEntries ? totalCache : Math.max(totalCache, Number(rawSum.totalCacheTokens) || 0),
        currentMonthInput: hasFutureDailyEntries ? curMonthInput : Math.max(curMonthInput, Number(rawSum.currentMonthInput) || 0),
        currentMonthOutput: hasFutureDailyEntries ? curMonthOutput : Math.max(curMonthOutput, Number(rawSum.currentMonthOutput) || 0),
        currentMonthCache: hasFutureDailyEntries ? curMonthCache : Math.max(curMonthCache, Number(rawSum.currentMonthCache) || 0),
        totalDays: keys.length,
        totalConversations: hasFutureDailyEntries ? keys.length : (Number(rawSum.totalConversations) || keys.length),
        firstUseDate: effectiveFirstUse
      };
    }

    if (payload.planStatus || payload.customPlanSettings) {
      let mergedPlan = payload.planStatus || ANTIGRAVITY_TOKEN_DATA.planStatus || {};
      try {
        const email = mergedPlan.email || 'default';
        let customObj = lastSavedCustomPlan || payload.customPlanSettings || null;
        if (!customObj && typeof window !== 'undefined' && window.__AGContextMeterSettings?.customPlan) {
          customObj = window.__AGContextMeterSettings.customPlan;
        }
        if (!customObj) {
          const savedCustomRaw = localStorage?.getItem('ag_custom_plan_' + email.toLowerCase()) || localStorage?.getItem('ag_custom_plan_default');
          if (savedCustomRaw) customObj = JSON.parse(savedCustomRaw);
        }
        if (customObj && typeof customObj === 'object') {
          lastSavedCustomPlan = { ...customObj };
          try {
            const jsonStr = JSON.stringify(customObj);
            if (email && email !== 'default') localStorage?.setItem('ag_custom_plan_' + email.toLowerCase(), jsonStr);
            localStorage?.setItem('ag_custom_plan_default', jsonStr);
          } catch { }
          if (core && core.resolveEffectivePlanStatus) {
            mergedPlan = core.resolveEffectivePlanStatus(payload.rawPlanStatus || payload.planStatus, customObj, { currentEmail: email });
          }
        }
      } catch { }
      ANTIGRAVITY_TOKEN_DATA.planStatus = mergedPlan;
      ANTIGRAVITY_TOKEN_DATA.rawPlanStatus = payload.rawPlanStatus || payload.planStatus || mergedPlan;

    }

    if (payload.costEstimate && !isScopedAccountFilter) {
      ANTIGRAVITY_TOKEN_DATA.costEstimate = payload.costEstimate;
    }
    if (payload.costEstimateCurrentMonth && !isScopedAccountFilter) {
      ANTIGRAVITY_TOKEN_DATA.costEstimateCurrentMonth = payload.costEstimateCurrentMonth;
    }
    if (payload.costEstimateBySource && !isScopedAccountFilter) {
      ANTIGRAVITY_TOKEN_DATA.costEstimateBySource = payload.costEstimateBySource;
    } else if (payload.costEstimate && !isScopedAccountFilter) {
      ANTIGRAVITY_TOKEN_DATA.costEstimateBySource = {
        all: payload.costEstimate,
        desktop: payload.costEstimate,
        cli: { pricedCostUSD: 0, pricedRequestsCount: 0, unpricedRequestsCount: 0, coveragePercent: null, byModel: {} }
      };
    }

    // 重新汇总卡片统计与顶栏
    const sum = ANTIGRAVITY_TOKEN_DATA.summary;
    const totalTokens = sum.grandTotalTokens;
    const shownToday = sum.todayTokens;
    const monthTokens = sum.monthTokens;
    const yearTokens = sum.yearTokens;
    const convCount = sum.totalConversations;
    const dailyEntries = Object.entries(ANTIGRAVITY_TOKEN_DATA.dailyMap || {}).filter(([k, r]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayStr && Number(r?.total) > 0);
    const totalDays = sum.totalDays || dailyEntries.length;
    const curMonthPrefix = todayStr.slice(0, 7);
    const curYearPrefix = todayStr.slice(0, 4);
    const monthActiveDays = dailyEntries.filter(([k]) => k.startsWith(curMonthPrefix) && k <= todayStr).length;
    const yearActiveDays = dailyEntries.filter(([k]) => k.startsWith(curYearPrefix) && k <= todayStr).length;
    const todayInsightSessions = Number(payload.crossSessionInsights?.dailyInsights?.[todayStr]?.sessions || 0);
    const todayConvCount = todayInsightSessions > 0 ? todayInsightSessions : convCount;
    const avgMonth = Math.round(monthTokens / Math.max(1, monthActiveDays || totalDays));

    const fmtCardM = v => {
      const n = Number(v) || 0;
      if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
      if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
      if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
      return String(n);
    };
    const badgeAmt = el('token-amount');
    const badgeExtra = el('token-hover-extra');
    const overAmt = el('overflow-tokens-val');
    if (badgeAmt) badgeAmt.textContent = fmtCardM(totalTokens);
    if (badgeExtra) badgeExtra.textContent = t('tokens.badge.today', { val: fmtCardM(shownToday) });
    if (overAmt) overAmt.textContent = fmtCardM(totalTokens);


    const tTotalVal = el('t-total-val');
    const tTotalSub = el('t-total-sub');
    const tTodayVal = el('t-today-val');
    const tTodaySub = el('t-today-sub');
    const tMonthVal = el('t-month-val');
    const tMonthSub = el('t-month-sub');
    const tYearVal = el('t-year-val');
    const tYearSub = el('t-year-sub');

    if (tTotalVal) tTotalVal.textContent = fmtCardM(totalTokens);
    if (tTotalSub) tTotalSub.textContent = `${totalTokens.toLocaleString('en-US')} Tokens`;
    if (tTodayVal) tTodayVal.textContent = fmtCardM(shownToday);
    if (tTodaySub) tTodaySub.textContent = t('tokens.card.todaySub', { n: todayConvCount });
    if (tMonthVal) tMonthVal.textContent = fmtCardM(monthTokens);
    if (tMonthSub) tMonthSub.textContent = t('tokens.card.monthSub', { val: fmtCardM(avgMonth) });
    if (tYearVal) tYearVal.textContent = fmtCardM(yearTokens);
    if (tYearSub) tYearSub.textContent = t('tokens.card.yearSub', { n: yearActiveDays || totalDays });

    const cs = sum.cacheReadStats || {
      cacheStatus: (sum.totalInputTokens > 0 || sum.totalCacheTokens > 0) ? 'hit' : 'missing',
      totalUncachedInput: Number(sum.totalInputTokens) || 0,
      totalCacheRead: Number(sum.totalCacheTokens) || 0,
      totalInput: (Number(sum.totalInputTokens) || 0) + (Number(sum.totalCacheTokens) || 0),
      totalOutput: Number(sum.totalOutputTokens) || 0,
      cacheReadPct: ((Number(sum.totalInputTokens) || 0) + (Number(sum.totalCacheTokens) || 0)) > 0
        ? Number(((Number(sum.totalCacheTokens || 0) / ((Number(sum.totalInputTokens) || 0) + (Number(sum.totalCacheTokens) || 0))) * 100).toFixed(1))
        : null,
      missingCount: 0
    };
    const tcbInp = el('tcb-input-val');
    const tcbCache = el('tcb-cache-val');
    const tcbTotInp = el('tcb-total-input-val');
    const tcbOut = el('tcb-output-val');
    const tcbRatio = el('tcb-ratio-val');
    const tcbRatioFill = el('tcb-ratio-bar-fill');
    const tcbNote = el('tcb-note');
    const unknownText = t('tokens.cache.unknown');
    if (tcbInp) tcbInp.textContent = cs.cacheStatus === 'missing' ? unknownText : fmtCardM(cs.totalUncachedInput);
    if (tcbCache) tcbCache.textContent = cs.cacheStatus === 'missing' ? unknownText : fmtCardM(cs.totalCacheRead);
    if (tcbTotInp) tcbTotInp.textContent = cs.cacheStatus === 'missing' ? unknownText : fmtCardM(cs.totalInput);
    if (tcbOut) tcbOut.textContent = fmtCardM(sum.totalOutputTokens || cs.totalOutput || 0);
    if (tcbRatio) {
      if (cs.cacheStatus === 'missing') tcbRatio.textContent = unknownText;
      else if (cs.cacheStatus === 'zero_input') tcbRatio.textContent = t('tokens.cache.na');
      else tcbRatio.textContent = cs.cacheReadPct !== null ? `${cs.cacheReadPct}%` : unknownText;
    }
    if (tcbRatioFill) {
      const pctNum = (cs.cacheStatus === 'missing' || cs.cacheStatus === 'zero_input' || cs.cacheReadPct === null)
        ? 0
        : Math.max(0, Math.min(100, Number(cs.cacheReadPct) || 0));
      tcbRatioFill.style.width = `${pctNum.toFixed(1)}%`;
    }
    if (tcbNote) {
      tcbNote.hidden = false;
      if (cs.cacheStatus === 'missing') {
        tcbNote.textContent = t('tokens.cache.missingNote');
      } else if (cs.cacheStatus === 'zero_input') {
        tcbNote.textContent = t('tokens.cache.zeroInputNote');
      } else if (cs.missingCount > 0) {
        tcbNote.textContent = t('tokens.cache.partialNote', { n: cs.missingCount });
      } else {
        tcbNote.textContent = t('tokens.cache.weightedNote');
      }
    }

    // 聚合全周期各区间预估费用（优先使用后端权威按日成本账本 dailyCostMap，彻底对齐顶栏 / 4 卡 / 热力图 / 汇总条 / 周期分析）
    const allDateKeys = Array.from(new Set([
      ...Object.keys(ANTIGRAVITY_TOKEN_DATA.dailyMap || {}),
      ...Object.keys(ANTIGRAVITY_TOKEN_DATA.dailyCostMap || {}),
      ...Object.keys(ANTIGRAVITY_TOKEN_DATA.dailyModelMap || {})
    ])).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
    const nowYmd = todayStr;
    const thisMonthPrefix = nowYmd.slice(0, 7);
    const thisYearPrefix = nowYmd.slice(0, 4);

    const todayCostInfo = calculateDailyHybridCost(ANTIGRAVITY_TOKEN_DATA.dailyMap[nowYmd], nowYmd, activeCostModel, { mode: activeCostMode });

    const totalCostAgg = calculateIntervalHybridCost(ANTIGRAVITY_TOKEN_DATA.dailyMap, allDateKeys, activeCostModel, { mode: activeCostMode, todayStr: nowYmd });

    const monthKeys = allDateKeys.filter(k => k.startsWith(thisMonthPrefix) && k <= nowYmd);
    const monthCostAgg = calculateIntervalHybridCost(ANTIGRAVITY_TOKEN_DATA.dailyMap, monthKeys, activeCostModel, { mode: activeCostMode, todayStr: nowYmd });

    const yearKeys = allDateKeys.filter(k => k.startsWith(thisYearPrefix) && k <= nowYmd);
    const yearCostAgg = calculateIntervalHybridCost(ANTIGRAVITY_TOKEN_DATA.dailyMap, yearKeys, activeCostModel, { mode: activeCostMode, todayStr: nowYmd });

    const tTotalCost = el('t-total-cost');
    const tTodayCost = el('t-today-cost');
    const tMonthCost = el('t-month-cost');
    const tYearCost = el('t-year-cost');

    const isScopedEmptyAccount = isScopedAccountFilter && totalTokens === 0;
    const noAcctCostStr = t('tokens.noAccountCost');
    const unknownCostLabel = currentPanelLanguage === 'en'
      ? 'Priced spend unavailable'
      : (currentPanelLanguage === 'zh-TW' ? '已計價金額暫不可用' : '已计价金额暂不可用');
    const applySummaryCostCard = (node, usd, isUnknown, noteObj, isToday = false, avgUsd = null) => {
      if (!node) return;
      if (isScopedEmptyAccount) {
        node.textContent = noAcctCostStr;
        node.removeAttribute('data-cny-display');
        node.title = '';
        return;
      }
      if (isUnknown) {
        node.textContent = '—';
        if (currentPanelLanguage === 'zh-CN') node.setAttribute('data-cny-display', '—');
        else node.removeAttribute('data-cny-display');
        node.title = unknownCostLabel + unpricedCostNote(noteObj);
        return;
      }
      node.textContent = isToday
        ? formatUsdMetricDisplay(usd)
        : `${formatUsdMetricDisplay(usd)}${t('tokens.dailyAvg', { val: Number(avgUsd || 0).toFixed(2) })}`;
      if (currentPanelLanguage === 'zh-CN') {
        const fx = getEffectiveUsdToCnyRate();
        node.setAttribute('data-cny-display', isToday
          ? `${formatCnyFromUsd(usd)} · 昨日汇率 ${fx.toFixed(2)}`
          : `${formatCnyFromUsd(usd)} · 日均 ¥${(Number(avgUsd || 0) * fx).toFixed(2)}`);
      } else {
        node.removeAttribute('data-cny-display');
      }
      node.title = formatUsdMetricTooltip(usd) + unpricedCostNote(noteObj);
    };
    applySummaryCostCard(tTotalCost, totalCostAgg.totalCostUSD, Boolean(totalCostAgg.allPricedUnknown), totalCostAgg, false, totalCostAgg.dailyAverageUSD);
    applySummaryCostCard(tTodayCost, todayCostInfo.costUSD, Boolean(todayCostInfo.pricedCostUnknown && todayCostInfo.costUSD === null), todayCostInfo, true);
    if (tTodaySub) {
      tTodaySub.removeAttribute('data-cny-display');
    }
    applySummaryCostCard(tMonthCost, monthCostAgg.totalCostUSD, Boolean(monthCostAgg.allPricedUnknown), monthCostAgg, false, monthCostAgg.dailyAverageUSD);
    applySummaryCostCard(tYearCost, yearCostAgg.totalCostUSD, Boolean(yearCostAgg.allPricedUnknown), yearCostAgg, false, yearCostAgg.dailyAverageUSD);

    // 规范化已完整保留输入/缓存/输出分类，执行费用视图渲染

    const tokenPanelVisible = renderTokenSubview || !el('panel-tokens')?.hidden;
    if (tokenPanelVisible && activeTokenView === 'models') renderModelUsageView();

    computeTimelineWindow();
    if (tokenPanelVisible && activeTokenView === 'tokens') renderActiveHeatView();

    if (tokenPanelVisible && activeTokenView === 'requests') {
      renderRequestsLiveView({ force: true });
    }
    return true;
  }


  async function recordModelCallsRemote(calls) {
    if (!calls || !calls.length) return { ok: false, changed: false };
    try {
      const ipcFn = (typeof window !== 'undefined' && typeof window.contextMeterAPI?.recordCalls === 'function')
        ? () => window.contextMeterAPI.recordCalls(calls)
        : null;
      if (!ipcFn && !hasLiveHttpBridge()) {
        return { ok: false, changed: false };
      }
      const out = await callBackendWithPriority({
        ipcCall: ipcFn,
        liveRoute: '/record-calls',
        liveBody: { calls }
      });
      const res = out.result;
      if (res && res.ok === false) {
        console.warn('Context Meter: 记录调用入账失败', res.error);
      }
      return res || { ok: false, changed: false };
    } catch (err) {
      if (err?.httpStatus) {
        console.warn(`Context Meter: 实时通道 record-calls 响应异常 HTTP ${err.httpStatus}`);
        return {
          ok: false,
          changed: false,
          status: err.httpStatus,
          ...(err.responseData?.error ? { error: err.responseData.error } : {}),
          ...(err.responseData?.phase ? { phase: err.responseData.phase } : {}),
          ...(err.responseData?.code ? { code: err.responseData.code } : {})
        };
      }
      console.warn('Context Meter: 调用入账发生异常', err);
      return { ok: false, changed: false, error: err?.message || String(err || '') };
    }
  }

  function collectCurrentViewPrefs() {
    return normalizeDefaultViewPrefs({
      heatView: activeHeatView,
      modelUsagePeriodDays,
      costScope: activeCostScope,
      reqLogSortBy
    });
  }

  function syncAllViewPrefControlsUi() {
    setPillActive(el('model-period-7d'), modelUsagePeriodDays === 7);
    setPillActive(el('model-period-30d'), modelUsagePeriodDays === 30);
    el('req-sort-bar')?.querySelectorAll?.('[data-req-sort]').forEach(btn => {
      const act = btn.getAttribute('data-req-sort') === reqLogSortBy;
      setPillActive(btn, act);
      btn.setAttribute?.('aria-pressed', act ? 'true' : 'false');
    });
  }

  function applyDefaultViewPrefs(rawPrefs, { rerender = true, persistLocal = false } = {}) {
    const prefs = normalizeDefaultViewPrefs(rawPrefs, defaultViewPrefs?.heatView);
    defaultViewPrefs = prefs;
    if (persistLocal) {
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(DEFAULT_VIEW_PREFS_KEY, JSON.stringify(prefs)); } catch { }
    }
    modelUsagePeriodDays = prefs.modelUsagePeriodDays;
    activeCostScope = prefs.costScope;
    reqLogSortBy = prefs.reqLogSortBy;
    if (rerender) {
      switchHeatView(prefs.heatView, false);
      renderModelUsageView();
      renderRequestsLiveView({ force: true });
    } else {
      activeHeatView = prefs.heatView;
      ['daily', 'weekly', 'monthly', 'yearly', 'cum'].forEach(v => {
        const tabBtn = el(`h-tab-${v}`);
        const box = el(`h-${v}-box`);
        const isActive = v === prefs.heatView;
        if (tabBtn) {
          tabBtn.classList?.toggle?.('active', isActive);
          tabBtn.setAttribute?.('aria-selected', isActive ? 'true' : 'false');
          tabBtn.setAttribute?.('tabindex', isActive ? '0' : '-1');
        }
        if (box) {
          box.style.display = isActive ? ((v === 'weekly' || v === 'monthly' || v === 'yearly') ? 'flex' : 'block') : 'none';
        }
      });
    }
    syncAllViewPrefControlsUi();
    return prefs;
  }

  async function restoreSettingsFromHost(opts = {}) {
    if (state.disposed) return;
    const preserveSessionView = Boolean(opts?.preserveSessionView);
    const thisSeq = ++restoreRequestSeq;
    const startActionSeq = userActionSeq;
    try {
      let settingsRes = null;
      const currentEmail = ANTIGRAVITY_TOKEN_DATA.planStatus?.email || 'default';
      const ipcFn = (typeof window !== 'undefined' && typeof window.contextMeterAPI?.getSettings === 'function')
        ? () => window.contextMeterAPI.getSettings({ email: currentEmail })
        : null;
      if (ipcFn || hasLiveHttpBridge()) {
        try {
          const out = await callBackendWithPriority({ ipcCall: ipcFn, liveRoute: '/get-settings', liveBody: { email: currentEmail } });
          settingsRes = out.result;
        } catch { }
      }
      if (!settingsRes?.ok && typeof window !== 'undefined' && window.__AGContextMeterSettings?.ok) {
        settingsRes = window.__AGContextMeterSettings;
      }
      if (thisSeq < restoreRequestSeq || userActionSeq > startActionSeq) return;
      if (settingsRes?.ok) {
        restoreAppearancePreferences(settingsRes.uiPreferences || {});
        const explicitDefaults = (settingsRes.uiPreferences?.defaultViewPrefs && typeof settingsRes.uiPreferences.defaultViewPrefs === 'object')
          ? settingsRes.uiPreferences.defaultViewPrefs : null;
        if (preserveSessionView) {
          if (explicitDefaults) defaultViewPrefs = normalizeDefaultViewPrefs(settingsRes.defaultViewPrefs || explicitDefaults, defaultViewPrefs?.heatView);
        } else if (explicitDefaults) {
          applyDefaultViewPrefs(settingsRes.defaultViewPrefs || explicitDefaults, { rerender: true, persistLocal: true });
        } else {
          const savedView = settingsRes.savedHeatView || settingsRes.uiPreferences?.savedHeatView;
          if (savedView && ['daily', 'weekly', 'monthly', 'yearly', 'cum'].includes(savedView)) switchHeatView(savedView, false);
          syncAllViewPrefControlsUi();
        }
        const savedAutoUpdate = settingsRes.autoCheckUpdate !== undefined ? settingsRes.autoCheckUpdate : settingsRes.uiPreferences?.autoCheckUpdate;
        if (savedAutoUpdate !== undefined) {
          autoCheckUpdate = savedAutoUpdate !== false;
          const chk = el('check-auto-update');
          if (chk) chk.checked = autoCheckUpdate;
        }
        const savedAllowBeta = settingsRes.allowBetaUpdates !== undefined ? settingsRes.allowBetaUpdates : settingsRes.uiPreferences?.allowBetaUpdates;
        if (savedAllowBeta !== undefined) setAllowBetaUpdatesState(savedAllowBeta === true, { persist: false });
        const savedTopbarMode = settingsRes.topbarMode || settingsRes.uiPreferences?.topbarMode;
        const savedHideTopbar = settingsRes.hideTopbar ?? settingsRes.uiPreferences?.hideTopbar;
        if (savedTopbarMode && VALID_TOPBAR_MODES.includes(savedTopbarMode)) setTopbarMode(savedTopbarMode, { persist: false });
        else if (savedHideTopbar !== undefined) setHideTopbar(savedHideTopbar === true, { persist: false });
        else syncDockPositionUi();
        const savedQuotaMode = settingsRes.quotaBadgeWindowMode || settingsRes.uiPreferences?.quotaBadgeWindowMode;
        if (savedQuotaMode && VALID_QUOTA_WINDOW_MODES.includes(savedQuotaMode) && savedQuotaMode !== quotaBadgeWindowMode) {
          setQuotaBadgeWindowMode(savedQuotaMode, { persist: false });
        } else {
          syncQuotaWindowModeUi();
        }
        const savedLang = settingsRes.uiPreferences?.panelLanguage || (settingsRes.panelLanguageExplicit !== false ? settingsRes.panelLanguage : null);
        if (savedLang && ['zh-CN', 'zh-TW', 'en'].includes(savedLang)) {
          hasExplicitPanelLanguage = true;
          if (savedLang !== currentPanelLanguage) await applyPanelLanguage(savedLang, { persist: false });
        } else {
          try {
            const localLang = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_panel_language') : null;
            if (localLang && ['zh-CN', 'zh-TW', 'en'].includes(localLang)) {
              hasExplicitPanelLanguage = true;
              if (localLang !== currentPanelLanguage) await applyPanelLanguage(localLang, { persist: false });
            }
          } catch { }
        }
        const savedTurnFooter = settingsRes.showTurnFooterStats ?? settingsRes.uiPreferences?.showTurnFooterStats;
        if (savedTurnFooter !== undefined) {
          showTurnFooterStats = savedTurnFooter !== false;
          const chkTurnFooter = el('chk-show-turn-footer-stats');
          if (chkTurnFooter) chkTurnFooter.checked = showTurnFooterStats;
          renderTurnFooterStats();
        }
        const savedScrollMemory = settingsRes.scrollPositionMemoryEnabled ?? settingsRes.uiPreferences?.scrollPositionMemoryEnabled;
        if (savedScrollMemory !== undefined) {
          scrollPositionMemoryEnabled = savedScrollMemory !== false;
          const chkScrollMemory = el('chk-scroll-position-memory');
          if (chkScrollMemory) chkScrollMemory.checked = scrollPositionMemoryEnabled;
          scrollMemoryCtrl?.setEnabled?.(scrollPositionMemoryEnabled);
        }
        hasCompletedStartupRestore = true;
      } else {
        try {
          const localLang = typeof localStorage !== 'undefined' ? localStorage.getItem('ag_panel_language') : null;
          if (localLang && ['zh-CN', 'zh-TW', 'en'].includes(localLang) && localLang !== currentPanelLanguage) {
            await applyPanelLanguage(localLang, { persist: false });
          }
        } catch { }
      }
    } catch { }
  }

  let lastHistorySync = 0;
  let historySyncBusy = false;
  let historySyncPending = false;
  let historySyncPendingForce = false;
  const AUTOMATIC_HISTORY_SYNC_INTERVAL_MS = 5000;
  let automaticHistorySyncPending = false;
  let lastAutomaticHistorySync = null;
  let hasScheduledInitialUpdateCheck = false;
  let startupRestorePromise = null;
  let hasCompletedStartupRestore = false;

  function syncPendingAutomaticHistory() {
    if (!automaticHistorySyncPending || historySyncBusy || state.disposed) return;
    const now = Date.now();
    if (lastAutomaticHistorySync !== null && now - lastAutomaticHistorySync < AUTOMATIC_HISTORY_SYNC_INTERVAL_MS) return;
    lastAutomaticHistorySync = now;
    void syncTokenHistoryFromHost(true);
  }

  async function syncTokenHistoryFromHost(force = false) {
    if (state.disposed) return;
    if (historySyncBusy) {
      historySyncPending = true;
      if (force) historySyncPendingForce = true;
      return;
    }
    const forceFlag = Boolean(force);
    if (forceFlag) automaticHistorySyncPending = false;
    historySyncBusy = true;
    lastHistorySync = Date.now();
    try {
      const fetchHistoryAsync = async () => {
        const knownRevision = forceFlag ? null : ANTIGRAVITY_TOKEN_DATA.rawPayload?.revision || null;
        const knownAccountKey = knownRevision ? ANTIGRAVITY_TOKEN_DATA.rawPayload?.accountKey || null : null;
        const ipcFn = (typeof window !== 'undefined' && typeof window.contextMeterAPI?.getTokenHistory === 'function')
          ? () => window.contextMeterAPI.getTokenHistory(forceFlag, knownRevision, knownAccountKey)
          : null;
        if (!ipcFn && !hasLiveHttpBridge()) return null;
        try {
          const out = await callBackendWithPriority({
            ipcCall: ipcFn,
            liveRoute: '/token-history',
            liveBody: { force: forceFlag, knownRevision, knownAccountKey }
          });
          return out.result || null;
        } catch {
          return null;
        }
      };
      const restoreStep = startupRestorePromise || (!hasCompletedStartupRestore ? restoreSettingsFromHost() : null);
      const [, res] = await Promise.all([restoreStep, fetchHistoryAsync()]);
      if (state.disposed) return;
      if (typeof window !== 'undefined' && window.__AGContextMeterHistory) {
        if (!ANTIGRAVITY_TOKEN_DATA.updatedAt && !ANTIGRAVITY_TOKEN_DATA.summary?.grandTotalTokens) {
          applyTokenHistoryPayload(window.__AGContextMeterHistory);
        }
      }
      if (res?.ok && res.data) {
        if (typeof window !== 'undefined') window.__AGContextMeterHistory = res.data;
        applyTokenHistoryPayload(res.data);
      }
    } catch { }
    finally {
      historySyncBusy = false;
      lastHistorySync = Date.now();
      if (!hasScheduledInitialUpdateCheck && autoCheckUpdate && !state.disposed) {
        hasScheduledInitialUpdateCheck = true;
        setTimeout(() => { if (!state.disposed) void checkAppUpdate(false); }, 4500);
      }
      if (historySyncPending && !state.disposed) {
        const nextForce = historySyncPendingForce;
        historySyncPending = false;
        historySyncPendingForce = false;
        void syncTokenHistoryFromHost(nextForce);
      } else {
        syncPendingAutomaticHistory();
      }
    }
  }

  function openGithubRepo(pathSuffix = '') {
    const url = 'https://github.com/elviscjn-cjn/antigravity-context-viewer' + pathSuffix;
    if (typeof window !== 'undefined' && typeof window.contextMeterAPI?.openExternal === 'function') {
      window.contextMeterAPI.openExternal(url);
    } else {
      window.open?.(url, '_blank');
    }
  }

  let currentUpdateTrigger = 'tokens';

  function positionUpdatePopover(trigger = currentUpdateTrigger) {
    const pop = el('update-popover');
    if (!pop) return;
    const triggerBtn = trigger === 'ctx'
      ? (el('btn-check-update-ctx') || el('v') || el('btn-check-update'))
      : (el('btn-check-update') || el('v'));
    if (!triggerBtn || typeof triggerBtn.getBoundingClientRect !== 'function') return;
    const rect = triggerBtn.getBoundingClientRect();
    const winW = typeof window !== 'undefined' ? (window.innerWidth || 1024) : 1024;
    const winH = typeof window !== 'undefined' ? (window.innerHeight || 768) : 768;
    let right = Math.max(14, winW - rect.right);
    let top = rect.bottom + 8;
    if (top + 220 > winH) {
      top = Math.max(10, rect.top - 230);
    }
    pop.style.position = 'fixed';
    pop.style.top = `${snapToDevicePixel(top)}px`;
    pop.style.right = `${snapToDevicePixel(right)}px`;
    pop.style.left = 'auto';
  }

  function showUpdatePopover(trigger = currentUpdateTrigger) {
    const pop = el('update-popover');
    if (!pop) return;
    currentUpdateTrigger = trigger;
    positionUpdatePopover(trigger);
    pop.style.display = 'block';
  }

  function hideUpdatePopover() {
    const pop = el('update-popover');
    if (pop) pop.style.display = 'none';
  }

  const onUpdatePopoverResize = () => {
    const pop = el('update-popover');
    if (pop && pop.style.display === 'block') {
      positionUpdatePopover();
    }
  };
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('resize', onUpdatePopoverResize);
    earlyDisposeHooks.push(() => {
      try { window.removeEventListener?.('resize', onUpdatePopoverResize); } catch { }
    });
  }

  function hasUpdateBridgeAvailable() {
    const hasIpcUpdateBridge = typeof window !== 'undefined' && (
      typeof window.contextMeterAPI?.checkUpdate === 'function' ||
      typeof window.contextMeterAPI?.applyUpdate === 'function'
    );
    const hasLiveBridge = hasLiveHttpBridge() && (
      hasLiveRouteCapability('/check-update') ||
      hasLiveRouteCapability('/apply-update')
    );
    return Boolean(hasIpcUpdateBridge || hasLiveBridge);
  }

  function recomputeStrictUpdateState() {
    const core = typeof __AGContextMeterCore !== 'undefined'
      ? __AGContextMeterCore
      : (typeof globalThis !== 'undefined' ? globalThis.__AGContextMeterCore : null);
    const input = {
      hasBridge: hasUpdateBridgeAvailable(),
      rendererVersion: METER_RENDERER_VERSION,
      backendVersion: backendStatus.backendVersion,
      ipcBackendVersion: backendStatus.ipcBackendVersion,
      liveHostVersion: backendStatus.liveHostVersion,
      backendSource: backendStatus.backendSource,
      backendVersionMismatch: backendStatus.backendVersionMismatch,
      pendingUpdateRestart,
      targetVersion: updateTargetVersion,
      updateActivatedTarget,
      actionPhase: updateActionPhase,
      checkResult: lastCheckUpdateResult,
      applyResult: lastApplyUpdateResult,
      lastError: lastUpdateError
    };
    if (core && typeof core.computeStrictUpdateState === 'function') {
      cachedStrictUpdateState = core.computeStrictUpdateState(input);
    } else {
      const stage = !input.hasBridge
        ? 'unavailable'
        : (updateActionPhase === 'checking'
          ? 'checking'
          : (updateActionPhase === 'downloading'
            ? 'downloading'
            : (updateActionPhase === 'error'
              ? 'error'
              : (lastApplyUpdateResult?.ok && (lastApplyUpdateResult.liveStaged || lastApplyUpdateResult.diskInstalled === false) && !lastApplyUpdateResult.liveInjected
                ? 'downloaded'
                : (pendingUpdateRestart || backendStatus.backendVersionMismatch ? 'pending_restart' : (updateActivatedTarget ? 'active' : 'idle'))))));
      cachedStrictUpdateState = {
        stage,
        hasBridge: input.hasBridge,
        rendererVersion: METER_RENDERER_VERSION,
        backendVersion: backendStatus.backendVersion,
        backendSource: backendStatus.backendSource,
        backendMismatch: Boolean(backendStatus.backendVersionMismatch),
        pendingRestart: Boolean(pendingUpdateRestart),
        targetVersion: updateTargetVersion,
        downloaded: stage === 'downloaded',
        activeConfirmed: stage === 'active',
        error: lastUpdateError
      };
    }
    return cachedStrictUpdateState;
  }

  function setAllowBetaUpdatesState(enabled, { persist = true } = {}) {
    const prev = allowBetaUpdates;
    const next = Boolean(enabled);
    const chkBeta = el('check-allow-beta-updates');
    if (!persist) {
      allowBetaUpdates = next;
      if (chkBeta) chkBeta.checked = allowBetaUpdates;

      return allowBetaUpdates;
    }
    return persistBooleanPreferenceToggle({
      payloadKey: 'allowBetaUpdates',
      next,
      prev,
      checkboxEl: chkBeta,
      statusId: '',
      onApplyState: (val) => { allowBetaUpdates = val; },
      onUiSync: () => { }
    });
  }

  function syncPopoverByStrictStage(strictState, opts = {}) {
    const titleEl = el('up-pop-title');
    const bodyEl = el('up-pop-body');
    const verEl = el('up-pop-ver');
    const statusEl = el('up-pop-status');
    const applyBtn = el('btn-apply-update');
    const restartBtn = el('btn-update-restart');
    const dot = el('update-badge-dot');
    const dotCtx = el('update-badge-dot-ctx');
    const stage = strictState?.stage || 'idle';
    const currentVer = typeof METER_VERSION !== 'undefined' ? METER_VERSION : METER_RENDERER_VERSION;
    const targetVer = strictState?.targetVersion || opts.nextVer || currentVer;
    const targetDisp = formatDisplayVersion(targetVer);
    const showRestart = Boolean(stage === 'pending_restart' && hostSupportsRestart);
    if (restartBtn) {
      restartBtn.hidden = !showRestart;
      if (restartBtn.style) restartBtn.style.display = showRestart ? 'inline-block' : 'none';
    }
    if (stage === 'downloaded') {
      if (dot) dot.style.display = 'none';
      if (dotCtx) dotCtx.style.display = 'none';
      if (titleEl) titleEl.textContent = t('hostSettings.stage.downloaded');
      if (verEl) verEl.textContent = targetDisp;
      if (bodyEl) bodyEl.textContent = t('update.doneLiveSynced', { ver: targetDisp });
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.textContent = t('update.doneLiveSynced', { ver: targetDisp });
      }
      if (applyBtn) applyBtn.style.display = 'none';
    } else if (stage === 'active') {
      if (dot) dot.style.display = 'none';
      if (dotCtx) dotCtx.style.display = 'none';
      if (titleEl) titleEl.textContent = t('update.doneTitle');
      if (verEl) verEl.textContent = t('update.doneVer', { ver: targetDisp });
      if (bodyEl) bodyEl.textContent = t('update.doneHotFull', { ver: targetDisp });
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.textContent = t('update.doneHotFull', { ver: targetDisp });
      }
      if (applyBtn) {
        applyBtn.textContent = t('update.btnUpdated');
        applyBtn.disabled = false;
      }
    } else if (stage === 'pending_restart') {
      if (dot) dot.style.display = 'none';
      if (dotCtx) dotCtx.style.display = 'none';
      if (titleEl) titleEl.textContent = t('hostSettings.stage.pendingRestart');
      if (verEl) verEl.textContent = targetDisp;
      const msg = opts.liveInjected
        ? t('update.doneHot', { ver: targetDisp })
        : (hostSupportsRestart ? t('update.doneDisk', { ver: targetDisp }) : `${t('update.doneDisk', { ver: targetDisp })} ${t('client.restart.hostNotSupported')}`);
      if (bodyEl) bodyEl.textContent = msg;
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.textContent = msg;
      }
      if (applyBtn) {
        applyBtn.textContent = t('update.btnUpdated');
        applyBtn.disabled = false;
      }
    }
  }

  async function checkAppUpdate(manual = false, trigger = currentUpdateTrigger) {
    const dot = el('update-badge-dot');
    const dotCtx = el('update-badge-dot-ctx');
    const pop = el('update-popover');
    const titleEl = el('up-pop-title');
    const bodyEl = el('up-pop-body');
    const verEl = el('up-pop-ver');
    const statusEl = el('up-pop-status');
    const applyBtn = el('btn-apply-update');
    const restartBtn = el('btn-update-restart');
    const usePopover = trigger !== 'host-settings';
    const setUpdateRestartVisible = (visible) => {
      if (!restartBtn) return;
      const show = Boolean(visible && hostSupportsRestart);
      restartBtn.hidden = !show;
      if (restartBtn.style) restartBtn.style.display = show ? 'inline-block' : 'none';
    };

    // 检查桥接是否存在；若缺失则直接判定为更新功能不可用，严禁显示“最新”
    const currentVer = typeof METER_VERSION !== 'undefined' ? METER_VERSION : '0.8.8';
    const currentDisplayVer = formatDisplayVersion(currentVer);
    const hasIpcUpdateBridge = typeof window !== 'undefined' && typeof window.contextMeterAPI?.checkUpdate === 'function';
    const hasBridge = hasIpcUpdateBridge || (hasLiveHttpBridge() && hasLiveRouteCapability('/check-update'));
    if (!hasBridge) {
      cachedLatestRelease = null;
      lastCheckUpdateResult = null;
      updateActionPhase = 'idle';
      lastUpdateError = null;
      recomputeStrictUpdateState();

      if (dot) dot.style.display = 'none';
      if (dotCtx) dotCtx.style.display = 'none';
      if (titleEl) titleEl.textContent = t('update.unavailableTitle');
      if (verEl) verEl.textContent = t('update.unavailableVer', { ver: currentDisplayVer });
      if (bodyEl) bodyEl.textContent = t('update.unavailableBody');
      if (statusEl) { statusEl.style.display = 'none'; statusEl.textContent = ''; }
      if (applyBtn) { applyBtn.style.display = 'none'; applyBtn.disabled = true; }
      setUpdateRestartVisible(false);
      if (manual && usePopover) showUpdatePopover(trigger);
      return;
    }

    updateActionPhase = 'checking';
    lastUpdateError = null;
    recomputeStrictUpdateState();


    if (manual) {
      cachedLatestRelease = null;
      if (usePopover) showUpdatePopover(trigger);
      if (titleEl) titleEl.textContent = t('update.checkingTitle');
      if (verEl) verEl.textContent = t('update.checkingVer', { ver: currentDisplayVer });
      if (bodyEl) bodyEl.textContent = t('update.connecting');
      if (statusEl) { statusEl.style.display = 'none'; statusEl.textContent = ''; }
      if (applyBtn) { applyBtn.style.display = 'none'; applyBtn.disabled = true; }
      setUpdateRestartVisible(false);
    }

    try {
      const checkReq = { force: manual, currentVersion: currentVer, allowBetaUpdates };
      const out = await callBackendWithPriority({
        ipcCall: hasIpcUpdateBridge ? () => window.contextMeterAPI.checkUpdate(checkReq) : null,
        liveRoute: '/check-update',
        liveBody: checkReq
      });
      const res = out.result;

      // 返回 null、非对象或 ok: false 均为检查失败，严禁显示“最新”
      if (!res || res.ok === false) {
        cachedLatestRelease = null;
        lastCheckUpdateResult = res || null;
        updateActionPhase = 'error';
        const errMsg = res?.error ? translateBackendText(res.error) : t('update.failedFetch');
        lastUpdateError = errMsg;
        recomputeStrictUpdateState();

        if (dot) dot.style.display = 'none';
        if (dotCtx) dotCtx.style.display = 'none';
        if (titleEl) titleEl.textContent = t('update.failedTitle');
        if (verEl) verEl.textContent = t('update.failedVer', { ver: currentDisplayVer });
        if (bodyEl) bodyEl.textContent = t('update.failedBody', { err: errMsg });
        if (applyBtn) { applyBtn.style.display = 'none'; applyBtn.disabled = true; }
        setUpdateRestartVisible(false);
        if (manual && usePopover) showUpdatePopover(trigger);
        return;
      }

      lastCheckUpdateResult = res;
      updateActionPhase = 'idle';
      lastUpdateError = null;
      if (res.hasUpdate && res.latestVersion) {
        cachedLatestRelease = res;
        updateTargetVersion = res.latestVersion;
        updateActivatedTarget = false;
        recomputeStrictUpdateState();

        const nextDisplayVer = formatDisplayVersion(res.latestVersion);
        if (dot) dot.style.display = 'block';
        if (dotCtx) dotCtx.style.display = 'block';
        if (titleEl) titleEl.textContent = t('update.foundTitle');
        if (verEl) verEl.textContent = `${formatDisplayVersion(res.currentVersion || currentVer)} → ${nextDisplayVer}`;
        if (bodyEl) {
          bodyEl.textContent = t('update.foundBody', { ver: nextDisplayVer, notes: res.releaseNotes || t('update.defaultNotes') });
        }
        if (applyBtn) {
          applyBtn.disabled = false;
          applyBtn.textContent = t('update.applyNow');
          applyBtn.style.display = 'inline-block';
        }
        setUpdateRestartVisible(false);
        if (manual && usePopover) showUpdatePopover(trigger);
      } else {
        cachedLatestRelease = null;
        if (dot) dot.style.display = 'none';
        if (dotCtx) dotCtx.style.display = 'none';
        const effectiveCurrent = res.installedVersion || res.currentVersion || currentVer;
        const effectiveDisplayVer = formatDisplayVersion(effectiveCurrent);
        const needsDiskRestart = Boolean(res.diskPendingRestart);
        if (needsDiskRestart) {
          pendingUpdateRestart = true;
          updateTargetVersion = effectiveCurrent;
        } else if (res.livePendingReload) {
          updateTargetVersion = res.stagedVersion || res.latestVersion || effectiveCurrent;
        }
        const strictState = recomputeStrictUpdateState();

        if (titleEl) {
          titleEl.textContent = strictState.stage === 'downloaded'
            ? t('hostSettings.stage.downloaded')
            : (strictState.stage === 'pending_restart' ? t('hostSettings.stage.pendingRestart') : t('update.latestTitle'));
        }
        if (verEl) verEl.textContent = t('update.latestVer', { ver: effectiveDisplayVer });
        const updateStatusText = needsDiskRestart
          ? t('update.diskPending', { ver: effectiveDisplayVer })
          : t(res.livePendingReload ? 'update.liveStaged' : 'update.latestBody', { ver: effectiveDisplayVer });
        if (bodyEl) bodyEl.textContent = updateStatusText;
        if (applyBtn) { applyBtn.style.display = 'none'; applyBtn.disabled = true; }
        setUpdateRestartVisible(needsDiskRestart);
        if (needsDiskRestart && !hostSupportsRestart && statusEl) {
          statusEl.style.display = 'block';
          statusEl.textContent = t('client.restart.hostNotSupported');
        }
        if (manual && usePopover) showUpdatePopover(trigger);
      }
    } catch (err) {
      cachedLatestRelease = null;
      updateActionPhase = 'error';
      lastUpdateError = translateBackendText(err.message);
      recomputeStrictUpdateState();

      if (dot) dot.style.display = 'none';
      if (dotCtx) dotCtx.style.display = 'none';
      if (titleEl) titleEl.textContent = t('update.failedTitle');
      if (verEl) verEl.textContent = t('update.failedVer', { ver: currentDisplayVer });
      if (bodyEl) bodyEl.textContent = t('update.failedNetBody', { err: lastUpdateError });
      if (applyBtn) { applyBtn.style.display = 'none'; applyBtn.disabled = true; }
      setUpdateRestartVisible(false);
      if (manual && usePopover) showUpdatePopover(trigger);
    }
  }

  async function applyAppUpdate() {
    const pop = el('update-popover');
    const applyBtn = el('btn-apply-update');
    const restartBtn = el('btn-update-restart');
    const statusEl = el('up-pop-status');
    const titleEl = el('up-pop-title');
    const bodyEl = el('up-pop-body');
    const verEl = el('up-pop-ver');
    const dot = el('update-badge-dot');
    const dotCtx = el('update-badge-dot-ctx');
    if (!cachedLatestRelease) return;

    updateActionPhase = 'downloading';
    lastUpdateError = null;
    updateTargetVersion = cachedLatestRelease.latestVersion || updateTargetVersion;
    recomputeStrictUpdateState();


    if (restartBtn) {
      restartBtn.hidden = true;
      if (restartBtn.style) restartBtn.style.display = 'none';
    }
    if (applyBtn) {
      applyBtn.disabled = true;
      applyBtn.textContent = t('update.updatingBtn');
    }
    if (statusEl) {
      statusEl.style.display = 'block';
      statusEl.textContent = t('update.downloading');
    }

    try {
      let res = null;
      const hasIpcApply = typeof window !== 'undefined' && typeof window.contextMeterAPI?.applyUpdate === 'function';
      const hasLiveApply = hasLiveHttpBridge() && hasLiveRouteCapability('/apply-update');
      if (hasIpcApply || hasLiveApply) {
        const updateRequest = {
          version: cachedLatestRelease.latestVersion,
          allowBetaUpdates: Boolean(allowBetaUpdates || cachedLatestRelease.prerelease === true),
          prerelease: cachedLatestRelease.prerelease === true
        };
        const out = await callBackendWithPriority({
          ipcCall: hasIpcApply ? () => window.contextMeterAPI.applyUpdate(updateRequest) : null,
          liveRoute: '/apply-update',
          liveBody: updateRequest
        });
        res = out.result;
      } else {
        throw new Error(t('update.noApi'));
      }
      if (state.disposed) return;
      if (res && res.ok) {
        const fallbackVer = typeof METER_VERSION !== 'undefined' ? METER_VERSION : '0.8.8';
        const nextVer = res.version || res.targetVersion || res.installedVersion || cachedLatestRelease?.latestVersion || fallbackVer;
        const nextDisplayVer = formatDisplayVersion(nextVer);
        lastApplyUpdateResult = res;
        updateActionPhase = 'idle';
        lastUpdateError = null;
        updateTargetVersion = nextVer;

        const isLiveOnlyUpdate = Boolean(
          (res.liveStaged === true || res.diskInstalled === false || res.mode === 'live') &&
          !res.liveInjected
        );
        if (isLiveOnlyUpdate) {
          cachedLatestRelease = null;
          pendingUpdateRestart = false;
          updateActivatedTarget = false;
          const strictState = recomputeStrictUpdateState();
          syncPopoverByStrictStage(strictState, { nextVer, liveInjected: false });

          return;
        }
        const vEl = el('v');
        if (vEl && res.liveInjected) vEl.textContent = nextDisplayVer;

        if (dot) dot.style.display = 'none';
        if (dotCtx) dotCtx.style.display = 'none';

        updateActivatedTarget = Boolean(res.liveInjected || res.diskInstalled);
        if (res.backendVersion) {
          backendStatus.backendVersion = String(res.backendVersion);
          backendStatus.backendVersionMismatch = Boolean(backendStatus.backendVersion !== METER_RENDERER_VERSION);
        }
        const tentativeStrict = recomputeStrictUpdateState();
        pendingUpdateRestart = tentativeStrict.stage !== 'active';
        const finalStrict = recomputeStrictUpdateState();
        syncPopoverByStrictStage(finalStrict, { nextVer, liveInjected: Boolean(res.liveInjected) });

        if (typeof renderQuotaBoard === 'function') {
          renderQuotaBoard(Date.now(), { animate: false });
        }
      } else {
        updateActionPhase = 'error';
        lastApplyUpdateResult = res || null;
        lastUpdateError = translateBackendText(res?.error) || t('models.meta.archUnknown');
        recomputeStrictUpdateState();

        if (statusEl) statusEl.textContent = t('update.failStatus', { err: lastUpdateError });
        if (applyBtn) { applyBtn.disabled = false; applyBtn.textContent = t('update.btnRetry'); }
      }
    } catch (err) {
      updateActionPhase = 'error';
      lastUpdateError = translateBackendText(err.message);
      recomputeStrictUpdateState();

      if (statusEl) statusEl.textContent = t('update.errStatus', { err: lastUpdateError });
      if (applyBtn) { applyBtn.disabled = false; applyBtn.textContent = t('update.btnRetry'); }
    }
  }

  el('btn-github-repo')?.addEventListener('click', () => openGithubRepo());
  el('btn-github-repo-ctx')?.addEventListener('click', () => openGithubRepo());
  el('btn-check-update')?.addEventListener('click', () => {
    const pop = el('update-popover');
    if (pop && pop.style.display === 'block' && currentUpdateTrigger === 'tokens') {
      pop.style.display = 'none';
    } else {
      void checkAppUpdate(true, 'tokens');
    }
  });
  el('btn-check-update-ctx')?.addEventListener('click', () => {
    const pop = el('update-popover');
    if (pop && pop.style.display === 'block' && currentUpdateTrigger === 'ctx') {
      pop.style.display = 'none';
    } else {
      void checkAppUpdate(true, 'ctx');
    }
  });
  el('btn-close-update-pop')?.addEventListener('click', () => {
    const pop = el('update-popover');
    if (pop) pop.style.display = 'none';
  });
  el('btn-update-later')?.addEventListener('click', () => {
    const pop = el('update-popover');
    if (pop) pop.style.display = 'none';
  });
  el('btn-view-release-page')?.addEventListener('click', () => {
    openGithubRepo(cachedLatestRelease?.tagName ? `/releases/tag/${cachedLatestRelease.tagName}` : '/releases');
  });
  el('btn-apply-update')?.addEventListener('click', () => void applyAppUpdate());
  const btnUpdateRestartInit = el('btn-update-restart');
  if (btnUpdateRestartInit) {
    btnUpdateRestartInit.hidden = true;
    if (btnUpdateRestartInit.style) btnUpdateRestartInit.style.display = 'none';
    btnUpdateRestartInit.addEventListener('click', () => {
      hideUpdatePopover();
      openClientRestartConfirmFlow();
    });
  }

  el('check-auto-update')?.addEventListener('change', e => {
    const chk = el('check-auto-update');
    const prev = autoCheckUpdate;
    const next = Boolean(e?.target?.checked);
    void persistBooleanPreferenceToggle({
      payloadKey: 'autoCheckUpdate',
      next,
      prev,
      checkboxEl: chk,
      statusId: '',
      onApplyState: (val) => { autoCheckUpdate = val; },
      onUiSync: () => { }
    });
  });

  const chkBetaInit = el('check-allow-beta-updates');
  if (chkBetaInit) {
    chkBetaInit.checked = allowBetaUpdates;
    chkBetaInit.addEventListener('change', e => {
      void setAllowBetaUpdatesState(e.target.checked === true, { persist: true });
    });
  }

  /* @INSERT_HEATMAP_MODULE */
  /* @INSERT_SCROLL_MEMORY_MODULE */

  // 统一生成 6 级精准错误分类的徽章、悬浮提示与速览卡片状态（不触碰 heatmap.js）
  function resolveDiagnosticsDisplayStatus(d, session) {
    const ec = d?.errorClassification || null;
    const rawKind = ec?.kind || (d?.exceeded ? 'context_overflow' : (d?.upstreamTimeout ? 'upstream_stall_timeout' : (d?.network ? 'network_or_unknown' : (d?.error ? 'network_or_unknown' : 'none'))));
    const kind = d?.exceeded ? 'context_overflow' : rawKind;
    const subKind = ec?.subKind || (d?.network ? 'network' : (rawKind === 'service_unavailable' ? 'service_unavailable' : (rawKind === 'network_error' ? 'network' : 'unknown')));
    const cleanDiag = ec?.diagnostic || (typeof sanitizeErrorDiagnostic === 'function' ? sanitizeErrorDiagnostic(d?.error || '', 120) : String(d?.error || ''));

    if (kind === 'context_overflow' || d?.exceeded) {
      const sLimit = d?.serviceLimit || ec?.serviceLimit;
      const limStatus = sLimit ? t('diag.ctx.statusLim', { lim: short(sLimit) }) : '';
      const limTakeaway = sLimit ? t('diag.ctx.statusLim', { lim: fmt(sLimit) }) : '';
      return {
        kind: 'context_overflow',
        badgeText: t('diag.ctx.badge'),
        amountText: t('diag.ctx.amount'),
        keyBadgeText: t('diag.ctx.keyBadge'),
        pillClass: 'key-pill pill-danger',
        diagTone: 'danger',
        hoverExtra: t('diag.ctx.hover'),
        tipTitle: t('diag.ctx.tipTitle'),
        tipPct: t('diag.ctx.tipPct'),
        tipDetail: sLimit ? t('diag.ctx.tipDetailLim', { lim: fmtBubbleToken(sLimit) }) : t('diag.ctx.tipDetailDef'),
        statusText: t('diag.ctx.status', { lim: limStatus }),
        keyTakeaway: t('diag.ctx.takeaway', { lim: limTakeaway }),
        suggestion: ec?.suggestion || null,
        retryAfterSec: null,
        nextRetryText: null,
        resetTimeZh: null,
        isError: true,
        isOverflow: true
      };
    }

    if (kind === 'quota_exhausted') {
      const pool = ec?.modelOrPool || d?.model || t('diag.quota.defPool');
      const resetStr = ec?.resetTimeZh ? t('diag.quota.reset', { time: ec.resetTimeZh }) : '';
      return {
        kind: 'quota_exhausted',
        badgeText: t('diag.quota.badge'),
        amountText: t('diag.quota.amount'),
        keyBadgeText: t('diag.quota.badge'),
        pillClass: 'key-pill pill-danger',
        diagTone: 'danger',
        hoverExtra: t('diag.quota.hover'),
        tipTitle: t('diag.quota.tipTitle'),
        tipPct: t('diag.quota.tipPct'),
        tipDetail: t('diag.quota.tipDetail', { pool, reset: resetStr }),
        statusText: t('diag.quota.status', { pool, reset: resetStr }),
        keyTakeaway: t('diag.quota.takeaway', { pool, reset: resetStr }),
        suggestion: ec?.suggestion || null,
        retryAfterSec: null,
        nextRetryText: null,
        resetTimeZh: ec?.resetTimeZh || null,
        isError: true,
        isOverflow: false
      };
    }

    if (kind === 'rate_limited_temp' || kind === 'rate_limited') {
      const hasRemain = typeof ec?.remainingFraction === 'number' && ec.remainingFraction > 0.0001;
      const pctStr = hasRemain
        ? (typeof formatQuotaPercentText === 'function' ? formatQuotaPercentText(ec.remainingFraction) : `${Math.round(ec.remainingFraction * 100)}%`)
        : '';
      const remain = hasRemain ? t('diag.rateTemp.remain', { pct: pctStr }) : '';
      const retry = ec?.retryAfterSec > 0
        ? (ec?.nextRetryText ? t('diag.rateTemp.retryAt', { sec: ec.retryAfterSec, time: ec.nextRetryText }) : t('diag.rateTemp.retrySec', { sec: ec.retryAfterSec }))
        : '';
      return {
        kind: 'rate_limited_temp',
        badgeText: t('diag.rateTemp.badge'),
        amountText: t('diag.rateTemp.amount'),
        keyBadgeText: t('diag.rateTemp.badge'),
        pillClass: 'key-pill pill-warn',
        diagTone: 'warn',
        hoverExtra: t('diag.rateTemp.hover'),
        tipTitle: t('diag.rateTemp.tipTitle'),
        tipPct: t('diag.rateTemp.tipPct'),
        tipDetail: t('diag.rateTemp.tipDetail', { remain, retry }),
        statusText: t('diag.rateTemp.status', { remain, retry }),
        keyTakeaway: t('diag.rateTemp.takeaway', { remain, retry }),
        suggestion: ec?.suggestion || null,
        retryAfterSec: ec?.retryAfterSec ?? null,
        nextRetryText: ec?.nextRetryText || null,
        resetTimeZh: null,
        isError: true,
        isOverflow: false
      };
    }

    if (kind === 'upstream_stall_timeout') {
      const diagVal = cleanDiag || t('diag.net.defDiag');
      return {
        kind: 'upstream_stall_timeout',
        badgeText: t('diag.upstream.badge'),
        amountText: t('diag.upstream.amount'),
        keyBadgeText: t('diag.upstream.amount'),
        pillClass: 'key-pill pill-warn',
        diagTone: 'warn',
        hoverExtra: t('diag.upstream.hover'),
        tipTitle: t('diag.upstream.tipTitle'),
        tipPct: t('diag.upstream.tipPct'),
        tipDetail: t('diag.upstream.tipDetail', { diag: diagVal }),
        statusText: t('diag.upstream.status', { diag: diagVal }),
        keyTakeaway: t('diag.upstream.takeaway', { diag: diagVal }),
        suggestion: ec?.suggestion || null,
        retryAfterSec: ec?.retryAfterSec ?? null,
        nextRetryText: ec?.nextRetryText || null,
        resetTimeZh: null,
        isError: true,
        isOverflow: false
      };
    }

    if (kind === 'auth_error') {
      return {
        kind: 'auth_error',
        badgeText: t('diag.auth.badge'),
        amountText: t('diag.auth.amount'),
        keyBadgeText: t('diag.auth.keyBadge'),
        pillClass: 'key-pill pill-danger',
        diagTone: 'danger',
        hoverExtra: t('diag.auth.hover'),
        tipTitle: t('diag.auth.tipTitle'),
        tipPct: t('diag.auth.tipPct'),
        tipDetail: t('diag.auth.tipDetail'),
        statusText: t('diag.auth.status'),
        keyTakeaway: t('diag.auth.takeaway'),
        suggestion: ec?.suggestion || null,
        retryAfterSec: null,
        nextRetryText: null,
        resetTimeZh: null,
        isError: true,
        isOverflow: false
      };
    }

    if (kind === 'canceled') {
      return {
        kind: 'canceled',
        badgeText: t('diag.cancel.badge'),
        amountText: t('diag.cancel.amount'),
        keyBadgeText: t('diag.cancel.badge'),
        pillClass: 'key-pill pill-muted',
        diagTone: 'muted',
        hoverExtra: t('diag.cancel.hover'),
        tipTitle: t('diag.cancel.tipTitle'),
        tipPct: t('diag.cancel.tipPct'),
        tipDetail: t('diag.cancel.tipDetail'),
        statusText: t('diag.cancel.status'),
        keyTakeaway: t('diag.cancel.takeaway'),
        suggestion: null,
        retryAfterSec: null,
        nextRetryText: null,
        resetTimeZh: null,
        isError: false,
        isOverflow: false
      };
    }

    if (kind === 'network_or_unknown' || kind === 'network_error' || kind === 'service_unavailable' || kind === 'unknown' || d?.network || d?.error) {
      if (subKind === 'network' || kind === 'network_error' || d?.network) {
        const diagVal = cleanDiag || t('diag.net.defDiag');
        return {
          kind: 'network_or_unknown',
          subKind: 'network',
          badgeText: t('diag.net.badge'),
          amountText: t('diag.net.amount'),
          keyBadgeText: t('diag.net.amount'),
          pillClass: 'key-pill pill-danger',
          diagTone: 'danger',
          hoverExtra: t('diag.net.hover'),
          tipTitle: t('diag.net.tipTitle'),
          tipPct: t('diag.net.tipPct'),
          tipDetail: t('diag.net.tipDetail', { diag: diagVal }),
          statusText: t('diag.net.status', { diag: diagVal }),
          keyTakeaway: t('diag.net.takeaway', { diag: diagVal }),
          suggestion: ec?.suggestion || null,
          retryAfterSec: ec?.retryAfterSec ?? null,
          nextRetryText: ec?.nextRetryText || null,
          resetTimeZh: null,
          isError: true,
          isOverflow: false
        };
      }
      if (subKind === 'service_unavailable' || kind === 'service_unavailable') {
        return {
          kind: 'network_or_unknown',
          subKind: 'service_unavailable',
          badgeText: t('diag.svc.badge'),
          amountText: t('diag.svc.amount'),
          keyBadgeText: t('diag.svc.amount'),
          pillClass: 'key-pill pill-warn',
          diagTone: 'warn',
          hoverExtra: t('diag.svc.hover'),
          tipTitle: t('diag.svc.tipTitle'),
          tipPct: t('diag.svc.tipPct'),
          tipDetail: t('diag.svc.tipDetail'),
          statusText: t('diag.svc.status'),
          keyTakeaway: t('diag.svc.takeaway'),
          suggestion: ec?.suggestion || null,
          retryAfterSec: ec?.retryAfterSec ?? null,
          nextRetryText: ec?.nextRetryText || null,
          resetTimeZh: null,
          isError: true,
          isOverflow: false
        };
      }
      const diagVal = cleanDiag || String(d?.error || '');
      return {
        kind: 'network_or_unknown',
        subKind: 'unknown',
        badgeText: t('diag.unknown.badge'),
        amountText: t('diag.unknown.amount'),
        keyBadgeText: t('diag.unknown.keyBadge'),
        pillClass: 'key-pill pill-danger',
        diagTone: 'danger',
        hoverExtra: t('diag.unknown.hover'),
        tipTitle: t('diag.unknown.tipTitle'),
        tipPct: t('diag.unknown.tipPct'),
        tipDetail: t('diag.unknown.tipDetail', { diag: diagVal }),
        statusText: t('diag.unknown.status', { diag: diagVal }),
        keyTakeaway: t('diag.unknown.takeaway', { diag: diagVal }),
        suggestion: ec?.suggestion || null,
        retryAfterSec: ec?.retryAfterSec ?? null,
        nextRetryText: ec?.nextRetryText || null,
        resetTimeZh: null,
        isError: true,
        isOverflow: false
      };
    }

    return {
      kind: 'none',
      badgeText: '',
      amountText: '',
      keyBadgeText: '',
      pillClass: 'key-pill pill-good',
      diagTone: 'muted',
      hoverExtra: '',
      tipTitle: '',
      tipPct: '',
      tipDetail: '',
      statusText: '',
      keyTakeaway: '',
      suggestion: null,
      retryAfterSec: null,
      nextRetryText: null,
      resetTimeZh: null,
      isError: false,
      isOverflow: false
    };
  }

  function resolveCurrentSessionRuntimeStatus(nowMs = Date.now()) {
    if (typeof evaluateSessionRuntimeStatus !== 'function') return null;
    if (state.runtimeStatusOverrideForTest && typeof state.runtimeStatusOverrideForTest === 'object') {
      return evaluateSessionRuntimeStatus(state.runtimeStatusOverrideForTest, currentPanelLanguage);
    }
    const d = state.latest || null;
    const turnTiming = state.scan?.turnTiming || null;
    const cascadeStatus = state.scan?.cascadeStatus || null;
    const latestRec = typeof resolveLatestSessionCallRecord === 'function' ? resolveLatestSessionCallRecord() : null;
    const isPendingHere = Boolean(state.livePendingRequest && state.route && state.livePendingRequest.cascadeId === state.route && state.livePendingRequest.stage === 'dispatched');
    const pendingDispMs = isPendingHere ? Number(state.livePendingRequest.dispatchedAtMs || state.livePendingRequest.startedAtMs || 0) : 0;
    const firstTokenWaitSec = isPendingHere && pendingDispMs > 0
      ? Math.max(0, (nowMs - pendingDispMs) / 1000)
      : (turnTiming?.inFlightTtftSec ?? null);

    const latestIsFinal = Boolean(latestRec && latestRec.status === 'final');
    const isStreamingActive = Boolean(
      !latestIsFinal && (
        (latestRec && latestRec.status === 'streaming')
        || (state.liveSpeed && state.liveSpeed.routeId === state.route && state.liveSpeed.isActivelyStreaming)
      )
    );
    const streamIdleSec = (isStreamingActive && state.liveSpeed && state.liveSpeed.routeId === state.route && state.liveSpeed.lastProgressAtMs > 0)
      ? Math.max(0, (nowMs - state.liveSpeed.lastProgressAtMs) / 1000)
      : null;

    const isCanceledErr = Boolean(d?.status === 'canceled' || d?.errorClassification?.kind === 'canceled');
    const isCompactingHere = Boolean(state.compacting && state.compacting.cascadeId === state.route);
    return evaluateSessionRuntimeStatus({
      lastError: d?.error || '',
      errorClassification: d?.errorClassification || null,
      isUserCanceled: isCanceledErr,
      currentModel: d?.model || '',
      cascadeModelConfigs: state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [],
      isCompacting: isCompactingHere,
      isStreaming: isStreamingActive,
      streamIdleSec,
      streamElapsedSec: latestRec?.streamingSec ?? d?.speed?.streamingSec ?? null,
      isWaitingFirstToken: isPendingHere || Boolean(turnTiming?.isRunning && turnTiming?.inFlightTtftSec != null && !isStreamingActive && turnTiming?.activeToolStartMs == null),
      firstTokenWaitSec,
      turnTiming,
      cascadeStatus,
      nowMs
    }, currentPanelLanguage);
  }

  function renderRuntimeDiagnosticsBanner(disp, runtimeStatus) {
    const bar = el('ctx-runtime-diag-bar');
    const badgeEl = el('ctx-runtime-diag-badge');
    const titleEl = el('ctx-runtime-diag-title');
    const retryEl = el('ctx-runtime-diag-retry');
    const detailEl = el('ctx-runtime-diag-detail');
    const hintEl = el('ctx-runtime-diag-hint');
    const bSpeed = el('badge-speed');

    state.lastRuntimeStatus = runtimeStatus || null;
    const phase = runtimeStatus?.phase || 'idle';
    if (bSpeed) {
      if (phase && phase !== 'idle' && phase !== 'error') {
        bSpeed.setAttribute?.('data-runtime-phase', phase);
      } else {
        bSpeed.removeAttribute?.('data-runtime-phase');
      }
      if (phase === 'suspected_stall' && runtimeStatus?.label) {
        const stallTip = [runtimeStatus.label, runtimeStatus.detail, runtimeStatus.suggestion].filter(Boolean).join(' · ');
        bSpeed.title = stallTip;
        bSpeed.setAttribute?.('aria-label', stallTip);
      }
    }

    if (!bar) return;

    const hasError = Boolean(disp && disp.isError);
    const hasActiveStage = Boolean(
      runtimeStatus
      && ['waiting_first_token', 'streaming', 'tool_running', 'waiting_approval', 'suspected_stall', 'retrying', 'reconnecting'].includes(phase)
    );

    if (!state.route || (!hasError && !hasActiveStage)) {
      bar.hidden = true;
      bar.setAttribute?.('data-diag-tone', 'muted');
      bar.removeAttribute?.('data-diag-kind');
      bar.removeAttribute?.('data-runtime-phase');
      return;
    }

    bar.hidden = false;
    if (hasError) {
      const tone = disp.diagTone || 'danger';
      bar.setAttribute?.('data-diag-tone', tone);
      bar.setAttribute?.('data-diag-kind', disp.kind || 'network_or_unknown');
      bar.setAttribute?.('data-runtime-phase', 'error');
      if (badgeEl) {
        badgeEl.className = disp.pillClass || 'key-pill pill-danger';
        badgeEl.textContent = disp.badgeText || disp.keyBadgeText || '';
      }
      if (titleEl) titleEl.textContent = disp.amountText || disp.badgeText || '';
      if (retryEl) {
        if (disp.nextRetryText) {
          retryEl.hidden = false;
          retryEl.textContent = t('runtime.diag.nextRetry', { time: disp.nextRetryText });
        } else if (disp.retryAfterSec > 0) {
          retryEl.hidden = false;
          retryEl.textContent = t('runtime.diag.retryIn', { sec: disp.retryAfterSec });
        } else if (disp.resetTimeZh) {
          retryEl.hidden = false;
          retryEl.textContent = t('runtime.diag.resetAt', { time: disp.resetTimeZh });
        } else {
          retryEl.hidden = true;
          retryEl.textContent = '';
        }
      }
      if (detailEl) detailEl.textContent = disp.statusText || disp.tipDetail || '';
      if (hintEl) {
        const hintText = disp.suggestion || '';
        hintEl.hidden = !hintText;
        hintEl.textContent = hintText;
      }
      return;
    }

    const isStall = phase === 'suspected_stall';
    const isWarn = isStall || runtimeStatus.state === 'slow';
    bar.setAttribute?.('data-diag-tone', isWarn ? 'warn' : 'info');
    bar.removeAttribute?.('data-diag-kind');
    bar.setAttribute?.('data-runtime-phase', phase);
    if (badgeEl) {
      badgeEl.className = isWarn ? 'key-pill pill-warn' : 'key-pill pill-muted';
      badgeEl.textContent = runtimeStatus.shortLabel || runtimeStatus.label || '';
    }
    if (titleEl) titleEl.textContent = runtimeStatus.label || '';
    if (retryEl) {
      if (runtimeStatus.nextRetryText) {
        retryEl.hidden = false;
        retryEl.textContent = t('runtime.diag.nextRetry', { time: runtimeStatus.nextRetryText });
      } else if (runtimeStatus.retryAfterSec > 0) {
        retryEl.hidden = false;
        retryEl.textContent = t('runtime.diag.retryIn', { sec: runtimeStatus.retryAfterSec });
      } else {
        retryEl.hidden = true;
        retryEl.textContent = '';
      }
    }
    if (detailEl) detailEl.textContent = runtimeStatus.detail || '';
    if (hintEl) {
      const hintText = runtimeStatus.suggestion || (isStall ? t('runtime.diag.passiveNote') : '');
      hintEl.hidden = !hintText;
      hintEl.textContent = hintText;
    }
  }

  function updateRingAndBubble(d, session, pct, danger, stale, incomplete, dispArg, isCompactingNow) {
    const ringFill = el('ring-fill');
    const tipTitle = el('ctx-tip-title');
    const tipPct = el('ctx-tip-pct');
    const tipDetail = el('ctx-tip-detail');

    // 区分常态颜色与高占用告警状态
    let occupancy = 'normal';
    if (danger || (pct != null && pct >= 90)) {
      occupancy = 'danger';
    } else if ((pct != null && pct >= 75) || stale) {
      occupancy = 'warn';
    }
    host.setAttribute('data-occupancy', occupancy);

    // 1. 圆环进度与未知容量状态表达（未知容量绝不画成 0% 或 100%）
    if (ringFill) {
      if (d?.exceeded) {
        ringFill.setAttribute('data-ring-state', 'exceeded');
        ringFill.setAttribute('stroke-dasharray', `${RING_CIRCUMFERENCE.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}`);
        ringFill.style.opacity = '1';
      } else if (pct != null) {
        ringFill.setAttribute('data-ring-state', 'determinate');
        if (pct <= 0) {
          ringFill.setAttribute('stroke-dasharray', `0 ${RING_CIRCUMFERENCE.toFixed(2)}`);
          ringFill.style.opacity = '0';
        } else {
          const arcLen = Math.max(1.8, (Math.min(100, pct) / 100) * RING_CIRCUMFERENCE);
          ringFill.setAttribute('stroke-dasharray', `${arcLen.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}`);
          ringFill.style.opacity = '1';
        }
      } else {
        // 容量未知 / 仅估算 / 尚未就绪：使用均匀虚线环段表示非确定比例，不画成 0% 空环或 100% 满环
        ringFill.setAttribute('data-ring-state', d?.estimated ? 'estimated' : 'unknown');
        ringFill.setAttribute('stroke-dasharray', '3.2 4.97');
        ringFill.style.opacity = '0.55';
      }
    }

    // 同步悬浮圆球实时状态机与进度环


    // 2. 悬停信息气泡三层文案（标题 — 使用比例 — 用量与容量）
    if (!tipTitle || !tipPct || !tipDetail) return;

    const disp = dispArg || resolveDiagnosticsDisplayStatus(d, session);
    if (disp.isError || disp.kind === 'canceled') {
      tipTitle.textContent = disp.tipTitle;
      tipPct.textContent = disp.tipPct;
      tipDetail.textContent = disp.tipDetail;
    } else if (isCompactingNow) {
      tipTitle.textContent = t('tip.title.compacting');
      tipPct.textContent = t('tip.pct.compacting');
      if (d?.actual != null && d?.budget) {
        tipDetail.textContent = t('tip.detail.usedOfBudget', { used: fmtBubbleToken(d.actual), budget: fmtBubbleToken(d.budget), inc: '' });
      } else if (d?.compacted && d?.postCompactEstimate != null && d?.budget) {
        tipDetail.textContent = t('tip.detail.compacted', { used: fmtBubbleToken(d.postCompactEstimate), budget: fmtBubbleToken(d.budget) });
      } else {
        tipDetail.textContent = t('tip.detail.waitBg');
      }
    } else if (stale && d?.actual != null && d?.budget) {
      const usedRound = Math.min(100, Math.max(0, Math.round((d.actual / d.budget) * 100)));
      const remRound = Math.max(0, 100 - usedRound);
      tipTitle.textContent = t('tip.title.stale');
      tipPct.textContent = t('tip.pct.staleVal', { used: usedRound, rem: remRound });
      tipDetail.textContent = t('tip.detail.usedOfBudget', { used: fmtBubbleToken(d.actual), budget: fmtBubbleToken(d.budget), inc: '' });
    } else if (stale) {
      tipTitle.textContent = t('tip.title.stale');
      tipPct.textContent = t('tip.pct.staleUnknown');
      tipDetail.textContent = session?.total
        ? t('tip.detail.sessionEst', { low: fmtBubbleToken(session.total.low), high: fmtBubbleToken(session.total.high) })
        : t('tip.detail.waitBg');
    } else if (d?.compacted && d?.postCompactEstimate != null && d?.budget) {
      const rawPct = pct != null ? pct : (d.postCompactEstimate / d.budget) * 100;
      const usedRound = rawPct > 0 && rawPct < 1 ? 1 : Math.min(100, Math.max(0, Math.round(rawPct)));
      const remRound = Math.max(0, 100 - usedRound);
      tipTitle.textContent = t('tip.title.compacted');
      tipPct.textContent = t('tip.pct.compacted', { used: usedRound, rem: remRound });
      tipDetail.textContent = t('tip.detail.compacted', {
        used: fmtBubbleToken(d.postCompactEstimate),
        budget: fmtBubbleToken(d.budget)
      });
    } else if (d?.compacted && d?.postCompactEstimate != null && !d?.budget) {
      tipTitle.textContent = t('tip.title.compacted');
      tipPct.textContent = t('tip.pct.noBudget');
      tipDetail.textContent = t('tip.detail.compactedNoBudget', { used: fmtBubbleToken(d.postCompactEstimate) });
    } else if (d?.actual != null && d?.budget) {
      const rawPct = pct != null ? pct : (d.actual / d.budget) * 100;
      const usedRound = rawPct > 0 && rawPct < 1 ? 1 : Math.min(100, Math.max(0, Math.round(rawPct)));
      const remRound = Math.max(0, 100 - usedRound);
      if (rawPct >= 90) {
        tipTitle.textContent = t('tip.title.high90');
        tipPct.textContent = t('tip.pct.high90', { used: usedRound, rem: remRound });
      } else if (rawPct >= 75) {
        tipTitle.textContent = t('tip.title.high75');
        tipPct.textContent = t('tip.pct.high75', { used: usedRound, rem: remRound });
      } else {
        tipTitle.textContent = t('tip.title.normal');
        tipPct.textContent = t('tip.pct.normal', { used: usedRound, rem: remRound });
      }
      tipDetail.textContent = t('tip.detail.usedOfBudget', {
        used: fmtBubbleToken(d.actual),
        budget: fmtBubbleToken(d.budget),
        inc: incomplete ? t('tip.detail.incSuffix') : ''
      });
    } else if (d?.actual != null && !d?.budget) {
      tipTitle.textContent = t('tip.title.normal');
      tipPct.textContent = t('tip.pct.noBudget');
      tipDetail.textContent = t('tip.detail.usedNoBudget', { used: fmtBubbleToken(d.actual) });
    } else if (d?.estimated || d?.estimate != null) {
      tipTitle.textContent = t('tip.title.est');
      tipPct.textContent = t('tip.pct.estOnly');
      const budgetPart = d.budget ? t('tip.detail.estBudgetPart', { budget: fmtBubbleToken(d.budget) }) : t('tip.detail.estNoBudgetPart');
      tipDetail.textContent = t('tip.detail.estUsed', { used: fmtBubbleToken(d.estimate), budget: budgetPart });
    } else if (session?.total) {
      tipTitle.textContent = t('tip.title.est');
      tipPct.textContent = t('tip.pct.waitStats');
      tipDetail.textContent = t('tip.detail.sessionCum', { low: fmtBubbleToken(session.total.low), high: fmtBubbleToken(session.total.high) });
    } else {
      tipTitle.textContent = t('tip.title.normal');
      tipPct.textContent = t('tip.pct.notReady');
      tipDetail.textContent = t('tip.detail.readingSession');
    }

    if (state.tooltipOpen) positionContextTooltip();
  }

  function stopLiveWaitTickTimer() {
    if (state.liveWaitTickTimer) {
      clearInterval(state.liveWaitTickTimer);
      state.liveWaitTickTimer = null;
    }
  }

  function clearLivePendingRequestWait() {
    state.livePendingRequest = null;
    stopLiveWaitTickTimer();

  }
  earlyDisposeHooks.push(clearLivePendingRequestWait);

  function resolveSpeedEvaluationInput() {
    if (state.speedOverrideForTest && typeof state.speedOverrideForTest === 'object') {
      return state.speedOverrideForTest;
    }
    const isRemoteSession = Boolean(
      state.scan?.session?.isRemote === true ||
      state.latest?.isRemote === true ||
      state.latest?.status === 'remote_unavailable' ||
      /remote|cloud/i.test(String(state.scan?.session?.locationKind || ''))
    );
    const hasLocalSpeedData = Boolean(
      state.latest?.speed?.ttft != null ||
      state.latest?.speed?.duration != null ||
      state.latest?.speed?.streamingTps != null ||
      state.latest?.speed?.tps != null ||
      (resolveLatestSessionCallRecord() && (
        resolveLatestSessionCallRecord().ttftSec != null ||
        resolveLatestSessionCallRecord().durationSec != null ||
        resolveLatestSessionCallRecord().outputTokens > 0
      ))
    );
    if (isRemoteSession && !hasLocalSpeedData) {
      if (state.livePendingRequest && state.route && state.livePendingRequest.cascadeId === state.route) {
        state.livePendingRequest = null;
        stopLiveWaitTickTimer();
      }
      return {
        phase: 'remote_unavailable',
        status: 'remote_unavailable',
        outcomeStatus: 'remote_unavailable',
        isRemote: true
      };
    }
    if (state.livePendingRequest && state.route && state.livePendingRequest.cascadeId === state.route) {
      if (state.livePendingRequest.stage === 'queued') {
        return {
          phase: 'queued',
          status: 'queued',
          outcomeStatus: 'queued',
          elapsedSec: null
        };
      }
      const refDisp = Number(state.livePendingRequest.dispatchedAtMs || state.livePendingRequest.startedAtMs || 0);
      const elapsedSec = refDisp > 0 ? Math.max(0, (Date.now() - refDisp) / 1000) : 0;
      return {
        phase: 'waiting',
        status: 'waiting',
        elapsedSec
      };
    }
    const d = state.latest;
    if (!d) return { phase: 'idle', status: 'idle' };
    const latestRec = resolveLatestSessionCallRecord();
    const sameActiveCall = latestRec && (!d.speed || !latestRec.outputTokens || Math.abs(Number(latestRec.outputTokens) - Number(d.speed?.outputTokens || 0)) <= 50 || latestRec.status === 'streaming');
    const trackedSamples = (latestRec && state.streamSampleTracker?.byCallId?.get?.(latestRec.callId)) || null;

    if (d.status === 'canceled' || d.errorClassification?.kind === 'canceled') {
      return {
        phase: 'canceled',
        status: 'canceled',
        outcomeStatus: 'canceled',
        ttftSec: d.speed?.ttft ?? null,
        totalDurationSec: d.speed?.duration ?? null,
        outputTokens: d.speed?.outputTokens ?? null,
        error: d.error || ''
      };
    }
    if (d.exceeded || d.network || d.upstreamTimeout || d.error || ['failed', 'quota_exhausted', 'rate_limited', 'rate_limited_temp', 'upstream_stall_timeout', 'network_or_unknown', 'auth_error', 'service_unavailable'].includes(d.status)) {
      return {
        phase: 'failed',
        status: d.status || 'failed',
        outcomeStatus: d.status || 'failed',
        ttftSec: d.speed?.ttft ?? null,
        totalDurationSec: d.speed?.duration ?? null,
        outputTokens: d.speed?.outputTokens ?? null,
        error: d.error || ''
      };
    }
    if (latestRec && latestRec.status === 'streaming' && latestRec.outputTokens > 0) {
      return {
        phase: 'streaming',
        status: 'streaming',
        ttftSec: latestRec.ttftSec ?? d.speed?.ttft ?? null,
        streamingSec: latestRec.streamingSec ?? d.speed?.streamingSec ?? trackedSamples?.elapsedStreamSec ?? null,
        totalDurationSec: latestRec.durationSec ?? d.speed?.duration ?? null,
        streamSpeed: latestRec.streamingTps ?? d.speed?.streamingTps ?? null,
        overallTps: latestRec.tps ?? d.speed?.tps ?? null,
        outputTokens: latestRec.outputTokens ?? d.speed?.outputTokens ?? 0,
        totalInputTokens: latestRec.totalInputTokens ?? d.input ?? null,
        chunkCount: trackedSamples?.chunks ?? latestRec.chunkCount ?? null,
        chunkIntervalsMs: trackedSamples?.intervalsMs ?? latestRec.chunkIntervalsMs ?? null
      };
    }
    if (d.speed) {
      return {
        phase: 'final',
        status: 'final',
        ttftSec: d.speed.ttft ?? null,
        streamingSec: d.speed.streamingSec ?? null,
        totalDurationSec: d.speed.duration ?? null,
        streamSpeed: d.speed.streamingTps ?? d.speed.streamSpeed ?? null,
        overallTps: d.speed.tps ?? null,
        outputTokens: d.speed.outputTokens ?? null,
        totalInputTokens: d.speed.totalInputTokens ?? d.input ?? null,
        chunkCount: (sameActiveCall && trackedSamples?.chunks) || (sameActiveCall && latestRec?.chunkCount) || null,
        chunkIntervalsMs: (sameActiveCall && trackedSamples?.intervalsMs) || (sameActiveCall && latestRec?.chunkIntervalsMs) || null
      };
    }
    if (latestRec && (latestRec.ttftSec != null || latestRec.durationSec != null || latestRec.outputTokens > 0)) {
      return {
        phase: latestRec.status === 'streaming' ? 'streaming' : 'final',
        status: latestRec.status,
        ttftSec: latestRec.ttftSec ?? null,
        streamingSec: latestRec.streamingSec ?? null,
        totalDurationSec: latestRec.durationSec ?? null,
        streamSpeed: latestRec.streamingTps ?? null,
        overallTps: latestRec.tps ?? null,
        outputTokens: latestRec.outputTokens ?? null,
        totalInputTokens: latestRec.totalInputTokens ?? null,
        chunkCount: trackedSamples?.chunks ?? latestRec.chunkCount ?? null,
        chunkIntervalsMs: trackedSamples?.intervalsMs ?? latestRec.chunkIntervalsMs ?? null
      };
    }
    return { phase: 'idle', status: 'idle' };
  }

  function updateLiveSpeedTracker(routeId, row, summary, callInfo) {
    if (!routeId || !row || !summary?.speed) {
      state.liveSpeed = null;
      return { isActivelyStreaming: false };
    }
    const cm = row.chatModel || {};
    const sp = summary.speed;
    const callKey = callInfo?.callId || cm.usage?.responseId || String(row.stepIndices?.[0] ?? row.stepIndex ?? 'latest');
    const curOut = Number(sp.outputTokens || 0);
    const curStreamSec = sp.streamingSec != null ? Number(sp.streamingSec) : null;
    const explicitStreaming = Boolean(row.isStreaming === true || row.status === 'streaming');
    const explicitFinal = Boolean(row.status === 'final' || row.status === 'completed' || cm.finishReason || row.finishReason || row.done === true);

    const prev = state.liveSpeed && state.liveSpeed.routeId === routeId && state.liveSpeed.callKey === callKey
      ? state.liveSpeed
      : null;
    const dOut = prev ? (curOut - prev.prevOut) : 0;
    const dStream = (prev && curStreamSec != null && prev.prevStreamSec != null) ? (curStreamSec - prev.prevStreamSec) : 0;
    const hasOutputProgress = dOut > 0;
    const hasStreamStarted = Boolean(prev && !(prev.prevStreamSec > 0) && curStreamSec != null && curStreamSec > 0);
    const isGrowing = hasOutputProgress || dStream > 0;

    let emaTps = prev ? prev.emaTps : null;
    if (sp.phase === 'warming') {
      emaTps = null;
    } else if (!explicitFinal && isGrowing && dStream >= 0.25 && dOut >= 4) {
      const instTps = dOut / dStream;
      const anchor = sp.streamingTps || emaTps || instTps;
      const clamped = anchor > 0 ? Math.min(Math.max(instTps, anchor * 0.35), anchor * 2.5) : instTps;
      const base = emaTps ?? sp.streamingTps ?? clamped;
      emaTps = Number((base * 0.55 + clamped * 0.45).toFixed(1));
    } else if (explicitFinal || (!explicitStreaming && prev && !isGrowing)) {
      emaTps = null;
    }

    const nowMs = Date.now();
    const isActivelyStreaming = Boolean(
      !explicitFinal && (explicitStreaming || sp.phase === 'warming' || isGrowing)
    );
    // 仅当 outputTokens 真实增长（或首次进入流式阶段）时刷新进展时间戳，避免流停滞期间仅靠 streamingSec 计时刷新掩盖 suspected_stall
    state.liveSpeed = {
      routeId,
      callKey,
      prevOut: curOut,
      prevStreamSec: curStreamSec,
      emaTps,
      isActivelyStreaming,
      lastProgressAtMs: (!prev || hasOutputProgress || hasStreamStarted || !isActivelyStreaming) ? nowMs : (prev.lastProgressAtMs || nowMs)
    };
    return { isActivelyStreaming };
  }

  function applyElv91PillTone(badgeEl, evalRes) {
    if (!badgeEl || !evalRes?.badge) return;
    const sev = evalRes.badge.severity || 'neutral';
    const cls = (sev === 'good' || sev === 'fast' || sev === 'rapid' || sev === 'epic')
      ? 'pill-good'
      : (sev === 'warn' ? 'pill-warn' : ((sev === 'danger' || sev === 'critical') ? 'pill-danger' : 'pill-muted'));
    badgeEl.className = `key-pill ${cls}`;
    badgeEl.style.color = evalRes.badge.color || '';
    badgeEl.textContent = `${evalRes.badge.glyph ? evalRes.badge.glyph + ' ' : ''}${evalRes.badge.text}`;
  }

  function collectSessionCallsForSpeed() {
    const merged = new Map();
    const addList = (arr) => {
      if (!Array.isArray(arr)) return;
      for (const c of arr) {
        if (!c || typeof c !== 'object') continue;
        const k = c.callId || `__anon_${merged.size}`;
        const prev = merged.get(k);
        merged.set(k, prev ? { ...prev, ...c } : c);
      }
    };
    addList(state.scan?.recentGeneratorCalls);
    if (state.scan?.latestCallRecord) addList([state.scan.latestCallRecord]);
    addList(state.sessionCalls);
    return Array.from(merged.values());
  }

  function getSessionAverageSpeed(evalRes = null) {
    if (typeof summarizeSessionSpeed !== 'function') return null;
    const isMock = Boolean(state.speedOverrideForTest && typeof state.speedOverrideForTest === 'object');
    const sp = state.latest?.speed || null;
    const fb = evalRes && (evalRes.streamSpeed != null || evalRes.overallTps != null)
      ? {
        streamSpeed: evalRes.streamSpeed,
        overallTps: evalRes.overallTps,
        outputTokens: evalRes.outputTokens,
        totalDurationSec: sp?.duration ?? null,
        streamingSec: sp?.streamingSec ?? null,
        isSampleSparse: Boolean(evalRes.isSampleSparse)
      }
      : sp;
    const calls = isMock ? [] : collectSessionCallsForSpeed();
    return summarizeSessionSpeed(calls, fb);
  }

  function updateSpeedBadgeHoverTitle(evalRes, avgSp) {
    const speedBadge = el('badge-speed');
    if (!speedBadge) return;
    const sp = state.latest?.speed || null;
    if (avgSp?.avgTps != null) {
      const latestStream = evalRes?.streamSpeed ?? sp?.streamingTps ?? null;
      const latestOverall = evalRes?.overallTps ?? sp?.tps ?? null;
      const latestPrimary = latestStream ?? latestOverall;
      const latestPart = latestPrimary != null
        ? t('badge.speedLatestPart', {
          tps: latestOverall ?? latestPrimary,
          streaming: latestStream ? t('badge.speedStreamingPart', { tps: latestStream }) : '',
          duration: sp?.duration || evalRes?.durationFormatted || '—',
          ttft: sp?.ttft || evalRes?.ttftFormatted || '—',
          streamSec: sp?.streamingSec || '—',
          output: fmt(evalRes?.outputTokens ?? sp?.outputTokens ?? 0)
        })
        : '';
      speedBadge.title = t('badge.speedTitleDetail', {
        avgTps: avgSp.avgTps,
        count: avgSp.count,
        totalOut: fmt(avgSp.totalOutputTokens),
        totalDur: avgSp.totalDurationSec ?? '—',
        latestPart
      });
    } else if (evalRes?.phase === 'waiting' || state.requestBusy) {
      speedBadge.title = t('badge.speedTitleWait');
    } else {
      speedBadge.title = t('badge.speedTitleIdle');
    }
  }

  function syncTimingDiagFoldUi() {
    const fold = el('ctx-timing-diag-fold');
    const btn = el('btn-ctx-timing-diag-toggle');
    const open = Boolean(state.timingDiagExpanded);
    state.speedBreakdownOpen = open;
    if (fold) fold.hidden = !open;
    if (btn) {
      btn.setAttribute?.('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? t('session.timing.diagToggleClose') : t('session.timing.diagToggleOpen');
    }
  }

  function renderSpeedExperienceInPlace(evalRes) {
    if (!evalRes) return;
    syncTimingDiagFoldUi();
    const isEn = currentPanelLanguage === 'en';
    const isTw = currentPanelLanguage === 'zh-TW';
    const activeColor = evalRes.badge?.color || '';
    const avgSp = getSessionAverageSpeed(evalRes);

    const bSpeed = el('badge-speed');
    const speedAmount = el('speed-amount');
    const waitSvgWrap = el('badge-speed-wait-svg');
    const overflowSpeedVal = el('overflow-speed-val');
    const topBolt = el('badge-speed-icon');
    const cardBolt = el('speed-summary-bolt');
    if (topBolt) topBolt.style.color = activeColor;
    if (cardBolt) cardBolt.style.color = activeColor;

    const isCompact = state.layoutMode === 'compact';
    const shortSampleText = t('session.speed.shortSampleBadge');
    if (evalRes.phase === 'queued') {
      bSpeed?.setAttribute?.('data-speed-phase', 'queued');
      if (waitSvgWrap) waitSvgWrap.hidden = true;
      if (speedAmount) speedAmount.textContent = isCompact ? '…' : t('composer.runtime.reason.queued');
      if (overflowSpeedVal) overflowSpeedVal.textContent = t('composer.runtime.reason.queued');
      if (bSpeed) {
        bSpeed.title = evalRes.comment;
        bSpeed.setAttribute?.('aria-label', evalRes.comment);
      }
    } else if (evalRes.phase === 'waiting') {
      // ELV-93: 等待态顶栏纯 SVG 沙漏动效，去除每秒文字变化导致的横向抖动
      bSpeed?.setAttribute?.('data-speed-phase', 'waiting');
      if (waitSvgWrap) waitSvgWrap.hidden = false;
      if (speedAmount) speedAmount.textContent = '';
      if (overflowSpeedVal) overflowSpeedVal.textContent = `${evalRes.elapsedFormatted || '0s'}`;
      if (bSpeed) {
        const waitTip = t('badge.speedWaitTitle', { elapsed: evalRes.elapsedFormatted || '0s' });
        bSpeed.title = waitTip;
        bSpeed.setAttribute?.('aria-label', waitTip);
      }
    } else if (evalRes.phase === 'remote_unavailable') {
      bSpeed?.setAttribute?.('data-speed-phase', 'remote_unavailable');
      if (waitSvgWrap) waitSvgWrap.hidden = true;
      if (speedAmount) speedAmount.textContent = isCompact ? '—' : '— tok/s';
      if (overflowSpeedVal) overflowSpeedVal.textContent = '— tok/s';
      if (bSpeed) {
        bSpeed.title = evalRes.comment;
        bSpeed.setAttribute?.('aria-label', evalRes.comment);
      }
    } else {
      bSpeed?.removeAttribute?.('data-speed-phase');
      if (waitSvgWrap) waitSvgWrap.hidden = true;
      bSpeed?.setAttribute?.('aria-label', t('badge.speed.aria'));
      if (speedAmount) {
        if (evalRes.isSampleSparse) {
          speedAmount.textContent = shortSampleText;
          if (overflowSpeedVal) overflowSpeedVal.textContent = shortSampleText;
        } else if (avgSp?.avgTps != null) {
          speedAmount.textContent = isCompact ? `${avgSp.avgTps}` : `${avgSp.avgTps} tok/s`;
          if (overflowSpeedVal) overflowSpeedVal.textContent = `${avgSp.avgTps} tok/s`;
        } else if (evalRes.streamSpeed != null) {
          speedAmount.textContent = isCompact ? `${evalRes.streamSpeed}` : `${evalRes.streamSpeed} tok/s`;
          if (overflowSpeedVal) overflowSpeedVal.textContent = `${evalRes.streamSpeed} tok/s`;
        } else if (evalRes.overallTps != null) {
          speedAmount.textContent = isCompact ? `${evalRes.overallTps}` : `${evalRes.overallTps} tok/s`;
          if (overflowSpeedVal) overflowSpeedVal.textContent = `${evalRes.overallTps} tok/s`;
        } else {
          speedAmount.textContent = isCompact ? '--' : '-- tok/s';
          if (overflowSpeedVal) overflowSpeedVal.textContent = '-- tok/s';
        }
      }
      updateSpeedBadgeHoverTitle(evalRes, avgSp);
    }

    const spBadge = el('speed-badge');
    const spAvgVal = el('speed-avg-val');
    const spVal = el('speed-val');
    const spDur = el('speed-duration');
    const spTtft = el('speed-ttft');
    const spTokens = el('speed-tokens');
    const spSub = el('speed-sub-label');
    const spTakeaway = el('speed-takeaway');
    const spBreakdownDet = el('speed-breakdown-details');
    const spBreakdownGrid = el('speed-breakdown-grid');

    const spMockTag = el('speed-mock-tag');
    if (spMockTag) {
      spMockTag.hidden = !(state.speedOverrideForTest && typeof state.speedOverrideForTest === 'object');
      if (!spMockTag.hidden) spMockTag.textContent = t('session.speed.mockTag');
    }
    if (spBadge) applyElv91PillTone(spBadge, evalRes);
    if (spAvgVal) {
      if (avgSp?.avgTps != null) {
        spAvgVal.textContent = `${avgSp.avgTps} tok/s`;
        const overallPart = (avgSp.avgOverallTps != null && Math.abs(avgSp.avgOverallTps - avgSp.avgTps) >= 0.5)
          ? t('session.speed.avgOverallPart', { overallTps: avgSp.avgOverallTps })
          : '';
        spAvgVal.title = t('session.speed.avgTip', {
          avgTps: avgSp.avgTps,
          overallPart,
          count: avgSp.count,
          totalTok: fmt(avgSp.totalOutputTokens),
          totalDur: avgSp.totalDurationSec ?? '—'
        });
      } else {
        spAvgVal.textContent = '—';
        spAvgVal.title = '';
      }
    }
    if (spVal) {
      if (evalRes.phase === 'queued') {
        spVal.textContent = evalRes.shortTitle || t('composer.runtime.reason.queued');
      } else if (evalRes.phase === 'waiting') {
        spVal.textContent = isEn ? 'Waiting' : '等待首字';
      } else if (evalRes.phase === 'remote_unavailable') {
        spVal.textContent = evalRes.shortTitle || '—';
      } else if (evalRes.isSampleSparse) {
        spVal.textContent = shortSampleText;
      } else if (evalRes.streamSpeed != null) {
        spVal.textContent = `${evalRes.streamSpeed} tok/s`;
      } else if (evalRes.overallTps != null) {
        spVal.textContent = `${evalRes.overallTps} tok/s`;
      } else {
        spVal.textContent = '—';
      }
    }
    if (spDur) spDur.textContent = evalRes.durationFormatted || '—';
    if (spTtft) spTtft.textContent = evalRes.ttftFormatted || '—';
    if (spTokens) spTokens.textContent = evalRes.outputTokens != null ? `${fmt(evalRes.outputTokens)} tok` : '—';

    if (spSub) {
      if (evalRes.subLabel && evalRes.phase !== 'idle') {
        spSub.hidden = false;
        spSub.textContent = evalRes.subLabel;
      } else {
        spSub.hidden = true;
        spSub.textContent = '';
      }
    }
    if (spTakeaway) {
      const avgNote = (evalRes.phase === 'final' && evalRes.overallTps != null && (evalRes.isSampleSparse || (evalRes.streamSpeed != null && Math.abs(evalRes.overallTps - evalRes.streamSpeed) >= 5)))
        ? (isEn ? ` (Overall avg ${evalRes.overallTps} tok/s)` : (isTw ? `（整體均速 ${evalRes.overallTps} tok/s）` : `（整体均速 ${evalRes.overallTps} tok/s）`))
        : '';
      const sessionAvgNote = avgSp?.avgTps != null
        ? t('speed.takeaway.avgInline', { avgTps: avgSp.avgTps, count: avgSp.count })
        : '';
      spTakeaway.textContent = `${evalRes.comment || ''}${avgNote}${sessionAvgNote}`;
    }

    const canShowBreakdown = evalRes.phase === 'final' || evalRes.phase === 'streaming';
    const breakdownVisible = Boolean(canShowBreakdown && (state.timingDiagExpanded || state.speedBreakdownOpen));
    if (spBreakdownDet) {
      spBreakdownDet.style.display = breakdownVisible ? 'block' : 'none';
    }
    if (spBreakdownGrid && breakdownVisible) {
      spBreakdownGrid.replaceChildren();
      const unk = t('session.latestCall.unknownVal');
      const eText = evalRes.efficiency?.available
        ? `${evalRes.efficiency.score} ${isEn ? 'pts' : '分'} · ${evalRes.efficiency.tier?.title || evalRes.efficiency.grade}`
        : (evalRes.efficiency?.skippedReason === 'insufficient_sample' ? t('session.speed.scoreSkippedSparse') : t('session.speed.scoreSkippedMissing'));
      const stabText = evalRes.stability?.isStable
        ? t('session.speed.stabilityOk', { n: evalRes.stability.chunks, cv: evalRes.stability.intervalCv })
        : (evalRes.stability?.reason === 'high_variance'
          ? t('session.speed.stabilityHighVar', { n: evalRes.stability.chunks, cv: evalRes.stability.intervalCv })
          : t('session.speed.stabilityUnverified'));
      const fmtTierComment = (tier, elapsed) => (tier && tier.comment) ? String(tier.comment).replace('{elapsed}', elapsed || '—') : '';
      const streamCellVal = evalRes.isSampleSparse
        ? `${shortSampleText}${evalRes.shortWindowEstimateSpeed != null ? ` (${evalRes.shortWindowEstimateSpeed} tok/s)` : ''}`
        : (evalRes.speedTier ? `${evalRes.streamSpeed} tok/s · ${evalRes.speedTier.title}` : unk);
      const cells = [
        {
          k: t('session.speed.breakdown.eScore'),
          v: eText,
          color: evalRes.efficiency?.tier?.color || null,
          note: evalRes.efficiency?.tier?.comment || ''
        },
        {
          k: t('session.speed.breakdown.ttft'),
          v: evalRes.ttftTier ? `${evalRes.ttftFormatted} · ${evalRes.ttftTier.title}${evalRes.ttftRatioPct != null ? ` (${evalRes.ttftRatioPct}%)` : ''}` : unk,
          color: evalRes.ttftTier?.color || null,
          note: fmtTierComment(evalRes.ttftTier, evalRes.ttftFormatted)
        },
        {
          k: t('session.speed.breakdown.stream'),
          v: streamCellVal,
          color: evalRes.isSampleSparse ? null : (evalRes.speedTier?.color || null),
          note: evalRes.isSampleSparse ? t('session.speed.shortWindowNote') : (evalRes.speedTier?.comment || '')
        },
        {
          k: t('session.speed.breakdown.duration'),
          v: evalRes.durationTier ? `${evalRes.durationFormatted} · ${evalRes.durationTier.title}` : unk,
          color: evalRes.durationTier?.color || null,
          note: evalRes.durationTier?.comment || ''
        },
        { k: t('session.speed.breakdown.overall'), v: evalRes.overallTps != null ? `${evalRes.overallTps} tok/s` : unk, color: null, note: '' },
        {
          k: t('session.speed.breakdown.sessionAvg'),
          v: avgSp?.avgTps != null ? `${avgSp.avgTps} tok/s` : unk,
          color: null,
          note: avgSp?.avgTps != null
            ? (isEn
              ? `${avgSp.count} turn(s) · ${fmt(avgSp.totalOutputTokens)} tok / ${avgSp.totalDurationSec ?? '—'}s`
              : (isTw
                ? `共 ${avgSp.count} 輪 · 累計 ${fmt(avgSp.totalOutputTokens)} tok / ${avgSp.totalDurationSec ?? '—'}s`
                : `共 ${avgSp.count} 轮 · 累计 ${fmt(avgSp.totalOutputTokens)} tok / ${avgSp.totalDurationSec ?? '—'}s`))
            : ''
        },
        { k: t('session.speed.breakdown.stability'), v: stabText, color: evalRes.stability?.isStable ? '#10B981' : null, note: '' }
      ];
      if (evalRes.isSampleSparse && evalRes.shortWindowEstimateSpeed != null) {
        cells.splice(3, 0, {
          k: t('session.speed.shortWindowEst'),
          v: `${evalRes.shortWindowEstimateSpeed} tok/s`,
          color: null,
          note: t('session.speed.shortWindowNote')
        });
      }
      if (evalRes.efficiency?.basis) {
        const b = evalRes.efficiency.basis;
        cells.push({
          k: t('session.speed.breakdown.basis'),
          v: `N=${b.N_work} · γ=${b.gamma} · w=[${b.w1}/${b.w2}/${b.w3}]`,
          color: null,
          note: ''
        });
      }
      for (const item of cells) {
        const cell = document.createElement('div');
        cell.className = 'call-detail-cell';
        const kEl = document.createElement('span');
        kEl.className = 'call-detail-k';
        kEl.textContent = item.k;
        const vEl = document.createElement('span');
        vEl.className = 'call-detail-v';
        if (item.color) {
          const dot = document.createElement('span');
          dot.className = 'tier-color-swatch';
          dot.style.backgroundColor = item.color;
          dot.setAttribute('aria-hidden', 'true');
          vEl.appendChild(dot);
          const txtEl = document.createElement('span');
          txtEl.textContent = item.v;
          vEl.appendChild(txtEl);
        } else {
          vEl.textContent = item.v;
        }
        cell.appendChild(kEl);
        cell.appendChild(vEl);
        if (item.note) {
          const noteEl = document.createElement('span');
          noteEl.className = 'call-detail-note';
          noteEl.textContent = item.note;
          cell.appendChild(noteEl);
        }
        spBreakdownGrid.appendChild(cell);
      }
    }
    state.lastSpeedEval = evalRes;

  }

  function isPriorTurnActivelyGenerating(cascadeId) {
    const cid = cascadeId || state.route;
    if (!cid) return false;
    const latestRec = typeof resolveLatestSessionCallRecord === 'function' ? resolveLatestSessionCallRecord() : null;
    if (latestRec && latestRec.status === 'streaming') return true;
    if (state.turnState?.streaming && !state.livePendingRequest) return true;
    if (state.livePendingRequest && state.livePendingRequest.cascadeId === cid && state.livePendingRequest.stage === 'dispatched') {
      return true;
    }
    try {
      const stopBtn = typeof document !== 'undefined' && document.querySelector?.('.surface-composer button[data-testid="stop-button"], .surface-composer button[aria-label^="Stop"], .surface-composer button[aria-label^="停止"]');
      if (stopBtn) return true;
    } catch { }
    return false;
  }

  function startPendingWaitTickTimer() {
    const updateWaitOnly = () => {
      if (state.disposed || !state.livePendingRequest || state.livePendingRequest.cascadeId !== state.route) {
        stopLiveWaitTickTimer();
        return;
      }
      if (typeof evaluateGenerationExperience === 'function') {
        renderSpeedExperienceInPlace(evaluateGenerationExperience(resolveSpeedEvaluationInput(), currentPanelLanguage));
      }
      renderRuntimeDiagnosticsBanner(resolveDiagnosticsDisplayStatus(state.latest, state.scan?.session), resolveCurrentSessionRuntimeStatus());
    };
    updateWaitOnly();
    stopLiveWaitTickTimer();
    state.liveWaitTickTimer = setInterval(updateWaitOnly, 1000);
  }

  function startLivePendingRequestWait(cascadeId, options = {}) {
    const cid = cascadeId || state.route;
    if (!cid) return null;
    const latestRec = resolveLatestSessionCallRecord();
    const now = Number(options.nowMs) || Date.now();
    const shouldQueue = options.queued !== undefined
      ? Boolean(options.queued)
      : isPriorTurnActivelyGenerating(cid);

    if (shouldQueue) {
      state.livePendingRequest = {
        cascadeId: cid,
        stage: 'queued',
        queuedAtMs: now,
        dispatchedAtMs: null,
        startedAtMs: null,
        firstTokenAtMs: null,
        queuedFromComposerDom: Boolean(options.fromDom),
        baselineCallId: latestRec?.callId || null,
        baselineCount: state.count || 0
      };
    } else {
      state.livePendingRequest = {
        cascadeId: cid,
        stage: 'dispatched',
        queuedAtMs: null,
        dispatchedAtMs: now,
        startedAtMs: now,
        firstTokenAtMs: null,
        queuedFromComposerDom: false,
        baselineCallId: latestRec?.callId || null,
        baselineCount: state.count || 0
      };
    }
    startPendingWaitTickTimer();
    if (!state.disposed && typeof syncComposerStatusBar === 'function') syncComposerStatusBar();

    return state.livePendingRequest;
  }

  function promoteQueuedPendingRequestToDispatched(cascadeId, nowMs = Date.now()) {
    const req = state.livePendingRequest;
    const cid = cascadeId || state.route;
    if (!req || !cid || req.cascadeId !== cid || req.stage !== 'queued') return false;
    const latestRec = resolveLatestSessionCallRecord();
    const ts = Number(nowMs) || Date.now();
    req.stage = 'dispatched';
    req.dispatchedAtMs = ts;
    req.startedAtMs = ts;
    req.baselineCallId = latestRec?.callId || req.baselineCallId || null;
    req.baselineCount = state.count || req.baselineCount || 0;
    startPendingWaitTickTimer();
    if (!state.disposed && typeof syncComposerStatusBar === 'function') syncComposerStatusBar();

    return true;
  }

  function cancelOrEditQueuedPendingRequest(reason = 'canceled') {
    const req = state.livePendingRequest;
    if (!req) return false;
    if (req.stage === 'queued' || /cancel|abort|edit|rpc_cancel/i.test(String(reason))) {
      clearLivePendingRequestWait();
      if (!state.disposed && typeof evaluateGenerationExperience === 'function') {
        renderSpeedExperienceInPlace(evaluateGenerationExperience(resolveSpeedEvaluationInput(), currentPanelLanguage));
      }
      if (!state.disposed && typeof syncComposerStatusBar === 'function') syncComposerStatusBar();
      if (!state.disposed && typeof syncRequestsLiveViewIfVisible === 'function') syncRequestsLiveViewIfVisible();
      return true;
    }
    return false;
  }

  // 监听宿主输入框排队提交、撤回/取消与重编辑，避免排队或中断误产生假首字计时
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    const onComposerQueueKeydown = (e) => {
      if (state.disposed || !state.route) return;
      if (e.key === 'Escape' && state.livePendingRequest?.stage === 'queued') {
        if (e.target?.closest?.('.surface-composer')) {
          cancelOrEditQueuedPendingRequest('escape_edit');
        }
        return;
      }
      if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      const composer = e.target?.closest?.('.surface-composer');
      if (!composer || composer.closest?.('#ag-context-meter')) return;
      if (isPriorTurnActivelyGenerating(state.route) && e.target?.textContent?.trim() && !/^\/compact(?:\s|$)/i.test(e.target.textContent.trim())) {
        startLivePendingRequestWait(state.route, { queued: true, fromDom: true });
      }
    };
    const onComposerQueueClick = (e) => {
      if (state.disposed || !state.route) return;
      const btn = e.target?.closest?.('button');
      if (!btn || btn.closest?.('#ag-context-meter')) return;
      const testId = String(btn.getAttribute?.('data-testid') || '');
      const aria = String(btn.getAttribute?.('aria-label') || '');
      const txt = String(btn.textContent || '').trim();
      const composer = btn.closest?.('.surface-composer');
      if (composer && testId === 'send-button' && isPriorTurnActivelyGenerating(state.route)) {
        startLivePendingRequestWait(state.route, { queued: true, fromDom: true });
        return;
      }
      if (state.livePendingRequest?.stage === 'queued') {
        const metaStr = `${testId} ${aria} ${txt}`;
        if (/(?:stop|cancel|abort|remove|delete|edit|withdraw|停止|取消|删除|移除|编辑|撤回)/i.test(metaStr)) {
          cancelOrEditQueuedPendingRequest('dom_cancel_or_edit');
        }
      }
    };
    const onComposerQueueInput = (e) => {
      if (state.disposed || state.livePendingRequest?.stage !== 'queued' || !state.livePendingRequest.queuedFromComposerDom) return;
      const composer = e.target?.closest?.('.surface-composer');
      if (composer && !composer.closest?.('#ag-context-meter')) {
        cancelOrEditQueuedPendingRequest('dom_edit');
      }
    };
    document.addEventListener('keydown', onComposerQueueKeydown, true);
    document.addEventListener('click', onComposerQueueClick, true);
    document.addEventListener('input', onComposerQueueInput, true);
    earlyDisposeHooks.push(() => {
      try {
        document.removeEventListener('keydown', onComposerQueueKeydown, true);
        document.removeEventListener('click', onComposerQueueClick, true);
        document.removeEventListener('input', onComposerQueueInput, true);
      } catch { }
    });
  }

  function syncSpeedBadgeText() {
    if (typeof evaluateGenerationExperience === 'function') {
      const evalRes = evaluateGenerationExperience(resolveSpeedEvaluationInput(), currentPanelLanguage);
      renderSpeedExperienceInPlace(evalRes);
      return;
    }
    const sp = state.latest?.speed;
    const speedAmount = el('speed-amount');
    const overflowSpeedVal = el('overflow-speed-val');
    if (!speedAmount) return;
    const isCompact = state.layoutMode === 'compact';
    if (sp?.tps != null) {
      speedAmount.textContent = isCompact ? `${sp.tps}` : `${sp.tps} tok/s`;
      if (overflowSpeedVal) overflowSpeedVal.textContent = `${sp.tps} tok/s`;
    } else if (state.requestBusy) {
      const calcText = t('badge.speedCalc');
      speedAmount.textContent = isCompact ? '…' : calcText;
      if (overflowSpeedVal) overflowSpeedVal.textContent = calcText;
    } else {
      speedAmount.textContent = isCompact ? '--' : '-- tok/s';
      if (overflowSpeedVal) overflowSpeedVal.textContent = '-- tok/s';
    }
  }

  let lastCallCardLang = '';
  let timelineFetchController = null;
  let timelineFetchSeq = 0;

  function prefersReducedMotionNow() {
    try {
      return Boolean(typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function formatCallTimeStr(call) {
    if (!call) return '—';
    const rawTs = call.timestamp || (call.created_at ? Date.parse(call.created_at) : NaN);
    if (!Number.isFinite(rawTs) || rawTs <= 0) return t('session.latestCall.unknownVal');
    try {
      return new Date(rawTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    } catch {
      return new Date(rawTs).toLocaleTimeString();
    }
  }

  function formatCallModelTitle(call) {
    if (!call) return t('session.timeline.unknownModel');
    if (call.isModelUnknown) {
      if (call.rawPlaceholderId || (call.isPlaceholderOnly && (call.modelExactId || call.model))) {
        const rawId = call.rawPlaceholderId || call.modelExactId || call.model || '';
        return rawId ? t('session.latestCall.unknownMappedModel', { id: rawId }) : t('session.timeline.unknownModel');
      }
      return call.attributedModelLabel || t('session.timeline.unknownModel');
    }
    if (call.isPlaceholderOnly && !call.isRoutedModelVerified && !call.attributedModelLabel) {
      const rawId = call.rawPlaceholderId || call.modelExactId || call.model || '';
      return rawId ? t('session.latestCall.unknownMappedModel', { id: rawId }) : t('session.timeline.unknownModel');
    }
    const rawLbl = call.attributedModelLabel || call.modelLabel || (call.model && !/^model_/i.test(String(call.model)) ? String(call.model) : '');
    if (rawLbl) {
      if (typeof splitModelDisplayAndEffort === 'function') {
        const split = splitModelDisplayAndEffort(rawLbl, call.effort);
        if (split.baseLabel) return split.baseLabel;
      }
      return rawLbl;
    }
    if (call.stableModelId && !/^model_placeholder_/i.test(String(call.stableModelId))) return String(call.stableModelId);
    if (call.modelExactId && !/^model_placeholder_/i.test(String(call.modelExactId))) return String(call.modelExactId);
    if (call.model && !/^model_placeholder_/i.test(String(call.model))) return String(call.model);
    if (call.rawPlaceholderId || call.modelExactId || call.model) {
      return t('session.latestCall.unknownMappedModel', { id: call.rawPlaceholderId || call.modelExactId || call.model });
    }
    return t('session.timeline.unknownModel');
  }

  function buildCallDisplaySignature(call) {
    if (!call) return '';
    return [
      call.callId || '',
      call.outcomeStatus || call.status || '',
      call.inputTokens ?? '',
      call.cacheWriteTokens ?? call.cacheCreationInputTokens ?? '',
      call.cacheReadTokens ?? '',
      call.outputTokens ?? '',
      call.totalTokens ?? '',
      call.modelExactId || call.model || '',
      call.modelLabel || '',
      call.effort || '',
      call.durationSec ?? '',
      call.ttftSec ?? '',
      call.error || '',
      call.agentRole || ''
    ].join('|');
  }

  function resolveLatestSessionCallRecord() {
    if (!state.route) return null;
    const rawPool = [];
    if (Array.isArray(state.sessionCalls)) {
      for (const c of state.sessionCalls) {
        if (c) rawPool.push(c);
      }
    }
    if (Array.isArray(state.scan?.recentGeneratorCalls)) {
      for (const c of state.scan.recentGeneratorCalls) {
        if (c) rawPool.push(c);
      }
    }
    if (state.scan?.latestCallRecord) {
      rawPool.push(state.scan.latestCallRecord);
    }
    if (!rawPool.length) return null;

    const mergedById = new Map();
    const configs = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
    for (const raw of rawPool) {
      const norm = typeof normalizeSessionCallRecord === 'function'
        ? normalizeSessionCallRecord(raw, { cascadeId: state.route, cascadeModelConfigs: configs })
        : raw;
      if (!norm || !norm.callId) continue;
      const prev = mergedById.get(norm.callId);
      if (!prev) {
        mergedById.set(norm.callId, norm);
        continue;
      }
      // 同一 callId 从不同源补齐耗时、精确模型或状态，不产生第二条
      mergedById.set(norm.callId, {
        ...prev,
        ...norm,
        modelExactId: norm.modelExactId || prev.modelExactId || null,
        modelLabel: norm.modelLabel || prev.modelLabel || null,
        effort: norm.effort || prev.effort || null,
        ttftSec: norm.ttftSec ?? prev.ttftSec ?? null,
        durationSec: norm.durationSec ?? prev.durationSec ?? null,
        tps: norm.tps ?? prev.tps ?? null,
        streamingTps: norm.streamingTps ?? prev.streamingTps ?? null,
        error: norm.error || prev.error || null,
        errorClassification: norm.errorClassification || prev.errorClassification || null,
        hasInputCacheFields: Boolean(norm.hasInputCacheFields || prev.hasInputCacheFields),
        cacheWriteTokens: (norm.hasInputCacheFields ? norm : prev).cacheWriteTokens,
        cacheCreationInputTokens: (norm.hasInputCacheFields ? norm : prev).cacheCreationInputTokens,
        cacheWrite1hTokens: (norm.hasInputCacheFields ? norm : prev).cacheWrite1hTokens,
        cacheWrite5mTokens: (norm.hasInputCacheFields ? norm : prev).cacheWrite5mTokens,
        inputTokens: norm.hasInputCacheFields ? norm.inputTokens : (prev.hasInputCacheFields ? prev.inputTokens : norm.inputTokens),
        cacheReadTokens: norm.hasInputCacheFields ? norm.cacheReadTokens : (prev.hasInputCacheFields ? prev.cacheReadTokens : norm.cacheReadTokens),
        totalInputTokens: norm.hasInputCacheFields ? norm.totalInputTokens : (prev.hasInputCacheFields ? prev.totalInputTokens : norm.totalInputTokens),
        outputTokens: Math.max(Number(norm.outputTokens) || 0, Number(prev.outputTokens) || 0) || norm.outputTokens,
        totalTokens: Math.max(Number(norm.totalTokens) || 0, Number(prev.totalTokens) || 0) || norm.totalTokens,
        timestamp: norm.timestamp || prev.timestamp || null,
        created_at: norm.created_at || prev.created_at || null,
        stepIndex: norm.stepIndex ?? prev.stepIndex ?? null
      });
    }

    const candidates = Array.from(mergedById.values());
    if (!candidates.length) return null;
    candidates.sort((a, b) => {
      const ta = Number(a.timestamp) || 0;
      const tb = Number(b.timestamp) || 0;
      if (ta !== tb) return ta - tb;
      const sa = a.stepIndex != null ? Number(a.stepIndex) : -1;
      const sb = b.stepIndex != null ? Number(b.stepIndex) : -1;
      if (sa !== sb) return sa - sb;
      if (a.status === 'streaming' && b.status !== 'streaming') return 1;
      if (b.status === 'streaming' && a.status !== 'streaming') return -1;
      return 0;
    });
    return candidates[candidates.length - 1];
  }

  function isElementActivelyInspected() {
    try {
      const det = el('latest-call-details');
      const tl = el('session-timeline-drawer');
      if (det && state.latestCallDetailOpen && typeof det.matches === 'function' && det.matches(':hover')) return true;
      if (tl && state.historyDrawerOpen && typeof tl.matches === 'function' && tl.matches(':hover')) return true;
      const activeEl = shadow?.activeElement || document?.activeElement;
      if (activeEl && ((det && det.contains?.(activeEl)) || (tl && tl.contains?.(activeEl)))) return true;
      const sel = shadow?.getSelection?.() || window?.getSelection?.();
      if (sel && String(sel.toString() || '').trim().length > 0 && sel.anchorNode) {
        const card = el('latest-call-card');
        if (card && card.contains?.(sel.anchorNode)) return true;
      }
    } catch { }
    return false;
  }

  function isCallCardReadingProtected(incomingCall) {
    if (!state.displayedCallRecord || !incomingCall) return false;
    if (state.pinnedCallRecord) return true;
    const differentCall = incomingCall.callId !== state.displayedCallRecord.callId;
    if (!differentCall) return false;
    if (state.latestCallDetailOpen && state.displayedCallRecord.status !== 'streaming') return true;
    if (isElementActivelyInspected()) return true;
    return false;
  }

  function resolveCallStatusDisplay(call) {
    const out = call?.outcomeStatus || call?.status || 'unknown';
    if (out === 'streaming') return { text: t('session.latestCall.statusStreaming'), cls: 'key-pill pill-warn' };
    if (out === 'canceled') return { text: t('session.latestCall.statusCanceled'), cls: 'key-pill pill-muted' };
    if (out === 'success' || out === 'final') return { text: t('session.latestCall.statusSuccess'), cls: 'key-pill pill-good' };
    if (out === 'quota_exhausted' || out === 'context_overflow' || out === 'exceeded' || out === 'network' || out === 'network_error' || out === 'rate_limit' || out === 'failed' || call?.error) {
      return { text: t('session.latestCall.statusFailed'), cls: 'key-pill pill-danger' };
    }
    return { text: t('session.latestCall.statusUnknown'), cls: 'key-pill pill-muted' };
  }

  function formatCallCachePctText(call) {
    if (!call) return t('session.latestCall.unknownVal');
    if (call.cacheStatus === 'missing' || !call.hasInputCacheFields) return t('session.latestCall.unknownVal');
    if (call.cacheStatus === 'zero_input') return t('session.latestCall.naVal');
    if (call.cacheReadPct !== null && call.cacheReadPct !== undefined) return `${call.cacheReadPct}%`;
    return t('session.latestCall.unknownVal');
  }

  function collectOrderedSessionCallsForCompare(timelineSrc) {
    const map = new Map();
    if (Array.isArray(timelineSrc?.turns)) {
      for (const t of timelineSrc.turns) {
        for (const c of (t?.calls || [])) {
          if (c && c.agentRole !== 'subagent') {
            const key = c.callId || `s:${c.stepIndex}:${c.timestamp}`;
            map.set(key, { ...c, turnIndex: c.turnIndex ?? t.turnIndex ?? null });
          }
        }
      }
    }
    if (Array.isArray(state.sessionCalls)) {
      for (const c of state.sessionCalls) {
        if (c && c.agentRole !== 'subagent') {
          const key = c.callId || `s:${c.stepIndex}:${c.timestamp}`;
          if (!map.has(key)) map.set(key, c);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const sa = Number.isInteger(Number(a.stepIndex)) ? Number(a.stepIndex) : Number.MAX_SAFE_INTEGER;
      const sb = Number.isInteger(Number(b.stepIndex)) ? Number(b.stepIndex) : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
    });
  }

  function resolveTrendTimelineSource() {
    if (state.sessionTimeline && (!state.route || !state.sessionTimeline.cascadeId || sameRouteId(state.sessionTimeline.cascadeId, state.route))) {
      return state.sessionTimeline;
    }
    if (typeof groupSessionCallsByTurns === 'function' && Array.isArray(state.sessionCalls) && state.sessionCalls.length > 0) {
      return groupSessionCallsByTurns([], state.sessionCalls, { cascadeId: state.route, cascadeModelConfigs: state.cascadeModelConfigs || [] });
    }
    return null;
  }

  function resolveSelectedAndBaselineCall() {
    const tl = resolveTrendTimelineSource();
    const calls = collectOrderedSessionCallsForCompare(tl);
    const incoming = resolveLatestSessionCallRecord();
    const activeCall = state.pinnedCallRecord || incoming || (calls.length ? calls[calls.length - 1] : null);
    const isPinned = Boolean(state.pinnedCallRecord || state.selectedTrendCallId);

    let activeIdx = -1;
    if (activeCall) {
      activeIdx = calls.findIndex(c =>
        (activeCall.callId && c.callId === activeCall.callId)
        || (activeCall.stepIndex != null && c.stepIndex === activeCall.stepIndex)
      );
    }
    if (activeIdx < 0 && calls.length > 0 && !isPinned) activeIdx = calls.length - 1;

    let baseCall = null;
    if (activeIdx > 0) {
      if (state.ctxCompareBase === 'prev_turn') {
        const curTurn = activeCall?.turnIndex ?? null;
        for (let i = activeIdx - 1; i >= 0; i--) {
          if (curTurn != null && calls[i].turnIndex != null && calls[i].turnIndex < curTurn) {
            baseCall = calls[i];
            break;
          }
        }
        if (!baseCall) baseCall = calls[activeIdx - 1];
      } else {
        baseCall = calls[activeIdx - 1];
      }
    }
    return {
      tl,
      calls,
      activeCall,
      baseCall,
      isPinned,
      targetStepIndex: (activeCall?.stepIndex !== null && activeCall?.stepIndex !== undefined && activeCall?.stepIndex !== '' && Number.isInteger(Number(activeCall.stepIndex))) ? Number(activeCall.stepIndex) : null,
      compareStepIndex: (baseCall?.stepIndex !== null && baseCall?.stepIndex !== undefined && baseCall?.stepIndex !== '' && Number.isInteger(Number(baseCall.stepIndex))) ? Number(baseCall.stepIndex) : null
    };
  }

  function getContextUsageThresholds() {
    return {
      warnThreshold: state.customWarnThreshold ?? 75,
      dangerThreshold: state.customDangerThreshold ?? 90
    };
  }

  /**
   * 阈值与分档的唯一来源：顶栏进度条与「会话总览与关键指标」#ctx-ov-pct-summary 共用。
   * 6 档：unknown（无数据） / safe <warn / moderate >=50 / warn >=warnThreshold / danger >=dangerThreshold / full >=100
   */
  const CONTEXT_USAGE_TIERS = ['unknown', 'safe', 'moderate', 'warn', 'danger', 'full'];

  function computeContextUsageTier(rawPct, thresholds = null, opts = {}) {
    const { warnThreshold, dangerThreshold } = thresholds || getContextUsageThresholds();
    if (opts.exceeded === true) return 'full';
    const pct = Number(rawPct);
    if (rawPct === null || rawPct === undefined || !Number.isFinite(pct)) return 'unknown';
    if (opts.limitValid === false) return 'unknown';
    if (pct >= 100) return 'full';
    if (pct >= Number(dangerThreshold)) return 'danger';
    if (pct >= Number(warnThreshold)) return 'warn';
    if (pct >= 50) return 'moderate';
    return 'safe';
  }

  function renderTokenBreakdownWidget(tl, activeCall) {
    const donutSvg = el('ctx-token-donut-svg');
    const listEl = el('ctx-token-breakdown-list');
    const stripEl = el('ctx-token-cache-cost-strip');
    if (!donutSvg || !listEl || !stripEl) return;
    const totals = tl?.sessionTokenTotals || null;
    const freshIn = activeCall ? Math.max(0, Number(activeCall.inputTokens || 0)) : Math.max(0, Number(totals?.freshInputTokens || totals?.inputTokens || 0));
    const cacheWrite = activeCall
      ? Math.max(0, Number(activeCall.cacheWriteTokens ?? activeCall.cacheCreationInputTokens ?? 0))
      : Math.max(0, Number(totals?.cacheWriteTokens ?? totals?.cacheCreationInputTokens ?? 0));
    const cacheRead = activeCall ? Math.max(0, Number(activeCall.cacheReadTokens || 0)) : Math.max(0, Number(totals?.cacheReadTokens || 0));
    const output = activeCall ? Math.max(0, Number(activeCall.outputTokens || 0)) : Math.max(0, Number(totals?.outputTokens || 0));
    const rawThinking = activeCall ? Math.max(0, Number(activeCall.thinkingTokens || 0)) : Math.max(0, Number(totals?.thinkingTokens || 0));
    const thinking = output > 0 ? Math.min(output, rawThinking) : rawThinking;
    const responseOut = Math.max(0, output - thinking);
    const parts = [
      { key: 'fresh', label: t('session.dual.cacheFresh'), color: '#10B981', val: freshIn },
      ...(cacheWrite > 0 ? [{ key: 'cacheWrite', label: currentPanelLanguage === 'en' ? 'Cache Write' : '缓存写入', color: '#F59E0B', val: cacheWrite }] : []),
      { key: 'cache', label: t('session.dual.cacheRead'), color: '#FB923C', val: cacheRead },
      ...(thinking > 0
        ? [
          ...(responseOut > 0 ? [{ key: 'output', label: t('heat.output'), color: '#C084FC', val: responseOut }] : []),
          { key: 'thinking', label: t('session.comp.cat.thinking'), color: '#8B5CF6', val: thinking }
        ]
        : [{ key: 'output', label: t('heat.output'), color: '#C084FC', val: output }])
    ];
    const sum = parts.reduce((acc, p) => acc + p.val, 0);
    const r = 30;
    const circ = 2 * Math.PI * r;
    const svgNodes = [];
    const track = createSvgEl('circle', { cx: '44', cy: '44', r: String(r), fill: 'none', stroke: 'rgba(148,163,184,0.20)', 'stroke-width': '10' });
    if (track) svgNodes.push(track);
    if (sum > 0) {
      let offset = 0;
      for (const p of parts) {
        if (p.val <= 0) continue;
        const len = (p.val / sum) * circ;
        const arc = createSvgEl('circle', {
          cx: '44', cy: '44', r: String(r), fill: 'none', stroke: p.color, 'stroke-width': '10',
          'stroke-dasharray': `${len.toFixed(2)} ${circ.toFixed(2)}`, 'stroke-dashoffset': (-offset).toFixed(2), transform: 'rotate(-90 44 44)'
        });
        if (arc) svgNodes.push(arc);
        offset += len;
      }
    }
    const cTxt = createSvgEl('text', { x: '44', y: '48', 'text-anchor': 'middle', fill: 'var(--ag-text-primary, #ececef)', 'font-size': '11', 'font-weight': '700' });
    if (cTxt) { cTxt.textContent = sum > 0 ? short(sum) : '—'; svgNodes.push(cTxt); }
    if (typeof donutSvg.replaceChildren === 'function') donutSvg.replaceChildren(...svgNodes);
    else { donutSvg.innerHTML = ''; svgNodes.forEach(n => donutSvg.appendChild?.(n)); }
    listEl.replaceChildren();
    for (const p of parts.slice().sort((a, b) => b.val - a.val)) {
      const pct = sum > 0 ? Math.round((p.val / sum) * 1000) / 10 : 0;
      const row = document.createElement('div');
      row.className = 'ctx-token-bk-row';
      const lbl = document.createElement('span');
      lbl.className = 'ctx-token-bk-lbl';
      const dot = document.createElement('i');
      dot.className = 'key-seg-swatch';
      dot.style.background = p.color;
      const txt = document.createElement('span');
      txt.textContent = p.label;
      lbl.appendChild(dot);
      lbl.appendChild(txt);
      const valEl = document.createElement('span');
      valEl.style.fontVariantNumeric = 'tabular-nums';
      valEl.textContent = `${short(p.val)} · ${pct}%`;
      row.appendChild(lbl);
      row.appendChild(valEl);
      listEl.appendChild(row);
    }
    stripEl.replaceChildren();
    const cacheHitPct = (freshIn + cacheWrite + cacheRead) > 0 ? Math.round((cacheRead / (freshIn + cacheWrite + cacheRead)) * 1000) / 10 : null;
    const costVal = activeCall ? summarizeCallsRealModelCostUsd([activeCall]) : summarizeCallsRealModelCostUsd((tl?.turns || []).flatMap(t => t.calls || []).concat(tl?.unlinkedSubagentCalls || []));
    const stripParts = [];
    if (cacheHitPct != null) stripParts.push(`${t('session.ov.cacheHitLabel')} ${cacheHitPct}%`);
    if (costVal != null && Number.isFinite(Number(costVal)) && Number(costVal) > 0) {
      stripParts.push(`${t('session.ov.costLabel')} ${formatUsdMetricDisplay(Number(costVal), { detail: true })}`);
    }
    stripEl.textContent = stripParts.join(' · ') || '—';
  }

  function renderSessionBentoSections(options = {}) {
    if (!el('pane-ctx-session')) return;
    const pContext = el('panel');
    const isTest = (typeof process !== 'undefined' && Boolean(process.env?.NODE_TEST_CONTEXT)) || Boolean(state.forceRenderForTest);
    if (!options?.force && !isTest && (!pContext || pContext.hidden || activeContextTab !== 'session' || isContextSettingsView)) return;
    const { tl, activeCall } = resolveSelectedAndBaselineCall();
    const ovCacheEl = el('ctx-ov-cache');
    if (ovCacheEl) {
      const stepHitTxt = activeCall ? formatCallCachePctText(activeCall) : '—';
      let cumHitTxt = '—';
      if (tl?.cacheSummary) {
        if (tl.cacheSummary.cacheStatus === 'zero_input') cumHitTxt = '0%';
        else if (tl.cacheSummary.cacheStatus !== 'missing' && tl.cacheSummary.cacheReadPct != null) cumHitTxt = `${tl.cacheSummary.cacheReadPct}%`;
      }
      ovCacheEl.textContent = `${stepHitTxt} / ${cumHitTxt}`;
    }
    const ovTotalEl = el('ctx-ov-total');
    if (ovTotalEl) {
      const view = buildAuthoritativeMainTurns();
      const main = view.turns.flatMap(t => t.calls);
      const tokenCount = c => Number(c.totalTokens ?? ((c.inputTokens || 0) + (c.cacheReadTokens || c.cacheTokens || 0)
        + (c.cacheWriteTokens || 0) + (c.outputTokens || 0)));
      const cumTot = view.source === 'pending' || tl?.sessionTokenTotals?.totalTokens == null
        ? (main.length ? [...main, ...collectDeduplicatedSessionSubagentCalls(main)].reduce((sum,c) => sum + tokenCount(c), 0) : null)
        : tl.sessionTokenTotals.totalTokens;
      ovTotalEl.textContent = cumTot != null && cumTot > 0 ? short(cumTot) : (cumTot === 0 && tl?.totalCalls > 0 ? '0' : '—');
    }
    renderTokenBreakdownWidget(tl, activeCall);
  }

  async function fetchSessionTimeline(id, { force = false } = {}) {
    if (!id || state.disposed || id !== state.route) return null;
    if (!force && state.timelineLoading) return null;
    const seq = ++timelineFetchSeq;
    const gen = state.generation;
    state.timelineLoading = true;
    state.timelineError = '';
    state.lastTimelineAttemptAt = Date.now();
    const requestedSig = timelineCallSignature();

    try {
      if (timelineFetchController) {
        try { timelineFetchController.abort(); } catch { }
      }
      timelineFetchController = typeof AbortController === 'function' ? new AbortController() : null;
      const liveCalls = Array.isArray(state.sessionCalls) ? state.sessionCalls : [];
      const configs = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
      const hasIpc = typeof window !== 'undefined' && typeof window.contextMeterAPI?.getSessionTimeline === 'function';
      let timelineData = null;

      if (hasIpc || hasLiveHttpBridge()) {
        const out = await callBackendWithPriority({
          ipcCall: hasIpc ? () => window.contextMeterAPI.getSessionTimeline(id, { force, liveCalls, cascadeModelConfigs: configs }) : null,
          liveRoute: '/session-timeline',
          liveBody: { id, force, liveCalls, cascadeModelConfigs: configs },
          liveFetchOpts: timelineFetchController ? { signal: timelineFetchController.signal } : {}
        });
        const res = out?.result;
        if (res?.ok && res.data) {
          timelineData = res.data;
        } else if (res && !res.ok) {
          throw new Error(res.error || 'Timeline unavailable');
        }
      } else if (typeof groupSessionCallsByTurns === 'function') {
        timelineData = groupSessionCallsByTurns([], liveCalls, { cascadeId: id, cascadeModelConfigs: configs });
      }

      if (gen !== state.generation || seq !== timelineFetchSeq || state.disposed || !sameRouteId(id, state.route)) return null;
      if (timelineData) {
        if (timelineData.cascadeId && !sameRouteId(timelineData.cascadeId, state.route)) throw new Error('Timeline route mismatch');
        state.sessionTimeline = timelineData;
        state.lastTimelineCallSig = buildAuthoritativeMainTurns().source === 'pending' ? '' : requestedSig;
        state.lastTimelineFetchAt = Date.now();
      } else state.timelineError = 'Timeline unavailable';
    } catch (e) {
      if (seq === timelineFetchSeq && gen === state.generation && !state.disposed && sameRouteId(id, state.route)) {
        state.timelineError = e?.message || String(e || '');
      }
    } finally {
      if (seq === timelineFetchSeq && !state.disposed && sameRouteId(id, state.route)) {
        state.timelineLoading = false;

        if (typeof renderSessionBentoSections === 'function') renderSessionBentoSections();
        if (typeof renderSessionCost === 'function') renderSessionCost();


        renderTurnFooterStats();
        syncOverflowMenuMetrics?.();
      }
    }
    return state.sessionTimeline;
  }

  function timelineCallSignature() {
    const calls = state.sessionCalls || [];
    return calls.map(c => [buildCallDisplaySignature(c), c.status, c.sourceRevision, c.cacheWrite1hTokens].join('|')).join('\n');
  }

  function scheduleLatestCallRefresh({ allowTimelineRefresh = false, visibleTurns = 0 } = {}) {
    if (!allowTimelineRefresh || state.disposed || !state.route || state.timelineLoading || document.hidden) return;
    if (typeof window.contextMeterAPI?.getSessionTimeline !== 'function' && !hasLiveRouteCapability('/session-timeline')) return;
    const elapsed = Date.now() - (state.lastTimelineAttemptAt || 0);
    if (state.lastTimelineAttemptAt && elapsed < (state.timelineError ? 15000 : 3000)) return;
    const tl = state.sessionTimeline;
    const childActivity = tl?.subagentLinks?.length || tl?.subagentCallsCount || tl?.agentFleetSummary?.subagents?.length;
    const changed = !tl || !state.lastTimelineFetchAt || timelineCallSignature() !== state.lastTimelineCallSig;
    const age = Date.now() - state.lastTimelineFetchAt;
    if (changed || state.timelineError || age >= (childActivity || visibleTurns > (tl?.turns?.length || 0) ? 5000 : 30000)) {
      void fetchSessionTimeline(state.route);
    }
  }

  function render() {
    host.hidden = false;
    host.setAttribute('data-has-session', state.route ? 'true' : 'false');
    enforceMarketplaceAvoidance();
    ensureHostDocked();
    renderConversationScopeUI();
    if (!state.route) {
      host.setAttribute('data-compacting', 'false');
      hideContextTooltip();
      const barFill = el('bar-fill');
      if (barFill) barFill.style.width = '0%';
      const badgePctVal = el('badge-pct-val');
      if (badgePctVal) badgePctVal.textContent = '--%';
      el('amount').textContent = t('badge.noSession');
      setHoverExtra(t('badge.clickOpenCli'));
      syncSpeedBadgeText();
      renderRuntimeDiagnosticsBanner(null, null);
      el('badge-tokens').title = t('badge.tokensTitle');
      syncContextModelSelectionFromState();

      renderSessionBentoSections();


      renderTurnFooterStats();
      return;
    }
    renderSessionCost();

    const d = state.latest, session = state.scan?.session;
    const disp = resolveDiagnosticsDisplayStatus(d, session);
    const stale = state.requestError || state.requestAt && Date.now() - state.requestAt > 20000;
    const incomplete = session?.unknownFiles > 0;
    const danger = disp.isError || d?.exceeded;

    let pct = null;
    if (d?.exceeded) {
      pct = 100;
    } else if (d?.percent != null && !danger && !stale) {
      pct = Math.min(100, Math.max(0, d.percent));
    } else if (d?.actual != null && d?.budget && !danger && !stale) {
      pct = Math.min(100, Math.max(0, (d.actual / d.budget) * 100));
    }

    const { warnThreshold, dangerThreshold } = getContextUsageThresholds();
    // 顶栏进度条与总览 #ctx-ov-pct-summary 共用同一分档来源，颜色严格由分档推导
    const topbarTier = computeContextUsageTier(pct, { warnThreshold, dangerThreshold }, {
      exceeded: Boolean(danger),
      limitValid: pct != null
    });
    const barColor = (topbarTier === 'full' || topbarTier === 'danger') ? '#ff4d4f'
      : (topbarTier === 'warn' || stale || incomplete) ? '#faad14' : '#69c0ff';
    const tone = danger ? '#ff9292' : stale || incomplete || (d?.estimated && !d?.compacted) ? '#f2c46d' : '#b7c1ff';
    host.style.setProperty('--tone', tone);
    host.style.setProperty('--bar-color', barColor);

    const barFill = el('bar-fill');
    if (barFill) barFill.style.width = pct != null ? `${pct}%` : (d?.exceeded ? '100%' : '0%');
    const isCompactingNow = Boolean(state.compacting && state.compacting.cascadeId === state.route && !disp.isError);

    updateRingAndBubble(d, session, pct, danger, stale, incomplete, disp, isCompactingNow);

    syncContextModelSelectionFromState();

    // 若观测到的上下文预算变化且抽屉已展开或尚未读取状态，触发一次轻量同步（不再据此判定真实请求已验证）
    host.setAttribute('data-compacting', isCompactingNow ? 'true' : 'false');
    const status = disp.isError || disp.kind === 'canceled'
      ? disp.statusText
      : isCompactingNow ? t('badge.status.compacting')
        : stale ? t('badge.status.stale')
          : state.scanError ? t('badge.status.scanErr', { err: translateBackendText(state.scanError) })
            : incomplete ? t('badge.status.incomplete', { count: session.unknownFiles })
              : d?.compacted ? t('badge.status.compacted')
                : d?.estimated ? t('badge.status.estimated')
                  : t('badge.status.normal');
    const statusEl = el('status');
    if (statusEl) statusEl.textContent = status;

    const corpus = session?.total
      ? t('badge.corpus.range', { range: range(session.total), inc: incomplete ? t('badge.corpus.incPlus') : '' })
      : state.scanBusy ? t('badge.corpus.scanning') : t('badge.corpus.pending');

    const badgePctVal = el('badge-pct-val');
    if (disp.isError || disp.kind === 'canceled') {
      el('amount').textContent = disp.amountText;
      if (badgePctVal) badgePctVal.textContent = disp.badgeText;
      setHoverExtra(disp.hoverExtra);
    } else if (isCompactingNow) {
      const curTok = d?.actual != null ? d.actual : (d?.postCompactEstimate ?? null);
      el('amount').textContent = curTok != null ? `${short(curTok)} (${t('badge.pct.compacting')})` : t('badge.pct.compacting');
      if (badgePctVal) badgePctVal.textContent = t('badge.pct.compacting');
      const budgetStr = d?.budget ? ` / ${short(d.budget)}` : '';
      setHoverExtra(`${budgetStr} · ${corpus}`);
    } else if (stale) {
      el('amount').textContent = t('badge.delayed');
      if (badgePctVal) badgePctVal.textContent = pct != null ? `${pct.toFixed(0)}%` : '--%';
      setHoverExtra(` · ${corpus}`);
    } else if (d?.compacted && d?.postCompactEstimate != null) {
      const pctRound = pct != null ? (pct > 0 && pct < 1 ? 1 : Math.round(pct)) : null;
      const pctStr = pctRound != null ? ` (${pctRound}%)` : '';
      el('amount').textContent = `~${short(d.postCompactEstimate)}${pctStr}`;
      if (badgePctVal) badgePctVal.textContent = pctRound != null ? `~${pctRound}%` : '--%';
      const budgetStr = d?.budget ? ` / ${short(d.budget)}` : '';
      setHoverExtra(`${budgetStr} · ${corpus}`);
    } else if (d?.actual != null) {
      const pctStr = pct != null ? ` (${pct.toFixed(0)}%)` : '';
      el('amount').textContent = `${short(d.actual)}${pctStr}`;
      if (badgePctVal) badgePctVal.textContent = pct != null ? `${pct.toFixed(0)}%` : '--%';
      const budgetStr = d?.budget ? ` / ${short(d.budget)}` : '';
      setHoverExtra(`${budgetStr} · ${corpus}`);
    } else {
      el('amount').textContent = t('badge.actualUnknown');
      if (badgePctVal) badgePctVal.textContent = '--%';
      setHoverExtra(` · ${corpus}`);
    }

    el('badge-tokens').title = t('badge.tokensTitle');

    // 渲染输出速度 (顶栏显示当前会话平均速度, 统一使用 tok/s)
    const sp = d?.speed;
    const speedBadge = el('badge-speed');
    const speedHoverExtra = el('speed-hover-extra');
    syncSpeedBadgeText();
    const avgSpForRender = getSessionAverageSpeed(state.lastSpeedEval || null);
    if (speedBadge) {
      if (sp?.tps != null) {
        if (speedHoverExtra) {
          speedHoverExtra.textContent = `${sp.duration ? ` · ${sp.duration}s` : ''}${sp.outputTokens ? ` · ${short(sp.outputTokens)} tok` : ''}`;
        }
      } else if (avgSpForRender?.avgTps != null) {
        if (speedHoverExtra) {
          speedHoverExtra.textContent = `${avgSpForRender.totalDurationSec ? ` · ${avgSpForRender.totalDurationSec}s` : ''}${avgSpForRender.totalOutputTokens ? ` · ${short(avgSpForRender.totalOutputTokens)} tok` : ''}`;
        }
      } else if (state.requestBusy) {
        if (speedHoverExtra) speedHoverExtra.textContent = '';
      } else {
        if (speedHoverExtra) speedHoverExtra.textContent = t('badge.speedHoverIdle');
      }
      updateSpeedBadgeHoverTitle(state.lastSpeedEval || null, avgSpForRender);
    }
    renderRuntimeDiagnosticsBanner(disp, resolveCurrentSessionRuntimeStatus());

    if (el('key-summary')) {
      const keyBar = el('key-bar-fill');
      const keyBadge = el('key-badge');
      const keyUsed = el('key-used');
      const keyLimit = el('key-limit');
      const keyRemaining = el('key-remaining');
      const keyTakeaway = el('key-takeaway');

      if (keyBar) keyBar.style.width = pct != null ? `${pct}%` : (d?.exceeded ? '100%' : '0%');

      if (disp.isError || disp.kind === 'canceled') {
        if (keyBadge) {
          keyBadge.textContent = disp.keyBadgeText;
          keyBadge.className = disp.pillClass;
        }

        const usedTokenCount = d?.actual != null ? d.actual : (d?.used != null ? d.used : (d?.estimate != null ? d.estimate : (session?.total?.low ?? null)));
        const budgetTokenCount = d?.budget || (d?.serviceLimit ? d.serviceLimit : 983040);

        if (disp.isOverflow) {
          if (keyUsed) keyUsed.textContent = d.serviceLimit ? `>${short(d.serviceLimit)}` : t('key.overflowUsed');
          if (keyLimit) keyLimit.textContent = d.serviceLimit ? short(d.serviceLimit) : short(budgetTokenCount);
          if (keyRemaining) keyRemaining.textContent = t('key.overflowRem');
        } else {
          // 非超限错误：保留已有上下文用量，标明其状态，不归零、不清空
          if (keyUsed) {
            keyUsed.textContent = usedTokenCount != null ? (d?.actual != null ? `${short(usedTokenCount)}${pct != null ? ` (${pct.toFixed(1)}%)` : ''}` : t('key.estShort', { val: short(usedTokenCount) })) : '—';
          }
          if (keyLimit) keyLimit.textContent = budgetTokenCount ? short(budgetTokenCount) : '—';
          if (keyRemaining) {
            if (usedTokenCount != null && budgetTokenCount) {
              const rem = Math.max(0, budgetTokenCount - usedTokenCount);
              const remP = Math.max(0, 100 - (pct || ((usedTokenCount / budgetTokenCount) * 100)));
              keyRemaining.textContent = `${short(rem)} (${remP.toFixed(1)}%)`;
            } else {
              keyRemaining.textContent = t('key.pending');
            }
          }
        }
        if (keyTakeaway) {
          keyTakeaway.textContent = disp.keyTakeaway;
          const showErrTakeaway = Boolean(disp.isError);
          keyTakeaway.hidden = !showErrTakeaway;
          keyTakeaway.style.display = showErrTakeaway ? '' : 'none';
        }
      } else if (isCompactingNow) {
        if (keyBadge) {
          keyBadge.textContent = t('key.pill.compacting');
          keyBadge.className = 'key-pill pill-info';
        }
        const curUsed = d?.actual != null ? d.actual : (d?.postCompactEstimate ?? d?.estimate ?? null);
        if (keyUsed) {
          keyUsed.textContent = curUsed != null
            ? `${d?.actual != null ? '' : '~'}${short(curUsed)}${pct != null ? ` (${pct.toFixed(1)}%)` : ''}`
            : '—';
        }
        if (keyLimit) keyLimit.textContent = d?.budget ? short(d.budget) : '—';
        if (keyRemaining) {
          if (curUsed != null && d?.budget && pct != null) {
            const rem = Math.max(0, d.budget - curUsed);
            const remPct = Math.max(0, 100 - pct);
            keyRemaining.textContent = `${short(rem)} (${remPct.toFixed(1)}%)`;
          } else {
            keyRemaining.textContent = t('key.pending');
          }
        }
        if (keyTakeaway) {
          keyTakeaway.textContent = t('key.takeaway.compacting');
          keyTakeaway.hidden = false;
          keyTakeaway.style.display = '';
        }
      } else if (d?.compacted && d?.postCompactEstimate != null) {
        if (pct != null) {
          const limitVal = d.budget || 256000;
          const remainVal = Math.max(0, limitVal - d.postCompactEstimate);
          const remainPct = Math.max(0, 100 - pct);
          if (keyBadge) {
            keyBadge.textContent = t('key.pill.compacted');
            keyBadge.className = pct >= 90 ? 'key-pill pill-danger' : (pct >= 75 ? 'key-pill pill-warn' : 'key-pill pill-good');
          }
          if (keyUsed) keyUsed.textContent = `~${short(d.postCompactEstimate)} (${pct.toFixed(1)}%)`;
          if (keyLimit) keyLimit.textContent = short(limitVal);
          if (keyRemaining) keyRemaining.textContent = `~${short(remainVal)} (${remainPct.toFixed(1)}%)`;
          if (keyTakeaway) {
            keyTakeaway.textContent = t('key.takeaway.compacted', { pct: pct.toFixed(1), rem: short(remainVal) });
            keyTakeaway.hidden = false;
            keyTakeaway.style.display = '';
          }
        } else {
          if (keyBadge) {
            keyBadge.textContent = t('key.pill.compacted');
            keyBadge.className = 'key-pill pill-good';
          }
          if (keyUsed) keyUsed.textContent = `~${short(d.postCompactEstimate)}`;
          if (keyLimit) keyLimit.textContent = d?.budget ? short(d.budget) : '—';
          if (keyRemaining) keyRemaining.textContent = t('key.pending');
          if (keyTakeaway) {
            keyTakeaway.textContent = t('badge.status.compacted');
            keyTakeaway.hidden = false;
            keyTakeaway.style.display = '';
          }
        }
      } else if (d?.actual != null && pct != null) {
        const limitVal = d.budget || 256000;
        const remainVal = Math.max(0, limitVal - d.actual);
        const remainPct = Math.max(0, 100 - pct);

        if (keyBadge) {
          if (pct >= 90) { keyBadge.textContent = t('key.pill.tight'); keyBadge.className = 'key-pill pill-danger'; }
          else if (pct >= 75) { keyBadge.textContent = t('key.pill.elevated'); keyBadge.className = 'key-pill pill-warn'; }
          else { keyBadge.textContent = t('key.pill.normal'); keyBadge.className = 'key-pill pill-good'; }
        }
        if (keyUsed) keyUsed.textContent = `${short(d.actual)} (${pct.toFixed(1)}%)`;
        if (keyLimit) keyLimit.textContent = short(limitVal);
        if (keyRemaining) keyRemaining.textContent = `${short(remainVal)} (${remainPct.toFixed(1)}%)`;
        if (keyTakeaway) {
          if (pct >= 90) {
            keyTakeaway.textContent = t('key.takeaway.90', { pct: pct.toFixed(1), rem: short(remainVal) });
            keyTakeaway.hidden = false;
            keyTakeaway.style.display = '';
          } else if (pct >= 75) {
            keyTakeaway.textContent = t('key.takeaway.75', { pct: pct.toFixed(1), rem: short(remainVal) });
            keyTakeaway.hidden = false;
            keyTakeaway.style.display = '';
          } else {
            keyTakeaway.textContent = t('key.takeaway.ok', { pct: pct.toFixed(1), rem: short(remainVal) });
            keyTakeaway.hidden = true;
            keyTakeaway.style.display = 'none';
          }
        }
      } else {
        if (keyBadge) { keyBadge.textContent = d?.estimated ? t('key.pill.est') : t('key.pill.reading'); keyBadge.className = 'key-pill pill-muted'; }
        if (keyUsed) keyUsed.textContent = d?.estimate ? t('key.estPrefix', { val: short(d.estimate) }) : (session?.total ? short(session.total.low) : '—');
        if (keyLimit) keyLimit.textContent = d?.budget ? short(d.budget) : '—';
        if (keyRemaining) keyRemaining.textContent = t('key.pending');
        if (keyTakeaway) {
          keyTakeaway.textContent = t('key.takeaway.est');
          keyTakeaway.hidden = true;
          keyTakeaway.style.display = 'none';
        }
      }
    }

    if (el('speed-summary')) {
      if (typeof evaluateGenerationExperience === 'function') {
        const evalRes = state.lastSpeedEval || evaluateGenerationExperience(resolveSpeedEvaluationInput(), currentPanelLanguage);
        renderSpeedExperienceInPlace(evalRes);
      } else {
        const spBadge = el('speed-badge');
        const spAvgVal = el('speed-avg-val');
        const spVal = el('speed-val');
        const spDur = el('speed-duration');
        const spTtft = el('speed-ttft');
        const spTokens = el('speed-tokens');
        const spTakeaway = el('speed-takeaway');
        if (spAvgVal) {
          spAvgVal.textContent = avgSpForRender?.avgTps != null ? `${avgSpForRender.avgTps} tok/s` : '—';
        }

        if (sp?.tps != null) {
          if (spBadge) {
            if (sp.tps >= 80) { spBadge.textContent = t('speed.pill.fast'); spBadge.className = 'key-pill pill-good'; }
            else if (sp.tps >= 35) { spBadge.textContent = t('speed.pill.smooth'); spBadge.className = 'key-pill pill-good'; }
            else if (sp.tps >= 15) { spBadge.textContent = t('speed.pill.good'); spBadge.className = 'key-pill pill-warn'; }
            else { spBadge.textContent = t('speed.pill.slow'); spBadge.className = 'key-pill pill-danger'; }
          }
          if (spVal) spVal.textContent = `${sp.tps} tok/s`;
          if (spDur) spDur.textContent = sp.duration ? `${sp.duration}s` : '—';
          if (spTtft) spTtft.textContent = sp.ttft ? `${sp.ttft}s` : '—';
          if (spTokens) spTokens.textContent = `${fmt(sp.outputTokens)} tok`;
          if (spTakeaway) {
            const modelStr = d?.model ? `（${d.model}）` : '';
            const streamInfo = sp.streamingTps ? t('speed.streamPart', { tps: sp.streamingTps }) : '';
            const avgPart = avgSpForRender?.avgTps != null
              ? t('speed.avgPart', {
                avgTps: avgSpForRender.avgTps,
                count: avgSpForRender.count,
                totalTok: fmt(avgSpForRender.totalOutputTokens),
                totalDur: avgSpForRender.totalDurationSec ?? '—'
              })
              : '';
            spTakeaway.textContent = t('speed.takeaway.ok', {
              tone: sp.tps >= 35 ? t('speed.tone.smooth') : t('speed.tone.steady'),
              tps: sp.tps,
              stream: streamInfo,
              dur: sp.duration,
              tok: fmt(sp.outputTokens),
              model: modelStr,
              avgPart
            });
          }
        } else {
          if (spBadge) { spBadge.textContent = state.requestBusy ? t('speed.pill.calc') : t('speed.pill.idle'); spBadge.className = 'key-pill pill-muted'; }
          if (spVal) spVal.textContent = '—';
          if (spDur) spDur.textContent = '—';
          if (spTtft) spTtft.textContent = '—';
          if (spTokens) spTokens.textContent = '—';
          if (spTakeaway) spTakeaway.textContent = t('speed.takeaway.idle');
        }
      }
    }

    const setElText = (id, val) => { const n = el(id); if (n) n.textContent = val; };
    setElText('model', d?.model?.startsWith('MODEL_PLACEHOLDER') ? t('tech.modelPlaceholder', { id: d.model }) : d?.model || t('tech.modelMissing'));
    setElText('request-status', d?.exceeded ? t('tech.req.exceeded') : d?.status === 'rate_limited_temp' ? t('tech.req.rateLimitedTemp') : (d?.upstreamTimeout || d?.status === 'upstream_stall_timeout') ? t('tech.req.upstreamTimeout') : d?.network ? t('tech.req.network') : d?.error ? t('tech.req.failed') : isCompactingNow ? t('tech.req.compacting') : d?.compacted ? t('tech.req.compacted') : d?.status === 'reported' ? t('tech.req.reported') : d?.status === 'estimated' ? t('tech.req.estimated') : t('tech.req.waiting'));
    setElText('actual', d?.actual != null ? token(d.actual) : d?.exceeded ? t('tech.actual.exceeded', { val: fmt(d.serviceLimit || 0) }) : d?.compacted ? t('tech.actual.compacted') : t('tech.actual.unknown'));
    if (d?.exceeded && !d.serviceLimit) setElText('actual', t('tech.actual.exceededNoLim'));
    setElText('estimate', d?.estimate ? t('tech.est.val', { val: fmt(d.estimate), note: d.exceeded ? t('tech.est.under') : (d.compacted ? t('tech.est.compacted') : t('tech.est.ref')) }) : t('tech.est.none'));
    setElText('budget', token(d?.budget));
    setElText('service-limit', d?.serviceLimit ? t('tech.svcLim.val', { val: fmt(d.serviceLimit) }) : t('tech.svcLim.none'));
    setElText('percent', d?.percent != null && !danger && !stale
      ? (d.compacted ? t('tech.pct.compactedVal', { pct: d.percent.toFixed(1) }) : t('tech.pct.val', { pct: d.percent.toFixed(1) }))
      : t('tech.pct.none'));
    setElText('session-total', session?.total ? range(session.total) + (incomplete ? t('tech.plusUnknown') : '') : state.scanError ? t('tech.scanIncomplete') : t('tech.scanning'));
    setElText('characters', session?.total ? fmt(session.total.chars) : '—');
    for (const name of ['user', 'assistant', 'thinking', 'tools', 'summaries']) {
      if (name === 'summaries' && session?.groups?.summaries && Number(session.checkpointCount) > 0 && Number.isInteger(session.lastCheckpointIndex) && session.lastCheckpointIndex >= 0) {
        setElText(name, t('tech.summaries.withCheckpoints', {
          range: range(session.groups.summaries),
          count: session.checkpointCount,
          step: session.lastCheckpointIndex
        }));
      } else {
        setElText(name, session?.groups ? range(session.groups[name]) : '—');
      }
    }
    setElText('system', session?.groups ? range({ low: (session.groups.system?.low || 0) + (session.groups.definitions?.low || 0), high: (session.groups.system?.high || 0) + (session.groups.definitions?.high || 0) }) : '—');
    const subGrp = session?.compositionSubgroups;
    if (el('injections')) {
      el('injections').textContent = (subGrp && Number(subGrp.injectionCount) > 0)
        ? t('session.tech.subCount', { range: range(subGrp.injections), count: subGrp.injectionCount })
        : '—';
    }
    if (el('skills')) {
      el('skills').textContent = (subGrp && Number(subGrp.skillCount) > 0)
        ? t('session.tech.subCount', { range: range(subGrp.skills), count: subGrp.skillCount })
        : '—';
    }
    if (el('composition-gap')) {
      const comp = (session && typeof buildSessionCompositionBreakdown === 'function')
        ? buildSessionCompositionBreakdown(session, d)
        : null;
      if (comp && comp.actualTokens != null && comp.estimatedTotalMedian > 0) {
        const diffSign = comp.diffTokens > 0 ? '+' : (comp.diffTokens < 0 ? '-' : '');
        el('composition-gap').textContent = t('session.tech.gapVal', {
          actual: short(comp.actualTokens),
          est: short(comp.estimatedTotalMedian),
          diff: `${diffSign}${short(Math.abs(comp.diffTokens || 0))}`
        });
      } else {
        el('composition-gap').textContent = '—';
      }
    }
    setElText('attachment-total', session?.attachmentTotal ? range(session.attachmentTotal) + (incomplete ? t('tech.plusUnknownShort') : '') : '—');
    setElText('steps', session?.steps != null ? t('tech.stepsVal', { steps: fmt(session.steps), user: session.userMessages, assistant: session.assistantMessages }) : t('tech.stepsNone'));
    setElText('coverage', Array.isArray(session?.attachments)
      ? t('tech.coverageVal', {
        total: session.attachments.length,
        user: session.attachments.filter(f => f.source === 'user').length,
        assistant: session.attachments.filter(f => f.source === 'assistant').length,
        read: session.attachments.filter(f => f.chars > 0).length,
        unknown: session.unknownFiles,
        rescan: state.scanBusy ? t('tech.coverageRescan') : '',
        err: state.scanError ? t('tech.coverageErr', { err: translateBackendText(state.scanError) }) : ''
      })
      : (state.scanError ? translateBackendText(state.scanError) : t('tech.coverageScanning')));
    setElText('updated', t('tech.updatedVal', {
      req: state.requestAt ? new Date(state.requestAt).toLocaleTimeString() : t('tech.unread'),
      scan: state.scan ? new Date(state.scan.scannedAt).toLocaleTimeString() : t('tech.unfinished')
    }));
    const refreshBtn = el('refresh');
    if (refreshBtn) refreshBtn.disabled = state.scanBusy;
    scheduleLatestCallRefresh({ allowTimelineRefresh: false });


    if (typeof renderSessionBentoSections === 'function') renderSessionBentoSections();


    renderTurnFooterStats();
    syncOverflowMenuMetrics?.();
  }

  const MAX_FLUSH_BATCH_CALLS = 500;
  const MAX_FLUSH_BATCH_BYTES = 900 * 1024;
  const MAX_LIVE_RECORD_BODY_BYTES = 1024 * 1024;
  const utf8Encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;

  function getUtf8ByteLength(str) {
    const s = String(str ?? '');
    if (utf8Encoder) return utf8Encoder.encode(s).length;
    if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') return Buffer.byteLength(s, 'utf8');
    let bytes = 0;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code < 0x80) bytes += 1;
      else if (code < 0x800) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
        const next = s.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) { bytes += 4; i++; }
        else bytes += 3;
      } else bytes += 3;
    }
    return bytes;
  }

  const getSingleCallBodyBytes = call => 12 + getUtf8ByteLength(JSON.stringify(call));

  const getModelRank = (model, modelKey) => {
    const s = String(model || '').trim();
    if (!s) return 0;
    if (/^model_placeholder_/i.test(s)) return modelKey ? 2 : 1;
    return modelKey ? 3 : 2;
  };

  const getDateRank = call => {
    if (!call) return 0;
    const hasDate = Boolean(call.date && /^\d{4}-\d{2}-\d{2}/.test(String(call.date)));
    const isProv = call.dateIsProvisional === true || call.dateSource === 'provisional';
    if (isProv) return hasDate ? 1 : 0;
    let hasValidCreatedAt = false;
    if (call.created_at) {
      const dt = new Date(call.created_at);
      hasValidCreatedAt = !Number.isNaN(dt.getTime());
    }
    if (call.dateSource === 'transcript' && (hasDate || hasValidCreatedAt)) return 4;
    if (hasValidCreatedAt) return 3;
    if (hasDate) return 2;
    return 0;
  };

  const resolveWatermarkDate = call => {
    if (!call) return '';
    const isProv = call.dateIsProvisional === true || call.dateSource === 'provisional';
    if (!isProv && call.created_at) {
      const dt = new Date(call.created_at);
      if (!Number.isNaN(dt.getTime())) return formatLocalYmd(dt);
    }
    return (call.date && /^\d{4}-\d{2}-\d{2}/.test(String(call.date))) ? String(call.date).slice(0, 10) : '';
  };

  function rawRevIsPresent(val) {
    return val !== null && val !== '';
  }

  const extractSourceRevision = row => {
    if (!row || typeof row !== 'object') return null;
    const raw = row.sourceRevision ?? row.revision ?? row.metadataRevision;
    if (raw !== undefined && rawRevIsPresent(raw)) {
      const num = Number(raw);
      if (Number.isFinite(num)) return num;
    }
    const rawUpdated = row.updated_at ?? row.sourceUpdatedAt;
    if (rawUpdated !== undefined && rawRevIsPresent(rawUpdated)) {
      const ts = typeof rawUpdated === 'number' ? rawUpdated : Date.parse(String(rawUpdated));
      if (Number.isFinite(ts)) return ts;
    }
    return null;
  };

  const compareSourceRevision = (incRev, baseRev) => {
    const a = typeof incRev === 'number' && Number.isFinite(incRev) ? incRev : null;
    const b = typeof baseRev === 'number' && Number.isFinite(baseRev) ? baseRev : null;
    if (a === null && b === null) return 0;
    if (a !== null && b === null) return 1;
    if (a === null && b !== null) return -1;
    if (a === b) return 0;
    return a > b ? 1 : -1;
  };

  const compareWatermarkUsage = (a, b) => {
    const totDiff = (a?.tot || 0) - (b?.tot || 0);
    if (totDiff !== 0) return totDiff;
    const outDiff = (a?.out || 0) - (b?.out || 0);
    if (outDiff !== 0) return outDiff;
    const cwDiff = (a?.cw || 0) - (b?.cw || 0);
    if (cwDiff !== 0) return cwDiff;
    return (a?.cw1h || 0) - (b?.cw1h || 0);
  };

  const canAdoptNextDate = (nextWm, prevWm) => {
    if (!prevWm) return Boolean(nextWm?.date);
    const nextDateRank = nextWm?.dateRank || 0;
    const prevDateRank = prevWm?.dateRank || 0;
    if (nextDateRank > prevDateRank) return Boolean(nextWm?.date);
    if (nextDateRank < prevDateRank) return false;
    if (!nextWm?.date) return false;
    if (!prevWm?.date) return true;
    const usageCmp = compareWatermarkUsage(nextWm, prevWm);
    const revCmp = compareSourceRevision(nextWm.sourceRevision, prevWm.sourceRevision);
    const hasExplicitRevPair = nextWm.sourceRevision !== null && nextWm.sourceRevision !== undefined
      && prevWm.sourceRevision !== null && prevWm.sourceRevision !== undefined;
    if (nextDateRank >= 2) {
      if (revCmp > 0 && (hasExplicitRevPair || usageCmp >= 0)) return true;
      if (usageCmp > 0 && revCmp >= 0) return true;
      return nextWm.date === prevWm.date && (nextWm.createdAt || '') === (prevWm.createdAt || '') && revCmp >= 0 && usageCmp >= 0;
    }
    return nextWm.date < prevWm.date;
  };

  const getFinalCallWatermark = call => {
    const cw = Math.max(0, Number(call?.cacheWriteTokens ?? call?.cacheCreationInputTokens ?? 0) || 0);
    const cw1h = Math.max(0, Number(call?.cacheWrite1hTokens ?? call?.cacheCreation1hInputTokens ?? 0) || 0);
    return {
      inp: call?.inputTokens || 0,
      failed: isRendererFailedCall(call),
      explicitSuccess: call?.explicitSuccess ?? (call?.outcomeStatus === 'success'),
      cw,
      cw1h,
      cap: call?.cacheTokens || 0,
      tot: (call?.inputTokens || 0) + cw + (call?.cacheTokens || 0) + (call?.outputTokens || 0),
      out: call?.outputTokens || 0,
      model: String(call?.model || '').trim(),
      modelKey: String(call?.modelKey || '').trim(),
      isPriced: Boolean(call?.isPriced),
      costUSD: Number(call?.costUSD || 0),
      date: resolveWatermarkDate(call),
      createdAt: call?.created_at ? String(call.created_at) : '',
      dateSource: call?.dateSource ? String(call.dateSource) : '',
      dateRank: getDateRank(call),
      sourceRevision: extractSourceRevision(call),
      ...(call?.mergedFallbackKey ? { mergedFallbackKey: String(call.mergedFallbackKey) } : {})
    };
  };

  function hasWatermarkProgressed(nextWm, prevWm) {
    if (!prevWm) return true;
    if (prevWm.failed !== nextWm.failed) {
      const revision = compareSourceRevision(nextWm.sourceRevision, prevWm.sourceRevision);
      return revision > 0 || (revision === 0 && (prevWm.failed ? Boolean(nextWm.explicitSuccess) : !prevWm.explicitSuccess));
    }
    const revCmp = compareSourceRevision(nextWm.sourceRevision, prevWm.sourceRevision);
    const hasExplicitRevPair = nextWm.sourceRevision !== null && nextWm.sourceRevision !== undefined
      && prevWm.sourceRevision !== null && prevWm.sourceRevision !== undefined;
    if (hasExplicitRevPair && revCmp > 0) return true;
    const usageCmp = compareWatermarkUsage(nextWm, prevWm);
    if (!(hasExplicitRevPair && revCmp < 0) && usageCmp > 0) return true;
    if (getModelRank(nextWm.model, nextWm.modelKey) > getModelRank(prevWm.model, prevWm.modelKey)) return true;
    if (!prevWm.modelKey && Boolean(nextWm.modelKey)) return true;
    if (!prevWm.isPriced && Boolean(nextWm.isPriced)) return true;
    const nextDateRank = nextWm.dateRank || 0;
    const prevDateRank = prevWm.dateRank || 0;
    if (nextDateRank > prevDateRank) return true;
    const usageRegressed = usageCmp < 0;
    if (!usageRegressed && revCmp > 0) return true;
    if (!usageRegressed && revCmp >= 0 && ((nextWm.cw || 0) !== (prevWm.cw || 0) || (nextWm.cw1h || 0) !== (prevWm.cw1h || 0))) {
      return true;
    }
    const takeNextDate = canAdoptNextDate(nextWm, prevWm);
    if (
      takeNextDate &&
      nextDateRank >= 2 &&
      nextDateRank === prevDateRank &&
      Boolean(nextWm.date) &&
      (
        nextWm.date !== prevWm.date ||
        (nextDateRank >= 3 && Boolean(nextWm.createdAt) && nextWm.createdAt !== (prevWm.createdAt || ''))
      )
    ) {
      return true;
    }
    const hasUnacceptedDate = Boolean(prevWm.date) && Boolean(nextWm.date) && nextWm.date !== prevWm.date && !takeNextDate;
    if (!usageRegressed && revCmp >= 0 && !hasUnacceptedDate && nextWm.isPriced && !(prevWm.costUSD > 0) && nextWm.costUSD > 0) return true;
    if (!usageRegressed && revCmp >= 0 && !hasUnacceptedDate && !prevWm.mergedFallbackKey && Boolean(nextWm.mergedFallbackKey)) return true;
    return false;
  }

  function mergeWatermarks(prevWm, nextWm) {
    if (!prevWm) return { ...nextWm };
    const nextRank = getModelRank(nextWm.model, nextWm.modelKey);
    const prevRank = getModelRank(prevWm.model, prevWm.modelKey);
    const nextDateRank = nextWm.dateRank || 0;
    const prevDateRank = prevWm.dateRank || 0;
    const usageCmp = compareWatermarkUsage(nextWm, prevWm);
    const revCmp = compareSourceRevision(nextWm.sourceRevision, prevWm.sourceRevision);
    const hasExplicitRevPair = nextWm.sourceRevision !== null && nextWm.sourceRevision !== undefined
      && prevWm.sourceRevision !== null && prevWm.sourceRevision !== undefined;
    const isStaleExplicitRev = hasExplicitRevPair && revCmp < 0;
    const takeNextUsage = !isStaleExplicitRev && (
      (hasExplicitRevPair && revCmp > 0)
      || (prevWm.failed && !nextWm.failed && revCmp >= 0)
      || usageCmp > 0
      || (usageCmp === 0 && revCmp >= 0)
    );
    const takeNextDate = !isStaleExplicitRev && canAdoptNextDate(nextWm, prevWm);
    const mergedSourceRevision = revCmp >= 0
      ? (nextWm.sourceRevision ?? prevWm.sourceRevision ?? null)
      : (prevWm.sourceRevision ?? null);
    let mergedCost = takeNextUsage
      ? (nextWm.isPriced ? (nextWm.costUSD || 0) : 0)
      : (prevWm.isPriced ? (prevWm.costUSD || 0) : 0);
    if (!isStaleExplicitRev && nextWm.isPriced && !prevWm.isPriced) {
      mergedCost = nextWm.costUSD || 0;
    }
    const mergedFailed = isStaleExplicitRev ? prevWm.failed : nextWm.failed;
    const mergedExplicitSuccess = isStaleExplicitRev ? prevWm.explicitSuccess : nextWm.explicitSuccess;
    return {
      failed: mergedFailed,
      explicitSuccess: mergedExplicitSuccess,
      inp: takeNextUsage ? (nextWm.inp ?? 0) : (prevWm.inp ?? 0),
      cw: takeNextUsage ? (nextWm.cw ?? 0) : (prevWm.cw ?? 0),
      cw1h: takeNextUsage ? (nextWm.cw1h ?? 0) : (prevWm.cw1h ?? 0),
      cap: takeNextUsage ? (nextWm.cap ?? 0) : (prevWm.cap ?? 0),
      tot: takeNextUsage ? nextWm.tot : prevWm.tot,
      out: takeNextUsage ? nextWm.out : prevWm.out,
      model: nextRank >= prevRank && nextWm.model ? nextWm.model : prevWm.model,
      modelKey: nextWm.modelKey || prevWm.modelKey || '',
      isPriced: Boolean(prevWm.isPriced || nextWm.isPriced),
      costUSD: mergedFailed ? 0 : mergedCost,
      date: takeNextDate ? nextWm.date : (prevWm.date || nextWm.date || ''),
      createdAt: takeNextDate ? (nextWm.createdAt || '') : (prevWm.createdAt || ''),
      dateSource: takeNextDate ? (nextWm.dateSource || '') : (prevWm.dateSource || ''),
      dateRank: Math.max(prevDateRank, nextDateRank),
      sourceRevision: mergedSourceRevision,
      ...((prevWm.mergedFallbackKey || nextWm.mergedFallbackKey) ? { mergedFallbackKey: prevWm.mergedFallbackKey || nextWm.mergedFallbackKey } : {})
    };
  }

  function mergePendingCallData(prevCall, nextCall) {
    if (!prevCall) return nextCall;
    const prevWm = getFinalCallWatermark(prevCall);
    const nextWm = getFinalCallWatermark(nextCall);
    const merged = { ...nextCall };
    if (!merged.mergedFallbackKey && prevCall.mergedFallbackKey) merged.mergedFallbackKey = prevCall.mergedFallbackKey;
    const usageCmp = compareWatermarkUsage(nextWm, prevWm);
    const revCmp = compareSourceRevision(nextWm.sourceRevision, prevWm.sourceRevision);
    const hasExplicitRevPair = nextWm.sourceRevision !== null && nextWm.sourceRevision !== undefined
      && prevWm.sourceRevision !== null && prevWm.sourceRevision !== undefined;
    if (prevWm.failed !== nextWm.failed && !hasWatermarkProgressed(nextWm, prevWm)) return prevCall;
    if (hasExplicitRevPair && revCmp < 0) return prevCall;
    const takePrevUsage = hasExplicitRevPair
      ? (revCmp === 0 && !prevWm.failed && usageCmp < 0)
      : (!prevWm.failed && (usageCmp < 0 || (usageCmp === 0 && revCmp < 0)));
    if (takePrevUsage) {
      merged.inputTokens = prevCall.inputTokens;
      if (prevWm.cw > 0) {
        merged.cacheWriteTokens = prevWm.cw;
        merged.cacheCreationInputTokens = prevWm.cw;
        if (prevWm.cw1h > 0) {
          merged.cacheWrite1hTokens = prevWm.cw1h;
          if (prevCall.cacheWrite5mTokens != null) merged.cacheWrite5mTokens = prevCall.cacheWrite5mTokens;
        } else {
          delete merged.cacheWrite1hTokens;
          delete merged.cacheWrite5mTokens;
        }
      } else {
        delete merged.cacheWriteTokens;
        delete merged.cacheCreationInputTokens;
        delete merged.cacheWrite1hTokens;
        delete merged.cacheWrite5mTokens;
      }
      merged.cacheTokens = prevCall.cacheTokens;
      merged.cacheReadTokens = prevCall.cacheReadTokens;
      merged.outputTokens = prevCall.outputTokens;
      merged.thinkingTokens = prevCall.thinkingTokens;
      merged.responseTokens = prevCall.responseTokens;
      merged.totalTokens = prevCall.totalTokens;
    }
    const takeNextDate = canAdoptNextDate(nextWm, prevWm);
    const takePrevDate = !takeNextDate && Boolean(prevWm.date || (prevWm.dateRank || 0) > (nextWm.dateRank || 0));
    if (takePrevDate) {
      merged.date = prevCall.date;
      merged.created_at = prevCall.created_at;
      if (prevCall.dateSource !== undefined) merged.dateSource = prevCall.dateSource;
      else delete merged.dateSource;
      merged.dateIsProvisional = prevCall.dateIsProvisional;
      if (prevCall.timestamp !== undefined) merged.timestamp = prevCall.timestamp;
    }
    if (revCmp < 0 && prevWm.sourceRevision !== null) {
      merged.sourceRevision = prevWm.sourceRevision;
    } else if (nextWm.sourceRevision !== null) {
      merged.sourceRevision = nextWm.sourceRevision;
    } else {
      delete merged.sourceRevision;
    }
    if (getModelRank(prevWm.model, prevWm.modelKey) > getModelRank(nextWm.model, nextWm.modelKey)) {
      merged.model = prevCall.model;
    }
    if (!merged.requestedModel && prevCall.requestedModel) {
      merged.requestedModel = prevCall.requestedModel;
    }
    if (!merged.requestedModelRaw && prevCall.requestedModelRaw) {
      merged.requestedModelRaw = prevCall.requestedModelRaw;
    }
    if (!nextWm.modelKey && prevWm.modelKey) {
      merged.modelKey = prevCall.modelKey;
    }
    if (typeof calculateRequestApiCost === 'function' && (merged.model || merged.modelKey)) {
      const recalc = calculateRequestApiCost(merged);
      if (recalc.isPriced) {
        merged.modelKey = recalc.modelKey;
        merged.isPriced = true;
        merged.costUSD = isRendererFailedCall(merged) ? 0 : (recalc.costUSD ?? 0);
      }
    } else if (!nextWm.isPriced && prevWm.isPriced) {
      merged.isPriced = prevCall.isPriced;
      merged.costUSD = prevCall.costUSD;
    } else if (nextWm.isPriced && prevWm.isPriced && (takePrevUsage || takePrevDate) && (prevWm.costUSD || 0) > (nextWm.costUSD || 0)) {
      merged.costUSD = prevCall.costUSD;
    }
    if (isRendererFailedCall(merged)) merged.costUSD = 0;
    return merged;
  }

  function takeNextPendingBatch(pendingMap) {
    const chunk = [];
    const snap = [];
    let totalBytes = 12; // '{"calls":[]}'
    for (const call of pendingMap.values()) {
      if (chunk.length >= MAX_FLUSH_BATCH_CALLS) break;
      const itemBytes = getUtf8ByteLength(JSON.stringify(call));
      if (12 + itemBytes > MAX_FLUSH_BATCH_BYTES) continue;
      const addedBytes = (chunk.length > 0 ? 1 : 0) + itemBytes;
      if (chunk.length > 0 && totalBytes + addedBytes > MAX_FLUSH_BATCH_BYTES) break;
      chunk.push(call);
      snap.push({ callId: call.callId, wm: getFinalCallWatermark(call) });
      totalBytes += addedBytes;
    }
    return { chunk, snap };
  }

  function commitConfirmedEntries(entries) {
    for (const entry of entries) {
      state.quarantinedOversizeMap?.delete(entry.callId);
      const curSynced = state.syncedFinalMap.get(entry.callId);
      const nextSynced = mergeWatermarks(curSynced, entry.wm);
      state.syncedFinalMap.set(entry.callId, nextSynced);
      const curPending = state.pendingFinalCalls.get(entry.callId);
      if (curPending && !hasWatermarkProgressed(getFinalCallWatermark(curPending), nextSynced)) {
        state.pendingFinalCalls.delete(entry.callId);
      }
    }
  }

  const EXPLICIT_OVERSIZE_RE = /\b413\b|payload\s+too\s+large|entity\s+too\s+large|body\s+too\s+large|(?:payload|body|size|record|message|batch|bytes?)\b.*(?:exceeds?|exceeded|over)\b|(?:exceeds?|exceeded|over)\b.*(?:\d+\s*(?:kib|mib|kb|mb|bytes?)|(?:size|payload|body)\s*(?:limit|max))|传输体积超限|体积超限|超出上限|超过.*上限/i;

  function isExplicitOversizeError(recRes) {
    if (!recRes || typeof recRes !== 'object') return false;
    if (recRes.status === 413) return true;
    if (recRes.code === 'PAYLOAD_TOO_LARGE' || recRes.code === 'OVERSIZE' || recRes.phase === 'oversize_guard') return true;
    return EXPLICIT_OVERSIZE_RE.test(String(recRes.error || ''));
  }

  function quarantineOversizedEntry(callId, wm) {
    if (!state.quarantinedOversizeMap) state.quarantinedOversizeMap = new Map();
    const prevQuarantined = state.quarantinedOversizeMap.get(callId);
    state.quarantinedOversizeMap.set(callId, mergeWatermarks(prevQuarantined, wm));
    const curPending = state.pendingFinalCalls.get(callId);
    if (curPending && !hasWatermarkProgressed(getFinalCallWatermark(curPending), wm) && getSingleCallBodyBytes(curPending) > MAX_FLUSH_BATCH_BYTES) {
      state.pendingFinalCalls.delete(callId);
    }
  }

  async function flushPendingFinalCalls(triggerSyncEvenIfUnchanged) {
    if (triggerSyncEvenIfUnchanged && state.flushFinalsBusy) {
      state.pendingFlushForceSync = true;
    }
    if (state.flushFinalsBusy || state.disposed || !state.pendingFinalCalls?.size) return;
    if (Date.now() < (state.nextFlushRetryAt || 0)) return;
    state.flushFinalsBusy = true;
    let anySucceeded = false;
    let anyChanged = false;
    let failedDuringLoop = false;
    try {
      while (!state.disposed && state.pendingFinalCalls.size > 0) {
        if (Date.now() < (state.nextFlushRetryAt || 0)) break;
        const { chunk, snap } = takeNextPendingBatch(state.pendingFinalCalls);
        if (!chunk.length) break;
        const recRes = await recordModelCallsRemote(chunk);
        if (state.disposed) break;
        if (recRes?.ok === true) {
          anySucceeded = true;
          if (recRes.changed) anyChanged = true;
          commitConfirmedEntries(snap);
        } else {
          failedDuringLoop = true;
          state.nextFlushRetryAt = Date.now() + (document.hidden ? 15000 : 3000);
          break;
        }
      }
      if (!state.disposed && !failedDuringLoop && state.pendingFinalCalls.size > 0 && Date.now() >= (state.nextOversizeRetryAt || 0)) {
        const oversizedItems = [];
        for (const call of state.pendingFinalCalls.values()) {
          const singleBytes = getSingleCallBodyBytes(call);
          if (singleBytes > MAX_FLUSH_BATCH_BYTES) {
            oversizedItems.push({ call, singleBytes, wm: getFinalCallWatermark(call) });
          }
        }
        for (const item of oversizedItems) {
          if (state.disposed) break;
          if (!state.pendingFinalCalls.has(item.call.callId)) continue;
          const isLiveHttpMode = (typeof window !== 'undefined' && typeof window.contextMeterAPI?.recordCalls !== 'function' && hasLiveHttpBridge())
            || shouldPreferLiveHost(typeof window?.contextMeterAPI?.recordCalls === 'function', '/record-calls');
          if (isLiveHttpMode && item.singleBytes > MAX_LIVE_RECORD_BODY_BYTES) {
            quarantineOversizedEntry(item.call.callId, item.wm);
            console.warn(`Context Meter: 单条调用记录超过实时通道 1MiB 上限 (${item.singleBytes} bytes)，已隔离跳过: ${item.call.callId}`);
            continue;
          }
          const recRes = await recordModelCallsRemote([item.call]);
          if (state.disposed) break;
          if (recRes?.ok === true) {
            anySucceeded = true;
            if (recRes.changed) anyChanged = true;
            state.nextOversizeRetryAt = 0;
            commitConfirmedEntries([{ callId: item.call.callId, wm: item.wm }]);
          } else if ((isLiveHttpMode && (item.singleBytes > MAX_LIVE_RECORD_BODY_BYTES || recRes?.status === 413)) || isExplicitOversizeError(recRes)) {
            quarantineOversizedEntry(item.call.callId, item.wm);
            console.warn(`Context Meter: 超大调用记录入账被拒绝，已隔离跳过: ${item.call.callId}`);
          } else {
            failedDuringLoop = true;
            const retryAt = Date.now() + (document.hidden ? 15000 : 3000);
            state.nextOversizeRetryAt = retryAt;
            state.nextFlushRetryAt = retryAt;
            break;
          }
        }
      }
      if (!state.disposed && !failedDuringLoop && state.pendingFinalCalls.size > 0 && (state.nextOversizeRetryAt || 0) > Date.now()) {
        const { chunk: remainingNormal } = takeNextPendingBatch(state.pendingFinalCalls);
        if (!remainingNormal.length) {
          state.nextFlushRetryAt = state.nextOversizeRetryAt;
        }
      }
      if (!state.disposed && anySucceeded) {
        if (!failedDuringLoop && state.pendingFinalCalls.size === 0) {
          state.nextFlushRetryAt = 0;
          state.nextOversizeRetryAt = 0;
        }
        if (triggerSyncEvenIfUnchanged || state.pendingFlushForceSync || anyChanged) {
          state.pendingFlushForceSync = false;
          automaticHistorySyncPending = true;
          syncPendingAutomaticHistory();
        }
        if (typeof scheduleQuotaPostTurnRefresh === 'function') {
          scheduleQuotaPostTurnRefresh();
        }
      }
    } finally {
      state.flushFinalsBusy = false;
      if (anySucceeded && !state.disposed && state.pendingFinalCalls.size > 0 && Date.now() >= (state.nextFlushRetryAt || 0)) {
        void flushPendingFinalCalls(true);
      }
    }
  }

  function getRendererCsrfToken() {
    const direct = typeof window !== 'undefined' ? window.__APP_CONFIG__?.csrfToken : null;
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    try {
      const stored = typeof window !== 'undefined' ? window.localStorage?.getItem?.('agy_session_csrf_token') : null;
      if (typeof stored === 'string' && stored.trim()) return stored.trim();
    } catch { }
    return '';
  }

  function resolveDefaultBudgetFallbackForCompaction(baseLatest) {
    if (baseLatest?.budget && baseLatest.budget > 0) return baseLatest.budget;
    if (state.scan?.preCompactLatest?.budget && state.scan.preCompactLatest.budget > 0) {
      return state.scan.preCompactLatest.budget;
    }
    if (state.latest?.budget && state.latest.budget > 0) return state.latest.budget;
    return null;
  }

  function resolveEffectiveLatestWithCompaction(candidateLatest, candidateMeta = null, candidateGenIndex = -1) {
    const scanSession = state.scan?.session || null;
    const scanCpIdx = Number.isInteger(scanSession?.lastCheckpointIndex) ? scanSession.lastCheckpointIndex : -1;
    const scanGenCount = Number.isFinite(Number(state.scan?.generatorCount)) ? Number(state.scan.generatorCount) : -1;
    const hCwu = (state.hostContextWindowUsage && state.hostContextWindowUsage.cascadeId === state.route)
      ? state.hostContextWindowUsage
      : null;
    const hostCpActive = Boolean(hCwu?.estimatedAfterCompaction);
    const hostStepIdx = Number.isInteger(hCwu?.lastStepIndex) ? hCwu.lastStepIndex : -1;
    const hostGenIdx = Number.isInteger(hCwu?.generatorMetadataIndex) ? hCwu.generatorMetadataIndex : -1;

    const effectiveCpIdx = Math.max(scanCpIdx, hostCpActive ? Math.max(0, hostStepIdx) : -1);
    if (effectiveCpIdx < 0 && !hostCpActive) {
      return withStepError(candidateLatest, candidateMeta);
    }

    if (candidateLatest && !candidateLatest.compacted) {
      const rowMaxStep = typeof extractGeneratorMaxStep === 'function'
        ? extractGeneratorMaxStep(candidateMeta)
        : -1;
      const hasOutcome = candidateLatest.actual !== null || Boolean(candidateLatest.error);
      if (rowMaxStep >= 0) {
        if (rowMaxStep > effectiveCpIdx && hasOutcome) {
          if (hCwu && hCwu.estimatedAfterCompaction && (hostStepIdx < 0 || rowMaxStep > hostStepIdx)) {
            hCwu.estimatedAfterCompaction = false;
          }
          return withStepError(candidateLatest, candidateMeta);
        }
      } else if (hasOutcome) {
        const lastModelStep = Number.isInteger(scanSession?.lastModelStepAt)
          ? scanSession.lastModelStepAt
          : (Number.isInteger(scanSession?.lastAssistantAt) ? scanSession.lastAssistantAt : -1);
        // 若旧检查点之后已存在真实模型/工具步，证明 scanCpIdx 是早先已被超越的历史检查点（二次压缩期间亦应保持压缩前真实用量，避免误拿旧检查点重算）
        const scanAlreadyHasPostModelStep = scanCpIdx >= 0 && lastModelStep > scanCpIdx && !hostCpActive;
        const isCompactingCurrentRoute = Boolean(state.compacting && state.compacting.cascadeId === state.route);
        const genAdvancedPastScan = !isCompactingCurrentRoute && scanCpIdx >= 0 && scanGenCount > 0 && candidateGenIndex >= scanGenCount && !hostCpActive;
        const genAdvancedPastHost = !isCompactingCurrentRoute && hostCpActive && hostGenIdx >= 0 && candidateGenIndex > hostGenIdx;
        if (scanAlreadyHasPostModelStep || genAdvancedPastScan || genAdvancedPastHost) {
          if (hCwu && hCwu.estimatedAfterCompaction) {
            hCwu.estimatedAfterCompaction = false;
          }
          return withStepError(candidateLatest, candidateMeta);
        }
      }
    }

    if (typeof buildPostCompactSummary === 'function') {
      const baseRef = (candidateLatest && !candidateLatest.compacted)
        ? {
          ...(state.scan?.preCompactLatest || state.latest || {}),
          ...candidateLatest,
          budget: candidateLatest.budget || resolveDefaultBudgetFallbackForCompaction(candidateLatest),
          model: candidateLatest.model || state.scan?.preCompactLatest?.model || state.latest?.model || '',
          modelId: candidateLatest.modelId || state.scan?.preCompactLatest?.modelId || state.latest?.modelId || null,
          modelRaw: candidateLatest.modelRaw || state.scan?.preCompactLatest?.modelRaw || state.latest?.modelRaw || '',
          speed: candidateLatest.speed || state.latest?.speed || state.scan?.preCompactLatest?.speed || null
        }
        : (state.scan?.preCompactLatest || candidateLatest || state.latest || null);
      const compactedObj = buildPostCompactSummary({
        session: scanSession,
        postCheckpointAttachmentTotal: scanSession?.postCheckpointAttachmentTotal,
        system: scanSession?.groups?.system,
        definitions: scanSession?.groups?.definitions,
        previousLatest: baseRef,
        hostContextWindowUsage: hCwu,
        defaultBudgetFallback: resolveDefaultBudgetFallbackForCompaction(baseRef)
      });
      return withStepError(compactedObj, null);
    }

    return withStepError(candidateLatest, candidateMeta);
  }

  async function requestPoll(generation, id) {
    state.requestBusy = true;
    const controller = new AbortController(); state.controllers.add(controller);
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const csrf = getRendererCsrfToken(); if (!csrf) throw new Error('后台尚未就绪');
      const fromCache = Boolean(state.restoredFromCache);
      const prevCount = state.count || 0;
      let offset = Math.max(0, prevCount - 3);
      const fetchMeta = off => fetch('/exa.language_server_pb.LanguageServerService/GetCascadeTrajectoryGeneratorMetadata', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', 'x-codeium-csrf-token': csrf }, body: JSON.stringify({ cascadeId: id, generatorMetadataOffset: off, includeMessages: false }), signal: controller.signal });
      let response = await fetchMeta(offset);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      let data = await response.json(); if (generation !== state.generation || state.disposed || !sameRouteId(id, state.route)) return;
      let rows = data.generatorMetadata || [];
      if (fromCache && offset > 0 && (!rows.length || offset + rows.length < prevCount)) {
        offset = 0;
        response = await fetchMeta(0);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        data = await response.json(); if (generation !== state.generation || state.disposed || !sameRouteId(id, state.route)) return;
        rows = data.generatorMetadata || [];
      }
      state.restoredFromCache = false;
      const nextCount = rows.length ? offset + rows.length : 0;
      if (fromCache && nextCount < prevCount) {
        sessionSnapshotCache.delete(id);
        state.sessionCallsMap?.clear();
        if (!nextCount) Object.assign(state, { latest: null, displayedCallRecord: null, displayedCallSig: '', lastSpeedEval: null });
      }
      state.count = nextCount;
      if (!state.sessionCallsMap) state.sessionCallsMap = new Map();
      if (!state.syncedFinalMap) state.syncedFinalMap = new Map();
      if (!state.pendingFinalCalls) state.pendingFinalCalls = new Map();
      if (!state.quarantinedOversizeMap) state.quarantinedOversizeMap = new Map();
      const wasHydrated = Boolean(state.callsHydrated);
      let hasNewOrProgressedPending = false;
      const modelConfigsList = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
      const slotNumForKey = (k, baseId) => {
        if (!k) return 0;
        if (k === baseId) return 1;
        const prefix = baseId + '@';
        if (k.startsWith(prefix)) {
          const suf = k.slice(prefix.length);
          if (/^\d+$/.test(suf)) return Number(suf);
        }
        return 0;
      };
      const findStepSlots = (baseId) => {
        const slots = [];
        for (const [k, v] of state.sessionCallsMap.entries()) {
          const n = slotNumForKey(k, baseId);
          if (n > 0) slots.push({ key: k, n, prior: v });
        }
        slots.sort((a, b) => a.n - b.n);
        return slots;
      };
      const claimedLegacySlotKeys = new Set();
      const getClaimedSlotMax = (baseId) => {
        let maxN = 0;
        const bump = (k) => {
          const n = slotNumForKey(k, baseId);
          if (n > maxN) maxN = n;
        };
        for (const [k, v] of state.sessionCallsMap.entries()) {
          bump(k);
          if (v?.mergedFallbackKey) bump(v.mergedFallbackKey);
        }
        for (const [k, v] of state.pendingFinalCalls.entries()) {
          bump(k);
          if (v?.mergedFallbackKey) bump(v.mergedFallbackKey);
        }
        for (const [k, v] of state.syncedFinalMap.entries()) {
          bump(k);
          if (v?.mergedFallbackKey) bump(v.mergedFallbackKey);
        }
        for (const k of state.quarantinedOversizeMap.keys()) {
          bump(k);
        }
        for (const k of claimedLegacySlotKeys) {
          bump(k);
        }
        return maxN;
      };
      const getExactDatedTs = (rec) => {
        if (!rec || rec.dateIsProvisional || rec.dateSource === 'provisional') return null;
        if (Number.isFinite(Number(rec.timestamp)) && Number(rec.timestamp) > 0) return Number(rec.timestamp);
        if (rec.created_at) {
          const parsed = Date.parse(rec.created_at);
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
        }
        return null;
      };
      const hasExactFullUsage = (a, b) => (
        (a.inputTokens || 0) === (b.inputTokens || 0)
        && (a.cacheReadTokens ?? a.cacheTokens ?? 0) === (b.cacheReadTokens ?? b.cacheTokens ?? 0)
        && (a.cacheWriteTokens ?? a.cacheCreationInputTokens ?? 0) === (b.cacheWriteTokens ?? b.cacheCreationInputTokens ?? 0)
        && (a.cacheWrite1hTokens ?? a.cacheCreation1hInputTokens ?? 0) === (b.cacheWrite1hTokens ?? b.cacheCreation1hInputTokens ?? 0)
        && (a.outputTokens || 0) === (b.outputTokens || 0)
      );
      const arePollModelsCompatible = (a, b) => {
        if (!a || !b) return false;
        const resolveBucket = typeof __AGContextMeterCore !== 'undefined' && typeof __AGContextMeterCore?.resolveModelUsageBucket === 'function'
          ? __AGContextMeterCore.resolveModelUsageBucket
          : null;
        if (resolveBucket) {
          const ba = resolveBucket(a, modelConfigsList);
          const bb = resolveBucket(b, modelConfigsList);
          if (!ba?.isAttributed || !bb?.isAttributed) return true;
          if (ba.modelKey === bb.modelKey) return true;
          const aOrch = ba.modelKey === 'orchestrator' || String(a.modelExactId || a.model || '').toLowerCase().includes('orchestrator');
          const bOrch = bb.modelKey === 'orchestrator' || String(b.modelExactId || b.model || '').toLowerCase().includes('orchestrator');
          return aOrch && bOrch;
        }
        const ma = normalizeModelId ? normalizeModelId(a.model || a.modelKey || '') : String(a.model || a.modelKey || '').toLowerCase();
        const mb = normalizeModelId ? normalizeModelId(b.model || b.modelKey || '') : String(b.model || b.modelKey || '').toLowerCase();
        if (!ma || !mb) return true;
        return ma === mb;
      };
      const parsedRows = [];
      for (let i = 0; i < rows.length; i++) {
        const call = parseGeneratorCall ? parseGeneratorCall(rows[i], id, 'desktop', { cascadeModelConfigs: modelConfigsList }) : null;
        if (!call || !call.callId) continue;
        const rowIndex = offset + i;
        const isIdLess = call.stepIndex != null && call.callId === id + '#' + call.stepIndex;
        if (call.stepIndex != null) call.generatorRowIndex = rowIndex;
        parsedRows.push({ rowIndex, call, isIdLess, resolved: false, matchedByRowIdx: false, skip: false });
      }
      const retireSlotForExplicit = (entry, slot) => {
        const prior = slot.prior;
        if (prior.status !== 'streaming' && entry.call.status === 'streaming') {
          entry.skip = true;
          return false;
        }
        let nextCall = entry.call;
        if (prior.status !== 'streaming' && nextCall.status !== 'streaming') {
          const mergedPrior = mergePendingCallData(prior, nextCall);
          nextCall = {
            ...mergedPrior,
            callId: nextCall.callId,
            ...(nextCall.generatorRowIndex != null ? { generatorRowIndex: nextCall.generatorRowIndex } : {})
          };
        }
        if (!nextCall.mergedFallbackKey && /#\d+(?:@\d+)?$/.test(slot.key)) {
          nextCall = { ...nextCall, mergedFallbackKey: slot.key };
        }
        entry.call = nextCall;
        state.sessionCallsMap.delete(slot.key);
        state.pendingFinalCalls.delete(slot.key);
        return true;
      };
      // Pass A: Match already-indexed slots by generatorRowIndex first.
      for (const entry of parsedRows) {
        if (entry.call.stepIndex == null) continue;
        const baseId = id + '#' + entry.call.stepIndex;
        const slots = findStepSlots(baseId);
        if (entry.isIdLess) {
          const sameRowSlot = slots.find(s => s.prior?.generatorRowIndex === entry.rowIndex);
          if (sameRowSlot) {
            entry.call.callId = sameRowSlot.key;
            claimedLegacySlotKeys.add(sameRowSlot.key);
            entry.resolved = true;
          }
        } else {
          for (const slot of slots) {
            if (!slot.prior || slot.prior.generatorRowIndex !== entry.rowIndex) continue;
            entry.matchedByRowIdx = true;
            claimedLegacySlotKeys.add(slot.key);
            if (!retireSlotForExplicit(entry, slot)) break;
          }
        }
      }
      // Pass B: Claim or allocate slots for unindexed ID-less rows before explicit cold-hydration retirement.
      for (const entry of parsedRows) {
        if (!entry.isIdLess || entry.resolved) continue;
        const call = entry.call;
        const baseId = id + '#' + call.stepIndex;
        const slots = findStepSlots(baseId);
        const callTs = getExactDatedTs(call);
        const legacySlot = slots.find(s => {
          const prior = s.prior;
          if (!prior || prior.generatorRowIndex != null || claimedLegacySlotKeys.has(s.key)) return false;
          if (callTs) {
            return getExactDatedTs(prior) === callTs && hasExactFullUsage(prior, call) && arePollModelsCompatible(prior, call);
          }
          return getExactDatedTs(prior) === null && hasExactFullUsage(prior, call) && arePollModelsCompatible(prior, call);
        }) || null;
        if (legacySlot) {
          call.callId = legacySlot.key;
          claimedLegacySlotKeys.add(legacySlot.key);
        } else {
          const maxClaimed = getClaimedSlotMax(baseId);
          if (maxClaimed > 0) call.callId = baseId + '@' + (maxClaimed + 1);
          claimedLegacySlotKeys.add(call.callId);
        }
        entry.resolved = true;
      }
      // Pass C: Retire remaining unindexed legacy slots for explicit-ID rows (cold hydration).
      for (const entry of parsedRows) {
        if (entry.isIdLess || entry.skip || entry.matchedByRowIdx || entry.call.stepIndex == null) continue;
        const call = entry.call;
        const baseId = id + '#' + call.stepIndex;
        const slots = findStepSlots(baseId);
        const callTs = getExactDatedTs(call);
        const curExplicit = state.sessionCallsMap.get(call.callId);
        const unindexedSlots = slots.filter(s => s.prior && s.prior.generatorRowIndex == null && !claimedLegacySlotKeys.has(s.key));
        let hydratedMatches = [];
        if (callTs) {
          const sameTsCompat = unindexedSlots.filter(s => getExactDatedTs(s.prior) === callTs && arePollModelsCompatible(s.prior, call));
          const exactMatches = sameTsCompat.filter(s => hasExactFullUsage(s.prior, call));
          if (exactMatches.length === 1) {
            hydratedMatches = exactMatches;
          } else if (exactMatches.length === 0) {
            if (call.status !== 'streaming') {
              const streamUpgradeMatches = sameTsCompat.filter(s => s.prior.status === 'streaming');
              if (streamUpgradeMatches.length === 1) hydratedMatches = streamUpgradeMatches;
            }
            if (hydratedMatches.length === 0) {
              const cRev = extractSourceRevision(call);
              if (cRev !== null) {
                const revMatches = sameTsCompat.filter(s => {
                  const pRev = extractSourceRevision(s.prior);
                  return pRev !== null && cRev !== pRev;
                });
                if (revMatches.length === 1) hydratedMatches = revMatches;
              }
            }
          }
        } else {
          const provExactMatches = unindexedSlots.filter(s => getExactDatedTs(s.prior) === null && hasExactFullUsage(s.prior, call) && arePollModelsCompatible(s.prior, call));
          if (provExactMatches.length === 1) hydratedMatches = provExactMatches;
        }
        if (hydratedMatches.length === 1) {
          const targetSlot = hydratedMatches[0];
          if ((!curExplicit?.mergedFallbackKey || curExplicit.mergedFallbackKey === targetSlot.key)
              && (!call.mergedFallbackKey || call.mergedFallbackKey === targetSlot.key)) {
            if (retireSlotForExplicit(entry, targetSlot)) claimedLegacySlotKeys.add(targetSlot.key);
          }
        }
      }
      // Pass D: Commit resolved rows in original order.
      for (const entry of parsedRows) {
        if (entry.skip) continue;
        let call = entry.call;
        if (call && call.callId) {
          const prevSessionCall = state.sessionCallsMap.get(call.callId);
          if (prevSessionCall && prevSessionCall.status !== 'streaming') {
            if (call.status === 'streaming') continue;
            const previous = getFinalCallWatermark(prevSessionCall), incoming = getFinalCallWatermark(call);
            if (previous.failed !== incoming.failed && !hasWatermarkProgressed(incoming, previous)) continue;
          }
          const prevSynced = state.syncedFinalMap.get(call.callId);
          const prevPending = state.pendingFinalCalls.get(call.callId);
          const prevQuarantined = state.quarantinedOversizeMap.get(call.callId);
          let effectiveCall = (prevSessionCall && call.status !== 'streaming' && prevSessionCall.status !== 'streaming')
            ? mergePendingCallData(prevSessionCall, call)
            : call;
          if (!effectiveCall.mergedFallbackKey && (prevSessionCall?.mergedFallbackKey || prevSynced?.mergedFallbackKey || prevPending?.mergedFallbackKey)) {
            effectiveCall = {
              ...effectiveCall,
              mergedFallbackKey: prevSessionCall?.mergedFallbackKey || prevSynced?.mergedFallbackKey || prevPending?.mergedFallbackKey
            };
          }
          const isNewLiveObservation = Boolean(
            (wasHydrated && !prevSessionCall) ||
            prevSessionCall?.liveRealtimeConfirmed === true ||
            (state.livePendingRequest && state.livePendingRequest.cascadeId === id && call.callId !== state.livePendingRequest.baselineCallId)
          );
          if (isNewLiveObservation) {
            const trackedReq = state.lastRequestedModelByCascade?.get?.(id);
            const useTrackedReq = !effectiveCall.requestedModel && trackedReq && (Date.now() - (trackedReq.ts || 0) < 300000);
            effectiveCall = {
              ...effectiveCall,
              ...(useTrackedReq ? {
                requestedModel: trackedReq.requestedModel,
                ...(trackedReq.requestedModelRaw ? { requestedModelRaw: trackedReq.requestedModelRaw } : {})
              } : {}),
              liveRealtimeConfirmed: true,
              liveObservedAtMs: prevSessionCall?.liveObservedAtMs || Date.now()
            };
          }
          if (prevPending && effectiveCall.status !== 'streaming' && prevPending.status !== 'streaming') {
            effectiveCall = mergePendingCallData(prevPending, effectiveCall);
          }
          if (effectiveCall.status === 'final') {
            if (prevSynced) {
              const effWm0 = getFinalCallWatermark(effectiveCall);
              const uCmp0 = compareWatermarkUsage(effWm0, prevSynced);
              const rCmp0 = compareSourceRevision(effWm0.sourceRevision, prevSynced.sourceRevision);
              const hasExplicitSyncedRev = prevSynced.sourceRevision !== null && prevSynced.sourceRevision !== undefined
                && effWm0.sourceRevision !== null && effWm0.sourceRevision !== undefined;
              const restoreSyncedUsage = hasExplicitSyncedRev
                ? (rCmp0 < 0 && prevSynced.inp !== undefined)
                : ((uCmp0 < 0 || (uCmp0 === 0 && rCmp0 < 0)) && !prevSynced.failed && prevSynced.inp !== undefined);
              const restoreSyncedDate = (prevSynced.dateRank || 0) >= 2 && Boolean(prevSynced.date) && !canAdoptNextDate(effWm0, prevSynced);
              const restoreSyncedRev = rCmp0 < 0 && prevSynced.sourceRevision !== null && prevSynced.sourceRevision !== undefined;
              if (restoreSyncedUsage || restoreSyncedDate || restoreSyncedRev) {
                effectiveCall = {
                  ...effectiveCall,
                  ...(restoreSyncedUsage ? {
                    inputTokens: prevSynced.inp,
                    cacheWriteTokens: prevSynced.cw || 0,
                    cacheCreationInputTokens: prevSynced.cw || 0,
                    cacheWrite1hTokens: prevSynced.cw1h || 0,
                    cacheWrite5mTokens: Math.max(0, (prevSynced.cw || 0) - (prevSynced.cw1h || 0)),
                    cacheTokens: prevSynced.cap,
                    cacheReadTokens: prevSynced.cap,
                    outputTokens: prevSynced.out,
                    totalTokens: prevSynced.tot
                  } : {}),
                  ...(restoreSyncedDate ? {
                    date: prevSynced.date,
                    created_at: prevSynced.createdAt || null,
                    ...(prevSynced.dateSource ? { dateSource: prevSynced.dateSource } : {}),
                    dateIsProvisional: false
                  } : {}),
                  ...(restoreSyncedRev ? { sourceRevision: prevSynced.sourceRevision } : {})
                };
                if (restoreSyncedDate && !prevSynced.dateSource) delete effectiveCall.dateSource;
                if (typeof calculateRequestApiCost === 'function' && (effectiveCall.model || effectiveCall.modelKey)) {
                  const recalc = calculateRequestApiCost(effectiveCall);
                  if (recalc.isPriced) {
                    effectiveCall.modelKey = recalc.modelKey;
                    effectiveCall.isPriced = true;
                    effectiveCall.costUSD = isRendererFailedCall(effectiveCall) ? 0 : (recalc.costUSD ?? 0);
                  }
                }
              }
            }
            if (getDateRank(effectiveCall) === 1) {
              let earliestProvDate = effectiveCall.date ? String(effectiveCall.date).slice(0, 10) : '';
              for (const ref of [prevPending, prevSynced, prevQuarantined]) {
                const refRank = ref ? (ref.dateRank !== undefined ? ref.dateRank : getDateRank(ref)) : 0;
                const refDate = ref?.date ? String(ref.date).slice(0, 10) : '';
                if (refRank === 1 && refDate && (!earliestProvDate || refDate < earliestProvDate)) {
                  earliestProvDate = refDate;
                }
              }
              if (earliestProvDate && earliestProvDate !== String(effectiveCall.date || '').slice(0, 10)) {
                effectiveCall = { ...effectiveCall, date: earliestProvDate, created_at: null, dateSource: 'provisional', dateIsProvisional: true };
                if (typeof calculateRequestApiCost === 'function' && (effectiveCall.model || effectiveCall.modelKey)) {
                  const recalc = calculateRequestApiCost(effectiveCall);
                  if (recalc.isPriced) {
                    effectiveCall.modelKey = recalc.modelKey;
                    effectiveCall.isPriced = true;
                    effectiveCall.costUSD = isRendererFailedCall(effectiveCall) ? 0 : (recalc.costUSD ?? 0);
                  }
                }
              }
            }
          }
          if (call.generatorRowIndex != null && effectiveCall.generatorRowIndex == null) {
            effectiveCall = { ...effectiveCall, generatorRowIndex: call.generatorRowIndex };
          }
          state.sessionCallsMap.set(call.callId, effectiveCall);
          if (['final', 'failed', 'canceled'].includes(effectiveCall.status)) {
            const wm = getFinalCallWatermark(effectiveCall);
            if (hasWatermarkProgressed(wm, prevSynced)) {
              if (prevQuarantined && !hasWatermarkProgressed(wm, prevQuarantined) && getSingleCallBodyBytes(effectiveCall) > MAX_FLUSH_BATCH_BYTES) {
                continue;
              }
              const prevPendingWm = prevPending ? getFinalCallWatermark(prevPending) : null;
              const progressedVsPending = hasWatermarkProgressed(wm, prevPendingWm);
              if (progressedVsPending) {
                hasNewOrProgressedPending = true;
                if (getSingleCallBodyBytes(effectiveCall) > MAX_FLUSH_BATCH_BYTES) {
                  state.nextOversizeRetryAt = 0;
                }
              }
              const hasExplicitPendingRev = prevPendingWm && prevPendingWm.sourceRevision !== null && prevPendingWm.sourceRevision !== undefined
                && wm.sourceRevision !== null && wm.sourceRevision !== undefined;
              const notRegressedVsPending = !prevPendingWm || (
                hasExplicitPendingRev
                  ? compareSourceRevision(wm.sourceRevision, prevPendingWm.sourceRevision) >= 0
                  : (
                    compareWatermarkUsage(wm, prevPendingWm) >= 0 &&
                    compareSourceRevision(wm.sourceRevision, prevPendingWm.sourceRevision) >= 0 &&
                    canAdoptNextDate(wm, prevPendingWm) &&
                    getModelRank(wm.model, wm.modelKey) >= getModelRank(prevPendingWm.model, prevPendingWm.modelKey) &&
                    (wm.dateRank || 0) >= (prevPendingWm.dateRank || 0) &&
                    (!prevPendingWm.modelKey || Boolean(wm.modelKey)) &&
                    (!prevPendingWm.isPriced || Boolean(wm.isPriced))
                  )
              );
              if (progressedVsPending || notRegressedVsPending) {
                const nextPendingCall = prevPending ? mergePendingCallData(prevPending, effectiveCall) : effectiveCall;
                state.pendingFinalCalls.set(call.callId, nextPendingCall);
              }
            }
          }
        }
      }
      state.callsHydrated = true;
      state.sessionCalls = Array.from(state.sessionCallsMap.values());
      const currentMain = buildAuthoritativeMainTurns().turns.flatMap(t => t.calls);
      state.sessionCostTotal = summarizeCallsRealModelCostUsd(currentMain)
        + summarizeCallsRealModelCostUsd(collectDeduplicatedSessionSubagentCalls(currentMain));

      // 清除等待首字计时器与排队->调度状态流转（禁止用轮询时间戳伪造分块间隔）
      const newestPollCall = state.sessionCalls.length ? state.sessionCalls[state.sessionCalls.length - 1] : null;
      if (newestPollCall) {
        if (state.livePendingRequest && state.livePendingRequest.cascadeId === id) {
          const isNewCall = newestPollCall.callId !== state.livePendingRequest.baselineCallId;
          const gotFirstToken = (newestPollCall.outputTokens || 0) > 0 || newestPollCall.ttftSec != null || newestPollCall.status === 'final';
          if (state.livePendingRequest.stage === 'queued') {
            const baselineCall = state.livePendingRequest.baselineCallId
              ? state.sessionCallsMap?.get?.(state.livePendingRequest.baselineCallId)
              : null;
            if ((isNewCall && gotFirstToken) || (state.count > (state.livePendingRequest.baselineCount || 0) && gotFirstToken) || (isNewCall && newestPollCall.error)) {
              state.livePendingRequest.stage = 'first_token';
              state.livePendingRequest.firstTokenAtMs = Date.now();
              clearLivePendingRequestWait();
            } else if (isNewCall || (state.count > (state.livePendingRequest.baselineCount || 0))) {
              promoteQueuedPendingRequestToDispatched(id, newestPollCall.timestamp || Date.now());
            } else if (baselineCall && baselineCall.status === 'final' && !state.livePendingRequest.queuedFromComposerDom) {
              promoteQueuedPendingRequestToDispatched(id, Date.now());
            }
          } else if ((isNewCall && gotFirstToken) || (state.count > (state.livePendingRequest.baselineCount || 0) && gotFirstToken) || newestPollCall.error) {
            state.livePendingRequest.stage = 'first_token';
            state.livePendingRequest.firstTokenAtMs = Date.now();
            clearLivePendingRequestWait();
          }
        }
      }

      if (hasNewOrProgressedPending) {
        state.nextFlushRetryAt = 0;
      }
      if (state.pendingFinalCalls.size > 0) {
        void flushPendingFinalCalls(wasHydrated);
      }
      let matchedPollRow = false;
      for (let i = rows.length - 1; i >= 0; i--) {
        const value = summarize(rows[i], { cascadeModelConfigs: state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [] });
        if (value) {
          matchedPollRow = true;
          state.latest = resolveEffectiveLatestWithCompaction(value, rows[i], offset + i);
          const callInfo = parseGeneratorCall ? parseGeneratorCall(rows[i], id, 'desktop', { cascadeModelConfigs: modelConfigsList }) : null;
          updateLiveSpeedTracker(id, rows[i], state.latest, callInfo);
          break;
        }
      }
      if (!matchedPollRow && state.latest?.compacted) {
        state.latest = resolveEffectiveLatestWithCompaction(state.latest, null, -1);
      }
      if (rows.some(r => r && !r.chatModel) && !state.scanBusy && Date.now() - (state.lastCompactForceScanAt || 0) > 1500) {
        triggerImmediateCompactScan(id);
      }
      state.requestAt = Date.now(); state.requestError = '';
      if (state.historyDrawerOpen) scheduleLatestCallRefresh({ allowTimelineRefresh: true });
    } catch (e) { if (generation === state.generation && !state.disposed) state.requestError = e.name === 'AbortError' ? '读取超时' : e.message; }
    finally {
      clearTimeout(timeout);
      state.controllers.delete(controller);
      if (generation === state.generation && !state.disposed) {
        state.requestBusy = false;
        const latestRecNow = resolveLatestSessionCallRecord();
        const isStreamingNow = Boolean((latestRecNow && latestRecNow.status === 'streaming') || state.compacting);
        const nextDelay = document.hidden ? 15000 : (isStreamingNow ? 1000 : 3000);
        state.requestNext = Date.now() + nextDelay;
        render();
      }
    }
  }

  let activeScanSeq = 0;
  async function scan(generation, id, force = false) {
    const myScanSeq = ++activeScanSeq;
    const scanStartedAtMs = Date.now();
    state.scanBusy = true; render();
    try {
      let result;
      const hasIpcScan = typeof window !== 'undefined' && typeof window.contextMeterAPI?.scan === 'function';
      if (!hasIpcScan && !hasLiveHttpBridge()) {
        throw new Error('完整重启 Antigravity 后启用附件扫描');
      }
      const controller = new AbortController();
      activeScanController = controller;
      state.controllers.add(controller);
      const timeout = setTimeout(() => controller.abort(), 180000);
      try {
        const out = await callBackendWithPriority({
          ipcCall: hasIpcScan ? () => window.contextMeterAPI.scan(id, force) : null,
          liveRoute: '/scan',
          liveBody: { id, force },
          liveFetchOpts: { signal: controller.signal }
        });
        result = out.result;
      } finally {
        clearTimeout(timeout);
        state.controllers.delete(controller);
        if (activeScanController === controller) activeScanController = null;
      }
      if (generation !== state.generation || state.disposed || myScanSeq !== activeScanSeq || !sameRouteId(id, state.route)) return;
      if (result?.data?.abortedStale) return;
      if (result?.data?.conversation && UUID_STRICT_RE.test(String(result.data.conversation)) && !sameRouteId(result.data.conversation, state.route)) return;
      if (!result?.ok) throw new Error(result?.error || '扫描未返回有效结果');
      state.scan = result.data; state.scanError = '';
      const scannedCpIdx = Number.isInteger(result.data.session?.lastCheckpointIndex)
        ? result.data.session.lastCheckpointIndex
        : -1;
      const scannedInProgressCpIdx = Number.isInteger(result.data.session?.inProgressCheckpointIndex)
        ? result.data.session.inProgressCheckpointIndex
        : -1;
      if (scannedInProgressCpIdx >= 0 && !state.compacting && id === state.route) {
        beginCompactingTransition(id);
      }
      if (state.compacting && state.compacting.cascadeId === id) {
        if (!state.compacting.baselineHydrated) {
          const firstScanAlreadyCompacted = scannedCpIdx >= 0
            && Boolean(result.data.latest?.compacted)
            && !state.lastDomCompactingActive
            && scannedInProgressCpIdx < 0;
          if (firstScanAlreadyCompacted) {
            clearCompactingTransition();
          } else {
            state.compacting.baselineCheckpointIndex = scannedCpIdx;
            state.compacting.baselineHydrated = true;
          }
        } else if (scannedCpIdx > state.compacting.baselineCheckpointIndex && scannedInProgressCpIdx < 0) {
          clearCompactingTransition();
        } else if (state.compacting.domEndedAtMs > 0 && scanStartedAtMs >= state.compacting.domEndedAtMs) {
          state.compacting.postDomEndScans = (state.compacting.postDomEndScans || 0) + 1;
        }
      }
      if (result.data.modelCapabilitiesById && typeof result.data.modelCapabilitiesById === 'object') {
        mergeCapabilitiesMapClient(result.data.modelCapabilitiesById);
      }
      if (Array.isArray(result.data.cascadeModelConfigs) && result.data.cascadeModelConfigs.length) {
        state.cascadeModelConfigs = result.data.cascadeModelConfigs;
      }
      if (result.data.scannedAt >= state.requestAt && result.data.latest) {
        state.latest = result.data.latest;
        state.requestAt = result.data.scannedAt;
      }
      state.latest = resolveEffectiveLatestWithCompaction(
        state.latest || result.data.latest || null,
        null,
        state.count > 0 ? state.count - 1 : -1
      );
      if (state.latest?.compacted && !state.requestAt) {
        state.requestAt = Number(result.data.scannedAt || Date.now());
      }

      if (state.historyDrawerOpen) scheduleLatestCallRefresh({ allowTimelineRefresh: true });
    } catch (e) {
      if (generation === state.generation && !state.disposed && myScanSeq === activeScanSeq) {
        state.scanError = e.message;
      }
    }
    finally {
      if (generation === state.generation && !state.disposed && myScanSeq === activeScanSeq) {
        state.scanBusy = false;
        if (state.pendingCompactForceScan && id === state.route) {
          state.pendingCompactForceScan = false;
          state.lastCompactForceScanAt = Date.now();
          void scan(state.generation, id, true);
          return;
        }
        if (
          state.compacting
          && state.compacting.cascadeId === id
          && state.compacting.domEndedAtMs > 0
          && (state.compacting.postDomEndScans || 0) >= 1
          && (state.compacting.postDomEndScans || 0) <= 3
          && !compactThrottleTimer
        ) {
          compactThrottleTimer = setTimeout(() => {
            compactThrottleTimer = null;
            if (!state.disposed && state.compacting && state.compacting.cascadeId === id && state.route === id && !state.scanBusy) {
              triggerImmediateCompactScan(id);
            }
          }, 350);
        }
        state.scanNext = Date.now() + (document.hidden ? 60000 : 20000);
        render();
      }
    }
  }

  let lastAvailableModelsSync = 0;
  let availableModelsFetchInFlight = false;
  async function fetchAvailableModelsIfNeeded() {
    if (availableModelsFetchInFlight) return;
    if (typeof fetch !== 'function') return;
    const csrf = getRendererCsrfToken();
    if (!csrf) return;
    if (Date.now() - lastAvailableModelsSync < 300000 && state.modelCapabilitiesById && Object.keys(state.modelCapabilitiesById).length > 0) {
      return;
    }
    availableModelsFetchInFlight = true;
    try {
      const response = await fetch('/exa.language_server_pb.LanguageServerService/GetAvailableModels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', 'x-codeium-csrf-token': csrf },
        body: JSON.stringify({ forceRefresh: false })
      });
      if (!response.ok) return;
      const data = await response.json();
      const modelsObj = data?.response?.models || data?.models;
      if (!modelsObj || typeof modelsObj !== 'object') return;
      const entries = Array.isArray(modelsObj)
        ? modelsObj.map(item => [item?.model || item?.modelId || '', item])
        : Object.entries(modelsObj);
      const nextCaps = {};
      for (const [entryKey, d] of entries) {
        if (!d || typeof d !== 'object') continue;
        const rawId = String(d.model || d.modelId || entryKey || '').trim();
        if (!rawId) continue;
        const normKey = rawId.toLowerCase().replace(/^model_/, '');
        const maxTokens = Number.isSafeInteger(Number(d.maxTokens)) && Number(d.maxTokens) > 0 ? Number(d.maxTokens) : null;
        const maxOutputTokens = d.maxOutputTokens != null && Number.isSafeInteger(Number(d.maxOutputTokens)) && Number(d.maxOutputTokens) >= 0
          ? Number(d.maxOutputTokens)
          : null;
        const rec = {
          modelId: rawId,
          displayName: d.displayName || null,
          maxTokens,
          maxOutputTokens,
          thinkingBudget: d.thinkingBudget ?? null,
          minThinkingBudget: d.minThinkingBudget ?? null,
          thinkingLevel: d.thinkingLevel || null,
          supportsModelInfoOverride: typeof d.supportsModelInfoOverride === 'boolean' ? d.supportsModelInfoOverride : null,
          capabilitySource: 'get_available_models'
        };
        if (normKey) nextCaps[normKey] = rec;
        if (entryKey) nextCaps[String(entryKey).trim().toLowerCase().replace(/^model_/, '')] = rec;
      }
      if (Object.keys(nextCaps).length > 0) {
        mergeCapabilitiesMapClient(nextCaps);
        lastAvailableModelsSync = Date.now();
      }
    } catch { }
    finally {
      availableModelsFetchInFlight = false;
    }
  }

  // =========================================================================
  // 模块 5: 模型额度看板（ELV-34）—— 顶栏圆环入口、共享池归组、多状态机与定时刷新
  // =========================================================================
  const QUOTA_REFRESH_FG_MS = 60000;
  const QUOTA_REFRESH_BG_MS = 180000;
  const QUOTA_STALE_MS = 180000;
  const QUOTA_ANIM_DURATION_MS = 220;
  const QUOTA_CAL_STORAGE_PREFIX = 'ag_quota_token_cal_v2_';
  const quotaState = {
    accountScopeKey: null,
    collectorVersion: null,
    snapshot: null,
    rawInput: null,
    browsePoolKey: null,
    busy: false,
    lastFetchedAtMs: null,
    lastSuccessAtMs: null,
    nextRefreshAtMs: null,
    error: null,
    errorKind: null,
    consecutiveErrors: 0,
    lastResetRequeryKey: null,
    autoPaused: false
  };
  let quotaStateInitialized = true;
  let quotaAutoTimer = null;
  let quotaResetTimer = null;
  let quotaPostTurnTimer = null;
  let quotaFeedbackTimer = null;
  let quotaInFlightPromise = null;
  let quotaInFlightManual = false;
  let quotaAbortController = null;
  const QUOTA_BAR_CHARGE_DURATION_MS = 720;
  let quotaRefreshSpinAnim = null;
  let quotaBarChargeTimer = null;
  let quotaBarChargePlaying = false;
  let quotaLastChargeDetail = null;
  const quotaAnimRafs = new Set();
  const quotaActiveChargeRefs = new Set();
  const quotaNumAnimState = new WeakMap();
  const quotaNodeRefsMap = new WeakMap();
  let quotaCalibrationScope = null;
  let quotaCalibrationMap = {};
  let quotaLastEstComputeSig = '';
  let quotaCachedEstByKey = null;
  let quotaLastSnapshotSig = null;
  let quotaPendingSmoothAnim = false;
  let quotaBadgeLastHasFraction = false;

  function isQuotaReducedMotion() {
    try {
      return Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function clearQuotaBarChargeAnimations() {
    if (quotaBarChargeTimer) {
      clearTimeout(quotaBarChargeTimer);
      quotaBarChargeTimer = null;
    }
    quotaBarChargePlaying = false;
    for (const ref of quotaActiveChargeRefs) {
      if (ref?.track) removeQuotaAttrIfPresent(ref.track, 'data-charging');
      if (ref?.chargeStage) setQuotaHiddenIfChanged(ref.chargeStage, true);
      if (Array.isArray(ref?.segFills)) {
        for (const sf of ref.segFills) {
          if (!sf) continue;
          removeQuotaAttrIfPresent(sf, 'data-cell-pulse');
          sf.style?.removeProperty?.('--quota-cell-delay');
        }
      }
    }
    quotaActiveChargeRefs.clear();
  }

  function triggerQuotaBarsChargeAnimation(targets) {
    if (!Array.isArray(targets) || !targets.length) return false;
    // 动画进行中不堆积或重启多轮播放；减少动态效果下交由静态提示处理
    if (quotaBarChargePlaying || isQuotaReducedMotion()) return false;
    const panelQuotaEl = el('panel-quota');
    if (!panelQuotaEl || panelQuotaEl.hidden) return false;

    const validRefs = [];
    for (const ref of targets) {
      if (ref && ref.chargeEligible && ref.track && ref.chargeStage) {
        validRefs.push(ref);
      }
    }
    if (!validRefs.length) return false;

    const details = [];
    for (const ref of validRefs) {
      removeQuotaAttrIfPresent(ref.track, 'data-charging');
      setQuotaHiddenIfChanged(ref.chargeStage, false);
      const activeCells = Number.isInteger(ref.activeCells) ? ref.activeCells : 0;
      const segFills = Array.isArray(ref.segFills) ? ref.segFills : [];
      if (activeCells > 0 && segFills.length === 20) {
        const stepMs = Math.max(22, Math.min(48, Math.round(420 / activeCells)));
        let pulseCount = 0;
        let staticEmptyCount = 0;
        for (let idx = 0; idx < 20; idx++) {
          const sf = segFills[idx];
          if (!sf) continue;
          if (idx < activeCells) {
            setQuotaAttrIfChanged(sf, 'data-cell-pulse', 'true');
            sf.style?.setProperty?.('--quota-cell-delay', `${idx * stepMs}ms`);
            pulseCount++;
          } else {
            removeQuotaAttrIfPresent(sf, 'data-cell-pulse');
            sf.style?.removeProperty?.('--quota-cell-delay');
            staticEmptyCount++;
          }
        }
        details.push({ activeCells, stepMs, pulseCount, staticEmptyCount });
      }
      quotaActiveChargeRefs.add(ref);
    }
    quotaLastChargeDetail = { targetCount: validRefs.length, bars: details };
    // 仅触发单次整体可见性提交，确保后续 CSS 逐格延迟关键帧同步起播
    if (typeof panelQuotaEl.offsetHeight === 'number') void panelQuotaEl.offsetHeight;
    for (const ref of validRefs) {
      setQuotaAttrIfChanged(ref.track, 'data-charging', 'true');
    }

    quotaBarChargePlaying = true;
    quotaBarChargeTimer = setTimeout(() => {
      clearQuotaBarChargeAnimations();
    }, QUOTA_BAR_CHARGE_DURATION_MS + 30);
    return true;
  }

  function triggerQuotaRefreshIconSpin() {
    if (isQuotaReducedMotion()) return;
    const btn = el('btn-quota-refresh');
    const icon = btn?.querySelector?.('.quota-refresh-icon');
    if (!icon || typeof icon.animate !== 'function') return;
    if (quotaRefreshSpinAnim && quotaRefreshSpinAnim.playState === 'running') return;
    try {
      const anim = icon.animate(
        [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' }
      );
      quotaRefreshSpinAnim = anim;
      const clearRef = () => {
        if (quotaRefreshSpinAnim === anim) quotaRefreshSpinAnim = null;
      };
      anim.onfinish = clearRef;
      anim.oncancel = clearRef;
    } catch { }
  }

  function clearQuotaAnimations() {
    for (const rafId of quotaAnimRafs) {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    }
    quotaAnimRafs.clear();
    clearQuotaBarChargeAnimations();
    if (quotaRefreshSpinAnim) {
      try { quotaRefreshSpinAnim.cancel(); } catch { }
      quotaRefreshSpinAnim = null;
    }
  }

  function clearQuotaTimers() {
    if (quotaAutoTimer) { clearTimeout(quotaAutoTimer); quotaAutoTimer = null; }
    if (quotaResetTimer) { clearTimeout(quotaResetTimer); quotaResetTimer = null; }
    if (quotaPostTurnTimer) { clearTimeout(quotaPostTurnTimer); quotaPostTurnTimer = null; }
    if (quotaFeedbackTimer) { clearTimeout(quotaFeedbackTimer); quotaFeedbackTimer = null; }
    // PR #83：看板滚动恢复属于额度看板生命周期内任务，销毁与切页时必须一并清理
    try { clearQuotaScrollRestoreTimers(); } catch { }
    clearQuotaAnimations();
    try { quotaAbortController?.abort?.(); } catch { }
    quotaAbortController = null;
  }

  function loadQuotaCalibrationForScope(scopeKey) {
    const clean = scopeKey ? String(scopeKey).trim() : 'anonymous';
    if (quotaCalibrationScope === clean) return quotaCalibrationMap;
    quotaCalibrationScope = clean;
    quotaCalibrationMap = {};
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(`${QUOTA_CAL_STORAGE_PREFIX}${clean}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') quotaCalibrationMap = parsed;
        }
      }
    } catch { }
    return quotaCalibrationMap;
  }

  function saveQuotaCalibrationForScope(scopeKey, nextMap) {
    const clean = scopeKey ? String(scopeKey).trim() : 'anonymous';
    quotaCalibrationScope = clean;
    quotaCalibrationMap = nextMap && typeof nextMap === 'object' ? nextMap : {};
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`${QUOTA_CAL_STORAGE_PREFIX}${clean}`, JSON.stringify(quotaCalibrationMap));
      }
    } catch { }
  }

  // 仅在值实际改变时写入 DOM，避免重复替换 Text 节点或重设属性引发重排与闪烁
  function setQuotaTextIfChanged(node, text) {
    if (!node) return;
    const next = text == null ? '' : String(text);
    if (node.textContent !== next) node.textContent = next;
  }

  function setQuotaHiddenIfChanged(node, hidden) {
    if (!node) return;
    const next = Boolean(hidden);
    if (Boolean(node.hidden) !== next) node.hidden = next;
  }

  function setQuotaAttrIfChanged(node, name, val) {
    if (!node) return;
    const next = String(val);
    if (getChildAttr(node, name) !== next) node.setAttribute(name, next);
  }

  function removeQuotaAttrIfPresent(node, name) {
    if (!node) return;
    if (getChildAttr(node, name) !== null) node.removeAttribute?.(name);
  }

  function setQuotaClassIfChanged(node, cls) {
    if (!node) return;
    const next = String(cls || '');
    if (node.className !== next) node.className = next;
  }

  function hideQuotaRefreshFeedback() {
    if (quotaFeedbackTimer) { clearTimeout(quotaFeedbackTimer); quotaFeedbackTimer = null; }
    const fb = el('quota-refresh-feedback');
    if (fb) setQuotaHiddenIfChanged(fb, true);
  }

  function showQuotaUpToDateFeedback() {
    const fb = el('quota-refresh-feedback');
    if (!fb) return;
    if (quotaFeedbackTimer) { clearTimeout(quotaFeedbackTimer); quotaFeedbackTimer = null; }
    setQuotaTextIfChanged(fb, t('quota.refresh.upToDate'));
    setQuotaHiddenIfChanged(fb, false);
    quotaFeedbackTimer = setTimeout(() => {
      quotaFeedbackTimer = null;
      if (!state.disposed && el('quota-refresh-feedback')) {
        setQuotaHiddenIfChanged(el('quota-refresh-feedback'), true);
      }
    }, 1800);
  }

  function computeQuotaVisualSignature(view) {
    if (!view || !Array.isArray(view.pools)) return 'empty';
    const parts = [
      quotaBadgeWindowMode || 'auto',
      view.currentModel?.productKey || '',
      view.activeStatus || '',
      view.badge?.fraction == null ? 'null' : view.badge.fraction.toFixed(4)
    ];
    for (const p of view.pools) {
      const bStr = (p.buckets || []).map(b => `${b.bucketId}:${b.remainingFraction == null ? 'null' : b.remainingFraction.toFixed(4)}:${b.resetAtMs || ''}`).join(',');
      parts.push(`${p.poolKey}=${p.status}=${bStr}`);
    }
    return parts.join('|');
  }

  function formatQuotaNumPctValue(pctVal) {
    if (!Number.isFinite(pctVal)) return '';
    const clamped = Math.max(0, Math.min(100, pctVal));
    if (clamped === 0) return '0%';
    if (clamped > 0 && clamped < 0.1) return '<0.1%';
    if (clamped < 1) return `${clamped.toFixed(1)}%`;
    return `${Math.round(clamped)}%`;
  }

  function animateQuotaPercentNode(node, targetFrac, animate, fallbackText = '') {
    if (!node) return;
    const prevState = quotaNumAnimState.get(node) || { rafId: 0, currentPct: null, targetPct: null };
    if (targetFrac == null || !Number.isFinite(Number(targetFrac))) {
      if (prevState.rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(prevState.rafId);
        quotaAnimRafs.delete(prevState.rafId);
      }
      quotaNumAnimState.set(node, { rafId: 0, currentPct: null, targetPct: null });
      setQuotaTextIfChanged(node, fallbackText);
      return;
    }

    const targetPct = Math.max(0, Math.min(100, Number(targetFrac) * 100));
    const canAnimate = Boolean(
      animate &&
      !isQuotaReducedMotion() &&
      typeof requestAnimationFrame === 'function' &&
      prevState.currentPct !== null &&
      Math.abs(targetPct - prevState.currentPct) >= 0.05
    );

    if (!canAnimate) {
      if (prevState.rafId && prevState.targetPct !== null && Math.abs(prevState.targetPct - targetPct) < 0.05) {
        return;
      }
      if (prevState.rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(prevState.rafId);
        quotaAnimRafs.delete(prevState.rafId);
      }
      quotaNumAnimState.set(node, { rafId: 0, currentPct: targetPct, targetPct });
      setQuotaTextIfChanged(node, formatQuotaNumPctValue(targetPct));
      return;
    }

    if (prevState.rafId && prevState.targetPct !== null && Math.abs(prevState.targetPct - targetPct) < 0.05) {
      return;
    }

    if (prevState.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(prevState.rafId);
      quotaAnimRafs.delete(prevState.rafId);
    }

    const startPct = prevState.currentPct;
    const startTs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const animObj = { rafId: 0, currentPct: startPct, targetPct };
    quotaNumAnimState.set(node, animObj);

    const step = (nowTs) => {
      if (state.disposed) {
        quotaAnimRafs.delete(animObj.rafId);
        animObj.rafId = 0;
        return;
      }
      const curNow = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const rawT = Math.min(1, Math.max(0, (curNow - startTs) / QUOTA_ANIM_DURATION_MS));
      const eased = 1 - Math.pow(1 - rawT, 3);
      const val = startPct + (targetPct - startPct) * eased;
      animObj.currentPct = val;
      setQuotaTextIfChanged(node, formatQuotaNumPctValue(val));
      if (rawT < 1) {
        animObj.rafId = requestAnimationFrame(step);
        quotaAnimRafs.add(animObj.rafId);
      } else {
        quotaAnimRafs.delete(animObj.rafId);
        animObj.rafId = 0;
        animObj.currentPct = targetPct;
        setQuotaTextIfChanged(node, formatQuotaNumPctValue(targetPct));
      }
    };
    animObj.rafId = requestAnimationFrame(step);
    quotaAnimRafs.add(animObj.rafId);
  }

  function resetQuotaState(opts = {}) {
    clearQuotaTimers();
    if (opts.clearAccountScope !== false) {
      sessionSnapshotCache.clear();
      quotaState.accountScopeKey = null;
      quotaCalibrationScope = null;
      quotaCalibrationMap = {};
    }
    quotaLastEstComputeSig = '';
    quotaCachedEstByKey = null;
    quotaLastSnapshotSig = null;
    quotaPendingSmoothAnim = false;
    quotaBadgeLastHasFraction = false;
    quotaExpandedPoolKeys.clear();
    lastComputedQuotaView = null;
    quotaState.snapshot = null;
    quotaState.rawInput = null;
    quotaState.browsePoolKey = null;
    quotaState.busy = false;
    quotaState.lastFetchedAtMs = null;
    quotaState.lastSuccessAtMs = null;
    quotaState.nextRefreshAtMs = null;
    quotaState.error = null;
    quotaState.errorKind = null;
    quotaState.consecutiveErrors = 0;
    quotaState.lastResetRequeryKey = null;
    quotaInFlightPromise = null;
    renderQuotaBoard();
  }

  function refreshQuotaTokenEstimates() {
    quotaLastEstComputeSig = '';
    quotaCachedEstByKey = null;
    if (!state.disposed && (quotaState.snapshot || quotaState.rawInput)) {
      renderQuotaBoard(Date.now(), { animate: false });
    }
  }

  function handleQuotaAccountSwitch(nextScopeKey, opts = {}) {
    const cleanNext = nextScopeKey ? String(nextScopeKey).trim() : null;
    const prev = quotaState.accountScopeKey;
    const changed = Boolean(cleanNext && prev && cleanNext !== prev);
    if (changed || opts.forceRefresh) {
      resetQuotaState({ clearAccountScope: true });
      if (cleanNext) quotaState.accountScopeKey = cleanNext;
      if (!state.disposed) void syncQuotaFromHost(true);
      return true;
    }
    if (cleanNext && !prev) {
      quotaState.accountScopeKey = cleanNext;
    }
    return false;
  }

  function getQuotaStatusLabelText(statusKey) {
    const keyMap = {
      available: 'quota.state.available',
      low: 'quota.state.low',
      exhausted: 'quota.state.exhausted',
      no_permission: 'quota.state.no_permission',
      stale: 'quota.state.stale',
      error: 'quota.state.error',
      unknown: 'quota.state.unknown'
    };
    return t(keyMap[statusKey] || 'quota.state.unknown');
  }

  function getQuotaShortBadgeText(statusKey) {
    const keyMap = {
      exhausted: 'quota.short.exhausted',
      no_permission: 'quota.short.no_permission',
      error: 'quota.short.error',
      stale: 'quota.short.stale',
      unknown: 'quota.short.unknown'
    };
    return keyMap[statusKey] ? t(keyMap[statusKey]) : '';
  }

  function getQuotaPillClass(statusKey) {
    if (statusKey === 'available') return 'pill-good';
    if (statusKey === 'low' || statusKey === 'stale') return 'pill-warn';
    if (statusKey === 'exhausted' || statusKey === 'error') return 'pill-danger';
    if (statusKey === 'no_permission') return 'pill-info';
    return 'pill-muted';
  }

  function formatQuotaDateTime(ms) {
    if (!Number.isFinite(Number(ms)) || Number(ms) <= 0) return t('quota.time.unknown');
    const d = new Date(Number(ms));
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${mo}-${da} ${hh}:${mi}:${ss}`;
  }

  function formatCountdownMsCompact(ms) {
    if (!Number.isFinite(Number(ms))) return t('quota.time.unknown');
    if (ms <= 0) return '0s';
    const sec = Math.ceil(ms / 1000);
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (currentPanelLanguage === 'en') {
      if (d > 0) return `${d}d ${h}h`;
      if (h > 0) return `${h}h ${m}m`;
      if (m > 0) return `${m}m`;
      return `${s}s`;
    }
    const hrUnit = currentPanelLanguage === 'zh-TW' ? '小時' : '小时';
    if (d > 0) return `${d}天${h}${hrUnit}`;
    if (h > 0) return `${h}${hrUnit}${m}分`;
    if (m > 0) return `${m}分`;
    return `${s}秒`;
  }

  function formatQuotaWindowTitle(bucket) {
    if (!bucket) return '';
    if (currentPanelLanguage === 'en') {
      if (bucket.windowKey === '5h') return '5h Window';
      if (bucket.windowKey === 'weekly') return 'Weekly Window';
      if (bucket.windowKey === 'daily') return 'Daily Window';
      return 'Primary Quota';
    }
    if (currentPanelLanguage === 'zh-TW') {
      if (bucket.windowKey === '5h') return '5小時限額';
      if (bucket.windowKey === 'weekly') return '每週限額';
      if (bucket.windowKey === 'daily') return '每日限額';
      return '目前主限額';
    }
    return bucket.windowLabel || '周期限额';
  }

  function getActiveQuotaModelInput() {
    if (activeSessionModelConfirmed && (activeSessionModelKey || activeSessionProductKey)) {
      if (activeSessionModelUnknown) {
        return {
          modelId: activeSessionModelKey || '',
          label: activeSessionModelLabel || activeSessionModelKey || activeSessionProductKey,
          productKey: activeSessionProductKey || '',
          role: activeSessionModelRole || undefined,
          isUnknownModel: true
        };
      }
      const cfgList = state.cascadeModelConfigs || state.scan?.cascadeModelConfigs || [];
      const activeKeyLower = String(activeSessionModelKey || '').trim().toLowerCase();
      const matched = activeKeyLower ? cfgList.find(c =>
        String(c?.modelId || '').trim().toLowerCase() === activeKeyLower ||
        String(c?.modelOrAlias?.model || '').trim().toLowerCase() === activeKeyLower
      ) : null;
      if (matched) return matched;
      return {
        modelId: activeSessionModelKey || '',
        label: activeSessionModelLabel || state.latest?.model || activeSessionModelKey || activeSessionProductKey,
        productKey: activeSessionProductKey || '',
        role: activeSessionModelRole || undefined
      };
    }
    if (state.latest?.modelId || state.latest?.model) {
      return {
        modelId: state.latest.modelId || state.latest.model,
        label: state.latest.model || state.latest.modelId
      };
    }
    return null;
  }

  function attachTokenEstimatesToQuotaView(view, nowMs) {
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    if (!view || !Array.isArray(view.pools) || !core?.applyQuotaTokenEstimates) return view;
    const scopeKey = quotaState.accountScopeKey || view.accountScopeKey || 'anonymous';
    const historyLoaded = Array.isArray(ANTIGRAVITY_TOKEN_DATA.recentModelUsage);
    const usageEvents = historyLoaded ? ANTIGRAVITY_TOKEN_DATA.recentModelUsage : [];
    const coverageStartMs = ANTIGRAVITY_TOKEN_DATA.quotaUsageCoverageStartMs ?? null;
    let maxEvTs = 0;
    let sumEvTokens = 0;
    for (let i = 0; i < usageEvents.length; i++) {
      const ev = usageEvents[i];
      const evTs = Number(ev?.ts ?? ev?.timestamp ?? 0);
      if (Number.isFinite(evTs) && evTs > maxEvTs) maxEvTs = evTs;
      const evTok = Number(ev?.totalTokens ?? ev?.tok ?? 0);
      if (Number.isFinite(evTok) && evTok > 0) sumEvTokens += evTok;
    }
    const poolSig = view.pools.map(p => `${p.poolKey}:${(p.buckets || []).map(b => `${b.bucketId}=${b.remainingFraction ?? 'n'}`).join(',')}`).join(';');
    const computeSig = `${scopeKey}|${historyLoaded ? 1 : 0}|${view.fetchedAtMs || 0}|${coverageStartMs ?? 'null'}|${usageEvents.length}|${maxEvTs}|${Math.round(sumEvTokens)}|${poolSig}`;

    if (quotaLastEstComputeSig === computeSig && quotaCachedEstByKey) {
      const enrichedPools = view.pools.map(p => {
        const nextBuckets = (p.buckets || []).map(b => {
          const bKey = `${p.poolKey}::${b.bucketId || b.windowKey}`;
          return quotaCachedEstByKey[bKey] ? { ...b, tokenEstimate: quotaCachedEstByKey[bKey] } : b;
        });
        const pb = p.primaryBucket ? (nextBuckets.find(b => b.bucketId === p.primaryBucket.bucketId) || nextBuckets[0] || p.primaryBucket) : (nextBuckets[0] || null);
        return { ...p, buckets: nextBuckets, primaryBucket: pb, tokenEstimate: pb?.tokenEstimate || p.tokenEstimate || null };
      });
      return { ...view, pools: enrichedPools };
    }

    const calMap = loadQuotaCalibrationForScope(scopeKey);
    const applied = core.applyQuotaTokenEstimates(view, {
      accountScopeKey: scopeKey,
      usageEvents,
      historyCoverageStartMs: coverageStartMs,
      historyLoaded,
      calibrationMap: calMap,
      nowMs: view.fetchedAtMs || nowMs
    });
    // 历史用量首次扫描尚未落盘时只读推算，不向 localStorage 持久化外部消耗锁定状态，防止冷启动竞态污染整个周期
    if (historyLoaded && applied?.nextCalibrationMap) {
      saveQuotaCalibrationForScope(scopeKey, applied.nextCalibrationMap);
    }
    const cacheObj = {};
    for (const p of (applied?.snapshot?.pools || [])) {
      for (const b of (p.buckets || [])) {
        cacheObj[`${p.poolKey}::${b.bucketId || b.windowKey}`] = b.tokenEstimate || null;
      }
    }
    quotaLastEstComputeSig = computeSig;
    quotaCachedEstByKey = cacheObj;
    return applied?.snapshot || view;
  }

  function applyQuotaBadgeWindowModeToView(view, core) {
    if (!view || !Array.isArray(view.pools) || !view.pools.length) return view;
    const mode = VALID_QUOTA_WINDOW_MODES.includes(quotaBadgeWindowMode) ? quotaBadgeWindowMode : 'auto';
    const hasUnmatchedCurrent = Boolean(view.currentModel && !view.currentModel.poolKey) || Boolean(view.currentModel?.isUnknownModel);
    if (hasUnmatchedCurrent) {
      return {
        ...view,
        badge: {
          ...(view.badge || {}),
          windowMode: mode,
          dualBuckets: null,
          fraction: null,
          status: 'unknown',
          statusLabel: view.badge?.statusLabel || getQuotaStatusLabelText('unknown'),
          text: view.badge?.text || t('quota.short.unknown'),
          tag: '',
          pace: null
        },
        activeReset: {
          hasResetTime: false,
          resetTimeIso: null,
          resetAtMs: null,
          resetTimeText: null,
          countdownText: null,
          isResetPassed: false
        }
      };
    }
    const targetPool = (view.currentModel?.poolKey
      ? view.pools.find(p => p.poolKey === view.currentModel.poolKey)
      : null) || view.pools[0] || null;
    if (!targetPool || !Array.isArray(targetPool.buckets) || !targetPool.buckets.length) {
      return { ...view, badge: { ...(view.badge || {}), windowMode: mode, dualBuckets: null } };
    }
    const selFn = typeof selectPrimaryQuotaBucket === 'function' ? selectPrimaryQuotaBucket : core?.selectPrimaryQuotaBucket;
    const pickMode = mode === 'both' ? 'auto' : mode;
    const sel = selFn ? selFn(targetPool.buckets, pickMode) : null;
    const pb = sel?.primaryBucket || targetPool.primaryBucket || targetPool.buckets[0] || null;
    if (pb) {
      targetPool.primaryBucket = pb;
      targetPool.selectionReason = sel?.selectionReason || targetPool.selectionReason;
    }

    const fmtPct = f => (core?.formatQuotaPercentText ? core.formatQuotaPercentText(f) : `${Math.round(Number(f) * 100)}%`);
    let dualBuckets = null;
    const pairFn = typeof resolveQuotaWindowBucketPair === 'function' ? resolveQuotaWindowBucketPair : core?.resolveQuotaWindowBucketPair;
    if (mode === 'both' && pairFn && view.activeStatus !== 'error' && view.activeStatus !== 'no_permission') {
      const pair = pairFn(targetPool.buckets);
      if (pair?.bucket5h && pair?.bucket7d && pair.bucket5h.remainingFraction != null && pair.bucket7d.remainingFraction != null) {
        dualBuckets = [
          { key: '5h', text: `5h ${fmtPct(pair.bucket5h.remainingFraction)}` },
          { key: '7d', text: `7d ${fmtPct(pair.bucket7d.remainingFraction)}` }
        ];
      }
    }

    const nextBadge = { ...(view.badge || {}), windowMode: mode, dualBuckets };
    let nextActiveReset = view.activeReset;
    if (pb && pb.remainingFraction != null && view.activeStatus !== 'error' && view.activeStatus !== 'no_permission') {
      nextBadge.fraction = pb.remainingFraction;
      if (pb.isExhausted || pb.remainingFraction === 0) {
        nextBadge.text = t('quota.short.exhausted');
      } else {
        nextBadge.text = fmtPct(pb.remainingFraction);
      }
      nextBadge.tag = view.syncState === 'stale' ? t('quota.short.stale') : (pb.windowShort || '');
      nextBadge.pace = (pb.pace && pb.pace.available && view.syncState !== 'stale') ? pb.pace : null;
      nextActiveReset = {
        hasResetTime: Boolean(pb.hasResetTime),
        resetTimeIso: pb.resetTimeIso ?? null,
        resetAtMs: pb.resetAtMs ?? null,
        resetTimeText: pb.resetTimeText ?? null,
        countdownText: pb.countdownText ?? null,
        isResetPassed: Boolean(pb.isResetPassed)
      };
    }

    return {
      ...view,
      badge: nextBadge,
      activeReset: nextActiveReset
    };
  }

  function computeEffectiveQuotaView(nowMs = Date.now()) {
    const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
    const currentModelInput = getActiveQuotaModelInput();

    // 1. 优先复用 rawInput 通过 buildModelQuotaSnapshot 完整演算（支持测试注入原始响应或本地配置变更）
    if (quotaState.rawInput && core?.buildModelQuotaSnapshot) {
      const built = core.buildModelQuotaSnapshot({
        ...quotaState.rawInput,
        currentModel: currentModelInput,
        browsePoolKey: quotaState.browsePoolKey,
        fetchMeta: {
          fetchedAtMs: quotaState.lastSuccessAtMs ?? quotaState.lastFetchedAtMs,
          nextRefreshAtMs: quotaState.nextRefreshAtMs,
          staleThresholdMs: QUOTA_STALE_MS,
          error: quotaState.error,
          errorKind: quotaState.errorKind
        },
        nowMs
      });
      return applyQuotaBadgeWindowModeToView(attachTokenEstimatesToQuotaView(built, nowMs), core);
    }

    // 2. 基于主进程返回的标准化 snapshot 重新结合当前会话模型与实时 nowMs 刷新视图状态
    const base = quotaState.snapshot;
    if (!base) {
      const hasErr = Boolean(quotaState.error);
      return {
        schemaVersion: 1,
        syncState: hasErr ? 'error' : 'unknown',
        fetchedAtMs: quotaState.lastSuccessAtMs ?? quotaState.lastFetchedAtMs,
        nextRefreshAtMs: quotaState.nextRefreshAtMs,
        staleThresholdMs: QUOTA_STALE_MS,
        lastError: quotaState.error,
        errorKind: quotaState.errorKind,
        currentModel: currentModelInput ? { productLabel: String(currentModelInput.label || currentModelInput.modelId) } : null,
        activeStatus: hasErr ? 'error' : 'unknown',
        activeStatusLabel: getQuotaStatusLabelText(hasErr ? 'error' : 'unknown'),
        badge: {
          text: getQuotaShortBadgeText(hasErr ? 'error' : 'unknown'),
          tag: hasErr ? t('quota.retry') : '',
          fraction: null,
          status: hasErr ? 'error' : 'unknown',
          statusLabel: getQuotaStatusLabelText(hasErr ? 'error' : 'unknown')
        },
        activeReset: { hasResetTime: false, resetTimeText: null, countdownText: null, isResetPassed: false },
        browsePoolKey: quotaState.browsePoolKey,
        planTierName: ANTIGRAVITY_TOKEN_DATA.planStatus?.tierName || null,
        pools: []
      };
    }

    const updatedPools = (base.pools || []).map(p => {
      const nextBuckets = (p.buckets || []).map(b => {
        if (!b.resetTimeIso || !core?.formatQuotaResetMeta) return { ...b };
        const rm = core.formatQuotaResetMeta(b.resetTimeIso, nowMs);
        return {
          ...b,
          hasResetTime: rm.hasResetTime,
          resetAtMs: rm.resetAtMs,
          resetTimeText: rm.resetTimeText,
          countdownText: rm.countdownText,
          isResetPassed: rm.isResetPassed
        };
      });
      const pickMode = quotaBadgeWindowMode === 'both' ? 'auto' : quotaBadgeWindowMode;
      const sel = (typeof selectPrimaryQuotaBucket === 'function')
        ? selectPrimaryQuotaBucket(nextBuckets, pickMode)
        : (() => {
          const priced = nextBuckets.filter(b => b.remainingFraction !== null).sort((a, b) => a.remainingFraction - b.remainingFraction);
          return { primaryBucket: priced[0] || nextBuckets[0] || null, selectionReason: priced.length <= 1 ? 'single_window' : 'tighter_window' };
        })();
      const pb = sel.primaryBucket || p.primaryBucket || nextBuckets[0] || null;
      const pbFrac = pb?.remainingFraction ?? p.remainingFraction ?? null;
      const pbExhausted = pb ? Boolean(pb.isExhausted || pb.remainingFraction === 0) : Boolean(p.isExhausted);
      const nextStatus = p.noPermission
        ? 'no_permission'
        : (pbFrac == null
          ? (p.status || 'unknown')
          : (pbExhausted ? 'exhausted' : (pbFrac <= 0.2 ? 'low' : 'available')));
      return {
        ...p,
        buckets: nextBuckets,
        primaryBucket: pb,
        selectionReason: sel.selectionReason || p.selectionReason || 'single_window',
        status: nextStatus,
        remainingFraction: pbFrac,
        percentText: pb?.percentText ?? p.percentText ?? null,
        isExhausted: pbExhausted,
        hasResetTime: Boolean(pb?.hasResetTime ?? p.hasResetTime),
        resetTimeIso: pb?.resetTimeIso ?? p.resetTimeIso ?? null,
        resetAtMs: pb?.resetAtMs ?? p.resetAtMs ?? null,
        resetTimeText: pb?.resetTimeText ?? p.resetTimeText ?? null,
        countdownText: pb?.countdownText ?? p.countdownText ?? null,
        isResetPassed: Boolean(pb?.isResetPassed ?? p.isResetPassed)
      };
    });

    // 针对实时切换后的会话模型重新匹配池与模型
    const targetCandidates = currentModelInput
      ? (typeof currentModelInput === 'object'
        ? [currentModelInput.modelId, currentModelInput.modelOrAlias?.model, currentModelInput.label, currentModelInput.model]
        : [String(currentModelInput)]
      ).filter(v => typeof v === 'string' && v.trim())
      : [];
    const targetLowers = targetCandidates.map(v => v.trim().toLowerCase());
    const targetStripped = targetLowers.map(v => v.replace(/^model_/, ''));
    const normFn = core?.normalizeModelLookupName;
    const targetNorms = normFn
      ? [...new Set(targetCandidates.map(v => normFn(v)).filter(Boolean))]
      : [];
    let matchedPool = null;
    let matchedModel = null;
    if (!currentModelInput?.isUnknownModel && (targetLowers.length > 0 || currentModelInput?.productKey)) {
      for (const p of updatedPools) {
        for (const m of (p.models || [])) {
          const allIds = [...(m.modelIds || []), ...(m.aliases || [])].map(x => String(x).toLowerCase());
          if (allIds.some(id => targetLowers.includes(id) || targetStripped.includes(id.replace(/^model_/, '')))) {
            matchedPool = p;
            matchedModel = m;
            break;
          }
        }
        if (matchedPool) break;
      }
      if (!matchedPool && currentModelInput?.productKey) {
        for (const p of updatedPools) {
          for (const m of (p.models || [])) {
            if (m.productKey && m.productKey === currentModelInput.productKey) {
              matchedPool = p;
              matchedModel = m;
              break;
            }
          }
          if (matchedPool) break;
        }
      }
      if (!matchedPool) {
        for (const p of updatedPools) {
          for (const m of (p.models || [])) {
            if (m.productLabel && targetLowers.includes(m.productLabel.toLowerCase())) {
              matchedPool = p;
              matchedModel = m;
              break;
            }
            if (normFn && m.productLabel) {
              const mNorm = normFn(m.productLabel);
              if (mNorm && targetNorms.includes(mNorm)) {
                matchedPool = p;
                matchedModel = m;
                break;
              }
            }
          }
          if (matchedPool) break;
        }
      }
      if (!matchedPool && core?.getSharedQuotaGroupKey) {
        const gKey = core.getSharedQuotaGroupKey(currentModelInput);
        matchedPool = updatedPools.find(p => p.poolKey === gKey) || null;
        if (matchedPool) matchedModel = matchedPool.models?.[0] || null;
      }
    }

    const lastOkMs = quotaState.lastSuccessAtMs ?? base.fetchedAtMs ?? null;
    const ageExpired = lastOkMs !== null && (nowMs - lastOkMs > QUOTA_STALE_MS);
    const anyResetPassed = updatedPools.some(p => p.isResetPassed && p.remainingFraction === 0);
    const hasAnyPool = updatedPools.some(p => p.remainingFraction !== null || p.noPermission);
    let syncState = 'unknown';
    if (!hasAnyPool && quotaState.error) syncState = 'error';
    else if (hasAnyPool && (quotaState.error || ageExpired || anyResetPassed)) syncState = 'stale';
    else if (hasAnyPool) syncState = 'fresh';

    const paceFn = typeof evaluateQuotaPace === 'function' ? evaluateQuotaPace : core?.evaluateQuotaPace;
    if (paceFn) {
      for (const p of updatedPools) {
        const paceStatus = p.noPermission
          ? 'no_permission'
          : (syncState === 'error' || syncState === 'stale' ? syncState : p.status);
        for (const b of (p.buckets || [])) {
          b.pace = paceFn(b, nowMs, { status: paceStatus });
        }
        if (p.primaryBucket) {
          const matchedBucket = (p.buckets || []).find(x => x === p.primaryBucket || (p.primaryBucket.bucketId && x.bucketId === p.primaryBucket.bucketId));
          if (matchedBucket && matchedBucket.pace) p.primaryBucket.pace = matchedBucket.pace;
          else p.primaryBucket.pace = paceFn(p.primaryBucket, nowMs, { status: paceStatus });
        }
      }
    }

    let activeStatus = 'unknown';
    let badgeText = t('quota.short.unknown');
    let badgeTag = '';
    let activeFraction = null;
    let activeReset = { hasResetTime: false, resetTimeText: null, countdownText: null, isResetPassed: false };

    if (syncState === 'error') {
      activeStatus = 'error';
      badgeText = t('quota.short.error');
      badgeTag = t('quota.retry');
    } else if (matchedModel?.noPermission || matchedPool?.noPermission) {
      activeStatus = 'no_permission';
      badgeText = t('quota.short.no_permission');
    } else if (matchedPool) {
      activeFraction = matchedPool.remainingFraction;
      activeReset = {
        hasResetTime: matchedPool.hasResetTime,
        resetTimeIso: matchedPool.resetTimeIso,
        resetAtMs: matchedPool.resetAtMs,
        resetTimeText: matchedPool.resetTimeText,
        countdownText: matchedPool.countdownText,
        isResetPassed: matchedPool.isResetPassed
      };
      if (matchedPool.remainingFraction === null) {
        activeStatus = syncState === 'stale' ? 'stale' : 'unknown';
        badgeText = t(syncState === 'stale' ? 'quota.short.stale' : 'quota.short.unknown');
      } else if (matchedPool.isExhausted || matchedPool.remainingFraction === 0) {
        activeStatus = syncState === 'stale' ? 'stale' : 'exhausted';
        badgeText = t('quota.short.exhausted');
        badgeTag = matchedPool.primaryBucket?.windowShort || '';
      } else {
        activeStatus = syncState === 'stale' ? 'stale' : (matchedPool.remainingFraction <= 0.2 ? 'low' : 'available');
        badgeText = core?.formatQuotaPercentText ? core.formatQuotaPercentText(matchedPool.remainingFraction) : matchedPool.percentText;
        badgeTag = syncState === 'stale' ? t('quota.short.stale') : (matchedPool.primaryBucket?.windowShort || '');
      }
    } else if (!currentModelInput?.isUnknownModel && syncState === 'stale') {
      activeStatus = 'stale';
      badgeText = t('quota.short.stale');
    }

    const baseOut = attachTokenEstimatesToQuotaView({
      ...base,
      syncState,
      fetchedAtMs: lastOkMs,
      nextRefreshAtMs: quotaState.nextRefreshAtMs,
      lastError: quotaState.error,
      errorKind: quotaState.errorKind,
      currentModel: matchedModel
        ? {
          productKey: matchedModel.productKey,
          productLabel: matchedModel.productLabel,
          poolKey: matchedPool.poolKey,
          poolTitle: matchedPool.title,
          noPermission: matchedModel.noPermission,
          unavailabilityReason: matchedModel.unavailabilityReason,
          noticeText: matchedModel.noticeText
        }
        : (currentModelInput
          ? {
            productLabel: String(currentModelInput.label || currentModelInput.modelId),
            poolKey: null,
            poolTitle: null,
            isUnknownModel: Boolean(currentModelInput.isUnknownModel)
          }
          : base.currentModel),
      activeStatus,
      activeStatusLabel: getQuotaStatusLabelText(activeStatus),
      badge: {
        text: badgeText,
        tag: badgeTag,
        fraction: activeFraction,
        status: activeStatus,
        statusLabel: getQuotaStatusLabelText(activeStatus)
      },
      activeReset,
      browsePoolKey: quotaState.browsePoolKey || matchedPool?.poolKey || updatedPools[0]?.poolKey || null,
      pools: updatedPools
    }, nowMs);
    return applyQuotaBadgeWindowModeToView(baseOut, core);
  }

  function formatBucketTokenEstimateLine(est) {
    if (!est || est.estSource === 'unavailable' || est.estSource === 'unknown') return '';
    if (est.estBasis === 'exhausted' || est.estSource === 'exhausted' || est.estRemainingTokens === 0) {
      return t('quota.est.exhausted');
    }
    if (est.estBasis === 'incomplete_samples' || est.estSource === 'incomplete') {
      return t('quota.est.incomplete');
    }
    if (est.estBasis === 'calibration_expired' || est.estSource === 'expired') {
      return t('quota.est.expired');
    }
    if (est.estBasis === 'coverage_incomplete') {
      return t('quota.est.coverageIncomplete');
    }
    if (est.estRemainingTokens != null && est.estRemainingShort) {
      let basisKey = 'quota.est.basisCached';
      if (est.estBasis === 'stale_with_divergence' || est.estSource === 'unreliable_cached') {
        basisKey = 'quota.est.basisStaleDivergence';
      } else if (est.estBasis === 'delta_calibrated' && est.estSource === 'delta') {
        basisKey = 'quota.est.basisDelta';
      } else if (est.estBasis === 'cycle_estimated' && est.estSource === 'cycle') {
        basisKey = 'quota.est.basisCycle';
      }
      const mainPart = t('quota.est.approx', { tokens: est.estRemainingShort });
      const basisPart = t(basisKey);
      const mixedPart = est.mixedPoolModels ? ` (${t('quota.est.mixedModels')})` : '';
      const core = typeof __AGContextMeterCore !== 'undefined' ? __AGContextMeterCore : null;
      const usedShort = est.cycleTokensUsed > 0 && core?.formatApproxTokensShort
        ? core.formatApproxTokensShort(est.cycleTokensUsed)
        : null;
      return usedShort
        ? `${mainPart} · ${basisPart}${mixedPart} · ${t('quota.est.cycleUsed', { used: usedShort })}`
        : `${mainPart} · ${basisPart}${mixedPart}`;
    }
    return t('quota.est.waiting');
  }

  function getChildAttr(node, name) {
    if (!node) return null;
    if (typeof node.getAttribute === 'function') return node.getAttribute(name);
    return node.attributes?.[name] ?? null;
  }

  function reconcileQuotaChildOrder(container, desiredNodes) {
    const cur = Array.from(container.children || []);
    const sameOrder = cur.length === desiredNodes.length && cur.every((n, idx) => n === desiredNodes[idx]);
    if (sameOrder) return;
    if (typeof container.removeChild === 'function' && typeof container.insertBefore === 'function') {
      const wantSet = new Set(desiredNodes);
      for (const ch of cur) {
        if (!wantSet.has(ch)) container.removeChild(ch);
      }
      for (let i = 0; i < desiredNodes.length; i++) {
        const node = desiredNodes[i];
        const atIdx = container.children[i] || null;
        if (atIdx !== node) {
          container.insertBefore(node, atIdx);
        }
      }
      return;
    }
    if (typeof container.replaceChildren === 'function') {
      container.replaceChildren(...desiredNodes);
    } else {
      if (Array.isArray(container.children)) container.children.length = 0;
      for (const n of desiredNodes) container.appendChild?.(n);
    }
  }

  function getQuotaPaceTierLabel(pace) {
    if (!pace || !pace.tierKey) return '';
    if (pace.tierKey === 'surplus') return t('quota.pace.surplus');
    if (pace.tierKey === 'balanced') return t('quota.pace.balanced');
    if (pace.tierKey === 'fast') return t('quota.pace.fast');
    return t('quota.pace.overburn');
  }

  function formatQuotaPaceDeltaText(pace) {
    if (!pace || !pace.available) return '';
    const label = getQuotaPaceTierLabel(pace);
    if (pace.isExhausted) return `${label} · ${t('quota.pace.exhaustedTag')}`;
    if (pace.tier === 2 && pace.deltaPct === 0) return label;
    const sign = pace.deltaPct >= 0 ? '+' : '';
    return `${label} ${sign}${pace.deltaPct}%`;
  }

  function computePaceRingDotCoords(cx, cy, radius, timeRemaining) {
    const tFrac = Math.max(0, Math.min(1, Number(timeRemaining) || 0));
    const angle = -Math.PI / 2 + 2 * Math.PI * tFrac;
    return {
      x: Number((cx + radius * Math.cos(angle)).toFixed(2)),
      y: Number((cy + radius * Math.sin(angle)).toFixed(2))
    };
  }

  function renderQuotaBucketsContainer(container, buckets, statusOverride = null, opts = {}) {
    if (!container) return;
    const list = Array.isArray(buckets) ? buckets : [];
    const animate = Boolean(opts.animate);
    const nowMs = Number.isFinite(Number(opts.nowMs)) ? Number(opts.nowMs) : Date.now();
    if (!list.length) {
      reconcileQuotaChildOrder(container, []);
      return;
    }

    const MINI_RING_C = 2 * Math.PI * 5.5;
    const existingRows = new Map();
    for (const child of Array.from(container.children || [])) {
      const bKey = getChildAttr(child, 'data-bucket-key');
      if (bKey) existingRows.set(bKey, child);
    }

    const desiredRows = [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const bKey = String(b.bucketId || b.windowKey || `b-${i}`);

      let row = existingRows.get(bKey);
      let refs = row ? quotaNodeRefsMap.get(row) : null;

      if (!row || !refs) {
        row = document.createElement('div');
        row.className = 'quota-bucket-row';
        row.setAttribute('data-bucket-key', bKey);

        const meta = document.createElement('div');
        meta.className = 'quota-bucket-meta';

        const leftBox = document.createElement('span');
        leftBox.className = 'quota-bucket-left';

        const miniSvg = createQuotaSvgEl('svg');
        let miniFill = null;
        let miniDot = null;
        if (miniSvg) {
          miniSvg.setAttribute('class', 'quota-mini-ring-svg');
          miniSvg.setAttribute('width', '15');
          miniSvg.setAttribute('height', '15');
          miniSvg.setAttribute('viewBox', '0 0 16 16');
          miniSvg.setAttribute('aria-hidden', 'true');
          const miniTrack = createQuotaSvgEl('circle');
          miniFill = createQuotaSvgEl('circle');
          miniDot = createQuotaSvgEl('circle');
          if (miniTrack) {
            miniTrack.setAttribute('class', 'quota-mini-ring-track');
            miniTrack.setAttribute('cx', '8');
            miniTrack.setAttribute('cy', '8');
            miniTrack.setAttribute('r', '5.5');
            miniTrack.setAttribute('fill', 'none');
            miniTrack.setAttribute('stroke-width', '2');
            miniSvg.appendChild(miniTrack);
          }
          if (miniFill) {
            miniFill.setAttribute('class', 'quota-mini-ring-fill');
            miniFill.setAttribute('cx', '8');
            miniFill.setAttribute('cy', '8');
            miniFill.setAttribute('r', '5.5');
            miniFill.setAttribute('fill', 'none');
            miniFill.setAttribute('stroke-width', '2');
            miniFill.setAttribute('stroke-linecap', 'round');
            miniFill.setAttribute('transform', 'rotate(-90 8 8)');
            miniFill.setAttribute('stroke-dasharray', `${MINI_RING_C.toFixed(2)} ${MINI_RING_C.toFixed(2)}`);
            miniFill.setAttribute('stroke-dashoffset', MINI_RING_C.toFixed(2));
            miniSvg.appendChild(miniFill);
          }
          if (miniDot) {
            miniDot.setAttribute('class', 'quota-mini-pace-dot');
            miniDot.setAttribute('cx', '8');
            miniDot.setAttribute('cy', '2.5');
            miniDot.setAttribute('r', '1.35');
            miniDot.hidden = true;
            miniSvg.appendChild(miniDot);
          }
          leftBox.appendChild(miniSvg);
        }

        const nameEl = document.createElement('span');
        nameEl.className = 'quota-bucket-name';
        leftBox.appendChild(nameEl);

        const valEl = document.createElement('span');
        valEl.className = 'quota-bucket-val';
        const pctEl = document.createElement('span');
        pctEl.className = 'quota-pct-num';
        const resetEl = document.createElement('span');
        resetEl.className = 'quota-reset-span';
        valEl.appendChild(pctEl);
        valEl.appendChild(resetEl);

        meta.appendChild(leftBox);
        meta.appendChild(valEl);

        const track = document.createElement('div');
        track.className = 'quota-bar-track';
        const fillEl = document.createElement('div');
        fillEl.className = 'quota-bar-fill';
        track.appendChild(fillEl);

        // 独立充能动画层：保留在 track.children[1]，兼容既有充能动画与测试索引
        const chargeStage = document.createElement('div');
        chargeStage.className = 'quota-bar-charge-stage';
        chargeStage.hidden = true;
        const chargeFill = document.createElement('div');
        chargeFill.className = 'quota-bar-charge-fill';
        const chargeSheen = document.createElement('div');
        chargeSheen.className = 'quota-bar-charge-sheen';
        chargeStage.appendChild(chargeFill);
        chargeStage.appendChild(chargeSheen);
        track.appendChild(chargeStage);

        // 20 格离散分段上轨层：保留在 track.children[2]，原地复用不重建
        const segsWrap = document.createElement('div');
        segsWrap.className = 'quota-bar-segments';
        const segFills = [];
        for (let sIdx = 0; sIdx < 20; sIdx++) {
          const seg = document.createElement('span');
          seg.className = 'quota-seg';
          const segFill = document.createElement('span');
          segFill.className = 'quota-seg-fill';
          seg.appendChild(segFill);
          segsWrap.appendChild(seg);
          segFills.push(segFill);
        }
        track.appendChild(segsWrap);

        // 时间基准与消耗节奏下轨：原地复用于 row.children[2]
        const paceWrap = document.createElement('div');
        paceWrap.className = 'quota-pace-wrap';
        paceWrap.hidden = true;

        const paceTrack = document.createElement('div');
        paceTrack.className = 'quota-pace-track';
        const paceTimeFill = document.createElement('div');
        paceTimeFill.className = 'quota-pace-time-fill';
        const paceGap = document.createElement('div');
        paceGap.className = 'quota-pace-gap';
        paceGap.hidden = true;
        const paceTick = document.createElement('div');
        paceTick.className = 'quota-pace-tick';
        paceTrack.appendChild(paceTimeFill);
        paceTrack.appendChild(paceGap);
        paceTrack.appendChild(paceTick);

        const paceMeta = document.createElement('div');
        paceMeta.className = 'quota-pace-meta';
        const paceTimeText = document.createElement('span');
        paceTimeText.className = 'quota-pace-time-text';
        const paceTierPill = document.createElement('span');
        paceTierPill.className = 'quota-pace-tier-pill';
        paceMeta.appendChild(paceTimeText);
        paceMeta.appendChild(paceTierPill);

        paceWrap.appendChild(paceTrack);
        paceWrap.appendChild(paceMeta);

        const estEl = document.createElement('div');
        estEl.className = 'quota-bucket-est';
        estEl.hidden = true;

        row.appendChild(meta);
        row.appendChild(track);
        row.appendChild(paceWrap);
        row.appendChild(estEl);
        refs = {
          nameEl,
          miniSvg,
          miniFill,
          miniDot,
          pctEl,
          resetEl,
          track,
          fillEl,
          chargeStage,
          chargeFill,
          chargeSheen,
          chargeRef: { track, chargeStage, segFills, activeCells: 0, chargeEligible: false },
          segsWrap,
          segFills,
          paceWrap,
          paceTimeFill,
          paceGap,
          paceTick,
          paceTimeText,
          paceTierPill,
          estEl
        };
        quotaNodeRefsMap.set(row, refs);
      }

      const {
        nameEl, miniSvg, miniFill, miniDot, pctEl, resetEl, track, fillEl,
        chargeStage, chargeRef, segsWrap, segFills,
        paceWrap, paceTimeFill, paceGap, paceTick, paceTimeText, paceTierPill, estEl
      } = refs;
      if (nameEl) setQuotaTextIfChanged(nameEl, formatQuotaWindowTitle(b));

      const pace = (statusOverride === 'no_permission' || opts.paceSuppressed)
        ? null
        : (b.pace && b.pace.available ? b.pace : null);

      if (pace) {
        setQuotaAttrIfChanged(row, 'data-pace-tier', String(pace.tier));
      } else {
        removeQuotaAttrIfPresent(row, 'data-pace-tier');
      }

      if (pctEl) {
        if (statusOverride === 'no_permission') {
          animateQuotaPercentNode(pctEl, null, false, t('quota.short.no_permission'));
        } else if (b.remainingFraction == null) {
          animateQuotaPercentNode(pctEl, null, false, t('quota.time.unknown'));
        } else {
          animateQuotaPercentNode(pctEl, b.remainingFraction, animate, b.percentText);
        }
      }

      if (resetEl) {
        const resetSuffix = b.hasResetTime
          ? ` · ${b.resetTimeText}${b.countdownText ? ` (${b.isResetPassed ? b.countdownText : formatCountdownMsCompact((b.resetAtMs || 0) - nowMs)})` : ''}`
          : ` · ${t('quota.time.reset')}: ${t('quota.time.unknown')}`;
        setQuotaTextIfChanged(resetEl, resetSuffix);
      }

      const bStatus = statusOverride || (b.remainingFraction == null
        ? 'unknown'
        : (b.isExhausted || b.remainingFraction === 0 ? 'exhausted' : (b.remainingFraction <= 0.2 ? 'low' : 'available')));
      const hasValidFrac = b.remainingFraction != null && Number.isFinite(Number(b.remainingFraction)) && statusOverride !== 'no_permission';
      const scaleVal = b.remainingFraction == null ? 0 : Math.max(0, Math.min(1, b.remainingFraction));
      const scaleStr = scaleVal.toFixed(4);
      const stageWidthStr = `${(scaleVal * 100).toFixed(2)}%`;

      if (miniSvg && miniFill) {
        if (!hasValidFrac) {
          setQuotaAttrIfChanged(miniFill, 'stroke-dashoffset', MINI_RING_C.toFixed(2));
          if (miniDot) setQuotaHiddenIfChanged(miniDot, true);
        } else {
          const offsetStr = (MINI_RING_C * (1 - scaleVal)).toFixed(2);
          setQuotaAttrIfChanged(miniFill, 'stroke-dashoffset', offsetStr);
          if (miniDot) {
            if (pace) {
              const pos = computePaceRingDotCoords(8, 8, 5.5, pace.timeRemaining);
              setQuotaAttrIfChanged(miniDot, 'cx', String(pos.x));
              setQuotaAttrIfChanged(miniDot, 'cy', String(pos.y));
              setQuotaHiddenIfChanged(miniDot, false);
            } else {
              setQuotaHiddenIfChanged(miniDot, true);
            }
          }
        }
      }

      if (fillEl) {
        setQuotaAttrIfChanged(fillEl, 'data-status', bStatus);
        if (getChildAttr(fillEl, 'data-fraction') !== scaleStr) {
          fillEl.setAttribute('data-fraction', scaleStr);
          if (typeof fillEl.style?.setProperty === 'function') {
            fillEl.style.setProperty('--quota-scale', scaleStr);
          }
          if (fillEl.style) {
            fillEl.style.transform = `scaleX(${scaleStr})`;
          }
        }
        let activeCells = 0;
        if (segsWrap && Array.isArray(segFills) && segFills.length === 20) {
          setQuotaAttrIfChanged(segsWrap, 'data-status', bStatus);
          if (hasValidFrac) {
            setQuotaHiddenIfChanged(segsWrap, false);
            const EPS = 1e-9;
            const fullBlocks = pace
              ? pace.fullBlocks
              : Math.min(20, Math.floor(scaleVal * 20 + EPS));
            const partialRaw = pace
              ? pace.partialBlockFrac
              : (fullBlocks >= 20 ? 0 : Math.max(0, scaleVal * 20 - fullBlocks));
            const partialFrac = partialRaw < EPS ? 0 : partialRaw;
            const minVis = pace
              ? pace.hasMinVisibleBlock
              : (scaleVal > 0 && fullBlocks === 0 && partialFrac > 0);
            const minOpacity = pace
              ? pace.partialVisualOpacity
              : (minVis && partialFrac < 0.25 ? 0.25 : partialFrac);
            activeCells = Math.min(20, fullBlocks + (partialFrac > 0 ? 1 : 0));

            for (let sIdx = 0; sIdx < 20; sIdx++) {
              const sf = segFills[sIdx];
              if (!sf?.style) continue;
              if (sIdx < fullBlocks) {
                if (sf.style.width !== '100%') sf.style.width = '100%';
                if (sf.style.opacity !== '1') sf.style.opacity = '1';
                sf.style.setProperty?.('--seg-opacity', '1');
              } else if (sIdx === fullBlocks && partialFrac > 0) {
                if (minVis && partialFrac < 0.25) {
                  if (sf.style.width !== '100%') sf.style.width = '100%';
                  const opStr = String(minOpacity);
                  if (sf.style.opacity !== opStr) sf.style.opacity = opStr;
                  sf.style.setProperty?.('--seg-opacity', opStr);
                } else {
                  const wStr = `${(partialFrac * 100).toFixed(1)}%`;
                  if (sf.style.width !== wStr) sf.style.width = wStr;
                  if (sf.style.opacity !== '0.85') sf.style.opacity = '0.85';
                  sf.style.setProperty?.('--seg-opacity', '0.85');
                }
              } else {
                if (sf.style.width !== '0%') sf.style.width = '0%';
                if (sf.style.opacity !== '0') sf.style.opacity = '0';
                sf.style.setProperty?.('--seg-opacity', '0');
                removeQuotaAttrIfPresent(sf, 'data-cell-pulse');
                sf.style?.removeProperty?.('--quota-cell-delay');
              }
            }
          } else {
            setQuotaHiddenIfChanged(segsWrap, true);
          }
        }

        const chargeEligible = Boolean(
          statusOverride !== 'no_permission' &&
          bStatus !== 'no_permission' &&
          bStatus !== 'unknown' &&
          b.remainingFraction != null &&
          Number.isFinite(Number(b.remainingFraction)) &&
          scaleVal > 0 &&
          activeCells > 0
        );
        if (chargeStage) {
          setQuotaAttrIfChanged(chargeStage, 'data-status', bStatus);
          if (getChildAttr(chargeStage, 'data-fraction') !== scaleStr) {
            chargeStage.setAttribute('data-fraction', scaleStr);
            if (chargeStage.style) {
              chargeStage.style.width = stageWidthStr;
            }
          }
        }
        if (track) {
          setQuotaAttrIfChanged(track, 'data-charge-eligible', chargeEligible ? 'true' : 'false');
          setQuotaAttrIfChanged(track, 'data-segmented', hasValidFrac ? 'true' : 'false');
          if (!chargeEligible) {
            removeQuotaAttrIfPresent(track, 'data-charging');
            if (chargeStage) setQuotaHiddenIfChanged(chargeStage, true);
            if (chargeRef) quotaActiveChargeRefs.delete(chargeRef);
          }
        }
        if (chargeRef) {
          chargeRef.activeCells = activeCells;
          chargeRef.chargeEligible = chargeEligible;
          if (chargeEligible && Array.isArray(opts.chargeTargets)) {
            opts.chargeTargets.push(chargeRef);
          }
        }
      }

      if (paceWrap) {
        if (pace) {
          setQuotaHiddenIfChanged(paceWrap, false);
          setQuotaAttrIfChanged(paceWrap, 'data-pace-tier', String(pace.tier));
          const timeLeftPctStr = `${(pace.timeRemaining * 100).toFixed(2)}%`;
          if (paceTimeFill?.style && paceTimeFill.style.width !== timeLeftPctStr) {
            paceTimeFill.style.width = timeLeftPctStr;
          }
          if (paceTick?.style && paceTick.style.left !== timeLeftPctStr) {
            paceTick.style.left = timeLeftPctStr;
          }
          if (paceGap) {
            if (pace.hasGap && pace.gapWidthPct > 0) {
              setQuotaHiddenIfChanged(paceGap, false);
              setQuotaAttrIfChanged(paceGap, 'data-pace-tier', String(pace.tier));
              if (paceGap.style) {
                const lStr = `${pace.gapLeftPct.toFixed(2)}%`;
                const wStr = `${pace.gapWidthPct.toFixed(2)}%`;
                if (paceGap.style.left !== lStr) paceGap.style.left = lStr;
                if (paceGap.style.width !== wStr) paceGap.style.width = wStr;
              }
            } else {
              setQuotaHiddenIfChanged(paceGap, true);
            }
          }
          const countdownStr = formatCountdownMsCompact(pace.remainingTimeMs);
          if (paceTimeText) {
            setQuotaTextIfChanged(paceTimeText, t('quota.pace.resetIn', { countdown: countdownStr, pct: pace.timePct }));
          }
          const pillLabel = formatQuotaPaceDeltaText(pace);
          if (paceTierPill) {
            setQuotaAttrIfChanged(paceTierPill, 'data-pace-tier', String(pace.tier));
            setQuotaTextIfChanged(paceTierPill, pillLabel);
          }
          const deltaSign = pace.deltaPct >= 0 ? '+' : '';
          const tipLines = [
            t('quota.pace.tooltip', {
              quotaPct: pace.quotaPct,
              timePct: pace.timePct,
              countdown: countdownStr,
              window: formatQuotaWindowTitle(b),
              deltaStr: `${deltaSign}${pace.deltaPct}%`,
              tierLabel: getQuotaPaceTierLabel(pace)
            })
          ];
          if (pace.estRunoutMs) {
            tipLines.push(t('quota.pace.estRunout', { eta: formatCountdownMsCompact(pace.estRunoutMs) }));
          }
          const tipText = tipLines.join('\n');
          if (paceWrap.title !== tipText) paceWrap.title = tipText;
        } else {
          setQuotaHiddenIfChanged(paceWrap, true);
          removeQuotaAttrIfPresent(paceWrap, 'data-pace-tier');
          if (paceGap) setQuotaHiddenIfChanged(paceGap, true);
        }
      }

      if (estEl) {
        const estText = statusOverride === 'no_permission' ? '' : formatBucketTokenEstimateLine(b.tokenEstimate);
        if (estText) {
          setQuotaHiddenIfChanged(estEl, false);
          setQuotaTextIfChanged(estEl, estText);
        } else {
          setQuotaHiddenIfChanged(estEl, true);
          setQuotaTextIfChanged(estEl, '');
        }
      }
      desiredRows.push(row);
    }

    reconcileQuotaChildOrder(container, desiredRows);
  }

  function renderPoolCompactList(compactBox, pool, paceSuppressed = false) {
    if (!compactBox) return;
    const list = Array.isArray(pool?.buckets) ? pool.buckets : [];
    if (pool?.noPermission || !list.length) {
      setQuotaHiddenIfChanged(compactBox, true);
      reconcileQuotaChildOrder(compactBox, []);
      return;
    }
    setQuotaHiddenIfChanged(compactBox, false);

    const existingRows = new Map();
    for (const ch of Array.from(compactBox.children || [])) {
      const bk = getChildAttr(ch, 'data-bucket-key');
      if (bk) existingRows.set(bk, ch);
    }

    const desiredRows = [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const bKey = String(b.bucketId || b.windowKey || `b-${i}`);
      let cRow = existingRows.get(bKey);
      let cRefs = cRow ? quotaNodeRefsMap.get(cRow) : null;

      if (!cRow || !cRefs) {
        cRow = document.createElement('div');
        cRow.className = 'quota-pool-compact-row';
        cRow.setAttribute('data-bucket-key', bKey);

        const winEl = document.createElement('span');
        winEl.className = 'quota-compact-win';

        const barEl = document.createElement('div');
        barEl.className = 'quota-compact-bar';
        const cFill = document.createElement('div');
        cFill.className = 'quota-compact-fill';
        const cGap = document.createElement('div');
        cGap.className = 'quota-compact-gap';
        cGap.hidden = true;
        const cTick = document.createElement('div');
        cTick.className = 'quota-compact-tick';
        cTick.hidden = true;
        barEl.appendChild(cFill);
        barEl.appendChild(cGap);
        barEl.appendChild(cTick);

        const cVal = document.createElement('span');
        cVal.className = 'quota-compact-val';
        const cTier = document.createElement('span');
        cTier.className = 'quota-compact-tier';
        cTier.hidden = true;

        cRow.appendChild(winEl);
        cRow.appendChild(barEl);
        cRow.appendChild(cVal);
        cRow.appendChild(cTier);

        cRefs = { winEl, cFill, cGap, cTick, cVal, cTier };
        quotaNodeRefsMap.set(cRow, cRefs);
      }

      const { winEl, cFill, cGap, cTick, cVal, cTier } = cRefs;
      const wShort = b.windowShort || (b.windowKey === '5h' ? '5h' : (b.windowKey === 'weekly' ? '7d' : (b.windowKey === 'daily' ? '24h' : '—')));
      setQuotaTextIfChanged(winEl, wShort);

      const pace = !paceSuppressed && b.pace && b.pace.available ? b.pace : null;
      const frac = b.remainingFraction == null ? null : Math.max(0, Math.min(1, Number(b.remainingFraction)));
      const bStatus = frac == null
        ? 'unknown'
        : (b.isExhausted || frac === 0 ? 'exhausted' : (frac <= 0.2 ? 'low' : 'available'));

      if (pace) {
        setQuotaAttrIfChanged(cRow, 'data-pace-tier', String(pace.tier));
      } else {
        removeQuotaAttrIfPresent(cRow, 'data-pace-tier');
      }

      if (cFill) {
        setQuotaAttrIfChanged(cFill, 'data-status', bStatus);
        const isZeroFill = frac == null || frac === 0 || b.isExhausted === true;
        if (isZeroFill) {
          setQuotaAttrIfChanged(cFill, 'data-empty', 'true');
          if (cFill.style && cFill.style.width !== '0%') cFill.style.width = '0%';
        } else {
          removeQuotaAttrIfPresent(cFill, 'data-empty');
          const wPct = `${(frac * 100).toFixed(1)}%`;
          if (cFill.style && cFill.style.width !== wPct) cFill.style.width = wPct;
        }
      }
      if (cGap) {
        if (pace && pace.hasGap && pace.gapWidthPct > 0) {
          setQuotaHiddenIfChanged(cGap, false);
          setQuotaAttrIfChanged(cGap, 'data-pace-tier', String(pace.tier));
          if (cGap.style) {
            const lStr = `${pace.gapLeftPct.toFixed(2)}%`;
            const wStr = `${pace.gapWidthPct.toFixed(2)}%`;
            if (cGap.style.left !== lStr) cGap.style.left = lStr;
            if (cGap.style.width !== wStr) cGap.style.width = wStr;
          }
        } else {
          setQuotaHiddenIfChanged(cGap, true);
        }
      }
      if (cTick) {
        if (pace) {
          setQuotaHiddenIfChanged(cTick, false);
          const tStr = `${(pace.timeRemaining * 100).toFixed(2)}%`;
          if (cTick.style && cTick.style.left !== tStr) cTick.style.left = tStr;
        } else {
          setQuotaHiddenIfChanged(cTick, true);
        }
      }
      if (cVal) {
        setQuotaTextIfChanged(cVal, frac == null ? t('quota.time.unknown') : (b.percentText || `${Math.round(frac * 100)}%`));
      }
      if (cTier) {
        if (pace) {
          setQuotaHiddenIfChanged(cTier, false);
          setQuotaTextIfChanged(cTier, getQuotaPaceTierLabel(pace));
        } else {
          setQuotaHiddenIfChanged(cTier, true);
          setQuotaTextIfChanged(cTier, '');
        }
      }
      desiredRows.push(cRow);
    }
    reconcileQuotaChildOrder(compactBox, desiredRows);
  }

  // =========================================================================
  // PR #83：额度看板双层滚动恢复
  // =========================================================================
  const QUOTA_SCROLL_RESTORE_STEPS_MS = [0, 400, 1200, 2200];
  const QUOTA_SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' ', 'Spacebar']);
  let quotaScrollRestoreTimers = [];
  let quotaScrollUserIntentAt = 0;

  function clearQuotaScrollRestoreTimers() {
    for (const timer of quotaScrollRestoreTimers) clearTimeout(timer);
    quotaScrollRestoreTimers = [];
  }

  function cancelQuotaScrollRestore() {
    if (!quotaScrollRestoreTimers.length) return false;
    quotaScrollUserIntentAt = Date.now();
    clearQuotaScrollRestoreTimers();
    return true;
  }

  function applyQuotaScrollPositions(entries) {
    // 用户刚主动滚过就绝不再抢回去（移除旧实现里「恢复期间冻结用户滚动」的逻辑）
    if (Date.now() - quotaScrollUserIntentAt < 200) return;
    for (const [node, top] of entries) {
      if (!node || typeof top !== 'number') continue;
      if (Math.abs(Number(node.scrollTop) - top) > 1) node.scrollTop = top;
    }
  }

  function armPanelScrollRestoreTimers(entries) {
    clearQuotaScrollRestoreTimers();
    if (!entries || !entries.length) return;
    for (const delay of QUOTA_SCROLL_RESTORE_STEPS_MS) {
      if (delay === 0) {
        applyQuotaScrollPositions(entries);
        continue;
      }
      quotaScrollRestoreTimers.push(setTimeout(() => {
        if (state.disposed) return;
        const panelEl = el('panel-quota');
        if (!panelEl || panelEl.hidden) return;
        applyQuotaScrollPositions(entries);
      }, delay));
    }
  }

  let quotaScrollIntentBound = false;
  function bindQuotaScrollUserIntentOnce() {
    if (quotaScrollIntentBound) return;
    quotaScrollIntentBound = true;
    bindQuotaScrollUserIntent();
  }

  function bindQuotaScrollUserIntent() {
    for (const nodeId of ['view-quota', 'panel-quota', 'panel']) {
      const node = el(nodeId);
      if (!node?.addEventListener) continue;
      for (const evt of ['wheel', 'touchstart', 'mousedown']) {
        node.addEventListener(evt, () => { cancelQuotaScrollRestore(); }, { passive: true });
      }
      node.addEventListener('keydown', (e) => {
        if (e && QUOTA_SCROLL_KEYS.has(e.key)) cancelQuotaScrollRestore();
      });
    }
    if (typeof activeDisposers !== 'undefined') {
      activeDisposers.add(() => { clearQuotaScrollRestoreTimers(); });
    }
  }

  function renderQuotaBoard(nowMs = Date.now(), renderOpts = {}) {
    bindQuotaScrollUserIntentOnce();
    const panel = el('panel-quota');
    const scrollPositions = !state.disposed && panel && !panel.hidden
      ? [el('view-quota'), panel, el('panel')].filter(node => node && !node.hidden).map(node => [node, node.scrollTop])
      : [];
    const viewQuotaBody = el('view-quota');
    const view = computeEffectiveQuotaView(nowMs);
    lastComputedQuotaView = view;
    const currentSig = computeQuotaVisualSignature(view);
    const chargeBarTargets = renderOpts.chargeBars ? [] : null;
    const shouldAnimate = Boolean(
      renderOpts.animate !== undefined
        ? renderOpts.animate
        : (quotaPendingSmoothAnim && quotaLastSnapshotSig !== null && currentSig !== quotaLastSnapshotSig)
    );
    if (renderOpts.consumeAnim !== false && quotaPendingSmoothAnim) {
      quotaPendingSmoothAnim = false;
    }
    quotaLastSnapshotSig = currentSig;

    // 1. 渲染顶栏圆环入口与窄屏溢出菜单项（不只靠颜色，必含数值/状态短文本与时间刻点）
    const bQuota = el('badge-quota');
    const qFill = el('quota-ring-fill');
    const qPaceDot = el('quota-ring-pace-dot');
    const qVal = el('quota-badge-val');
    const qTag = el('quota-badge-tag');
    const qDual = el('quota-badge-dual');
    const oQuotaVal = el('overflow-quota-val');
    const matchedPoolObjTop = (view.pools || []).find(p => p.poolKey === view.currentModel?.poolKey) || null;
    const topPaceAllowed = view.activeStatus === 'available' || view.activeStatus === 'low';
    const topPace = topPaceAllowed
      ? ((view.badge?.pace && view.badge.pace.available ? view.badge.pace : null)
        || (matchedPoolObjTop?.primaryBucket?.pace && matchedPoolObjTop.primaryBucket.pace.available ? matchedPoolObjTop.primaryBucket.pace : null))
      : null;

    if (bQuota) {
      setQuotaAttrIfChanged(bQuota, 'data-quota-state', view.activeStatus || 'unknown');
      const topQuotaLevel = (view.activeStatus === 'available' || view.activeStatus === 'low' || view.activeStatus === 'exhausted')
        ? (view.activeStatus === 'exhausted'
          ? 'danger'
          : (view.badge?.fraction != null && Number.isFinite(Number(view.badge.fraction))
            ? (Number(view.badge.fraction) < 0.2 ? 'danger' : (Number(view.badge.fraction) < 0.5 ? 'warn' : 'ok'))
            : ''))
        : '';
      if (topQuotaLevel) {
        setQuotaAttrIfChanged(bQuota, 'data-quota-level', topQuotaLevel);
      } else {
        removeQuotaAttrIfPresent(bQuota, 'data-quota-level');
      }
      if (topPace) {
        setQuotaAttrIfChanged(bQuota, 'data-quota-pace-tier', String(topPace.tier));
      } else {
        removeQuotaAttrIfPresent(bQuota, 'data-quota-pace-tier');
      }
      const tipModel = view.currentModel?.productLabel || t('quota.current.unmatched');
      const matchedPoolObj = matchedPoolObjTop;
      const reasonMap = {
        tighter_window: currentPanelLanguage === 'en' ? 'tightest window' : (currentPanelLanguage === 'zh-TW' ? '最緊縮視窗優先' : '最紧缩窗口优先'),
        tie_window: currentPanelLanguage === 'en' ? '5h priority on tie' : (currentPanelLanguage === 'zh-TW' ? '同餘量優先短視窗' : '同余量优先短窗口'),
        single_window: currentPanelLanguage === 'en' ? 'single window' : (currentPanelLanguage === 'zh-TW' ? '單一限額視窗' : '单一限额窗口'),
        user_5h: t('quota.modeTag.5h'),
        user_weekly: t('quota.modeTag.weekly')
      };
      const winLines = (matchedPoolObj?.buckets || []).map(b => {
        const wTag = b.windowShort || formatQuotaWindowTitle(b);
        const wReset = b.hasResetTime ? `${b.resetTimeText} (${formatCountdownMsCompact((b.resetAtMs || 0) - nowMs)})` : t('quota.time.unknown');
        const paceNote = (b.pace && b.pace.available && topPaceAllowed) ? ` · ${formatQuotaPaceDeltaText(b.pace)}` : '';
        return `${wTag}: ${b.percentText || t('quota.time.unknown')} (${wReset}${paceNote})`;
      });
      const selNote = matchedPoolObj?.primaryBucket
        ? `${matchedPoolObj.primaryBucket.windowShort || formatQuotaWindowTitle(matchedPoolObj.primaryBucket)} · ${reasonMap[matchedPoolObj.selectionReason] || ''}`
        : '';
      const modeTag = t(`quota.modeTag.${quotaBadgeWindowMode}`);
      const updatedStr = view.fetchedAtMs ? new Date(view.fetchedAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : t('quota.time.unknown');
      const poolHeader = matchedPoolObj?.title ? ` · ${matchedPoolObj.title}` : '';
      const tipReset = view.activeReset?.hasResetTime
        ? `${view.activeReset.resetTimeText} (${formatCountdownMsCompact((view.activeReset.resetAtMs || 0) - nowMs)})`
        : t('quota.time.unknown');
      const nextTitle = [
        `${tipModel}${poolHeader} · ${view.activeStatusLabel} (${view.badge.text})${selNote ? ` [${selNote}]` : ''} · [${modeTag}]`,
        winLines.length ? winLines.join(' | ') : `${t('quota.time.reset')}: ${tipReset}`,
        `${currentPanelLanguage === 'en' ? 'Updated' : '更新'}: ${updatedStr}`,
        t('settings.quotaBadgeMode.desc')
      ].filter(Boolean).join('\n');
      if (bQuota.title !== nextTitle) bQuota.title = nextTitle;
      setQuotaAttrIfChanged(bQuota, 'aria-label', `${t('badge.quota.aria')}: ${view.badge.text} (${view.activeStatusLabel})`);
    }
    if (qPaceDot) {
      if (topPace) {
        const dotPos = computePaceRingDotCoords(9, 9, RING_RADIUS, topPace.timeRemaining);
        setQuotaAttrIfChanged(qPaceDot, 'cx', String(dotPos.x));
        setQuotaAttrIfChanged(qPaceDot, 'cy', String(dotPos.y));
        setQuotaHiddenIfChanged(qPaceDot, false);
      } else {
        setQuotaHiddenIfChanged(qPaceDot, true);
      }
    }
    if (qFill) {
      if (view.badge.fraction == null) {
        const nextDash = view.activeStatus === 'unknown' ? '10 30.84' : `0 ${RING_CIRCUMFERENCE.toFixed(2)}`;
        setQuotaAttrIfChanged(qFill, 'stroke-dasharray', nextDash);
        setQuotaAttrIfChanged(qFill, 'stroke-dashoffset', '0');
        quotaBadgeLastHasFraction = false;
      } else {
        const clampedFrac = Math.max(0, Math.min(1, view.badge.fraction));
        const offsetStr = (RING_CIRCUMFERENCE * (1 - clampedFrac)).toFixed(2);
        const dashStr = `${RING_CIRCUMFERENCE.toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}`;
        if (!quotaBadgeLastHasFraction && qFill.style && typeof qFill.getBoundingClientRect === 'function') {
          qFill.style.transition = 'none';
          qFill.setAttribute('stroke-dasharray', dashStr);
          qFill.setAttribute('stroke-dashoffset', offsetStr);
          qFill.getBoundingClientRect();
          qFill.style.transition = '';
        } else {
          setQuotaAttrIfChanged(qFill, 'stroke-dasharray', dashStr);
          setQuotaAttrIfChanged(qFill, 'stroke-dashoffset', offsetStr);
        }
        quotaBadgeLastHasFraction = true;
      }
    }
    const useDualDisplay = quotaBadgeWindowMode === 'both'
      && state.layoutMode !== 'compact'
      && Array.isArray(view.badge.dualBuckets)
      && view.badge.dualBuckets.length === 2;
    if (bQuota) {
      if (useDualDisplay) bQuota.setAttribute?.('data-quota-dual', 'true');
      else bQuota.removeAttribute?.('data-quota-dual');
    }
    if (useDualDisplay && qDual) {
      if (qVal) setQuotaHiddenIfChanged(qVal, true);
      if (qTag) setQuotaHiddenIfChanged(qTag, true);
      setQuotaHiddenIfChanged(qDual, false);
      const line0 = qDual.children?.[0] || document.createElement('span');
      line0.className = 'quota-dual-line';
      line0.textContent = view.badge.dualBuckets[0].text;
      const line1 = qDual.children?.[1] || document.createElement('span');
      line1.className = 'quota-dual-line is-secondary';
      line1.textContent = view.badge.dualBuckets[1].text;
      if (qDual.children?.length !== 2) {
        qDual.replaceChildren?.();
        qDual.appendChild?.(line0);
        qDual.appendChild?.(line1);
      }
    } else {
      if (qDual) setQuotaHiddenIfChanged(qDual, true);
      if (qVal) {
        setQuotaHiddenIfChanged(qVal, false);
        const hasNumericPct = view.activeStatus !== 'exhausted' && view.activeStatus !== 'no_permission' && view.activeStatus !== 'error' && view.badge.fraction != null;
        if (hasNumericPct) {
          animateQuotaPercentNode(qVal, view.badge.fraction, shouldAnimate, view.badge.text);
          if (!shouldAnimate) {
            setQuotaTextIfChanged(qVal, view.badge.text);
          }
        } else {
          let dispVal = view.badge.text;
          if (view.activeStatus === 'exhausted') dispVal = t('quota.short.exhausted');
          else if (view.activeStatus === 'no_permission') dispVal = t('quota.short.no_permission');
          else if (view.activeStatus === 'error') dispVal = t('quota.short.error');
          else if (view.activeStatus === 'unknown' || view.badge.fraction == null) {
            dispVal = view.activeStatus === 'stale' ? t('quota.short.stale') : (view.badge.text || t('quota.short.unknown'));
          }
          animateQuotaPercentNode(qVal, null, false, dispVal);
          setQuotaTextIfChanged(qVal, dispVal);
        }
      }
      if (qTag) {
        let dispTag = view.badge.tag;
        if (view.activeStatus === 'error') dispTag = t('quota.retry');
        else if (view.activeStatus === 'stale' && view.badge.fraction != null) dispTag = t('quota.short.stale');
        if (dispTag) {
          setQuotaHiddenIfChanged(qTag, false);
          setQuotaTextIfChanged(qTag, dispTag);
        } else {
          setQuotaHiddenIfChanged(qTag, true);
          setQuotaTextIfChanged(qTag, '');
        }
      }
    }
    if (oQuotaVal) {
      const dispTxt = useDualDisplay
        ? view.badge.dualBuckets.map(b => b.text).join(' / ')
        : (view.badge.fraction != null && view.activeStatus !== 'exhausted' && view.activeStatus !== 'no_permission' && view.activeStatus !== 'error'
          ? view.badge.text
          : (qVal ? qVal.textContent : view.badge.text));
      const dispTag = (!useDualDisplay && qTag && !qTag.hidden) ? qTag.textContent : '';
      setQuotaTextIfChanged(oQuotaVal, dispTag ? `${dispTxt} · ${dispTag}` : dispTxt);
    }


    // 2. 刷新按钮与横幅渲染（请求中维持现有文字、宽度与卡片数据，避免闪烁与布局抽动）
    const btnRefresh = el('btn-quota-refresh');
    const txtRefresh = el('quota-refresh-text');
    if (btnRefresh) {
      if (Boolean(btnRefresh.disabled) !== Boolean(quotaState.busy)) {
        btnRefresh.disabled = Boolean(quotaState.busy);
      }
      setQuotaAttrIfChanged(btnRefresh, 'data-busy', quotaState.busy ? 'true' : 'false');
    }
    if (txtRefresh) {
      setQuotaTextIfChanged(txtRefresh, t('quota.refresh.btn'));
    }

    const tierPill = el('quota-plan-tier-pill');
    if (tierPill) {
      const tierTxt = view.planTierName || ANTIGRAVITY_TOKEN_DATA.planStatus?.tierName || '';
      if (tierTxt && tierTxt !== '未知') {
        setQuotaHiddenIfChanged(tierPill, false);
        setQuotaTextIfChanged(tierPill, tierTxt);
      } else {
        setQuotaHiddenIfChanged(tierPill, true);
      }
    }

    const bannerEl = el('quota-banner');
    const bannerTextEl = el('quota-banner-text');
    const bannerRetryBtn = el('btn-quota-banner-retry');
    const bannerRestartBtn = el('btn-quota-banner-restart');
    if (bannerEl && bannerTextEl) {
      const currentVer = METER_RENDERER_VERSION;
      const isBridgeMissing = quotaState.errorKind === 'bridge_unavailable';
      const observedBackendVer = backendStatus.backendVersion || quotaState.collectorVersion || null;
      const isStaleCollectorAfterUpdate = Boolean(
        pendingUpdateRestart &&
        (!quotaState.collectorVersion || quotaState.collectorVersion !== currentVer) &&
        (Boolean(quotaState.error) || view.activeStatus === 'no_permission' || view.activeStatus === 'unknown')
      );
      const isExplicitBackendMismatch = Boolean(
        !isBridgeMissing &&
        !isStaleCollectorAfterUpdate &&
        observedBackendVer &&
        observedBackendVer !== currentVer &&
        (backendStatus.hotReloadFallback || pendingUpdateRestart || backendStatus.backendVersionMismatch)
      );
      const needsRestartAction = isBridgeMissing || isStaleCollectorAfterUpdate || isExplicitBackendMismatch;
      if (bannerRestartBtn) {
        setQuotaHiddenIfChanged(bannerRestartBtn, !(needsRestartAction && hostSupportsRestart));
      }
      if (bannerRetryBtn) {
        setQuotaHiddenIfChanged(bannerRetryBtn, isBridgeMissing);
      }

      if (isBridgeMissing) {
        setQuotaHiddenIfChanged(bannerEl, false);
        setQuotaAttrIfChanged(bannerEl, 'data-tone', 'warn');
        const msg = hostSupportsRestart
          ? t('quota.bridgeMissing')
          : `${t('quota.bridgeMissing')} ${t('client.restart.hostNotSupported')}`;
        setQuotaTextIfChanged(bannerTextEl, msg);
      } else if (isStaleCollectorAfterUpdate) {
        setQuotaHiddenIfChanged(bannerEl, false);
        setQuotaAttrIfChanged(bannerEl, 'data-tone', 'warn');
        const msg = hostSupportsRestart
          ? t('quota.pendingRestartBanner')
          : `${t('quota.pendingRestartBanner')} ${t('client.restart.hostNotSupported')}`;
        setQuotaTextIfChanged(bannerTextEl, msg);
      } else if (isExplicitBackendMismatch) {
        setQuotaHiddenIfChanged(bannerEl, false);
        setQuotaAttrIfChanged(bannerEl, 'data-tone', 'warn');
        const baseMsg = t('quota.backendMismatchBanner', {
          uiVer: currentVer,
          backendVer: `v${observedBackendVer}`,
          source: backendStatus.backendSource || 'host'
        });
        const msg = hostSupportsRestart ? baseMsg : `${baseMsg} ${t('client.restart.hostNotSupported')}`;
        setQuotaTextIfChanged(bannerTextEl, msg);
      } else if (view.syncState === 'error' && view.lastError) {
        setQuotaHiddenIfChanged(bannerEl, false);
        setQuotaAttrIfChanged(bannerEl, 'data-tone', 'error');
        setQuotaTextIfChanged(bannerTextEl, t('quota.errorBanner', { reason: view.lastError }));
      } else if (view.syncState === 'stale') {
        setQuotaHiddenIfChanged(bannerEl, false);
        setQuotaAttrIfChanged(bannerEl, 'data-tone', 'warn');
        const staleReason = view.lastError
          || (view.pools.some(p => p.isResetPassed && p.remainingFraction === 0) ? t('quota.resetPassReason') : t('quota.ageExpiredReason'));
        setQuotaTextIfChanged(bannerTextEl, t('quota.staleBanner', { reason: staleReason }));
      } else {
        setQuotaHiddenIfChanged(bannerEl, true);
      }
    }

    // 三时间分列渲染：数据更新时间 / 下次自动刷新 / 当前额度重置
    const tUpd = el('quota-time-updated');
    const tNext = el('quota-time-next');
    const tReset = el('quota-time-reset');
    if (tUpd) {
      const updStr = formatQuotaDateTime(view.fetchedAtMs);
      setQuotaTextIfChanged(tUpd, updStr);
      if (tUpd.title !== updStr) tUpd.title = updStr;
    }
    if (tNext) {
      const prevNextText = String(tNext.textContent || '').trim();
      const hasValidNextText = Boolean(prevNextText && prevNextText !== '—' && prevNextText !== t('quota.time.unknown') && prevNextText !== t('quota.refresh.busy'));
      let nextStr = null;
      if (quotaState.busy) {
        if (!hasValidNextText) nextStr = t('quota.refresh.busy');
      } else if (quotaState.autoPaused) {
        nextStr = t('quota.time.paused');
      } else if (Number.isFinite(Number(quotaState.nextRefreshAtMs))) {
        const nextDiff = quotaState.nextRefreshAtMs - nowMs;
        if (nextDiff > 0) {
          nextStr = `${formatQuotaDateTime(quotaState.nextRefreshAtMs).slice(6)} (${formatCountdownMsCompact(nextDiff)})`;
        } else if (!hasValidNextText) {
          nextStr = t('quota.refresh.busy');
        }
      } else {
        nextStr = t('quota.time.unknown');
      }
      if (nextStr !== null) {
        setQuotaTextIfChanged(tNext, nextStr);
        if (tNext.title !== nextStr) tNext.title = nextStr;
      }
    }
    if (tReset) {
      let resetStr = t('quota.time.unknown');
      if (view.activeReset?.hasResetTime) {
        const diffText = view.activeReset.isResetPassed
          ? t('quota.resetPassReason')
          : formatCountdownMsCompact((view.activeReset.resetAtMs || 0) - nowMs);
        resetStr = `${view.activeReset.resetTimeText} (${diffText})`;
      }
      setQuotaTextIfChanged(tReset, resetStr);
      if (tReset.title !== resetStr) tReset.title = resetStr;
    }

    // 当前会话模型概览卡片（唯一主池双轨与所属模型芯片）
    const renderQuotaModelChips = (chipsBox, modelsList, currentProductKey) => {
      if (!chipsBox) return;
      const list = Array.isArray(modelsList) ? modelsList : [];
      if (!list.length) {
        setQuotaHiddenIfChanged(chipsBox, true);
        return;
      }
      setQuotaHiddenIfChanged(chipsBox, false);
      const chipsSig = list.map(m => `${m.productKey}:${m.productLabel}:${(m.efforts || []).join('/')}:${m.noPermission ? 1 : 0}:${m.noticeText || ''}:${currentProductKey === m.productKey ? 1 : 0}:${t('quota.short.no_permission')}`).join(';');
      if (getChildAttr(chipsBox, 'data-chips-sig') === chipsSig) return;
      chipsBox.setAttribute('data-chips-sig', chipsSig);
      const chipNodes = [];
      for (const m of list) {
        const chip = document.createElement('span');
        chip.className = 'quota-model-chip';
        if (currentProductKey && m.productKey === currentProductKey) {
          chip.setAttribute('data-current-model', 'true');
        }
        const lbl = document.createElement('span');
        lbl.textContent = m.productLabel;
        chip.appendChild(lbl);
        if (m.efforts && m.efforts.length) {
          const ef = document.createElement('span');
          ef.className = 'quota-chip-efforts';
          ef.textContent = `(${m.efforts.join('/')})`;
          chip.appendChild(ef);
        }
        if (m.noPermission) {
          const np = document.createElement('span');
          np.className = 'quota-chip-noperm';
          np.textContent = t('quota.short.no_permission');
          chip.appendChild(np);
        } else if (m.noticeText) {
          const nt = document.createElement('span');
          nt.className = 'quota-chip-notice';
          nt.title = m.noticeText;
          nt.textContent = m.noticeTitle || 'Notice';
          chip.appendChild(nt);
        }
        chipNodes.push(chip);
      }
      reconcileQuotaChildOrder(chipsBox, chipNodes);
    };

    const curModelEl = el('quota-cur-model');
    const curPoolEl = el('quota-cur-pool');
    const curEstEl = el('quota-cur-est');
    const curStatusEl = el('quota-cur-status');
    const curPacePillEl = el('quota-cur-pace-pill');
    const curAlertEl = el('quota-cur-alert');
    const curBucketsEl = el('quota-cur-buckets');
    const curModelsChipsEl = el('quota-cur-models-chips');

    const matchedPoolObj = view.pools.find(p => p.poolKey === view.currentModel?.poolKey);
    const paceSuppressedGlobal = view.syncState === 'stale' || view.syncState === 'error';

    if (curModelEl) {
      setQuotaTextIfChanged(curModelEl, view.currentModel?.productLabel || t('quota.current.unmatched'));
    }
    if (curPoolEl) {
      setQuotaTextIfChanged(curPoolEl, view.currentModel?.poolTitle ? `${view.currentModel.poolTitle}` : '');
    }
    if (curEstEl) {
      const rawEstText = !view.currentModel?.noPermission && matchedPoolObj?.primaryBucket?.tokenEstimate
        ? formatBucketTokenEstimateLine(matchedPoolObj.primaryBucket.tokenEstimate)
        : '';
      const curEstText = rawEstText ? rawEstText.replace(/^~\s*/, '约 ') : '';
      if (curEstText) {
        setQuotaHiddenIfChanged(curEstEl, false);
        setQuotaTextIfChanged(curEstEl, curEstText);
      } else {
        setQuotaHiddenIfChanged(curEstEl, true);
        setQuotaTextIfChanged(curEstEl, '');
      }
    }
    if (curStatusEl) {
      setQuotaClassIfChanged(curStatusEl, `key-pill ${getQuotaPillClass(view.activeStatus)}`);
      setQuotaTextIfChanged(curStatusEl, getQuotaStatusLabelText(view.activeStatus));
    }
    if (curPacePillEl) {
      const curPrimaryPace = !view.currentModel?.noPermission && !paceSuppressedGlobal && matchedPoolObj?.primaryBucket?.pace?.available
        ? matchedPoolObj.primaryBucket.pace
        : null;
      if (curPrimaryPace) {
        setQuotaHiddenIfChanged(curPacePillEl, false);
        setQuotaAttrIfChanged(curPacePillEl, 'data-pace-tier', String(curPrimaryPace.tier));
        setQuotaTextIfChanged(curPacePillEl, `${t('quota.pace.labelPrefix')} · ${formatQuotaPaceDeltaText(curPrimaryPace)}`);
      } else {
        setQuotaHiddenIfChanged(curPacePillEl, true);
        removeQuotaAttrIfPresent(curPacePillEl, 'data-pace-tier');
        setQuotaTextIfChanged(curPacePillEl, '');
      }
    }
    if (curAlertEl) {
      if (view.currentModel?.noPermission && view.currentModel?.unavailabilityReason) {
        setQuotaHiddenIfChanged(curAlertEl, false);
        setQuotaAttrIfChanged(curAlertEl, 'data-kind', 'noperm');
        setQuotaTextIfChanged(curAlertEl, view.currentModel.unavailabilityReason);
      } else if (
        view.currentModel?.noticeText &&
        !/^(?:new|beta|preview|updated|notice|recommended)$/i.test(String(view.currentModel.noticeText).trim())
      ) {
        setQuotaHiddenIfChanged(curAlertEl, false);
        setQuotaAttrIfChanged(curAlertEl, 'data-kind', 'notice');
        setQuotaTextIfChanged(curAlertEl, `Notice: ${view.currentModel.noticeText}`);
      } else {
        setQuotaHiddenIfChanged(curAlertEl, true);
      }
    }
    if (curBucketsEl) {
      renderQuotaBucketsContainer(
        curBucketsEl,
        matchedPoolObj?.buckets || [],
        view.currentModel?.noPermission ? 'no_permission' : null,
        {
          animate: shouldAnimate,
          nowMs,
          chargeTargets: view.currentModel?.noPermission ? null : chargeBarTargets,
          paceSuppressed: paceSuppressedGlobal
        }
      );
    }
    if (curModelsChipsEl) {
      renderQuotaModelChips(curModelsChipsEl, matchedPoolObj?.models || [], view.currentModel?.productKey || null);
    }

    // 其他共享额度池列表（当前池已于上方唯一双轨区展示，此处不再重复渲染主池）
    const poolsHeadingEl = el('quota-pools-heading');
    const poolsHeaderEl = poolsHeadingEl?.parentElement || null;
    const listEl = el('quota-pools-list');
    if (listEl) {
      const hasIdentifiedCurrentPool = Boolean(view.currentModel?.poolKey && view.pools.some(p => p.poolKey === view.currentModel.poolKey));
      if (poolsHeadingEl) {
        setQuotaTextIfChanged(poolsHeadingEl, t(hasIdentifiedCurrentPool ? 'quota.pools.othersHeading' : 'quota.pools.heading'));
      }
      if (!view.pools.length) {
        if (poolsHeaderEl) setQuotaHiddenIfChanged(poolsHeaderEl, false);
        setQuotaHiddenIfChanged(listEl, false);
        let emptyEl = Array.from(listEl.children || []).find(ch => String(ch.className || '').includes('quota-pools-empty-state')) || null;
        if (!emptyEl) {
          emptyEl = document.createElement('div');
          emptyEl.className = 'quota-pools-empty-state';
          if (emptyEl.style) emptyEl.style.cssText = 'font-size:11px;color:var(--ag-text-muted);padding:10px;text-align:center;border:1px dashed var(--ag-border-subcard);border-radius:7px';
        }
        setQuotaTextIfChanged(emptyEl, t('quota.pools.empty'));
        reconcileQuotaChildOrder(listEl, [emptyEl]);
      } else {
        const existingCards = new Map();
        for (const ch of Array.from(listEl.children || [])) {
          const pk = getChildAttr(ch, 'data-pool-key');
          if (pk) existingCards.set(pk, ch);
        }

        const desiredCards = [];
        for (let pIdx = 0; pIdx < view.pools.length; pIdx++) {
          const pool = view.pools[pIdx];
          const isCurrentPool = hasIdentifiedCurrentPool ? pool.poolKey === view.currentModel.poolKey : false;
          if (isCurrentPool) continue;
          const isBrowsing = Boolean(view.browsePoolKey && pool.poolKey === view.browsePoolKey);
          const isExpanded = quotaExpandedPoolKeys.has(pool.poolKey);

          let card = existingCards.get(pool.poolKey);
          let refs = card ? quotaNodeRefsMap.get(card) : null;

          if (!card || !refs) {
            card = document.createElement('div');
            card.className = 'quota-pool-card';
            card.setAttribute('data-pool-key', pool.poolKey);
            card.addEventListener('click', () => {
              const curKey = computeEffectiveQuotaView(Date.now())?.currentModel?.poolKey || null;
              if (curKey !== pool.poolKey) {
                if (quotaExpandedPoolKeys.has(pool.poolKey)) {
                  quotaExpandedPoolKeys.delete(pool.poolKey);
                } else {
                  quotaExpandedPoolKeys.add(pool.poolKey);
                }
              }
              quotaState.browsePoolKey = pool.poolKey;
              renderQuotaBoard(Date.now(), { animate: false });
            });

            const top = document.createElement('div');
            top.className = 'quota-pool-top';
            const titleEl = document.createElement('div');
            titleEl.className = 'quota-pool-title';
            const tagsEl = document.createElement('div');
            tagsEl.className = 'quota-pool-tags';
            const curTagEl = document.createElement('span');
            curTagEl.className = 'quota-current-tag';
            curTagEl.hidden = true;
            const stPill = document.createElement('span');
            stPill.className = 'key-pill quota-pool-status-pill';
            const chevronEl = document.createElement('span');
            chevronEl.className = 'quota-pool-chevron';
            tagsEl.appendChild(curTagEl);
            tagsEl.appendChild(stPill);
            tagsEl.appendChild(chevronEl);
            top.appendChild(titleEl);
            top.appendChild(tagsEl);

            const reasonEl = document.createElement('div');
            reasonEl.className = 'quota-pool-reason';
            if (reasonEl.style) reasonEl.style.cssText = 'font-size:10.5px;color:var(--ag-text-muted);margin-bottom:4px';
            reasonEl.hidden = true;

            const bucketsBox = document.createElement('div');
            bucketsBox.className = 'quota-buckets-list';

            const chipsBox = document.createElement('div');
            chipsBox.className = 'quota-models-chips';

            const compactBox = document.createElement('div');
            compactBox.className = 'quota-pool-compact-list';
            compactBox.hidden = true;

            card.appendChild(top);
            card.appendChild(reasonEl);
            card.appendChild(bucketsBox);
            card.appendChild(chipsBox);
            card.appendChild(compactBox);
            refs = { titleEl, curTagEl, stPill, chevronEl, reasonEl, bucketsBox, chipsBox, compactBox };
            quotaNodeRefsMap.set(card, refs);
          }

          const { titleEl, curTagEl, stPill, chevronEl, reasonEl, bucketsBox, chipsBox, compactBox } = refs;

          if (isCurrentPool) setQuotaAttrIfChanged(card, 'data-active-current', 'true');
          else removeQuotaAttrIfPresent(card, 'data-active-current');
          if (isBrowsing) setQuotaAttrIfChanged(card, 'data-browsing', 'true');
          else removeQuotaAttrIfPresent(card, 'data-browsing');
          setQuotaAttrIfChanged(card, 'data-compact', isExpanded ? 'false' : 'true');
          setQuotaAttrIfChanged(card, 'aria-expanded', isExpanded ? 'true' : 'false');

          if (titleEl) setQuotaTextIfChanged(titleEl, pool.title);
          if (curTagEl) {
            if (isCurrentPool) {
              setQuotaHiddenIfChanged(curTagEl, false);
              setQuotaTextIfChanged(curTagEl, t('quota.current.tag'));
            } else {
              setQuotaHiddenIfChanged(curTagEl, true);
            }
          }
          if (chevronEl) {
            if (isCurrentPool) {
              setQuotaHiddenIfChanged(chevronEl, true);
            } else {
              setQuotaHiddenIfChanged(chevronEl, false);
              setQuotaTextIfChanged(chevronEl, isExpanded ? `▾ ${t('quota.pace.collapseHint')}` : `▸ ${t('quota.pace.expandHint')}`);
            }
          }
          if (stPill) {
            const pStatus = pool.noPermission ? 'no_permission' : (pool.status || 'unknown');
            setQuotaClassIfChanged(stPill, `key-pill quota-pool-status-pill ${getQuotaPillClass(pStatus)}`);
            const pctStr = !pool.noPermission && pool.percentText && pool.percentText !== '未知' ? ` · ${pool.percentText}` : '';
            setQuotaTextIfChanged(stPill, `${getQuotaStatusLabelText(pStatus)}${pctStr}`);
          }

          const poolPaceSuppressed = Boolean(pool.noPermission || view.syncState === 'stale' || view.syncState === 'error');
          if (pool.noPermission && pool.unavailabilityReason) {
            if (reasonEl) {
              setQuotaHiddenIfChanged(reasonEl, false);
              setQuotaTextIfChanged(reasonEl, pool.unavailabilityReason);
            }
            if (bucketsBox) {
              setQuotaHiddenIfChanged(bucketsBox, true);
              renderQuotaBucketsContainer(bucketsBox, [], null, { animate: false, nowMs });
            }
            if (compactBox) setQuotaHiddenIfChanged(compactBox, true);
          } else {
            if (reasonEl) setQuotaHiddenIfChanged(reasonEl, true);
            if (bucketsBox) {
              if (pool.buckets && pool.buckets.length) {
                setQuotaHiddenIfChanged(bucketsBox, false);
                renderQuotaBucketsContainer(bucketsBox, pool.buckets, null, {
                  animate: shouldAnimate,
                  nowMs,
                  chargeTargets: chargeBarTargets,
                  paceSuppressed: poolPaceSuppressed
                });
              } else {
                setQuotaHiddenIfChanged(bucketsBox, true);
                renderQuotaBucketsContainer(bucketsBox, [], null, { animate: false, nowMs });
              }
            }
            if (compactBox) {
              if (!isExpanded && pool.buckets && pool.buckets.length) {
                renderPoolCompactList(compactBox, pool, poolPaceSuppressed);
              } else {
                setQuotaHiddenIfChanged(compactBox, true);
              }
            }
          }

          if (chipsBox) {
            renderQuotaModelChips(chipsBox, pool.models || [], view.currentModel?.productKey || null);
          }
          desiredCards.push(card);
        }
        reconcileQuotaChildOrder(listEl, desiredCards);
        const hasOtherCards = desiredCards.length > 0;
        if (poolsHeaderEl) setQuotaHiddenIfChanged(poolsHeaderEl, !hasOtherCards);
        setQuotaHiddenIfChanged(listEl, !hasOtherCards);
      }
    }

    if (!state.disposed && panel && !panel.hidden) {
      // PR #83：把恢复绑定到真实 DOM 更新点（覆盖约 2.2s 的历史回填），
      // 且不再冻结用户滚动 —— 用户一旦主动滚动立即取消待恢复任务
      armPanelScrollRestoreTimers(scrollPositions);
    }

    if (renderOpts.chargeBars) {
      if (isQuotaReducedMotion()) {
        showQuotaUpToDateFeedback();
      } else if (chargeBarTargets && chargeBarTargets.length > 0) {
        triggerQuotaBarsChargeAnimation(chargeBarTargets);
      }
    }



    scheduleQuotaResetConfirmIfNeeded(view, nowMs);

  }

  function scheduleQuotaResetConfirmIfNeeded(view, nowMs = Date.now()) {
    if (state.disposed) return;
    if (quotaResetTimer) { clearTimeout(quotaResetTimer); quotaResetTimer = null; }
    // 找到未来最近的 resetAtMs 并设定到点 +2s 自动刷新；若刚过 reset 且尚未确认重拉则安排一次即时确认
    let soonestFutureMs = null;
    let passedKey = null;
    for (const p of (view.pools || [])) {
      for (const b of (p.buckets || [])) {
        if (!b.hasResetTime || !Number.isFinite(b.resetAtMs)) continue;
        if (b.resetAtMs > nowMs) {
          if (soonestFutureMs === null || b.resetAtMs < soonestFutureMs) soonestFutureMs = b.resetAtMs;
        } else if (b.remainingFraction === 0) {
          const rKey = `${p.poolKey}:${b.bucketId}:${b.resetTimeIso}`;
          if (quotaState.lastResetRequeryKey !== rKey) {
            passedKey = rKey;
          }
        }
      }
    }
    if (passedKey && !quotaState.busy) {
      quotaState.lastResetRequeryKey = passedKey;
      quotaResetTimer = setTimeout(() => { void syncQuotaFromHost(true); }, 1500);
      return;
    }
    if (soonestFutureMs !== null) {
      const waitMs = Math.min(2147483000, Math.max(2000, soonestFutureMs - nowMs + 2000));
      quotaResetTimer = setTimeout(() => { void syncQuotaFromHost(true); }, waitMs);
    }
  }

  function scheduleQuotaAutoRefresh(delayMs = null) {
    if (state.disposed) return;
    if (quotaAutoTimer) { clearTimeout(quotaAutoTimer); quotaAutoTimer = null; }
    const isWindowActive = host.getAttribute('data-window-active') !== 'false' && (typeof document === 'undefined' || !document.hidden);
    let interval = delayMs;
    if (!Number.isFinite(interval) || interval <= 0) {
      if (quotaState.consecutiveErrors > 0) {
        interval = Math.min(180000, 30000 * Math.pow(2, Math.min(2, quotaState.consecutiveErrors - 1)));
      } else {
        interval = isWindowActive ? QUOTA_REFRESH_FG_MS : QUOTA_REFRESH_BG_MS;
      }
    }
    quotaState.nextRefreshAtMs = Date.now() + interval;
    quotaAutoTimer = setTimeout(() => {
      quotaAutoTimer = null;
      if (!state.disposed) void syncQuotaFromHost(false, { silent: true });
    }, interval);
  }

  function onQuotaWindowFocus() {
    if (state.disposed) return;
    quotaState.autoPaused = false;
    const elapsed = quotaState.lastFetchedAtMs ? (Date.now() - quotaState.lastFetchedAtMs) : Infinity;
    if (elapsed >= 20000 && !quotaState.busy) {
      void syncQuotaFromHost(false, { silent: true });
    } else {
      scheduleQuotaAutoRefresh();
    }
  }

  function onQuotaWindowBlur() {
    if (state.disposed) return;
    scheduleQuotaAutoRefresh(QUOTA_REFRESH_BG_MS);
  }

  function scheduleQuotaPostTurnRefresh() {
    if (state.disposed) return;
    if (quotaPostTurnTimer) clearTimeout(quotaPostTurnTimer);
    quotaPostTurnTimer = setTimeout(() => {
      quotaPostTurnTimer = null;
      const elapsed = quotaState.lastFetchedAtMs ? (Date.now() - quotaState.lastFetchedAtMs) : Infinity;
      if (!state.disposed && !quotaState.busy && elapsed > 5000) {
        void syncQuotaFromHost(true);
      }
    }, 1500);
  }

  async function maybeRefreshQuotaOnOpen() {
    const elapsed = quotaState.lastFetchedAtMs ? (Date.now() - quotaState.lastFetchedAtMs) : Infinity;
    if (!quotaState.snapshot || elapsed > 15000) {
      await syncQuotaFromHost(false);
    }
  }

  function mergeQuotaConfigsPreservingCapabilities(prevConfigs, nextConfigs) {
    if (!Array.isArray(nextConfigs) || !nextConfigs.length) return Array.isArray(prevConfigs) ? prevConfigs : [];
    const prevById = new Map();
    if (Array.isArray(prevConfigs)) {
      for (const item of prevConfigs) {
        const key = String(item?.model || item?.modelId || item?.modelOrAlias?.model || '').trim().toLowerCase();
        if (key) prevById.set(key, item);
      }
    }
    return nextConfigs.map(cfg => {
      if (!cfg || typeof cfg !== 'object') return cfg;
      const key = String(cfg.model || cfg.modelId || cfg.modelOrAlias?.model || '').trim().toLowerCase();
      const prev = key ? prevById.get(key) : null;
      if (!prev) return cfg;
      const merged = { ...cfg };
      for (const field of ['maxTokens', 'maxOutputTokens', 'thinkingBudget', 'minThinkingBudget', 'thinkingLevel', 'supportsModelInfoOverride', 'capabilitySource']) {
        if ((merged[field] == null || merged[field] === '') && prev[field] != null && prev[field] !== '') {
          merged[field] = prev[field];
        }
      }
      return merged;
    });
  }

  async function syncQuotaFromHost(force = false, meta = {}) {
    if (state.disposed) return null;
    const isManual = Boolean(meta.manual);
    if (quotaInFlightPromise) {
      if ((isManual || force) && !quotaInFlightManual) {
        if (isManual) triggerQuotaRefreshIconSpin();
        try { await quotaInFlightPromise; } catch { }
        if (state.disposed) return null;
        return syncQuotaFromHost(true, meta);
      }
      return quotaInFlightPromise;
    }

    const isSilent = Boolean(meta.silent) && !isManual;
    if (isManual) triggerQuotaRefreshIconSpin();
    quotaInFlightManual = isManual;
    const runner = (async () => {
      const prevSig = computeQuotaVisualSignature(computeEffectiveQuotaView(Date.now()));
      quotaState.busy = true;
      renderQuotaBoard(Date.now(), { animate: false, consumeAnim: false });
      let payload = null;
      let rpcErr = null;
      let missingBridge = false;
      let usedBackendSource = null;
      const reqStartMs = Date.now();
      try {
        const hasIpcGetQuota = typeof window !== 'undefined' && typeof window.contextMeterAPI?.getQuota === 'function';
        const hasLivePort = hasLiveHttpBridge() && hasLiveRouteCapability('/quota');
        if (!hasIpcGetQuota && !hasLivePort) {
          missingBridge = true;
          rpcErr = t('quota.bridgeMissing');
        } else {
          quotaAbortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const out = await callBackendWithPriority({
            ipcCall: hasIpcGetQuota ? () => window.contextMeterAPI.getQuota({ force: Boolean(force) }) : null,
            liveRoute: '/quota',
            liveBody: {
              force: Boolean(force),
              origin: typeof window !== 'undefined' ? (window.location?.origin || undefined) : undefined
            },
            liveFetchOpts: { signal: quotaAbortController?.signal }
          });
          usedBackendSource = out.source;
          const resObj = out.result;
          if (resObj?.ok && resObj.data) {
            payload = resObj.data;
          } else if (resObj?.error) {
            rpcErr = resObj.error;
          }
        }
      } catch (e) {
        if (e?.name !== 'AbortError') {
          rpcErr = e?.message || '请求模型额度失败';
        }
      } finally {
        quotaAbortController = null;
      }

      if (state.disposed) return null;
      const nowMs = Date.now();
      const quotaDurationMs = nowMs - reqStartMs;
      quotaState.busy = false;
      quotaState.lastFetchedAtMs = nowMs;

      if (payload) {
        if (payload.accountSwitched || (payload.accountScopeKey && quotaState.accountScopeKey && payload.accountScopeKey !== quotaState.accountScopeKey)) {
          clearQuotaBarChargeAnimations();
          quotaState.snapshot = null;
          quotaState.rawInput = null;
          quotaState.browsePoolKey = null;
          quotaState.lastResetRequeryKey = null;
          quotaLastEstComputeSig = '';
          quotaCachedEstByKey = null;
        }
        if (payload.accountScopeKey) quotaState.accountScopeKey = payload.accountScopeKey;
        if (payload.collectorVersion) quotaState.collectorVersion = payload.collectorVersion;
        if (usedBackendSource) {
          syncObservedBackendMeta(usedBackendSource, payload, quotaDurationMs);
          if (backendStatus.backendVersion === METER_RENDERER_VERSION && !backendStatus.backendVersionMismatch) {
            pendingUpdateRestart = false;
          }
        }

        if (payload.ok !== false) {
          quotaState.snapshot = payload.snapshot || null;
          quotaState.rawInput = null;
          quotaState.lastSuccessAtMs = payload.lastSuccessAtMs || payload.fetchedAtMs || nowMs;
          quotaState.error = null;
          quotaState.errorKind = null;
          quotaState.consecutiveErrors = 0;
          if (Array.isArray(payload.cascadeModelConfigs) && payload.cascadeModelConfigs.length > 0) {
            state.cascadeModelConfigs = mergeQuotaConfigsPreservingCapabilities(
              payload.accountSwitched ? [] : state.cascadeModelConfigs,
              payload.cascadeModelConfigs
            );
            if (typeof __AGContextMeterCore !== 'undefined' && typeof __AGContextMeterCore.registerDynamicModelAliases === 'function') {
              __AGContextMeterCore.registerDynamicModelAliases(state.cascadeModelConfigs, null);
            }

            syncContextModelSelectionFromState();
            renderRouteAdvisorCard();
            if (!isContextSettingsView && activeContextTab === 'models') {

            }
          }
        } else {
          quotaState.error = payload.error || '刷新失败';
          quotaState.errorKind = payload.errorKind || 'network';
          quotaState.consecutiveErrors += 1;
          if (payload.snapshot && !quotaState.snapshot) {
            quotaState.snapshot = payload.snapshot;
          }
        }
      } else if (rpcErr) {
        quotaState.error = rpcErr;
        quotaState.errorKind = missingBridge ? 'bridge_unavailable' : 'network';
        quotaState.consecutiveErrors += 1;
      }

      const nextView = computeEffectiveQuotaView(nowMs);
      const nextSig = computeQuotaVisualSignature(nextView);
      const hasDataChanged = nextSig !== prevSig;
      const requestSucceeded = Boolean(payload && payload.ok !== false && !rpcErr && !quotaState.error);
      const shouldAnimateChange = Boolean(hasDataChanged && !quotaState.error && prevSig !== 'empty' && !isSilent);
      const panelQuotaEl = el('panel-quota');
      const shouldChargeBars = Boolean(isManual && requestSucceeded && panelQuotaEl && !panelQuotaEl.hidden);
      quotaPendingSmoothAnim = shouldAnimateChange;
      if (!hasDataChanged && isManual && requestSucceeded) {
        showQuotaUpToDateFeedback();
      } else if (hasDataChanged || !requestSucceeded) {
        hideQuotaRefreshFeedback();
      }

      if (missingBridge) {
        clearQuotaTimers();
        quotaState.nextRefreshAtMs = null;
      } else {
        scheduleQuotaAutoRefresh();
      }
      if (
        requestSucceeded &&
        hasDataChanged &&
        !historySyncBusy &&
        (Date.now() - lastHistorySync > 2000) &&
        ((typeof window !== 'undefined' && typeof window.contextMeterAPI?.getTokenHistory === 'function') || hasLiveHttpBridge())
      ) {
        void syncTokenHistoryFromHost(false);
      }
      renderQuotaBoard(nowMs, { animate: shouldAnimateChange, chargeBars: shouldChargeBars });
      return quotaState.snapshot;
    })();

    quotaInFlightPromise = runner;
    try {
      return await runner;
    } finally {
      if (quotaInFlightPromise === runner) {
        quotaInFlightPromise = null;
        quotaInFlightManual = false;
      }
    }
  }

  el('btn-quota-refresh')?.addEventListener('click', () => { void syncQuotaFromHost(true, { manual: true }); });
  el('btn-quota-banner-retry')?.addEventListener('click', () => { void syncQuotaFromHost(true, { manual: true }); });

  const btnQuotaBannerRestartInit = el('btn-quota-banner-restart');
  if (btnQuotaBannerRestartInit) {
    btnQuotaBannerRestartInit.hidden = true;
    btnQuotaBannerRestartInit.addEventListener('click', () => {
      openClientRestartConfirmFlow();
    });
  }
  renderQuotaBoard();

  const setPaneBatch = enabled => {
    paneBatch = enabled;
    paneCloseSelection.clear();
    renderConversationScopeUI(true);
    syncPaneHighlights();
  };
  el('ctx-scope-batch')?.addEventListener('click', () => setPaneBatch(!paneBatch));
  el('ctx-scope-batch-cancel')?.addEventListener('click', () => setPaneBatch(false));
  el('ctx-scope-batch-others')?.addEventListener('click', () => {
    const layout = parseConversationLayout();
    const keep = layout.panes.includes(state.route) ? state.route : layout.focusedPaneId;
    paneCloseSelection.clear();
    for (const id of layout.panes) if (id !== keep) paneCloseSelection.add(id);
    syncPaneBatchControls(layout);
    syncPaneHighlights();
  });
  el('ctx-scope-batch-close')?.addEventListener('click', () => {
    const layout = parseConversationLayout();
    const ids = layout.panes.filter(id => paneCloseSelection.has(id));
    const keep = ids.length === layout.panes.length ? layout.focusedPaneId || layout.panes[0] : null;
    void closeNativePanes(ids, keep);
  });
  el('ctx-scope-menu')?.addEventListener('click', event => {
    const action = event.target.closest('[data-pane-action]')?.getAttribute('data-pane-action');
    const id = paneMenuId;
    dismissPaneMenu();
    if (!id || !action) return;
    if (action === 'focus') {
      findNativePane(id)?.content.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, buttons: 1 }));
      return;
    }
    const { panes } = parseConversationLayout();
    if (!panes.includes(id)) return;
    const ids = action === 'close' ? [id] : action === 'others' ? panes.filter(pane => pane !== id) : panes.slice(panes.indexOf(id) + 1);
    void closeNativePanes(ids, action === 'close' ? null : id);
  });
  const dismissPaneMenuOutside = event => {
    if (paneMenuId && !event.composedPath?.()?.includes(el('ctx-scope-menu'))) dismissPaneMenu();
  };
  const dismissPaneMenuOnEscape = event => {
    if (event.key === 'Escape' && paneMenuId) {
      event.stopPropagation();
      dismissPaneMenu();
    }
  };
  const dismissPaneMenuOnBlur = () => {
    paneHoverId = null;
    dismissPaneMenu();
    syncPaneHighlights();
  };
  document.addEventListener?.('pointerdown', dismissPaneMenuOutside, true);
  document.addEventListener?.('keydown', dismissPaneMenuOnEscape, true);
  window.addEventListener?.('blur', dismissPaneMenuOnBlur);
  earlyDisposeHooks.push(() => {
    document.removeEventListener?.('pointerdown', dismissPaneMenuOutside, true);
    document.removeEventListener?.('keydown', dismissPaneMenuOnEscape, true);
    window.removeEventListener?.('blur', dismissPaneMenuOnBlur);
    if (paneHighlightFrame) cancelAnimationFrame?.(paneHighlightFrame);
    dismissPaneMenu();
    setScopeTopLayer(el('ctx-scope-highlights'), false);
  });
  el('btn-ctx-scope-follow')?.addEventListener('click', () => {
    if (state.pinnedViewRoute) resumeFollowFocusView();
  });

  let quotaTickCounter = 0;
  let hasTriggeredInitialQuotaSync = false;
  function tick() {
    if (state.disposed || (globalThis.__AGContextMeterActiveHost && globalThis.__AGContextMeterActiveHost !== host)) {
      earlyForceDispose();
      return;
    }
    if (!host.isConnected) ensureHostDocked();
    if (enforceMarketplaceAvoidance()) {
      if (isAnyPanelOpen()) showPanel('none');
    }
    const prevLayout = state.layout;
    const prevRoute = state.route;
    const id = route();
    const nextLayout = state.layout;
    const layoutChanged = Boolean(nextLayout && nextLayout.layoutKey !== state.lastLayoutKey);
    if (nextLayout) state.lastLayoutKey = nextLayout.layoutKey;
    if (prevLayout && nextLayout && prevLayout.panes.length !== nextLayout.panes.length) {
      layoutMeasurementDirty = true;
      ensureHostDocked();
    }
    if (id !== prevRoute) {
      turnFooterScopeState.clear();
      if (prevRoute) saveSessionSnapshotToCache(prevRoute);
      const sameScreenSwitch = isSameScreenSessionSwitch(prevLayout, nextLayout, prevRoute, id);
      scrollMemoryCtrl?.onRouteChange?.(prevRoute, id, { sameScreenSwitch });
      const cachedSnap = (sameScreenSwitch && id) ? readSessionSnapshotFromCache(id) : null;
      for (const controller of state.controllers) controller.abort(); state.controllers.clear(); state.generation++;
      if (timelineFetchController) { try { timelineFetchController.abort(); } catch { } timelineFetchController = null; }
      clearLivePendingRequestWait();
      clearCompactingTransition();
      if (state.sessionCallsMap) {
        state.sessionCallsMap.clear();
        cachedSnap?.callsEntries.forEach(([k, v]) => state.sessionCallsMap.set(k, v));
      }
      Object.assign(state, {
        route: id, count: 0, latest: null, sessionCalls: [], sessionCostTotal: 0,
        callsHydrated: false, requestAt: 0, requestError: '', requestBusy: false, requestNext: 0,
        scanBusy: false, scanNext: 0, scanError: '', scan: null,
        sessionTimeline: null, timelineLoading: false, timelineError: '',
        lastTimelineFetchAt: 0, lastTimelineAttemptAt: 0, lastTimelineCallSig: '',
        speedBreakdownOpen: false, streamSampleTracker: null, liveSpeed: null, turnState: null, lastSpeedEval: null, speedOverrideForTest: null,
        pendingCompactForceScan: false, lastCompactForceScanAt: 0, hostContextWindowUsage: null,
        lastDomCompactingActive: false, lastDomCompactedBannerCount: -1, restoredFromCache: false
      }, cachedSnap ? { ...cachedSnap.patch, sessionCalls: cachedSnap.patch.sessionCalls.slice(), restoredFromCache: true } : null);
      if (lastHistorySync > 0) lastHistorySync = Math.max(lastHistorySync, Date.now() - 8000);
      if (!sameScreenSwitch) toggle(false);
      hideContextTooltip();
      render();
    } else if (layoutChanged) {
      renderConversationScopeUI(true);
    }
    if (id && !document.hidden) checkHostDomCompactionSignals();
    if (id && !state.requestBusy && Date.now() >= state.requestNext) void requestPoll(state.generation, id);
    if (id && !state.scanBusy && Date.now() >= state.scanNext) void scan(state.generation, id);
    if (id && !document.hidden && (((state.sessionCalls?.length || state.sessionTimeline) && el('panel')?.hidden === false)
      || (showTurnFooterStats && document.querySelector?.('[data-testid="cascade-system-message-toolbar"]')))) {
      scheduleLatestCallRefresh({ allowTimelineRefresh: true });
    }
    if (!state.disposed && state.pendingFinalCalls?.size && !state.flushFinalsBusy && Date.now() >= (state.nextFlushRetryAt || 0)) {
      void flushPendingFinalCalls(false);
    }
    syncPendingAutomaticHistory();
    if (!hasTriggeredInitialQuotaSync) {
      hasTriggeredInitialQuotaSync = true;
      if (!quotaState.snapshot && !quotaState.busy && !quotaInFlightPromise) void syncQuotaFromHost(false);
    }
    const historyInView = !el('panel-tokens')?.hidden;
    if (Date.now() - lastHistorySync > (historyInView ? 15000 : 60000)) {
      lastHistorySync = Date.now();
      void syncTokenHistoryFromHost(false);
    }
    quotaTickCounter = (quotaTickCounter + 1) % 2;
    if (quotaTickCounter === 0 && el('panel-quota') && !el('panel-quota').hidden) renderQuotaBoard(Date.now());
  }

  const timer = setInterval(tick, 500);
  // 监听 SPA 路由跳转，切会话微任务内立即清旧状态并发起新会话采集，消除轮询间隙旧数据残留
  let routeHookScheduled = false;
  const scheduleImmediateRouteTick = () => {
    if (routeHookScheduled || state.disposed) return;
    routeHookScheduled = true;
    Promise.resolve().then(() => {
      routeHookScheduled = false;
      if (state.disposed) return;
      enforceMarketplaceAvoidance();
      const nextLayout = parseConversationLayout();
      if (resolveEffectiveRoute(nextLayout, false) !== state.route || nextLayout.layoutKey !== state.lastLayoutKey) {
        tick();
      }
    });
  };
  let origPushState = null;
  let origReplaceState = null;
  let wrappedPushState = null;
  let wrappedReplaceState = null;
  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('popstate', scheduleImmediateRouteTick);
  }
  if (typeof globalThis.history === 'object' && globalThis.history) {
    if (typeof globalThis.history.pushState === 'function') {
      origPushState = globalThis.history.pushState;
      wrappedPushState = function (...args) {
        const res = origPushState.apply(this, args);
        scheduleImmediateRouteTick();
        return res;
      };
      try { globalThis.history.pushState = wrappedPushState; } catch { wrappedPushState = null; }
    }
    if (typeof globalThis.history.replaceState === 'function') {
      origReplaceState = globalThis.history.replaceState;
      wrappedReplaceState = function (...args) {
        const res = origReplaceState.apply(this, args);
        scheduleImmediateRouteTick();
        return res;
      };
      try { globalThis.history.replaceState = wrappedReplaceState; } catch { wrappedReplaceState = null; }
    }
  }
  async function verifyHotReloadAndRefreshQuota() {
    if (state.disposed) return null;
    if (typeof window !== 'undefined' && typeof window.contextMeterAPI?.getRuntimeInfo === 'function') {
      try {
        const rt = await window.contextMeterAPI.getRuntimeInfo();
        if (rt && rt.ok && rt.backendVersion) {
          backendStatus.ipcBackendVersion = String(rt.backendVersion);
          if (!backendStatus.backendVersion) {
            backendStatus.backendVersion = String(rt.backendVersion);
            backendStatus.backendSource = 'electron-ipc';
          }
          backendStatus.backendVersionMismatch = Boolean(backendStatus.backendVersion && backendStatus.backendVersion !== METER_RENDERER_VERSION);
        }
      } catch { }
    }
    if (hasLiveHttpBridge() && shouldPreferLiveHost(typeof window?.contextMeterAPI?.getQuota === 'function', '/runtime-info')) {
      try {
        const liveRt = await postLiveHttpEndpoint('/runtime-info', {});
        if (liveRt && liveRt.ok) {
          syncObservedBackendMeta('live-host', liveRt);
        }
      } catch {
        backendStatus.liveHealthy = false;
      }
    }
    const snap = await syncQuotaFromHost(true);
    const strictUpdateState = recomputeStrictUpdateState();
    pendingUpdateRestart = strictUpdateState.stage === 'pending_restart';
    syncPopoverByStrictStage(strictUpdateState, { liveInjected: Boolean(lastApplyUpdateResult?.liveInjected) });

    return {
      rendererVersion: METER_RENDERER_VERSION,
      backendSource: backendStatus.backendSource,
      backendVersion: backendStatus.backendVersion,
      backendPid: backendStatus.backendPid,
      ipcBackendVersion: backendStatus.ipcBackendVersion,
      liveHostVersion: backendStatus.liveHostVersion,
      hotReloadFallback: backendStatus.hotReloadFallback,
      backendVersionMismatch: backendStatus.backendVersionMismatch,
      pendingUpdateRestart,
      strictUpdateState,
      quotaAttempted: Boolean(quotaState.lastFetchedAtMs),
      quotaOk: Boolean(snap && !quotaState.error),
      quotaActiveStatus: computeEffectiveQuotaView(Date.now()).activeStatus,
      lastQuotaDurationMs: backendStatus.lastQuotaDurationMs
    };
  }

  function captureHotReloadState() {
    if (inheritedHotReloadState) return inheritedHotReloadState;
    const pCtx = el('panel');
    const pTokens = el('panel-tokens');
    const pQuota = el('panel-quota');
    const openPanel = (pQuota && !pQuota.hidden) ? 'quota'
      : ((pTokens && !pTokens.hidden) ? 'tokens'
        : ((pCtx && !pCtx.hidden) ? 'context' : 'none'));
    const scrollTops = {};
    for (const sId of HOT_RELOAD_SCROLL_IDS) {
      const n = el(sId);
      if (n && Number(n.scrollTop) > 0) scrollTops[sId] = Number(n.scrollTop);
    }
    return {
      capturedAt: Date.now(),
      openPanel,
      activeContextTab,
      isContextSettingsView,
      updatePopoverOpen: Boolean(el('update-popover')?.style?.display === 'block'),
      updatePopoverTrigger: currentUpdateTrigger || 'ctx',
      updateState: {
        targetVersion: updateTargetVersion,
        activatedTarget: updateActivatedTarget,
        actionPhase: updateActionPhase,
        checkResult: lastCheckUpdateResult,
        applyResult: lastApplyUpdateResult,
        lastError: lastUpdateError
      },
      pinnedViewRoute: state.pinnedViewRoute || null,
      browsePoolKey: quotaState.browsePoolKey || null,
      scrollTops
    };
  }

  function applyInheritedHotReloadState(saved) {
    if (!saved || typeof saved !== 'object' || state.disposed) return;
    if (saved.updateState && typeof saved.updateState === 'object') {
      const us = saved.updateState;
      if (us.targetVersion) updateTargetVersion = us.targetVersion;
      updateActivatedTarget = Boolean(us.activatedTarget);
      updateActionPhase = us.actionPhase === 'error' ? 'error' : 'idle';
      if (us.checkResult) lastCheckUpdateResult = us.checkResult;
      if (us.applyResult) lastApplyUpdateResult = us.applyResult;
      if (us.lastError) lastUpdateError = us.lastError;
      const strict = recomputeStrictUpdateState();
      pendingUpdateRestart = strict.stage === 'pending_restart';
      syncPopoverByStrictStage(strict, { liveInjected: Boolean(lastApplyUpdateResult?.liveInjected) });
    }
    if (saved.updatePopoverOpen && typeof showUpdatePopover === 'function') {
      showUpdatePopover(saved.updatePopoverTrigger || 'ctx');
    }
    if (saved.browsePoolKey) quotaState.browsePoolKey = saved.browsePoolKey;
    if (saved.pinnedViewRoute && typeof saved.pinnedViewRoute === 'string') {
      state.pinnedViewRoute = saved.pinnedViewRoute;
      lastScopeRenderSig = '';
    }
    if (saved.openPanel && saved.openPanel !== 'none') {
      showPanel(saved.openPanel);
      if (saved.openPanel === 'context' && (saved.activeContextTab === 'settings' || saved.isContextSettingsView)) {
        switchContextTab('settings');
      }
    }
    const scrollTops = saved.scrollTops || {};
    const restoreScrolls = () => {
      if (state.disposed) return;
      for (const [sId, topVal] of Object.entries(scrollTops)) {
        const node = el(sId) || (sId === 'quota-view-body' && !scrollTops['view-quota'] ? el('view-quota') : null);
        if (node && Number(topVal) > 0) node.scrollTop = Number(topVal);
      }
    };
    restoreScrolls();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restoreScrolls);
    setTimeout(restoreScrolls, 40);
  }

  globalThis.__AGContextMeter = {
    buildId: '__AG_RENDER_BUILD_ID__',
    version: METER_RENDERER_VERSION,
    ensureAlive: () => { if (state.disposed) return false; ensureHostDocked(); render(); return true; },
    theme: () => resolveTheme(),
    setTheme: mode => setThemeMode(mode, { persist: false }),
    getHeatPalette: () => getEffectiveHeatmapScale(),
    applyTokenHistoryPayload,
    setTokenHistoryForTest: payload => applyTokenHistoryPayload(payload),
    switchTokenView,
    switchHeatView: view => switchHeatView(view),
    getActiveHeatView: () => activeHeatView,
    renderHeatmapMonthly: () => renderHeatmapMonthly(),
    renderHeatmapYearly: () => renderHeatmapYearly(),
    checkUpdate: manual => checkAppUpdate(manual),
    applyUpdate: () => applyAppUpdate(),
    getLatestRelease: () => cachedLatestRelease,
    openGithubRepo: path => openGithubRepo(path),
    updateHeatTabThumb: () => updateHeatTabThumb(),
    restoreSettingsFromHost,
    syncTokenHistoryFromHost,
    getTimelineWindow: () => {
      const w = computeTimelineWindow();
      return { firstUseDate: w.firstStr, winStart: formatLocalYmd(w.winStart), winEnd: formatLocalYmd(w.winEnd), totalDays: w.totalDays, canPrev: w.canPrev, canNext: w.canNext };
    },
    repositionPanelsForTest: () => positionFloatingPanels(),
    getLayoutMode: () => state.layoutMode,
    setAvailableWidthForTest: width => { const next = computeNextLayoutMode(width, state.layoutMode); applyLayoutMode(next); return state.layoutMode; },
    findTopRightClusterForTest: () => findTopRightCluster(),
    syncWindowControlsOverlayForTest: () => syncWindowControlsOverlay(),
    computeWindowControlsWidthForTest: el => computeWindowControlsWidth(el),
    extractHostSelectedModelForTest: () => extractHostSelectedModel(),
    syncContextModelSelectionForTest: (nowMs = Date.now()) => {
      syncContextModelSelectionFromState();
      if (typeof renderQuotaBoard === 'function') renderQuotaBoard(Number.isFinite(nowMs) ? nowMs : Date.now(), { animate: false });
      return { activeSessionModelKey, activeSessionProductKey, activeSessionEffort, activeSessionEffortUnknown, activeSessionModelUnknown, activeSessionModelRole, activeSessionModelLabel };
    },
    setContextLatestForTest: (latestObj, configs = [], capabilitiesById = null) => {
      if (capabilitiesById && typeof capabilitiesById === 'object') mergeCapabilitiesMapClient(capabilitiesById);
      if (Array.isArray(configs) && configs.length) state.cascadeModelConfigs = configs;
      state.latest = latestObj;
      render();
      return { activeSessionModelKey, activeSessionProductKey };
    },
    setCustomThresholdsForTest: ({ warning, critical } = {}) => {
      state.customWarnThreshold = (warning != null && Number.isFinite(Number(warning))) ? Number(warning) : 75;
      state.customDangerThreshold = (critical != null && Number.isFinite(Number(critical))) ? Number(critical) : 90;
      render();
    },
    setModelCapabilitiesForTest: (capabilitiesById) => { mergeCapabilitiesMapClient(capabilitiesById); },
    switchContextTabForTest: (tab) => switchContextTab(tab),
    openContextSettingsForTest: (opts) => openContextSettings(opts),
    refreshRehydrateStatusForTest: () => refreshRehydrateStatus(),
    getRehydrateStateForTest: () => ({ currentRehydrateStatus: currentRehydrateStatus ? { ...currentRehydrateStatus } : null }),
    getPanelLanguage: () => getPanelLanguage(),
    setPanelLanguage: (lang, opts) => applyPanelLanguage(lang, opts),
    restoreSettingsForTest: () => restoreSettingsFromHost(),
    translateForTest: (key, vars) => t(key, vars),
    applyStaticTranslationsForTest: (rootNode) => applyStaticPanelTranslations(rootNode),
    getModelQuotaStateForTest: (nowMs) => ({
      state: {
        accountScopeKey: quotaState.accountScopeKey, collectorVersion: quotaState.collectorVersion,
        browsePoolKey: quotaState.browsePoolKey, busy: quotaState.busy,
        lastFetchedAtMs: quotaState.lastFetchedAtMs, lastSuccessAtMs: quotaState.lastSuccessAtMs,
        nextRefreshAtMs: quotaState.nextRefreshAtMs, error: quotaState.error, errorKind: quotaState.errorKind, activeSessionModelKey
      },
      view: computeEffectiveQuotaView(Number.isFinite(nowMs) ? nowMs : Date.now())
    }),
    setPendingUpdateRestartForTest: (val) => { pendingUpdateRestart = Boolean(val); renderQuotaBoard(Date.now(), { animate: false }); },
    setQuotaSnapshotForTest: (payload, nowMs) => {
      const tNow = Number.isFinite(nowMs) ? nowMs : Date.now();
      if (!payload) { resetQuotaState({ clearAccountScope: true }); return computeEffectiveQuotaView(tNow); }
      const prevSig = computeQuotaVisualSignature(computeEffectiveQuotaView(tNow));
      if (payload.accountSwitched || (payload.accountScopeKey && quotaState.accountScopeKey && payload.accountScopeKey !== quotaState.accountScopeKey)) {
        resetQuotaState({ clearAccountScope: true });
      }
      if (payload.accountScopeKey) quotaState.accountScopeKey = payload.accountScopeKey;
      quotaState.error = payload.error || null;
      quotaState.errorKind = payload.errorKind || (payload.error ? 'network' : null);
      if (payload.fetchedAtMs !== undefined) quotaState.lastFetchedAtMs = payload.fetchedAtMs;
      if (payload.lastSuccessAtMs !== undefined) quotaState.lastSuccessAtMs = payload.lastSuccessAtMs;
      if (payload.nextRefreshAtMs !== undefined) quotaState.nextRefreshAtMs = payload.nextRefreshAtMs;
      if (payload.userStatusRes || payload.quotaSummaryRes || payload.cascadeModelConfigs) {
        const fallbackCfgs = (Array.isArray(state.cascadeModelConfigs) && state.cascadeModelConfigs.length > 0) ? state.cascadeModelConfigs : null;
        quotaState.rawInput = {
          userStatusRes: payload.userStatusRes || null,
          quotaSummaryRes: payload.quotaSummaryRes || null,
          cascadeModelConfigs: (Array.isArray(payload.cascadeModelConfigs) && payload.cascadeModelConfigs.length > 0) ? payload.cascadeModelConfigs : fallbackCfgs,
          planStatus: payload.planStatus || ANTIGRAVITY_TOKEN_DATA.planStatus || null
        };
        quotaState.snapshot = null;
        if (!payload.error && payload.lastSuccessAtMs === undefined) quotaState.lastSuccessAtMs = tNow;
      } else if (payload.snapshot !== undefined) {
        quotaState.snapshot = payload.snapshot;
        quotaState.rawInput = null;
        if (!payload.error && payload.lastSuccessAtMs === undefined && payload.snapshot?.fetchedAtMs) quotaState.lastSuccessAtMs = payload.snapshot.fetchedAtMs;
      }
      const nextSig = computeQuotaVisualSignature(computeEffectiveQuotaView(tNow));
      const shouldAnimate = Boolean(prevSig !== 'empty' && nextSig !== prevSig && !quotaState.error);
      renderQuotaBoard(tNow, { animate: shouldAnimate });
      return computeEffectiveQuotaView(tNow);
    },
    refreshQuotaForTest: (force = false, meta = {}) => syncQuotaFromHost(Boolean(force), meta),
    selectQuotaPoolBrowseForTest: (poolKey) => {
      quotaState.browsePoolKey = poolKey || null;
      if (poolKey) quotaExpandedPoolKeys.add(poolKey);
      renderQuotaBoard();
      return { browsePoolKey: quotaState.browsePoolKey, activeSessionModelKey };
    },
    getQuotaPaceStateForTest: (nowMs = Date.now()) => {
      const view = computeEffectiveQuotaView(nowMs);
      return {
        badgeTier: el('badge-quota')?.getAttribute?.('data-quota-pace-tier') || null,
        badgeDotHidden: Boolean(el('quota-ring-pace-dot')?.hidden),
        badgeDotCx: el('quota-ring-pace-dot')?.getAttribute?.('cx') || null,
        badgeDotCy: el('quota-ring-pace-dot')?.getAttribute?.('cy') || null,
        expandedPoolKeys: Array.from(quotaExpandedPoolKeys),
        pools: (view.pools || []).map(p => ({
          poolKey: p.poolKey,
          compact: el('quota-pools-list')?.children?.find?.(c => c.getAttribute?.('data-pool-key') === p.poolKey)?.getAttribute?.('data-compact') || null,
          buckets: (p.buckets || []).map(b => ({ bucketId: b.bucketId, windowKey: b.windowKey, pace: b.pace || null }))
        }))
      };
    },
    showQuotaPanelForTest: (open = true) => { showPanel(open ? 'quota' : 'none'); return !el('panel-quota')?.hidden; },
    snapshot: () => ({ route: state.route, count: state.count, latest: state.latest, sessionAvgSpeed: getSessionAverageSpeed(state.lastSpeedEval || null), scan: state.scan, compacting: state.compacting, hostContextWindowUsage: state.hostContextWindowUsage, requestError: state.requestError, scanError: state.scanError, scanBusy: state.scanBusy, layoutMode: state.layoutMode, sessionCalls: state.sessionCalls, sessionCostTotal: state.sessionCostTotal }),
    simulateHostWsMessageForTest: (rawFrame) => handlePassiveHostWsMessage({ data: typeof rawFrame === 'string' ? rawFrame : JSON.stringify(rawFrame) }),
    checkHostDomCompactionForTest: () => checkHostDomCompactionSignals({ force: true }),
    captureHotReloadState,
    verifyHotReloadAndRefreshQuota,
    getBackendStatusForTest: () => ({ ...backendStatus, collectorVersion: quotaState.collectorVersion, pendingUpdateRestart, hasLiveHttpBridge: hasLiveHttpBridge(), shouldPreferLiveHost: shouldPreferLiveHost(typeof window?.contextMeterAPI?.getQuota === 'function', '/quota') }),
    getRuntimeVersionReport: () => ({ rendererVersion: METER_RENDERER_VERSION, backendSource: backendStatus.backendSource, backendVersion: backendStatus.backendVersion, backendPid: backendStatus.backendPid, ipcBackendVersion: backendStatus.ipcBackendVersion, liveHostVersion: backendStatus.liveHostVersion, hotReloadFallback: backendStatus.hotReloadFallback, backendVersionMismatch: backendStatus.backendVersionMismatch, lastQuotaDurationMs: backendStatus.lastQuotaDurationMs }),
    setSessionCallsForTest: (calls, opts = {}) => {
      if (opts.route && state.route !== opts.route) state.route = opts.route;
      if (!state.sessionCallsMap) state.sessionCallsMap = new Map();
      if (opts.replace) state.sessionCallsMap.clear();
      for (const c of (Array.isArray(calls) ? calls : [])) { if (c && c.callId) state.sessionCallsMap.set(c.callId, c); }
      state.sessionCalls = Array.from(state.sessionCallsMap.values());
      render();
      return { count: state.sessionCalls.length };
    },
    setSessionTimelineForTest: (tl) => { state.sessionTimeline = tl || null; renderSessionBentoSections({ force: true }); renderTurnFooterStats(); },
    setSpeedEvaluationForTest: (mockInput, opts = {}) => {
      state.speedOverrideForTest = mockInput || null;
      if (opts.openBreakdown !== undefined) {
        state.timingDiagExpanded = Boolean(opts.openBreakdown);
        state.speedBreakdownOpen = state.timingDiagExpanded;
      }
      if (typeof evaluateGenerationExperience === 'function') {
        const res = evaluateGenerationExperience(resolveSpeedEvaluationInput(), currentPanelLanguage);
        renderSpeedExperienceInPlace(res);
        return res;
      }
      return null;
    },
    setRuntimeStatusInputForTest: (mockInput) => {
      state.runtimeStatusOverrideForTest = mockInput || null;
      const rt = resolveCurrentSessionRuntimeStatus();
      renderRuntimeDiagnosticsBanner(resolveDiagnosticsDisplayStatus(state.latest, state.scan?.session), rt);
      return rt;
    },
    getRuntimeDiagnosticsStateForTest: () => ({
      hidden: Boolean(el('ctx-runtime-diag-bar')?.hidden),
      tone: el('ctx-runtime-diag-bar')?.getAttribute?.('data-diag-tone') || null,
      kind: el('ctx-runtime-diag-bar')?.getAttribute?.('data-diag-kind') || null,
      phase: el('ctx-runtime-diag-bar')?.getAttribute?.('data-runtime-phase') || null,
      badgeText: el('ctx-runtime-diag-badge')?.textContent || '',
      titleText: el('ctx-runtime-diag-title')?.textContent || '',
      retryText: el('ctx-runtime-diag-retry')?.textContent || '',
      retryHidden: Boolean(el('ctx-runtime-diag-retry')?.hidden),
      detailText: el('ctx-runtime-diag-detail')?.textContent || '',
      hintText: el('ctx-runtime-diag-hint')?.textContent || '',
      hintHidden: Boolean(el('ctx-runtime-diag-hint')?.hidden),
      speedRuntimePhase: el('badge-speed')?.getAttribute?.('data-runtime-phase') || null,
      speedTitle: el('badge-speed')?.title || '',
      lastRuntimeStatus: state.lastRuntimeStatus
    }),
    formatReqSpeedForTest: (rec) => formatReqSpeed(rec),
    resolveReqSpeedDisplayForTest: (rec) => resolveReqSpeedDisplayInfo(rec),
    resolveRequestedModelForTest: (rec) => formatReqRequestedModel(rec, formatReqActualModel(rec)),
    startPendingRequestForTest: (cascadeId, opts = {}) => startLivePendingRequestWait(cascadeId || state.route, opts),
    promoteQueuedRequestForTest: (cascadeId, nowMs) => promoteQueuedPendingRequestToDispatched(cascadeId || state.route, nowMs),
    cancelOrEditQueuedRequestForTest: (reason) => cancelOrEditQueuedPendingRequest(reason),
    getPendingRequestStateForTest: () => state.livePendingRequest ? { ...state.livePendingRequest } : null,
    getSpeedPanelStateForTest: () => ({
      badgeText: el('speed-badge')?.textContent || '',
      badgeColor: el('speed-badge')?.style?.color || '',
      boltColor: el('badge-speed-icon')?.style?.color || '',
      summaryBoltColor: el('speed-summary-bolt')?.style?.color || '',
      speedAvgVal: el('speed-avg-val')?.textContent || '',
      speedVal: el('speed-val')?.textContent || '',
      durationVal: el('speed-duration')?.textContent || '',
      ttftVal: el('speed-ttft')?.textContent || '',
      tokensVal: el('speed-tokens')?.textContent || '',
      subLabel: el('speed-sub-label')?.textContent || '',
      takeaway: el('speed-takeaway')?.textContent || '',
      topSpeedText: el('speed-amount')?.textContent || '',
      topSpeedPhase: el('badge-speed')?.getAttribute?.('data-speed-phase') || null,
      topWaitSvgVisible: Boolean(el('badge-speed-wait-svg') && !el('badge-speed-wait-svg').hidden),
      breakdownOpen: state.speedBreakdownOpen,
      lastEval: state.lastSpeedEval
    }),
    setDockPosition: (mode, opts = {}) => setDockPosition(mode, opts),
    getDockPosition: () => ({ dockPosition, actualDock: host.getAttribute('data-dock'), fallbackReason: dockFallbackReason }),
    setTopbarMode: (mode, opts = {}) => setTopbarMode(mode, opts),
    getTopbarMode: () => topbarMode,
    setQuotaBadgeWindowMode: (mode, opts = {}) => setQuotaBadgeWindowMode(mode, opts),
    getQuotaBadgeWindowMode: () => quotaBadgeWindowMode,
    getTokenCacheBreakdownForTest: () => ({
      input: el('tcb-input-val')?.textContent || '',
      cacheRead: el('tcb-cache-val')?.textContent || '',
      totalInput: el('tcb-total-input-val')?.textContent || '',
      output: el('tcb-output-val')?.textContent || '',
      ratio: el('tcb-ratio-val')?.textContent || '',
      ratioBarWidth: el('tcb-ratio-bar-fill')?.style?.width || '',
      note: el('tcb-note')?.textContent || ''
    }),
    getModelUsageScaleForTest: () => ({
      scaleMode: modelUsageScaleMode, lockedKey: modelUsageLockedKey,
      setScaleMode: (m) => { modelUsageScaleMode = m === 'linear' ? 'linear' : 'mixed'; renderModelUsageView(); },
      setLockedKey: (k) => { modelUsageLockedKey = k || null; renderModelUsageView(); }
    }),
    getRequestsViewStateForTest: () => {
      const tbody = el('req-live-tbody');
      const pTokens = el('panel-tokens');
      const clsStr = pTokens?.getAttribute?.('class') || '';
      const rowNodes = Array.from(tbody?.children || []);
      const readNodeText = (node) => {
        if (!node) return '';
        const kids = Array.isArray(node.children) ? node.children : (node.children ? Array.from(node.children) : []);
        if (kids.length > 0 && !node.textContent) return kids.map(readNodeText).join('').trim();
        return String(node.textContent || '').trim();
      };
      return {
        activeView: activeTokenView,
        wideClass: Boolean(pTokens?.classList?.contains?.('requests-wide-view') || clsStr.includes('requests-wide-view')),
        filterStatus: reqLogStatusFilter,
        summaryText: el('req-live-summary')?.textContent || '',
        emptyVisible: el('req-live-empty')?.style?.display === 'block',
        moreVisible: el('req-live-more-wrap')?.style?.display === 'flex',
        rowCount: rowNodes.length,
        rows: rowNodes.map(tr => Array.from(tr.children || []).map(readNodeText))
      };
    },
    switchTokenViewForTest: (v) => switchTokenView(v),
    toggle: (open) => toggle(open),
    setComposerStateForTest: (customState = {}) => {
      if ('route' in customState) state.route = customState.route;
      else if (customState.scan?.conversation) state.route = customState.scan.conversation;
      if ('scan' in customState) state.scan = customState.scan;
      if ('latest' in customState) state.latest = customState.latest;
      if (customState.allTurns) state.allTurns = customState.allTurns;
      if ('sessionTimeline' in customState) state.sessionTimeline = customState.sessionTimeline;
      if (customState.sessionCalls) {
        state.sessionCalls = customState.sessionCalls;
        if (!state.sessionCallsMap) state.sessionCallsMap = new Map();
        state.sessionCallsMap.clear();
        for (const c of customState.sessionCalls) { if (c && c.callId) state.sessionCallsMap.set(c.callId, c); }
      }
      if (customState.lastSpeedEval) {
        state.lastSpeedEval = customState.lastSpeedEval;
        state.speedOverrideForTest = customState.lastSpeedEval;
      } else if ('scan' in customState || 'latest' in customState) {
        state.speedOverrideForTest = null;
        syncSpeedBadgeText();
      }
      if (customState.sessionStats) state.sessionStats = customState.sessionStats;
      renderTurnFooterStats();
      renderSessionBentoSections({ force: true });
      if (typeof renderRouteAdvisorCard === 'function') renderRouteAdvisorCard();
    },
    syncPricingCatalog: opts => triggerSyncPricingCatalog(opts),
    getTurnFooterStatsForTest: () => {
      const footerNodes = Array.from(document.querySelectorAll?.('.ag-cm-turn-footer') || []);
      return {
        enabled: showTurnFooterStats,
        nodes: footerNodes.map(n => n.textContent || ''),
        items: footerNodes.map(n => ({
          text: n.textContent || '',
          scope: n.getAttribute?.('data-scope') || null,
          turnKey: n.getAttribute?.('data-turn-key') || null,
          callId: n.getAttribute?.('data-call-id') || null,
          multiCall: n.getAttribute?.('data-multi-call') === 'true',
          title: n.title || ''
        }))
      };
    },
    toggleTurnFooterScopeForTest: (turnKey) => {
      const cur = turnFooterScopeState.get(turnKey) || 'turn';
      const next = cur === 'turn' ? 'request' : 'turn';
      turnFooterScopeState.set(turnKey, next);
      renderTurnFooterStats();
      return next;
    },
    getPanelPickerStateForTest: () => {
      const om = el('overflow-menu');
      return {
        open: Boolean(om && !om.hidden),
        anchorId: activePickerAnchorId,
        currentTarget: getCurrentPickerTarget(),
        placement: om?.getAttribute?.('data-placement') || null,
        items: Array.from(om?.children || []).map(btn => ({
          id: btn.id || '',
          target: btn.getAttribute?.('data-picker-target') || '',
          active: btn.getAttribute?.('data-active') === 'true',
          hidden: Boolean(btn.hidden)
        }))
      };
    },
    getQuotaChargeDetailForTest: () => ({ playing: quotaBarChargePlaying, detail: quotaLastChargeDetail }),
    setTurnFooterStatsEnabledForTest: (enabled) => { showTurnFooterStats = Boolean(enabled); renderTurnFooterStats(); return showTurnFooterStats; },
    getScrollMemoryStateForTest: () => (scrollMemoryCtrl ? scrollMemoryCtrl.getStateForTest() : null),
    setScrollMemoryEnabledForTest: (enabled) => {
      scrollPositionMemoryEnabled = Boolean(enabled);
      if (el('chk-scroll-position-memory')) el('chk-scroll-position-memory').checked = scrollPositionMemoryEnabled;
      scrollMemoryCtrl?.setEnabled?.(scrollPositionMemoryEnabled);
      return scrollPositionMemoryEnabled;
    },
    getCumulativeViewStateForTest: () => ({ summary: _lastCumSummary, lockedKey: cumLockedKey, expandedWeekKey: cumExpandedWeekKey, linkedDailyDate: cumLinkedDailyDate, pressEscape: () => escape({ key: 'Escape' }) }),
    getConversationScopeStateForTest: () => ({
      layout: state.layout || parseConversationLayout(),
      activeRoute: state.route,
      pinnedViewRoute: state.pinnedViewRoute,
      isFollowingFocus: !state.pinnedViewRoute,
      badgeScopeTag: el('badge-scope-tag')?.textContent || '',
      badgeScopeTagHidden: Boolean(el('badge-scope-tag')?.hidden),
      badgeScopeLocked: el('badge-scope-tag')?.getAttribute?.('data-scope-locked') || null,
      scopeBarHidden: Boolean(el('ctx-scope-bar')?.hidden),
      keyScopeChip: el('key-scope-chip')?.textContent || '',
      keyScopeChipHidden: Boolean(el('key-scope-chip')?.hidden),
      followLabel: el('ctx-scope-follow-label')?.textContent || '',
      followAttr: el('btn-ctx-scope-follow')?.getAttribute?.('data-following') || null,
      pills: Array.from(el('ctx-scope-pills')?.children || []).map(btn => ({
        id: btn.getAttribute?.('data-scope-id') || '',
        role: btn.getAttribute?.('data-scope-role') || '',
        selected: btn.getAttribute?.('aria-selected') === 'true',
        label: btn.children?.[btn.children.length - 1]?.textContent || btn.textContent || ''
      })),
      cachedRoutes: Array.from(sessionSnapshotCache.keys())
    }),
    selectConversationScopeForTest: id => selectConversationScopeView(id),
    resumeFollowFocusForTest: () => resumeFollowFocusView(),
    findHostTitlebarForTest: () => findHostTitlebar(),
    computeContextUsageTierForTest: (pct, opts) => computeContextUsageTier(pct, null, opts || {}),
    getContextUsageThresholdsForTest: () => getContextUsageThresholds(),
    getSessionDashboardStateForTest: () => ({
      ovCache: el('ctx-ov-cache')?.textContent || '',
      ovTotal: el('ctx-ov-total')?.textContent || '',
      tokenDonutSegs: el('ctx-token-donut-svg')?.children?.length || 0,
      marketplaceActive: host.getAttribute?.('data-marketplace-active') === 'true'
    }),
    setAllowBetaUpdatesForTest: (enabled) => setAllowBetaUpdatesState(enabled === true, { persist: false }),
    getStrictUpdateState: () => recomputeStrictUpdateState(),
    getUpdateStateForTest: () => ({ ...recomputeStrictUpdateState(), allowBetaUpdates: Boolean(allowBetaUpdates), hasCachedRelease: Boolean(cachedLatestRelease) }),
    setBackendStatusForTest: (patch = {}) => {
      if (patch && typeof patch === 'object') {
        Object.assign(backendStatus, patch);
        backendStatus.backendVersionMismatch = Boolean(backendStatus.backendVersion && backendStatus.backendVersion !== METER_RENDERER_VERSION);
        if (!backendStatus.backendVersionMismatch && backendStatus.backendVersion === METER_RENDERER_VERSION) {
          if (lastApplyUpdateResult?.liveInjected || (updateActivatedTarget && lastApplyUpdateResult?.diskInstalled !== false)) pendingUpdateRestart = false;
        }
      }
      return recomputeStrictUpdateState();
    },
    applyInheritedHotReloadStateForTest: (saved) => applyInheritedHotReloadState(saved),
    isDisposedForTest: () => Boolean(state.disposed),
    dispose() {
      cancelClosePanelPicker();
      earlyForceDispose();
      clearQuotaTimers();
      clearInterval(timer);
      sessionSnapshotCache.clear();
      state.lastRequestedModelByCascade?.clear?.();
      clearLivePendingRequestWait();
      if (timelineFetchController) { try { timelineFetchController.abort(); } catch { } timelineFetchController = null; }
      try { globalThis.removeEventListener?.('popstate', scheduleImmediateRouteTick); } catch { }
      try {
        if (wrappedPushState && globalThis.history?.pushState === wrappedPushState && origPushState) globalThis.history.pushState = origPushState;
        if (wrappedReplaceState && globalThis.history?.replaceState === wrappedReplaceState && origReplaceState) globalThis.history.replaceState = origReplaceState;
      } catch { }
      syncHostStackingElevation(false);
      try { themeObserver?.disconnect?.(); } catch { }
      document.removeEventListener('click', outside);
      document.removeEventListener('keydown', escape, true);
      try { document.getElementById('ag-wco-spacer')?.remove?.(); } catch { }
      try { document.getElementById('ag-topbar-host-fix')?.remove?.(); } catch { }
      turnFooterScopeState.clear();
      scrollMemoryCtrl?.dispose?.();
      disposeModalTopHost();
      host.remove();
    }
  };
  syncPanelLanguageButtons(currentPanelLanguage);
  syncDockPositionUi();
  syncQuotaWindowModeUi();
  syncAllViewPrefControlsUi();
  if (el('chk-show-turn-footer-stats')) el('chk-show-turn-footer-stats').checked = showTurnFooterStats;
  if (el('chk-scroll-position-memory')) el('chk-scroll-position-memory').checked = scrollPositionMemoryEnabled;
  if (typeof createScrollPositionMemoryController === 'function') {
    scrollMemoryCtrl = createScrollPositionMemoryController({
      enabled: scrollPositionMemoryEnabled,
      getActiveRoute: () => state.route,
      isPluginNode: (node) => Boolean(node && (node === host || (typeof host?.contains === 'function' && host.contains(node))))
    });
  }
  applyStaticPanelTranslations(shadow);
  applyTheme();
  const onViewportResize = () => {
    syncWindowControlsOverlay();
    if (typeof renderTurnFooterStats === 'function') renderTurnFooterStats();
  };
  try {
    if (typeof window?.addEventListener === 'function') {
      window.addEventListener('resize', onViewportResize);
      activeDisposers.add(() => window?.removeEventListener?.('resize', onViewportResize));
    }
  } catch { }
  if (inheritedHotReloadState) applyInheritedHotReloadState(inheritedHotReloadState);
  startupRestorePromise = restoreSettingsFromHost().finally(() => {
    hasCompletedStartupRestore = true;
    startupRestorePromise = null;
    if (inheritedHotReloadState) { applyInheritedHotReloadState(inheritedHotReloadState); inheritedHotReloadState = null; }
  });
  __chartsReady = true;
  render();
  positionFloatingPanels();
  tick();
})();
