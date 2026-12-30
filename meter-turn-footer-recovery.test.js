'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const core = require('./meter-core');

const source = fs.readFileSync(path.join(__dirname, 'meter-renderer.js'), 'utf8');

function session() {
  return {
    groups: Object.fromEntries(['user', 'assistant', 'thinking', 'tools', 'summaries', 'system', 'definitions'].map(k => [k, core.empty()])),
    total: { chars: 100, low: 10, high: 50 },
    attachmentTotal: core.empty(),
    attachments: [],
    unknownFiles: 0,
    steps: 10,
    userMessages: 2,
    assistantMessages: 3
  };
}

function harness(seedStorage = null) {
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  const docListeners = new Map();

  const element = () => {
    const attrs = new Map();
    const props = new Map();
    const el = {
      style: {
        display: '',
        opacity: '',
        position: '',
        top: '',
        left: '',
        right: '',
        bottom: '',
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [],
      hidden: false,
      textContent: '',
      title: '',
      tabIndex: 0,
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); if (v) docElements.set(String(v), el); },
      get className() { return attrs.get('class') || ''; },
      set className(v) { attrs.set('class', String(v || '')); },
      classList: {
        add(c) {
          const current = (attrs.get('class') || '').split(/\s+/).filter(Boolean);
          if (!current.includes(c)) current.push(c);
          attrs.set('class', current.join(' '));
        },
        remove(c) {
          const current = (attrs.get('class') || '').split(/\s+/).filter(x => x && x !== c);
          attrs.set('class', current.join(' '));
        },
        toggle(c, on) {
          if (on === undefined) on = !this.contains(c);
          if (on) this.add(c); else this.remove(c);
        },
        contains(c) {
          return (attrs.get('class') || '').split(/\s+/).includes(c);
        }
      },
      addEventListener(type, fn) {
        if (!listeners.has(el)) listeners.set(el, new Map());
        listeners.get(el).set(type, fn);
      },
      removeEventListener(type) { listeners.get(el)?.delete(type); },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id' && v) docElements.set(String(v), el);
      },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) {
        if (k === 'id') {
          const id = attrs.get('id');
          if (id && docElements.get(id) === el) docElements.delete(id);
        }
        attrs.delete(k);
      },
      remove() {
        if (this.parentElement && Array.isArray(this.parentElement.children)) {
          const idx = this.parentElement.children.indexOf(this);
          if (idx >= 0) this.parentElement.children.splice(idx, 1);
        }
        const myId = attrs.get('id');
        if (myId && docElements.get(myId) === this) docElements.delete(myId);
      },
      appendChild(x) {
        if (x) {
          x.parentElement = this;
          this.children.push(x);
          const xId = x.id || (typeof x.getAttribute === 'function' ? x.getAttribute('id') : null);
          if (xId) docElements.set(xId, x);
        }
      },
      prepend(x) {
        if (x) {
          x.parentElement = this;
          this.children.unshift(x);
          const xId = x.id || (typeof x.getAttribute === 'function' ? x.getAttribute('id') : null);
          if (xId) docElements.set(xId, x);
        }
      },
      replaceChildren(...nodes) {
        this.children = [];
        if (nodes && nodes.length > 0) {
          for (const n of nodes) this.appendChild(n);
        }
      },
      querySelectorAll() { return []; },
      querySelector(sel) {
        if (sel === '.ag-cm-turn-footer') return this.children.find(c => c.className === 'ag-cm-turn-footer') || null;
        return null;
      },
      closest() { return null; },
      click() { listeners.get(el)?.get('click')?.({ stopPropagation() {} }); },
      dblclick() { listeners.get(el)?.get('dblclick')?.({ stopPropagation() {} }); },
      trigger(type, ev = {}) { listeners.get(el)?.get(type)?.({ stopPropagation() {}, preventDefault() {}, ...ev }); }
    };
    return el;
  };

  const store = new Map(Object.entries(seedStorage || {}));
  const localStorage = {
    getItem: k => store.has(k) ? String(store.get(k)) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };

  const root = {
    getElementById(id) {
      if (!elements.has(id)) {
        const el = element();
        el.id = id;
        elements.set(id, el);
      }
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    children: [],
    appendChild(x) { this.children.push(x); }
  };

  const tbMain = {
    row: {
      children: [],
      prepend(n) { n.parentElement = this; this.children.unshift(n); },
      appendChild(n) { n.parentElement = this; this.children.push(n); },
      querySelector(sel) {
        if (sel === '.ag-cm-turn-footer') return this.children.find(c => c.className === 'ag-cm-turn-footer') || null;
        return null;
      },
      clientWidth: 600
    },
    get firstElementChild() { return this.row; },
    getAttribute: () => null,
    clientWidth: 600
  };

  let first = true;
  const host = element();
  host.attachShadow = () => root;

  const dashboardOpened = [];

  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/test-turn-footer-session', search: '' },
    localStorage,
    window: {
      location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/test-turn-footer-session', search: '' },
      localStorage,
      addEventListener(type, fn) { docListeners.set(type, fn); },
      removeEventListener(type) { docListeners.delete(type); },
      contextMeterAPI: {
        saveSettings: async () => ({ ok: true })
      }
    },
    document: {
      body: element(),
      head: element(),
      documentElement: element(),
      createElement() {
        if (first) { first = false; return host; }
        return element();
      },
      getElementById: id => docElements.get(id) || null,
      querySelectorAll: sel => {
        if (sel && sel.includes('cascade-system-message-toolbar')) return [tbMain];
        if (sel && sel.includes('.ag-cm-turn-footer')) return [tbMain.row.children[0]].filter(Boolean);
        return [];
      },
      querySelector: sel => {
        if (sel && sel.includes('.ag-cm-turn-footer')) return tbMain.row.children[0] || null;
        return null;
      },
      addEventListener: () => {},
      removeEventListener: () => {}
    },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    __AGContextMeterCore: core,
    console
  };

  vm.createContext(sandbox);
  vm.runInContext(source.replace('globalThis.__AGContextMeter = {',
    'globalThis.__AGContextMeter = { pollForAudit: () => requestPoll(state.generation, state.route),'), sandbox);

  return { sandbox, elements, tbMain, dashboardOpened, store };
}

test('无时间戳的两行重试在重叠轮询下只报两次，明确的高修订号失败须单独回写', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter, writes = [];
  const row = (inputTokens,outputTokens) => ({stepIndices:[5],status:'DONE',
    chatModel:{model:'gemini-4-hydrogen',usage:{inputTokens,outputTokens}}});
  let rows = [row(1000,100),row(9000,200)];
  Object.assign(h.sandbox,{ AbortController, fetch:async()=>({ok:true,json:async()=>({generatorMetadata:rows})}) });
  h.sandbox.window.__APP_CONFIG__ = {csrfToken:'fake'};
  h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return {ok:true,changed:true}; };
  const poll = async () => { await api.pollForAudit(); await new Promise(resolve=>setImmediate(resolve)); };
  try {
    api.setComposerStateForTest({route:'root',sessionCalls:[]});
    await poll();
    await poll();
    assert.deepEqual(writes.map(c=>c.callId),['root#5','root#5@2']);
    const success = {...row(1000,100),responseId:'rpc-1',sourceRevision:1};
    rows = [...rows, success];
    await poll();
    rows[2] = {...row(1000,0),responseId:'rpc-1',sourceRevision:2,status:'FAILED',error:'timeout'};
    await poll();
    rows[2] = success;
    await poll();
    assert.deepEqual(writes.filter(c=>c.callId==='rpc-1').map(c=>c.sourceRevision),[1,2]);
    assert.equal(writes.at(-1).costUSD,0);
  } finally { api.dispose(); }
});

test('只有工具栏时拉取历史，非末条调用更新也刷新时间线', async () => {
  const h = harness(), api = h.sandbox.__AGContextMeter;
  let now = Date.now(), count = 0;
  h.sandbox.Date = class extends Date { static now() { return now; } };
  const a = { callId:'a', cascadeId:'root', inputTokens:1000, outputTokens:100, status:'streaming' };
  const b = {...a,callId:'b',status:'final'};
  h.sandbox.window.contextMeterAPI.getSessionTimeline = async () => {
    count++;
    return { ok:true, data:{cascadeId:'root',turns:[{calls:[a,b]}]} };
  };
  const update = async sessionCalls => {
    api.setComposerStateForTest({route:'root',sessionCalls});
    await new Promise(resolve => setImmediate(resolve));
    now += 4000;
  };
  try {
    await update([]);
    assert.equal(count,1);
    await update([a,b]);
    await update([{...a,status:'final'},b]);
    assert.equal(count,3);
  } finally { api.dispose(); }
});

