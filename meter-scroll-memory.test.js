'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const core = require('./meter-core');

const SCROLL_MEMORY_SRC = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'scroll-memory.js'), 'utf8');

function loadScrollMemoryFactory() {
  const ctx = {
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Math,
    Date,
    JSON,
    Infinity,
    isNaN,
    parseInt,
    parseFloat
  };
  vm.createContext(ctx);
  vm.runInContext(`${SCROLL_MEMORY_SRC}\nthis.createScrollPositionMemoryController = createScrollPositionMemoryController;`, ctx);
  return ctx.createScrollPositionMemoryController;
}

const createScrollPositionMemoryController = loadScrollMemoryFactory();

function createFakeClock(startMs = 1_700_000_000_000) {
  let now = startMs;
  let nextId = 1;
  const timers = new Map();

  function setTimeoutFn(fn, delay = 0) {
    const id = nextId++;
    timers.set(id, { id, fn, at: now + Math.max(0, Number(delay) || 0), interval: null });
    return id;
  }
  function clearTimeoutFn(id) {
    timers.delete(id);
  }
  function setIntervalFn(fn, delay = 16) {
    const id = nextId++;
    const ms = Math.max(1, Number(delay) || 16);
    timers.set(id, { id, fn, at: now + ms, interval: ms });
    return id;
  }
  function clearIntervalFn(id) {
    timers.delete(id);
  }
  function advance(ms) {
    const target = now + Math.max(0, Number(ms) || 0);
    while (true) {
      let earliest = null;
      for (const t of timers.values()) {
        if (t.at <= target && (!earliest || t.at < earliest.at || (t.at === earliest.at && t.id < earliest.id))) {
          earliest = t;
        }
      }
      if (!earliest) break;
      now = earliest.at;
      if (earliest.interval !== null) {
        earliest.at = now + earliest.interval;
      } else {
        timers.delete(earliest.id);
      }
      earliest.fn();
    }
    now = target;
  }

  return {
    now: () => now,
    setTimeout: setTimeoutFn,
    clearTimeout: clearTimeoutFn,
    setInterval: setIntervalFn,
    clearInterval: clearIntervalFn,
    advance,
    activeTimerCount: () => timers.size
  };
}

function createFakeStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  let setCalls = 0;
  return {
    get setCalls() { return setCalls; },
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { setCalls++; store.set(k, String(v)); },
    removeItem(k) { store.delete(k); },
    dump: () => Object.fromEntries(store.entries())
  };
}

