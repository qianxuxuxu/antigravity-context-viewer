  // =========================================================================
  // 历史会话阅读位置记忆与自动恢复 (Project 19 · Scroll Position Memory)
  // 独立纯前端模块：零耦合计价/采集/热力图，随时可独立开关或摘除
  // =========================================================================

  function createScrollPositionMemoryController(options = {}) {
    const STORAGE_KEY = typeof options.storageKey === 'string' && options.storageKey
      ? options.storageKey
      : 'ag_scroll_position_memory_v1';
    const STORAGE_VERSION = 2;
    const MAX_ENTRIES = Number.isInteger(options.maxEntries) && options.maxEntries > 0
      ? options.maxEntries
      : 200;
    const DEBOUNCE_MS = Number.isFinite(Number(options.debounceMs)) && Number(options.debounceMs) >= 0
      ? Number(options.debounceMs)
      : 150;
    const BOTTOM_THRESHOLD_PX = Number.isFinite(Number(options.bottomThresholdPx)) && Number(options.bottomThresholdPx) >= 0
      ? Number(options.bottomThresholdPx)
      : 40;
    const MAX_RESTORE_WINDOW_MS = Number.isFinite(Number(options.maxRestoreWindowMs)) && Number(options.maxRestoreWindowMs) > 0
      ? Number(options.maxRestoreWindowMs)
      : 1500;
    const RESTORE_SETTLE_MS = Number.isFinite(Number(options.restoreSettleMs)) && Number(options.restoreSettleMs) > 0
      ? Number(options.restoreSettleMs)
      : 320;
    const RESTORE_RETRY_INTERVAL_MS = Number.isFinite(Number(options.restoreRetryIntervalMs)) && Number(options.restoreRetryIntervalMs) > 0
      ? Number(options.restoreRetryIntervalMs)
      : 90;
    const PROGRAMMATIC_SCROLL_GRACE_MS = Number.isFinite(Number(options.programmaticScrollGraceMs)) && Number(options.programmaticScrollGraceMs) >= 0
      ? Number(options.programmaticScrollGraceMs)
      : 80;
    const ANCHOR_TEXT_MAX_LEN = 120;
    const ANCHOR_TEXT_MIN_LEN = 4;

    const doc = options.document || (typeof document !== 'undefined' ? document : null);
    const win = options.window || (typeof window !== 'undefined' ? window : globalThis);
    const storage = options.storage !== undefined
      ? options.storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    const nowFn = typeof options.now === 'function' ? options.now : () => Date.now();
    const setTimer = typeof options.setTimeout === 'function' ? options.setTimeout : (fn, ms) => setTimeout(fn, ms);
    const clearTimer = typeof options.clearTimeout === 'function' ? options.clearTimeout : (id) => clearTimeout(id);
    const setRepeat = typeof options.setInterval === 'function' ? options.setInterval : (fn, ms) => setInterval(fn, ms);
    const clearRepeat = typeof options.clearInterval === 'function' ? options.clearInterval : (id) => clearInterval(id);
    const MutationObserverCtor = options.MutationObserver !== undefined
      ? options.MutationObserver
      : (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
    const getActiveRoute = typeof options.getActiveRoute === 'function' ? options.getActiveRoute : () => null;
    const isPluginNode = typeof options.isPluginNode === 'function' ? options.isPluginNode : () => false;

    const EXCLUDED_SELECTOR = [
      '#ag-context-meter',
      '.surface-composer',
      '[data-testid="agent-input-box"]',
      '[role="dialog"]',
      '.settings-modal-container',
      '[data-testid="conversation-row-sidebar"]',
      '[data-testid="conversation-list-sidebar"]',
      '[data-sidebar-scroll-container]',
      '[data-testid="conversation-navigator"]',
      '[data-testid="overlay-scrollbar"]',
      '[data-overlay-scrollbar-track]',
      '[data-testid="load-older-messages-button"]',
      '[data-testid="title-menu-bar"]',
      'pre',
      'code',
      'textarea',
      'input',
      '[contenteditable="true"]',
      '[data-code]',
      '[data-language]',
      '[data-md-table]',
      '[data-diff-type]'
    ].join(', ');

    const SIDEBAR_NAV_SELECTOR = '[data-testid="conversation-row-sidebar"], [data-tab-id]';

    // Antigravity v2.43.1 真实消息区节点（严禁使用裸 [data-turn-index]，它仅挂在 conversation-navigator 导航点上）
    const MESSAGE_NODE_SELECTOR = [
      '[data-markdown-block-index]',
      '[data-markdown-root]',
      '[data-testid="user-message-content"]',
      '[data-testid="user-message"]',
      '[data-testid="agent-response"]',
      '[data-testid="planner-response-text"]',
      '[data-step-index]',
      '[data-testid="user-input"]',
      '[data-testid="chat-message-user"]',
      '[data-message-id]',
      '[data-bubble-side]',
      '[data-testid="cascade-system-message-toolbar"]'
    ].join(', ');

    const ANCHOR_NODE_SELECTOR = [
      '[data-markdown-block-index]',
      '[data-testid="user-message-content"]',
      '[data-testid="user-message"]',
      '[data-testid="planner-response-text"]',
      '[data-step-index]',
      '[data-markdown-root]',
      '[data-testid="agent-response"]',
      '[data-testid="user-input"]',
      '[data-testid="chat-message-user"]',
      '[data-message-id]',
      '[data-bubble-side]'
    ].join(', ');

    const MARKDOWN_LEAF_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BLOCKQUOTE']);
    const MARKDOWN_LIST_TAGS = new Set(['UL', 'OL']);
    const ALWAYS_CANCEL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);
    const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
    const EXCLUDED_TAGS = new Set(['PRE', 'CODE', 'TEXTAREA', 'INPUT', 'SELECT']);

    let enabled = options.enabled !== false;
    let disposed = false;
    let listenersBound = false;
    let currentRoute = null;
    let loaded = false;
    let restoreSeq = 0;
    let activeRestore = null;
    let programmaticScrollUntil = 0;
    let lastSidebarSaveAt = 0;
    let lastCancelReason = null;
    let lastFinishReason = null;

    // 每次进入会话的交互状态：用于区分“用户主动滚到顶部 0”与“挂载初期/未滚动/宿主重置产生的瞬态 0”
    let visitRouteKey = '';
    let visitEnteredAt = 0;
    let visitHadUserScrollIntent = false;
    let visitHadObservedNonZeroScroll = false;

    // 防止点击侧栏时先取消恢复/预保存后，紧随其后的 onRouteChange 用卸载中的空壳 DOM 覆盖记录
    let skipNextLeaveSaveRouteKey = '';
    let lastPreNavSave = { routeKey: '', at: 0 };

    const entriesMap = new Map();
    const debounceTimers = new Map();
    const pendingLiveByRoute = new Map();
    const scrollerByRoute = new Map();
    const lastScrollEventAtByRoute = new Map();

    function normalizeRouteKey(routeId) {
      if (routeId === null || routeId === undefined) return '';
      return String(routeId).trim().toLowerCase();
    }

    function normalizeAnchorText(raw) {
      if (typeof raw !== 'string') return '';
      return raw.replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, ANCHOR_TEXT_MAX_LEN);
    }

    function sanitizeRecord(raw, fallbackTime) {
      if (!raw || typeof raw !== 'object') return null;
      const scrollTop = Math.max(0, Math.round(Number(raw.scrollTop) || 0));
      const scrollHeight = Math.max(0, Math.round(Number(raw.scrollHeight) || 0));
      const anchorText = normalizeAnchorText(typeof raw.anchorText === 'string' ? raw.anchorText : '');
      const anchorOffset = Number.isFinite(Number(raw.anchorOffset)) ? Math.round(Number(raw.anchorOffset)) : 0;
      const wasAtBottom = Boolean(raw.wasAtBottom);
      const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0
        ? Number(raw.updatedAt)
        : fallbackTime;
      return {
        scrollTop,
        scrollHeight,
        anchorText,
        anchorOffset,
        wasAtBottom,
        updatedAt
      };
    }

    function evictToLimit() {
      while (entriesMap.size > MAX_ENTRIES) {
        const oldestKey = entriesMap.keys().next().value;
        if (oldestKey === undefined) break;
        entriesMap.delete(oldestKey);
        scrollerByRoute.delete(oldestKey);
        lastScrollEventAtByRoute.delete(oldestKey);
      }
    }

    function ensureLoaded() {
      if (loaded) return;
      loaded = true;
      entriesMap.clear();
      if (!storage || typeof storage.getItem !== 'function') return;
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const schemaVersion = (parsed && typeof parsed === 'object' && Number.isFinite(Number(parsed.version)))
          ? Number(parsed.version)
          : 1;
        const rawEntries = (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object')
          ? parsed.entries
          : (parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null);
        if (!rawEntries) return;
        const now = nowFn();
        const items = [];
        let migratedDirty = false;
        for (const [k, v] of Object.entries(rawEntries)) {
          const nk = normalizeRouteKey(k);
          if (!nk) continue;
          const clean = sanitizeRecord(v, now);
          if (!clean) continue;
          // 清理旧版 v1 因误命中 conversation-view / 挂载初态 0 写入的污染记录（scrollTop=0 且 wasAtBottom=false）
          if (schemaVersion < STORAGE_VERSION && clean.scrollTop === 0 && !clean.wasAtBottom) {
            migratedDirty = true;
            continue;
          }
          items.push([nk, clean]);
        }
        items.sort((a, b) => (a[1].updatedAt - b[1].updatedAt));
        const startIdx = items.length > MAX_ENTRIES ? items.length - MAX_ENTRIES : 0;
        for (let i = startIdx; i < items.length; i++) {
          entriesMap.set(items[i][0], items[i][1]);
        }
        if (migratedDirty) {
          persistStore();
        }
      } catch {
        entriesMap.clear();
      }
    }

    function persistStore() {
      if (!storage || typeof storage.setItem !== 'function') return false;
      const serialize = () => {
        const entries = {};
        for (const [k, v] of entriesMap.entries()) {
          entries[k] = v;
        }
        return JSON.stringify({ version: STORAGE_VERSION, entries });
      };
      try {
        storage.setItem(STORAGE_KEY, serialize());
        return true;
      } catch {
        // QuotaExceededError 降级：保留最新一半条目重试一次，避免抛出未捕获异常
        try {
          const keepCount = Math.max(1, Math.floor(entriesMap.size / 2));
          while (entriesMap.size > keepCount) {
            const oldest = entriesMap.keys().next().value;
            if (oldest === undefined) break;
            entriesMap.delete(oldest);
          }
          storage.setItem(STORAGE_KEY, serialize());
          return true;
        } catch {
          return false;
        }
      }
    }

    function upsertRecord(routeId, rawRecord) {
      ensureLoaded();
      const key = normalizeRouteKey(routeId);
      if (!key) return null;
      const clean = sanitizeRecord(rawRecord, nowFn());
      if (!clean) return null;
      entriesMap.delete(key);
      entriesMap.set(key, clean);
      evictToLimit();
      persistStore();
      return clean;
    }

    function getRecord(routeId, { touch = false } = {}) {
      ensureLoaded();
      const key = normalizeRouteKey(routeId);
      if (!key || !entriesMap.has(key)) return null;
      const rec = entriesMap.get(key);
      if (touch) {
        const touched = { ...rec, updatedAt: nowFn() };
        entriesMap.delete(key);
        entriesMap.set(key, touched);
        persistStore();
        return { ...touched };
      }
      return { ...rec };
    }

    function getTestId(node) {
      if (!node || typeof node.getAttribute !== 'function') return '';
      return String(node.getAttribute('data-testid') || '');
    }

    function isAutoscrollViewportNode(node) {
      return getTestId(node) === 'autoscroll-viewport';
    }

    function isOuterShellWrapper(node) {
      if (!node || typeof node.getAttribute !== 'function') return false;
      const dtid = getTestId(node);
      if (dtid === 'conversation-view' || dtid === 'overview-panel-host') return true;
      if (node.hasAttribute?.('data-tiling-pane') || node.hasAttribute?.('data-pane-id')) return true;
      return false;
    }

    function isNodeExcluded(node) {
      if (!node || typeof node !== 'object') return true;
      if (node.nodeType !== undefined && node.nodeType !== 1) return true;
      if (isPluginNode(node)) return true;
      const tag = node.tagName ? String(node.tagName).toUpperCase() : '';
      if (EXCLUDED_TAGS.has(tag)) return true;
      if (node.id === 'ag-context-meter' || node.id === 'ag-cm-host-settings-page' || node.id === 'ag-cm-host-settings-nav') {
        return true;
      }
      if (typeof node.closest === 'function') {
        try {
          if (node.closest(EXCLUDED_SELECTOR)) return true;
        } catch { }
      }
      return false;
    }

    function isNodeInsidePlugin(node) {
      if (!node || typeof node !== 'object') return false;
      if (isPluginNode(node)) return true;
      if (node.id === 'ag-context-meter' || node.id === 'ag-cm-host-settings-page' || node.id === 'ag-cm-host-settings-nav') {
        return true;
      }
      if (typeof node.closest === 'function') {
        try {
          if (node.closest('#ag-context-meter, #ag-cm-host-settings-page, #ag-cm-host-settings-nav')) return true;
        } catch { }
      }
      return false;
    }

    function isEditableTarget(node) {
      if (!node || typeof node !== 'object') return false;
      const tag = node.tagName ? String(node.tagName).toUpperCase() : '';
      if (EDITABLE_TAGS.has(tag) || node.isContentEditable) return true;
      if (typeof node.getAttribute === 'function') {
        if (node.getAttribute('contenteditable') === 'true' || node.getAttribute('role') === 'textbox') return true;
      }
      if (typeof node.closest === 'function') {
        try {
          if (node.closest('input, textarea, [contenteditable="true"], [role="textbox"]')) return true;
        } catch { }
      }
      return false;
    }

    function readOverflowY(node) {
      if (!node) return '';
      try {
        if (typeof win?.getComputedStyle === 'function') {
          const cs = win.getComputedStyle(node);
          if (cs && typeof cs.overflowY === 'string' && cs.overflowY) return cs.overflowY.toLowerCase();
          if (cs && typeof cs.overflow === 'string' && cs.overflow) return cs.overflow.toLowerCase();
        }
      } catch { }
      const inlineOv = String(node.style?.overflowY || node.style?.overflow || '').trim().toLowerCase();
      if (inlineOv) return inlineOv;
      return '';
    }

    function hasExplicitScrollMarker(node) {
      if (!node) return false;
      if (isAutoscrollViewportNode(node)) return true;
      const ov = readOverflowY(node);
      if (ov === 'auto' || ov === 'scroll' || ov === 'overlay') return true;
      if (typeof node.hasAttribute === 'function' && node.hasAttribute('data-radix-scroll-area-viewport')) return true;
      const cls = typeof node.className === 'string'
        ? node.className
        : (typeof node.getAttribute === 'function' ? String(node.getAttribute('class') || '') : '');
      if (/\boverflow-y-(auto|scroll|overlay)\b|\boverflow-(auto|scroll)\b/.test(cls)) return true;
      const testId = getTestId(node);
      if (/scroll/i.test(testId)) return true;
      return false;
    }

    function isScrollableY(node) {
      if (!node || isNodeExcluded(node)) return false;
      const ov = readOverflowY(node);
      if (ov === 'hidden' || ov === 'clip') return false;
      const sh = Number(node.scrollHeight) || 0;
      const ch = Number(node.clientHeight) || 0;
      if (sh > ch + 2) return true;
      return hasExplicitScrollMarker(node);
    }

    function isNodeConnected(node) {
      if (!node) return false;
      if (typeof node.isConnected === 'boolean') return node.isConnected;
      if (doc && typeof doc.contains === 'function') {
        try { return doc.contains(node); } catch { }
      }
      return true;
    }

    function getNodeCascadeId(node) {
      if (!node || typeof node.getAttribute !== 'function') return '';
      return String(node.getAttribute('data-cascade-id') || node.getAttribute('data-session-id') || '').trim();
    }

    function resolveRouteIdForElement(node, fallbackRoute) {
      if (!node || typeof node !== 'object') return fallbackRoute || null;
      let cur = node;
      let steps = 0;
      while (cur && steps < 25) {
        steps++;
        const dtid = getTestId(cur);
        if (dtid === 'conversation-row-sidebar' || dtid === 'conversation-list-sidebar') return null;
        const cid = getNodeCascadeId(cur);
        if (cid) return cid;
        cur = cur.parentElement || null;
      }
      return fallbackRoute || null;
    }

    function queryAllSafe(root, selector) {
      if (!root || typeof root.querySelectorAll !== 'function') return [];
      try {
        return Array.from(root.querySelectorAll(selector) || []);
      } catch {
        return [];
      }
    }

    function queryOneSafe(root, selector) {
      if (!root || typeof root.querySelector !== 'function') return null;
      try {
        return root.querySelector(selector);
      } catch {
        return null;
      }
    }

    function walkDescendants(root, maxNodes = 400) {
      const out = [];
      if (!root) return out;
      const queue = [root];
      while (queue.length > 0 && out.length < maxNodes) {
        const cur = queue.shift();
        if (!cur) continue;
        out.push(cur);
        const kids = cur.children;
        if (kids && kids.length) {
          for (let i = 0; i < kids.length; i++) {
            queue.push(kids[i]);
          }
        }
      }
      return out;
    }

    function getDepthFromAncestor(ancestor, node) {
      let depth = 0;
      let cur = node;
      while (cur && cur !== ancestor && depth < 40) {
        cur = cur.parentElement;
        depth++;
      }
      return cur === ancestor ? depth : 0;
    }

    function findConversationRoot(routeId, { strict = false } = {}) {
      if (!doc) return null;
      const targetKey = normalizeRouteKey(routeId);

      // 1. 优先精确匹配真实 Antigravity 对话视图 [data-testid="conversation-view"][data-cascade-id]
      const idViews = queryAllSafe(doc, '[data-testid="conversation-view"][data-cascade-id]');
      if (targetKey && idViews.length > 0) {
        for (const v of idViews) {
          if (!v || isNodeInsidePlugin(v)) continue;
          if (normalizeRouteKey(getNodeCascadeId(v)) === targetKey) return v;
        }
      }

      // 2. 兼容携带 data-cascade-id 的对话宿主容器（排除侧栏历史条目）
      if (targetKey) {
        const cascadeNodes = queryAllSafe(doc, '[data-cascade-id]');
        for (const n of cascadeNodes) {
          if (!n || isNodeInsidePlugin(n)) continue;
          const dtid = getTestId(n);
          if (dtid === 'conversation-row-sidebar') continue;
          if (normalizeRouteKey(getNodeCascadeId(n)) === targetKey) return n;
        }
      }

      // 3. 单窗格回退：不带 data-cascade-id 的 [data-testid="conversation-view"]（绝不误命中明确属于其他会话的视图）
      const allViews = queryAllSafe(doc, '[data-testid="conversation-view"]').filter(v => v && !isNodeInsidePlugin(v));
      const matchingOrUnlabeled = allViews.filter(v => {
        const cid = normalizeRouteKey(getNodeCascadeId(v));
        return !cid || (targetKey && cid === targetKey);
      });
      if (matchingOrUnlabeled.length === 1) {
        return matchingOrUnlabeled[0];
      }
      if (!strict && matchingOrUnlabeled.length > 1) {
        return matchingOrUnlabeled[0];
      }

      // 4. Side Chat 回退
      if (!strict) {
        const sideViews = queryAllSafe(doc, '[data-testid="side-question-tab-conversation"]').filter(v => v && !isNodeInsidePlugin(v));
        if (sideViews.length > 0) return sideViews[0];

        // 5. 兜底回退：若宿主版本变更移除了 data-testid="conversation-view"，优先从 autoscroll-viewport 或真实消息节点反推
        const directVp = queryOneSafe(doc, '[data-testid="autoscroll-viewport"]');
        if (directVp && !isNodeExcluded(directVp)) return directVp;
        const msgs = queryAllSafe(doc, MESSAGE_NODE_SELECTOR).filter(n => n && !isNodeExcluded(n));
        if (msgs.length > 0) {
          let cur = msgs[0].parentElement;
          let depth = 0;
          while (cur && depth < 16 && cur !== doc.body && cur !== doc.documentElement) {
            if (!isNodeExcluded(cur) && isScrollableY(cur)) return cur;
            cur = cur.parentElement;
            depth++;
          }
        }
      }

      return null;
    }

    function containsDescendant(ancestor, node) {
      if (!ancestor || !node) return false;
      if (ancestor === node) return true;
      if (typeof ancestor.contains === 'function') {
        try { return Boolean(ancestor.contains(node)); } catch { }
      }
      let cur = node.parentElement;
      let depth = 0;
      while (cur && depth < 40) {
        if (cur === ancestor) return true;
        cur = cur.parentElement;
        depth++;
      }
      return false;
    }

    function hasInnerAutoscrollViewport(el) {
      if (!el || isAutoscrollViewportNode(el)) return false;
      const vp = queryOneSafe(el, '[data-testid="autoscroll-viewport"], [data-autoscroll-overlay-host]');
      return Boolean(vp && vp !== el);
    }

    function isValidConversationScroller(el, routeId, strict = false) {
      if (!el || !isNodeConnected(el) || isNodeExcluded(el)) return false;
      if (el === doc?.body || el === doc?.documentElement) return false;

      // 严禁将外层壳节点（如带 overflow-y-auto 但永不滚动的 conversation-view / tiling-pane）当成消息滚动容器
      if (isOuterShellWrapper(el)) {
        if (hasInnerAutoscrollViewport(el)) return false;
        const sh = Number(el.scrollHeight) || 0;
        const ch = Number(el.clientHeight) || 0;
        if (sh <= ch + 2) return false;
      } else if (hasInnerAutoscrollViewport(el)) {
        return false;
      }

      const targetKey = normalizeRouteKey(routeId);
      const ownerCid = normalizeRouteKey(resolveRouteIdForElement(el, ''));
      if (targetKey && ownerCid && ownerCid !== targetKey) return false;
      if (strict && targetKey && !ownerCid) {
        const conv = findConversationRoot(routeId, { strict: true });
        if (!conv || (!containsDescendant(conv, el) && !containsDescendant(el, conv))) return false;
      }
      if (!isScrollableY(el)) return false;
      const conv = findConversationRoot(routeId, { strict });
      if (conv) {
        const insideConv = containsDescendant(conv, el);
        const wrapsSingleConv = !insideConv && containsDescendant(el, conv) && queryAllSafe(el, '[data-testid="conversation-view"]').length <= 1;
        if (!insideConv && !wrapsSingleConv) return false;
      }
      return true;
    }

    function findScrollContainer(routeId, convRoot = null, { strict = false } = {}) {
      const key = normalizeRouteKey(routeId);
      if (key && scrollerByRoute.has(key)) {
        const cached = scrollerByRoute.get(key);
        if (cached && isValidConversationScroller(cached, routeId, strict)) {
          const sh = Number(cached.scrollHeight) || 0;
          const ch = Number(cached.clientHeight) || 0;
          if (isAutoscrollViewportNode(cached) || sh > ch + 2 || hasExplicitScrollMarker(cached)) {
            return cached;
          }
        } else {
          scrollerByRoute.delete(key);
        }
      }

      const root = convRoot || findConversationRoot(routeId, { strict });
      if (!root) return null;

      // 策略 0（最高优先级）：直接命中 Antigravity 真实消息滚动视口 [data-testid="autoscroll-viewport"]
      if (isAutoscrollViewportNode(root) && isValidConversationScroller(root, routeId, strict)) {
        return root;
      }
      const viewports = queryAllSafe(root, '[data-testid="autoscroll-viewport"]')
        .filter(vp => vp && !isNodeExcluded(vp) && isValidConversationScroller(vp, routeId, strict));
      if (viewports.length > 0) {
        let bestVp = viewports[0];
        let bestVpScore = -1;
        for (const vp of viewports) {
          const sh = Number(vp.scrollHeight) || 0;
          const ch = Number(vp.clientHeight) || 0;
          const score = (sh > ch + 2 ? 100000 : 0) + Math.min(ch, 3000) + Math.min(sh, 20000) * 0.01;
          if (score > bestVpScore) {
            bestVpScore = score;
            bestVp = vp;
          }
        }
        return bestVp;
      }

      // 若对话视图刚挂载仍在展示加载态（未挂载 autoscroll-viewport 且无真实消息且本身无溢出），返回 null 等待异步挂载
      const msgNodes = queryAllSafe(root, MESSAGE_NODE_SELECTOR).filter(n => n && !isNodeExcluded(n));
      if (isOuterShellWrapper(root) && msgNodes.length === 0) {
        const rootSh = Number(root.scrollHeight) || 0;
        const rootCh = Number(root.clientHeight) || 0;
        // 若内部已经出现 overlay host 或其他内部滚动容器，允许进入策略 B 扫描子节点；否则绝不误选 conversation-view 外壳
        const innerExplicit = walkDescendants(root, 200).some(n => n !== root && !isOuterShellWrapper(n) && !isNodeExcluded(n) && isScrollableY(n));
        if (!innerExplicit && rootSh <= rootCh + 2) {
          return null;
        }
      }

      // 策略 A：自底向上，从真实消息节点反推最内层的共同滚动祖先（避免命中外层 conversation-view 壳或代码块）
      if (msgNodes.length > 0) {
        const sampleIndices = Array.from(new Set([
          0,
          Math.floor(msgNodes.length / 4),
          Math.floor(msgNodes.length / 2),
          Math.floor((msgNodes.length * 3) / 4),
          msgNodes.length - 1
        ]));
        const samples = sampleIndices.map(i => msgNodes[i]).filter(Boolean);
        const candidateSet = new Set();
        for (const sample of samples) {
          let cur = sample.parentElement;
          let hops = 0;
          while (cur && hops < 24) {
            hops++;
            if (cur === doc?.body || cur === doc?.documentElement) break;
            if (!isNodeExcluded(cur) && isValidConversationScroller(cur, routeId, strict)) {
              if (containsDescendant(root, cur) || (containsDescendant(cur, root) && queryAllSafe(cur, '[data-testid="conversation-view"]').length <= 1)) {
                candidateSet.add(cur);
              }
            }
            if (cur === root) {
              const parent = root.parentElement;
              if (parent && parent !== doc?.body && parent !== doc?.documentElement && !isOuterShellWrapper(parent) && isValidConversationScroller(parent, routeId, strict)) {
                if (queryAllSafe(parent, '[data-testid="conversation-view"]').length <= 1) {
                  candidateSet.add(parent);
                }
              }
              break;
            }
            cur = cur.parentElement;
          }
        }
        let best = null;
        let bestScore = -1;
        for (const cand of candidateSet) {
          let contained = 0;
          for (const s of samples) {
            if (containsDescendant(cand, s)) contained++;
          }
          const sh = Number(cand.scrollHeight) || 0;
          const ch = Number(cand.clientHeight) || 0;
          const depth = getDepthFromAncestor(root, cand);
          const score = (sh > ch + 2 ? 100000 : 0)
            + (isAutoscrollViewportNode(cand) ? 50000 : 0)
            + contained * 10000
            + (isOuterShellWrapper(cand) ? -40000 : 0)
            + depth * 200
            + (hasExplicitScrollMarker(cand) ? 600 : 0)
            + Math.min(ch, 2000) * 0.5
            + Math.min(sh, 10000) * 0.01;
          if (score > bestScore) {
            bestScore = score;
            best = cand;
          }
        }
        if (best) return best;
      }

      // 策略 B：消息尚未挂载（切会话异步渲染初期）时自顶向下扫描对话视图内部主滚动容器（排除 conversation-view 外壳）
      const nodes = walkDescendants(root, 400);
      let best = null;
      let bestScore = -1;
      for (const n of nodes) {
        if (!n || isOuterShellWrapper(n) || isNodeExcluded(n) || !isValidConversationScroller(n, routeId, strict)) continue;
        const sh = Number(n.scrollHeight) || 0;
        const ch = Number(n.clientHeight) || 0;
        const explicit = hasExplicitScrollMarker(n);
        const score = (isAutoscrollViewportNode(n) ? 50000 : 0)
          + (sh > ch + 2 ? 20000 : 0)
          + (explicit ? 800 : 0)
          + Math.min(ch, 2000)
          + Math.min(sh, 10000) * 0.05;
        if (score > bestScore) {
          bestScore = score;
          best = n;
        }
      }
      return best;
    }

    function getCleanNodeText(node) {
      if (!node) return '';
      let txt = String(node.textContent || '');
      if (!txt) return '';
      // 剔除插件自身注入的 .ag-cm-turn-footer 与无障碍隐藏文本 .sr-only（如“您说”“智能体说”）
      if (typeof node.querySelectorAll === 'function') {
        try {
          const noise = node.querySelectorAll('.ag-cm-turn-footer, .sr-only');
          if (noise && noise.length) {
            for (let i = 0; i < noise.length; i++) {
              const ft = String(noise[i]?.textContent || '');
              if (ft) txt = txt.split(ft).join(' ');
            }
          }
        } catch { }
      }
      return normalizeAnchorText(txt);
    }

    function measureRelativeGeometry(el, scroller) {
      if (!el || !scroller) return { hasGeom: false };
      const st = Number(scroller.scrollTop) || 0;
      const ch = Number(scroller.clientHeight) || 0;
      if (typeof el.getBoundingClientRect === 'function' && typeof scroller.getBoundingClientRect === 'function') {
        try {
          const er = el.getBoundingClientRect();
          const sr = scroller.getBoundingClientRect();
          if (er && sr && (sr.height > 0 || sr.top !== 0 || er.height > 0 || er.top !== 0)) {
            const relTop = er.top - sr.top;
            const height = Math.max(0, Number(er.height) || (er.bottom - er.top) || 0);
            const relBottom = (Number.isFinite(er.bottom) ? (er.bottom - sr.top) : (relTop + height));
            return {
              hasGeom: true,
              relTop,
              relBottom,
              height,
              contentTop: st + relTop,
              viewportH: ch > 0 ? ch : Math.max(0, Number(sr.height) || 0)
            };
          }
        } catch { }
      }
      if (typeof el.offsetTop === 'number' && Number.isFinite(el.offsetTop)) {
        const contentTop = el.offsetTop;
        const height = Math.max(0, Number(el.offsetHeight || el.clientHeight || 0));
        const relTop = contentTop - st;
        return {
          hasGeom: true,
          relTop,
          relBottom: relTop + height,
          height,
          contentTop,
          viewportH: ch
        };
      }
      return { hasGeom: false };
    }

    function isFineGrainedAnchorNode(node) {
      if (!node) return false;
      if (typeof node.hasAttribute === 'function' && node.hasAttribute('data-markdown-block-index')) return true;
      const dtid = getTestId(node);
      if (dtid === 'user-message-content' || dtid === 'planner-response-text') return true;
      const tag = node.tagName ? String(node.tagName).toUpperCase() : '';
      return MARKDOWN_LEAF_TAGS.has(tag);
    }

    function collectAnchorCandidates(scroller) {
      if (!scroller) return [];
      const seen = new Set();
      const out = [];
      const pushNode = (n) => {
        if (!n || n === scroller || seen.has(n)) return;
        if (isNodeExcluded(n)) return;
        if (n.classList?.contains?.('ag-cm-turn-footer') || n.classList?.contains?.('sr-only')) return;
        seen.add(n);
        out.push(n);
      };

      const matched = queryAllSafe(scroller, ANCHOR_NODE_SELECTOR);
      for (let i = 0; i < matched.length; i++) {
        const node = matched[i];
        // 对 Antigravity 整段渲染的 [data-markdown-root]，展开其内部细粒度段落/标题/列表项，避免整块 2500px 导致锚点偏移过大
        if (typeof node?.hasAttribute === 'function' && node.hasAttribute('data-markdown-root')) {
          const kids = node.children || [];
          for (let j = 0; j < kids.length; j++) {
            const ch = kids[j];
            const tag = ch?.tagName ? String(ch.tagName).toUpperCase() : '';
            if (MARKDOWN_LEAF_TAGS.has(tag)) {
              pushNode(ch);
            } else if (MARKDOWN_LIST_TAGS.has(tag)) {
              const liKids = ch.children || [];
              for (let k = 0; k < liKids.length; k++) {
                const liTag = liKids[k]?.tagName ? String(liKids[k].tagName).toUpperCase() : '';
                if (liTag === 'LI') pushNode(liKids[k]);
              }
            }
          }
        }
        pushNode(node);
      }

      if (out.length > 0) return out;
      const children = Array.from(scroller.children || []).filter(n => n && !isNodeExcluded(n));
      if (children.length === 1 && children[0].children && children[0].children.length > 1) {
        return Array.from(children[0].children).filter(n => n && !isNodeExcluded(n));
      }
      return children;
    }

    function extractVisibleAnchor(scroller) {
      const candidates = collectAnchorCandidates(scroller);
      if (candidates.length === 0) return { anchorText: '', anchorOffset: 0 };

      let best = null;
      let bestRank = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const node = candidates[i];
        const geom = measureRelativeGeometry(node, scroller);
        if (!geom.hasGeom) continue;
        const vpH = geom.viewportH > 0 ? geom.viewportH : 600;
        if (geom.relBottom <= 2 || geom.relTop >= vpH) continue;
        if (geom.height <= 2) continue;
        const text = getCleanNodeText(node);
        if (text.length < ANCHOR_TEXT_MIN_LEN) continue;

        const isFine = isFineGrainedAnchorNode(node);
        const nearTop = geom.relTop >= -24 && geom.relTop <= 80;
        const straddlesTop = geom.relTop <= 16 && geom.relBottom > 4;
        const distFromTop = Math.abs(geom.relTop);
        const heightPenalty = Math.min(geom.height, 4000) * 0.12;
        const fineBonus = isFine ? -180 : 0;
        const shortTextPenalty = text.length < 16 ? 260 : 0;
        const rank = (nearTop ? 0 : (straddlesTop ? 400 : 1200))
          + distFromTop
          + heightPenalty
          + fineBonus
          + shortTextPenalty;
        if (rank < bestRank) {
          bestRank = rank;
          best = { anchorText: text, anchorOffset: Math.round(geom.relTop) };
        }
      }
      return best || { anchorText: '', anchorOffset: 0 };
    }

    function resolveAnchorScrollTop(scroller, record) {
      if (!scroller || !record || !record.anchorText || record.anchorText.length < ANCHOR_TEXT_MIN_LEN) {
        return null;
      }
      const targetText = record.anchorText;
      const targetPrefix = targetText.slice(0, Math.min(48, targetText.length));
      const candidates = collectAnchorCandidates(scroller);
      if (candidates.length === 0) return null;

      const curScrollHeight = Math.max(0, Number(scroller.scrollHeight) || 0);
      const savedScrollTop = Math.max(0, Number(record.scrollTop) || 0);
      const savedScrollHeight = Math.max(0, Number(record.scrollHeight) || 0);
      const savedOffset = Number(record.anchorOffset) || 0;
      const similarHeight = savedScrollHeight > 0 && curScrollHeight >= savedScrollHeight * 0.75;

      let bestTargetTop = null;
      let bestScore = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const node = candidates[i];
        const text = getCleanNodeText(node);
        if (text.length < ANCHOR_TEXT_MIN_LEN) continue;
        const isExact = text === targetText;
        const isPrefix = !isExact && targetPrefix.length >= 8 && (text.startsWith(targetPrefix) || targetText.startsWith(text.slice(0, Math.min(48, text.length))));
        if (!isExact && !isPrefix) continue;
        const geom = measureRelativeGeometry(node, scroller);
        if (!geom.hasGeom) continue;
        const rawTop = Math.round(geom.contentTop - savedOffset);
        const candidateTop = Math.max(0, rawTop);

        // 防误跳回顶部保护：高度基本一致时，若旧位置远离顶部但锚点计算结果大幅落为负数被截成 0，拒绝该误匹配
        if (savedScrollTop > 120 && similarHeight && rawTop < -40 && candidateTop === 0) {
          continue;
        }
        // 短/通用文本（如“总结”“步骤”）在等高页面上与原 scrollTop 偏离过远时，拒绝误匹配
        if (savedScrollTop > 120 && similarHeight && targetText.length < 16 && Math.abs(candidateTop - savedScrollTop) > Math.max(1000, curScrollHeight * 0.4)) {
          continue;
        }

        const proximity = Math.abs(candidateTop - savedScrollTop);
        const score = (isExact ? 0 : 5000) + proximity;
        if (score < bestScore) {
          bestScore = score;
          bestTargetTop = candidateTop;
        }
      }
      return bestTargetTop;
    }

    function captureSnapshotFromScroller(scroller) {
      if (!scroller) return null;
      const scrollTop = Math.max(0, Math.round(Number(scroller.scrollTop) || 0));
      const scrollHeight = Math.max(0, Math.round(Number(scroller.scrollHeight) || 0));
      const clientHeight = Math.max(0, Math.round(Number(scroller.clientHeight) || 0));
      if (scrollHeight <= 0 && clientHeight <= 0) return null;
      const distanceToBottom = scrollHeight - scrollTop - clientHeight;
      const wasAtBottom = scrollHeight <= clientHeight + BOTTOM_THRESHOLD_PX || distanceToBottom <= BOTTOM_THRESHOLD_PX;
      const { anchorText, anchorOffset } = extractVisibleAnchor(scroller);
      return {
        scrollTop,
        scrollHeight,
        anchorText,
        anchorOffset,
        wasAtBottom,
        updatedAt: nowFn()
      };
    }

    function shouldRejectUnintendedTopSnapshot(routeKey, snap, { force = false } = {}) {
      if (force || !snap) return false;
      if (snap.wasAtBottom || snap.scrollTop > 2) return false;
      // 可滚动长会话停在 scrollTop <= 2：仅当用户本次确实产生过手动滚动/点击导航/按键意图，才视为真实“停在顶部”
      // 防止初次挂载、宿主自动滚底前的初态或卸载重置产生的瞬态 scrollTop=0 污染历史记录
      const isCurrentVisit = visitRouteKey === routeKey;
      if (isCurrentVisit && visitHadUserScrollIntent) return false;
      return true;
    }

    function clearDebounceTimer(key) {
      if (debounceTimers.has(key)) {
        clearTimer(debounceTimers.get(key));
        debounceTimers.delete(key);
      }
    }

    function clearAllDebounceTimers() {
      for (const tm of debounceTimers.values()) {
        clearTimer(tm);
      }
      debounceTimers.clear();
    }

    function stopRestoreResources(task) {
      if (!task) return;
      if (task.observer) {
        try { task.observer.disconnect(); } catch { }
        task.observer = null;
      }
      if (task.retryTimer) {
        clearRepeat(task.retryTimer);
        task.retryTimer = null;
      }
      if (task.settleTimer) {
        clearTimer(task.settleTimer);
        task.settleTimer = null;
      }
      if (task.deadlineTimer) {
        clearTimer(task.deadlineTimer);
        task.deadlineTimer = null;
      }
      if (task.mutationTickTimer) {
        clearTimer(task.mutationTickTimer);
        task.mutationTickTimer = null;
      }
    }

    function cancelActiveRestore(reason = 'cancelled') {
      if (!activeRestore) return false;
      const task = activeRestore;
      task.cancelled = true;
      activeRestore = null;
      lastCancelReason = reason;
      stopRestoreResources(task);
      return true;
    }

    function finishRestore(task, reason = 'settled') {
      if (!task || task.cancelled || task.finished) return;
      task.finished = true;
      if (activeRestore === task) {
        activeRestore = null;
      }
      lastFinishReason = reason;
      stopRestoreResources(task);
    }

    function saveRouteNow(routeId, { allowDomRead = true, force = false } = {}) {
      if (!enabled || disposed || !routeId) return false;
      const key = normalizeRouteKey(routeId);
      if (!key) return false;
      // 若正在自动恢复且尚未结束（用户未接管），绝不把宿主刚加载/拉到底部的瞬态位置写回覆盖旧记录
      if (activeRestore && activeRestore.routeKey === key) return false;

      clearDebounceTimer(key);
      const pending = pendingLiveByRoute.get(key) || null;
      let domSnap = null;
      let domClientHeight = 0;
      if (allowDomRead) {
        const scroller = findScrollContainer(routeId, null, { strict: true });
        if (scroller && isNodeConnected(scroller)) {
          domClientHeight = Math.max(0, Number(scroller.clientHeight) || 0);
          domSnap = captureSnapshotFromScroller(scroller);
        }
      }

      let chosen = domSnap;
      if (pending && pending.snapshot) {
        const ps = pending.snapshot;
        const domLooksTornDown = !domSnap
          || (domSnap.scrollHeight <= 0)
          || (domSnap.scrollTop === 0 && ps.scrollTop > 0 && domSnap.scrollHeight < ps.scrollHeight * 0.5);
        if (domLooksTornDown) {
          chosen = { ...ps, updatedAt: nowFn() };
        }
      } else if (domSnap && domSnap.scrollTop === 0 && domSnap.scrollHeight <= domClientHeight + 2) {
        // React 切会话卸载阶段可能先清空消息列表再切路由，若已有有效历史长会话记录则绝不用空壳覆盖
        ensureLoaded();
        const prevRec = entriesMap.get(key);
        if (prevRec && prevRec.scrollHeight > domClientHeight + 100) {
          pendingLiveByRoute.delete(key);
          return false;
        }
      }
      pendingLiveByRoute.delete(key);
      if (!chosen) return false;

      // 防止初次挂载尚未自动滚到底部 / 宿主重置时的瞬态 scrollTop=0 污染历史记录
      if (shouldRejectUnintendedTopSnapshot(key, chosen, { force })) {
        return false;
      }

      upsertRecord(key, chosen);
      return true;
    }

    function flushPending() {
      if (!enabled || disposed) return 0;
      let count = 0;
      const keys = new Set([...debounceTimers.keys(), ...pendingLiveByRoute.keys()]);
      for (const key of keys) {
        if (saveRouteNow(key)) count++;
      }
      return count;
    }

    function scheduleDebouncedSave(routeKey, scroller, liveSnapshot) {
      pendingLiveByRoute.set(routeKey, { scroller, snapshot: liveSnapshot });
      clearDebounceTimer(routeKey);
      const tm = setTimer(() => {
        debounceTimers.delete(routeKey);
        if (!enabled || disposed) {
          pendingLiveByRoute.delete(routeKey);
          return;
        }
        if (activeRestore && activeRestore.routeKey === routeKey) {
          pendingLiveByRoute.delete(routeKey);
          return;
        }
        const entry = pendingLiveByRoute.get(routeKey);
        pendingLiveByRoute.delete(routeKey);
        let snap = entry?.snapshot || null;
        if (scroller && isNodeConnected(scroller) && isValidConversationScroller(scroller, routeKey, true)) {
          const fresh = captureSnapshotFromScroller(scroller);
          if (fresh && fresh.scrollHeight > 0) {
            snap = fresh;
          }
        }
        if (snap && !shouldRejectUnintendedTopSnapshot(routeKey, snap)) {
          upsertRecord(routeKey, snap);
        }
      }, DEBOUNCE_MS);
      debounceTimers.set(routeKey, tm);
    }

    function applyRestoreStep(task) {
      if (!task || task.cancelled || task.finished || activeRestore !== task || !enabled || disposed) {
        return false;
      }
      const convRoot = findConversationRoot(task.routeId, { strict: false });
      const scroller = findScrollContainer(task.routeId, convRoot, { strict: false });
      if (!scroller || !isNodeConnected(scroller)) {
        return false;
      }
      task.scroller = scroller;
      scrollerByRoute.set(task.routeKey, scroller);

      const curScrollHeight = Math.max(0, Number(scroller.scrollHeight) || 0);
      const curClientHeight = Math.max(0, Number(scroller.clientHeight) || 0);
      const maxScroll = Math.max(0, curScrollHeight - curClientHeight);
      const saved = task.record;

      // 尚未撑出可滚动高度时先等待异步消息挂载，绝不提前判定完成
      if (maxScroll <= 0 && saved.scrollHeight > curClientHeight + BOTTOM_THRESHOLD_PX) {
        return false;
      }

      const anchorTop = resolveAnchorScrollTop(scroller, saved);
      const hasAnchor = anchorTop !== null;
      const desiredTop = hasAnchor ? anchorTop : saved.scrollTop;
      const targetTop = Math.max(0, Math.min(maxScroll, desiredTop));

      const heightChanged = task.lastScrollHeight >= 0 && curScrollHeight !== task.lastScrollHeight;
      task.lastScrollHeight = curScrollHeight;
      if (heightChanged) {
        task.lastActivityAt = nowFn();
        if (task.settleTimer) {
          clearTimer(task.settleTimer);
          task.settleTimer = null;
        }
      }

      const curTop = Math.max(0, Number(scroller.scrollTop) || 0);
      if (Math.abs(curTop - targetTop) > 1) {
        programmaticScrollUntil = nowFn() + PROGRAMMATIC_SCROLL_GRACE_MS;
        try {
          scroller.scrollTop = targetTop;
        } catch { }
        task.appliedCount++;
        task.appliedOnce = true;
        task.lastTargetTop = targetTop;
        task.anchorMatched = hasAnchor;
        task.lastActivityAt = nowFn();
        if (task.settleTimer) {
          clearTimer(task.settleTimer);
          task.settleTimer = null;
        }
      } else if (!task.appliedOnce) {
        task.appliedOnce = true;
        task.lastTargetTop = targetTop;
        task.anchorMatched = hasAnchor;
      }

      const contentReached = hasAnchor
        || desiredTop <= maxScroll + 2
        || (saved.scrollHeight > 0 && curScrollHeight >= saved.scrollHeight * 0.85);
      const afterTop = Math.max(0, Number(scroller.scrollTop) || 0);
      const aligned = Math.abs(afterTop - targetTop) <= 2;
      // Antigravity AutoScroll (YO) 在跟随底部时会把 viewport.style.overflowAnchor 设为 'none'；未退出跟随时不提前结束守卫
      const hostStillAutoFollowing = scroller.style?.overflowAnchor === 'none'
        && targetTop < Math.max(0, maxScroll - BOTTOM_THRESHOLD_PX);

      if (contentReached && aligned && !hostStillAutoFollowing && !task.settleTimer) {
        task.settleTimer = setTimer(() => {
          task.settleTimer = null;
          if (task.cancelled || task.finished || activeRestore !== task) return;
          // 稳定期满前再核验一次，防止最后时刻宿主拉回底部
          const latestTop = Math.max(0, Number(task.scroller?.scrollTop) || 0);
          const latestAnchor = task.scroller ? resolveAnchorScrollTop(task.scroller, saved) : null;
          const latestMax = task.scroller
            ? Math.max(0, (Number(task.scroller.scrollHeight) || 0) - (Number(task.scroller.clientHeight) || 0))
            : 0;
          const latestDesired = latestAnchor !== null ? latestAnchor : saved.scrollTop;
          const latestTarget = Math.max(0, Math.min(latestMax, latestDesired));
          if (Math.abs(latestTop - latestTarget) > 2 && nowFn() < task.deadlineAt) {
            applyRestoreStep(task);
            return;
          }
          finishRestore(task, 'settled');
        }, RESTORE_SETTLE_MS);
      }

      return true;
    }

    function startRestore(routeId, record) {
      cancelActiveRestore('superseded');
      const routeKey = normalizeRouteKey(routeId);
      // 启动恢复前清理该路由可能残留的未落盘防抖任务，杜绝瞬态挂载事件回写覆盖旧记录
      clearDebounceTimer(routeKey);
      pendingLiveByRoute.delete(routeKey);
      if (skipNextLeaveSaveRouteKey === routeKey) {
        skipNextLeaveSaveRouteKey = '';
      }

      const now = nowFn();
      const task = {
        id: ++restoreSeq,
        routeId,
        routeKey,
        record,
        startedAt: now,
        deadlineAt: now + MAX_RESTORE_WINDOW_MS,
        appliedCount: 0,
        appliedOnce: false,
        lastTargetTop: null,
        lastScrollHeight: -1,
        lastActivityAt: now,
        anchorMatched: false,
        observer: null,
        retryTimer: null,
        settleTimer: null,
        deadlineTimer: null,
        mutationTickTimer: null,
        scroller: null,
        cancelled: false,
        finished: false
      };
      activeRestore = task;

      // 立即尝试一次（同步已挂载 DOM 场景零延迟恢复）
      applyRestoreStep(task);

      // 监听异步消息挂载/懒加载高度撑开（挂在 body/documentElement 上可覆盖 React 重建 conversation-view）
      if (MutationObserverCtor && doc && (doc.body || doc.documentElement)) {
        try {
          const observeRoot = doc.body || doc.documentElement;
          const observer = new MutationObserverCtor((mutations) => {
            if (task.cancelled || task.finished || activeRestore !== task) return;
            if (Array.isArray(mutations) && mutations.length > 0) {
              const allPlugin = mutations.every(m => {
                const t = m?.target;
                const elNode = t && t.nodeType === 1 ? t : t?.parentElement;
                if (!elNode) return false;
                return isNodeInsidePlugin(elNode) || Boolean(elNode.classList?.contains?.('ag-cm-turn-footer'));
              });
              if (allPlugin) return;
            }
            if (task.settleTimer) {
              clearTimer(task.settleTimer);
              task.settleTimer = null;
            }
            if (!task.mutationTickTimer) {
              task.mutationTickTimer = setTimer(() => {
                task.mutationTickTimer = null;
                applyRestoreStep(task);
              }, 16);
            }
          });
          observer.observe(observeRoot, { childList: true, subtree: true });
          task.observer = observer;
        } catch { }
      }

      // 短周期兜底轮询：拦截宿主通过 rAF/ResizeObserver 无 DOM 变更直接 scrollTo(bottom)
      task.retryTimer = setRepeat(() => {
        if (task.cancelled || task.finished || activeRestore !== task) return;
        applyRestoreStep(task);
      }, RESTORE_RETRY_INTERVAL_MS);

      // 最长恢复窗口封顶（默认 1.5s），到期兜底对齐一次后自动结束
      task.deadlineTimer = setTimer(() => {
        task.deadlineTimer = null;
        if (task.cancelled || task.finished || activeRestore !== task) return;
        applyRestoreStep(task);
        finishRestore(task, 'deadline');
      }, MAX_RESTORE_WINDOW_MS);

      return task;
    }

    function markUserScrollIntentForActiveRoute() {
      const activeKey = normalizeRouteKey(currentRoute || getActiveRoute());
      if (!activeKey) return;
      if (visitRouteKey !== activeKey) {
        visitRouteKey = activeKey;
        visitEnteredAt = nowFn();
        visitHadObservedNonZeroScroll = false;
      }
      visitHadUserScrollIntent = true;
    }

    function onDocumentScroll(e) {
      if (!enabled || disposed) return;
      const target = e?.target;
      if (!target || target === doc || target === win) return;
      if (isNodeExcluded(target)) return;

      const activeFallback = currentRoute || getActiveRoute();
      const targetRoute = resolveRouteIdForElement(target, activeFallback);
      const routeKey = normalizeRouteKey(targetRoute);
      if (!routeKey) return;

      // 正在执行恢复任务时，区分「自己赋值触发的合成事件」与「宿主反拉回底部」
      if (activeRestore && activeRestore.routeKey === routeKey) {
        const curTop = Math.max(0, Number(target.scrollTop) || 0);
        const expectedTop = activeRestore.lastTargetTop;
        if (nowFn() <= programmaticScrollUntil && expectedTop !== null && Math.abs(curTop - expectedTop) <= 2) {
          return;
        }
        // 宿主强行把滚动条拉走了（用户未触发任何输入事件）-> 立即反制恢复，绝不污染本地记录
        applyRestoreStep(activeRestore);
        return;
      }

      if (nowFn() <= programmaticScrollUntil && target === scrollerByRoute.get(routeKey)) {
        return;
      }

      // 若路由尚未完成切换（新会话 DOM 已先于 tick() 挂载并触发初始 scroll），绝不误记
      const curKey = normalizeRouteKey(currentRoute);
      if (curKey && routeKey !== curKey) {
        return;
      }

      if (!isValidConversationScroller(target, targetRoute, false)) return;

      // 若是消息内很矮的辅助滚动盒子（非主列表），避免误覆盖主滚动位置
      const sh = Number(target.scrollHeight) || 0;
      const ch = Number(target.clientHeight) || 0;
      const known = scrollerByRoute.get(routeKey);
      if (known && known !== target && isNodeConnected(known) && containsDescendant(known, target)) {
        return;
      }
      if (ch > 0 && ch < 80 && sh < 200) return;

      scrollerByRoute.set(routeKey, target);
      const snap = captureSnapshotFromScroller(target);
      if (!snap) return;

      if (visitRouteKey === routeKey && snap.scrollTop > 2) {
        visitHadObservedNonZeroScroll = true;
      }
      if (shouldRejectUnintendedTopSnapshot(routeKey, snap)) {
        return;
      }

      lastScrollEventAtByRoute.set(routeKey, nowFn());
      scheduleDebouncedSave(routeKey, target, snap);
    }

    function onUserPointerOrTouch(e) {
      if (!enabled || disposed) return;
      const target = e?.target;
      if (isNodeInsidePlugin(target)) return;

      // 点击左侧历史会话或标签页切换前，趁旧对话 DOM 尚未卸载立刻落盘当前滚动位置
      if (typeof target?.closest === 'function') {
        try {
          if (target.closest(SIDEBAR_NAV_SELECTOR)) {
            const now = nowFn();
            const active = currentRoute || getActiveRoute();
            const activeKey = normalizeRouteKey(active);
            // pointerdown 与兼容 mousedown 成对触发时去重，防止前者取消未完成恢复后后者落盘半加载态
            if (e?.type === 'mousedown' && now - lastSidebarSaveAt < 80) {
              return;
            }
            lastSidebarSaveAt = now;
            if (activeRestore) {
              // 尚未恢复完成就点击侧栏切走：标记该路由在接下来的 onRouteChange 中禁止再做离开保存，保护旧记录
              skipNextLeaveSaveRouteKey = activeRestore.routeKey;
              cancelActiveRestore('sidebar_nav');
              return;
            }
            if (activeKey && saveRouteNow(active)) {
              lastPreNavSave = { routeKey: activeKey, at: now };
            }
            return;
          }
        } catch { }
      }

      // 点击输入框/可编辑区域不视为用户滚动意图，也不应打断正在进行的滚动恢复
      if (isEditableTarget(target)) return;
      if (typeof target?.closest === 'function') {
        try {
          if (target.closest('[data-testid="agent-input-box"]')) return;
        } catch { }
      }

      markUserScrollIntentForActiveRoute();
      if (activeRestore) {
        cancelActiveRestore(`user_${e?.type || 'pointer'}`);
      }
    }

    function onUserWheel(e) {
      if (!enabled || disposed) return;
      if (isNodeInsidePlugin(e?.target)) return;
      if (typeof e?.target?.closest === 'function') {
        try {
          if (e.target.closest('[data-testid="conversation-list-sidebar"], [data-sidebar-scroll-container]')) return;
        } catch { }
      }
      markUserScrollIntentForActiveRoute();
      if (activeRestore) {
        cancelActiveRestore('user_wheel');
      }
    }

    function onUserKeydown(e) {
      if (!enabled || disposed) return;
      if (isNodeInsidePlugin(e?.target)) return;
      const key = String(e?.key || '');
      const isScrollKey = ALWAYS_CANCEL_KEYS.has(key) || (key === ' ' && !isEditableTarget(e?.target));
      if (!isScrollKey) return;
      markUserScrollIntentForActiveRoute();
      if (!activeRestore) return;
      cancelActiveRestore(key === ' ' ? 'user_key_Space' : `user_key_${key}`);
    }

    function onPageLeave() {
      if (!enabled || disposed) return;
      const active = currentRoute || getActiveRoute();
      if (active) saveRouteNow(active);
      flushPending();
    }

    function onVisibilityChange() {
      if (!enabled || disposed) return;
      if (doc?.hidden) {
        onPageLeave();
      }
    }

    function bindListeners() {
      if (listenersBound || disposed) return;
      listenersBound = true;
      try {
        if (doc && typeof doc.addEventListener === 'function') {
          doc.addEventListener('scroll', onDocumentScroll, true);
          doc.addEventListener('wheel', onUserWheel, { capture: true, passive: true });
          doc.addEventListener('pointerdown', onUserPointerOrTouch, { capture: true, passive: true });
          doc.addEventListener('mousedown', onUserPointerOrTouch, { capture: true, passive: true });
          doc.addEventListener('touchstart', onUserPointerOrTouch, { capture: true, passive: true });
          doc.addEventListener('keydown', onUserKeydown, true);
          doc.addEventListener('visibilitychange', onVisibilityChange);
        }
        if (win && typeof win.addEventListener === 'function') {
          win.addEventListener('pagehide', onPageLeave);
          win.addEventListener('beforeunload', onPageLeave);
        }
      } catch { }
    }

    function unbindListeners() {
      if (!listenersBound) return;
      listenersBound = false;
      try {
        if (doc && typeof doc.removeEventListener === 'function') {
          doc.removeEventListener('scroll', onDocumentScroll, true);
          doc.removeEventListener('wheel', onUserWheel, true);
          doc.removeEventListener('pointerdown', onUserPointerOrTouch, true);
          doc.removeEventListener('mousedown', onUserPointerOrTouch, true);
          doc.removeEventListener('touchstart', onUserPointerOrTouch, true);
          doc.removeEventListener('keydown', onUserKeydown, true);
          doc.removeEventListener('visibilitychange', onVisibilityChange);
        }
        if (win && typeof win.removeEventListener === 'function') {
          win.removeEventListener('pagehide', onPageLeave);
          win.removeEventListener('beforeunload', onPageLeave);
        }
      } catch { }
    }

    function onRouteChange(prevRoute, nextRoute, meta = {}) {
      if (disposed) return;
      const prevKey = normalizeRouteKey(prevRoute);
      const nextKey = normalizeRouteKey(nextRoute);
      if (prevKey && prevKey === nextKey && normalizeRouteKey(currentRoute) === nextKey) {
        return;
      }

      if (prevKey) {
        if (activeRestore && activeRestore.routeKey === prevKey) {
          // 尚未恢复完成就切走，保护旧记录不被半加载态覆盖
          cancelActiveRestore('route_left_before_settled');
        } else if (skipNextLeaveSaveRouteKey && skipNextLeaveSaveRouteKey === prevKey) {
          // 侧栏 pointerdown 已取消未完成的恢复任务：跳过离开保存，保护旧记录
          skipNextLeaveSaveRouteKey = '';
          clearDebounceTimer(prevKey);
          pendingLiveByRoute.delete(prevKey);
        } else if (enabled) {
          const now = nowFn();
          const lastScrollAt = lastScrollEventAtByRoute.get(prevKey) || 0;
          const alreadyPreSaved = lastPreNavSave.routeKey === prevKey
            && (now - lastPreNavSave.at) <= 600
            && lastScrollAt <= lastPreNavSave.at
            && !pendingLiveByRoute.has(prevKey);
          if (!alreadyPreSaved) {
            saveRouteNow(prevRoute);
          }
        }
      }

      skipNextLeaveSaveRouteKey = '';
      if (lastPreNavSave.routeKey === prevKey) {
        lastPreNavSave = { routeKey: '', at: 0 };
      }
      // 离开会话后释放旧滚动容器引用，避免持有已卸载 DOM 节点
      if (prevKey && prevKey !== nextKey && !(meta && meta.sameScreenSwitch)) {
        scrollerByRoute.delete(prevKey);
        lastScrollEventAtByRoute.delete(prevKey);
      }

      if (activeRestore) {
        cancelActiveRestore('route_changed');
      }

      currentRoute = nextRoute || null;
      visitRouteKey = nextKey;
      visitEnteredAt = nowFn();
      visitHadUserScrollIntent = false;
      visitHadObservedNonZeroScroll = false;

      if (!enabled || !nextKey) return;

      // Split 同屏双窗格切换焦点时，目标窗格一直挂载在屏幕上，不做强制回跳
      if (meta && meta.sameScreenSwitch) return;

      const record = getRecord(nextRoute, { touch: true });
      if (!record || record.wasAtBottom) return;

      startRestore(nextRoute, record);
    }

    function setEnabled(nextEnabled) {
      const next = Boolean(nextEnabled);
      if (enabled === next) return enabled;
      enabled = next;
      if (!enabled) {
        cancelActiveRestore('disabled');
        clearAllDebounceTimers();
        pendingLiveByRoute.clear();
        scrollerByRoute.clear();
        lastScrollEventAtByRoute.clear();
        unbindListeners();
      } else if (!disposed) {
        bindListeners();
      }
      return enabled;
    }

    function clearRecords() {
      ensureLoaded();
      entriesMap.clear();
      pendingLiveByRoute.clear();
      scrollerByRoute.clear();
      lastScrollEventAtByRoute.clear();
      clearAllDebounceTimers();
      if (storage && typeof storage.removeItem === 'function') {
        try { storage.removeItem(STORAGE_KEY); } catch { }
      } else {
        persistStore();
      }
    }

    function getAllRecords() {
      ensureLoaded();
      const out = {};
      for (const [k, v] of entriesMap.entries()) {
        out[k] = { ...v };
      }
      return out;
    }

    function dispose() {
      if (disposed) return;
      if (enabled) {
        const active = currentRoute || getActiveRoute();
        if (active && !(activeRestore && activeRestore.routeKey === normalizeRouteKey(active))) {
          saveRouteNow(active);
        }
      }
      disposed = true;
      cancelActiveRestore('disposed');
      clearAllDebounceTimers();
      pendingLiveByRoute.clear();
      scrollerByRoute.clear();
      lastScrollEventAtByRoute.clear();
      unbindListeners();
    }

    if (enabled) {
      bindListeners();
    }

    return {
      onRouteChange,
      setEnabled,
      isEnabled: () => enabled,
      captureNow: (routeId = currentRoute || getActiveRoute(), opts = {}) => saveRouteNow(routeId, opts),
      flushPending,
      cancelActiveRestore,
      getRecord,
      getAllRecords,
      clearRecords,
      findConversationRoot,
      findScrollContainer,
      dispose,
      getStateForTest: () => {
        ensureLoaded();
        return {
          enabled,
          disposed,
          listenersBound,
          currentRoute,
          storageKey: STORAGE_KEY,
          storageVersion: STORAGE_VERSION,
          maxEntries: MAX_ENTRIES,
          entryCount: entriesMap.size,
          pendingDebounceCount: debounceTimers.size,
          lastCancelReason,
          lastFinishReason,
          activeRestore: activeRestore ? {
            id: activeRestore.id,
            routeId: activeRestore.routeId,
            routeKey: activeRestore.routeKey,
            appliedCount: activeRestore.appliedCount,
            appliedOnce: activeRestore.appliedOnce,
            lastTargetTop: activeRestore.lastTargetTop,
            anchorMatched: activeRestore.anchorMatched,
            cancelled: activeRestore.cancelled,
            finished: activeRestore.finished
          } : null
        };
      }
    };
  }