test('旧轮不会跳到空白新工具栏，同轮增量与取消更正立即更新', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const tb = { ...h.tbMain, row: { ...h.tbMain.row, children: [] }, get firstElementChild() { return this.row; } };
  const doc = h.sandbox.document, query = doc.querySelectorAll;
  const first = { callId:'first', cascadeId:'root', stepIndex:1, status:'final', inputTokens:1000, outputTokens:100, model:'gemini-4-hydrogen' };
  const second = { ...first, callId:'second', stepIndex:2, inputTokens:90000 };
  const timeline = { cascadeId:'root', turns:[{stepIndex:0,calls:[first]}], sessionTokenTotals:{totalTokens:1100} };
  const set = sessionCalls => api.setComposerStateForTest({ route:'root', sessionCalls, sessionTimeline: timeline });
  try {
    doc.querySelectorAll = sel => sel.includes('cascade-system-message-toolbar') ? [h.tbMain, tb] : query(sel);
    set([first]);
    assert.equal(h.tbMain.row.children[0]?.getAttribute('data-call-id'), 'first');
    assert.equal(tb.row.children.length, 0);
    doc.querySelectorAll = query;
    set([first,second]);
    assert.match(h.tbMain.row.children[0].getAttribute('data-ag-price'), /0\.93.*待同步/);
    assert.match(h.elements.get('ctx-ov-total').textContent, /91/);
    h.sandbox.window.contextMeterAPI.getSessionTimeline = async () => ({ok:true,data:timeline});
    timeline.turns[0].calls.push({...second,status:'streaming'});
    set([first,{...second,status:'canceled',outcomeStatus:'canceled'}]);
    await new Promise(resolve => setImmediate(resolve));
    assert.match(h.tbMain.row.children[0].getAttribute('data-ag-price'), /0\.02.*待同步/);
    assert.match(h.elements.get('session-cost-text').getAttribute('data-cny-display'), /0\.02.*待同步/);
  } finally { api.dispose(); }
});

test('全局日账和区间主金额不混入 Flash 参考，兼容旧混合字段', () => {
  const start = source.indexOf('function unpricedCostNote(');
  const end = source.indexOf('const FX_YESTERDAY_STORAGE_KEY', start);
  assert.ok(start > 0 && end > start);
  const env = { currentPanelLanguage:'zh-CN', ANTIGRAVITY_TOKEN_DATA:{ dailyCostMap:{
    a:{ pricedCostUSD:0, hybridCostUSD:0.1125, residualCostUSD:0.1125, unpricedEffectiveCallsCount:1,
      unpricedTokens:110000, byCategoryCostUSD:{ inputUSD:0, hybridInputUSD:0.075 } },
    b:{ pricedCostUSD:0.5, hybridCostUSD:0.5, residualCostUSD:0 }
  }} };
  vm.runInNewContext(source.slice(start,end),env);
  const day = env.calculateDailyHybridCost({},'a');
  assert.equal(day.costUSD,0);
  assert.equal(day.inputCost,0);
  const month = env.calculateIntervalHybridCost({},['a','b'],undefined,{todayStr:'b'});
  assert.equal(month.totalCostUSD,0.5);
  assert.equal(month.hybridCostUSD,0.6125);
  for (const value of [day,month]) assert.match(env.unpricedCostNote(value), /未计价.*1 次.*110,000.*Flash.*0\.1125/);
});

test('旧时间线保留首轮，新工具栏展示实时请求和同步提示，刷新后消除提示', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const tb = { ...h.tbMain, row: { ...h.tbMain.row, children: [] }, get firstElementChild() { return this.row; } };
  const doc = h.sandbox.document;
  const query = doc.querySelectorAll;
  doc.querySelectorAll = sel => sel.includes('cascade-system-message-toolbar') ? [h.tbMain, tb] : query(sel);
  const first = { callId: 'first', cascadeId: 'root', stepIndex: 1, inputTokens: 1000, outputTokens: 100, model: 'gemini-4-hydrogen' };
  const second = { ...first, callId: 'second', stepIndex: 10, inputTokens: 90000 };
  const turns = [{ stepIndex: 0, calls: [first] }];
  const timeline = { cascadeId: 'root', turns };
  h.sandbox.window.contextMeterAPI.getSessionTimeline = async () => ({ ok: true, data: timeline });
  const set = () => api.setComposerStateForTest({ route: 'root', sessionCalls: [first, second], sessionTimeline: timeline });
  try {
    set();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(h.tbMain.row.children[0].getAttribute('data-call-id'), 'first');
    assert.equal(tb.row.children[0].getAttribute('data-call-id'), 'second');
    assert.match(tb.row.children[0].getAttribute('data-ag-price'), /待同步/);
    assert.match(h.elements.get('session-cost-text').getAttribute('data-cny-display'), /0\.93.*待同步/);
    turns.push({ stepIndex: 9, calls: [second] });
    set();
    assert.doesNotMatch(tb.row.children[0].getAttribute('data-ag-price'), /待同步/);
  } finally { api.dispose(); }
});

test('保留后端跨时间窗的独立子调用，英文正文显示单价，失败待分轮单列', async () => {
  const h = harness({ ag_panel_language: 'en' });
  const api = h.sandbox.__AGContextMeter;
  const main = { callId: 'first', cascadeId: 'root', inputTokens: 1000, outputTokens: 100, model: 'gemini-4-hydrogen' };
  const child = { ...main, callId: 'child#5', cascadeId: 'child', stepIndex: 5, agentRole: 'subagent',
    inputTokens: 50000, outputTokens: 1000, timestamp: 1760000000000 };
  const calls = [main, child, { ...child, callId: 'r1', timestamp: child.timestamp + 200000 },
    { ...child, callId: 'r2', timestamp: child.timestamp + 210000 }];
  const data = { cascadeId: 'root', turns: [{ calls }],
    unlinkedSubagentCalls: [{ ...child, callId: 'failed', status: 'failed', error: 'timeout' }] };
  h.sandbox.window.contextMeterAPI.getSessionTimeline = async () => ({ ok: true, data });
  try {
    api.setComposerStateForTest({ route: 'root', sessionCalls: [main], sessionTimeline: data });
    await new Promise(resolve => setImmediate(resolve));
    assert.match(h.tbMain.row.children[0].textContent, /151\.0K.*\$0\.25/);
    assert.doesNotMatch(h.elements.get('session-cost-text').title, /待分轮|pending assignment/);
    const cold = {...child,model:'gemini-4-neon'};
    const sync = sub => api.setComposerStateForTest({route:'root',sessionCalls:[main],
      sessionTimeline:{cascadeId:'root',turns:[{calls:[main,...sub]}]}});
    sync([cold]);
    assert.doesNotMatch(h.elements.get('ctx-ra-badge').textContent,/Cache miss|断缓存冷读/);
    sync([cold,{...cold,callId:'cold-2'}]);
    assert.match(h.elements.get('ctx-ra-badge').textContent,/Cache miss.*\(1x\)/);
  } finally { api.dispose(); }
});

test('单主 + 子代理按相同集合计价和统计，剔除失败、保留缓存写入、未计价与待分轮', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  try {
    const main = { callId: 'rpc', cascadeId: 'root', stepIndex: 1, model: 'gemini-3.8-flash', inputTokens: 10000, outputTokens: 1000 };
    const sub = { ...main, agentRole: 'subagent', cascadeId: 'child', callId: 'child#1', subagentType: 'research',
      cacheWriteTokens: 10000, cacheReadTokens: 70000, model: 'gemini-4-hydrogen' };
    const fail = { ...sub, callId: 'failed', stepIndex: 2, error: 'timeout', inputTokens: 900000 };
    const pending = { ...sub, stepIndex: 3, callId: 'other', turnAttribution: 'ambiguous', timestamp: 5000 };
    const mirror = { ...main, agentRole: 'subagent', callId: 'root#1' };
    const set = calls => api.setComposerStateForTest({ route: 'root', sessionCalls: [main],
      sessionTimeline: { cascadeId: 'root', turns: [{ stepIndex: 0, calls }], unlinkedSubagentCalls: [pending] } });
    set([{ ...main, timestamp: 1000 }, sub]);
    const b = h.tbMain.row.children[0];
    assert.equal(b.getAttribute('data-scope'), 'turn');
    b.click();
    assert.equal(b.getAttribute('data-scope'), 'request');
    assert.match(b.textContent, /In 10\.0K/);
    b.click();
    set([{ ...main, timestamp: 1000 }, sub, fail, mirror]);
    assert.match(b.textContent, /In 100\.0K.*Out 2\.0K.*70%/);
    assert.match(b.title, /已剔除 1/);
    assert.match(b.title, /子代理·gemini-4-hydrogen/i);
    assert.doesNotMatch(b.title, /[（）()]/);
    const usd = [main, sub].reduce((s, c) => s + core.calculateRequestApiCost(c).costUSD, 0);
    assert.ok(b.getAttribute('data-ag-price').includes('¥' + (usd * 6.72).toFixed(2)));
    set([main, { ...sub, model: 'MODEL_PLACEHOLDER_M999' }]);
    assert.match(b.title, /未计价/);
    api.setComposerStateForTest({ route: 'child', sessionCalls: [sub], sessionTimeline: null });
    assert.match(h.tbMain.row.children[0].textContent, /In 90\.0K/);
  } finally { api.dispose(); }
});