function matchesSimpleSelector(el, rawSel) {
  if (!el || !rawSel) return false;
  const parts = rawSel.split(',').map(s => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part === '*') return true;
    // 处理组合属性/标签/id/class 简单选择器，例如 [data-testid="conversation-view"][data-cascade-id]
    let ok = true;
    let rest = part;
    const tagMatch = rest.match(/^([a-zA-Z0-9_-]+)/);
    if (tagMatch) {
      if (String(el.tagName || '').toUpperCase() !== tagMatch[1].toUpperCase()) ok = false;
      rest = rest.slice(tagMatch[0].length);
    }
    while (ok && rest.length > 0) {
      if (rest[0] === '#') {
        const m = rest.match(/^#([a-zA-Z0-9_-]+)/);
        if (!m || el.id !== m[1]) { ok = false; break; }
        rest = rest.slice(m[0].length);
      } else if (rest[0] === '.') {
        const m = rest.match(/^\.([a-zA-Z0-9_-]+)/);
        if (!m || !el.classList.contains(m[1])) { ok = false; break; }
        rest = rest.slice(m[0].length);
      } else if (rest[0] === '[') {
        const m = rest.match(/^\[([a-zA-Z0-9_-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/);
        if (!m) { ok = false; break; }
        const attrName = m[1];
        const expected = m[2] ?? m[3] ?? m[4];
        const has = el.hasAttribute(attrName);
        if (expected === undefined) {
          if (!has) ok = false;
        } else {
          if (!has || el.getAttribute(attrName) !== expected) ok = false;
        }
        rest = rest.slice(m[0].length);
      } else {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function createFakeDom() {
  const docListeners = new Map();
  const winListeners = new Map();
  const observers = [];

  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = false;
      this.target = null;
      observers.push(this);
    }
    observe(target) {
      this.connected = true;
      this.target = target;
    }
    disconnect() {
      this.connected = false;
    }
    trigger(mutations = [{ type: 'childList', target: this.target }]) {
      if (this.connected) this.cb(mutations);
    }
  }

  function makeEl(tag = 'DIV', opts = {}) {
    const attrs = new Map();
    const classes = new Set(String(opts.className || '').split(/\s+/).filter(Boolean));
    const el = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      parentElement: null,
      children: [],
      style: { ...(opts.style || {}) },
      scrollTop: opts.scrollTop ?? 0,
      scrollHeight: opts.scrollHeight ?? 0,
      clientHeight: opts.clientHeight ?? 0,
      offsetTop: opts.offsetTop ?? 0,
      offsetHeight: opts.offsetHeight ?? 0,
      textContent: opts.textContent ?? '',
      hidden: false,
      isContentEditable: Boolean(opts.isContentEditable),
      get isConnected() {
        let cur = this;
        while (cur) {
          if (cur === doc.body || cur === doc.documentElement) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); },
      get className() { return Array.from(classes).join(' '); },
      set className(v) {
        classes.clear();
        for (const c of String(v || '').split(/\s+/).filter(Boolean)) classes.add(c);
      },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(child) {
        if (!child) return child;
        if (child.parentElement) child.parentElement.removeChild(child);
        child.parentElement = this;
        this.children.push(child);
        return child;
      },
      removeChild(child) {
        const idx = this.children.indexOf(child);
        if (idx >= 0) {
          this.children.splice(idx, 1);
          child.parentElement = null;
        }
      },
      remove() {
        if (this.parentElement) this.parentElement.removeChild(this);
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === this) return true;
          cur = cur.parentElement;
        }
        return false;
      },
      matches(sel) {
        return matchesSimpleSelector(this, sel);
      },
      closest(sel) {
        let cur = this;
        while (cur) {
          if (matchesSimpleSelector(cur, sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (matchesSimpleSelector(child, sel)) out.push(child);
            walk(child);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) {
        return this.querySelectorAll(sel)[0] || null;
      },
      getBoundingClientRect() {
        // 以 scroller 顶边在 y=100 处的真实视口几何推导消息元素位置
        if (this._isScroller) {
          return { top: 100, bottom: 100 + this.clientHeight, height: this.clientHeight };
        }
        let sc = this.parentElement;
        while (sc && !sc._isScroller) sc = sc.parentElement;
        const scScrollTop = sc ? sc.scrollTop : 0;
        const top = 100 + this.offsetTop - scScrollTop;
        return { top, bottom: top + this.offsetHeight, height: this.offsetHeight };
      }
    };
    if (opts.id) el.id = opts.id;
    if (opts.attrs) {
      for (const [k, v] of Object.entries(opts.attrs)) el.setAttribute(k, v);
    }
    if (opts.isScroller) el._isScroller = true;
    return el;
  }

  const doc = {
    hidden: false,
    body: null,
    documentElement: null,
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn);
    },
    dispatch(type, event = {}) {
      const fns = Array.from(docListeners.get(type) || []);
      for (const fn of fns) fn({ type, ...event });
    },
    contains(target) {
      return Boolean(doc.body?.contains(target));
    },
    querySelectorAll(sel) {
      return doc.body ? doc.body.querySelectorAll(sel) : [];
    },
    querySelector(sel) {
      return doc.body ? doc.body.querySelector(sel) : null;
    }
  };
  doc.documentElement = makeEl('HTML');
  doc.body = makeEl('BODY');
  doc.documentElement.appendChild(doc.body);

  const win = {
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    dispatch(type, event = {}) {
      const fns = Array.from(winListeners.get(type) || []);
      for (const fn of fns) fn({ type, ...event });
    },
    getComputedStyle(node) {
      const cls = node?.className || '';
      const ov = node?.style?.overflowY
        || (/\boverflow-y-auto\b/.test(cls) ? 'auto' : (/\boverflow-y-hidden\b/.test(cls) ? 'hidden' : 'visible'));
      return { overflowY: ov, overflow: node?.style?.overflow || ov };
    }
  };

  function mountConversation(routeId, { scrollTop = 0, scrollHeight = 3000, clientHeight = 600, messages = [] } = {}) {
    const view = makeEl('DIV', {
      attrs: { 'data-testid': 'conversation-view', 'data-cascade-id': routeId },
      style: { overflowY: 'hidden' }
    });
    const scroller = makeEl('DIV', {
      className: 'flex-1 overflow-y-auto',
      scrollTop,
      scrollHeight,
      clientHeight,
      isScroller: true
    });
    const list = makeEl('DIV', { className: 'message-list' });
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      const msgEl = makeEl('DIV', {
        attrs: { 'data-markdown-block-index': String(i), 'data-turn-index': String(m.turnIndex ?? i) },
        offsetTop: m.offsetTop,
        offsetHeight: m.offsetHeight ?? 120,
        textContent: m.text
      });
      list.appendChild(msgEl);
    }
    scroller.appendChild(list);
    view.appendChild(scroller);
    // 放入输入框与代码块，验证选择器不会被这些无关滚动容器误导
    const composer = makeEl('DIV', { className: 'surface-composer' });
    const textarea = makeEl('TEXTAREA', { style: { overflowY: 'auto' }, scrollHeight: 400, clientHeight: 80 });
    composer.appendChild(textarea);
    view.appendChild(composer);
    doc.body.appendChild(view);
    return { view, scroller, list, composer, textarea };
  }

  return { doc, win, makeEl, mountConversation, FakeMutationObserver, observers, docListeners, winListeners };
}

test('防抖保存 (150ms) + 离开会话瞬间立刻保存，不丢最后一次滚动位置', () => {
  const clock = createFakeClock();
  const storage = createFakeStorage();
  const dom = createFakeDom();
  const routeA = '11111111-1111-4111-8111-111111111111';
  const routeB = '22222222-2222-4222-8222-222222222222';

  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver,
    debounceMs: 150
  });

  const convA = dom.mountConversation(routeA, {
    scrollTop: 0,
    scrollHeight: 3600,
    clientHeight: 600,
    messages: [
      { offsetTop: 0, offsetHeight: 200, text: '第一条用户提问内容' },
      { offsetTop: 900, offsetHeight: 220, text: '核心锚点段落：历史阅读位置验证' },
      { offsetTop: 2200, offsetHeight: 200, text: '末尾较新的助手回复' }
    ]
  });

  ctrl.onRouteChange(null, routeA);

  // 连续高频滚动：100ms 内不应频繁写入 localStorage
  convA.scroller.scrollTop = 400;
  dom.doc.dispatch('scroll', { target: convA.scroller });
  clock.advance(50);
  convA.scroller.scrollTop = 920;
  dom.doc.dispatch('scroll', { target: convA.scroller });
  clock.advance(100);
  assert.equal(storage.setCalls, 0, '防抖未满 150ms 时不得落盘');

  clock.advance(60);
  assert.equal(storage.setCalls, 1, '防抖 150ms 到期后应仅落盘一次');
  const savedAfterDebounce = ctrl.getRecord(routeA);
  assert.equal(savedAfterDebounce.scrollTop, 920);
  assert.equal(savedAfterDebounce.scrollHeight, 3600);
  assert.equal(savedAfterDebounce.wasAtBottom, false);
  assert.equal(savedAfterDebounce.anchorText, '核心锚点段落：历史阅读位置验证');
  assert.equal(savedAfterDebounce.anchorOffset, -20);
  assert.ok(savedAfterDebounce.updatedAt > 0);

  // 再次滚动后仅隔 30ms 就切换离开（且模拟宿主先卸载旧 DOM）：必须立刻刷盘保留最新位置
  convA.scroller.scrollTop = 1480;
  dom.doc.dispatch('scroll', { target: convA.scroller });
  clock.advance(30);
  assert.equal(storage.setCalls, 1, '30ms 时防抖尚未触发');

  convA.view.remove();
  ctrl.onRouteChange(routeA, routeB);
  assert.equal(storage.setCalls, 2, '离开会话瞬间必须立刻持久化，不得丢弃未到防抖点的最新位置');
  assert.equal(ctrl.getRecord(routeA).scrollTop, 1480);

  // 模拟无待落盘滚动、且离开瞬间 React 已先清空消息高度坍缩为空壳：绝不得覆盖已有有效记录
  const convACollapsed = dom.mountConversation(routeA, { scrollTop: 0, scrollHeight: 600, clientHeight: 600 });
  ctrl.onRouteChange(routeB, routeA);
  ctrl.cancelActiveRestore('simulate_already_settled');
  ctrl.onRouteChange(routeA, routeB);
  assert.equal(ctrl.getRecord(routeA).scrollTop, 1480, '卸载坍缩空壳不得覆盖已保存的阅读位置');
  convACollapsed.view.remove();

  ctrl.dispose();
});

