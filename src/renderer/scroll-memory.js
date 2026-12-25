  // =========================================================================
  // 历史会话阅读位置记忆与自动恢复 (Project 19 · Scroll Position Memory)
  // 独立纯前端模块：零耦合计价/采集/热力图，随时可独立开关或摘除
  // =========================================================================

  function createScrollPositionMemoryController(options = {}) {
    const STORAGE_KEY = typeof options.storageKey === 'string' && options.storageKey
      ? options.storageKey
      : 'ag_scroll_position_memory_v1';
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
      '[role="dialog"]',
      '.settings-modal-container',
      '[data-testid="conversation-row-sidebar"]',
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

    const MESSAGE_NODE_SELECTOR = [
      '[data-markdown-block-index]',
      '[data-markdown-root]',
      '[data-testid="user-message-content"]',
      '[data-testid="user-message"]',
      '[data-testid="user-input"]',
      '[data-testid="chat-message-user"]',
      '[data-message-id]',
      '[data-turn-index]',
      '[data-bubble-side]',
      '[data-testid="cascade-system-message-toolbar"]'
    ].join(', ');

    const ANCHOR_NODE_SELECTOR = [
      '[data-markdown-block-index]',
      '[data-markdown-root]',
      '[data-testid="user-message-content"]',
      '[data-testid="user-message"]',
      '[data-testid="user-input"]',
      '[data-testid="chat-message-user"]',
      '[data-message-id]',
      '[data-turn-index]',
      '[data-bubble-side]'
    ].join(', ');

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

    const entriesMap = new Map();
    const debounceTimers = new Map();
    const pendingLiveByRoute = new Map();
    const scrollerByRoute = new Map();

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
        const rawEntries = (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object')
          ? parsed.entries
          : (parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null);
        if (!rawEntries) return;
        const now = nowFn();
        const items = [];
        for (const [k, v] of Object.entries(rawEntries)) {
          const nk = normalizeRouteKey(k);
          if (!nk) continue;
          const clean = sanitizeRecord(v, now);
          if (clean) items.push([nk, clean]);
        }
        items.sort((a, b) => (a[1].updatedAt - b[1].updatedAt));
        const startIdx = items.length > MAX_ENTRIES ? items.length - MAX_ENTRIES : 0;
        for (let i = startIdx; i < items.length; i++) {
          entriesMap.set(items[i][0], items[i][1]);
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
        return JSON.stringify({ version: 1, entries });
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
      const ov = readOverflowY(node);
      if (ov === 'auto' || ov === 'scroll' || ov === 'overlay') return true;
      if (typeof node.hasAttribute === 'function' && node.hasAttribute('data-radix-scroll-area-viewport')) return true;
      const cls = typeof node.className === 'string'
        ? node.className
        : (typeof node.getAttribute === 'function' ? String(node.getAttribute('class') || '') : '');
      if (/\boverflow-y-(auto|scroll|overlay)\b|\boverflow-(auto|scroll)\b/.test(cls)) return true;
      const testId = typeof node.getAttribute === 'function' ? String(node.getAttribute('data-testid') || '') : '';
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
        const dtid = typeof cur.getAttribute === 'function' ? String(cur.getAttribute('data-testid') || '') : '';
        if (dtid === 'conversation-row-sidebar') return null;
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
          const dtid = typeof n.getAttribute === 'function' ? String(n.getAttribute('data-testid') || '') : '';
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

        // 5. 兜底回退：若宿主版本变更移除了 data-testid="conversation-view"，从真实消息节点反推会话容器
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

    function isValidConversationScroller(el, routeId, strict = false) {
      if (!el || !isNodeConnected(el) || isNodeExcluded(el)) return false;
      if (el === doc?.body || el === doc?.documentElement) return false;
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
          if (sh > ch + 2 || hasExplicitScrollMarker(cached)) {
            return cached;
          }
        } else {
          scrollerByRoute.delete(key);
        }
      }

      const root = convRoot || findConversationRoot(routeId, { strict });
      if (!root) return null;

      // 策略 A：自底向上，从真实消息节点反推最近的共同滚动祖先（避免误命中代码块 <pre> 等内部滚动区）
      const msgNodes = queryAllSafe(root, MESSAGE_NODE_SELECTOR).filter(n => n && !isNodeExcluded(n));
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
            if (!isNodeExcluded(cur) && isScrollableY(cur)) {
              // 若走到 root 外层，仅允许直接包裹单会话视图的父滚动容器
              if (containsDescendant(root, cur) || (containsDescendant(cur, root) && queryAllSafe(cur, '[data-testid="conversation-view"]').length <= 1)) {
                candidateSet.add(cur);
              }
            }
            if (cur === root) {
              // 也检查 root.parentElement 作为单层外包滚动壳的兜底，之后停止
              const parent = root.parentElement;
              if (parent && parent !== doc?.body && parent !== doc?.documentElement && !isNodeExcluded(parent) && isScrollableY(parent)) {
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
          const score = contained * 10000
            + (sh > ch + 2 ? 2000 : 0)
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

      // 策略 B：消息尚未挂载（切会话异步渲染初期）时自顶向下扫描对话视图内主滚动容器
      const nodes = walkDescendants(root, 400);
      let best = null;
      let bestScore = -1;
      for (const n of nodes) {
        if (!n || isNodeExcluded(n) || !isScrollableY(n)) continue;
        const sh = Number(n.scrollHeight) || 0;
        const ch = Number(n.clientHeight) || 0;
        const explicit = hasExplicitScrollMarker(n);
        const score = (sh > ch + 2 ? 2000 : 0)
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
      // 剔除插件自身注入的 .ag-cm-turn-footer 统计徽标文本，防止锚点污染
      if (typeof node.querySelectorAll === 'function') {
        try {
          const footers = node.querySelectorAll('.ag-cm-turn-footer');
          if (footers && footers.length) {
            for (let i = 0; i < footers.length; i++) {
              const ft = String(footers[i]?.textContent || '');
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

    function collectAnchorCandidates(scroller) {
      if (!scroller) return [];
      const matched = queryAllSafe(scroller, ANCHOR_NODE_SELECTOR)
        .filter(n => n && n !== scroller && !isNodeExcluded(n) && !n.classList?.contains?.('ag-cm-turn-footer'));
      if (matched.length > 0) return matched;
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
        const text = getCleanNodeText(node);
        if (text.length < ANCHOR_TEXT_MIN_LEN) continue;

        // 优先命中跨越或紧贴视口顶边（relTop <= 48）的元素；同样贴顶时优先更细粒度块（高度更小，如单个 markdown block）
        const straddlesTop = geom.relTop <= 12 && geom.relBottom > 4;
        const distFromTop = Math.abs(geom.relTop);
        const heightPenalty = Math.min(geom.height, 4000) * 0.04;
        const blockBonus = (typeof node.hasAttribute === 'function' && node.hasAttribute('data-markdown-block-index')) ? -25 : 0;
        const rank = (straddlesTop ? 0 : 1000) + distFromTop + heightPenalty + blockBonus;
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
        const candidateTop = Math.max(0, Math.round(geom.contentTop - (Number(record.anchorOffset) || 0)));
        const proximity = Math.abs(candidateTop - (Number(record.scrollTop) || 0));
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

    function saveRouteNow(routeId, { allowDomRead = true } = {}) {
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
        if (snap) upsertRecord(routeKey, snap);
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

      if (contentReached && aligned && !task.settleTimer) {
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
      const now = nowFn();
      const task = {
        id: ++restoreSeq,
        routeId,
        routeKey: normalizeRouteKey(routeId),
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
            if (!(e?.type === 'mousedown' && now - lastSidebarSaveAt < 50)) {
              lastSidebarSaveAt = now;
              const active = currentRoute || getActiveRoute();
              if (active && !(activeRestore && activeRestore.routeKey === normalizeRouteKey(active))) {
                saveRouteNow(active);
              }
            }
            if (activeRestore) cancelActiveRestore('sidebar_nav');
            return;
          }
        } catch { }
      }

      if (activeRestore) {
        cancelActiveRestore(`user_${e?.type || 'pointer'}`);
      }
    }

    function onUserWheel(e) {
      if (!enabled || disposed || !activeRestore) return;
      if (isNodeInsidePlugin(e?.target)) return;
      cancelActiveRestore('user_wheel');
    }

    function onUserKeydown(e) {
      if (!enabled || disposed || !activeRestore) return;
      if (isNodeInsidePlugin(e?.target)) return;
      const key = String(e?.key || '');
      if (ALWAYS_CANCEL_KEYS.has(key)) {
        cancelActiveRestore(`user_key_${key}`);
        return;
      }
      if (key === ' ' && !isEditableTarget(e?.target)) {
        cancelActiveRestore('user_key_Space');
      }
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
        } else if (enabled) {
          saveRouteNow(prevRoute);
        }
      }

      if (activeRestore) {
        cancelActiveRestore('route_changed');
      }

      currentRoute = nextRoute || null;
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
      unbindListeners();
    }

    if (enabled) {
      bindListeners();
    }

    return {
      onRouteChange,
      setEnabled,
      isEnabled: () => enabled,
      captureNow: (routeId = currentRoute || getActiveRoute()) => saveRouteNow(routeId),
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