test('时间线失败后退避重试，主请求不变时仍刷新子用量并单列未归属费用', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  let now = Date.now();
  h.sandbox.Date = class extends Date { static now() { return now; } };
  const main = { callId: 'a', cascadeId: 'root', model: 'gemini-4-hydrogen', inputTokens: 10000, outputTokens: 1000 };
  const child = { ...main, agentRole: 'subagent', callId: 'b', cascadeId: 'child' };
  const pending = { ...child, callId: 'c', turnAttribution: 'ambiguous' };
  let count = 0;
  h.sandbox.window.contextMeterAPI.getSessionTimeline = async () => {
    if (++count === 1) return { ok: false, error: 'busy' };
    return { ok: true, data: { cascadeId: 'root', subagentCallsCount: 2, unlinkedSubagentCalls: [pending],
      turns: [{ calls: [main, { ...child, inputTokens: count * 10000 }] }] } };
  };
  const update = async () => {
    api.setComposerStateForTest({ route: 'root', sessionCalls: [main] });
    await new Promise(resolve => setImmediate(resolve));
  };
  try {
    await update();
    now += 5000;
    await update();
    assert.equal(count, 1);
    now += 10001;
    await update();
    assert.equal(count, 2);
    assert.match(h.tbMain.row.children[0].textContent, /In 30\.0K/);
    assert.match(h.elements.get('session-cost-text').title, /待分轮 1 次/);
    now += 5001;
    await update();
    assert.equal(count, 3);
    assert.match(h.tbMain.row.children[0].textContent, /In 40\.0K/);
    const expected = [main, pending, { ...child, inputTokens: 30000 }].reduce((sum, c) => sum + core.calculateRequestApiCost(c).costUSD, 0);
    assert.ok(Math.abs(api.snapshot().sessionCostTotal - expected) < 1e-8);
  } finally { api.dispose(); }
});

test('单条工具栏主动加载时间线，单飞且收回过期请求', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  try {
    const call = { callId: 'one', cascadeId: 'root', inputTokens: 10000, outputTokens: 1000 };
    let count = 0;
    let finish;
    h.sandbox.window.contextMeterAPI.getSessionTimeline = () => {
      count++;
      return new Promise(resolve => { finish = resolve; });
    };
    const set = () => api.setComposerStateForTest({ route: 'root', sessionCalls: [call] });
    set();
    set();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(count, 1);
    api.setComposerStateForTest({ route: 'other', sessionCalls: [{ ...call, cascadeId: 'other', inputTokens: 20000 }] });
    finish({ ok: true, data: { cascadeId: 'root', turns: [{ calls: [call] }] } });
    await new Promise(resolve => setImmediate(resolve));
    assert.match(h.tbMain.row.children[0].textContent, /In 20\.0K/);
  } finally { api.dispose(); }
});

test('回复底部单次请求遥测微标：默认开启、多步汇总自动升格、点击切换与零括号', () => {
  const h = harness();
  try {
    const api = h.sandbox.__AGContextMeter;

    // 1. 验证默认开启与控件初始勾选
    const footerState = api.getTurnFooterStatsForTest();
    assert.equal(footerState.enabled, true, 'showTurnFooterStats 默认必须为开启');
    const chk = h.elements.get('chk-show-turn-footer-stats');
    assert.equal(chk.checked, true, '设置面板控件初始状态必须同步为 checked');

    // 2. 模拟一轮多步工具交互：包含 Step 1 和 Step 2 两次调用
    const multiCalls = [
      {
        callId: 'call-step-1',
        attributedModelLabel: 'Gemini 3.8 Flash',
        inputTokens: 50000,
        cacheCreationInputTokens: 0,
        cacheReadTokens: 40000,
        outputTokens: 500,
        streamingTps: 120,
        date: '2026-11-24 05:00:00'
      },
      {
        callId: 'call-step-2',
        attributedModelLabel: 'Gemini 3.8 Flash',
        inputTokens: 79500,
        cacheCreationInputTokens: 0,
        cacheReadTokens: 75500,
        outputTokens: 1100,
        streamingTps: 124,
        date: '2026-11-24 05:00:05'
      }
    ];

    api.setComposerStateForTest({
      sessionCalls: multiCalls,
      sessionStats: { usedTokens: 155000, limitTokens: 200000, turnCount: 1, stepCount: 2 }
    });

    const badge = h.tbMain.row.children[0];
    assert.ok(badge, '必须在工具栏生成 .ag-cm-turn-footer 徽标');
    assert.equal(badge.getAttribute('data-ag-turn-footer'), '1');
    assert.equal(badge.getAttribute('data-multi-call'), 'true');

    // 3. 多步交互下，默认自动升格为「本轮汇总」
    assert.equal(badge.getAttribute('data-scope'), 'turn', '多步调用默认展示本轮汇总');
    assert.match(badge.textContent, /本轮汇总|Turn/, '徽标文本必须包含本轮汇总');
    // 整轮 In = (50000+40000) + (79500+75500) = 90K + 155K = 245K
    assert.match(badge.textContent, /In 245\.0K/, '本轮汇总必须累计所有子调用的输入');

    // 4. 点击徽标：在「本轮汇总」和「本次请求」之间切换
    badge.click();
    assert.equal(badge.getAttribute('data-scope'), 'request', '点击后必须切换为本次请求');
    assert.match(badge.textContent, /本次请求|Req/, '徽标文本必须切换为本次请求');
    // 单步 In = 79500 + 75500 = 155.0K
    assert.match(badge.textContent, /In 155\.0K/, '本次请求展示最后一次调用的输入');
    assert.match(badge.textContent, /Out 1\.1K/, '本次请求展示最后一次调用的输出');
    assert.match(badge.textContent, /124 tok\/s/, '本次请求展示最后一次调用的生成速度');

    // 5. 再次点击徽标：切回「本轮汇总」
    badge.click();
    assert.equal(badge.getAttribute('data-scope'), 'turn', '再次点击切回本轮汇总');
    assert.match(badge.textContent, /本轮汇总|Turn/);

    // 6. 验证悬停提示文本严格零中英文括号
    const title = badge.title;
    assert.ok(title.length > 0, 'title 必须包含详细信息');
    assert.doesNotMatch(title, /[（）()]/, 'title 提示文本严格零中英文括号');
    assert.match(title, /点击在本次请求与本轮汇总之间切换 · 双击查看详细看板/);

    // 7. 验证键盘无障碍回车触发展示切换
    badge.trigger('keydown', { key: 'Enter' });
    assert.equal(badge.getAttribute('data-scope'), 'request', '键盘 Enter 必须触发展示切换');

    // 8. 验证单步调用时不产生多余的多步标记与切换
    api.setComposerStateForTest({
      sessionCalls: [multiCalls[1]],
      sessionStats: { usedTokens: 155000, limitTokens: 200000, turnCount: 1, stepCount: 1 }
    });
    const singleBadge = h.tbMain.row.children[0];
    assert.equal(singleBadge.getAttribute('data-scope'), 'request', '单步调用必须保持本次请求');
    assert.equal(singleBadge.getAttribute('data-multi-call'), 'false');
    assert.doesNotMatch(singleBadge.title, /[（）()]/, '单步 title 严格零括号');
    assert.match(singleBadge.title, /点击查看详细看板/);
  } finally {
    h.sandbox.__AGContextMeter.dispose();
  }
});

// ───────────────────────────────────────────────────────────────────────────
// 2026-12-30 独立复审回归测试 (D1.1, D1.6b, D3.3, D4.2, D4.3, D4.4, D4.5, D5.1, D5.2)
// ───────────────────────────────────────────────────────────────────────────

test('D1.1 & D1.6b: streaming 后补 ID 不留槽位空洞双计；双 streaming 同时补 ID 不留幽灵；不同行号不合并', async () => {
  const mkCase = async () => {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    const writes = [];
    let rows = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    const poll = async () => { await api.pollForAudit(); await new Promise(resolve => setImmediate(resolve)); };
    return { h, api, writes, poll, setRows: r => { rows = r; } };
  };
  const row = (inp, out, extra = {}) => ({ stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: inp, outputTokens: out } }, ...extra });

  // 1) 单 row streaming -> 补 ID + 兄弟无 ID 行
  const c1 = await mkCase();
  try {
    c1.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
    c1.setRows([row(1000, 100, { status: 'streaming' }), row(9000, 200)]);
    await c1.poll();
    c1.setRows([row(1000, 100, { responseId: 'rpc-0' }), row(9000, 200)]);
    await c1.poll();
    assert.deepEqual(c1.writes.map(c => c.callId).sort(), ['root#5@2', 'rpc-0']);
    assert.match(c1.h.tbMain.row.children[0].textContent, /In 10\.0K/);
  } finally { c1.api.dispose(); }

  // 2) 双 streaming 同轮同时补 ID 不遗留 root#5@2
  const c2 = await mkCase();
  try {
    c2.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
    c2.setRows([row(1000, 10, { status: 'streaming' }), row(2000, 20, { status: 'streaming' })]);
    await c2.poll();
    c2.setRows([row(1000, 100, { responseId: 'r-0' }), row(2000, 200, { responseId: 'r-1' })]);
    await c2.poll();
    assert.deepEqual(c2.writes.map(c => c.callId).sort(), ['r-0', 'r-1']);
    assert.match(c2.h.tbMain.row.children[0].textContent, /In 3\.0K/);
  } finally { c2.api.dispose(); }

  // 3) D1.6b: 同秒同输入同输出但 generatorRowIndex 不同必须保留 2 行
  const c3 = await mkCase();
  try {
    c3.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
    c3.setRows([
      row(1000, 100, { created_at: '2026-12-25T08:50:00Z' }),
      row(1000, 100, { created_at: '2026-12-25T08:50:00Z' })
    ]);
    await c3.poll();
    assert.equal(c3.writes.length, 2);
  } finally { c3.api.dispose(); }
});