test('LRU 上限控制（默认 200 条 & 访问刷新顺序）：超出自动淘汰最久未用会话', () => {
  const clock = createFakeClock();
  const storage = createFakeStorage();
  const dom = createFakeDom();

  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver,
    maxEntries: 200
  });

  // 写入 200 条历史记录
  for (let i = 1; i <= 200; i++) {
    const id = `conv-${String(i).padStart(3, '0')}`;
    const c = dom.mountConversation(id, { scrollTop: 300 + i, scrollHeight: 3000, clientHeight: 600 });
    ctrl.onRouteChange(i === 1 ? null : `conv-${String(i - 1).padStart(3, '0')}`, id);
    clock.advance(10);
    ctrl.captureNow(id);
    c.view.remove();
  }
  assert.equal(ctrl.getStateForTest().entryCount, 200);

  // 重新访问最老的 conv-001，刷新其 LRU 活跃时间
  clock.advance(50);
  assert.ok(ctrl.getRecord('conv-001', { touch: true }), 'conv-001 应存在并被 touch 刷新');

  // 再新增 5 个新会话（201..205），总量保持 200，conv-001 应幸存，conv-002..006 应被淘汰
  for (let i = 201; i <= 205; i++) {
    const id = `conv-${String(i).padStart(3, '0')}`;
    const c = dom.mountConversation(id, { scrollTop: 500 + i, scrollHeight: 3000, clientHeight: 600 });
    clock.advance(10);
    ctrl.captureNow(id);
    c.view.remove();
  }

  assert.equal(ctrl.getStateForTest().entryCount, 200, 'LRU 必须严格限制在 200 条以内');
  assert.ok(ctrl.getRecord('conv-001'), '被重新访问的 conv-001 不应被淘汰');
  for (let evicted = 2; evicted <= 6; evicted++) {
    assert.equal(ctrl.getRecord(`conv-${String(evicted).padStart(3, '0')}`), null, `最久未用的 conv-00${evicted} 必须被淘汰`);
  }
  assert.ok(ctrl.getRecord('conv-007'), '第 7 条之后的新会话应保留');
  assert.ok(ctrl.getRecord('conv-205'), '最新会话应保留');

  // 重新创建控制器从 localStorage 读回，验证持久化完整性
  const ctrlReloaded = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver,
    maxEntries: 200
  });
  assert.equal(ctrlReloaded.getStateForTest().entryCount, 200);
  assert.ok(ctrlReloaded.getRecord('conv-001'));
  assert.equal(ctrlReloaded.getRecord('conv-002'), null);

  ctrl.dispose();
  ctrlReloaded.dispose();
});

test('在底部不打扰 (距底部 <= 40px 记为 wasAtBottom=true)，切回不干扰流式输出；距底部 > 40px 或顶部 0px 则正常恢复', () => {
  const clock = createFakeClock();
  const storage = createFakeStorage();
  const dom = createFakeDom();
  const routeBottom = 'aaaa1111-1111-4111-8111-111111111111';
  const routeTop = 'bbbb2222-2222-4222-8222-222222222222';
  const routeOther = 'cccc3333-3333-4333-8333-333333333333';

  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver
  });

  // 1. 离开时距底部 35px (<= 40px) -> wasAtBottom = true
  const convBottom = dom.mountConversation(routeBottom, {
    scrollTop: 2365, // 3000 - 2365 - 600 = 35 <= 40
    scrollHeight: 3000,
    clientHeight: 600
  });
  ctrl.onRouteChange(null, routeBottom);
  ctrl.onRouteChange(routeBottom, routeOther);
  assert.equal(ctrl.getRecord(routeBottom).wasAtBottom, true);
  convBottom.view.remove();

  // 切回 routeBottom 且流式输出导致高度涨到 3400、宿主停在底部 2800 -> 不得发起恢复、不得回拉
  const convBottomBack = dom.mountConversation(routeBottom, {
    scrollTop: 2800,
    scrollHeight: 3400,
    clientHeight: 600
  });
  ctrl.onRouteChange(routeOther, routeBottom);
  clock.advance(500);
  assert.equal(ctrl.getStateForTest().activeRestore, null, 'wasAtBottom=true 时不得启动恢复任务');
  assert.equal(convBottomBack.scroller.scrollTop, 2800, '必须保持底部，不干扰流式输出');
  convBottomBack.view.remove();

  // 2a. 未经用户滚动的初始挂载态 scrollTop = 0（长会话尚未完成宿主自动滚到底）绝不可污染为“停在顶部 0”
  const convMountZero = dom.mountConversation(routeTop, {
    scrollTop: 0,
    scrollHeight: 3000,
    clientHeight: 600
  });
  ctrl.onRouteChange(routeBottom, routeTop);
  ctrl.onRouteChange(routeTop, routeOther);
  assert.equal(ctrl.getRecord(routeTop), null, '未经用户滚动的初始挂载 scrollTop=0 不得落盘污染历史记录');
  convMountZero.view.remove();

  // 2b. 用户主动滚回长会话顶部（如滚轮/Home 键）-> wasAtBottom = false，切回必须从宿主拉回顶部 0
  const convTop = dom.mountConversation(routeTop, {
    scrollTop: 0,
    scrollHeight: 3000,
    clientHeight: 600
  });
  ctrl.onRouteChange(routeOther, routeTop);
  dom.doc.dispatch('wheel', { target: convTop.scroller, deltaY: -120 });
  dom.doc.dispatch('scroll', { target: convTop.scroller });
  ctrl.onRouteChange(routeTop, routeOther);
  assert.equal(ctrl.getRecord(routeTop).wasAtBottom, false);
  assert.equal(ctrl.getRecord(routeTop).scrollTop, 0);
  convTop.view.remove();

  const convTopBack = dom.mountConversation(routeTop, {
    scrollTop: 2400, // 宿主强行拉到底部
    scrollHeight: 3000,
    clientHeight: 600
  });
  ctrl.onRouteChange(routeOther, routeTop);
  assert.equal(convTopBack.scroller.scrollTop, 0, '用户主动停在长会话顶部离开时，切回必须恢复到顶部 0');

  ctrl.dispose();
});