test('D3.3: 侧边追问工具栏存在时不抛 ReferenceError 并正常渲染页脚', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const sideTb = {
    row: {
      children: [],
      prepend(n) { n.parentElement = this; this.children.unshift(n); },
      querySelector(sel) { return sel === '.ag-cm-turn-footer' ? (this.children.find(c => c.className === 'ag-cm-turn-footer') || null) : null; }
    },
    get firstElementChild() { return this.row; },
    closest(sel) { return sel.includes('side-question') ? {} : null; },
    getAttribute(k) { return k === 'data-side-question' ? 'true' : null; },
    querySelector() { return null; }
  };
  const doc = h.sandbox.document;
  const origQuery = doc.querySelectorAll;
  doc.querySelectorAll = sel => sel.includes('cascade-system-message-toolbar') ? [sideTb] : origQuery(sel);
  try {
    api.setComposerStateForTest({
      route: 'root',
      sessionCalls: [{ callId: 'c1', cascadeId: 'root', stepIndex: 1, inputTokens: 1000, outputTokens: 100, model: 'gemini-4-hydrogen', status: 'final' }]
    });
    assert.equal(sideTb.row.children[0]?.getAttribute('data-call-id'), 'c1');
  } finally { api.dispose(); }
});

test('D4.2: 不同步收信下实时 root#5 occ2 不覆写旧时间线 occ1，同输出 final 输入增长仍刷新', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const occ1 = { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: 1760000000000, created_at: '2026-12-25T08:50:00Z' };
  const occ2 = { ...occ1, inputTokens: 9000, outputTokens: 200, timestamp: 1760000060000, created_at: '2026-12-25T08:51:00Z' };
  try {
    api.setComposerStateForTest({
      route: 'root',
      sessionCalls: [occ2],
      sessionTimeline: { cascadeId: 'root', turns: [{ stepIndex: 0, calls: [occ1] }] }
    });
    assert.match(h.tbMain.row.children[0].textContent, /In 10\.0K/);

    // 同输出但 inputTokens 增长 (1K -> 60K) 必须刷新
    api.setComposerStateForTest({
      route: 'root',
      sessionCalls: [{ ...occ1, callId: 'rpc-g', inputTokens: 60000 }],
      sessionTimeline: { cascadeId: 'root', turns: [{ stepIndex: 0, calls: [{ ...occ1, callId: 'rpc-g' }] }] }
    });
    assert.match(h.tbMain.row.children[0].textContent, /In 60\.0K/);
  } finally { api.dispose(); }
});

test('D3.4: 后端显式标明 turnIndex > 1 的部分历史在 M > T 时尾部对齐', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const mkTb = () => ({
    row: {
      children: [],
      prepend(n) { n.parentElement = this; this.children.unshift(n); },
      querySelector(sel) { return sel === '.ag-cm-turn-footer' ? (this.children.find(c => c.className === 'ag-cm-turn-footer') || null) : null; }
    },
    get firstElementChild() { return this.row; },
    closest() { return null; },
    getAttribute() { return null; },
    querySelector() { return null; }
  });
  const tbs = [mkTb(), mkTb(), mkTb()];
  const doc = h.sandbox.document;
  const origQuery = doc.querySelectorAll;
  doc.querySelectorAll = sel => sel.includes('cascade-system-message-toolbar') ? tbs : origQuery(sel);
  try {
    api.setComposerStateForTest({
      route: 'root',
      sessionCalls: [],
      sessionTimeline: {
        cascadeId: 'root',
        turns: [
          { turnIndex: 2, stepIndex: 10, calls: [{ callId: 'c2', cascadeId: 'root', stepIndex: 11, inputTokens: 1000, outputTokens: 100, model: 'gemini-4-hydrogen' }] },
          { turnIndex: 3, stepIndex: 20, calls: [{ callId: 'c3', cascadeId: 'root', stepIndex: 21, inputTokens: 2000, outputTokens: 200, model: 'gemini-4-hydrogen' }] }
        ]
      }
    });
    assert.deepEqual(tbs.map(tb => tb.row.children[0]?.getAttribute('data-call-id') || null), [null, 'c2', 'c3']);
  } finally { api.dispose(); }
});

test('D4.3, D4.4 & D4.5: 零金额周期卡不显示 0%/0%/100%，英文模式无中文混排，roundCostText 含 $ 和未计价次数，旧 hybridCostUSD 不归零', () => {
  const start = source.indexOf('function unpricedCostNote(');
  const end = source.indexOf('const FX_YESTERDAY_STORAGE_KEY', start);
  const env = {
    currentPanelLanguage: 'zh-CN',
    ANTIGRAVITY_TOKEN_DATA: {
      dailyCostMap: {
        legacy: { hybridCostUSD: 0.25 }
      }
    }
  };
  vm.runInNewContext(source.slice(start, end), env);
  const leg = env.calculateDailyHybridCost({}, 'legacy');
  assert.equal(leg.costUSD, null);
  assert.equal(leg.pricedCostUnknown, true);
  assert.equal(leg.legacyHybridOnlyUSD, 0.25);
  assert.match(env.unpricedCostNote(leg), /0\.25/);

  // D4.4 roundCostText 英文提示含 $ 与 unpriced
  const hEn = harness({ ag_panel_language: 'en' });
  const apiEn = hEn.sandbox.__AGContextMeter;
  try {
    apiEn.setSessionCallsForTest([
      { callId: 'p1', cascadeId: 'root', stepIndex: 1, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100 },
      { callId: 'u1', cascadeId: 'root', stepIndex: 2, status: 'final', model: 'MODEL_PLACEHOLDER_M999', inputTokens: 1000, outputTokens: 100 }
    ], { route: 'root', replace: true });
    assert.match(hEn.elements.get('round-cost-text').title, /\$\d+\.\d{4}.*unpriced 1/);

    // D4.3 & D4.4 周期分析卡
    const dStr = new Date().toISOString().slice(0, 10);
    hEn.elements.get('panel-tokens').hidden = false;
    apiEn.setTokenHistoryForTest({
      dailyMap: { [dStr]: { total: 110000, input: 100000, output: 10000, cache: 0, steps: 1 } },
      dailyCostBySource: {
        all: {
          [dStr]: {
            pricedCostUSD: 0, hybridCostUSD: 0.1125, residualCostUSD: 0.1125,
            unpricedEffectiveCallsCount: 1, unpricedTokens: 110000,
            byCategoryCostUSD: { inputUSD: 0, cacheWriteUSD: 0, cacheReadUSD: 0, outputUSD: 0 }
          }
        }
      }
    });
    const grid = hEn.elements.get('h-pa-grid');
    assert.ok(grid.children.length >= 2, '周期分析卡应渲染 4 张子卡');
    const ratioCard = grid.children[1];
    assert.doesNotMatch(ratioCard.children[1].textContent, /100%/);
    assert.doesNotMatch(hEn.elements.get('h-pa-reason').textContent, /[\u4e00-\u9fff]/);
    assert.doesNotMatch(hEn.elements.get('h-pa-title').textContent, /[\u4e00-\u9fff]/);
  } finally { apiEn.dispose(); }
});

test('D5.1 & D5.2: rev=1(200)→rev=2(FAILED,0)→rev=1→rev=3(50)→rev=3(50) 不回弹；高修订直接缩小被接受', async () => {
  const mkCase = async () => {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    const writes = [];
    let rows = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    const poll = async () => { await api.pollForAudit(); await new Promise(resolve => setImmediate(resolve)); };
    return { h, api, writes, poll, setRows: r => { rows = r; } };
  };
  const mk = (id, rev, out, status = 'DONE', error = undefined) => ({
    stepIndices: [5], responseId: id, sourceRevision: rev, status, ...(error ? { error } : {}),
    chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: out } }
  });

  // D5.1 序列不回弹
  const c1 = await mkCase();
  try {
    c1.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
    c1.setRows([mk('rpc-seq', 1, 200)]); await c1.poll();
    c1.setRows([mk('rpc-seq', 2, 0, 'FAILED', 'timeout')]); await c1.poll();
    c1.setRows([mk('rpc-seq', 1, 200)]); await c1.poll();
    c1.setRows([mk('rpc-seq', 3, 50)]); await c1.poll();
    c1.setRows([mk('rpc-seq', 3, 50)]); await c1.poll();
    assert.match(c1.h.tbMain.row.children[0].textContent, /Out 50/);
    assert.deepEqual(c1.writes.map(c => [c.sourceRevision, c.outputTokens]), [[1, 200], [2, 0], [3, 50]]);
  } finally { c1.api.dispose(); }

  // D5.2 直接缩小: rev=1(200) -> rev=2(50) -> late rev=1(200)
  const c2 = await mkCase();
  try {
    c2.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
    c2.setRows([mk('rpc-shrink', 1, 200)]); await c2.poll();
    c2.setRows([mk('rpc-shrink', 2, 50)]); await c2.poll();
    c2.setRows([mk('rpc-shrink', 1, 200)]); await c2.poll();
    assert.match(c2.h.tbMain.row.children[0].textContent, /Out 50/);
    assert.deepEqual(c2.writes.map(c => [c.sourceRevision, c.outputTokens]), [[1, 200], [2, 50]]);
  } finally { c2.api.dispose(); }
});

test('二轮独立复审补漏: D1.1 无 ID final 后补 ID 防回退/防僵尸重发/对账锚点、D4.2 mergedFallbackKey 镜像、D4.5/D4.4 全旧账本与英文空格', async () => {
  // 1. D1.1: 无 ID final rev=2 不被同 row 迟到显式 ID rev=1 覆盖；pending 不重复刷出僵尸 root#5
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    try {
      api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      rows = [{ stepIndices: [5], sourceRevision: 2, status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], responseId: 'rpc-0', sourceRevision: 1, status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes.at(-1)?.outputTokens, 200);
      assert.equal(writes.at(-1)?.sourceRevision, 2);
      assert.equal(writes.at(-1)?.mergedFallbackKey, 'root#5');
    } finally { api.dispose(); }
  }
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = []; let callCount = 0; const batches = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => {
      callCount++;
      batches.push(calls.map(c => c.callId));
      if (callCount === 2) return { ok: false, error: 'transient' };
      return { ok: true, changed: true };
    };
    try {
      api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      rows = [{ stepIndices: [5], status: 'DONE', sourceRevision: 1, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], status: 'DONE', sourceRevision: 2, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', sourceRevision: 2, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.deepEqual(Array.from(batches.at(-1)), ['rpc-0']);
    } finally { api.dispose(); }
  }

  // 2. D4.2: live occ2 命中时间线中带 mergedFallbackKey='root#5@2' 的 rpc-2，不双计
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    try {
      const t1 = Date.parse('2026-12-25T08:50:00Z');
      const t2 = Date.parse('2026-12-25T08:50:05Z');
      api.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 9000, outputTokens: 200, timestamp: t2, dateIsProvisional: false }],
        sessionTimeline: {
          cascadeId: 'root',
          turns: [{ turnIndex: 1, stepIndex: 1, calls: [
            { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, dateIsProvisional: false },
            { callId: 'rpc-2', mergedFallbackKey: 'root#5@2', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 9000, outputTokens: 200, timestamp: t2, dateIsProvisional: false }
          ] }]
        }
      });
      assert.match(h.tbMain.row.children[0].textContent, /In 10\.0K · Out 300/);
    } finally { api.dispose(); }
  }

  // 3. D4.5 & D4.4: 全 legacy hybridCostUSD 日四卡/汇总/周期卡显 —；带 dailyModelMap 与四卡一致；null 字段不误报；英文空格规范
  {
    const h = harness({ ag_panel_language: 'en' });
    const api = h.sandbox.__AGContextMeter;
    const dStr = new Date().toISOString().slice(0, 10);
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: { [dStr]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } },
        dailyCostBySource: { all: { [dStr]: { hybridCostUSD: 0.25 } } }
      });
      for (const id of ['t-today-cost', 't-total-cost', 't-month-cost', 't-year-cost', 'h-sum-cost']) {
        assert.equal(h.elements.get(id).textContent, '—', id);
        assert.match(h.elements.get(id).title, /Legacy mixed ≈ \$0\.2500/, id);
      }
      assert.equal(h.elements.get('h-pa-grid').children[0].children[1].textContent, '—');
      assert.doesNotMatch(h.elements.get('h-pa-reason').textContent, /\$0\.00/);
      assert.doesNotMatch(h.elements.get('h-pa-reason').textContent, /\.[A-Za-z]/);

      api.setTokenHistoryForTest({
        dailyMap: { [dStr]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } },
        dailyModelMapBySource: { all: { [dStr]: { 'gemini-4-hydrogen': { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } } } },
        dailyCostBySource: { all: { [dStr]: { hybridCostUSD: 0.25 } } }
      });
      assert.equal(
        h.elements.get('h-pa-grid').children[0].children[1].textContent,
        h.elements.get('t-today-cost').textContent.replace(/^≈\s*/, '')
      );
      assert.doesNotMatch(h.elements.get('h-pa-reason').textContent, /Legacy mixed/);

      api.setTokenHistoryForTest({
        dailyMap: { [dStr]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } },
        dailyModelMapBySource: { all: { [dStr]: { 'gemini-4-hydrogen': { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } } } },
        dailyCostBySource: { all: { [dStr]: { pricedCostUSD: null, hybridCostUSD: null } } }
      });
      assert.doesNotMatch(h.elements.get('h-pa-reason').textContent, /Legacy mixed/);
      assert.doesNotMatch(h.elements.get('h-pa-reason').textContent, /\.[A-Za-z]/);
    } finally { api.dispose(); }
  }
});

test('三轮复审回归: D1.1 升级后槽位禁复用/hydrated 升级/byId 不覆写、D4.5 混合区间均值与无多余美元符号', async () => {
  // 1a. D1.1: Poll 1 row 0 无 ID DONE(out=200) -> root#5 已同步；Poll 2 row 0 升级 rpc-0；Poll 3 全新 row 1 无 ID DONE(out=50) -> 必写 root#5@2 且页脚 Out 250
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    try {
      api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      rows = [{ stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [
        { stepIndices: [5], responseId: 'rpc-0', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } },
        { stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 50 } } }
      ];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      const row1Write = writes.find(c => c.outputTokens === 50);
      assert.equal(row1Write?.callId, 'root#5@2');
      assert.match(h.tbMain.row.children[0].textContent, /In 2\.0K · Out 250/);
    } finally { api.dispose(); }
  }

  // 1b. D1.1: 未 flush 前（syncedFinalMap 无 root#5，仅 rpc-0.mergedFallbackKey 认领）同样不得复用 root#5
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: false, error: 'offline' }; };
    try {
      api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      rows = [{ stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [
        { stepIndices: [5], responseId: 'rpc-0', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } },
        { stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 50 } } }
      ];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      const row1Write = writes.find(c => c.outputTokens === 50);
      assert.equal(row1Write?.callId, 'root#5@2');
      assert.match(h.tbMain.row.children[0].textContent, /In 2\.0K · Out 250/);
    } finally { api.dispose(); }
  }

  // 1c. D1.1: hydrated 无 generatorRowIndex 的 root#5 在同时间/同用量/兼容模型下被 rpc-0 升级收编；歧义或不同模型不收编
  {
    const t1Iso = '2026-12-25T08:50:00Z';
    const t1 = Date.parse(t1Iso);
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    try {
      api.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, date: '2026-12-25', dateSource: 'transcript', dateIsProvisional: false }]
      });
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes.at(-1)?.callId, 'rpc-0');
      assert.equal(writes.at(-1)?.mergedFallbackKey, 'root#5');
      assert.match(h.tbMain.row.children[0].textContent, /In 1\.0K · Out 100/);
    } finally { api.dispose(); }

    // 歧义（两条相同 hydrated）与不兼容模型不得收编
    const h2 = harness();
    const api2 = h2.sandbox.__AGContextMeter;
    const writes2 = [];
    Object.assign(h2.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h2.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h2.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes2.push(...calls); return { ok: true, changed: true }; };
    try {
      api2.setComposerStateForTest({
        route: 'root',
        sessionCalls: [
          { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false },
          { callId: 'root#5@2', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false }
        ]
      });
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api2.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes2.at(-1)?.callId, 'rpc-0');
      assert.equal(writes2.at(-1)?.mergedFallbackKey, undefined);
      // Confirm both hydrated slots remained unretired: a new ID-less row at step 5 must get root#5@3
      rows = [
        { stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } },
        { stepIndices: [5], status: 'DONE', createdAt: '2026-12-25T08:50:10Z', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 50 } } }
      ];
      await api2.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes2.find(c => c.outputTokens === 50)?.callId, 'root#5@3');
    } finally { api2.dispose(); }

    const h3 = harness();
    const api3 = h3.sandbox.__AGContextMeter;
    const writes3 = [];
    Object.assign(h3.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h3.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h3.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes3.push(...calls); return { ok: true, changed: true }; };
    try {
      api3.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'claude-opus-5-5', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false }]
      });
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api3.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes3.at(-1)?.mergedFallbackKey, undefined);
      assert.match(h3.tbMain.row.children[0].textContent, /In 2\.0K · Out 200/);
    } finally { api3.dispose(); }
  }

  // 1d. D1.1: buildAuthoritativeMainTurns 的 byId 别名不得覆写已存在的同名主 callId
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    try {
      const t1 = Date.parse('2026-12-25T08:50:00Z');
      api.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 75, timestamp: t1, dateIsProvisional: false }],
        sessionTimeline: {
          cascadeId: 'root',
          turns: [{ turnIndex: 1, stepIndex: 1, calls: [
            { callId: 'rpc-0', mergedFallbackKey: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, timestamp: t1, dateIsProvisional: false },
            { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 50, timestamp: t1, dateIsProvisional: false }
          ] }]
        }
      });
      assert.match(h.tbMain.row.children[0].textContent, /In 2\.0K · Out 275/);
    } finally { api.dispose(); }
  }

  // 2. D4.5: 混合区间排除 legacy-unknown 日作为 $0 均值分母；周期卡不混入 legacy 分类/模型；zh-CN/en 一致；周/月气泡无 $—/$—/d
  const fmtYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const d1 = fmtYmd(prev);
  const d2 = fmtYmd(now);
  for (const lang of ['zh-CN', 'en']) {
    const h = harness({ ag_panel_language: lang });
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.document.createElementNS = () => h.sandbox.document.createElement('svg');
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: {
          [d1]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 },
          [d2]: { total: 50000, input: 45000, output: 5000, cache: 0, steps: 1 }
        },
        dailyCostBySource: {
          all: {
            [d1]: {
              pricedCostUSD: 1.00,
              effectiveCallsCount: 1,
              byCategoryCostUSD: { inputUSD: 0.80, cacheWriteUSD: 0, cacheReadUSD: 0, outputUSD: 0.20 },
              byModelCostUSD: { 'gemini-4-hydrogen': { modelLabel: 'Hydrogen', costUSD: 1.00, calls: 1, tokens: 100000 } }
            },
            [d2]: {
              hybridCostUSD: 0.50,
              effectiveCallsCount: 1,
              byCategoryCostUSD: { inputUSD: 0.50, cacheWriteUSD: 0, cacheReadUSD: 0, outputUSD: 0 },
              byModelCostUSD: { legacy: { modelLabel: 'LegacyOnly', costUSD: 0.50, calls: 1, tokens: 50000 } }
            }
          }
        }
      });
      assert.match(h.elements.get('t-total-cost').textContent, /1\.00.*\/d|1\.00.*日均.*1\.00/, lang + ' t-total-cost');
      assert.equal(h.elements.get('h-sum-daily-avg').textContent, '$1.00', lang + ' h-sum-daily-avg');
      assert.equal(
        h.elements.get('h-sum-active-avg').textContent,
        lang === 'en' ? '$1.00 (1d)' : '$1.00 (1天)',
        lang + ' h-sum-active-avg'
      );
      if (lang === 'zh-CN') {
        assert.match(h.elements.get('h-sum-active-avg').getAttribute('data-cny-display'), /（1天）/);
      }
      assert.doesNotMatch(h.elements.get('h-pa-reason').textContent, /LegacyOnly/);
      assert.match(h.elements.get('h-pa-grid').children[1].children[1].textContent, /80% \/ 0% \/ 20%/);

      // 切换累计视图验证 cum header 与汇总一致性
      const findById = (node, targetId) => {
        if (!node) return null;
        if (node.id === targetId || node.getAttribute?.('id') === targetId) return node;
        for (const ch of (node.children || [])) {
          const hit = findById(ch, targetId);
          if (hit) return hit;
        }
        return null;
      };
      h.elements.get('h-tab-cum').click();
      const cumHeadCost = findById(h.elements.get('h-cum-box'), 'cum-head-cost');
      assert.ok(cumHeadCost, lang + ' cum-head-cost');
      assert.match(cumHeadCost.textContent, /\$1\.00/);
      assert.match(cumHeadCost.title, lang === 'en' ? /Legacy mixed ≈ \$0\.5000/ : /旧版混合值 ≈ \$0\.5000/);

      // 全部 legacy-only 日时周/月气泡不出现 $— 或 $—/d
      api.setTokenHistoryForTest({
        dailyMap: { [d2]: { total: 50000, input: 45000, output: 5000, cache: 0, steps: 1 } },
        dailyCostBySource: { all: { [d2]: { hybridCostUSD: 0.50 } } }
      });
      h.elements.get('h-tab-weekly').click();
      const weekCols = h.elements.get('h-weekly-box').children;
      assert.ok(weekCols.length > 0);
      const activeWeekCol = [...weekCols].reverse().find(c => !c.children?.[0]?.className?.includes('is-empty'));
      assert.ok(activeWeekCol, lang + ' active week col');
      activeWeekCol.getBoundingClientRect = () => ({ left: 10, top: 10, width: 10, height: 10 });
      activeWeekCol.trigger('mouseenter');
      assert.match(h.elements.get('heat-pop-det').innerHTML, /—/);
      assert.doesNotMatch(h.elements.get('heat-pop-det').innerHTML, /\$—/);

      h.elements.get('h-tab-yearly').click();
      const yearNodes = h.elements.get('h-yearly-box').children[0]?.children || [];
      const curMonthNode = yearNodes.find(n => n.children?.some(ch => ch.getAttribute?.('class') === 'bubble-current-ring'));
      assert.ok(curMonthNode, lang + ' current month node');
      curMonthNode.getBoundingClientRect = () => ({ left: 10, top: 10, width: 20, height: 20 });
      curMonthNode.trigger('mouseenter');
      assert.match(h.elements.get('heat-pop-det').innerHTML, /—/);
      assert.doesNotMatch(h.elements.get('heat-pop-det').innerHTML, /\$—/);
      assert.doesNotMatch(h.elements.get('heat-pop-det').innerHTML, /—\/d/);

      // 周期卡: raw unpriced fallback 日 + legacy-only 日 -> pricedKnownDays = 1，不显示 allPricedUnknown '—'
      api.setTokenHistoryForTest({
        dailyMap: {
          [d1]: { total: 10000, input: 9000, output: 1000, cache: 0, steps: 1 },
          [d2]: { total: 50000, input: 45000, output: 5000, cache: 0, steps: 1 }
        },
        dailyCostBySource: { all: { [d2]: { hybridCostUSD: 0.50 } } }
      });
      assert.equal(h.elements.get('h-pa-grid').children[0].children[1].textContent, lang === 'en' ? '$0.00' : '¥0.00');
    } finally { api.dispose(); }
  }
});