test('Antigravity v2.43.1 真实 DOM 拓扑：conversation-view(overflow-y-auto, 891px) + conversation-navigator([data-turn-index]) 绝不抢占 autoscroll-viewport', () => {
  const clock = createFakeClock();
  const storage = createFakeStorage();
  const dom = createFakeDom();
  const routeA = '99998f16-f7ee-4de2-8171-b8217b852ad7';
  const routeB = '1b6fd0f3-540e-4377-aeeb-4450377e06bf';

  function mountRealAntigravityView(routeId, { includeViewport = true, scrollTop = 0, scrollHeight = 7536, clientHeight = 793, overflowAnchor = 'auto' } = {}) {
    // 复刻实测 Antigravity v2.43.1 DOM：外层 conversation-view 自身带 overflow-y-auto 且 891x891 永不滚动
    const view = dom.makeEl('DIV', {
      className: 'w-full flex h-full min-h-0 flex-col items-center relative isolate outline-none overflow-y-auto',
      attrs: { 'data-testid': 'conversation-view', 'data-cascade-id': routeId },
      scrollTop: 0,
      scrollHeight: 891,
      clientHeight: 891
    });
    // 左侧浮动轮次导航点：17 个携带 data-turn-index 的按钮，位于 autoscroll-viewport 之外！
    const navWrap = dom.makeEl('DIV', { attrs: { 'data-testid': 'conversation-navigator' } });
    for (let i = 0; i < 17; i++) {
      navWrap.appendChild(dom.makeEl('BUTTON', {
        attrs: { 'data-testid': 'conversation-navigator-turn', 'data-turn-index': String(i) }
      }));
    }
    view.appendChild(navWrap);

    let viewport = null;
    let mdRoot = null;
    if (includeViewport) {
      const overlayHost = dom.makeEl('DIV', { attrs: { 'data-autoscroll-overlay-host': 'true' } });
      viewport = dom.makeEl('DIV', {
        className: 'h-full overflow-y-auto overscroll-y-none min-h-0 w-full scrollbar-hide pl-4',
        attrs: { 'data-testid': 'autoscroll-viewport' },
        style: { overflowY: 'auto', overflowAnchor },
        scrollTop,
        scrollHeight,
        clientHeight,
        isScroller: true
      });
      const qroot = dom.makeEl('DIV', { attrs: { 'data-quotable-root': 'true' } });
      const userMsg = dom.makeEl('DIV', {
        attrs: { 'data-testid': 'user-message' },
        offsetTop: 1,
        offsetHeight: 200,
        textContent: '您说请分析为什么切回历史会话时滚到了最顶部'
      });
      userMsg.appendChild(dom.makeEl('SPAN', { className: 'sr-only', textContent: '您说' }));
      userMsg.appendChild(dom.makeEl('DIV', {
        attrs: { 'data-testid': 'user-message-content' },
        offsetTop: 34,
        offsetHeight: 126,
        textContent: '请分析为什么切回历史会话时滚到了最顶部'
      }));
      qroot.appendChild(userMsg);

      const agentResp = dom.makeEl('DIV', {
        attrs: { 'data-testid': 'agent-response' },
        offsetTop: 220,
        offsetHeight: 3400
      });
      mdRoot = dom.makeEl('DIV', {
        attrs: { 'data-markdown-root': '' },
        offsetTop: 240,
        offsetHeight: 3300,
        textContent: '第一段总览 第二段核心根因定位：外层外壳误匹配与细粒度段落锚点 第三段收尾结论'
      });
      mdRoot.appendChild(dom.makeEl('P', {
        offsetTop: 240,
        offsetHeight: 80,
        textContent: '第一段总览：这里只是开场背景描述信息'
      }));
      mdRoot.appendChild(dom.makeEl('H3', {
        offsetTop: 1620,
        offsetHeight: 28,
        textContent: '第二段核心根因定位：外层外壳误匹配与细粒度段落锚点'
      }));
      const ul = dom.makeEl('UL', { offsetTop: 1660, offsetHeight: 200 });
      ul.appendChild(dom.makeEl('LI', {
        offsetTop: 1660,
        offsetHeight: 90,
        textContent: '列表细粒度锚点：验证不会退化为整块 3300px markdown-root 负偏移'
      }));
      mdRoot.appendChild(ul);
      agentResp.appendChild(mdRoot);
      qroot.appendChild(agentResp);
      viewport.appendChild(qroot);
      overlayHost.appendChild(viewport);
      view.appendChild(overlayHost);
    }
    dom.doc.body.appendChild(view);
    return { view, viewport, mdRoot, navWrap };
  }

  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver,
    maxRestoreWindowMs: 1500,
    restoreSettleMs: 300,
    restoreRetryIntervalMs: 80
  });

  // 1. 挂载真实结构并停留在中间 1639px，必须精准命中 autoscroll-viewport 且拾取细粒度 H3/LI 锚点
  const liveA = mountRealAntigravityView(routeA, { scrollTop: 1639, scrollHeight: 7536, clientHeight: 793 });
  assert.equal(ctrl.findScrollContainer(routeA), liveA.viewport, '必须命中 autoscroll-viewport，绝不能命中 conversation-view');
  ctrl.onRouteChange(null, routeA);
  ctrl.onRouteChange(routeA, routeB);
  const recA = ctrl.getRecord(routeA);
  assert.ok(recA, '离开时必须保存 routeA');
  assert.equal(recA.scrollTop, 1639);
  assert.equal(recA.scrollHeight, 7536, 'scrollHeight 必须是 autoscroll-viewport 高度而非外壳 891px');
  assert.equal(recA.wasAtBottom, false);
  assert.equal(recA.anchorText, '第二段核心根因定位：外层外壳误匹配与细粒度段落锚点', '必须拾取细粒度可见标题/段落而非整块 3300px wrapper');
  assert.equal(recA.anchorOffset, -19);
  liveA.view.remove();

  // 2. 切回 routeA：初始处于加载态（仅有 conversation-view 外壳，尚无 autoscroll-viewport）
  const loadingA = mountRealAntigravityView(routeA, { includeViewport: false });
  assert.equal(ctrl.findScrollContainer(routeA), null, '加载态尚无 autoscroll-viewport 时必须返回 null 等待，绝不可命中外壳 891px');
  ctrl.onRouteChange(routeB, routeA);
  assert.ok(ctrl.getStateForTest().activeRestore, '加载态应保持恢复任务等待 viewport 挂载');

  // 120ms 后 React 挂载 autoscroll-viewport，且宿主 AutoScroll (YO) 处于 overflowAnchor='none' 自动跟随底部状态
  clock.advance(120);
  loadingA.view.remove();
  const mountedA = mountRealAntigravityView(routeA, {
    includeViewport: true,
    scrollTop: 6743, // 宿主初始拉到底部
    scrollHeight: 7536,
    clientHeight: 793,
    overflowAnchor: 'none'
  });
  for (const ob of dom.observers) ob.trigger([{ type: 'childList', target: dom.doc.body }]);
  clock.advance(20);
  assert.equal(mountedA.viewport.scrollTop, 1639, 'autoscroll-viewport 挂载后必须立即精准恢复到 1639');
  assert.equal(ctrl.getStateForTest().activeRestore.anchorMatched, true);

  // 超过 300ms 稳定窗但宿主 overflowAnchor 仍为 'none'：不得提前解除守卫，宿主延迟拉回底部时仍能立即反制
  clock.advance(350);
  assert.ok(ctrl.getStateForTest().activeRestore, '宿主仍处于 overflowAnchor=none 跟随态时不得过早结束守卫');
  mountedA.viewport.scrollTop = 6743;
  dom.doc.dispatch('scroll', { target: mountedA.viewport });
  assert.equal(mountedA.viewport.scrollTop, 1639, '延迟反拉回底部必须立即反制回 1639');

  // 宿主退出自动跟随（overflowAnchor 恢复 'auto'），等待 300ms 稳定窗优雅收尾
  mountedA.viewport.style.overflowAnchor = 'auto';
  clock.advance(450);
  assert.equal(ctrl.getStateForTest().activeRestore, null);
  assert.equal(ctrl.getStateForTest().lastFinishReason, 'settled');
  mountedA.view.remove();

  ctrl.dispose();
});

test('旧版 v1 污染记录自动清洗 + 侧栏点击取消未完成恢复时不覆盖旧记录 + 锚点防误跳回 0 保护', () => {
  const clock = createFakeClock();
  const routePoisoned = '69201ee4-a664-49da-a234-469aea4015ce';
  const routeValid = '0135bbbc-76b4-479e-8599-5f37cc47fa87';
  const routeBottom = 'baf0cc8a-feb8-4f81-b907-9f00e16aa61a';
  const routeOther = '29f4f7f6-543c-4991-81a7-8ce88722681a';

  // 1. 预埋旧版 v1 数据：含被误写的 scrollTop=0/wasAtBottom=false 污染条目，以及正常中间/底部条目
  const storage = createFakeStorage({
    ag_scroll_position_memory_v1: JSON.stringify({
      version: 1,
      entries: {
        [routePoisoned]: { scrollTop: 0, scrollHeight: 1664, anchorText: '您说请先阅读...', anchorOffset: 1, wasAtBottom: false, updatedAt: 1000 },
        [routeValid]: { scrollTop: 4500, scrollHeight: 7532, anchorText: '总结', anchorOffset: 200, wasAtBottom: false, updatedAt: 2000 },
        [routeBottom]: { scrollTop: 4031, scrollHeight: 4824, anchorText: '末尾回复', anchorOffset: -20, wasAtBottom: true, updatedAt: 3000 }
      }
    })
  });
  const dom = createFakeDom();
  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver
  });

  // 迁移后：污染条目必须被清洗，有效中间条目与底部条目完整保留
  assert.equal(ctrl.getRecord(routePoisoned), null, '旧版 v1 scrollTop=0 & wasAtBottom=false 污染记录必须被自动清洗');
  assert.equal(ctrl.getRecord(routeValid).scrollTop, 4500);
  assert.equal(ctrl.getRecord(routeBottom).wasAtBottom, true);

  // 2. 锚点防误跳回顶部保护：routeValid 的锚点是短词“总结”且在顶部 offsetTop=20 处也出现过（20 - 200 < 0 会截成 0）
  const convValid = dom.mountConversation(routeValid, {
    scrollTop: 6900,
    scrollHeight: 7532,
    clientHeight: 600,
    messages: [
      { offsetTop: 20, offsetHeight: 40, text: '总结' }, // 顶部重复短词，绝不可误匹配拉回 0！
      { offsetTop: 6500, offsetHeight: 120, text: '底部无关段落文本内容' }
    ]
  });
  ctrl.onRouteChange(null, routeValid);
  assert.equal(convValid.scroller.scrollTop, 4500, '重复短词/负截断锚点绝不可误跳回 0，必须稳妥回退到 saved.scrollTop=4500');
  convValid.view.remove();

  // 3. 切入 routeValid 尚在异步恢复中（scrollHeight 未撑开），此时用户点击侧栏会话条目切往 routeOther
  const sidebarRow = dom.makeEl('DIV', {
    attrs: { 'data-testid': 'conversation-row-sidebar', 'data-cascade-id': routeOther }
  });
  dom.doc.body.appendChild(sidebarRow);

  const convLoading = dom.mountConversation(routeValid, { scrollTop: 0, scrollHeight: 600, clientHeight: 600 });
  ctrl.onRouteChange(routeOther, routeValid);
  assert.ok(ctrl.getStateForTest().activeRestore, '应处于异步恢复等待中');

  // 先触发侧栏 pointerdown（取消了未完成恢复），紧接着路由切走触发 onRouteChange(routeValid, routeOther)
  dom.doc.dispatch('pointerdown', { target: sidebarRow });
  assert.equal(ctrl.getStateForTest().activeRestore, null);
  ctrl.onRouteChange(routeValid, routeOther);
  assert.equal(ctrl.getRecord(routeValid).scrollTop, 4500, '侧栏点击打断未完成恢复后，onRouteChange 绝不可用半加载 0 覆盖旧记录 4500');

  convLoading.view.remove();
  ctrl.dispose();
});