test('四轮复审回归: D1.1 跨轮询/流转终态保留 mergedFallbackKey 与 distinct generatorRowIndex、D4.5 dailyModelMap 未知模型不误按 Flash 计入已计价', async () => {
  const t1Iso = '2026-12-25T08:50:00Z';
  const t1 = Date.parse(t1Iso);

  // 1a. D1.1: hydrated root#5 -> Poll 1 升级为 rpc-0（已同步）-> Poll 2 重报 rpc-0 + 新无 ID 行，不得丢失 mergedFallbackKey 或复用 root#5
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    try {
      api.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false }]
      });
      rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [
        { stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } },
        { stepIndices: [5], status: 'DONE', createdAt: '2026-12-25T08:50:10Z', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 50 } } }
      ];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes.find(c => c.outputTokens === 50)?.callId, 'root#5@2');
      assert.match(h.tbMain.row.children[0].textContent, /In 2\.0K · Out 150/);
    } finally { api.dispose(); }
  }

  // 1b. D1.1: streaming root#5 -> streaming rpc-0 -> final rpc-0 -> 新无 ID 行，streaming->final 不得丢失 mergedFallbackKey
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    try {
      api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      rows = [{ stepIndices: [5], status: 'streaming', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 20 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], responseId: 'rpc-s', status: 'streaming', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 40 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [{ stepIndices: [5], responseId: 'rpc-s', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      rows = [
        { stepIndices: [5], responseId: 'rpc-s', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } },
        { stepIndices: [5], status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }
      ];
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      const rpcFinal = writes.find(c => c.callId === 'rpc-s');
      assert.equal(rpcFinal?.mergedFallbackKey, 'root#5');
      assert.ok(writes.some(c => c.callId === 'root#5@2'));
      assert.match(h.tbMain.row.children[0].textContent, /In 2\.0K · Out 200/);
    } finally { api.dispose(); }
  }

  // 1c. D1.1: rpc-0 已有 mergedFallbackKey='root#4' 时重报不得丢失，且同时间戳同用量不同 generatorRowIndex 不得被核心层折叠
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    let rows = [{ stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }];
    const writes = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    try {
      api.setComposerStateForTest({
        route: 'root',
        sessionCalls: [
          { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false },
          { callId: 'rpc-0', mergedFallbackKey: 'root#4', cascadeId: 'root', stepIndex: 4, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false }
        ]
      });
      await api.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes.find(c => c.callId === 'rpc-0')?.mergedFallbackKey, 'root#4');
    } finally { api.dispose(); }

    const h2 = harness();
    const api2 = h2.sandbox.__AGContextMeter;
    const writes2 = [];
    rows = [
      { stepIndices: [5], status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } },
      { stepIndices: [5], responseId: 'rpc-0', status: 'DONE', createdAt: t1Iso, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }
    ];
    Object.assign(h2.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h2.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h2.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes2.push(...calls); return { ok: true, changed: true }; };
    try {
      api2.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, created_at: t1Iso, dateIsProvisional: false }]
      });
      await api2.pollForAudit(); await new Promise(r => setImmediate(r));
      assert.equal(writes2.length, 2);
      assert.match(h2.tbMain.row.children[0].textContent, /In 2\.0K · Out 200/);
    } finally { api2.dispose(); }
  }

  // 2. D4.5: dailyModelMap 中的未知模型不得借 calculateReferenceModelCost 默认回退成 Flash 计入 pricedCostUSD
  {
    const fmtYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const now = new Date();
    const d1 = fmtYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    const d2 = fmtYmd(now);
    const h = harness({ ag_panel_language: 'en' });
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.document.createElementNS = () => h.sandbox.document.createElement('svg');
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: {
          [d1]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 },
          [d2]: { total: 50000, input: 45000, output: 5000, cache: 0, steps: 1 }
        },
        dailyModelMap: {
          [d2]: { 'unknown-model-xyz': { total: 50000, input: 45000, output: 5000, cache: 0, steps: 1 } }
        },
        dailyCostBySource: {
          all: {
            [d1]: { pricedCostUSD: 1.00, effectiveCallsCount: 1 },
            [d2]: { hybridCostUSD: 0.50, effectiveCallsCount: 1 }
          }
        }
      });
      assert.equal(h.elements.get('h-sum-cost').textContent, '≈ $1.00');
      assert.equal(h.elements.get('h-sum-daily-avg').textContent, '$0.50');
      assert.equal(h.elements.get('h-sum-active-avg').textContent, '$0.50 (2d)');
      assert.equal(h.elements.get('h-pa-grid').children[0].children[1].textContent, '$1.00');
    } finally { api.dispose(); }
  }
});

test('五轮复审回归: R4 D1.1 无残余字段污染/防复活 CANCELED/冷水合去重与高修订退役、R6 未来日/仅失败日/zh-TW、R7c D4.2 失败防翻', async () => {
  const mkPoll = () => {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    const writes = [];
    let rows = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    return { h, api, writes, setRows: r => { rows = r; }, poll: async () => { await api.pollForAudit(); await new Promise(r => setImmediate(r)); } };
  };

  // R4a: rev=2 DONE(out=200, cw=0) 遇同 row 迟到 rev=1 FAILED(error) / cw=5000 不残留 error 或 cacheWriteTokens
  {
    const c = mkPoll();
    try {
      c.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      c.setRows([{ stepIndices: [5], sourceRevision: 2, status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }]);
      await c.poll();
      c.setRows([{ stepIndices: [5], responseId: 'rpc-clean', sourceRevision: 1, status: 'FAILED', error: 'stale err', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, cacheCreationInputTokens: 5000, outputTokens: 0 } } }]);
      await c.poll();
      const last = c.writes.at(-1);
      assert.equal(last.callId, 'rpc-clean');
      assert.equal(last.outputTokens, 200);
      assert.equal(last.error ?? null, null);
      assert.equal(last.cacheWriteTokens ?? 0, 0);
      assert.doesNotMatch(c.h.tbMain.row.children[0].textContent, /失败已剔除/);
    } finally { c.api.dispose(); }
  }

  // R4b: rev=2 CANCELED 遇同 row 迟到 rev=1 DONE 不得复活计费
  {
    const c = mkPoll();
    try {
      c.api.setComposerStateForTest({ route: 'root', sessionCalls: [] });
      c.setRows([{ stepIndices: [5], sourceRevision: 2, status: 'CANCELED', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 0 } } }]);
      await c.poll();
      c.setRows([{ stepIndices: [5], responseId: 'rpc-cancel', sourceRevision: 1, status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }]);
      await c.poll();
      const last = c.writes.at(-1);
      assert.equal(last.callId, 'rpc-cancel');
      assert.equal(last.status, 'canceled');
      assert.equal(last.outputTokens, 0);
      assert.equal(last.costUSD || 0, 0);
    } finally { c.api.dispose(); }
  }

  // R4c: 冷水合 provisional 无 ID 行不复制为 @2；冷水合 rev=1 遇显式 rev=2 缩量干净退役
  {
    const c = mkPoll();
    try {
      c.api.setSessionCallsForTest([
        { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true }
      ], { route: 'root', replace: true });
      c.setRows([{ stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }]);
      await c.poll();
      assert.match(c.h.tbMain.row.children[0].textContent, /In 1\.0K · Out 100/);
      assert.equal(c.writes.some(w => w.callId === 'root#5@2'), false);
    } finally { c.api.dispose(); }

    const c2 = mkPoll();
    try {
      const ts = '2026-12-25T08:50:00Z';
      c2.api.setSessionCallsForTest([
        { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, sourceRevision: 1, created_at: ts, timestamp: Date.parse(ts), dateIsProvisional: false }
      ], { route: 'root', replace: true });
      c2.setRows([{ stepIndices: [5], responseId: 'rpc-up', status: 'DONE', sourceRevision: 2, created_at: ts, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 50 } } }]);
      await c2.poll();
      assert.match(c2.h.tbMain.row.children[0].textContent, /In 1\.0K · Out 50/);
    } finally { c2.api.dispose(); }
  }

  // R6: 未来日排除、旧日+仅失败日维持 —、zh-TW 繁体与 USD 币种
  {
    const fmtYmd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const now = new Date();
    const today = fmtYmd(now);
    const tomorrow = fmtYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const h = harness({ ag_panel_language: 'en' });
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.document.createElementNS = () => h.sandbox.document.createElement('svg');
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: {
          [today]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 },
          [tomorrow]: { total: 200000, input: 180000, output: 20000, cache: 0, steps: 1 }
        },
        dailyCostBySource: {
          all: {
            [today]: { pricedCostUSD: 1.00, effectiveCallsCount: 1 },
            [tomorrow]: { pricedCostUSD: 2.00, effectiveCallsCount: 1 }
          }
        }
      });
      assert.equal(h.elements.get('t-total-cost').textContent, '≈ $1.00 · Avg $1.00/d');
      assert.equal(h.elements.get('h-sum-cost').textContent, '≈ $1.00');
      assert.equal(h.elements.get('h-sum-daily-avg').textContent, '$1.00');
      assert.equal(h.elements.get('h-pa-grid').children[0].children[1].textContent, '$1.00');

      // 旧混合日 + 仅失败日
      const dPrev = fmtYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
      api.setTokenHistoryForTest({
        dailyMap: { [dPrev]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } },
        dailyCostBySource: {
          all: {
            [dPrev]: { hybridCostUSD: 0.25 },
            [today]: { pricedCostUSD: 0, failedCallsCount: 1 }
          }
        }
      });
      assert.equal(h.elements.get('t-total-cost').textContent, '—');
      assert.equal(h.elements.get('h-sum-cost').textContent, '—');
      assert.equal(h.elements.get('h-sum-active-avg').textContent, '—');
      assert.equal(h.elements.get('h-pa-grid').children[0].children[1].textContent, '—');
    } finally { api.dispose(); }

    const hTw = harness({ ag_panel_language: 'zh-TW' });
    const apiTw = hTw.sandbox.__AGContextMeter;
    hTw.sandbox.document.createElementNS = () => hTw.sandbox.document.createElement('svg');
    try {
      hTw.elements.get('panel-tokens').hidden = false;
      apiTw.setTokenHistoryForTest({
        dailyMap: { [today]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } },
        dailyCostBySource: { all: { [today]: { hybridCostUSD: 0.25 } } }
      });
      assert.match(hTw.elements.get('t-total-cost').title, /舊版混合值/);
      assert.doesNotMatch(hTw.elements.get('t-total-cost').title, /已计价|旧版/);
      assert.doesNotMatch(hTw.elements.get('h-pa-title').textContent, /选|测/);
      assert.doesNotMatch(hTw.elements.get('h-pa-reason').textContent, /[¥计旧选损缓]/);
      apiTw.setTokenHistoryForTest({
        dailyMap: { [today]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 } },
        dailyCostBySource: { all: { [today]: { pricedCostUSD: 1.00, effectiveCallsCount: 1 } } }
      });
      assert.equal(hTw.elements.get('h-pa-grid').children[0].children[1].textContent, '$1.00');
      assert.doesNotMatch(hTw.elements.get('h-pa-reason').textContent, /¥/);
    } finally { apiTw.dispose(); }
  }

  // R7c (D4.2): 时间线 failed 不被无 outcomeStatus / 无 revision 的旧 final 翻转成成功
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    try {
      api.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'rpc-f', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200 }],
        sessionTimeline: {
          cascadeId: 'root',
          turns: [{ turnIndex: 1, stepIndex: 1, calls: [{ callId: 'rpc-f', cascadeId: 'root', stepIndex: 5, status: 'failed', outcomeStatus: 'failed', error: 'timeout', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 0 }] }]
        }
      });
      assert.match(h.tbMain.row.children[0].textContent, /失败已剔除/);
    } finally { api.dispose(); }
  }
});