test('切回异步渲染 + 懒加载高度增长 + 锚点精确定位 + 反制宿主二次拉回底部', () => {
  const clock = createFakeClock();
  const storage = createFakeStorage();
  const dom = createFakeDom();
  const routeA = 'dddd4444-4444-4444-8444-444444444444';
  const routeB = 'eeee5555-5555-4555-8555-555555555555';

  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver,
    maxRestoreWindowMs: 1500,
    restoreSettleMs: 300,
    restoreRetryIntervalMs: 80
  });

  // 离开 routeA 时，正在阅读第 2 条消息（offsetTop=1200, scrollTop=1225 -> anchorOffset=-25）
  const convA1 = dom.mountConversation(routeA, {
    scrollTop: 1225,
    scrollHeight: 4000,
    clientHeight: 600,
    messages: [
      { offsetTop: 0, offsetHeight: 400, text: '开场问题与背景说明' },
      { offsetTop: 1200, offsetHeight: 260, text: '关键架构约束：抗异步渲染与锚点定位' },
      { offsetTop: 3200, offsetHeight: 260, text: '最后一段总结结论' }
    ]
  });
  ctrl.onRouteChange(null, routeA);
  ctrl.onRouteChange(routeA, routeB);
  const saved = ctrl.getRecord(routeA);
  assert.equal(saved.scrollTop, 1225);
  assert.equal(saved.anchorText, '关键架构约束：抗异步渲染与锚点定位');
  assert.equal(saved.anchorOffset, -25);
  convA1.view.remove();

  // 切回 routeA：t=0ms 时尚未渲染出历史消息（空容器 scrollHeight=600）
  const convA2 = dom.mountConversation(routeA, {
    scrollTop: 0,
    scrollHeight: 600,
    clientHeight: 600,
    messages: []
  });
  ctrl.onRouteChange(routeB, routeA);
  assert.ok(ctrl.getStateForTest().activeRestore, '应启动异步恢复任务');

  // t=100ms：第一批消息异步挂载，但锚点尚未加载且总高度只有 1100（宿主还把 scrollTop 设为 500 底部）
  clock.advance(100);
  convA2.scroller.scrollHeight = 1100;
  convA2.scroller.scrollTop = 500;
  const earlyMsg = dom.makeEl('DIV', {
    attrs: { 'data-markdown-block-index': '0' },
    offsetTop: 0,
    offsetHeight: 400,
    textContent: '开场问题与背景说明'
  });
  convA2.list.appendChild(earlyMsg);
  for (const ob of dom.observers) ob.trigger([{ type: 'childList', target: convA2.list }]);
  clock.advance(20);
  assert.ok(ctrl.getStateForTest().activeRestore, '高度未撑开且锚点未出现时不得提前结束恢复');

  // t=250ms：完整消息挂载 + 上方图片懒加载使锚点下移 180px（offsetTop 从 1200 变 1380），宿主同时强行拉到底部 3580
  clock.advance(130);
  convA2.scroller.scrollHeight = 4180;
  convA2.scroller.scrollTop = 3580;
  const anchorMsg = dom.makeEl('DIV', {
    attrs: { 'data-markdown-block-index': '1' },
    offsetTop: 1380,
    offsetHeight: 260,
    textContent: '关键架构约束：抗异步渲染与锚点定位'
  });
  convA2.list.appendChild(anchorMsg);
  for (const ob of dom.observers) ob.trigger([{ type: 'childList', target: convA2.list }]);
  clock.advance(20);

  // 锚点偏移补偿后应精准定位到 1380 - (-25) = 1405
  assert.equal(convA2.scroller.scrollTop, 1405, '必须按锚点 + anchorOffset 精准抵消懒加载高度漂移');

  // t=300ms：Antigravity 宿主延迟触发二次 scrollTo(bottom)，必须立刻反制回 1405 且不污染 localStorage
  clock.advance(30);
  convA2.scroller.scrollTop = 3580;
  dom.doc.dispatch('scroll', { target: convA2.scroller });
  assert.equal(convA2.scroller.scrollTop, 1405, '宿主反拉回底部时必须立即反制恢复');
  assert.equal(ctrl.getRecord(routeA).scrollTop, 1225, '宿主反拉回事件绝不得覆盖本地保存的旧记录');

  // 等待稳定窗口 (300ms) 后恢复任务优雅收尾并断开 observer
  clock.advance(350);
  assert.equal(ctrl.getStateForTest().activeRestore, null, '稳定后应自动结束恢复任务');
  assert.equal(ctrl.getStateForTest().lastFinishReason, 'settled');
  assert.equal(dom.observers.some(o => o.connected), false, '恢复结束后必须断开 MutationObserver 防泄漏');

  ctrl.dispose();
});

test('用户主动滚轮 / 指针 / 触摸 / 导航键立即中止恢复，绝不与用户抢滚动条', () => {
  const clock = createFakeClock();
  const storage = createFakeStorage();
  const dom = createFakeDom();
  const routeA = 'ffff6666-6666-4666-8666-666666666666';
  const routeB = '99997777-7777-4777-8777-777777777777';

  const ctrl = createScrollPositionMemoryController({
    document: dom.doc,
    window: dom.win,
    storage,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    MutationObserver: dom.FakeMutationObserver
  });

  // 先保存 routeA 的中间位置
  const c1 = dom.mountConversation(routeA, { scrollTop: 1500, scrollHeight: 4000, clientHeight: 600 });
  ctrl.onRouteChange(null, routeA);
  ctrl.onRouteChange(routeA, routeB);
  c1.view.remove();

  // 依次验证 wheel / pointerdown / touchstart / PageUp / ArrowDown 都能立即中止恢复
  const cancelCases = [
    { name: 'wheel', type: 'wheel', expectedReason: 'user_wheel' },
    { name: 'pointerdown', type: 'pointerdown', expectedReason: 'user_pointerdown' },
    { name: 'touchstart', type: 'touchstart', expectedReason: 'user_touchstart' },
    { name: 'PageUp', type: 'keydown', key: 'PageUp', expectedReason: 'user_key_PageUp' },
    { name: 'ArrowDown', type: 'keydown', key: 'ArrowDown', expectedReason: 'user_key_ArrowDown' },
    { name: 'Home', type: 'keydown', key: 'Home', expectedReason: 'user_key_Home' },
    { name: 'End', type: 'keydown', key: 'End', expectedReason: 'user_key_End' }
  ];

  for (const tc of cancelCases) {
    const conv = dom.mountConversation(routeA, { scrollTop: 0, scrollHeight: 600, clientHeight: 600 });
    ctrl.onRouteChange(routeB, routeA);
    assert.ok(ctrl.getStateForTest().activeRestore, `${tc.name}: 切回后应处于恢复中`);

    // 触发用户主动操作
    dom.doc.dispatch(tc.type, { target: conv.scroller, key: tc.key });
    assert.equal(ctrl.getStateForTest().activeRestore, null, `${tc.name}: 必须立即中止恢复任务`);
    assert.equal(ctrl.getStateForTest().lastCancelReason, tc.expectedReason);

    // 即便后续异步渲染撑开高度，也绝不再抢夺用户滚动条
    conv.scroller.scrollHeight = 4000;
    conv.scroller.scrollTop = 2100;
    for (const ob of dom.observers) ob.trigger([{ type: 'childList', target: conv.list }]);
    clock.advance(400);
    assert.equal(conv.scroller.scrollTop, 2100, `${tc.name}: 中止后绝不可再改写 scrollTop`);

    conv.view.remove();
    // 把 routeA 的记录恢复回 1500 供下一个子用例复用（上面用户滚到 2100 会更新记录）
    ctrl.onRouteChange(routeA, routeB);
    const seed = dom.mountConversation(routeA, { scrollTop: 1500, scrollHeight: 4000, clientHeight: 600 });
    ctrl.onRouteChange(routeB, routeA);
    ctrl.cancelActiveRestore('reset_test');
    ctrl.captureNow(routeA);
    seed.view.remove();
    ctrl.onRouteChange(routeA, routeB);
  }

  // 在输入框里按空格打字不应误取消，但在正文按空格翻页应取消
  const convSpace = dom.mountConversation(routeA, { scrollTop: 0, scrollHeight: 600, clientHeight: 600 });
  ctrl.onRouteChange(routeB, routeA);
  dom.doc.dispatch('keydown', { target: convSpace.textarea, key: ' ' });
  assert.ok(ctrl.getStateForTest().activeRestore, '在输入框按空格打字不应中止恢复');
  dom.doc.dispatch('keydown', { target: convSpace.scroller, key: ' ' });
  assert.equal(ctrl.getStateForTest().activeRestore, null, '在阅读区按空格翻页必须立即中止恢复');
  convSpace.view.remove();

  ctrl.dispose();
});