test('六轮复审回归: R4-F1/F2 冷水合 provisional 多槽与显式 ID 退役、R6-F1 zh-TW/en 子视图本地化与 USD、R6-F2 未来日排除、R6-F3 仅 dailyCostMap 旧混合日', async () => {
  const mkPoll = () => {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    const writes = [];
    let rows = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    return { h, api, writes, setRows: r => { rows = r; }, poll: async () => { await api.pollForAudit(); await new Promise(r => setImmediate(r)); } };
  };

  // R4-F1: 冷水合 2 条同量无时间 provisional 行，首次 requestPoll 复用既有 2 槽，不新增 @3/@4
  {
    const c = mkPoll();
    try {
      c.api.setSessionCallsForTest([
        { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true },
        { callId: 'root#5@2', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true }
      ], { route: 'root', replace: true });
      c.setRows([
        { stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } },
        { stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }
      ]);
      await c.poll();
      assert.equal(c.writes.some(w => /@[34]$/.test(w.callId)), false);
      assert.match(c.h.tbMain.row.children[0].textContent, /In 2\.0K · Out 200/);
    } finally { c.api.dispose(); }
  }

  // R4-F2 (a/b/c/d): 冷水合旧槽遇显式 responseId 退役合并为 1 条
  {
    const ts = '2026-12-25T08:50:00Z';
    const cases = [
      ['a', [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'streaming', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 20, created_at: ts, timestamp: Date.parse(ts), dateIsProvisional: false }],
        [{ stepIndices: [5], responseId: 'rpc-norev-up', status: 'DONE', createdAt: ts, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }], 200, null],
      ['b', [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true }],
        [{ stepIndices: [5], responseId: 'rpc-prov-up', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }], 100, null],
      ['c', [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'streaming', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 20, created_at: ts, timestamp: Date.parse(ts), dateIsProvisional: false }],
        [{ stepIndices: [5], responseId: 'rpc-rev2-up', sourceRevision: 2, status: 'DONE', createdAt: ts, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 200 } } }], 200, null],
      ['d', [{ callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', outcomeStatus: 'success', sourceRevision: 2, model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: ts, timestamp: Date.parse(ts), dateIsProvisional: false }],
        [{ stepIndices: [5], responseId: 'rpc-stale', sourceRevision: 1, status: 'FAILED', error: 'late', createdAt: ts, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 0 } } }], 200, undefined]
    ];
    for (const [label, seed, rows, expectOut, expectErr] of cases) {
      const c = mkPoll();
      try {
        c.api.setSessionCallsForTest(seed, { route: 'root', replace: true });
        c.setRows(rows);
        await c.poll();
        assert.match(c.h.tbMain.row.children[0].textContent, new RegExp(`In 1\\.0K · Out ${expectOut}`), 'R4-F2 ' + label);
        assert.equal(c.writes.length, 1, 'R4-F2 write count ' + label);
        assert.equal(c.writes[0].outputTokens, expectOut, 'R4-F2 out ' + label);
        if (expectErr === undefined) {
          assert.equal(c.writes[0].error ?? null, null, 'R4-F2 no error ' + label);
        }
      } finally { c.api.dispose(); }
    }
  }

  // R6-F1: zh-TW 与 en 在 renderSessionCost、renderTurnFooterStats、renderRouteAdvisorCard 无简体/¥ 泄露
  const fmtYmd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const today = fmtYmd(now);
  const tomorrow = fmtYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  {
    const hTw = harness({ ag_panel_language: 'zh-TW' });
    try {
      hTw.sandbox.__AGContextMeter.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'c1', cascadeId: 'root', stepIndex: 1, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 10000, outputTokens: 500, created_at: today + 'T08:00:00Z' }]
      });
      const raBadge = hTw.elements.get('ctx-ra-badge').textContent;
      const raReason = hTw.elements.get('ctx-ra-reason').textContent;
      const footerPrice = hTw.tbMain.row.children[0]?.getAttribute('data-ag-price') || '';
      const footerTitle = hTw.tbMain.row.children[0]?.title || '';
      assert.doesNotMatch(raBadge + raReason + footerPrice + footerTitle, /[¥实测缓存计费轮调用会话剔]/);
      assert.match(raBadge, /\$/);
      assert.match(footerPrice, /\$/);
    } finally { hTw.sandbox.__AGContextMeter.dispose(); }

    const hEn = harness({ ag_panel_language: 'en' });
    try {
      hEn.sandbox.__AGContextMeter.setComposerStateForTest({
        route: 'root',
        sessionCalls: [{ callId: 'c1', cascadeId: 'root', stepIndex: 1, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 10000, outputTokens: 500, created_at: today + 'T08:00:00Z' }]
      });
      const raBadge = hEn.elements.get('ctx-ra-badge').textContent;
      const raReason = hEn.elements.get('ctx-ra-reason').textContent;
      const raRule = hEn.elements.get('ctx-ra-rule').textContent;
      assert.doesNotMatch(raBadge + raReason + raRule, /[\u4e00-\u9fff¥]/);
      assert.match(raBadge, /\$/);
    } finally { hEn.sandbox.__AGContextMeter.dispose(); }
  }

  // R6-F2: 未来日从 4 卡、汇总、周柱图与年气泡中排除
  {
    const h = harness({ ag_panel_language: 'en' });
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.document.createElementNS = () => h.sandbox.document.createElement('svg');
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: {
          [today]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 },
          [tomorrow]: { total: 200000, input: 180000, output: 20000, cache: 0, steps: 1 }
        },
        dailyCostBySource: {
          all: {
            [today]: { pricedCostUSD: 1, effectiveCallsCount: 1 },
            [tomorrow]: { pricedCostUSD: 2, effectiveCallsCount: 1 }
          }
        }
      });
      assert.equal(h.elements.get('t-total-val').textContent, '100.0K');
      assert.equal(h.elements.get('t-month-val').textContent, '100.0K');
      assert.equal(h.elements.get('t-year-val').textContent, '100.0K');
      assert.equal(h.elements.get('h-sum-tokens').textContent, '100K Tokens');
      h.elements.get('h-tab-weekly').click();
      const weekSum = h.elements.get('h-weekly-box').children
        .reduce((a, col) => a + Number(col.getAttribute?.('data-tokens') || 0), 0);
      assert.equal(weekSum, 100000);
    } finally { api.dispose(); }
  }

  // R6-F3: 仅存在于 dailyCostMap 的旧混合日在 4 卡、汇总与周期卡均显示 —
  {
    const h = harness({ ag_panel_language: 'en' });
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.document.createElementNS = () => h.sandbox.document.createElement('svg');
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: {},
        dailyCostBySource: { all: { [today]: { hybridCostUSD: 0.25 } } }
      });
      for (const id of ['t-today-cost', 't-total-cost', 't-month-cost', 't-year-cost', 'h-sum-cost']) {
        assert.equal(h.elements.get(id).textContent, '—', id);
      }
      assert.equal(h.elements.get('h-pa-grid').children[0].children[1].textContent, '—');
    } finally { api.dispose(); }
  }
});

test('七轮收口回归: R4-F1 混合序首轮不膨胀与 mergedFallbackKey 回写、R6-F2 带 summary 未来日与仅未来日 first-use-badge', async () => {
  const mkPoll = () => {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    const writes = [];
    let rows = [];
    Object.assign(h.sandbox, { AbortController, fetch: async () => ({ ok: true, json: async () => ({ generatorMetadata: rows }) }) });
    h.sandbox.window.__APP_CONFIG__ = { csrfToken: 'fake' };
    h.sandbox.window.contextMeterAPI.recordCalls = async calls => { writes.push(...calls); return { ok: true, changed: true }; };
    return { h, api, writes, setRows: r => { rows = r; }, poll: async () => { await api.pollForAudit(); await new Promise(r => setImmediate(r)); } };
  };

  // R4-F1 (a): 混合序 [explicit, id-less] Poll 1 不膨胀且 mergedFallbackKey 回写
  {
    const c = mkPoll();
    try {
      c.api.setSessionCallsForTest([
        { callId: 'root#5', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true },
        { callId: 'root#5@2', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true }
      ], { route: 'root', replace: true });
      c.setRows([
        { stepIndices: [5], responseId: 'resp-1', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } },
        { stepIndices: [5], status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }
      ]);
      await c.poll();
      assert.match(c.h.tbMain.row.children[0].textContent, /In 2\.0K · Out 200/);
      const expWrite = c.writes.find(w => w.callId === 'resp-1');
      assert.ok(expWrite, 'explicit resp-1 should be written');
      assert.match(String(expWrite.mergedFallbackKey || ''), /^root#5(?:@2)?$/);
      const writesAfterPoll1 = c.writes.length;
      await c.poll();
      assert.equal(c.writes.length, writesAfterPoll1);
    } finally { c.api.dispose(); }
  }

  // R4-F1 (b): 已同步无 mergedFallbackKey 的显式调用，后续退役旧槽位时 watermark 推进触发回写
  {
    const c = mkPoll();
    try {
      c.api.setSessionCallsForTest([
        { callId: 'root#5@2', cascadeId: 'root', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, dateIsProvisional: true }
      ], { route: 'root', replace: true });
      c.setRows([
        { stepIndices: [5], responseId: 'resp-late', status: 'DONE', chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 1000, outputTokens: 100 } } }
      ]);
      await c.poll();
      const firstWrite = c.writes.find(w => w.callId === 'resp-late');
      assert.equal(firstWrite?.mergedFallbackKey, 'root#5@2');
      const writesAfterPoll1 = c.writes.length;
      await c.poll();
      assert.equal(c.writes.length, writesAfterPoll1);
    } finally { c.api.dispose(); }
  }

  // R6-F2 (a/b): 带 summary 的未来日 4 卡不泄露 + 仅未来日 first-use-badge 不泄露 tomorrow
  const fmtYmd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const today = fmtYmd(now);
  const tomorrow = fmtYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  {
    const h = harness({ ag_panel_language: 'en' });
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.document.createElementNS = () => h.sandbox.document.createElement('svg');
    try {
      h.elements.get('panel-tokens').hidden = false;
      api.setTokenHistoryForTest({
        dailyMap: {
          [today]: { total: 100000, input: 90000, output: 10000, cache: 0, steps: 1 },
          [tomorrow]: { total: 200000, input: 180000, output: 20000, cache: 0, steps: 1 }
        },
        summary: {
          grandTotalTokens: 300000,
          monthTokens: 300000,
          yearTokens: 300000,
          totalInputTokens: 270000,
          totalOutputTokens: 30000
        },
        dailyCostBySource: {
          all: {
            [today]: { pricedCostUSD: 1, effectiveCallsCount: 1 },
            [tomorrow]: { pricedCostUSD: 2, effectiveCallsCount: 1 }
          }
        }
      });
      assert.equal(h.elements.get('t-total-val').textContent, '100.0K');
      assert.equal(h.elements.get('t-month-val').textContent, '100.0K');
      assert.equal(h.elements.get('t-year-val').textContent, '100.0K');
      assert.equal(h.elements.get('t-today-val').textContent, '100.0K');
    } finally { api.dispose(); }

    const hOnly = harness({ ag_panel_language: 'en' });
    const apiOnly = hOnly.sandbox.__AGContextMeter;
    hOnly.sandbox.document.createElementNS = () => hOnly.sandbox.document.createElement('svg');
    try {
      hOnly.elements.get('panel-tokens').hidden = false;
      apiOnly.setTokenHistoryForTest({
        firstUseDate: tomorrow,
        dailyMap: {
          [tomorrow]: { total: 200000, input: 180000, output: 20000, cache: 0, steps: 1 }
        },
        summary: {
          grandTotalTokens: 200000,
          firstUseDate: tomorrow
        }
      });
      assert.equal(hOnly.elements.get('first-use-badge').textContent.includes(tomorrow), false);
      assert.equal(hOnly.elements.get('t-total-val').textContent, '0');
    } finally { apiOnly.dispose(); }
  }
});