test('端到端 meter-renderer.js 集成：设置页「外观与停靠」独立开关默认开启，关闭后完全停用', () => {
  const rendererSource = fs.readFileSync(path.join(__dirname, 'meter-renderer.js'), 'utf8');
  assert.ok(rendererSource.includes('createScrollPositionMemoryController'), '构建产物必须合入 scroll-memory 模块');
  assert.ok(rendererSource.includes('id="chk-scroll-position-memory"'), '构建产物模板必须包含独立开关 #chk-scroll-position-memory');

  // 验证开关位于内置极简设置页「外观与显示偏好」卡片 (#ui-slim-prefs-card) 内
  const tpl = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'template.html'), 'utf8');
  const cardStart = tpl.indexOf('id="ui-slim-prefs-card"');
  const nextCardStart = tpl.indexOf('id="rehydrate-hook-card"');
  const appearanceChunk = tpl.slice(cardStart, nextCardStart);
  assert.ok(appearanceChunk.includes('id="chk-scroll-position-memory"'), '开关必须位于「外观与显示偏好」设置卡片内');
  assert.ok(appearanceChunk.includes('记住历史会话阅读位置'), '开关文案必须明确标注「记住历史会话阅读位置」');

  // 使用轻量 VM 宿主加载真实构建产物验证开关默认开启、关闭停用与跨路由恢复
  const savedPayloads = [];
  const store = new Map();
  const elements = new Map();
  const docListeners = new Map();
  const winListeners = new Map();

  function makeMockEl(id = '', tag = 'DIV') {
    const attrs = new Map();
    if (id) attrs.set('id', id);
    const listeners = new Map();
    const classes = new Set();
    const el = {
      nodeType: 1,
      tagName: tag,
      children: [],
      hidden: false,
      checked: false,
      disabled: false,
      textContent: '',
      value: '',
      title: '',
      tabIndex: 0,
      scrollTop: 0,
      scrollHeight: 0,
      clientHeight: 0,
      offsetTop: 0,
      offsetHeight: 0,
      parentElement: null,
      style: {
        display: '', opacity: '', position: '', top: '', left: '', right: '', bottom: '',
        setProperty() {}, removeProperty() {}, getPropertyValue: () => ''
      },
      get isConnected() { return true; },
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); },
      get className() { return Array.from(classes).join(' '); },
      set className(v) {
        classes.clear();
        for (const c of String(v || '').split(/\s+/).filter(Boolean)) classes.add(c);
      },
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, on) { if (on === undefined) on = !classes.has(c); if (on) classes.add(c); else classes.delete(c); },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
      dispatchEvent(ev) {
        for (const fn of Array.from(listeners.get(ev.type) || [])) fn(ev);
      },
      appendChild(x) { if (x) { x.parentElement = this; this.children.push(x); } return x; },
      prepend(x) { if (x) { x.parentElement = this; this.children.unshift(x); } return x; },
      remove() {},
      contains(target) {
        let cur = target;
        while (cur) { if (cur === this) return true; cur = cur.parentElement; }
        return false;
      },
      matches(sel) { return matchesSimpleSelector(this, sel); },
      closest(sel) {
        let cur = this;
        while (cur) { if (matchesSimpleSelector(cur, sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          for (const c of n.children || []) {
            if (matchesSimpleSelector(c, sel)) out.push(c);
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      replaceChildren(...nodes) { this.children = []; for (const n of nodes) this.appendChild(n); },
      getBoundingClientRect() { return { top: 0, left: 0, right: 800, bottom: 600, width: 800, height: 600 }; }
    };
    return el;
  }

  const host = makeMockEl('', 'DIV');
  const shadow = {
    get innerHTML() { return this._html || ''; },
    set innerHTML(v) { this._html = String(v); },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeMockEl(id, id.startsWith('chk-') ? 'INPUT' : 'DIV'));
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; }
  };
  host.attachShadow = () => shadow;

  const docElements = new Map();
  let firstCreate = true;
  const body = makeMockEl('body', 'BODY');
  const head = makeMockEl('head', 'HEAD');
  const doc = {
    hidden: false,
    body,
    head,
    documentElement: body,
    createElement(tag) {
      if (firstCreate) {
        firstCreate = false;
        return host;
      }
      return makeMockEl('', String(tag || 'DIV').toUpperCase());
    },
    getElementById(id) { return docElements.get(id) || null; },
    querySelectorAll(sel) { return body.querySelectorAll(sel); },
    querySelector(sel) { return body.querySelector(sel); },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { docListeners.get(type)?.delete(fn); },
    contains(t) { return body.contains(t); }
  };

  const sandbox = {
    __AGContextMeterCore: core,
    document: doc,
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-4111-8111-111111111111', search: '' },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    },
    history: {
      pushState(_s, _t, url) {
        if (typeof url === 'string') sandbox.location.pathname = url;
      },
      replaceState(_s, _t, url) {
        if (typeof url === 'string') sandbox.location.pathname = url;
      }
    },
    navigator: { language: 'zh-CN' },
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { winListeners.get(type)?.delete(fn); },
    getComputedStyle: () => ({ overflowY: 'auto', overflow: 'auto', display: 'block', backgroundColor: '#181818' }),
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => {},
    console,
    URL,
    AbortController,
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    contextMeterAPI: {
      getSettings: async () => ({ ok: true, uiPreferences: {} }),
      saveSettings: async (payload) => { savedPayloads.push(payload); return { ok: true }; },
      scanConversation: async () => ({ ok: true, data: { session: { groups: {}, total: core.empty(), attachmentTotal: core.empty(), attachments: [] } } }),
      getRequests: async () => ({ ok: true, calls: [] }),
      getQuota: async () => ({ ok: false }),
      getTokenHistory: async () => ({ ok: false })
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(rendererSource, sandbox);

  const api = sandbox.__AGContextMeter;
  assert.ok(api, '渲染脚本应暴露 __AGContextMeter');
  const chk = elements.get('chk-scroll-position-memory');
  assert.ok(chk, '必须初始化 #chk-scroll-position-memory');
  assert.equal(chk.checked, true, '默认必须开启');
  assert.equal(api.getScrollMemoryStateForTest().enabled, true);
  assert.equal(api.getScrollMemoryStateForTest().listenersBound, true);

  // 关闭开关后必须完全停用、解绑监听器并写入持久化偏好
  chk.checked = false;
  chk.dispatchEvent({ type: 'change', target: chk });
  assert.equal(api.getScrollMemoryStateForTest().enabled, false, '关闭开关后必须停用');
  assert.equal(api.getScrollMemoryStateForTest().listenersBound, false, '关闭后必须解绑全部 DOM 监听');
  assert.equal(store.get('ag_scroll_position_memory_enabled'), 'false');
  assert.ok(
    savedPayloads.some(p => p?.uiPreferences?.scrollPositionMemoryEnabled === false),
    '关闭开关后必须同步写入 uiPreferences.scrollPositionMemoryEnabled=false'
  );

  // 重新开启
  chk.checked = true;
  chk.dispatchEvent({ type: 'change', target: chk });
  assert.equal(api.getScrollMemoryStateForTest().enabled, true);
  assert.equal(api.getScrollMemoryStateForTest().listenersBound, true);

  api.dispose();
  assert.equal(api.getScrollMemoryStateForTest().disposed, true);
  assert.equal(api.getScrollMemoryStateForTest().listenersBound, false);
});
