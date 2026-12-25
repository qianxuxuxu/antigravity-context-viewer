const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), core = require('./meter-core');
const source = fs.readFileSync(require('node:path').join(__dirname, 'meter-renderer.js'), 'utf8');
function session(unknown = 0) { return { groups: Object.fromEntries(['user', 'assistant', 'thinking', 'tools', 'summaries', 'system', 'definitions'].map(k => [k, core.empty()])), total: { chars: 100, low: 10, high: 50 }, attachmentTotal: core.empty(), attachments: unknown ? [{ name: '<img onerror=bad>', status: 'unknown', unknownParts: ['图像 token 未知'], chars: 0, source: 'user' }] : [], unknownFiles: unknown, steps: 10, userMessages: 2, assistantMessages: 3 }; }
function harness(scanSession = session(), extraSandbox = null) {
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  const element = () => {
    const attrs = new Map();
    const props = new Map();
    const el = {
      style: {
        display: '',
        opacity: '',
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [], hidden: false, textContent: '',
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
        contains(c) {
          return (attrs.get('class') || '').split(/\s+/).includes(c);
        }
      },
      addEventListener(type, fn) {
        if (!listeners.has(el)) listeners.set(el, new Map());
        listeners.get(el).set(type, fn);
      },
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
        if (myId && docElements.get(myId) === this) {
          docElements.delete(myId);
        }
      },
      appendChild(x) {
        if (x) {
          x.parentElement = this;
          this.children.push(x);
          const xId = x.id || (typeof x.getAttribute === 'function' ? x.getAttribute('id') : null);
          if (xId) docElements.set(xId, x);
        }
      },
      querySelectorAll(sel) {
        const found = [];
        const check = node => {
          if (!node) return;
          if (sel === '#ag-wco-spacer' && (node.id === 'ag-wco-spacer' || node.getAttribute?.('id') === 'ag-wco-spacer')) {
            found.push(node);
          }
          if (Array.isArray(node.children)) {
            for (const child of node.children) check(child);
          }
        };
        for (const child of this.children) check(child);
        return found;
      },
      replaceChildren() { this.children = []; },
      click() { listeners.get(el)?.get('click')?.(); },
      getBoundingClientRect() { return { left: 100, top: 100, width: 10, height: 10, right: 110, bottom: 110 }; },
      trigger(type, ev = {}) { listeners.get(el)?.get(type)?.(ev); }
    };
    return el;
  };
  const host = element(); host.attachShadow = () => ({ set innerHTML(value) { }, getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); } });
  const pending = [], scans = [], timers = [];
  const docListeners = new Map();
  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111' },
    document: {
      createElement: () => element(),
      getElementById: id => docElements.get(id) || null,
      documentElement: { appendChild() { } },
      addEventListener(type, fn) {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        docListeners.get(type)?.delete(fn);
      },
      dispatchEvent(ev) {
        const type = ev?.type || ev;
        for (const fn of (docListeners.get(type) || [])) fn(ev);
      },
      hidden: false
    },
    window: { __APP_CONFIG__: { csrfToken: 'test' }, contextMeterAPI: { scan: id => new Promise(resolve => scans.push({ id, resolve })) } },
    __AGContextMeterCore: core,
    AbortController,
    Date,
    setTimeout: () => 1,
    clearTimeout() { },
    setInterval(callback) { timers.push(callback); return 1; },
    clearInterval() { },
    fetch(url, options) { return new Promise(resolve => pending.push({ url, options, resolve })); },
    ...(extraSandbox && typeof extraSandbox === 'object' ? extraSandbox : {})
  };
  // First createElement call is the host; later calls are safe text-only file rows.
  let first = true; sandbox.document.createElement = () => { if (first) { first = false; return host; } return element(); };
  vm.createContext(sandbox); vm.runInContext(source, sandbox);
  return { sandbox, host, pending, scans, elements, tick: () => timers[0](), flush: () => new Promise(resolve => setImmediate(resolve)), finishScan(i = 0) { scans[i].resolve({ ok: true, data: { session: scanSession, scannedAt: Date.now(), latest: null } }); } };
}
function response(chatModel) { return { ok: true, json: async () => ({ generatorMetadata: [{ chatModel }] }) }; }

test('late old request and old full-scan responses cannot contaminate a newly selected chat', async () => {
  const h = harness(); h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222'; h.tick();
  assert.equal(h.pending[0].options.signal.aborted, true);
  h.pending[1].resolve(response({ usage: { inputTokens: 10000 } })); h.finishScan(1); await h.flush();
  h.pending[0].resolve(response({ usage: { inputTokens: 900000 } })); h.scans[0].resolve({ ok: true, data: { session: session(1), latest: null, scannedAt: Date.now() } }); await h.flush();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().latest.actual, 10000); assert.equal(h.sandbox.__AGContextMeter.snapshot().scan.session.unknownFiles, 0); h.sandbox.__AGContextMeter.dispose();
});
test('server overflow dominates low client estimate, missing images and successful old usage', async () => {
  const h = harness(session(1)); h.finishScan();
  h.pending[0].resolve(response({ usage: { inputTokens: 9000 }, chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 127117, maxContextTokens: 256000 } }, retryInfos: [{ error: 'The input token count exceeds the maximum number of tokens allowed 1048576.' }] })); await h.flush();
  assert.match(h.elements.get('amount').textContent, /服务端超限/); assert.match(h.elements.get('status').textContent, /本地估算不可靠/); assert.match(h.elements.get('percent').textContent, /不提供/); assert.doesNotMatch(h.elements.get('status').textContent, /生成中|充足|正常/); h.sandbox.__AGContextMeter.dispose();
});
test('a visible newer failure is not cleared by polling old successful metadata', async () => {
  const s = session(); s.currentError = { index: 907, text: 'The input token count exceeds the maximum number of tokens allowed 1048576.' };
  const h = harness(s); h.finishScan(); await h.flush();
  h.pending[0].resolve(response({ usage: { inputTokens: 120000 } })); await h.flush();
  assert.match(h.elements.get('amount').textContent, /服务端超限/); assert.equal(h.sandbox.__AGContextMeter.snapshot().latest.actual, null); h.sandbox.__AGContextMeter.dispose();
});
test('backend estimate never becomes a capacity percentage', async () => {
  const h = harness(); h.finishScan(); h.pending[0].resolve(response({ chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 1000, maxContextTokens: 256000 } } })); await h.flush();
  assert.match(h.elements.get('percent').textContent, /不提供/); assert.match(h.elements.get('amount').textContent, /真实量未知/); h.sandbox.__AGContextMeter.dispose();
});
test('failed history scan stays explicitly incomplete instead of claiming there were no attachments', async () => {
  const h = harness(); h.scans[0].resolve({ ok: false, error: 'missing file' }); h.pending[0].resolve({ ok: false, status: 503 }); await h.flush();
  assert.equal(h.elements.get('session-total').textContent, '扫描未完成'); assert.match(h.elements.get('coverage').textContent, /missing file/); h.sandbox.__AGContextMeter.dispose();
});
test('home screen clears previous conversation and cancels in-flight requests', () => {
  const h = harness(); h.sandbox.location.pathname = '/'; h.tick(); assert.equal(h.sandbox.__AGContextMeter.snapshot().scan, null); assert.equal(h.pending[0].options.signal.aborted, true); h.sandbox.__AGContextMeter.dispose();
});
test('badge renders visual progress bar and concise context number when unhovered', async () => {
  const h = harness(); h.finishScan();
  h.pending[0].resolve(response({ usage: { inputTokens: 214624, outputTokens: 1454 }, chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } } })); await h.flush();
  assert.equal(h.elements.get('bar-fill').style.width, '84.40546875%');
  assert.match(h.elements.get('amount').textContent, /^216(?:\.1)?K \(84%\)$/);
  assert.match(h.elements.get('hover-extra').textContent, /\/ 256K/);
  assert.equal(h.elements.get('key-used').textContent, '216.1K (84.4%)');
  assert.equal(h.elements.get('key-limit').textContent, '256K');
  assert.match(h.elements.get('key-remaining').textContent, /39\.9K \(15\.6%\)/);
  assert.match(h.elements.get('key-takeaway').textContent, /已使用 84\.4%/);
  assert.equal(h.elements.get('key-badge').textContent, '偏高');
  h.sandbox.__AGContextMeter.dispose();
});
test('key summary card shows overflow alert and zeroes remaining when exceeded', async () => {
  const h = harness(); h.finishScan();
  h.pending[0].resolve(response({ retryInfos: [{ error: 'The input token count exceeds the maximum number of tokens allowed 1048576.' }] })); await h.flush();
  assert.equal(h.elements.get('bar-fill').style.width, '100%');
  assert.equal(h.elements.get('amount').textContent, '服务端超限');
  assert.equal(h.elements.get('key-badge').textContent, '已超限');
  assert.equal(h.elements.get('key-remaining').textContent, '0 (已溢出)');
  assert.match(h.elements.get('key-takeaway').textContent, /已超出服务端最大限制/);
  h.sandbox.__AGContextMeter.dispose();
});
test('theme mode switches freely between light and dark', () => {
  const h = harness();
  assert.equal(typeof h.sandbox.__AGContextMeter.theme(), 'string');
  h.sandbox.__AGContextMeter.setTheme('light');
  assert.equal(h.sandbox.__AGContextMeter.theme(), 'light');
  h.sandbox.__AGContextMeter.setTheme('dark');
  assert.equal(h.sandbox.__AGContextMeter.theme(), 'dark');
  h.sandbox.__AGContextMeter.dispose();
});
test('speed badge and speed summary card accurately render model output speed and duration', async () => {
  const h = harness(); h.finishScan();
  h.pending[0].resolve(response({
    timeToFirstToken: '8.395092700s',
    streamingDuration: '12.902455200s',
    usage: {
      inputTokens: 4335,
      outputTokens: 2388,
      thinkingOutputTokens: 1260,
      responseOutputTokens: 1128
    },
    chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } }
  }));
  await h.flush();
  assert.equal(h.elements.get('speed-amount').textContent, '185.1 tok/s');
  assert.match(h.elements.get('speed-hover-extra').textContent, /21\.3s/);
  assert.match(h.elements.get('badge-speed').title, /185\.1 tok\/s/);
  assert.equal(h.elements.get('speed-val').textContent, '185.1 tok/s');
  assert.equal(h.elements.get('speed-duration').textContent, '21.3s');
  assert.equal(h.elements.get('speed-ttft').textContent, '8.4s');
  assert.match(h.elements.get('speed-tokens').textContent, /2,388 tok/);
  assert.equal(h.elements.get('speed-badge').textContent, '⚡ 83.7 分 · A');
  assert.match(h.elements.get('speed-takeaway').textContent, /83\.8 分|整体均速 112\.1 tok\/s/);
  h.sandbox.__AGContextMeter.dispose();
});
test('decoupled dual panels and hover switching between context and tokens', () => {
  const h = harness();
  const bContext = h.elements.get('badge');
  const bSpeed = h.elements.get('badge-speed');
  const bTokens = h.elements.get('badge-tokens');
  const pContext = h.elements.get('panel');
  const pTokens = h.elements.get('panel-tokens');

  assert.ok(pContext);
  assert.ok(pTokens);
  assert.equal(pContext.hidden, true);
  assert.equal(pTokens.hidden, true);

  // Click Context badge -> opens context panel only
  bContext.click();
  assert.equal(pContext.hidden, false);
  assert.equal(pTokens.hidden, true);

  // Hover over Tokens badge while open -> does NOT accidentally switch (anti-misclick)
  bTokens.trigger('mouseenter');
  assert.equal(pContext.hidden, false);
  assert.equal(pTokens.hidden, true);

  // Left click on Tokens badge -> switches to tokens panel
  bTokens.click();
  assert.equal(pContext.hidden, true);
  assert.equal(pTokens.hidden, false);

  // Hover over Speed / Context badge -> does NOT switch back
  bSpeed.trigger('mouseenter');
  bContext.trigger('mouseenter');
  assert.equal(pContext.hidden, true);
  assert.equal(pTokens.hidden, false);

  // Left click Context badge -> switches back to context panel
  bContext.click();
  assert.equal(pContext.hidden, false);
  assert.equal(pTokens.hidden, true);

  // Close button closes context panel
  h.elements.get('close').click();
  assert.equal(pContext.hidden, true);
  assert.equal(pTokens.hidden, true);

  h.sandbox.__AGContextMeter.dispose();
});

test('circular ring indicator and 3-layer tooltip bubble match reference hierarchy on hover and focus', async () => {
  const h = harness(); h.finishScan();
  h.pending[0].resolve(response({
    usage: { inputTokens: 36500, outputTokens: 500 },
    chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 475000 } }
  }));
  await h.flush();

  const ringFill = h.elements.get('ring-fill');
  const tip = h.elements.get('context-tooltip');
  const tipTitle = h.elements.get('ctx-tip-title');
  const tipPct = h.elements.get('ctx-tip-pct');
  const tipDetail = h.elements.get('ctx-tip-detail');
  const badge = h.elements.get('badge');

  assert.equal(ringFill.getAttribute('data-ring-state'), 'determinate');
  // 37k / 475k = 7.789% -> rounds to 8% used (92% remaining)
  assert.equal(tipTitle.textContent, '上下文窗口：');
  assert.equal(tipPct.textContent, '8% 已用（剩余 92%）');
  assert.equal(tipDetail.textContent, '已用 37k token，共 475k');

  // Hover opens tooltip, mouseleave closes
  assert.equal(tip.getAttribute('data-visible'), 'false');
  badge.trigger('mouseenter');
  assert.equal(tip.getAttribute('data-visible'), 'true');
  badge.trigger('mouseleave');
  assert.equal(tip.getAttribute('data-visible'), 'false');

  // Keyboard focus opens tooltip, blur closes
  badge.trigger('focus');
  assert.equal(tip.getAttribute('data-visible'), 'true');
  badge.trigger('blur');
  assert.equal(tip.getAttribute('data-visible'), 'false');

  h.sandbox.__AGContextMeter.dispose();
});

test('unknown capacity and estimated states never draw ring as 0% or 100% and preserve estimation labels', async () => {
  const h = harness(); h.finishScan();
  // Case 1: estimated only, no actual server usage
  h.pending[0].resolve(response({
    chatStartMetadata: { contextWindowMetadata: { estimatedTokensUsed: 42000, maxContextTokens: 256000 } }
  }));
  await h.flush();

  const ringFill = h.elements.get('ring-fill');
  const tipTitle = h.elements.get('ctx-tip-title');
  const tipPct = h.elements.get('ctx-tip-pct');
  const tipDetail = h.elements.get('ctx-tip-detail');

  assert.equal(ringFill.getAttribute('data-ring-state'), 'estimated');
  assert.equal(ringFill.getAttribute('stroke-dasharray'), '3.2 4.97');
  assert.match(tipTitle.textContent, /本地估算/);
  assert.match(tipPct.textContent, /仅估算/);
  assert.match(tipDetail.textContent, /≈ 42k token，共 256k/);

  h.sandbox.__AGContextMeter.dispose();
});

test('progressive width collapse transitions smoothly across 4 stages with hysteresis and preserves full access in ring-only mode', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;

  assert.equal(api.getLayoutMode(), 'wide');
  // Collapse wide -> compact (<195)
  assert.equal(api.setAvailableWidthForTest(180), 'compact');
  // Hysteresis deadband: 200 (<210) stays compact instead of oscillating back to wide
  assert.equal(api.setAvailableWidthForTest(200), 'compact');
  // Expand back to wide (>=210)
  assert.equal(api.setAvailableWidthForTest(215), 'wide');

  // Collapse to minimal (<135)
  assert.equal(api.setAvailableWidthForTest(120), 'minimal');
  assert.equal(api.setAvailableWidthForTest(142), 'minimal'); // hysteresis (<150)

  // Collapse to ring-only (<68)
  assert.equal(api.setAvailableWidthForTest(55), 'ring-only');
  assert.equal(api.setAvailableWidthForTest(75), 'ring-only'); // hysteresis (<82)
  assert.equal(api.setAvailableWidthForTest(90), 'minimal');

  // In ring-only mode, clicking the ring opens context panel, and overflow menu reaches token stats
  api.setAvailableWidthForTest(50);
  h.elements.get('badge').click();
  assert.equal(h.elements.get('panel').hidden, false);
  h.elements.get('overflow-tokens-btn')?.click();
  assert.equal(h.elements.get('panel').hidden, true);
  assert.equal(h.elements.get('panel-tokens').hidden, false);
  h.elements.get('overflow-context-btn')?.click();
  assert.equal(h.elements.get('panel').hidden, false);

  api.dispose();
});

test('window controls overlay spacer, convPane flex-grow self-healing, and clean dispose', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const pkgVersion = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version;
  assert.equal(api.version, pkgVersion);

  // 1. Antigravity 1.x: class contains 'top-0'
  const cluster1x = h.sandbox.document.createElement();
  cluster1x.className = 'absolute right-0 top-0 z-50 flex items-center';
  cluster1x.getBoundingClientRect = () => ({ top: 0, left: 1200, right: 1440, bottom: 40, width: 240, height: 40 });
  const auxToggle1x = h.sandbox.document.createElement();
  auxToggle1x.setAttribute('data-testid', 'toggle-aux-sidebar');
  auxToggle1x.closest = sel => sel.includes('top-0') ? cluster1x : null;

  h.sandbox.document.querySelector = sel => {
    if (sel.includes('toggle-aux-sidebar')) return auxToggle1x;
    return null;
  };
  assert.equal(api.findTopRightClusterForTest(), cluster1x, 'Must detect Antigravity 1.x cluster with top-0 class');

  // 2. Antigravity 2.x: top: 0px is inline style, class has no top-0
  const cluster2x = h.sandbox.document.createElement();
  cluster2x.className = 'absolute right-0 z-50 flex items-center shrink-0';
  cluster2x.style.top = '0px';
  cluster2x.getBoundingClientRect = () => ({ top: 0, left: 1200, right: 1440, bottom: 40, width: 240, height: 40 });
  const auxToggle2x = h.sandbox.document.createElement();
  auxToggle2x.setAttribute('data-testid', 'toggle-aux-sidebar');
  auxToggle2x.closest = sel => sel.includes('top-0') ? null : (sel.includes('right-0') ? cluster2x : null);

  h.sandbox.document.querySelector = sel => {
    if (sel.includes('toggle-aux-sidebar')) return auxToggle2x;
    return null;
  };
  assert.equal(api.findTopRightClusterForTest(), cluster2x, 'Must detect Antigravity 2.x cluster with style="top: 0px;"');

  // 3. Fallback when auxToggle is missing: matches cluster2x via fallback selector
  h.sandbox.document.querySelector = sel => {
    if (sel === 'div.absolute.right-0.z-50') return cluster2x;
    return null;
  };
  assert.equal(api.findTopRightClusterForTest(), cluster2x, 'Fallback must find top-right cluster');

  // 4. Safety: strictly reject unrelated floating layers
  // 4a. Scrollbar track (w-3, right-0.5, top-0.5)
  const scrollbar = h.sandbox.document.createElement();
  scrollbar.className = 'group absolute top-0.5 bottom-0.5 right-0.5 w-3 z-30';
  scrollbar.getBoundingClientRect = () => ({ top: 0, left: 1435, right: 1440, bottom: 800, width: 5, height: 800 });

  // 4b. Full-height side drawer / panel
  const sideDrawer = h.sandbox.document.createElement();
  sideDrawer.className = 'absolute right-0 top-12 bottom-0 w-80 bg-white';
  sideDrawer.getBoundingClientRect = () => ({ top: 48, left: 1120, right: 1440, bottom: 800, width: 320, height: 752 });

  // 4c. Bottom toast notification
  const bottomToast = h.sandbox.document.createElement();
  bottomToast.className = 'absolute right-0 bottom-4 z-50';
  bottomToast.getBoundingClientRect = () => ({ top: 760, left: 1200, right: 1440, bottom: 800, width: 240, height: 40 });

  for (const unrelated of [scrollbar, sideDrawer, bottomToast]) {
    h.sandbox.document.querySelector = sel => {
      if (sel === 'div.absolute.right-0.z-50') return unrelated;
      return null;
    };
    assert.equal(api.findTopRightClusterForTest(), null, `Must safely reject unrelated floating element: ${unrelated.className}`);
  }

  // 5. WCO spacer width calculation & mounting on Windows (at top: 0px, no top-0 class)
  h.sandbox.document.querySelector = sel => {
    if (sel.includes('toggle-aux-sidebar')) return auxToggle2x;
    return null;
  };
  const wcoWidth = api.computeWindowControlsWidthForTest(cluster2x);
  assert.equal(wcoWidth, 138, 'Windows with no menubar should allocate 138px for titleBarOverlay');

  api.syncWindowControlsOverlayForTest();
  assert.equal(cluster2x.children.length, 1);
  const spacer = cluster2x.children[0];
  assert.equal(spacer.id, 'ag-wco-spacer');
  assert.equal(spacer.style.cssText, 'width:138px;height:100%;flex-shrink:0;pointer-events:none;');
  assert.equal(h.sandbox.document.getElementById('ag-wco-spacer'), spacer, 'ag-wco-spacer must be accessible in document');

  // 6. When toolbar moves down (top >= 20), findTopRightCluster returns null, and syncWindowControlsOverlay removes the old spacer
  cluster2x.style.top = '25px';
  cluster2x.getBoundingClientRect = () => ({ top: 25, left: 1200, right: 1440, bottom: 65, width: 240, height: 40 });
  assert.equal(api.findTopRightClusterForTest(), null, 'findTopRightCluster must return null when toolbar moves down to top >= 20');
  api.syncWindowControlsOverlayForTest();
  assert.equal(cluster2x.children.length, 0, 'Spacer must be cleanly removed from toolbar when moved down');
  assert.equal(h.sandbox.document.getElementById('ag-wco-spacer'), null, 'ag-wco-spacer must be removed from document');

  // 7. Standalone compute check: when top menu bar is present (top >= 20), WCO width is 0
  const clusterWithMenu = h.sandbox.document.createElement();
  clusterWithMenu.className = 'absolute right-0 z-50 flex items-center shrink-0';
  clusterWithMenu.style.top = '35px';
  clusterWithMenu.getBoundingClientRect = () => ({ top: 35, left: 1200, right: 1440, bottom: 75, width: 240, height: 40 });
  assert.equal(api.computeWindowControlsWidthForTest(clusterWithMenu), 0);

  // 8. On macOS (Darwin/MacIntel), WCO width is 0
  h.sandbox.navigator = { platform: 'MacIntel' };
  assert.equal(api.computeWindowControlsWidthForTest(cluster2x), 0);
  api.dispose();
});

test('floating panels reposition clear of left project sidebar and overlay right auxiliary pane without clipping', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  // Simulate left project sidebar expanded (0..256px) and right auxiliary pane open (host right = 610px in 1280px window)
  h.sandbox.window.innerWidth = 1280;
  h.sandbox.window.innerHeight = 800;
  h.host.getBoundingClientRect = () => ({ left: 420, top: 6, right: 610, bottom: 34, width: 190, height: 28 });
  h.sandbox.document.querySelector = sel => {
    if (sel === 'div[role="navigation"]') {
      return { getBoundingClientRect: () => ({ left: 0, top: 0, right: 256, bottom: 800, width: 256, height: 800 }) };
    }
    return null;
  };

  h.elements.get('badge-tokens').click();
  const pTokens = h.elements.get('panel-tokens');
  assert.equal(pTokens.hidden, false);
  const leftPx = parseInt(pTokens.style.left, 10);
  // Must be >= 256 + 12 = 268px (never occluded by left project sidebar) and extend rightward over Aux Pane
  assert.equal(leftPx, 268);
  assert.equal(pTokens.style.right, 'auto');
  assert.ok(leftPx + 730 <= 1280 - 12);

  api.dispose();
});

test('daily heatmap repaints low and high usage with the active purple theme', t => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  t.after(() => api.dispose());

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const lowDay = yesterday.toLocaleDateString('en-CA');
  const highDay = today.toLocaleDateString('en-CA');
  api.setTokenHistoryForTest({
    firstUseDate: lowDay,
    dailyMap: { [lowDay]: { total: 145700 }, [highDay]: { total: 131110000 } }
  });
  api.switchHeatView('daily');

  function cellColors() {
    const cells = h.elements.get('h-grid-cols').children.flatMap(col => col.children);
    return [lowDay, highDay].map(day =>
      cells.find(cell => cell.getAttribute('data-date') === day).style.backgroundColor);
  }

  api.setTheme('dark');
  assert.deepEqual(cellColors(), ['#5f27b2', '#d8b4fe']);

  api.setTheme('light');
  const legendStops = [1, 2, 3, 4].map(i => h.elements.get(`heat-leg-${i}`).style.background);
  const lowResponse = core.computeColorScaleResponse(145700, 'heat');
  const lightColors = [core.interpolateScaleColorHsl(lowResponse, legendStops), legendStops[3]];
  assert.deepEqual(cellColors(), lightColors);

  h.sandbox.document.documentElement.style = { colorScheme: 'dark' };
  api.setTheme('auto');
  assert.deepEqual(cellColors(), ['#5f27b2', '#d8b4fe']);
  h.sandbox.document.documentElement.style.colorScheme = 'light';
  api.setTheme('auto');
  assert.deepEqual(cellColors(), lightColors);
});

test('timeline starts at actual firstUseDate with zero leading blank cells and supports multi-year archive pagination', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;

  // Verify custom firstUseDate (2026-10-20)
  api.setTokenHistoryForTest({
    firstUseDate: '2026-10-20',
    dailyMap: {
      '2026-10-20': { total: 3594989, input: 738031, output: 52244, cache: 2804714, steps: 63 }
    }
  });
  h.elements.get('badge-tokens').click();
  const win1 = api.getTimelineWindow();
  assert.equal(win1.firstUseDate, '2026-10-20');
  assert.equal(win1.winStart, '2026-10-20');
  assert.equal(h.elements.get('first-use-badge').textContent, '首次使用：2026年10月20日');

  const colsBox = h.elements.get('h-grid-cols');
  assert.equal(colsBox.children.length, 52);
  const firstCell = colsBox.children[0].children[0];
  assert.equal(firstCell.getAttribute('data-date'), '2026-10-20');

  // Simulate multi-year archive (e.g., first use 2025-03-15) -> rolling 12-month window with pagination clamped >= firstUseDate
  api.setTokenHistoryForTest({
    firstUseDate: '2025-03-15',
    dailyMap: {
      '2025-03-15': { total: 12000000, input: 10000000, output: 1000000, cache: 1000000, steps: 80 }
    }
  });
  const win2 = api.getTimelineWindow();
  assert.equal(win2.firstUseDate, '2025-03-15');
  assert.equal(h.elements.get('first-use-badge').textContent, '首次使用：2025年3月15日');
  assert.equal(win2.canPrev, true);

  // Page back to earliest history; winStart must never go earlier than 2025-03-15
  h.elements.get('h-page-prev').click();
  h.elements.get('h-page-prev').click();
  h.elements.get('h-page-prev').click();
  const winEarliest = api.getTimelineWindow();
  assert.equal(winEarliest.winStart, '2025-03-15');
  assert.equal(winEarliest.canPrev, false);
  assert.equal(winEarliest.canNext, true);

  api.dispose();
});

test('heatmap top-row anti-clipping padding and popover Chinese translations for Prompt, Output, Cache', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;

  // 1) Ensure .heat-scroll-box has padding to prevent top cell hover outline clipping
  assert.match(source, /\.heat-scroll-box\s*\{[^}]*padding:\s*6px 6px 4px 6px/);
  assert.match(source, /\.pop-det-trans\s*\{[^}]*font-size:\s*9\.5px/);

  // 2) Trigger daily heatmap cell click
  api.setTokenHistoryForTest({
    firstUseDate: '2026-10-20',
    dailyMap: {
      '2026-10-20': { total: 3594989, input: 738031, output: 52244, cache: 2804714, steps: 63 }
    }
  });
  h.elements.get('badge-tokens').click();
  const colsBox = h.elements.get('h-grid-cols');
  assert.ok(colsBox && colsBox.children.length > 0, 'grid columns should exist');
  const firstCol = colsBox.children[0];
  const firstCell = firstCol.children[0];
  assert.ok(firstCell, 'first cell should exist');

  // Trigger click on firstCell
  firstCell.click();

  const heatPopVal = h.elements.get('heat-pop-val');
  const heatPopDet = h.elements.get('heat-pop-det');
  assert.ok(heatPopVal, 'heatPopVal element exists');
  assert.ok(heatPopDet, 'heatPopDet element exists');

  // Value contains 'Tokens' and appended reference cost
  assert.match(heatPopVal.textContent, /Tokens/);
  assert.match(heatPopVal.textContent, /≈ \$/);

  // Detail section has 3 columns with Chinese translations directly beneath Prompt, Output, Cache
  assert.match(heatPopDet.innerHTML, /Prompt:[\s\S]*?<span class="pop-det-trans">提示词<\/span>/);
  assert.match(heatPopDet.innerHTML, /Output:[\s\S]*?<span class="pop-det-trans">输出<\/span>/);
  assert.match(heatPopDet.innerHTML, /Cache:[\s\S]*?<span class="pop-det-trans">缓存<\/span>/);

  api.dispose();
});

// ============================================================================
// 下拉组件 UI 一致性与错误状态展示行为测试
// ============================================================================
test('upstream idle timeout errors are consistently displayed across badge, tooltip, and key summary without clearing context metrics', async () => {
  const h = harness();
  h.finishScan();

  // 发生上游流空闲超时 (idle timeout + context deadline exceeded)，不再武断归咎本地代理
  h.pending[0].resolve(response({
    modelDisplayName: 'Gemini 4 Argon (High)',
    usage: { inputTokens: 538645, outputTokens: 268 },
    chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 983040, estimatedTokensUsed: 538913 } },
    retryInfos: [{ error: 'request failed: stream idle timeout (5m0s): context deadline exceeded', usage: { model: 'gemini' } }]
  }));
  await h.flush();

  // 验证三处对齐：
  // 1. 顶部徽章
  assert.equal(h.elements.get('badge-pct-val').textContent, '上游超时');
  assert.equal(h.elements.get('amount').textContent, '上游响应超时');

  // 2. 悬停提示气泡
  h.elements.get('badge').trigger('mouseenter');
  assert.equal(h.elements.get('ctx-tip-title').textContent, '上游响应（流空闲超时）：');
  assert.equal(h.elements.get('ctx-tip-pct').textContent, '上游流空闲或无首字节超时');
  assert.match(h.elements.get('ctx-tip-detail').textContent, /上游响应超时.*并非必然本地代理故障/);
  assert.doesNotMatch(h.elements.get('ctx-tip-detail').textContent, /未送达服务端|请检查本地网络代理/);

  // 3. 核心用量速览卡片与诊断提示条
  assert.equal(h.elements.get('key-badge').textContent, '上游响应超时');
  assert.match(h.elements.get('key-takeaway').textContent, /上游流空闲或首响应超时/);
  // 解耦验证：非超限错误保留预算与已有上下文，绝不归零
  assert.equal(h.elements.get('key-limit').textContent, '983K');
  assert.notEqual(h.elements.get('key-used').textContent, '—');
  assert.notEqual(h.elements.get('key-remaining').textContent, '0 (已溢出)');

  h.sandbox.__AGContextMeter.dispose();
});

test('cancellation status is muted, describes the recorded request, and clears after success', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  h.finishScan();
  h.pending[0].resolve(response({
    usage: { inputTokens: 12000, outputTokens: 200 },
    chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
  }));
  await h.flush();
  try {
    const previous = api.snapshot().latest;
    const canceled = core.summarize({
      chatModel: {
        retryInfos: [{ error: 'request failed: Post "https://example.invalid/api": context canceled' }],
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    }, { previousValidContext: previous });
    api.setContextLatestForTest(canceled);
    h.elements.get('badge').trigger('mouseenter');
    assert.equal(h.elements.get('badge-pct-val').textContent, '已中断');
    assert.equal(h.elements.get('amount').textContent, '上次中断');
    assert.equal(h.host.getAttribute('data-occupancy'), 'normal');
    assert.equal(h.elements.get('key-badge').className, 'key-pill pill-muted');
    assert.match(h.elements.get('ctx-tip-title').textContent, /最近一次/);
    assert.match(h.elements.get('ctx-tip-detail').textContent, /无法确定/);
    assert.doesNotMatch(h.elements.get('ctx-tip-detail').textContent, /用户取消|重新发送/);
    assert.match(h.elements.get('status').textContent, /最近一次.*中断/);
    assert.notEqual(h.elements.get('key-used').textContent, '—');
    assert.equal(h.elements.get('key-limit').textContent, '512K');
    assert.equal(api.snapshot().latest.actual, previous.actual);
    for (const [language, title] of [['en', /Last recorded request/], ['zh-TW', /最近一次/]]) {
      api.setPanelLanguage(language, { persist: false });
      h.elements.get('badge').trigger('mouseenter');
      assert.match(h.elements.get('ctx-tip-title').textContent, title);
      assert.equal(h.elements.get('key-badge').className, 'key-pill pill-muted');
    }
    api.setPanelLanguage('zh-CN', { persist: false });
    api.setContextLatestForTest(previous);
    assert.doesNotMatch(h.elements.get('badge-pct-val').textContent, /中断|待确认/);
    assert.doesNotMatch(h.elements.get('key-takeaway').textContent, /中断|原因未知/);
  } finally {
    api.dispose();
  }
});

test('quota exhaustion status across badge, tooltip, and summary displays affected pool and reset time', async () => {
  const h = harness();
  h.finishScan();

  // 明确模型额度耗尽 (周限额耗尽)
  h.pending[0].resolve(response({
    modelDisplayName: 'Gemini 4 Argon (High)',
    usage: { inputTokens: 538645, outputTokens: 268 },
    chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 983040, estimatedTokensUsed: 538913 } },
    retryInfos: [{ error: 'rpc error: code = ResourceExhausted desc = Quota exceeded for weekly pool', usage: { model: 'gemini' } }]
  }));
  await h.flush();

  // 验证三处对齐为额度耗尽：
  assert.equal(h.elements.get('badge-pct-val').textContent, '额度耗尽');
  assert.equal(h.elements.get('amount').textContent, '额度耗尽');
  assert.equal(h.elements.get('key-badge').textContent, '额度耗尽');
  assert.match(h.elements.get('key-takeaway').textContent, /额度已耗尽.*可手动切换/);

  h.sandbox.__AGContextMeter.dispose();
});

test('model and conversation switching isolates previous error state and recovers on successful response', async () => {
  const h = harness();

  // 1. 发起成功请求 -> 状态恢复为正常百分比
  h.tick();
  await h.flush();
  const req = h.pending.shift();
  assert.ok(req);
  req.resolve({
    ok: true,
    json: async () => ({
      generatorMetadata: [
        {
          chatModel: {
            modelDisplayName: 'Gemini 3.8 Flash (High)',
            usage: { inputTokens: 40000, outputTokens: 200 },
            chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } }
          }
        }
      ]
    })
  });
  await h.flush();

  // 验证正常状态
  assert.equal(h.elements.get('badge-pct-val').textContent, '16%');
  assert.match(h.elements.get('amount').textContent, /40\.2K/);
  assert.equal(h.elements.get('key-badge').textContent, '正常');

  // 2. 切换会话后清空旧状态
  h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
  h.tick();
  await h.flush();
  assert.equal(h.elements.get('badge-pct-val').textContent, '--%');
  assert.equal(h.elements.get('amount').textContent, '真实量未知');

  h.sandbox.__AGContextMeter.dispose();
});

test('5 heatmap views switching, segmented pill slider active state, and settings persistence', async () => {
  let savedSettings = null;
  const h = harness();
  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    saveSettings: payload => { savedSettings = payload; return { ok: true }; }
  };
  const api = h.sandbox.__AGContextMeter;

  // 默认是 daily 视图
  assert.equal(api.getActiveHeatView(), 'daily');
  assert.equal(h.elements.get('h-tab-daily').getAttribute('aria-selected'), 'true');
  assert.equal(h.elements.get('h-daily-box').style.display, 'block');

  // 1. 切换至 weekly 视图
  api.switchHeatView('weekly');
  assert.equal(api.getActiveHeatView(), 'weekly');
  assert.equal(h.elements.get('h-tab-weekly').getAttribute('aria-selected'), 'true');
  assert.equal(h.elements.get('h-tab-daily').getAttribute('aria-selected'), 'false');
  assert.equal(h.elements.get('h-weekly-box').style.display, 'flex');
  assert.equal(h.elements.get('h-daily-box').style.display, 'none');
  assert.equal(savedSettings?.savedHeatView, 'weekly');

  // 2. 切换至 monthly 视图
  api.switchHeatView('monthly');
  assert.equal(api.getActiveHeatView(), 'monthly');
  assert.equal(h.elements.get('h-tab-monthly').getAttribute('aria-selected'), 'true');
  assert.equal(h.elements.get('h-monthly-box').style.display, 'flex');
  assert.equal(h.elements.get('h-weekly-box').style.display, 'none');
  assert.equal(savedSettings?.savedHeatView, 'monthly');

  // 3. 切换至 yearly 视图
  api.switchHeatView('yearly');
  assert.equal(api.getActiveHeatView(), 'yearly');
  assert.equal(h.elements.get('h-tab-yearly').getAttribute('aria-selected'), 'true');
  assert.equal(h.elements.get('h-yearly-box').style.display, 'flex');
  assert.equal(h.elements.get('h-monthly-box').style.display, 'none');
  assert.equal(savedSettings?.savedHeatView, 'yearly');

  // 4. 切换至 cum 视图
  api.switchHeatView('cum');
  assert.equal(api.getActiveHeatView(), 'cum');
  assert.equal(h.elements.get('h-tab-cum').getAttribute('aria-selected'), 'true');
  assert.equal(h.elements.get('h-cum-box').style.display, 'block');
  assert.equal(h.elements.get('h-yearly-box').style.display, 'none');
  assert.equal(savedSettings?.savedHeatView, 'cum');

  // 5. 切换回 daily
  api.switchHeatView('daily');
  assert.equal(api.getActiveHeatView(), 'daily');
  assert.equal(h.elements.get('h-tab-daily').getAttribute('aria-selected'), 'true');
  assert.equal(h.elements.get('h-daily-box').style.display, 'block');
  assert.equal(savedSettings?.savedHeatView, 'daily');

  api.dispose();
});

test('monthly view layout algorithm: 28/29/30/31 days across multiple viewport WxH, square cells and no overflow', () => {
  function calculateBestGrid(days, W, H, gap = 5) {
    let bestR = 1, bestC = days, bestS = 0;
    for (let r = 1; r <= 7; r++) {
      const c = Math.ceil(days / r);
      const s = Math.min((W - (c - 1) * gap) / c, (H - (r - 1) * gap) / r);
      if (s > bestS) {
        bestS = s;
        bestR = r;
        bestC = c;
      }
    }
    const s = Math.floor(bestS);
    const totalW = bestC * s + (bestC - 1) * gap;
    const totalH = bestR * s + (bestR - 1) * gap;
    return { r: bestR, c: bestC, s, totalW, totalH, days };
  }

  const testDimensions = [
    { W: 670, H: 95 },
    { W: 500, H: 90 },
    { W: 800, H: 110 },
    { W: 400, H: 80 }
  ];
  const testMonthDays = [28, 29, 30, 31];

  for (const { W, H } of testDimensions) {
    for (const days of testMonthDays) {
      const res = calculateBestGrid(days, W, H);
      assert.ok(res.s > 0, `Cell size should be positive for days=${days}, W=${W}, H=${H}`);
      assert.ok(res.c * res.r >= days, `Grid capacity (${res.c}x${res.r}) must fit ${days} days`);
      assert.ok(res.totalW <= W, `Grid total width (${res.totalW}) exceeded container width (${W})`);
      assert.ok(res.totalH <= H, `Grid total height (${res.totalH}) exceeded container height (${H})`);
      if (W === 670 && H === 95) {
        assert.ok(res.s >= 18, `For 670x95, cell size ${res.s} should be >= 18px`);
      }
    }
  }
});

test('yearly view bubble chart: area proportional to tokens (sqrt mapping), future exclusion, and peak badge', () => {
  const Rmin = 6;
  const Rmax = 24;
  const maxTokens = 1000000;

  function computeRadius(tokens, isFuture) {
    if (isFuture || tokens <= 0) return Rmin;
    const ratio = Math.sqrt(tokens / maxTokens);
    return Rmin + ratio * (Rmax - Rmin);
  }

  assert.equal(computeRadius(0, false), Rmin);
  assert.equal(computeRadius(maxTokens, false), Rmax);
  const r25 = computeRadius(250000, false);
  assert.equal(r25, Rmin + 0.5 * (Rmax - Rmin));
  const rRatio = (computeRadius(40000, false) - Rmin) / (computeRadius(10000, false) - Rmin);
  assert.ok(Math.abs(rRatio - 2) < 1e-9, 'Radius expansion should be square-root mapped');
  assert.equal(computeRadius(500000, true), Rmin);
});

test('online update and GitHub entry points: openExternal whitelist enforcement and update popover', async () => {
  let openedUrl = null;
  let checkedUpdateOpts = null;
  let appliedUpdateOpts = null;

  const h = harness();
  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    openExternal: url => { openedUrl = url; return { ok: true }; },
    checkUpdate: opts => {
      checkedUpdateOpts = opts;
      return {
        ok: true,
        hasUpdate: true,
        currentVersion: '0.8.0',
        latestVersion: '0.8.1',
        tagName: 'v0.8.1',
        releaseNotes: '新特性说明',
        htmlUrl: 'https://github.com/elviscjn-cjn/antigravity-context-viewer/releases/tag/v0.8.1'
      };
    },
    applyUpdate: opts => { appliedUpdateOpts = opts; return { ok: true, version: '0.8.1' }; }
  };
  const api = h.sandbox.__AGContextMeter;

  h.elements.get('btn-github-repo').click();
  assert.equal(openedUrl, 'https://github.com/elviscjn-cjn/antigravity-context-viewer');

  h.elements.get('btn-check-update').click();
  await h.flush();
  assert.ok(checkedUpdateOpts);
  assert.equal(checkedUpdateOpts.force, true);
  const updatePop = h.elements.get('update-popover');
  assert.equal(updatePop.style.display, 'block');
  assert.match(h.elements.get('up-pop-ver').textContent, /v0\.8\.1/);

  h.elements.get('btn-view-release-page').click();
  assert.equal(openedUrl, 'https://github.com/elviscjn-cjn/antigravity-context-viewer/releases/tag/v0.8.1');

  h.elements.get('btn-apply-update').click();
  await h.flush();
  assert.ok(appliedUpdateOpts);

  api.dispose();
});

test('按稳定模型 ID 持久化上下文偏好、损坏隔离与模型切换独立加载', () => {
  const tmpDir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'ctx-pref-test-'));
  try {
    const collector = require('./meter-collector');
    const stableA = core.resolveStableModelId({ model: 'MODEL_PLACEHOLDER_M37', modelDisplayName: 'Gemini 3.8 Flash' });
    const stableB = core.resolveStableModelId({ model: 'claude-opus-5-5-thinking', modelDisplayName: 'Claude Opus 5.5' });
    assert.equal(stableA, 'model_placeholder_m37');
    assert.equal(stableB, 'claude-opus-5-5-thinking');

    // 无效参数必须直接拦截拒写
    const badFixed = collector.savePluginSettings({
      contextPreference: { modelId: stableA, mode: 'fixed', limitTokens: 5000 }
    }, { agDir: tmpDir });
    assert.equal(badFixed.ok, false);

    // 分别保存模型 A (512,000) 与 模型 B (动态透传)
    const saveA = collector.savePluginSettings({
      contextPreference: { modelId: stableA, label: 'Gemini 3.8 Flash', mode: 'fixed', limitTokens: 512000 }
    }, { agDir: tmpDir });
    assert.equal(saveA.ok, true);

    const saveB = collector.savePluginSettings({
      contextPreference: { modelId: stableB, label: 'Claude Opus 5.5', mode: 'dynamic' }
    }, { agDir: tmpDir });
    assert.equal(saveB.ok, true);

    // 重新读取验证双方互相独立不覆盖
    const loaded1 = collector.getPluginSettings({ agDir: tmpDir });
    assert.equal(loaded1.contextPreferences[stableA].limitTokens, 512000);
    assert.equal(loaded1.contextPreferences[stableB].mode, 'dynamic');

    // 单模型恢复默认只移除 A，保留 B
    const resetA = collector.savePluginSettings({
      clearContextPreference: true,
      modelId: stableA
    }, { agDir: tmpDir });
    assert.equal(resetA.ok, true);
    const loaded2 = collector.getPluginSettings({ agDir: tmpDir });
    assert.equal(loaded2.contextPreferences[stableA], undefined);
    assert.equal(loaded2.contextPreferences[stableB].mode, 'dynamic');

    // 配置文件损坏保护：破坏文件后触发备份隔离不崩溃
    const cfgPath = collector.getCustomPlanPath(tmpDir);
    fs.writeFileSync(cfgPath, '{ BROKEN_JSON !!!', 'utf8');
    const recovered = collector.getPluginSettings({ agDir: tmpDir });
    assert.equal(recovered.ok, true);
    assert.equal(recovered.recoveredFromCorruption, true);
    assert.ok(fs.existsSync(cfgPath.replace(/\.json$/i, '.corrupt.bak.json')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// --- PR #9 实时同步与队列测试 ---
const path = require('node:path');

test('real-time token history refresh: idle dedup, recordCalls ordering, a 5s automatic scan interval, and busy coalescing', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 8; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  // Drain initial boot scan & initial requestPoll microtasks first
  h.finishScan(0);
  await flushAsync();

  const events = [];
  let recordCallsDeferred = null;
  const historyDeferredQueue = [];
  let autoResolveHistory = true;

  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const ids = calls.map(c => c.callId).join(',');
      events.push(`recordCalls:${ids}`);
      if (recordCallsDeferred) {
        const p = recordCallsDeferred.promise;
        recordCallsDeferred = null;
        return p;
      }
      return Promise.resolve({ ok: true, changed: false });
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      if (!autoResolveHistory) {
        return new Promise(resolve => {
          historyDeferredQueue.push({ force: Boolean(force), resolve });
        });
      }
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-12 12:30:00',
          summary: { grandTotalTokens: 40000, todayTokens: 4000 },
          dailyMap: { '2026-11-12': { total: 4000, input: 3000, cache: 500, output: 500, steps: 1 } }
        }
      });
    }
  };

  try {
    // (a) Initial hydration poll resolves a final row (changed: false) -> recorded once, then repeated idle 3s polls do NOT re-invoke recordCalls or getTokenHistory
    const idleRow = {
      stepIndices: [2],
      chatModel: {
        modelDisplayName: 'Gemini 3.8 Flash (High)',
        responseModel: 'gemini-3.8-flash',
        usage: { inputTokens: 10000, cacheReadTokens: 2000, outputTokens: 500, responseId: 'resp-idle-1' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } }
      }
    };
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-idle-1']);

    events.length = 0;
    // Idle 3s poll #2 with identical final row
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 2);
    h.pending[1].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Idle poll #2 with unchanged final row must not call recordCalls or getTokenHistory');

    // Idle 3s poll #3 with identical final row
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 3);
    h.pending[2].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Idle poll #3 with unchanged final row must not call recordCalls or getTokenHistory');

    // (b) Streaming row does not trigger recordCalls/getTokenHistory; newly-final transition awaits recordCalls strictly BEFORE getTokenHistory(true)
    const streamingRow = {
      isStreaming: true,
      status: 'streaming',
      stepIndices: [5],
      chatModel: {
        modelDisplayName: 'Gemini 3.8 Flash (High)',
        usage: { inputTokens: 12000, outputTokens: 120, responseId: 'resp-live-2' }
      }
    };
    fakeNow += 3500;
    h.tick();
    h.pending[3].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow, streamingRow] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'In-flight streaming row must not trigger final ledger write or token history rescan');

    let resolveRecord;
    recordCallsDeferred = {
      promise: new Promise(r => { resolveRecord = r; })
    };
    const finalRow2 = {
      stepIndices: [5],
      chatModel: {
        modelDisplayName: 'Gemini 3.8 Flash (High)',
        responseModel: 'gemini-3.8-flash',
        timeToFirstToken: '1.2s',
        streamingDuration: '2.0s',
        usage: { inputTokens: 12000, cacheReadTokens: 4000, outputTokens: 600, responseId: 'resp-live-2' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } }
      }
    };
    fakeNow += 3500;
    h.tick();
    h.pending[4].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow, finalRow2] }) });
    await flushAsync();

    // Context badge updates immediately without blocking on recordCalls, while getTokenHistory(true) waits for recordCalls!
    assert.equal(api.snapshot().latest.actual, 16600);
    assert.deepEqual(events, ['recordCalls:resp-live-2'], 'getTokenHistory must NOT fire before recordCalls resolves');

    events.push('resolvingRecordCalls');
    resolveRecord({ ok: true, changed: true });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp-live-2',
      'resolvingRecordCalls',
      'getTokenHistory:true'
    ], 'getTokenHistory(true) must fire strictly after recordCalls resolves');

    // Usage progression on an already-final row triggers once, then stabilizes
    events.length = 0;
    const calibratedRow2 = {
      ...finalRow2,
      chatModel: {
        ...finalRow2.chatModel,
        usage: { inputTokens: 12000, cacheReadTokens: 4000, outputTokens: 950, responseId: 'resp-live-2' }
      }
    };
    fakeNow += 3500;
    h.tick();
    h.pending[5].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow, calibratedRow2] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-live-2'], 'Ledger writes should proceed during the scan cooldown');

    fakeNow += 1499;
    h.tick();
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-live-2'], 'No automatic scan before five seconds');

    fakeNow += 1;
    h.tick();
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-live-2', 'getTokenHistory:true']);

    events.length = 0;
    fakeNow += 2000;
    h.tick();
    h.pending[6].resolve({ ok: true, json: async () => ({ generatorMetadata: [idleRow, calibratedRow2] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Calibrated final row must not re-trigger on subsequent idle poll');

    // (c) Concurrent syncTokenHistoryFromHost requests while historySyncBusy coalesce into at most ONE trailing getTokenHistory(true)
    events.length = 0;
    autoResolveHistory = false;

    void api.syncTokenHistoryFromHost(false);
    await flushAsync();
    assert.equal(historyDeferredQueue.length, 1);
    assert.equal(historyDeferredQueue[0].force, false);
    assert.deepEqual(events, ['getTokenHistory:false']);

    // Fire 5 overlapping refresh requests (including opening #panel-tokens and explicit force=true calls) while busy
    void api.syncTokenHistoryFromHost(false);
    h.elements.get('badge-tokens').click(); // showPanel('tokens') -> syncTokenHistoryFromHost(true)
    void api.syncTokenHistoryFromHost(true);
    void api.syncTokenHistoryFromHost(true);
    void api.syncTokenHistoryFromHost(false);
    await flushAsync();

    assert.equal(historyDeferredQueue.length, 1, 'No parallel getTokenHistory calls while historySyncBusy is true');
    assert.deepEqual(events, ['getTokenHistory:false']);

    // Resolve the in-flight sync -> must launch AT MOST ONE trailing sync, upgraded to force=true
    historyDeferredQueue[0].resolve({
      ok: true,
      data: {
        updatedAt: '2026-11-12 12:31:00',
        summary: { grandTotalTokens: 50000, todayTokens: 5000 },
        dailyMap: { '2026-11-12': { total: 5000, input: 4000, cache: 500, output: 500, steps: 2 } }
      }
    });
    await flushAsync();

    assert.equal(historyDeferredQueue.length, 2, 'Exactly one trailing getTokenHistory call must start');
    assert.equal(historyDeferredQueue[1].force, true, 'Trailing coalesced call must preserve force=true');
    assert.deepEqual(events, ['getTokenHistory:false', 'getTokenHistory:true']);

    // Resolve the trailing sync -> must settle cleanly with zero extra calls and render latest payload
    historyDeferredQueue[1].resolve({
      ok: true,
      data: {
        updatedAt: '2026-11-12 12:31:05',
        summary: { grandTotalTokens: 88000, todayTokens: 8000 },
        dailyMap: { '2026-11-12': { total: 8000, input: 6000, cache: 1000, output: 1000, steps: 3 } }
      }
    });
    await flushAsync();

    assert.equal(historyDeferredQueue.length, 2, 'No extra trailing syncs after coalesced sync finishes');
    assert.equal(h.elements.get('token-amount').textContent, '88.0K');

    // Also verify non-forced requests arriving while busy coalesce into ONE trailing getTokenHistory(false)
    events.length = 0;
    historyDeferredQueue.length = 0;
    void api.syncTokenHistoryFromHost(true);
    await flushAsync();
    assert.equal(historyDeferredQueue.length, 1);
    assert.equal(historyDeferredQueue[0].force, true);
    void api.syncTokenHistoryFromHost(false);
    void api.syncTokenHistoryFromHost(false);
    await flushAsync();
    historyDeferredQueue[0].resolve({
      ok: true,
      data: { updatedAt: '2026-11-12 12:31:10', summary: { grandTotalTokens: 88000, todayTokens: 8000 }, dailyMap: {} }
    });
    await flushAsync();
    assert.equal(historyDeferredQueue.length, 2);
    assert.equal(historyDeferredQueue[1].force, false, 'Non-forced pending syncs keep nextForce=false');
    historyDeferredQueue[1].resolve({
      ok: true,
      data: { updatedAt: '2026-11-12 12:31:12', summary: { grandTotalTokens: 88000, todayTokens: 8000 }, dailyMap: {} }
    });
    await flushAsync();
    assert.deepEqual(events, ['getTokenHistory:true', 'getTokenHistory:false']);

    // Verify 15s polling fallback still works when >15000ms elapses
    events.length = 0;
    autoResolveHistory = true;
    fakeNow += 16000;
    h.tick();
    await flushAsync();
    assert.deepEqual(events, ['getTokenHistory:false']);
  } finally {
    api.dispose();
  }
});

test('requestPoll retries recordCalls on next 3s poll after failure or rejection and commits only on ok:true', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 8; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  h.finishScan(0);
  await flushAsync();

  const events = [];
  let attempt = 0;
  const origWarn = console.warn;
  console.warn = () => { };

  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      attempt++;
      const ids = calls.map(c => c.callId).join(',');
      events.push(`recordCalls#${attempt}:${ids}`);
      if (attempt === 1) {
        return Promise.resolve({ ok: false, error: 'write failed' });
      }
      if (attempt === 2) {
        return Promise.reject(new Error('IPC channel busy'));
      }
      return Promise.resolve({ ok: true, changed: true });
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-12 14:25:00',
          summary: { grandTotalTokens: 64000, todayTokens: 14000 },
          dailyMap: { '2026-11-12': { total: 14000, input: 10000, cache: 3000, output: 1000, steps: 1 } }
        }
      });
    }
  };

  const finalRow = {
    stepIndices: [3],
    chatModel: {
      modelDisplayName: 'Gemini 4 Carbon (High)',
      responseModel: 'gemini-4-carbon',
      usage: { inputTokens: 10000, cacheReadTokens: 3000, outputTokens: 1000, responseId: 'resp-retry-1' },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  };

  try {
    // Poll 1: recordCalls returns { ok: false, error: 'write failed' } -> must NOT commit or call getTokenHistory(true)
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [finalRow] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls#1:resp-retry-1'], 'Failed recordCalls (ok:false) must not trigger getTokenHistory(true)');

    // Poll 2 (next 3s tick): identical finalRow -> retried (#2), rejects -> must NOT commit or call getTokenHistory(true)
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 2);
    h.pending[1].resolve({ ok: true, json: async () => ({ generatorMetadata: [finalRow] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls#2:resp-retry-1'], 'Rejected recordCalls must not trigger getTokenHistory(true) and must stay retryable');

    // Poll 3 (next 3s tick): identical finalRow -> retried (#3), succeeds ({ ok: true, changed: true }) -> commits & triggers getTokenHistory(true)
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 3);
    h.pending[2].resolve({ ok: true, json: async () => ({ generatorMetadata: [finalRow] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls#3:resp-retry-1', 'getTokenHistory:true'], 'Successful retry must trigger getTokenHistory(true)');
    assert.equal(h.elements.get('token-amount').textContent, '64.0K');

    // Poll 4 (next 3s tick): identical finalRow -> already committed in syncedFinalMap, zero further recordCalls attempts!
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 4);
    h.pending[3].resolve({ ok: true, json: async () => ({ generatorMetadata: [finalRow] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Once recordCalls succeeds, subsequent idle polls must not re-send');
  } finally {
    console.warn = origWarn;
    api.dispose();
  }
});

test('pendingFinalCalls retains 5-row batch across offset=2 sliding window, retries via tick() without RPC rows, and re-flushes in-flight progressions', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 8; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  h.finishScan(0);
  await flushAsync();

  const makeRow = (id, stepIdx, outTokens = 400) => ({
    stepIndices: [stepIdx],
    chatModel: {
      modelDisplayName: 'Gemini 4 Carbon (High)',
      responseModel: 'gemini-4-carbon',
      usage: { inputTokens: 8000 + stepIdx * 100, cacheReadTokens: 2000, outputTokens: outTokens, responseId: id },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  });

  const events = [];
  const savedLedger = new Map();
  let recordBehavior = () => Promise.resolve({ ok: true, changed: true });
  const origWarn = console.warn;
  console.warn = () => { };

  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const summary = calls.map(c => `${c.callId}:${c.outputTokens}`).join(',');
      events.push(`recordCalls:${summary}`);
      return recordBehavior(calls);
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-12 15:00:00',
          summary: { grandTotalTokens: 95000, todayTokens: 25000 },
          dailyMap: { '2026-11-12': { total: 25000, input: 18000, cache: 5000, output: 2000, steps: 5 } }
        }
      });
    }
  };

  try {
    // Part 1: Direct 5-row sliding-window failure (Poll 1 offset=0 -> Poll 2 +3.5s offset=2 with call_3..call_5 -> Poll 3 makes 0 recordCalls)
    const rowsA = [1, 2, 3, 4, 5].map(n => makeRow(`call_${n}`, n, 300));
    assert.equal(JSON.parse(h.pending[0].options.body).generatorMetadataOffset, 0);

    recordBehavior = () => Promise.resolve({ ok: false, error: 'disk write failed' });
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: rowsA }) });
    await flushAsync();

    assert.equal(api.snapshot().count, 5);
    assert.deepEqual(events, [
      'recordCalls:call_1:300,call_2:300,call_3:300,call_4:300,call_5:300'
    ], 'Poll 1 attempts all 5 calls and does not call getTokenHistory on failure');

    // Poll 2 (+3.5s): offset slides to Math.max(0, 5 - 3) = 2, returning ONLY call_3..call_5
    events.length = 0;
    recordBehavior = calls => {
      for (const c of calls) savedLedger.set(c.callId, c);
      return Promise.resolve({ ok: true, changed: true });
    };
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 2);
    assert.equal(JSON.parse(h.pending[1].options.body).generatorMetadataOffset, 2);
    h.pending[1].resolve({ ok: true, json: async () => ({ generatorMetadata: rowsA.slice(2) }) });
    await flushAsync();

    assert.deepEqual(events, [
      'recordCalls:call_1:300,call_2:300,call_3:300,call_4:300,call_5:300',
      'getTokenHistory:true'
    ], 'Retry must retain call_1 and call_2 despite offset=2 returning only call_3..call_5');
    assert.deepEqual(Array.from(savedLedger.keys()), ['call_1', 'call_2', 'call_3', 'call_4', 'call_5']);

    // Poll 3 (+3.5s): offset=2 returning call_3..call_5 -> 0 recordCalls
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    assert.equal(h.pending.length, 3);
    h.pending[2].resolve({ ok: true, json: async () => ({ generatorMetadata: rowsA.slice(2) }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Poll 3 must make 0 recordCalls after all 5 calls were saved');

    // Part 2: Sliding window + tick() retry when RPC is NOT polled yet AND after RPC returns []
    savedLedger.clear();
    h.sandbox.location.pathname = '/c/33333333-3333-3333-3333-333333333333';
    h.tick();
    h.finishScan(1);
    await flushAsync();
    events.length = 0;

    const rowsB = [1, 2, 3, 4, 5].map(n => makeRow(`b_${n}`, n, 250));
    const pollB1Idx = h.pending.length - 1;
    assert.equal(JSON.parse(h.pending[pollB1Idx].options.body).generatorMetadataOffset, 0);

    let resolveSlowFail;
    recordBehavior = () => new Promise(r => { resolveSlowFail = r; });
    h.pending[pollB1Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: rowsB }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:b_1:250,b_2:250,b_3:250,b_4:250,b_5:250']);

    // Slow failure finishes at +1000ms -> requestNext is +3000ms while nextFlushRetryAt is +4000ms
    events.length = 0;
    fakeNow += 1000;
    resolveSlowFail({ ok: false, error: 'ipc timeout' });
    await flushAsync();

    // At +3200ms: Poll 2 (offset=2) runs and returns ONLY b_3..b_5 BEFORE nextFlushRetryAt (+4000ms)
    fakeNow += 2200;
    h.tick();
    const pollB2Idx = h.pending.length - 1;
    assert.equal(JSON.parse(h.pending[pollB2Idx].options.body).generatorMetadataOffset, 2);
    h.pending[pollB2Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: rowsB.slice(2) }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Retry waits until nextFlushRetryAt backoff expires');

    // At +4100ms: tick() runs WITHOUT any new RPC poll (requestNext is +6200ms) -> retries all 5!
    const pendingBeforeTickRetry = h.pending.length;
    recordBehavior = () => Promise.reject(new Error('still busy'));
    fakeNow += 900;
    h.tick();
    await flushAsync();
    assert.equal(h.pending.length, pendingBeforeTickRetry, 'No RPC poll needed for tick() retry');
    assert.deepEqual(events, ['recordCalls:b_1:250,b_2:250,b_3:250,b_4:250,b_5:250']);

    // At +6500ms: Poll 3 runs and RPC returns empty [] -> pendingFinalCalls must still keep b_1..b_5!
    events.length = 0;
    fakeNow += 2400;
    h.tick();
    const pollB3Idx = h.pending.length - 1;
    h.pending[pollB3Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: [] }) });
    await flushAsync();
    assert.equal(api.snapshot().count, 0);
    assert.deepEqual(events, []);

    // At +7200ms: tick() retries again WITHOUT RPC returning any rows -> succeeds & saves all 5!
    recordBehavior = calls => {
      for (const c of calls) savedLedger.set(c.callId, c);
      return Promise.resolve({ ok: true, changed: true });
    };
    const pendingBeforeEmptyRecovery = h.pending.length;
    fakeNow += 700;
    h.tick();
    await flushAsync();
    assert.equal(h.pending.length, pendingBeforeEmptyRecovery);
    assert.deepEqual(events, [
      'recordCalls:b_1:250,b_2:250,b_3:250,b_4:250,b_5:250',
      'getTokenHistory:true'
    ], 'All 5 pending calls survive RPC [] and commit via tick() retry');
    assert.deepEqual(Array.from(savedLedger.keys()), ['b_1', 'b_2', 'b_3', 'b_4', 'b_5']);

    // Part 3: If a call progresses to larger { tot, out } while flushPendingFinalCalls is in flight, it is NOT deleted and triggers a follow-up flush
    events.length = 0;
    let resolveInFlight;
    recordBehavior = calls => new Promise(r => {
      resolveInFlight = val => {
        for (const c of calls) savedLedger.set(c.callId, c);
        r(val);
      };
    });
    fakeNow += 3500;
    h.tick();
    const pollB4Idx = h.pending.length - 1;
    h.pending[pollB4Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow('b_6', 6, 120)] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:b_6:120']);

    // While b_6:120 flush is still in flight, next poll calibrates b_6 to outputTokens=480
    fakeNow += 3500;
    h.tick();
    const pollB5Idx = h.pending.length - 1;
    h.pending[pollB5Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow('b_6', 6, 480)] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:b_6:120'], 'Single-flight guard prevents overlapping flush');

    // Prepare immediate resolution for the follow-up flush when in-flight flush completes
    const finishFirstFlush = resolveInFlight;
    recordBehavior = calls => {
      for (const c of calls) savedLedger.set(c.callId, c);
      return Promise.resolve({ ok: true, changed: true });
    };
    finishFirstFlush({ ok: true, changed: true });
    await flushAsync();

    assert.equal(savedLedger.get('b_6')?.outputTokens, 480, 'Follow-up flush must persist progressed outputTokens=480');
    assert.equal(events.includes('recordCalls:b_6:480'), true, 'Progressed pending call must trigger follow-up flush in finally');

    // Subsequent idle poll makes 0 recordCalls
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    const pollB6Idx = h.pending.length - 1;
    h.pending[pollB6Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow('b_6', 6, 480)] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'Idle poll after follow-up flush makes 0 recordCalls');
  } finally {
    console.warn = origWarn;
    api.dispose();
  }
});

test('pendingFinalCalls survives route switches across conversations and / home screen and retries via tick()', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 8; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  h.finishScan(0);
  await flushAsync();

  const events = [];
  const savedLedger = new Map();
  let recordBehavior = () => Promise.resolve({ ok: true, changed: true });
  const origWarn = console.warn;
  console.warn = () => { };

  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const desc = calls.map(c => `${c.callId}@${c.cascadeId.slice(0, 8)}`).join(',');
      events.push(`recordCalls:${desc}`);
      return recordBehavior(calls);
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-12 15:30:00',
          summary: { grandTotalTokens: 112000, todayTokens: 32000 },
          dailyMap: { '2026-11-12': { total: 32000, input: 24000, cache: 5000, output: 3000, steps: 2 } }
        }
      });
    }
  };

  const rowUuid1 = {
    stepIndices: [1],
    chatModel: {
      modelDisplayName: 'Gemini 4 Carbon (High)',
      responseModel: 'gemini-4-carbon',
      usage: { inputTokens: 12000, cacheReadTokens: 3000, outputTokens: 1500, responseId: 'resp-route-u1' },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  };

  const rowUuid2 = {
    stepIndices: [2],
    chatModel: {
      modelDisplayName: 'Gemini 4 Carbon (High)',
      responseModel: 'gemini-4-carbon',
      usage: { inputTokens: 12000, cacheReadTokens: 2000, outputTokens: 1500, responseId: 'resp-route-u2' },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  };

  try {
    // 1. In /c/11111111-..., Poll 1 fails ({ ok: false }) -> resp-route-u1 remains queued
    recordBehavior = () => Promise.resolve({ ok: false, error: 'temporary lock' });
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowUuid1] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-route-u1@11111111']);

    // 2. Switch route to /c/22222222-... AND then to / (id === null) before backoff expires
    events.length = 0;
    fakeNow += 500;
    h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
    h.tick();
    h.finishScan(1);
    await flushAsync();

    fakeNow += 500;
    h.sandbox.location.pathname = '/';
    h.tick();
    await flushAsync();
    assert.equal(api.snapshot().route, null);
    assert.equal(api.snapshot().sessionCalls.length, 0);
    // Only route-switch getTokenHistory(true) ran; backoff (+3000ms) hasn't expired yet
    assert.equal(events.some(e => e.startsWith('recordCalls:')), false);

    // 3. Once backoff expires while STILL on / (id === null), tick() retries recordCalls, saves uuid-1's call, empties queue, and refreshes history
    events.length = 0;
    recordBehavior = calls => {
      for (const c of calls) savedLedger.set(c.callId, c);
      return Promise.resolve({ ok: true, changed: true });
    };
    fakeNow += 2500; // total +3500ms since failure
    h.tick();
    await flushAsync();

    assert.deepEqual(events, [
      'recordCalls:resp-route-u1@11111111',
      'getTokenHistory:true'
    ], 'tick() on / home route must retry and commit queued call from previous conversation');
    assert.equal(savedLedger.get('resp-route-u1')?.cascadeId, '11111111-1111-1111-1111-111111111111');
    assert.equal(h.elements.get('token-amount').textContent, '112.0K');

    // Subsequent tick() on / makes 0 recordCalls (queue is now empty)
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    await flushAsync();
    assert.deepEqual(events, []);

    // 4. Also verify an in-flight flush completes and commits even if route switches to / mid-flight
    h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
    h.tick();
    h.finishScan(2);
    await flushAsync();
    events.length = 0;

    let resolveMidFlight;
    recordBehavior = calls => new Promise(r => {
      resolveMidFlight = val => {
        for (const c of calls) savedLedger.set(c.callId, c);
        r(val);
      };
    });
    const poll2Idx = h.pending.length - 1;
    h.pending[poll2Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowUuid2] }) });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-route-u2@22222222']);

    // Switch to / while recordCalls is still in flight
    h.sandbox.location.pathname = '/';
    h.tick();
    await flushAsync();
    events.length = 0;

    resolveMidFlight({ ok: true, changed: true });
    await flushAsync();
    assert.equal(savedLedger.has('resp-route-u2'), true);
    assert.deepEqual(events, []);
    fakeNow += 5000;
    h.tick();
    await flushAsync();
    assert.deepEqual(events, ['getTokenHistory:true']);

    // Re-entering /c/22222222-... and polling rowUuid2 again must NOT re-send resp-route-u2 (syncedFinalMap preserved across routes)
    h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
    h.tick();
    h.finishScan(3);
    await flushAsync();
    events.length = 0;
    const pollReenterIdx = h.pending.length - 1;
    h.pending[pollReenterIdx].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowUuid2] }) });
    await flushAsync();
    assert.deepEqual(events, [], 'syncedFinalMap retained across route switches prevents duplicate recordCalls on re-entry');
  } finally {
    console.warn = origWarn;
    api.dispose();
  }
});

test('flushPendingFinalCalls chunks >500 items and >900KB UTF-8 payloads for live-host limits and recovers from partial chunk failure', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 12; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  h.finishScan(0);
  await flushAsync();

  const origWarn = console.warn;
  console.warn = () => { };

  // Use live-host HTTP mode (enforcing live-host.js MAX_RECORD_CALLS=500 & MAX_BODY_BYTES=1MB)
  delete h.sandbox.window.contextMeterAPI.recordCalls;
  delete h.sandbox.window.contextMeterAPI.getTokenHistory;
  h.sandbox.window.__AGContextMeterLive = { port: 43199, token: 'test-live-token' };

  const chunkLog = [];
  const savedIds = new Set();
  let failNextChunk2Once = true;
  const baseFetch = h.sandbox.fetch;
  h.sandbox.fetch = (url, options = {}) => {
    if (String(url).endsWith('/record-calls')) {
      const rawBody = String(options.body || '');
      const utf8Bytes = Buffer.byteLength(rawBody, 'utf8');
      if (utf8Bytes > 1024 * 1024) {
        chunkLog.push(`413:${utf8Bytes}`);
        return Promise.resolve({ ok: false, status: 413, json: async () => ({ ok: false, error: 'Payload too large' }) });
      }
      assert.equal(utf8Bytes <= 900 * 1024, true, `Chunk UTF-8 bytes (${utf8Bytes}) must respect 900KB ceiling`);
      const parsed = JSON.parse(rawBody);
      const calls = parsed.calls || [];
      if (calls.length > 500) {
        chunkLog.push(`400:${calls.length}`);
        return Promise.resolve({ ok: false, status: 400, json: async () => ({ ok: false, error: 'Too many calls' }) });
      }
      chunkLog.push(`chunk:${calls.length}:${calls[0]?.callId}..${calls[calls.length - 1]?.callId}`);
      if (calls.length === 1 && calls[0]?.callId === 'c_501' && failNextChunk2Once) {
        failNextChunk2Once = false;
        return Promise.resolve({ ok: false, status: 503, json: async () => ({ ok: false, error: 'transient 503' }) });
      }
      for (const c of calls) savedIds.add(c.callId);
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, changed: true }) });
    }
    if (String(url).endsWith('/token-history')) {
      const parsed = JSON.parse(String(options.body || '{}'));
      chunkLog.push(`history:${Boolean(parsed.force)}`);
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          data: {
            updatedAt: '2026-11-12 15:35:00',
            summary: { grandTotalTokens: 501000, todayTokens: 501000 },
            dailyMap: { '2026-11-12': { total: 501000, input: 400000, cache: 50000, output: 51000, steps: 501 } }
          }
        })
      });
    }
    if (String(url).endsWith('/get-settings')) {
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: false }) });
    }
    return baseFetch(url, options);
  };

  const makeFinalRow = (id, stepIdx, modelLabel = 'Gemini 4 Carbon (High)') => ({
    stepIndices: [stepIdx],
    chatModel: {
      modelDisplayName: modelLabel,
      responseModel: 'gemini-4-carbon',
      usage: { inputTokens: 800, cacheReadTokens: 100, outputTokens: 100, responseId: id },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  });

  try {
    // (a) 501 items: Chunk 1 (500 items) succeeds and commits immediately; Chunk 2 (1 item) fails once, then retries ONLY that 1 item
    const rows501 = Array.from({ length: 501 }, (_, idx) => makeFinalRow(`c_${idx + 1}`, idx + 1));
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: rows501 }) });
    await flushAsync();

    assert.equal(savedIds.size, 500, 'Chunk 1 (500 items) must commit even when Chunk 2 fails');
    assert.deepEqual(chunkLog, [
      'chunk:500:c_1..c_500',
      'chunk:1:c_501..c_501',
      'history:true'
    ]);

    // After +3.5s backoff, tick() retries ONLY the remaining 1 item (c_501), NOT the already-confirmed 500 items!
    chunkLog.length = 0;
    fakeNow += 3500;
    h.tick();
    const poll2Idx = h.pending.length - 1;
    h.pending[poll2Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: rows501.slice(498) }) });
    await flushAsync();

    assert.equal(savedIds.size, 501, 'Remaining Chunk 2 item must succeed on retry and drain queue to 0');
    assert.deepEqual(chunkLog, ['chunk:1:c_501..c_501']);
    fakeNow += 1500;
    h.tick();
    await flushAsync();
    assert.deepEqual(chunkLog, [
      'chunk:1:c_501..c_501',
      'history:true'
    ]);

    // Idle poll makes 0 /record-calls requests
    chunkLog.length = 0;
    fakeNow += 2000;
    h.tick();
    const poll3Idx = h.pending.length - 1;
    h.pending[poll3Idx].resolve({ ok: true, json: async () => ({ generatorMetadata: rows501.slice(498) }) });
    await flushAsync();
    assert.deepEqual(chunkLog, []);

    // (b) Multi-byte UTF-8 byte-limit chunking: 12 items with 35,000 CJK chars each (~105KB UTF-8 per item -> ~1.26MB total > 1MB, though UTF-16 length is only ~420K)
    const bigCjkLabel = 'Gemini 4 ' + '测'.repeat(35000);
    const bigRows = Array.from({ length: 12 }, (_, idx) => makeFinalRow(`big_${idx + 1}`, 600 + idx, bigCjkLabel));
    fakeNow += 3500;
    h.tick();
    const pollBigIdx = h.pending.length - 1;
    h.pending[pollBigIdx].resolve({ ok: true, json: async () => ({ generatorMetadata: bigRows }) });
    await flushAsync();

    const bigChunks = chunkLog.filter(entry => entry.startsWith('chunk:'));
    assert.equal(bigChunks.length >= 2, true, `Expected >=2 UTF-8 byte-capped chunks, got: ${JSON.stringify(chunkLog)}`);
    for (let i = 1; i <= 12; i++) {
      assert.equal(savedIds.has(`big_${i}`), true, `Missing big_${i}`);
    }

    // Idle poll after byte-chunked drain makes 0 /record-calls requests
    chunkLog.length = 0;
    fakeNow += 3500;
    h.tick();
    const pollAfterBigIdx = h.pending.length - 1;
    h.pending[pollAfterBigIdx].resolve({ ok: true, json: async () => ({ generatorMetadata: bigRows.slice(9) }) });
    await flushAsync();
    assert.deepEqual(chunkLog, []);
  } finally {
    console.warn = origWarn;
    api.dispose();
  }
});

test('final call model enrichment with unchanged 100 tokens re-sends to host once (empty -> model, placeholder -> model, and in-flight enrichment)', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  h.finishScan(0);
  await flushAsync();

  const events = [];
  const savedLedger = new Map();
  let recordBehavior = calls => {
    for (const c of calls) savedLedger.set(c.callId, c);
    return Promise.resolve({ ok: true, changed: true });
  };

  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const desc = calls.map(c => `${c.callId}:${c.model || '(empty)'}:${c.modelKey || '(nokey)'}:${c.totalTokens}`).join(',');
      events.push(`recordCalls:${desc}`);
      return recordBehavior(calls);
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-12 15:55:00',
          summary: { grandTotalTokens: 120000, todayTokens: 12000 },
          dailyMap: { '2026-11-12': { total: 12000, input: 8000, cache: 2000, output: 2000, steps: 3 } }
        }
      });
    }
  };

  const makeRow100 = (id, stepIdx, modelDisplayName = '') => ({
    stepIndices: [stepIdx],
    status: 'final',
    chatModel: {
      ...(modelDisplayName ? { modelDisplayName } : {}),
      usage: { inputTokens: 60, cacheReadTokens: 0, outputTokens: 40, responseId: id },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  });

  try {
    // (a1) model: "" -> model: "Gemini 4 Carbon" with identical 100 tokens
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-1', 1, '')] }) });
    await flushAsync();
    assert.equal(savedLedger.get('resp-mdl-1')?.model, '');
    assert.equal(savedLedger.get('resp-mdl-1')?.isPriced, false);
    assert.deepEqual(events, [
      'recordCalls:resp-mdl-1:(empty):(nokey):100',
      'getTokenHistory:true'
    ]);

    // Unchanged empty-model poll makes 0 recordCalls
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-1', 1, '')] }) });
    await flushAsync();
    assert.deepEqual(events, []);

    // Model populates to "Gemini 4 Carbon" while tokens stay at 100 (60 in + 40 out) -> MUST re-send & refresh history!
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-1', 1, 'Gemini 4 Carbon')] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp-mdl-1:Gemini 4 Carbon:gemini-4-carbon:100',
      'getTokenHistory:true'
    ]);
    assert.equal(savedLedger.get('resp-mdl-1')?.model, 'Gemini 4 Carbon');
    assert.equal(savedLedger.get('resp-mdl-1')?.modelKey, 'gemini-4-carbon');
    assert.equal(savedLedger.get('resp-mdl-1')?.isPriced, true);

    // Subsequent identical poll makes 0 recordCalls
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-1', 1, 'Gemini 4 Carbon')] }) });
    await flushAsync();
    assert.deepEqual(events, []);

    // (a2) Placeholder ("MODEL_PLACEHOLDER_M18" -> "Gemini 4 Argon (High)") and unmapped slug ("unknown-preview-v0" -> "Gemini 4 Carbon") with unchanged 100 tokens
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({
        generatorMetadata: [
          makeRow100('resp-ph-unmapped', 2, 'unknown-preview-v0'),
          makeRow100('resp-ph-mapped', 3, 'MODEL_PLACEHOLDER_M18')
        ]
      })
    });
    await flushAsync();
    assert.equal(savedLedger.get('resp-ph-unmapped')?.modelKey, null);
    assert.equal(savedLedger.get('resp-ph-mapped')?.modelKey, null);
    assert.equal(savedLedger.get('resp-ph-mapped')?.isPriced, false);

    events.length = 0;
    fakeNow += 5000;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({
        generatorMetadata: [
          makeRow100('resp-ph-unmapped', 2, 'Gemini 4 Carbon'),
          makeRow100('resp-ph-mapped', 3, 'Gemini 4 Argon (High)')
        ]
      })
    });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp-ph-unmapped:Gemini 4 Carbon:gemini-4-carbon:100,resp-ph-mapped:Gemini 4 Argon (High):gemini-4-argon:100',
      'getTokenHistory:true'
    ]);
    assert.equal(savedLedger.get('resp-ph-unmapped')?.isPriced, true);
    assert.equal(savedLedger.get('resp-ph-mapped')?.model, 'Gemini 4 Argon (High)');
    assert.equal(savedLedger.get('resp-ph-mapped')?.modelKey, 'gemini-4-argon');
    assert.equal(savedLedger.get('resp-ph-mapped')?.isPriced, true);

    // Subsequent identical poll makes 0 recordCalls
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({
        generatorMetadata: [
          makeRow100('resp-ph-unmapped', 2, 'Gemini 4 Carbon'),
          makeRow100('resp-ph-mapped', 3, 'Gemini 4 Argon (High)')
        ]
      })
    });
    await flushAsync();
    assert.deepEqual(events, []);

    // (a3) In-flight model enrichment while model:"" flush is still awaiting
    events.length = 0;
    let resolveFirstInFlight;
    recordBehavior = calls => new Promise(r => {
      resolveFirstInFlight = val => {
        for (const c of calls) savedLedger.set(c.callId, c);
        r(val);
      };
    });
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-inflight', 4, '')] })
    });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-mdl-inflight:(empty):(nokey):100']);

    // Enriched model arrives while first flush is still in flight
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-inflight', 4, 'Gemini 4 Carbon')] })
    });
    await flushAsync();
    assert.deepEqual(events, ['recordCalls:resp-mdl-inflight:(empty):(nokey):100']);

    const finishFirst = resolveFirstInFlight;
    recordBehavior = calls => {
      for (const c of calls) savedLedger.set(c.callId, c);
      return Promise.resolve({ ok: true, changed: true });
    };
    finishFirst({ ok: true, changed: true });
    await flushAsync();

    assert.equal(savedLedger.get('resp-mdl-inflight')?.model, 'Gemini 4 Carbon');
    assert.equal(savedLedger.get('resp-mdl-inflight')?.isPriced, true);
    assert.equal(events.includes('recordCalls:resp-mdl-inflight:Gemini 4 Carbon:gemini-4-carbon:100'), true);

    // Next identical poll makes 0 recordCalls
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({ generatorMetadata: [makeRow100('resp-mdl-inflight', 4, 'Gemini 4 Carbon')] })
    });
    await flushAsync();
    assert.deepEqual(events, []);
  } finally {
    api.dispose();
  }
});

test('oversized >1 MiB first item never head-of-line blocks normal queued items and is quarantined in Live HTTP and recordCalls modes', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 12; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = Date.now();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  h.finishScan(0);
  await flushAsync();

  const origWarn = console.warn;
  console.warn = () => { };

  const makeRow = (id, stepIdx, modelLabel = 'Gemini 4 Carbon') => ({
    stepIndices: [stepIdx],
    status: 'final',
    chatModel: {
      modelDisplayName: modelLabel,
      responseModel: 'gemini-4-carbon',
      usage: { inputTokens: 500, cacheReadTokens: 100, outputTokens: 100, responseId: id },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
    }
  });

  // ~1.2 MiB UTF-8 string ('超' is 3 UTF-8 bytes -> 410,000 * 3 = 1,230,000 bytes > 1 MiB)
  const over1MiBLabel = 'Gemini 4 Carbon ' + '超'.repeat(410000);
  // ~950 KiB UTF-8 string (320,000 * 3 = 960,000 bytes -> >900 KiB and <=1 MiB)
  const mid950KiBLabel = 'Gemini 4 Carbon ' + '中'.repeat(320000);

  try {
    // Part 1: Live HTTP mode (>1 MiB first item + 950 KiB 413 item + normal items behind them)
    delete h.sandbox.window.contextMeterAPI.recordCalls;
    delete h.sandbox.window.contextMeterAPI.getTokenHistory;
    h.sandbox.window.__AGContextMeterLive = { port: 43299, token: 'live-tok' };

    const liveEvents = [];
    const liveSaved = new Set();
    const baseFetch = h.sandbox.fetch;
    h.sandbox.fetch = (url, options = {}) => {
      if (String(url).endsWith('/record-calls')) {
        const rawBody = String(options.body || '');
        const utf8Bytes = Buffer.byteLength(rawBody, 'utf8');
        const parsed = JSON.parse(rawBody);
        const ids = (parsed.calls || []).map(c => c.callId).join(',');
        if (utf8Bytes > 1024 * 1024 || ids === 'mid_413_live') {
          liveEvents.push(`http413:${ids}`);
          return Promise.resolve({ ok: false, status: 413, json: async () => ({ ok: false, error: 'Payload too large' }) });
        }
        liveEvents.push(`liveSaved:${ids}`);
        for (const c of parsed.calls || []) liveSaved.add(c.callId);
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, changed: true }) });
      }
      if (String(url).endsWith('/token-history')) {
        const parsed = JSON.parse(String(options.body || '{}'));
        liveEvents.push(`liveHistory:${Boolean(parsed.force)}`);
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            data: {
              updatedAt: '2026-11-12 16:00:00',
              summary: { grandTotalTokens: 1400, todayTokens: 1400 },
              dailyMap: { '2026-11-12': { total: 1400, input: 1000, cache: 200, output: 200, steps: 2 } }
            }
          })
        });
      }
      if (String(url).endsWith('/get-settings')) {
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: false }) });
      }
      return baseFetch(url, options);
    };

    // Enqueue >1 MiB item FIRST, 950 KiB 413 item SECOND, and normal items AFTER them!
    const liveBatch = [
      makeRow('huge_live_1', 1, over1MiBLabel),
      makeRow('mid_413_live', 2, mid950KiBLabel),
      makeRow('norm_live_1', 3),
      makeRow('norm_live_2', 4)
    ];
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: liveBatch }) });
    await flushAsync();

    // Normal items MUST drain FIRST without head-of-line blocking, >1 MiB item quarantined immediately, 413 item quarantined on 413!
    assert.deepEqual(Array.from(liveSaved), ['norm_live_1', 'norm_live_2']);
    assert.deepEqual(liveEvents, [
      'liveSaved:norm_live_1,norm_live_2',
      'http413:mid_413_live',
      'liveHistory:true'
    ]);

    // Subsequent poll + tick() with identical rows must NOT re-enqueue quarantined items or spin!
    liveEvents.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: liveBatch }) });
    await flushAsync();
    fakeNow += 3500;
    h.tick();
    await flushAsync();
    assert.deepEqual(liveEvents, [], 'Quarantined oversized items must not retry infinitely on subsequent polls/ticks');

    // Part 2: IPC recordCalls mode rejecting >1 MiB payloads while normal items behind it drain first
    const ipcEvents = [];
    const ipcSaved = new Set();
    h.sandbox.window.contextMeterAPI = {
      ...h.sandbox.window.contextMeterAPI,
      recordCalls: calls => {
        const bytes = Buffer.byteLength(JSON.stringify({ calls }), 'utf8');
        const ids = calls.map(c => c.callId).join(',');
        if (bytes > 1024 * 1024) {
          ipcEvents.push(`ipcRejectOversize:${ids}`);
          return Promise.resolve({ ok: false, error: 'Payload exceeds 1MiB' });
        }
        ipcEvents.push(`ipcSaved:${ids}`);
        for (const c of calls) ipcSaved.add(c.callId);
        return Promise.resolve({ ok: true, changed: true });
      },
      getTokenHistory: force => {
        ipcEvents.push(`ipcHistory:${Boolean(force)}`);
        return Promise.resolve({
          ok: true,
          data: {
            updatedAt: '2026-11-12 16:01:00',
            summary: { grandTotalTokens: 2800, todayTokens: 2800 },
            dailyMap: { '2026-11-12': { total: 2800, input: 2000, cache: 400, output: 400, steps: 4 } }
          }
        });
      }
    };

    const ipcBatch = [
      makeRow('huge_ipc_1', 10, over1MiBLabel),
      makeRow('norm_ipc_1', 11),
      makeRow('norm_ipc_2', 12)
    ];
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: ipcBatch }) });
    await flushAsync();

    assert.deepEqual(Array.from(ipcSaved), ['norm_ipc_1', 'norm_ipc_2']);
    assert.deepEqual(ipcEvents, [
      'ipcSaved:norm_ipc_1,norm_ipc_2',
      'ipcRejectOversize:huge_ipc_1',
      'ipcHistory:true'
    ], 'Normal items drain first; rejected >1 MiB IPC item is quarantined after single attempt');

    // Subsequent poll + tick() makes 0 further recordCalls attempts!
    ipcEvents.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: ipcBatch }) });
    await flushAsync();
    fakeNow += 3500;
    h.tick();
    await flushAsync();
    assert.deepEqual(ipcEvents, []);

    // Part 3: Transient IPC write failures on >1 MiB records (EBUSY / Promise reject) must NOT be misclassified as oversize — must retry & succeed!
    let transientHugeAttempt = 0;
    h.sandbox.window.contextMeterAPI = {
      ...h.sandbox.window.contextMeterAPI,
      recordCalls: calls => {
        const ids = calls.map(c => c.callId).join(',');
        if (ids === 'huge_ipc_code_limit') {
          ipcEvents.push(`ipcCodeQuarantine:${ids}`);
          return Promise.resolve({ ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'limit hit' });
        }
        if (ids === 'huge_ipc_transient') {
          transientHugeAttempt++;
          ipcEvents.push(`ipcHugeAttempt#${transientHugeAttempt}:${ids}`);
          if (transientHugeAttempt === 1) {
            return Promise.resolve({ ok: false, error: '保存账本落盘失败: EBUSY' });
          }
          if (transientHugeAttempt === 2) {
            return Promise.reject(new Error('EBUSY: resource busy'));
          }
          for (const c of calls) ipcSaved.add(c.callId);
          return Promise.resolve({ ok: true, changed: true });
        }
        ipcEvents.push(`ipcSaved:${ids}`);
        for (const c of calls) ipcSaved.add(c.callId);
        return Promise.resolve({ ok: true, changed: true });
      }
    };

    // Attempt 1: >1 MiB item fails transiently with EBUSY while normal items behind it still save immediately
    const ipcTransientBatch1 = [
      makeRow('huge_ipc_transient', 20, over1MiBLabel),
      makeRow('norm_ipc_3', 21)
    ];
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: ipcTransientBatch1 }) });
    await flushAsync();

    assert.equal(ipcSaved.has('norm_ipc_3'), true, 'Normal record behind transient >1 MiB item must save immediately');
    assert.equal(ipcSaved.has('huge_ipc_transient'), false);
    assert.deepEqual(ipcEvents, [
      'ipcSaved:norm_ipc_3',
      'ipcHugeAttempt#1:huge_ipc_transient',
      'ipcHistory:true'
    ]);

    // Attempt 2 (+3.5s, with a new normal record norm_ipc_4 arriving): norm_ipc_4 drains first, then >1 MiB retries (#2) and rejects transiently
    ipcEvents.length = 0;
    const ipcTransientBatch2 = [
      makeRow('huge_ipc_transient', 20, over1MiBLabel),
      makeRow('norm_ipc_3', 21),
      makeRow('norm_ipc_4', 22)
    ];
    fakeNow += 3500;
    h.tick();
    // Wait: tick() starts retry #2 immediately if no new normal item arrived yet; verify retry #2 ran, then Poll 2 delivers norm_ipc_4 which drains immediately!
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: ipcTransientBatch2 }) });
    await flushAsync();

    assert.equal(ipcSaved.has('norm_ipc_4'), true, 'New normal record must drain immediately even while >1 MiB item is in retry backoff');
    assert.equal(ipcEvents.includes('ipcHugeAttempt#2:huge_ipc_transient'), true);
    assert.equal(ipcEvents.includes('ipcSaved:norm_ipc_4'), true);

    // Attempt 3 (+3.5s via tick() without needing RPC rows): >1 MiB record retries (#3), succeeds, saves, and refreshes token history!
    ipcEvents.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [] }) });
    await flushAsync();

    assert.equal(ipcSaved.has('huge_ipc_transient'), true, 'Transiently failing >1 MiB IPC record must NOT be quarantined and must commit on retry');
    assert.deepEqual(ipcEvents, [
      'ipcHugeAttempt#3:huge_ipc_transient',
      'ipcHistory:true'
    ]);

    // Subsequent poll with huge_ipc_transient makes 0 recordCalls (committed in syncedFinalMap), while explicit code:PAYLOAD_TOO_LARGE quarantines in 1 attempt
    ipcEvents.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({
        generatorMetadata: [
          makeRow('huge_ipc_transient', 20, over1MiBLabel),
          makeRow('huge_ipc_code_limit', 23, over1MiBLabel)
        ]
      })
    });
    await flushAsync();
    assert.deepEqual(ipcEvents, ['ipcCodeQuarantine:huge_ipc_code_limit']);

    ipcEvents.length = 0;
    fakeNow += 3500;
    h.tick();
    await flushAsync();
    assert.deepEqual(ipcEvents, ['ipcHistory:true'], 'The deferred history refresh runs without re-sending either oversized record');
  } finally {
    console.warn = origWarn;
    api.dispose();
  }
});

test('[P2] renderer watermark re-sends when RPC upgrades provisional date to authoritative date (same-cost cross-month & cross-rate-tier) without transcript log', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { recordModelCalls } = require('./meter-collector');

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-renderer-date-upgrade-'));
  const ledgerPath = path.join(tempDir, 'pricing_ledger_v1.json');
  const prevWindow = globalThis.window;
  const origDateNow = Date.now;

  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = new Date(2026, 10, 12, 23, 59, 58).getTime(); // 本地 2026-11-12 23:59:58
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  globalThis.window = h.sandbox.window;
  Date.now = () => fakeNow;

  h.finishScan(0);
  await flushAsync();

  const events = [];
  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const desc = calls.map(c => `${c.callId}:${c.date}:${c.dateSource || 'none'}:${c.costUSD}`).join(',');
      events.push(`recordCalls:${desc}`);
      const res = recordModelCalls(calls, { agDir: tempDir });
      return Promise.resolve({ ok: res.ok, changed: res.changed, error: res.error, phase: res.phase });
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-12 23:59:59',
          summary: { grandTotalTokens: 405000, todayTokens: 0 },
          dailyMap: { '2026-10-28': { total: 405000, input: 300000, cache: 100000, output: 5000, steps: 1 } }
        }
      });
    }
  };

  try {
    // 1) 首次轮询：RPC 未返回时间，临时打上 2026-11-12（Claude Opus 5.5 费率 $1.32）并写入磁盘账本
    const rowProvisionalNov = {
      stepIndices: [1],
      status: 'final',
      chatModel: {
        modelDisplayName: 'Claude Opus 5.5 (High)',
        usage: { inputTokens: 300000, cacheReadTokens: 100000, outputTokens: 5000, responseId: 'resp_rpc_late_date' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    };
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowProvisionalNov] }) });
    await flushAsync();

    assert.deepEqual(events, [
      'recordCalls:resp_rpc_late_date:2026-11-12:provisional:1.32',
      'getTokenHistory:true'
    ]);
    let disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_rpc_late_date.date, '2026-11-12');
    assert.equal(disk.calls.resp_rpc_late_date.dateIsProvisional, true);

    // 2) 跨零点进入 2026-11-13 00:00:03，但 RPC 仍无真实时间（依然是 provisional）：不得产生跨零点无效重传
    events.length = 0;
    fakeNow = new Date(2026, 10, 13, 0, 0, 3).getTime();
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowProvisionalNov] }) });
    await flushAsync();
    assert.deepEqual(events, [], '仍为临时日期时跨零点轮询不得误触发重复入账');

    // 3) RPC 后补真实日期 2026-10-28（Token 与 $1.32 费用完全相同，且无本地 transcript.jsonl）：渲染层必须识别日期来源提升并重传落盘！
    events.length = 0;
    fakeNow += 3500;
    const rowAuthoritativeOct = {
      ...rowProvisionalNov,
      created_at: '2026-10-28T09:00:00Z'
    };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowAuthoritativeOct] }) });
    await flushAsync();

    assert.deepEqual(events, [
      'recordCalls:resp_rpc_late_date:2026-10-28:created_at:1.32',
      'getTokenHistory:true'
    ], 'RPC 补齐真实日期后必须触发单次重传并刷新历史');
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_rpc_late_date.date, '2026-10-28');
    assert.equal(disk.calls.resp_rpc_late_date.dateIsProvisional, false);
    assert.equal(disk.calls.resp_rpc_late_date.costUSD, 1.32);

    // 4) 后续相同轮询稳定零重发
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowAuthoritativeOct] }) });
    await flushAsync();
    assert.deepEqual(events, []);

    // 5) 跨调价日回拨（临时 2026-12-02 $1.22 -> RPC 后补真实 2026-11-25 $0.61，费用下降）：同样重传 1 次并将 $0.61 落盘，后续稳定零重发
    events.length = 0;
    fakeNow = new Date(2026, 11, 2, 10, 0, 0).getTime(); // 2026-12-02
    const rowCarbonProvDec = {
      stepIndices: [2],
      status: 'final',
      chatModel: {
        modelDisplayName: 'Gemini 4 Carbon (High)',
        responseModel: 'gemini-4-carbon',
        usage: { inputTokens: 250000, cacheReadTokens: 100000, outputTokens: 10000, responseId: 'resp_rpc_rate_drop' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    };
    h.tick();
    if (h.scans.length > 1) h.finishScan(h.scans.length - 1);
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowAuthoritativeOct, rowCarbonProvDec] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_rpc_rate_drop:2026-12-02:provisional:1.22',
      'getTokenHistory:true'
    ]);

    events.length = 0;
    fakeNow += 5000;
    const rowCarbonAuthNov = {
      ...rowCarbonProvDec,
      created_at: '2026-11-25T10:00:00Z'
    };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowAuthoritativeOct, rowCarbonAuthNov] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_rpc_rate_drop:2026-11-25:created_at:0.61',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_rpc_rate_drop.date, '2026-11-25');
    assert.equal(disk.calls.resp_rpc_rate_drop.costUSD, 0.61);

    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowAuthoritativeOct, rowCarbonAuthNov] }) });
    await flushAsync();
    assert.deepEqual(events, [], '费用随真实日期下调落盘后，后续轮询不得因旧高价水位误判或重发');
  } finally {
    Date.now = origDateNow;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    api.dispose();
    try { fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch { }
  }
});

test('[P3] provisional Carbon call crossing 11-30 -> 12-01 rate-hike midnight does not trigger spurious cost-growth re-send', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { recordModelCalls } = require('./meter-collector');

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-renderer-prov-rate-midnight-'));
  const ledgerPath = path.join(tempDir, 'pricing_ledger_v1.json');
  const prevWindow = globalThis.window;
  const origDateNow = Date.now;

  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = new Date(2026, 10, 30, 23, 59, 58).getTime(); // 本地 2026-11-30 23:59:58
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  globalThis.window = h.sandbox.window;
  Date.now = () => fakeNow;

  h.finishScan(0);
  await flushAsync();

  const events = [];
  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const desc = calls.map(c => `${c.callId}:${c.date}:${c.dateSource || 'none'}:${c.costUSD}`).join(',');
      events.push(`recordCalls:${desc}`);
      const res = recordModelCalls(calls, { agDir: tempDir });
      return Promise.resolve({ ok: res.ok, changed: res.changed, error: res.error, phase: res.phase });
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-11-30 23:59:59',
          summary: { grandTotalTokens: 360000, todayTokens: 360000 },
          dailyMap: { '2026-11-30': { total: 360000, input: 250000, cache: 100000, output: 10000, steps: 1 } }
        }
      });
    }
  };

  try {
    // 1) 2026-11-30 23:59:58 首次观测无时间戳 Carbon 调用：按 11-30 费率 ($0.61) 记临时日期并落盘
    const rowCarbonProv = {
      stepIndices: [1],
      status: 'final',
      chatModel: {
        modelDisplayName: 'Gemini 4 Carbon (High)',
        responseModel: 'gemini-4-carbon',
        usage: { inputTokens: 250000, cacheReadTokens: 100000, outputTokens: 10000, responseId: 'resp_carbon_prov_midnight' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    };
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowCarbonProv] }) });
    await flushAsync();

    assert.deepEqual(events, [
      'recordCalls:resp_carbon_prov_midnight:2026-11-30:provisional:0.61',
      'getTokenHistory:true'
    ]);
    assert.equal(api.snapshot().sessionCostTotal, 0.61);

    // 2) 跨过 11-30 -> 12-01 调价零点（未锚定时按 12-01 会变成 $1.22）：仍为临时日期且用量未变，不得触发任何重传，面板费用保持 $0.61
    events.length = 0;
    fakeNow = new Date(2026, 11, 1, 0, 0, 3).getTime(); // 本地 2026-12-01 00:00:03
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowCarbonProv] }) });
    await flushAsync();
    assert.deepEqual(events, [], '仍为临时日期跨过 Carbon 调价零点时不得因费率上涨触发无效重传');
    assert.equal(api.snapshot().sessionCostTotal, 0.61);

    // 3) 切换会话清空 sessionCallsMap 后再切回原会话（仍在 12-01）：凭 syncedFinalMap 锚定 11-30 临时日期，依然零重传且会话费用保持 $0.61
    h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
    fakeNow += 3500;
    h.tick();
    await flushAsync();

    h.sandbox.location.pathname = '/c/11111111-1111-1111-1111-111111111111';
    fakeNow += 3500;
    h.tick();
    if (h.scans.length > 0) h.finishScan(h.scans.length - 1);
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowCarbonProv] }) });
    await flushAsync();
    assert.deepEqual(events, [], '跨路由切回后仍不得因 12-01 调价触发无效重传');
    assert.equal(api.snapshot().sessionCostTotal, 0.61);

    // 4) 同在 12-01 仍为临时日期时，若真实用量增长（如配比变化 + 输出增至 15k）：必须按锚定的 11-30 费率 ($0.755) 重传更新，而非 12-01 费率
    events.length = 0;
    fakeNow += 3500;
    const rowCarbonProgressedUsage = {
      ...rowCarbonProv,
      chatModel: {
        ...rowCarbonProv.chatModel,
        usage: { inputTokens: 300000, cacheReadTokens: 50000, outputTokens: 15000, responseId: 'resp_carbon_prov_midnight' }
      }
    };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowCarbonProgressedUsage] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_carbon_prov_midnight:2026-11-30:provisional:0.755',
      'getTokenHistory:true'
    ]);
    let disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_carbon_prov_midnight.date, '2026-11-30');
    assert.equal(disk.calls.resp_carbon_prov_midnight.costUSD, 0.755);

    // 5) 随后 RPC 补齐真实本地 2026-12-01 时间戳：日期来源升阶 (1 -> 3)，按 12-01 费率 ($1.51) 校准落盘，后续轮询零重发
    events.length = 0;
    fakeNow += 5000;
    const rowCarbonAuthDec = {
      ...rowCarbonProgressedUsage,
      created_at: new realDate(2026, 11, 1, 0, 0, 1).toISOString()
    };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowCarbonAuthDec] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_carbon_prov_midnight:2026-12-01:created_at:1.51',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_carbon_prov_midnight.date, '2026-12-01');
    assert.equal(disk.calls.resp_carbon_prov_midnight.dateIsProvisional, false);
    assert.equal(disk.calls.resp_carbon_prov_midnight.costUSD, 1.51);

    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowCarbonAuthDec] }) });
    await flushAsync();
    assert.deepEqual(events, []);
  } finally {
    Date.now = origDateNow;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    api.dispose();
    try { fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch { }
  }
});

test('[P2] same-rank authoritative created_at revision updates persisted ledger date & costUSD and settles cleanly', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { recordModelCalls } = require('./meter-collector');

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-renderer-same-rank-date-'));
  const ledgerPath = path.join(tempDir, 'pricing_ledger_v1.json');
  const prevWindow = globalThis.window;
  const origDateNow = Date.now;

  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const flushAsync = async () => {
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setImmediate(resolve));
    }
  };

  let fakeNow = new Date(2026, 11, 1, 12, 0, 0).getTime();
  const realDate = h.sandbox.Date;
  const MockDate = function (...args) {
    return args.length ? new realDate(...args) : new realDate(fakeNow);
  };
  MockDate.now = () => fakeNow;
  MockDate.parse = realDate.parse;
  MockDate.UTC = realDate.UTC;
  h.sandbox.Date = MockDate;

  globalThis.window = h.sandbox.window;
  Date.now = () => fakeNow;

  h.finishScan(0);
  await flushAsync();

  const events = [];
  h.sandbox.window.contextMeterAPI = {
    ...h.sandbox.window.contextMeterAPI,
    recordCalls: calls => {
      const res = recordModelCalls(calls, { agDir: tempDir });
      const desc = calls.map(c => `${c.callId}:${c.date}:${c.costUSD}:changed=${res.changed}`).join(',');
      events.push(`recordCalls:${desc}`);
      return Promise.resolve({ ok: res.ok, changed: res.changed, error: res.error, phase: res.phase, code: res.code });
    },
    getTokenHistory: force => {
      events.push(`getTokenHistory:${Boolean(force)}`);
      return Promise.resolve({
        ok: true,
        data: {
          updatedAt: '2026-12-01 12:00:00',
          summary: { grandTotalTokens: 360000, todayTokens: 360000 },
          dailyMap: { '2026-12-01': { total: 360000, input: 250000, cache: 100000, output: 10000, steps: 1 } }
        }
      });
    }
  };

  try {
    // 1) 初始权威时间 2026-11-12 入账 ($0.61, sourceRevision: 1)
    const rowNov = {
      stepIndices: [1],
      status: 'final',
      sourceRevision: 1,
      created_at: '2026-11-12T10:00:00Z',
      chatModel: {
        modelDisplayName: 'Gemini 4 Carbon (High)',
        responseModel: 'gemini-4-carbon',
        usage: { inputTokens: 250000, cacheReadTokens: 100000, outputTokens: 10000, responseId: 'resp_same_rank_e2e' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    };
    h.pending[0].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNov] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_same_rank_e2e:2026-11-12:0.61:changed=true',
      'getTokenHistory:true'
    ]);
    let disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_same_rank_e2e.date, '2026-11-12');
    assert.equal(disk.calls.resp_same_rank_e2e.costUSD, 0.61);

    // 2) 同等级 created_at 正向修正至 2026-12-01 (sourceRevision: 2, 同用量 360k)：后端返回 changed=true 并更新磁盘为 12-01 / $1.22
    events.length = 0;
    fakeNow += 6000;
    const rowDec = {
      ...rowNov,
      sourceRevision: 2,
      created_at: '2026-12-01T10:00:00Z'
    };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowDec] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_same_rank_e2e:2026-12-01:1.22:changed=true',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_same_rank_e2e.date, '2026-12-01');
    assert.equal(disk.calls.resp_same_rank_e2e.costUSD, 1.22);
    assert.equal(api.snapshot().sessionCostTotal, 1.22);

    // 2b) 新修正 -> 同用量旧包 (rev=1 及无版本旧包) -> 重复旧包（含切路由再切回）：严禁重发或回滚日期/费用
    const rowNovUnversioned = { ...rowNov };
    delete rowNovUnversioned.sourceRevision;
    for (const staleVariant of [rowNov, rowNov, rowNovUnversioned]) {
      events.length = 0;
      fakeNow += 3500;
      h.tick();
      h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [staleVariant] }) });
      await flushAsync();
      assert.deepEqual(events, [], '同用量旧包及重复旧包不得触发重传');
      assert.equal(api.snapshot().sessionCostTotal, 1.22);
    }
    h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
    fakeNow += 3500;
    h.tick();
    await flushAsync();
    h.sandbox.location.pathname = '/c/11111111-1111-1111-1111-111111111111';
    fakeNow += 3500;
    h.tick();
    if (h.scans.length > 0) h.finishScan(h.scans.length - 1);
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovUnversioned] }) });
    await flushAsync();
    assert.deepEqual(events, [], '跨路由切回后收到同用量旧包依然零重发、零回滚');
    assert.equal(api.snapshot().sessionCostTotal, 1.22);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_same_rank_e2e.date, '2026-12-01');
    assert.equal(disk.calls.resp_same_rank_e2e.costUSD, 1.22);

    // 3) 同等级 created_at 逆向修正回 2026-11-15 (sourceRevision: 3)：双向校准更新磁盘回 2026-11-15 / $0.61，随后迟到 rev=2 零重发
    events.length = 0;
    fakeNow += 6000;
    const rowNovRevised = {
      ...rowNov,
      sourceRevision: 3,
      created_at: '2026-11-15T10:00:00Z'
    };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRevised] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_same_rank_e2e:2026-11-15:0.61:changed=true',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_same_rank_e2e.date, '2026-11-15');
    assert.equal(disk.calls.resp_same_rank_e2e.costUSD, 0.61);
    assert.equal(api.snapshot().sessionCostTotal, 0.61);

    for (const staleAfterRev3 of [rowDec, rowDec]) {
      events.length = 0;
      fakeNow += 3500;
      h.tick();
      h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [staleAfterRev3] }) });
      await flushAsync();
      assert.deepEqual(events, [], '逆向校准后迟到的高费率旧修订包不得触发重发');
      assert.equal(api.snapshot().sessionCostTotal, 0.61);
    }

    // 4) 无版本冲突交替场景 ([11-12, 12-01, 11-12, 12-01])：保持首个已确认权威日期，零反复重发
    events.length = 0;
    fakeNow += 6000;
    const rowUnvA = {
      stepIndices: [2],
      status: 'final',
      created_at: '2026-11-12T10:00:00Z',
      chatModel: {
        modelDisplayName: 'Gemini 4 Carbon (High)',
        responseModel: 'gemini-4-carbon',
        usage: { inputTokens: 250000, cacheReadTokens: 100000, outputTokens: 10000, responseId: 'resp_unv_alt' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    };
    const rowUnvB = { ...rowUnvA, created_at: '2026-12-01T10:00:00Z' };
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRevised, rowUnvA] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_unv_alt:2026-11-12:0.61:changed=true',
      'getTokenHistory:true'
    ]);
    for (const alt of [rowUnvB, rowUnvA, rowUnvB]) {
      events.length = 0;
      fakeNow += 3500;
      h.tick();
      h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRevised, alt] }) });
      await flushAsync();
      assert.deepEqual(events, [], '两版无版本同用量快照交替到达时不得重发震荡');
      assert.equal(api.snapshot().sessionCostTotal, 1.22); // 0.61 + 0.61
    }

    // 5) “总量增加、输出量下降”交叉变化前后端联动：input=100k,out=20k,tot=120k,11-12 ($0.40) -> input=130k,out=10k,tot=140k,12-01 ($0.72)
    fakeNow += 6000;
    const rowCross1 = {
      stepIndices: [3],
      status: 'final',
      created_at: '2026-11-12T10:00:00Z',
      chatModel: {
        modelDisplayName: 'Gemini 4 Carbon (High)',
        responseModel: 'gemini-4-carbon',
        usage: { inputTokens: 100000, cacheReadTokens: 0, outputTokens: 20000, responseId: 'resp_cross_e2e' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } }
      }
    };
    const rowCross2 = {
      ...rowCross1,
      created_at: '2026-12-01T10:00:00Z',
      chatModel: {
        ...rowCross1.chatModel,
        usage: { inputTokens: 130000, cacheReadTokens: 0, outputTokens: 10000, responseId: 'resp_cross_e2e' }
      }
    };
    h.tick();
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRevised, rowUnvA, rowCross1] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_cross_e2e:2026-11-12:0.4:changed=true',
      'getTokenHistory:true'
    ]);

    fakeNow += 6000;
    h.tick();
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRevised, rowUnvA, rowCross2] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_cross_e2e:2026-12-01:0.72:changed=true',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_cross_e2e.inputTokens, 130000);
    assert.equal(disk.calls.resp_cross_e2e.outputTokens, 10000);
    assert.equal(disk.calls.resp_cross_e2e.totalTokens, 140000);
    assert.equal(disk.calls.resp_cross_e2e.date, '2026-12-01');
    assert.equal(disk.calls.resp_cross_e2e.costUSD, 0.72);
    assert.equal(Number(api.snapshot().sessionCostTotal.toFixed(4)), 1.94); // 0.61 + 0.61 + 0.72

    // 迟到的旧交叉快照 (120k/20k, 11-12) 到达时零重发，磁盘与面板完全一致
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRevised, rowUnvA, rowCross1] }) });
    await flushAsync();
    assert.deepEqual(events, []);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_cross_e2e.totalTokens, 140000);
    assert.equal(disk.calls.resp_cross_e2e.outputTokens, 10000);
    assert.equal(disk.calls.resp_cross_e2e.date, '2026-12-01');
    assert.equal(disk.calls.resp_cross_e2e.costUSD, 0.72);

    // 6a) 仅显式修订号提升 (sourceRevision: 3 -> 4，日期/总量/输出均未变)：提交 1 次更新账本版本，随后零重发
    fakeNow += 6000;
    const rowNovRev4 = { ...rowNovRevised, sourceRevision: 4 };
    h.tick();
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRev4, rowUnvA, rowCross2] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_same_rank_e2e:2026-11-15:0.61:changed=true',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_same_rank_e2e.sourceRevision, 4);

    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRev4, rowUnvA, rowCross2] }) });
    await flushAsync();
    assert.deepEqual(events, [], '仅修订号提升提交确认后，后续相同修订号轮询必须零重发');

    // 6b) 同总量/输出量下输入与缓存重新分配导致费用下降 (rev=1: inp=1M,cap=0,$2.10 -> rev=2: inp=100k,cap=900k,$0.39) 及迟到旧版防护
    fakeNow += 6000;
    const rowSplitRev1 = {
      stepIndices: [4],
      status: 'final',
      sourceRevision: 1,
      created_at: '2026-11-12T10:00:00Z',
      chatModel: {
        modelDisplayName: 'Gemini 4 Carbon (High)',
        responseModel: 'gemini-4-carbon',
        usage: { inputTokens: 1000000, cacheReadTokens: 0, outputTokens: 10000, responseId: 'resp_split_rebalance' },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 1048576 } }
      }
    };
    const rowSplitRev2 = {
      ...rowSplitRev1,
      sourceRevision: 2,
      chatModel: {
        ...rowSplitRev1.chatModel,
        usage: { inputTokens: 100000, cacheReadTokens: 900000, outputTokens: 10000, responseId: 'resp_split_rebalance' }
      }
    };
    h.tick();
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRev4, rowUnvA, rowCross2, rowSplitRev1] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_split_rebalance:2026-11-12:2.1:changed=true',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_split_rebalance.inputTokens, 1000000);
    assert.equal(disk.calls.resp_split_rebalance.cacheTokens, 0);
    assert.equal(disk.calls.resp_split_rebalance.costUSD, 2.1);

    fakeNow += 6000;
    h.tick();
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRev4, rowUnvA, rowCross2, rowSplitRev2] }) });
    await flushAsync();
    assert.deepEqual(events, [
      'recordCalls:resp_split_rebalance:2026-11-12:0.39:changed=true',
      'getTokenHistory:true'
    ]);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_split_rebalance.inputTokens, 100000);
    assert.equal(disk.calls.resp_split_rebalance.cacheTokens, 900000);
    assert.equal(disk.calls.resp_split_rebalance.costUSD, 0.39);
    assert.equal(disk.calls.resp_split_rebalance.sourceRevision, 2);
    assert.equal(Number(api.snapshot().sessionCostTotal.toFixed(4)), 2.33); // 0.61 + 0.61 + 0.72 + 0.39

    // 迟到的高费用旧版本 rev=1 ($2.10) 在同路由与跨路由切回后均不得覆盖或重发
    events.length = 0;
    fakeNow += 3500;
    h.tick();
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRev4, rowUnvA, rowCross2, rowSplitRev1] }) });
    await flushAsync();
    assert.deepEqual(events, []);
    assert.equal(Number(api.snapshot().sessionCostTotal.toFixed(4)), 2.33);

    h.sandbox.location.pathname = '/c/22222222-2222-2222-2222-222222222222';
    fakeNow += 3500;
    h.tick();
    await flushAsync();
    h.sandbox.location.pathname = '/c/11111111-1111-1111-1111-111111111111';
    fakeNow += 3500;
    h.tick();
    if (h.scans.length > 0) h.finishScan(h.scans.length - 1);
    await flushAsync();
    events.length = 0;
    h.pending[h.pending.length - 1].resolve({ ok: true, json: async () => ({ generatorMetadata: [rowNovRev4, rowUnvA, rowCross2, rowSplitRev1] }) });
    await flushAsync();
    assert.deepEqual(events, [], '跨路由切回后收到同总量高费用旧版本 rev=1 仍不得覆盖或重发');
    assert.equal(Number(api.snapshot().sessionCostTotal.toFixed(4)), 2.33);
    disk = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    assert.equal(disk.calls.resp_split_rebalance.inputTokens, 100000);
    assert.equal(disk.calls.resp_split_rebalance.cacheTokens, 900000);
    assert.equal(disk.calls.resp_split_rebalance.costUSD, 0.39);
  } finally {
    Date.now = origDateNow;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    api.dispose();
    try { fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch { }
  }
});

test('PR #13 & PR #21: 弹窗动态锚点定位、首帧显示前预设坐标、无缩放/left防抖与繁中术语回归', async () => {
  const pathMod = require('node:path');
  const cssSrc = fs.readFileSync(pathMod.join(__dirname, 'src', 'renderer', 'styles.css'), 'utf8');
  // 1. 验证 styles.css 无 .ag-unit:active transform 缩放且 #panel-tokens 无 left transition
  const activeBlock = cssSrc.match(/\.ag-unit:active\s*\{[^}]*\}/)?.[0] || '';
  assert.doesNotMatch(activeBlock, /transform\s*:\s*scale/i, '.ag-unit:active 不应有按压缩放');
  const tokensRule = cssSrc.match(/#panel-tokens\s*\{[^}]*\}/)?.[0] || '';
  assert.doesNotMatch(tokensRule, /\bleft\s+\./i, '#panel-tokens 不应对 left 做过渡动画');
  assert.match(cssSrc, /#overflow-menu\s*\{[^}]*box-sizing\s*:\s*border-box/i);

  // 2. 验证每个触发按钮锚点（badge / badge-speed / badge-tokens / badge-quota / overflow）与先定位再显示
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  try {
    h.sandbox.window.innerWidth = 1280;
    h.sandbox.window.innerHeight = 800;
    h.host.getBoundingClientRect = () => ({ left: 820, top: 6, width: 320, height: 28, right: 1140, bottom: 34 });
    h.elements.get('badge').getBoundingClientRect = () => ({ left: 820, top: 6, width: 88, height: 28, right: 908, bottom: 34 });
    h.elements.get('badge-speed').getBoundingClientRect = () => ({ left: 912, top: 6, width: 64, height: 28, right: 976, bottom: 34 });
    h.elements.get('badge-tokens').getBoundingClientRect = () => ({ left: 980, top: 6, width: 68, height: 28, right: 1048, bottom: 34 });
    h.elements.get('badge-quota').getBoundingClientRect = () => ({ left: 1052, top: 6, width: 52, height: 28, right: 1104, bottom: 34 });
    h.elements.get('badge-overflow').getBoundingClientRect = () => ({ left: 1108, top: 6, width: 28, height: 28, right: 1136, bottom: 34 });

    // 验证 showPanel 在 hidden=false 前已将 style.left 写入
    let leftWhenUnhidden = null;
    const panel = h.elements.get('panel');
    let hiddenVal = true;
    Object.defineProperty(panel, 'hidden', {
      get: () => hiddenVal,
      set: (v) => {
        if (v === false) leftWhenUnhidden = panel.style.left;
        hiddenVal = Boolean(v);
      }
    });

    h.elements.get('badge').click();
    assert.ok(leftWhenUnhidden && leftWhenUnhidden !== '', '取消 hidden 前必须已预设 style.left');
    assert.equal(panel.style.left, `${908 - 472}px`);
    assert.equal(h.elements.get('badge').getAttribute('aria-expanded'), 'true');
    assert.equal(h.elements.get('badge-speed').getAttribute('aria-expanded'), 'false');

    h.elements.get('badge-speed').click();
    assert.equal(panel.style.left, `${976 - 472}px`);
    assert.equal(h.elements.get('badge-speed').getAttribute('aria-expanded'), 'true');

    h.elements.get('badge-tokens').click();
    assert.equal(h.elements.get('panel-tokens').style.left, `${1048 - 730}px`);

    h.elements.get('badge-quota').trigger('click', { detail: 0 });
    assert.equal(h.elements.get('panel-quota').style.left, `${1104 - 460}px`);

    // 溢出入口打开 tokens / quota 时必须对齐 badge-overflow 而非隐藏按钮
    h.elements.get('badge-overflow').click();
    assert.equal(h.elements.get('overflow-menu').hidden, false);
    assert.equal(h.elements.get('overflow-menu').style.left, `${1136 - 220}px`);
    h.elements.get('overflow-tokens-btn').click();
    assert.equal(h.elements.get('panel-tokens').style.left, `${1136 - 730}px`);
    h.elements.get('overflow-quota-btn').click();
    assert.equal(h.elements.get('panel-quota').style.left, `${1136 - 460}px`);

    // 窄屏越界钳位
    h.sandbox.window.innerWidth = 600;
    h.host.getBoundingClientRect = () => ({ left: 400, top: 6, width: 180, height: 28, right: 580, bottom: 34 });
    h.elements.get('badge').getBoundingClientRect = () => ({ left: 400, top: 6, width: 60, height: 28, right: 460, bottom: 34 });
    h.elements.get('badge').click();
    assert.equal(panel.style.left, '12px');

    // 3. 验证 PR #21 繁中译文与参数占位符完好
    await api.setPanelLanguage('zh-TW', { persist: false });
    await h.flush();
    assert.equal(api.translateForTest('badge.tokens.aria'), 'Token 用量總覽');
    assert.equal(api.translateForTest('colors.btn.restore'), '還原');
    assert.equal(api.translateForTest('diag.auth.tipTitle'), '帳號權限（身分異常）：');
    assert.equal(api.translateForTest('badge.corpus.scanning'), '對話掃描中…');
    assert.equal(api.translateForTest('cost.scopeAll'), '完整歷史紀錄');
  } finally {
    api.dispose();
  }
});

test('Issue #22: applyAppUpdate 在严格模式下不因未声明 currentVer 报错，且按 liveInjected 状态安全刷新版本 UI', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  const curVer = pkg.version;
  const escapedVer = curVer.replace(/\./g, '\\.');
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  try {
    let mockLiveInjected = false;
    h.sandbox.window.contextMeterAPI = {
      ...h.sandbox.window.contextMeterAPI,
      checkUpdate: async () => ({
        ok: true,
        hasUpdate: true,
        currentVersion: '0.8.3',
        latestVersion: curVer,
        tagName: `v${curVer}`,
        releaseNotes: 'Fix update flow',
        htmlUrl: `https://github.com/elviscjn-cjn/antigravity-context-viewer/releases/tag/v${curVer}`
      }),
      applyUpdate: async () => ({
        ok: true,
        version: curVer,
        installedVersion: curVer,
        liveInjected: mockLiveInjected,
        backendHotReloaded: mockLiveInjected
      })
    };

    h.elements.get('btn-check-update').click();
    await h.flush();
    assert.equal(h.elements.get('up-pop-ver').textContent, `v0.8.3 → ${curVer}`);

    h.elements.get('btn-apply-update').click();
    await h.flush();

    assert.equal(h.elements.get('v').textContent, '');
    assert.match(h.elements.get('up-pop-ver').textContent, new RegExp(escapedVer));
    assert.doesNotMatch(h.elements.get('up-pop-status').textContent, /currentVer|异常|失败/i);
    assert.match(h.elements.get('up-pop-status').textContent, new RegExp(escapedVer));

    mockLiveInjected = true;
    h.elements.get('btn-apply-update').click();
    await h.flush();
    assert.equal(h.elements.get('v').textContent, curVer);
  } finally {
    api.dispose();
  }
});

test('ELV-84: 静止浮层避免常驻合成层与冗余模糊，混合 DPI 坐标对齐像素网格并在跨屏变更时重排与清理', async () => {
  // 1. CSS 静态防虚契约断言（构建产物 meter-renderer.js，兼容合法 CSS 多行排版与空白）
  assert.match(source, /font:\s*12px\/1\.4 [^;]*"Microsoft YaHei UI"/, '应优先使用 Microsoft YaHei UI 改善 100% 缩放 ClearType');
  assert.match(source, /\.ag-panel\s*\{[^}]*transform:\s*none;[^}]*\}/, '.ag-panel 静止打开态必须回退到 transform:none');
  assert.doesNotMatch(source, /\.ag-panel\s*\{[^}]*will-change:\s*opacity,\s*transform;/, '.ag-panel 不应常驻 will-change:opacity,transform');
  assert.doesNotMatch(source, /\.ag-panel\s*\{[^}]*contain:\s*layout paint;/, '.ag-panel 不应常驻 contain:layout paint');
  assert.match(source, /#context-tooltip\[data-visible="true"\]\s*\{[^}]*transform:\s*none;/, '悬停气泡可见态应使用 transform:none');
  assert.doesNotMatch(source, /#overflow-menu\s*\{[^}]*will-change:\s*opacity,\s*transform;/, '溢出菜单不应常驻 will-change');
  assert.match(source, /@keyframes agSmoothExpand\s*\{\s*0%\s*\{[^}]*\}\s*100%\s*\{[^}]*transform:\s*none;/, '展开关键帧结束态应使用 transform:none');
  assert.doesNotMatch(source, /animation:\s*agSmoothExpand[^;]*forwards/, '折叠展开动画不得使用 forwards 永久锁定合成层');
  assert.match(source, /\.view-pane-fade\s*\{[^}]*transform:\s*none/, '视图切换容器静止态应使用 transform:none');

  // 2. 运行态设备像素网格对齐与跨屏 DPI change 事件测试
  const ctx = {};
  const winListeners = new Map();
  const mqlListeners = new Map();
  let mqlRemoved = 0;
  const mockHost = {
    style: { setProperty() { }, removeProperty() { }, top: '', right: '', left: '', zIndex: '' },
    setAttribute() { },
    getAttribute() { return null; },
    removeAttribute() { },
    remove() { },
    getBoundingClientRect: () => ({ left: 1210.4, top: 6.3, right: 1410.3, bottom: 34.1, width: 199.9, height: 27.8 }),
    attachShadow() {
      return {
        _innerHTML: '',
        set innerHTML(v) { this._innerHTML = v; },
        get innerHTML() { return this._innerHTML; },
        getElementById: id => {
          if (!mockElements.has(id)) mockElements.set(id, makeEl(id));
          return mockElements.get(id);
        },
        querySelector: () => null,
        querySelectorAll: () => []
      };
    }
  };
  const makeEl = id => {
    const attrs = new Map([['id', id]]);
    return {
      id,
      hidden: id.startsWith('panel') || id === 'overflow-menu' || id === 'color-picker-popover',
      textContent: '',
      value: '',
      children: [],
      style: { display: '', top: '', left: '', right: '', maxWidth: '', maxHeight: '', transformOrigin: '', setProperty() { }, removeProperty() { } },
      classList: { add() { }, remove() { }, contains() { return false; } },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener() { },
      removeEventListener() { },
      replaceChildren() { },
      appendChild() { },
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 1300.3, top: 6.2, right: 1410.3, bottom: 34.1, width: 110, height: 27.9 })
    };
  };
  const mockElements = new Map();
  for (const id of ['badge', 'badge-quota', 'badge-tokens', 'badge-overflow', 'panel', 'panel-quota', 'panel-tokens', 'overflow-menu', 'update-popover', 'btn-check-update', 'context-tooltip', 'color-picker-popover', 'v']) {
    mockElements.set(id, makeEl(id));
  }
  const winObj = {
    devicePixelRatio: 1.75,
    innerWidth: 1646,
    innerHeight: 1029,
    addEventListener(type, fn) { winListeners.set(type, fn); },
    removeEventListener(type, fn) { if (winListeners.get(type) === fn) winListeners.delete(type); },
    matchMedia(query) {
      return {
        media: query,
        matches: true,
        addEventListener(type, fn) { if (type === 'change') mqlListeners.set(query, fn); },
        removeEventListener(type, fn) { if (type === 'change' && mqlListeners.get(query) === fn) { mqlListeners.delete(query); mqlRemoved++; } }
      };
    }
  };
  let isFirstCreate = true;
  const docObj = {
    body: { appendChild() { }, children: [] },
    documentElement: { appendChild() { } },
    createElement: () => {
      if (isFirstCreate) {
        isFirstCreate = false;
        return mockHost;
      }
      return makeEl('dyn');
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() { },
    removeEventListener() { },
    getElementById: () => null
  };
  Object.assign(ctx, {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111' },
    __AGContextMeterCore: core,
    window: Object.assign(winObj, { __APP_CONFIG__: { csrfToken: 'test' }, contextMeterAPI: { scan: async () => ({ ok: true, data: { session: session(), scannedAt: Date.now(), latest: null } }) } }),
    document: docObj,
    globalThis: null,
    navigator: {},
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } },
    sessionStorage: { getItem: () => null, setItem() { }, removeItem() { } },
    setTimeout: () => 1,
    clearTimeout() { },
    setInterval: () => 1,
    clearInterval() { },
    fetch: () => new Promise(() => { }),
    AbortController,
    URL,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    Promise,
    Error,
    getComputedStyle: () => ({ color: '', backgroundColor: '' })
  });
  ctx.globalThis = ctx;
  ctx.window.window = winObj;
  vm.runInNewContext(source, ctx);
  try {
    const panel = mockElements.get('panel');
    panel.hidden = false;
    // 1.75x 下验证物理像素对齐：val * 1.75 应为整数
    const top175 = parseFloat(panel.style.top);
    const left175 = parseFloat(panel.style.left);
    assert.ok(Number.isFinite(top175) && Number.isFinite(left175), '175% DPI 下应计算出面板坐标');
    assert.equal(Math.round(top175 * 1.75), top175 * 1.75, '175% DPI 下 top 必须落在物理像素边界上');
    assert.equal(Math.round(left175 * 1.75), left175 * 1.75, '175% DPI 下 left 必须落在物理像素边界上');
    const prevGeomKey = panel._lastPlacedGeomKey;
    assert.match(prevGeomKey, /\|1\.75$/, 'geomKey 应记录当前 dpr');

    // 模拟拖到 1920x1080 @ 100% 屏幕：触发 resolution: 1.75dppx 的 change
    const changeFn = mqlListeners.get('(resolution: 1.75dppx)');
    assert.equal(typeof changeFn, 'function', '应注册当前 DPI 的 matchMedia 监听');
    winObj.devicePixelRatio = 1;
    winObj.innerWidth = 1920;
    winObj.innerHeight = 1080;
    mockElements.get('badge').getBoundingClientRect = () => ({ left: 1700.4, top: 6.2, right: 1810.4, bottom: 34.4, width: 110, height: 28.2 });
    const upPop = mockElements.get('update-popover');
    upPop.style.display = 'block';
    mockElements.get('btn-check-update').getBoundingClientRect = () => ({ left: 1750.3, right: 1790.7, top: 45.2, bottom: 68.6, width: 40.4, height: 23.4 });

    changeFn();
    const top100 = parseFloat(panel.style.top);
    const left100 = parseFloat(panel.style.left);
    assert.equal(Math.floor(top100), top100, '100% DPI 下 top 必须严格取整');
    assert.equal(Math.floor(left100), left100, '100% DPI 下 left 必须严格取整');
    assert.match(panel._lastPlacedGeomKey, /\|1$/, '切换 DPI 后应重算并更新 geomKey');
    assert.equal(Math.floor(parseFloat(upPop.style.top)), parseFloat(upPop.style.top), '100% DPI 下 update-popover top 必须取整');
    assert.equal(Math.floor(parseFloat(upPop.style.right)), parseFloat(upPop.style.right), '100% DPI 下 update-popover right 必须取整');
    assert.equal(typeof mqlListeners.get('(resolution: 1dppx)'), 'function', '变更后应重新订阅新 DPI (1dppx) 的监听');
  } finally {
    ctx.__AGContextMeter.dispose();
    assert.ok(mqlRemoved >= 1, 'dispose() 时必须取消 DPI matchMedia 监听');
  }
});

test('By Model usage view: renders stacked bars, percentages, 7d/30d, variant/cache toggles, and hover tooltip', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    const yesterdayDt = new Date(Date.now() - 86400000);
    const yKey = `${yesterdayDt.getFullYear()}-${String(yesterdayDt.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDt.getDate()).padStart(2, '0')}`;
    const tKey = (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();

    const modelMetaByKey = {
      'gemini-4-hydrogen:xhigh': { modelKey: 'gemini-4-hydrogen', modelLabel: 'Gemini 4 Hydrogen', variantKey: 'gemini-4-hydrogen:xhigh', variantLabel: 'Gemini 4 Hydrogen (XHigh)' },
      'gemini-4-hydrogen:medium': { modelKey: 'gemini-4-hydrogen', modelLabel: 'Gemini 4 Hydrogen', variantKey: 'gemini-4-hydrogen:medium', variantLabel: 'Gemini 4 Hydrogen (Medium)' },
      'gemini-4-argon:high': { modelKey: 'gemini-4-argon', modelLabel: 'Gemini 4 Argon', variantKey: 'gemini-4-argon:high', variantLabel: 'Gemini 4 Argon (High)' }
    };

    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      summary: { grandTotalTokens: 1000000, todayTokens: 600000, totalConversations: 4 },
      dailyMap: {
        [yKey]: { total: 400000, input: 100000, cache: 250000, output: 50000, steps: 4 },
        [tKey]: { total: 600000, input: 150000, cache: 350000, output: 100000, steps: 6 }
      },
      dailyMapBySource: {
        all: {
          [yKey]: { total: 400000, input: 100000, cache: 250000, output: 50000, steps: 4 },
          [tKey]: { total: 600000, input: 150000, cache: 350000, output: 100000, steps: 6 }
        },
        desktop: {
          [tKey]: { total: 200000, input: 50000, cache: 100000, output: 50000, steps: 2 }
        },
        cli: {
          [yKey]: { total: 400000, input: 100000, cache: 250000, output: 50000, steps: 4 },
          [tKey]: { total: 400000, input: 100000, cache: 250000, output: 50000, steps: 4 }
        }
      },
      dailyModelMapBySource: {
        all: {
          [yKey]: {
            'gemini-4-hydrogen:medium': { total: 300000, input: 75000, cache: 185000, output: 40000, steps: 3 },
            'gemini-4-argon:high': { total: 100000, input: 25000, cache: 65000, output: 10000, steps: 1 }
          },
          [tKey]: {
            'gemini-4-hydrogen:xhigh': { total: 500000, input: 120000, cache: 300000, output: 80000, steps: 5 },
            __unattributed__: { total: 100000, input: 30000, cache: 50000, output: 20000, steps: 1 }
          }
        },
        desktop: {
          [tKey]: {
            'gemini-4-hydrogen:xhigh': { total: 200000, input: 50000, cache: 100000, output: 50000, steps: 2 }
          }
        },
        cli: {
          [yKey]: {
            'gemini-4-hydrogen:medium': { total: 300000, input: 75000, cache: 185000, output: 40000, steps: 3 },
            'gemini-4-argon:high': { total: 100000, input: 25000, cache: 65000, output: 10000, steps: 1 }
          },
          [tKey]: {
            'gemini-4-hydrogen:xhigh': { total: 300000, input: 70000, cache: 200000, output: 30000, steps: 3 },
            __unattributed__: { total: 100000, input: 30000, cache: 50000, output: 20000, steps: 1 }
          }
        }
      },
      modelMetaByKey
    });

    // Switch to By Model view
    h.sandbox.__AGContextMeter.toggle(true, 'tokens');
    h.elements.get('tok-view-models').click();
    assert.equal(h.elements.get('model-usage-view').style.display, 'block');
    assert.equal(h.elements.get('tokens-main-view').style.display, 'none');

    const barsEl = h.elements.get('model-usage-bars');
    const legendEl = h.elements.get('model-usage-legend');
    assert.equal(barsEl.children.length, 7);
    assert.equal(legendEl.children.length, 3); // Hydrogen, Argon, Unattributed
    assert.equal(h.elements.get('model-usage-window-total').textContent, '1.0M Tokens');
    assert.equal(h.elements.get('model-toggle-unattr').style.display, 'inline-flex');

    // Hover today's bar (last column) -> shows heat-pop details
    barsEl.children[6].trigger('mouseenter');
    assert.equal(h.elements.get('heat-pop').style.opacity, '1');
    assert.match(h.elements.get('heat-pop-val').textContent, /600\.0K Tokens/);

    // Switch to variant breakdown
    h.elements.get('model-group-variant').click();
    assert.equal(legendEl.children.length, 4); // XHigh, Medium, Argon High, Unattributed

    // Hide unattributed -> 3 variants and 900.0K total
    h.elements.get('model-toggle-unattr').click();
    assert.equal(legendEl.children.length, 3);
    assert.equal(h.elements.get('model-usage-window-total').textContent, '900.0K Tokens');

    // Switch to 30d and noCache
    h.elements.get('model-period-30d').click();
    assert.equal(barsEl.children.length, 30);
    h.elements.get('model-metric-nocache').click();
    assert.equal(h.elements.get('model-usage-window-total').textContent, '350.0K Tokens');

    // Verify variant effort shade + dark/light theme color adaptation
    h.sandbox.__AGContextMeter.setTheme('dark');
    assert.equal(legendEl.children[0].children[0].style.background, '#826cc3'); // gemini-4-hydrogen:xhigh shade

    h.elements.get('model-group-model').click();
    h.elements.get('model-metric-total').click();
    h.elements.get('model-toggle-unattr').click(); // show unattributed again
    assert.equal(legendEl.children.length, 3);
    assert.equal(legendEl.children[0].children[0].style.background, '#a78bfa');
    assert.equal(legendEl.children[1].children[0].style.background, '#6366f1');
    assert.equal(legendEl.children[2].children[0].style.background, 'rgba(161, 161, 170, 0.28)');

    h.sandbox.__AGContextMeter.setTheme('light');
    assert.equal(legendEl.children[0].children[0].style.background, '#7c3aed');
    assert.equal(legendEl.children[1].children[0].style.background, '#4f46e5');
    assert.equal(legendEl.children[2].children[0].style.background, 'rgba(113, 113, 122, 0.24)');

    h.sandbox.__AGContextMeter.setTheme('dark');
    assert.equal(legendEl.children[0].children[0].style.background, '#a78bfa');
  } finally {
    api.dispose();
  }
});

test('v0.8.8 顶栏收尾回归: ring-only 保留溢出菜单入口，无菜单栏贴顶时主标题栏右侧自动避让 WCO', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const stylesCssText = fs.readFileSync(path.join(__dirname, 'src/renderer/styles.css'), 'utf8');
  try {
    // 1. ring-only 模式下 CSS 与布局保持溢出按钮与已打开溢出菜单可用
    assert.match(stylesCssText, /:host\(\[data-layout="ring-only"\]\)\s*#badge-overflow\s*\{\s*display:\s*inline-flex\s*!important;/);
    assert.doesNotMatch(stylesCssText, /:host\(\[data-layout="ring-only"\]\)[^}]*#badge-overflow[^}]*display:\s*none/);

    api.setAvailableWidthForTest(90); // minimal
    h.elements.get('badge-overflow').click();
    assert.equal(h.elements.get('overflow-menu').hidden, false);
    assert.equal(api.setAvailableWidthForTest(40), 'ring-only');
    assert.equal(h.elements.get('overflow-menu').hidden, false, '切换到 ring-only 时不得强行关闭溢出菜单');

    // 2. 无独立菜单栏行（titlebar top < 20 且贴窗口最右边）时，自动注入 padding-right 避让原生 138px 窗口控制区
    if (!h.sandbox.document.head) {
      h.sandbox.document.head = h.sandbox.document.createElement();
    }
    h.sandbox.navigator = { platform: 'Win32' };
    h.sandbox.window.innerWidth = 1440;
    h.sandbox.window.outerWidth = 1440;
    const tb = h.sandbox.document.createElement();
    tb.className = 'flex w-full min-w-0 select-none items-center justify-between overflow-hidden @container/titlebar';
    tb.getBoundingClientRect = () => ({ top: 0, left: 256, right: 1440, bottom: 40, width: 1184, height: 40 });
    h.sandbox.document.querySelector = sel => (sel.includes('@container/titlebar') ? tb : null);

    api.syncWindowControlsOverlayForTest();
    const fixEl = h.sandbox.document.getElementById('ag-topbar-host-fix');
    assert.ok(fixEl, '应创建 #ag-topbar-host-fix 样式节点');
    assert.match(fixEl.textContent, /\[class\*="@container\/titlebar"\][\s\S]*padding-right:\s*138px\s*!important/);

    // 3. 当顶部有独立菜单栏行（titlebar top >= 20）时，立即撤销 titlebar padding-right 避让规则
    tb.getBoundingClientRect = () => ({ top: 35, left: 256, right: 1440, bottom: 75, width: 1184, height: 40 });
    api.syncWindowControlsOverlayForTest();
    assert.doesNotMatch(fixEl.textContent, /\[class\*="@container\/titlebar"\]\s*\{\s*padding-right:/);
  } finally {
    api.dispose();
  }
});

test('v0.8.8 chart visual redesign E2E: single 1.82M vs heavy 100..3.64B, cross-tier monotonic invariance, cumulative A+C strip/ruler/lock, stacked bars and theme/narrow', () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;

  // 为 yearly/cum SVG 提供 createElementNS 与测量追踪能力
  api.switchHeatView('cum');
  api.switchHeatView('yearly');
  api.switchHeatView('daily');
  const origCreateEl = h.sandbox.document.createElement;
  h.sandbox.document.createElementNS = (_ns, tag) => {
    const node = origCreateEl();
    node.tagName = tag;
    return node;
  };

  const scrollBox = h.elements.get('h-scroll-box');
  let mockChartWidth = 670;
  scrollBox.getBoundingClientRect = () => ({ left: 0, top: 0, width: mockChartWidth, height: 120, right: mockChartWidth, bottom: 120 });

  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth();
  const pad = n => String(n).padStart(2, '0');
  const todayStr = `${y}-${pad(m + 1)}-${pad(today.getDate())}`;
  const ymCur = `${y}-${pad(m + 1)}`;

  const findAll = (root, pred) => {
    const out = [];
    const walk = n => {
      if (!n) return;
      if (pred(n)) out.push(n);
      if (Array.isArray(n.children)) n.children.forEach(walk);
    };
    walk(root);
    return out;
  };

  try {
    // 场景 1: 全年单月 1.82M（今天所在月，早先为未启用，未来为虚线）
    const activeDay = `${ymCur}-${pad(Math.min(28, Math.max(1, today.getDate())))}`;
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: activeDay,
      dailyMap: { [activeDay]: { total: 1.82e6, input: 100e3, cache: 1.7e6, output: 20e3 } },
      dailyMapBySource: { all: { [activeDay]: { total: 1.82e6, input: 100e3, cache: 1.7e6, output: 20e3 } } },
      summary: {
        firstUseDate: activeDay,
        grandTotalTokens: 1.82e6,
        totalInputTokens: 100e3,
        totalCacheTokens: 1.7e6,
        totalOutputTokens: 20e3,
        cacheReadStats: {
          cacheStatus: 'hit',
          totalUncachedInput: 100e3,
          totalCacheRead: 1.7e6,
          totalInput: 1.8e6,
          totalOutput: 20e3,
          cacheReadPct: 94.4,
          missingCount: 0
        }
      },
      dailyModelMap: { [activeDay]: { 'gemini-4-hydrogen': { total: 1.82e6, input: 100e3, cache: 1.7e6, output: 20e3, steps: 2 } } },
      dailyModelMapBySource: { all: { [activeDay]: { 'gemini-4-hydrogen': { total: 1.82e6, input: 100e3, cache: 1.7e6, output: 20e3, steps: 2 } } } }
    });

    // 缓存占比条
    const tcbState = api.getTokenCacheBreakdownForTest();
    assert.equal(tcbState.ratio, '94.4%');
    assert.equal(tcbState.ratioBarWidth, '94.4%');

    // 「今年」视图：单月 1.82M 直径 33.64px、无峰值圈、同心参考环、三态区分
    api.switchHeatView('yearly');
    const yearlyBox = h.elements.get('h-yearly-box');
    assert.equal(yearlyBox.getAttribute('data-scale-tier'), '10M');
    const svg = yearlyBox.children[0];
    assert.equal(findAll(svg, n => String(n.className || '').includes('bubble-peak-badge')).length, 0);
    assert.equal(findAll(svg, n => String(n.className || '').includes('yearly-ref-rings')).length, 1);
    const monthGroups = findAll(svg, n => String(n.className || '').includes('heat-yearly-bubble-group'));
    const curCircle182 = findAll(monthGroups[m], n => String(n.className || '').includes('bubble-main'))[0];
    const diam182Single = Number(curCircle182.getAttribute('data-diameter'));
    const color182Single = curCircle182.getAttribute('fill');
    assert.ok(Math.abs(diam182Single - 33.64) < 0.08, `连续分锚点映射下 1.82M 气泡应约 33.64px，实测 ${diam182Single}`);

    // 窄窗 (W=360) 验证：同心参考环不挡月份标签
    mockChartWidth = 360;
    api.switchHeatView('yearly');
    const monthLbls = findAll(h.elements.get('h-yearly-box').children[0], n => String(n.className || '').includes('bubble-month-lbl'));
    assert.ok(Number(monthLbls[11].getAttribute('x')) < 360 - 52);
    mockChartWidth = 670;

    // 场景 2: 同一张图跨 100M -> 1B+ 边界：其他同值月 1.82M 与 100M 的尺寸与颜色绝不缩小！
    const otherMonth = m > 0 ? 0 : 1;
    const mPad = pad(otherMonth + 1);
    const crossDm = {
      [`${y}-${mPad}-05`]: { total: 100e6, input: 10e6, cache: 85e6, output: 5e6 }
    };
    crossDm[activeDay] = { total: 1.82e6, input: 100e3, cache: 1.7e6, output: 20e3 };
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: `${y}-01-01`,
      dailyMap: crossDm,
      dailyMapBySource: { all: crossDm },
      summary: { firstUseDate: `${y}-01-01`, grandTotalTokens: 101.82e6 }
    });
    api.switchHeatView('yearly');
    assert.equal(h.elements.get('h-yearly-box').getAttribute('data-scale-tier'), '100M');
    let mGroupsCross = findAll(h.elements.get('h-yearly-box').children[0], n => String(n.className || '').includes('heat-yearly-bubble-group'));
    const d100M_at100M = Number(findAll(mGroupsCross[otherMonth], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('data-diameter'));
    const c100M_at100M = findAll(mGroupsCross[otherMonth], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('fill');
    assert.equal(d100M_at100M, 49.0);
    // 同值 1.82M 在 100M 包络下与 10M 包络下像素/颜色完全相等
    assert.equal(Number(findAll(mGroupsCross[m], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('data-diameter')), diam182Single);
    assert.equal(findAll(mGroupsCross[m], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('fill'), color182Single);

    // 将 otherMonth 增加到 100M + 1 -> 跨入 1B 包络，此时自身不得缩小且 1.82M 也不得缩小！
    crossDm[`${y}-${mPad}-06`] = { total: 1, input: 1, cache: 0, output: 0 };
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: `${y}-01-01`,
      dailyMap: crossDm,
      dailyMapBySource: { all: crossDm },
      summary: { firstUseDate: `${y}-01-01`, grandTotalTokens: 101.82e6 + 1 }
    });
    api.switchHeatView('yearly');
    assert.equal(h.elements.get('h-yearly-box').getAttribute('data-scale-tier'), '1B');
    mGroupsCross = findAll(h.elements.get('h-yearly-box').children[0], n => String(n.className || '').includes('heat-yearly-bubble-group'));
    const d100M_at1B = Number(findAll(mGroupsCross[otherMonth], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('data-diameter'));
    const c100M_at1B = findAll(mGroupsCross[otherMonth], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('fill');
    assert.ok(d100M_at1B >= d100M_at100M, `100M+1 (${d100M_at1B}) 不得小于 100M (${d100M_at100M})`);
    assert.equal(c100M_at1B, c100M_at100M);
    assert.equal(Number(findAll(mGroupsCross[m], n => String(n.className || '').includes('bubble-main'))[0].getAttribute('data-diameter')), diam182Single);

    // 场景 3: 重做「累计总量」A+C — 30 天 ~4.86B（含 4 个零用量日 + 3 个连续高峰日）
    const d30End = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const d30Start = new Date(d30End.getTime() - 29 * 86400000);
    const fmtD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const dm30 = {};
    const zeroIdxSet = new Set([4, 13, 19, 20]);
    const peakIdxMap = { 9: 620e6, 10: 710e6, 11: 580e6 };
    let sum30 = 0;
    for (let i = 0; i < 30; i++) {
      const ds = fmtD(new Date(d30Start.getTime() + i * 86400000));
      if (zeroIdxSet.has(i)) continue;
      const val = peakIdxMap[i] || (i >= 7 && i <= 12 ? 220e6 : 100e6);
      sum30 += val;
      dm30[ds] = { total: val, input: Math.round(val * 0.1), cache: Math.round(val * 0.85), output: Math.round(val * 0.05) };
    }
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: fmtD(d30Start),
      dailyMap: dm30,
      dailyMapBySource: { all: dm30 },
      summary: { firstUseDate: fmtD(d30Start), grandTotalTokens: sum30 }
    });
    api.switchHeatView('cum');
    const cumBox = h.elements.get('h-cum-box');
    const byId = id => findAll(cumBox, n => n.id === id)[0];
    const cumState30 = api.getCumulativeViewStateForTest();
    assert.equal(cumState30.summary.totalDays, 30);
    assert.equal(cumState30.summary.activeDays, 26);
    assert.equal(cumState30.summary.zeroDays, 4);
    assert.equal(cumState30.summary.grouping, 'daily');
    assert.equal(h.elements.get('h-sum-tokens-wrap').style.display, 'none', '累计页顶部已显示总量，底部区间合计必须隐藏防重复');
    assert.equal(h.elements.get('h-sum-cost-wrap').style.display, 'none', '累计页顶部已显示参考金额，底部预估费用必须隐藏防重复');
    assert.equal(byId('cum-ruler-marker').getAttribute('data-ruler-status'), 'in_range');
    const stripSegs = byId('cum-strip').children;
    assert.equal(stripSegs.length, 26, '横带仅包含 26 个活跃日，4 个 0 用量日不占宽度');
    const pctTotal = stripSegs.reduce((acc, el) => acc + parseFloat(el.getAttribute('data-width-pct')), 0);
    assert.ok(Math.abs(pctTotal - 100) < 0.02);
    const axisZeroSlots = byId('cum-axis-row').children.filter(el => el.getAttribute('data-zero') === 'true');
    assert.equal(axisZeroSlots.length, 4, '等距日期轴应标出 4 个 0 用量日的 ✕ 标记');
    assert.ok(byId('cum-peak-chips').children.length >= 1);
    assert.match(byId('cum-conclusion-row').textContent, /50%/);

    // 点击锁定某段 -> 出现详情与定位按钮 -> 按 Esc 取消锁定但不关闭面板 -> 再锁定并点击定位「每天」热力图高亮
    const peakKey = cumState30.summary.peakDay.date;
    const peakSegEl = stripSegs.find(el => el.getAttribute('data-cum-key') === peakKey);
    peakSegEl.click();
    assert.equal(api.getCumulativeViewStateForTest().lockedKey, peakKey);
    assert.ok(byId('cum-inspector'));
    api.getCumulativeViewStateForTest().pressEscape();
    assert.equal(api.getCumulativeViewStateForTest().lockedKey, null, 'Esc 应取消累计段锁定');
    // 再次点击锁定并定位到「每天」
    byId('cum-strip').children.find(el => el.getAttribute('data-cum-key') === peakKey).click();
    byId('cum-btn-locate-daily').click();
    assert.equal(api.getActiveHeatView(), 'daily');
    const linkedCell = findAll(h.elements.get('h-grid-cols'), n => n.getAttribute?.('data-date') === peakKey)[0];
    assert.ok(linkedCell && String(linkedCell.className || '').includes('is-cum-linked'), '跳转「每天」后应高亮联动同一天格子');

    // 场景 4: 3 天轻量账号 -> 省略集中度结论，保留峰值与 <10M 量级尺提示，切换清理旧锁定
    const d3Start = new Date(d30End.getTime() - 2 * 86400000);
    const dm3 = {};
    for (let i = 0; i < 3; i++) {
      dm3[fmtD(new Date(d3Start.getTime() + i * 86400000))] = { total: (i + 1) * 5000, input: 1000, cache: 3000, output: 1000 };
    }
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: fmtD(d3Start),
      dailyMap: dm3,
      dailyMapBySource: { all: dm3 },
      summary: { firstUseDate: fmtD(d3Start), grandTotalTokens: 30000 }
    });
    api.switchHeatView('cum');
    const cum3State = api.getCumulativeViewStateForTest();
    assert.equal(cum3State.lockedKey, null, '切换账号数据后应清理失效锁定');
    assert.equal(cum3State.summary.totalDays, 3);
    assert.equal(cum3State.summary.concentration, null);
    assert.equal(byId('cum-ruler-marker').getAttribute('data-ruler-status'), 'below_min');

    // 场景 5: 0 用量空态（避免除零）
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      isAccountSwitched: true,
      firstUseDate: fmtD(d3Start),
      dailyMap: {},
      dailyMapBySource: { all: {} },
      summary: { firstUseDate: fmtD(d3Start), grandTotalTokens: 0 }
    });
    api.switchHeatView('cum');
    assert.ok(byId('cum-empty-state'));
    assert.equal(byId('cum-ruler-marker').getAttribute('data-ruler-status'), 'zero');

    // 场景 6: 超过 90 天 + 历史翻页 + 按周分组展开到日 + 窄窗 + 深浅主题切换
    const d400Start = new Date(d30End.getTime() - 420 * 86400000);
    const dmLong = {};
    for (let i = 0; i <= 420; i += 3) {
      dmLong[fmtD(new Date(d400Start.getTime() + i * 86400000))] = { total: 50e6, input: 5e6, cache: 40e6, output: 5e6 };
    }
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: fmtD(d400Start),
      dailyMap: dmLong,
      dailyMapBySource: { all: dmLong },
      summary: { firstUseDate: fmtD(d400Start), grandTotalTokens: 7e9 }
    });
    api.switchHeatView('cum');
    assert.equal(api.getCumulativeViewStateForTest().summary.grouping, 'weekly');
    // 点击第 1 段周分组并展开日明细
    byId('cum-strip').children[0].click();
    assert.ok(byId('cum-week-days'), '按周分组选中后可展开日明细');
    // 历史翻页：保留历史窗口末日，不强制改成今天
    h.elements.get('h-page-prev').click();
    const pagedCum = api.getCumulativeViewStateForTest().summary;
    assert.ok(pagedCum.endDate < todayStr, `历史翻页区间末日 (${pagedCum.endDate}) 应早于今天 (${todayStr})`);
    // 窄窗模式 & 浅色主题切换
    mockChartWidth = 360;
    api.switchHeatView('cum');
    assert.ok(String(cumBox.children[0].className || '').includes('is-narrow'));
    h.sandbox.__AGContextMeter.setTheme('light');
    assert.equal(h.elements.get('h-cum-box').style.display, 'block');
    h.sandbox.__AGContextMeter.setTheme('dark');
    mockChartWidth = 670;

    // 场景 7: 按模型 100 vs 418.3M -> 跨 500M+ 与 800M 边界柱高单调 + 1.5px 微段保底 & 求和恒等 + 图例折叠与锁定
    const modelDayMap = {};
    for (let k = 0; k < 7; k++) {
      modelDayMap[`series-${k}`] = { total: k === 0 ? 418.3e6 : (k === 1 ? 100 : (7 - k) * 1e6), input: 10, cache: 10, output: 10, steps: 1 };
    }
    const dayMinorKey = fmtD(new Date(today.getTime() - 86400000));
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: fmtD(d3Start),
      dailyMap: dm30,
      dailyMapBySource: { all: dm30 },
      summary: { firstUseDate: fmtD(d3Start), grandTotalTokens: sum30 },
      dailyModelMap: {
        [todayStr]: modelDayMap,
        [dayMinorKey]: { 'series-0': { total: 100, input: 40, cache: 40, output: 20, steps: 1 } }
      },
      dailyModelMapBySource: {
        all: {
          [todayStr]: modelDayMap,
          [dayMinorKey]: { 'series-0': { total: 100, input: 40, cache: 40, output: 20, steps: 1 } }
        }
      }
    });
    h.elements.get('tok-view-models').click();
    const mLegend = h.elements.get('model-usage-legend');
    assert.equal(mLegend.children.length, 6);
    assert.equal(mLegend.children[5].getAttribute('data-series-key'), '__other_series__');

    const mBars = h.elements.get('model-usage-bars');
    const todayStack = mBars.children[mBars.children.length - 1].children[0];
    const todayTotalH = parseFloat(todayStack.getAttribute('data-total-height'));
    const segHeights = todayStack.children.map(seg => parseFloat(seg.style.height));
    assert.ok(Math.abs(segHeights.reduce((a, b) => a + b, 0) - todayTotalH) < 0.01);
    assert.ok(segHeights.every(sh => sh >= 1.49));

    const minorBarH_mixed = parseFloat(mBars.children[mBars.children.length - 2].children[0].getAttribute('data-total-height'));
    h.elements.get('model-scale-linear').click();
    const minorBarH_linear = parseFloat(mBars.children[mBars.children.length - 2].children[0].getAttribute('data-total-height'));
    assert.ok(minorBarH_mixed > minorBarH_linear + 5);
    h.elements.get('model-scale-mixed').click();

    const targetLegendKey = mLegend.children[1].getAttribute('data-series-key');
    mLegend.children[1].click();
    assert.equal(api.getModelUsageScaleForTest().lockedKey, targetLegendKey);
    assert.equal(mBars.children[mBars.children.length - 1].children[0].children[0].getAttribute('data-series-key'), targetLegendKey);

    // 场景 8: 累计页容器不被 height:105px 或 overflow-y:hidden 裁切，切回其他页正确还原
    const stylesSrc = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'styles.css'), 'utf8');
    assert.ok(!/#h-cum-box\s*\{[^}]*height\s*:\s*105px/i.test(stylesSrc), '#h-cum-box 不得存在 height:105px 覆盖规则');
    assert.ok(/\.heat-scroll-box\.is-cum-active\s*\{\s*overflow\s*:\s*visible\s*\}/i.test(stylesSrc), '缺少 .heat-scroll-box.is-cum-active{overflow:visible}');
    api.switchHeatView('cum');
    assert.ok(String(h.elements.get('h-scroll-box').className || '').includes('is-cum-active'));
    api.switchHeatView('daily');
    assert.ok(!String(h.elements.get('h-scroll-box').className || '').includes('is-cum-active'));
  } finally {
    api.dispose();
  }
});

test('当前权威版本展示与预发布更新比较隔离', async () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  const curVer = pkg.version;
  const escapedVer = curVer.replace(/\./g, '\\.');
  assert.equal(pkg.displayVersion, curVer);

  // 1. 默认构建模板中 #v 与 #up-pop-ver 均为权威版本，且 beta 通道开关默认未勾选
  const builtCode = fs.readFileSync(path.join(__dirname, 'meter-renderer.js'), 'utf8');
  assert.match(builtCode, new RegExp(`<span id="v"[^>]*>${escapedVer}<\\/span>`));
  assert.match(builtCode, new RegExp(`<span id="up-pop-ver"[^>]*>${escapedVer}<\\/span>`));
  assert.equal(builtCode.includes('id="check-allow-beta-updates"'), true);

  // 2. 当前版本 vs 当前版本 判为已是最新
  {
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    assert.equal(h.elements.get('check-allow-beta-updates').checked, false);
    h.sandbox.window.contextMeterAPI = {
      ...h.sandbox.window.contextMeterAPI,
      checkUpdate: async (req) => {
        assert.equal(req.currentVersion, curVer);
        assert.equal(req.allowBetaUpdates, false);
        return { ok: true, hasUpdate: false, currentVersion: curVer, installedVersion: curVer };
      }
    };
    try {
      await api.checkUpdate(true);
      await h.flush();
      assert.equal(h.elements.get('up-pop-ver').textContent, `${curVer} (已是最新)`);
      assert.match(h.elements.get('up-pop-body').textContent, new RegExp(escapedVer));
    } finally {
      api.dispose();
    }
  }

  // 3. 预发布展示格式，以及开启 beta 通道开关持久化
  {
    const savedPayloads = [];
    const h = harness();
    const api = h.sandbox.__AGContextMeter;
    h.sandbox.window.contextMeterAPI = {
      ...h.sandbox.window.contextMeterAPI,
      saveSettings: async (payload) => {
        savedPayloads.push(payload);
        return { ok: true };
      },
      checkUpdate: async (req) => {
        assert.equal(req.currentVersion, curVer);
        assert.equal(req.allowBetaUpdates, true);
        return { ok: true, hasUpdate: true, currentVersion: curVer, latestVersion: `${curVer}-beta.2`, releaseNotes: `v${curVer}-beta.2` };
      }
    };
    const chkBeta = h.elements.get('check-allow-beta-updates');
    chkBeta.checked = true;
    chkBeta.trigger('change', { target: chkBeta });
    await h.flush();
    assert.equal(savedPayloads.some(p => p.allowBetaUpdates === true), true);

    try {
      await api.checkUpdate(true);
      await h.flush();
      assert.equal(h.elements.get('up-pop-ver').textContent, `${curVer} → ${curVer} beta2`);
      assert.match(h.elements.get('up-pop-body').textContent, new RegExp(`v${escapedVer}`));
      assert.equal(h.elements.get('btn-apply-update').style.display, 'inline-block');
    } finally {
      api.dispose();
    }
  }
});

test('i18n completeness: all static t()/data-i18n keys and known dynamic keys exist in zh-CN/zh-TW/en', () => {
  const vm = require('node:vm');
  const i18nSrc = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'i18n.js'), 'utf8');
  const ctx = {};
  vm.runInNewContext(`${i18nSrc}\nthis.__I18N = PANEL_I18N;`, ctx);
  const dict = ctx.__I18N;
  const langs = ['zh-CN', 'zh-TW', 'en'];

  const files = ['main.js', 'heatmap.js', 'theme.js', 'scroll-memory.js', 'template.html'];
  const staticKeys = new Set();
  const reT = /\bt\(\s*'([^']+)'/g;
  const reAttr = /data-i18n(?:-title|-aria|-placeholder|-html)?="([^"]+)"/g;
  for (const rel of files) {
    const src = fs.readFileSync(path.join(__dirname, 'src', 'renderer', rel), 'utf8');
    let m;
    while ((m = reT.exec(src))) staticKeys.add(m[1]);
    while ((m = reAttr.exec(src))) staticKeys.add(m[1]);
  }

  // 补充扫描到的动态模板键值
  ['exhausted', 'no_permission', 'error', 'stale', 'unknown'].forEach(s => staticKeys.add(`quota.short.${s}`));
  ['account_switched', 'quota_reset', 'rolling_recovery', 'sampling_gap'].forEach(s => staticKeys.add(`quota.split.${s}`));

  const missing = [];
  for (const key of staticKeys) {
    const entry = dict[key];
    for (const lang of langs) {
      if (!entry || typeof entry[lang] !== 'string' || !entry[lang].trim()) {
        missing.push(`${key}:${lang}`);
      }
    }
  }
  assert.deepEqual(missing, [], `发现缺失的 i18n 词条: ${missing.join(', ')}`);
  assert.equal(dict['tokens.cum.zeroDayBadge']['zh-CN'], '0 用量');
  assert.equal(dict['tokens.cum.zeroDayBadge']['en'], '0 Tokens');
  assert.equal(dict['models.btnRestartHost']['en'], 'Restart Client');
});

test('cumulative ResizeObserver auto-toggles is-narrow across 460px threshold without redundant rerenders and disconnects on dispose', () => {
  const observerInstances = [];
  class MockResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.observed = [];
      this.disconnected = false;
      observerInstances.push(this);
    }
    observe(target) { this.observed.push(target); }
    disconnect() { this.disconnected = true; }
    trigger() { if (!this.disconnected) this.cb([]); }
  }

  const h = harness(session(), { ResizeObserver: MockResizeObserver });
  const api = h.sandbox.__AGContextMeter;
  const origCreateEl = h.sandbox.document.createElement;
  h.sandbox.document.createElementNS = (_ns, tag) => {
    const node = origCreateEl();
    node.tagName = tag;
    return node;
  };

  let mockWidth = 670;
  const scrollBox = h.elements.get('h-scroll-box');
  const panelTokens = h.elements.get('panel-tokens');
  scrollBox.getBoundingClientRect = () => ({ left: 0, top: 0, width: mockWidth, height: 120, right: mockWidth, bottom: 120 });
  panelTokens.getBoundingClientRect = () => ({ left: 0, top: 0, width: mockWidth + 56, height: 420, right: mockWidth + 56, bottom: 420 });

  const today = new Date();
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const d0 = fmt(today);
  const d1 = fmt(new Date(today.getTime() - 86400000));
  const dm = {
    [d1]: { total: 10e6, input: 1e6, cache: 8e6, output: 1e6 },
    [d0]: { total: 20e6, input: 2e6, cache: 16e6, output: 2e6 }
  };

  try {
    api.applyTokenHistoryPayload({
      schemaVersion: '0.8.5',
      firstUseDate: d1,
      dailyMap: dm,
      dailyMapBySource: { all: dm },
      summary: { firstUseDate: d1, grandTotalTokens: 30e6 }
    });
    api.switchHeatView('cum');

    const cumBox = h.elements.get('h-cum-box');
    const panelObserver = observerInstances.find(inst => inst.observed.includes(panelTokens));
    assert.ok(panelObserver, '#panel-tokens 必须被 ResizeObserver 监听');

    const rootWide1 = cumBox.children[0];
    assert.equal(String(rootWide1.className || '').includes('is-narrow'), false);

    // 仍在 >=460px 同一侧收缩，不应触发冗余重绘（DOM 根节点引用不变）
    mockWidth = 520;
    panelObserver.trigger();
    assert.equal(cumBox.children[0], rootWide1);

    // 跨过 460px 阈值降至 360px：自动重绘并加上 .is-narrow
    mockWidth = 360;
    panelObserver.trigger();
    const rootNarrow = cumBox.children[0];
    assert.notEqual(rootNarrow, rootWide1);
    assert.ok(String(rootNarrow.className || '').includes('is-narrow'));

    // 再从 360px 恢复至 670px：自动重绘并移除 .is-narrow
    mockWidth = 670;
    panelObserver.trigger();
    const rootWide2 = cumBox.children[0];
    assert.notEqual(rootWide2, rootNarrow);
    assert.equal(String(rootWide2.className || '').includes('is-narrow'), false);

    api.dispose();
    assert.equal(panelObserver.disconnected, true, 'dispose 时必须断开 panelTokensResizeObserver');
  } finally {
    try { api.dispose(); } catch { }
  }
});

function htmlAwareRendererHarness(extraSandbox = null) {
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  let shadowRootNode = null;

  const makeEl = (tagName = 'div') => {
    const attrs = new Map();
    const props = new Map();
    let _innerHTML = '';
    const el = {
      tagName: String(tagName).toUpperCase(),
      style: {
        display: '',
        opacity: '',
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [],
      hidden: false,
      textContent: '',
      value: '',
      checked: false,
      disabled: false,
      get options() {
        return this.children.filter(c => String(c.tagName).toUpperCase() === 'OPTION');
      },
      get selectedOptions() {
        return this.options.filter(o => o.value === this.value);
      },
      get innerHTML() { return _innerHTML; },
      set innerHTML(v) {
        _innerHTML = String(v || '');
        if (!shadowRootNode || this !== shadowRootNode) return;
        const bodyHtml = _innerHTML
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<!--[\s\S]*?-->/g, '');
        const VOID_TAGS = new Set(['INPUT', 'BR', 'HR', 'IMG', 'META', 'LINK', 'PATH', 'CIRCLE', 'RECT', 'LINE', 'POLYLINE', 'POLYGON']);
        const stack = [shadowRootNode];
        const tokRe = /<(\/?)([a-zA-Z0-9-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)\s*(\/?)>|([^<]+)/g;
        let m;
        while ((m = tokRe.exec(bodyHtml))) {
          if (m[5] !== undefined) {
            const txt = m[5].replace(/\s+/g, ' ');
            const curParent = stack[stack.length - 1];
            if (txt.trim() && curParent && !curParent.children.length) {
              curParent.textContent = (curParent.textContent ? curParent.textContent + ' ' : '') + txt.trim();
            } else if (txt.trim() && curParent) {
              curParent.textContent = (curParent.textContent ? curParent.textContent + ' ' : '') + txt.trim();
            }
            continue;
          }
          const isClose = m[1] === '/';
          const tName = m[2].toUpperCase();
          const attrStr = m[3] || '';
          const selfClose = m[4] === '/' || VOID_TAGS.has(tName);
          if (isClose) {
            while (stack.length > 1) {
              const popped = stack.pop();
              if (popped.tagName === tName) break;
            }
            continue;
          }
          const node = makeEl(tName);
          const attrRe = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
          let am;
          while ((am = attrRe.exec(attrStr))) {
            const ak = am[1];
            const av = am[2] ?? am[3] ?? am[4] ?? '';
            node.setAttribute(ak, av);
            if (ak === 'value') node.value = av;
            if (ak === 'hidden') node.hidden = true;
            if (ak === 'disabled') node.disabled = true;
            if (ak === 'style') {
              const dispMatch = /display\s*:\s*([^;]+)/i.exec(av);
              if (dispMatch) node.style.display = dispMatch[1].trim();
            }
          }
          const parent = stack[stack.length - 1];
          parent.appendChild(node);
          if (node.id) elements.set(node.id, node);
          if (!selfClose) stack.push(node);
        }
      },
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); if (v) { docElements.set(String(v), el); elements.set(String(v), el); } },
      get className() { return attrs.get('class') || ''; },
      set className(v) { attrs.set('class', String(v || '')); },
      classList: {
        add(c) {
          const cur = (attrs.get('class') || '').split(/\s+/).filter(Boolean);
          if (!cur.includes(c)) cur.push(c);
          attrs.set('class', cur.join(' '));
        },
        remove(c) {
          const cur = (attrs.get('class') || '').split(/\s+/).filter(x => x && x !== c);
          attrs.set('class', cur.join(' '));
        },
        contains(c) {
          return (attrs.get('class') || '').split(/\s+/).includes(c);
        }
      },
      addEventListener(type, fn) {
        if (!listeners.has(el)) listeners.set(el, []);
        listeners.get(el).push({ type, fn });
      },
      dispatchEvent(ev) {
        const type = ev?.type || ev;
        const handlers = listeners.get(el) || [];
        for (const h of handlers) {
          if (h.type === type) h.fn({ target: el, ...ev });
        }
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id' && v) { docElements.set(String(v), el); elements.set(String(v), el); }
      },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      closest(sel) {
        const cl = String(sel || '').replace(/^\./, '');
        let cur = this;
        while (cur) {
          if (cur.classList?.contains?.(cl)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      appendChild(x) {
        if (x) {
          x.parentElement = this;
          this.children.push(x);
          const xId = x.id || x.getAttribute?.('id');
          if (xId) { docElements.set(xId, x); elements.set(xId, x); }
        }
      },
      insertBefore(x, ref) {
        if (!x) return;
        x.parentElement = this;
        const idx = ref ? this.children.indexOf(ref) : -1;
        if (idx >= 0) this.children.splice(idx, 0, x);
        else this.children.push(x);
        const xId = x.id || x.getAttribute?.('id');
        if (xId) { docElements.set(xId, x); elements.set(xId, x); }
      },
      replaceChildren(...nodes) {
        this.children = [];
        for (const n of nodes) this.appendChild(n);
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const res = [];
        const walk = (n) => {
          if (!n || n === this) {
            for (const c of (n?.children || [])) walk(c);
            return;
          }
          let ok = false;
          if (sel.startsWith('[') && sel.endsWith(']')) {
            const inner = sel.slice(1, -1);
            const eq = inner.indexOf('=');
            if (eq > 0) {
              const ak = inner.slice(0, eq).trim();
              const av = inner.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
              ok = n.getAttribute?.(ak) === av;
            } else {
              ok = n.getAttribute?.(inner) !== null;
            }
          } else if (sel.startsWith('.')) {
            const parts = sel.split('.').filter(Boolean);
            ok = parts.every(p => n.classList?.contains?.(p));
          } else if (sel.startsWith('#')) {
            ok = n.id === sel.slice(1);
          } else if (/^input\[type="date"\]$/i.test(sel)) {
            ok = n.tagName === 'INPUT' && n.getAttribute?.('type') === 'date';
          } else {
            ok = n.tagName === sel.toUpperCase();
          }
          if (ok) res.push(n);
          for (const c of (n.children || [])) walk(c);
        };
        walk(this);
        return res;
      },
      click() {
        const handlers = listeners.get(el) || [];
        for (const h of handlers) {
          if (h.type === 'click') h.fn({ target: el, stopPropagation() { } });
        }
      },
      trigger(type, ev = {}) {
        const handlers = listeners.get(el) || [];
        for (const h of handlers) {
          if (h.type === type) h.fn({ target: el, preventDefault() { }, stopPropagation() { }, ...ev });
        }
      },
      getBoundingClientRect() { return { left: 100, top: 100, width: 120, height: 26, right: 220, bottom: 126 }; },
      get nextSibling() {
        if (!this.parentElement) return null;
        const i = this.parentElement.children.indexOf(this);
        return i >= 0 ? (this.parentElement.children[i + 1] || null) : null;
      },
      remove() {
        if (this.parentElement && Array.isArray(this.parentElement.children)) {
          const i = this.parentElement.children.indexOf(this);
          if (i >= 0) this.parentElement.children.splice(i, 1);
        }
      }
    };
    return el;
  };

  const host = makeEl('div');
  host.attachShadow = () => {
    shadowRootNode = makeEl('shadow-root');
    shadowRootNode.getElementById = (id) => {
      if (!elements.has(id)) elements.set(id, makeEl('div'));
      return elements.get(id);
    };
    return shadowRootNode;
  };

  const savedSettings = [];
  const docListeners = [];
  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111' },
    document: {
      head: makeEl('head'),
      body: makeEl('body'),
      createElement: (tag) => makeEl(tag || 'div'),
      createElementNS: (_ns, tag) => makeEl(tag || 'svg'),
      getElementById: id => docElements.get(id) || null,
      documentElement: { appendChild() { } },
      addEventListener(type, fn) { docListeners.push({ type, fn }); },
      removeEventListener() { },
      hidden: false
    },
    window: {
      __APP_CONFIG__: { csrfToken: 'test' },
      innerWidth: 1000,
      innerHeight: 800,
      contextMeterAPI: {
        scan: () => Promise.resolve(null),
        saveSettings: async (payload) => { savedSettings.push(payload); return { ok: true, settings: payload }; },
        getSettings: async () => ({}),
        checkUpdate: async () => ({ ok: true, currentVersion: '0.8.8', latestVersion: '0.8.8', hasUpdate: false, tagName: 'v0.8.8' })
      }
    },
    __AGContextMeterCore: core,
    AbortController,
    Date,
    setTimeout: () => 1,
    clearTimeout() { },
    setInterval: () => 1,
    clearInterval() { },
    fetch: () => new Promise(() => { }),
    ...(extraSandbox && typeof extraSandbox === 'object' ? extraSandbox : {})
  };
  let first = true;
  sandbox.document.createElement = (tag) => { if (first) { first = false; return host; } return makeEl(tag || 'div'); };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return { sandbox, host, get shadow() { return shadowRootNode; }, elements, savedSettings };
}

test('Issue #54 & Issue #59: 顶栏内联锚定打开 IDE 左侧、右侧辅助栏开关零飞移、Customizations 避让与 4 额度窗口即时重算刷新', async () => {
  const h = harness();
  const api = h.sandbox.__AGContextMeter;

  // 1. 模拟会话标题栏 DOM 结构：左侧标题，右侧按钮组（包含打开 IDE 与三个点按钮）
  const openIdeBtn = { textContent: 'Open IDE', getBoundingClientRect: () => ({ top: 10, left: 800, right: 880, width: 80 }) };
  const moreBtn = { textContent: '...', getBoundingClientRect: () => ({ top: 10, left: 884, right: 914, width: 30 }) };
  const rightGroup = {
    className: 'shrink-0 flex items-center',
    children: [openIdeBtn, moreBtn],
    get firstChild() { return this.children[0]; },
    get firstElementChild() { return this.children[0]; },
    appendChild(n) { this.children.push(n); n.parentElement = this; },
    insertBefore(n, ref) {
      const existingIdx = this.children.indexOf(n);
      if (existingIdx >= 0) this.children.splice(existingIdx, 1);
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, n);
      else this.children.unshift(n);
      n.parentElement = this;
    },
    getBoundingClientRect: () => ({ top: 10, left: 800, right: 920, width: 120 })
  };
  const titlebarEl = {
    className: 'flex items-center justify-between @container/titlebar',
    firstElementChild: { scrollWidth: 140, firstElementChild: { getBoundingClientRect: () => ({ left: 20 }) } },
    lastElementChild: rightGroup,
    querySelector(sel) { return sel.includes('shrink-0') ? rightGroup : null; },
    contains(n) { return rightGroup.children.includes(n) || n.parentElement === rightGroup; },
    getBoundingClientRect: () => ({ top: 10, left: 0, right: 1200, width: 1200 })
  };

  h.sandbox.document.querySelector = (sel) => {
    if (sel.includes('@container/titlebar')) return titlebarEl;
    if (sel.includes('toggle-aux-sidebar')) return { click() { } };
    return null;
  };

  api.setDockPosition('flow');
  const pos = api.getDockPosition();
  assert.equal(pos.dockPosition, 'flow');
  assert.equal(pos.actualDock, 'flow');

  // 断言宿主挂在右侧组最前面，即处于“打开 IDE”与“三个点”按钮左侧，同一水平线上
  const activeHost = h.sandbox.__AGContextMeterActiveHost;
  assert.ok(activeHost);
  assert.equal(activeHost.parentElement, rightGroup);
  assert.equal(rightGroup.children[0], activeHost, '顶栏组件必须作为 targetContainer.firstChild 锚定在打开 IDE 左侧');
  assert.equal(rightGroup.children[1], openIdeBtn);

  // 2. 开关右侧辅助面板（模拟 DOM 发生变动且尺寸改变），宿主依然稳固锚定在打开 IDE 左侧，严禁飞到 fixed 或 top: 6px
  for (let i = 0; i < 3; i++) {
    api.setDockPosition('flow');
    assert.equal(api.getDockPosition().actualDock, 'flow', '开关辅助栏期间 actualDock 始终为 flow 零飞移');
    assert.equal(activeHost.style.top, '', '严禁设置 top: 6px');
    assert.equal(activeHost.style.right, '', '严禁设置 fixed right 偏移动态乱飞');
  }

  // 3. 适配 Antigravity 2.33 的 Customizations 自定义扩展等非会话全屏子视图顶栏避让 (Issue #59)
  if (!h.sandbox.document.head) {
    h.sandbox.document.head = h.sandbox.document.createElement();
  }
  h.sandbox.navigator = { platform: 'Win32' };
  h.sandbox.window.innerWidth = 1200;
  h.sandbox.window.outerWidth = 1200;
  titlebarEl.getBoundingClientRect = () => ({ top: 10, left: 0, right: 1200, width: 1200, height: 40 });
  let inCustomizationView = true;
  const backBtn = { getBoundingClientRect: () => ({ top: 10, left: 8, right: 36, width: 28, height: 28 }) };
  h.sandbox.document.querySelector = (sel) => {
    if (inCustomizationView && (sel.includes('customization') || sel.includes('Back'))) {
      return backBtn;
    }
    if (sel.includes('@container/titlebar')) return titlebarEl;
    return null;
  };

  // 触发布局测量，在 Customizations 视图下自动预留原生返回与搜索空间，绝不遮挡原生按钮
  h.sandbox.__AGContextMeter.syncWindowControlsOverlayForTest?.();
  const styleFix = h.sandbox.document.getElementById('ag-topbar-host-fix');
  assert.ok(styleFix, '必须注入避让样式表');
  assert.match(styleFix.textContent, /#ag-context-meter[\s\S]*-webkit-app-region:\s*no-drag/);

  // 4. 自动化 DOM 测试逐一点按 4 个额度窗口按钮立即从 buckets 重算 5h 与 7d 数值并当场刷新 #badge-quota
  const nowTs = Date.now();
  api.setQuotaSnapshotForTest({
    snapshot: {
      fetchedAtMs: nowTs,
      activeStatus: 'available',
      pools: [{
        poolKey: 'shared_gemini_main',
        title: 'Gemini 模型',
        buckets: [
          { bucketId: 'b5h', windowKey: '5h', windowShort: '5h', remainingFraction: 0.85, percentText: '85%' },
          { bucketId: 'b7d', windowKey: 'weekly', windowShort: '7d', remainingFraction: 0.42, percentText: '42%' }
        ]
      }]
    }
  }, nowTs);

  const segQuota = h.elements.get('quota-mode-segmented');
  const clickQuotaMode = (mode) => {
    segQuota.trigger('click', {
      target: {
        closest: (sel) => ({ getAttribute: (k) => (k === 'data-quota-window-mode' ? mode : null) })
      }
    });
  };

  // a) 点按 5h 窗口
  clickQuotaMode('5h');
  assert.equal(h.elements.get('quota-badge-val').textContent, '85%', '点按 5h 按钮后 #badge-quota 文本即时变化为 85%');
  assert.equal(h.elements.get('quota-badge-tag').textContent, '5h');

  // b) 点按周额度
  clickQuotaMode('weekly');
  assert.equal(h.elements.get('quota-badge-val').textContent, '42%', '点按周额度按钮后 #badge-quota 文本即时变化为 42%');
  assert.equal(h.elements.get('quota-badge-tag').textContent, '7d');

  // c) 点按 5h+周双显
  clickQuotaMode('both');
  assert.equal(h.elements.get('quota-badge-dual').hidden, false, '点按双显按钮后双显行立即展示');
  assert.equal(h.elements.get('quota-badge-dual').children[0].textContent, '5h 85%');
  assert.equal(h.elements.get('quota-badge-dual').children[1].textContent, '7d 42%');

  // d) 点按自动（最紧缩）
  clickQuotaMode('auto');
  assert.equal(h.elements.get('quota-badge-dual').hidden, true);
  assert.equal(h.elements.get('quota-badge-val').textContent, '42%', '点按自动按钮立即根据 buckets 选出最紧缩 42%');
});

test('Split Windows route: picks the focused conversation from /c/<id1>%2B<id2>?focused=<id>', () => {
  const A = '11111111-1111-1111-1111-111111111111';
  const B = '22222222-2222-2222-2222-222222222222';
  const C = '33333333-3333-3333-3333-333333333333';
  const h = harness();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().route, A);
  h.sandbox.location.pathname = `/c/${A}%2B${B}`;
  h.sandbox.location.search = `?project=outside-of-project&focused=${B}`;
  h.tick();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().route, B);
  h.sandbox.location.pathname = `/c/${A}%2B${B}%2B${C}`;
  h.sandbox.location.search = `?focused=${C}`;
  h.tick();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().route, C);
  h.sandbox.location.search = '';
  h.tick();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().route, A, 'falls back to the first pane without focused');
  h.sandbox.location.search = '?focused=44444444-4444-4444-4444-444444444444';
  h.tick();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().route, A, 'ignores a focused id that is not in the path');
  h.sandbox.location.pathname = '/c/not-a-uuid';
  h.tick();
  assert.equal(h.sandbox.__AGContextMeter.snapshot().route, null);
  h.sandbox.__AGContextMeter.dispose();
});


test('multi-pane Split Right / Split Down: route focus follow, 0ms cache hot-switch without closing panel, and blank _new fallback', async () => {
  const [A, B, C, D] = [1, 2, 3, 4].map(n => `${String(n).repeat(8)}-${String(n).repeat(4)}-${String(n).repeat(4)}-${String(n).repeat(4)}-${String(n).repeat(12)}`);
  const h = harness();
  const api = h.sandbox.__AGContextMeter;
  const settleLatest = async (tokens, stepCount = 1) => {
    const row = { chatModel: { usage: { inputTokens: tokens }, chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } } } };
    h.pending[h.pending.length - 1].resolve({
      ok: true,
      json: async () => ({ generatorMetadata: Array.from({ length: stepCount }, () => row) })
    });
    h.finishScan(h.scans.length - 1);
    await h.flush();
  };
  const nav = (pathname, search = '') => { h.sandbox.location.pathname = pathname; h.sandbox.location.search = search; h.tick(); };
  try {
    let sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, A);
    assert.equal(sc.scopeBarHidden, true);
    assert.equal(sc.badgeScopeTagHidden, true);
    assert.equal(sc.keyScopeChipHidden, true);

    h.elements.get('panel').hidden = false;
    await settleLatest(46100, 5);
    assert.equal(api.snapshot().latest.actual, 46100);

    nav(`/c/${A}%2B${B}`, `?project=outside-of-project&focused=${A}`);
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, A);
    assert.equal(sc.scopeBarHidden, false);
    assert.equal(sc.badgeScopeTagHidden, false);
    assert.equal(sc.badgeScopeTag, '1/2');
    assert.equal(sc.keyScopeChip, '窗格 1');
    assert.equal(sc.followLabel, '跟随焦点');
    assert.deepEqual(Array.from(sc.pills, p => p.selected), [true, false]);

    const pendingBeforeSwitch = h.pending.length;
    nav(`/c/${A}%2B${B}`, `?project=outside-of-project&focused=${B}`);
    assert.equal(h.elements.get('panel').hidden, false, '同屏分屏切窗格时不应强行关闭已展开的面板');
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, B);
    assert.equal(sc.badgeScopeTag, '2/2');
    assert.equal(sc.keyScopeChip, '窗格 2');
    assert.equal(sc.pills[1].selected, true);
    assert.ok(sc.cachedRoutes.includes(A));
    assert.ok(h.pending.length > pendingBeforeSwitch);

    await settleLatest(128400);
    assert.equal(api.snapshot().latest.actual, 128400);

    const pendingBeforeBack = h.pending.length;
    nav(`/c/${A}%2B${B}`, `?project=outside-of-project&focused=${A}`);
    assert.equal(api.snapshot().latest.actual, 46100, '同屏回切应立即命中会话快照缓存（零闪烁）');
    assert.equal(h.elements.get('panel').hidden, false);
    assert.ok(h.pending.length > pendingBeforeBack);

    // 模拟切走期间窗格 1 消息被撤回/回滚（步数从 5 缩至 1）：首轮增量 offset=2 返回空时自动作废旧缓存并从 offset=0 重拉
    const catchupReq = h.pending[h.pending.length - 1];
    assert.equal(JSON.parse(catchupReq.options.body).generatorMetadataOffset, 2);
    catchupReq.resolve({ ok: true, json: async () => ({ generatorMetadata: [] }) });
    await h.flush();
    const retryFromZeroReq = h.pending[h.pending.length - 1];
    assert.equal(JSON.parse(retryFromZeroReq.options.body).generatorMetadataOffset, 0);
    retryFromZeroReq.resolve({ ok: true, json: async () => ({ generatorMetadata: [{ chatModel: { usage: { inputTokens: 12300 }, modelDisplayName: 'Gemini 4 Neon', chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } } } }] }) });
    await h.flush();
    assert.equal(api.snapshot().latest.actual, 12300);
    assert.equal(api.snapshot().count, 1);

    nav(`/c/${A}%2B${B}%2B${C}`, `?focused=${C}`);
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, C);
    assert.equal(sc.badgeScopeTag, '3/3');
    assert.equal(sc.pills.length, 3);

    nav(`/c/${A}%2B${B}%2B${C}`, '?focused=99999999-9999-9999-9999-999999999999');
    assert.equal(api.getConversationScopeStateForTest().activeRoute, A);

    nav(`/c/${A}%2B_new`, '?focused=_new');
    assert.equal(api.getConversationScopeStateForTest().activeRoute, A);

    h.elements.get('panel').hidden = false;
    nav(`/c/${D}`);
    assert.equal(h.elements.get('panel').hidden, true);
    assert.equal(api.getConversationScopeStateForTest().scopeBarHidden, true);
  } finally {
    try { api.dispose(); } catch { }
  }
});

test('Side Chat / Side Question read-only view switcher, auto-resume follow, 3-locale i18n, and top-rightmost titlebar docking', async () => {
  const A = '11111111-1111-1111-1111-111111111111';
  const B = '22222222-2222-2222-2222-222222222222';
  const S = '9a41c80b-77e2-4f10-81ad-3b20e91c4f02';
  const S2 = '7c63e02d-55c0-4d31-83cf-5d42013e6f24';
  const Q = '8b52d91c-66d1-4e20-92be-4c31f02d5e13';

  const makeMockTitlebar = (id, rect) => ({
    id, isConnected: true, children: [], getBoundingClientRect: () => rect,
    appendChild(c) { if (c) { c.parentElement = this; this.children.push(c); } },
    insertBefore(c) { if (c) { c.parentElement = this; this.children.unshift(c); } },
    contains(c) { return this.children.includes(c); }
  });
  const tbLeft = makeMockTitlebar('tb-left', { top: 0, left: 0, right: 600, width: 600, height: 40 });
  const tbTopRight = makeMockTitlebar('tb-top-right', { top: 0, left: 600, right: 1200, width: 600, height: 40 });
  const tbBottomRight = makeMockTitlebar('tb-bottom-right', { top: 420, left: 600, right: 1200, width: 600, height: 40 });
  let mockDomTabNodes = [];

  const h = harness(session(), {
    document: {
      createElement: () => null, getElementById: () => null, documentElement: { appendChild() { } },
      addEventListener() { }, removeEventListener() { }, hidden: false,
      querySelectorAll: (sel) => sel === '[class*="@container/titlebar"]'
        ? [tbLeft, tbBottomRight, tbTopRight]
        : (sel === '[data-tab-id]' ? mockDomTabNodes : []),
      querySelector: (sel) => (sel === '[class*="@container/titlebar"]' ? tbLeft : null)
    }
  });
  const api = h.sandbox.__AGContextMeter;
  const settleLatest = async (tokens) => {
    h.pending[h.pending.length - 1].resolve(response({ usage: { inputTokens: tokens }, chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 512000 } } }));
    h.finishScan(h.scans.length - 1);
    await h.flush();
  };
  try {
    assert.equal(api.findHostTitlebarForTest(), tbTopRight);

    h.elements.get('panel').hidden = false;
    await settleLatest(52000);

    const origPathname = `/c/${A}`;
    const origSearch = `?project=demo&tab=subagent_convo__${S}`;
    h.sandbox.location.pathname = origPathname;
    h.sandbox.location.search = origSearch;
    h.tick();

    let sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, A);
    assert.equal(sc.isFollowingFocus, true);
    assert.equal(sc.scopeBarHidden, false);
    assert.equal(sc.badgeScopeTag, '+支线');
    assert.deepEqual(Array.from(sc.pills, p => p.label), ['主对话', 'Side Chat']);

    const pendingBeforeSide = h.pending.length;
    h.elements.get('ctx-scope-pills').children[1].click();
    assert.equal(h.sandbox.location.pathname, origPathname, '点击胶囊绝不能篡改宿主主对话路径');
    assert.equal(h.sandbox.location.search, origSearch, '点击胶囊绝不能篡改宿主查询参数');
    assert.equal(h.elements.get('panel').hidden, false);

    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, S);
    assert.equal(sc.pinnedViewRoute, S);
    assert.equal(sc.isFollowingFocus, false);
    assert.equal(sc.badgeScopeTag, '支线');
    assert.equal(sc.badgeScopeLocked, 'true');
    assert.equal(sc.followAttr, 'false');
    assert.equal(sc.followLabel, '恢复跟随');
    assert.equal(sc.keyScopeChip, 'Side Chat');
    assert.ok(h.pending.length > pendingBeforeSide);
    assert.equal(JSON.parse(h.pending[h.pending.length - 1].options.body).cascadeId, S);

    await api.setPanelLanguage('en', { persist: false });
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.badgeScopeTag, 'Side');
    assert.equal(sc.followLabel, 'Follow Focus');
    assert.deepEqual(Array.from(sc.pills, p => p.label), ['Main', 'Side Chat']);
    assert.doesNotMatch(`${sc.badgeScopeTag}${sc.followLabel}${sc.pills.map(p => p.label).join('')}`, /[\u4e00-\u9fff]/);

    await api.setPanelLanguage('zh-TW', { persist: false });
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.badgeScopeTag, '支線');
    assert.equal(sc.followLabel, '恢復跟隨');
    assert.equal(sc.pills[0].label, '主對話');

    await api.setPanelLanguage('zh-CN', { persist: false });
    h.elements.get('btn-ctx-scope-follow').click();
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, A);
    assert.equal(sc.isFollowingFocus, true);
    assert.equal(sc.badgeScopeTag, '+支线');
    assert.equal(api.snapshot().latest.actual, 52000);

    h.sandbox.location.search = `?tab=side_question__${Q}`;
    h.tick();
    assert.equal(api.getConversationScopeStateForTest().pills[1].label, '支线问答');
    api.selectConversationScopeForTest(Q);
    assert.equal(api.getConversationScopeStateForTest().activeRoute, Q);

    h.sandbox.location.search = '';
    h.tick();
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.activeRoute, A);
    assert.equal(sc.pinnedViewRoute, null);
    assert.equal(sc.scopeBarHidden, true);

    let activeDomSideId = S;
    const makeMockSideTab = (sid, title) => ({
      get className() { return activeDomSideId === sid ? 'bg-secondary text-foreground' : 'bg-transparent text-secondary-foreground'; },
      getAttribute: k => (k === 'data-tab-id' ? `subagent_convo__${sid}` : (k === 'title' ? title : null)),
      textContent: title
    });
    mockDomTabNodes = [makeMockSideTab(S, 'Side Chat · Debug API'), makeMockSideTab(S2, 'Side Chat · Review Diff')];
    h.tick();
    sc = api.getConversationScopeStateForTest();
    assert.equal(sc.scopeBarHidden, false);
    assert.deepEqual(Array.from(sc.pills, p => p.label), ['主对话', 'Side Chat 1', 'Side Chat 2']);

    api.selectConversationScopeForTest(S);
    assert.equal(api.getConversationScopeStateForTest().activeRoute, S);
    await settleLatest(18200);
    assert.equal(api.snapshot().latest.actual, 18200);

    activeDomSideId = S2;
    h.sandbox.location.search = `?tab=subagent_convo__${S2}`;
    h.tick();
    sc = api.getConversationScopeStateForTest();
    assert.deepEqual(Array.from(sc.pills).slice(1).map(p => `${p.label}:${p.id}`), [`Side Chat 1:${S}`, `Side Chat 2:${S2}`]);
    assert.equal(sc.activeRoute, S2);
    await settleLatest(33400);
    assert.equal(api.snapshot().latest.actual, 33400);

    activeDomSideId = S;
    h.sandbox.location.search = '';
    h.tick();
    assert.equal(api.getConversationScopeStateForTest().activeRoute, S);
    assert.equal(api.snapshot().latest.actual, 18200);

    mockDomTabNodes = [];
    h.tick();
    assert.equal(api.getConversationScopeStateForTest().activeRoute, A);
    assert.equal(api.getConversationScopeStateForTest().scopeBarHidden, true);

    h.sandbox.location.pathname = `/c/${A}%2B${B}`;
    h.sandbox.location.search = `?focused=${A}`;
    h.tick();
    api.selectConversationScopeForTest(B);
    assert.equal(api.getConversationScopeStateForTest().isFollowingFocus, false);
    assert.equal(api.getConversationScopeStateForTest().activeRoute, B);
    h.sandbox.location.search = `?focused=${B}`;
    h.tick();
    assert.equal(api.getConversationScopeStateForTest().isFollowingFocus, true);
    h.sandbox.location.search = `?focused=${A}`;
    h.tick();
    assert.equal(api.getConversationScopeStateForTest().activeRoute, A);
    assert.equal(api.getConversationScopeStateForTest().isFollowingFocus, true);
  } finally {
    try { api.dispose(); } catch { }
  }
});

test('/compact 100% 溢出自救与双通道感知：被动 WebSocket ContextWindowUsage 0ms 回落及宿主 DOM 横幅兜底触发', async () => {
  let nowMs = 1763510000000;
  class MockDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [nowMs]));
    }
    static now() {
      return nowMs;
    }
  }
  const cascadeId = '11111111-1111-1111-1111-111111111111';
  const overflowSession = {
    ...session(),
    steps: 11,
    checkpointCount: 1,
    lastCheckpointIndex: 4,
    currentError: {
      index: 10,
      text: 'The input token count exceeds the maximum number of tokens allowed 1048576.'
    }
  };
  const h = harness(overflowSession, { Date: MockDate });
  const api = h.sandbox.__AGContextMeter;
  h.sandbox.window.contextMeterAPI.scan = (id, force = false) =>
    new Promise(resolve => h.scans.push({ id, force, resolve }));

  try {
    h.scans[0].resolve({ ok: true, data: { session: overflowSession, scannedAt: nowMs, generatorCount: 3, latest: null } });
    h.pending[0].resolve(response({
      retryInfos: [{ error: 'The input token count exceeds the maximum number of tokens allowed 1048576.' }]
    }));
    await h.flush();

    assert.equal(h.elements.get('amount').textContent, '服务端超限');
    assert.equal(h.elements.get('ring-fill').getAttribute('data-ring-state'), 'exceeded');
    assert.equal(h.host.getAttribute('data-occupancy'), 'danger');

    // 1. 宿主在 #12 步完成第二次压缩并通过 WebSocket 推送 ContextWindowUsage（此时后台 scan 尚未返回）
    nowMs += 800;
    api.simulateHostWsMessageForTest({
      payload: {
        update: {
          conversationId: cascadeId,
          contextWindowUsage: {
            estimatedTokensUsed: 15360,
            maxContextTokens: 256000,
            lastStepIndex: 12,
            generatorMetadataIndex: 4,
            estimatedAfterCompaction: true
          }
        }
      }
    });

    // 0ms 即刻清除 100% 超限红环并回落至 15.4K (6%)，同时触发后台强制扫描
    assert.equal(h.elements.get('ring-fill').getAttribute('data-ring-state'), 'determinate');
    assert.equal(h.host.getAttribute('data-occupancy'), 'normal');
    assert.equal(h.elements.get('amount').textContent, '~15.4K (6%)');
    assert.equal(h.elements.get('badge-pct-val').textContent, '~6%');
    assert.equal(h.elements.get('key-badge').textContent, '已压缩 · 预估');
    assert.equal(h.scans.length, 2);
    assert.equal(h.scans[1].force, true);

    const recoveredSession = {
      ...overflowSession,
      steps: 13,
      checkpointCount: 2,
      lastCheckpointIndex: 12,
      currentError: null,
      postCompactActiveTotal: { chars: 40000, low: 12000, high: 16000 }
    };
    h.scans[1].resolve({
      ok: true,
      data: {
        session: recoveredSession,
        scannedAt: nowMs,
        generatorCount: 4,
        latest: core.buildPostCompactSummary({ session: recoveredSession, previousLatest: { budget: 256000 } })
      }
    });
    await h.flush();
    assert.equal(h.elements.get('amount').textContent, '~15.4K (6%)');

    // 2. 宿主 DOM 自动压缩横幅兜底探测：覆盖长会话 (>900 个前置节点) + 逐字闪烁 span (children.length === 10)
    const leadingHistoryNodes = Array.from({ length: 900 }, (_, idx) => ({ textContent: `history row ${idx}`, children: [] }));
    const shimmerChars = Array.from('Compacting').map(ch => ({ textContent: ch, children: [] }));
    let mockDomNodes = [
      ...leadingHistoryNodes,
      { textContent: 'Compacting', children: shimmerChars }
    ];
    h.sandbox.document.querySelectorAll = () => mockDomNodes;
    nowMs += 1000;
    api.checkHostDomCompactionForTest();
    assert.equal(api.snapshot().compacting?.cascadeId, cascadeId, '长会话底部逐字闪烁的 Compacting 提示必须被逆序探测命中');
    assert.equal(h.elements.get('badge-pct-val').textContent, '压缩中…');
    assert.equal(h.elements.get('key-badge').textContent, '压缩中…');

    mockDomNodes = [
      ...leadingHistoryNodes,
      { textContent: 'The conversation was compacted to fit within the context window.', children: [] }
    ];
    nowMs += 1000;
    api.checkHostDomCompactionForTest();
    assert.equal(h.scans.length, 3, '宿主压缩横幅出现且 Compacting 消失时应触发强制扫描');
    assert.equal(h.scans[2].force, true);
    h.scans[2].resolve({
      ok: true,
      data: {
        session: { ...recoveredSession, checkpointCount: 3, lastCheckpointIndex: 14 },
        scannedAt: nowMs,
        generatorCount: 4,
        latest: core.buildPostCompactSummary({ session: { ...recoveredSession, checkpointCount: 3, lastCheckpointIndex: 14 }, previousLatest: { budget: 256000 } })
      }
    });
    await h.flush();
    assert.equal(api.snapshot().compacting, null);
  } finally {
    api.dispose();
  }
});

test('Step 6: 2.34.0 Rich Text 对话可点与顶栏强制 no-drag，进 Customizations/Installed 自动收起并禁开', async () => {
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  const docListeners = new Map();
  const createdEls = [];
  let isMarketplace = false;
  let capturedObserverCb = null;
  const scheduledTimers = [];

  const element = () => {
    const attrs = new Map();
    const props = new Map();
    const el = {
      style: {
        display: '',
        opacity: '',
        pointerEvents: '',
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [],
      hidden: false,
      textContent: '',
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); if (v) docElements.set(String(v), el); },
      get className() { return attrs.get('class') || ''; },
      set className(v) { attrs.set('class', String(v || '')); },
      classList: {
        add(c) {
          const cur = (attrs.get('class') || '').split(/\s+/).filter(Boolean);
          if (!cur.includes(c)) cur.push(c);
          attrs.set('class', cur.join(' '));
        },
        remove(c) {
          const cur = (attrs.get('class') || '').split(/\s+/).filter(x => x && x !== c);
          attrs.set('class', cur.join(' '));
        },
        contains(c) { return (attrs.get('class') || '').split(/\s+/).includes(c); },
        toggle(c, force) {
          const has = this.contains(c);
          const want = force !== undefined ? Boolean(force) : !has;
          if (want) this.add(c); else this.remove(c);
          return want;
        }
      },
      addEventListener(type, fn) {
        if (!listeners.has(el)) listeners.set(el, new Map());
        listeners.get(el).set(type, fn);
      },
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
      },
      appendChild(x) {
        if (x) {
          x.parentElement = this;
          this.children.push(x);
          const xId = x.id || x.getAttribute?.('id');
          if (xId) docElements.set(xId, x);
        }
      },
      contains(target) {
        if (!target) return false;
        if (target === el) return true;
        return Array.isArray(el.children) && el.children.some(c => c && (c === target || c.contains?.(target)));
      },
      closest() { return null; },
      querySelectorAll(sel) {
        const found = [];
        const check = node => {
          if (!node) return;
          if (sel === '#ag-wco-spacer' && (node.id === 'ag-wco-spacer' || node.getAttribute?.('id') === 'ag-wco-spacer')) found.push(node);
          if (Array.isArray(node.children)) node.children.forEach(check);
        };
        this.children.forEach(check);
        return found;
      },
      replaceChildren() { this.children = []; },
      click() { listeners.get(el)?.get('click')?.(); },
      getBoundingClientRect() { return { left: 100, top: 100, width: 10, height: 10, right: 110, bottom: 110 }; },
      trigger(type, ev = {}) { listeners.get(el)?.get(type)?.(ev); }
    };
    return el;
  };

  const host = element();
  host.isConnected = true;
  let rehydrateTriggerClicks = 0;
  let proxyTriggerClicks = 0;
  const preRehydrateCard = element();
  preRehydrateCard.classList.add('ctx-settings-card');
  preRehydrateCard.closest = () => null;
  preRehydrateCard.querySelector = s => s === '.drawer-trigger'
    ? { getAttribute: () => 'false', click: () => { rehydrateTriggerClicks++; } }
    : null;
  elements.set('rehydrate-hook-card', preRehydrateCard);
  const preProxyDrawer = element();
  preProxyDrawer.classList.add('tech-drawer');
  preProxyDrawer.closest = () => null;
  preProxyDrawer.querySelector = s => s === '.drawer-trigger'
    ? { getAttribute: () => 'false', click: () => { proxyTriggerClicks++; } }
    : null;
  elements.set('proxy-notun-drawer', preProxyDrawer);
  host.attachShadow = () => ({
    set innerHTML(_) { },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    }
  });
  const pending = [];
  const scans = [];
  const composerNode = { tagName: 'DIV', isContentEditable: true, getAttribute: () => null };
  const marketplaceHeading = { textContent: 'Installed', closest: () => null };
  let first = true;
  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111' },
    document: {
      body: element(),
      head: element(),
      documentElement: element(),
      createElement() {
        if (first) { first = false; return host; }
        const n = element();
        createdEls.push(n);
        return n;
      },
      getElementById: id => docElements.get(id) || null,
      querySelector(sel) {
        if (!isMarketplace && sel && sel.includes('[contenteditable="true"]')) return composerNode;
        if (isMarketplace && sel && sel.includes('marketplace')) return null;
        return null;
      },
      querySelectorAll(sel) {
        if (sel && sel.includes('[role="heading"]')) {
          return isMarketplace ? [marketplaceHeading] : [{ textContent: 'Installed', closest: () => null }];
        }
        return [];
      },
      addEventListener(type, fn) {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { docListeners.get(type)?.delete(fn); },
      dispatchEvent(ev) {
        const type = ev?.type || ev;
        for (const fn of (docListeners.get(type) || [])) fn(ev);
      },
      hidden: false
    },
    window: { __APP_CONFIG__: { csrfToken: 'test' }, contextMeterAPI: { scan: id => new Promise(resolve => scans.push({ id, resolve })) } },
    __AGContextMeterCore: core,
    AbortController,
    Date,
    MutationObserver: function (cb) {
      capturedObserverCb = cb;
      return { observe() { }, disconnect() { } };
    },
    setTimeout(fn, ms) {
      scheduledTimers.push({ fn, ms });
      return scheduledTimers.length;
    },
    clearTimeout() { },
    setInterval: () => 1,
    clearInterval() { },
    fetch: (url, options) => new Promise(resolve => pending.push({ url, options, resolve }))
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  try {
    scans[0]?.resolve({ ok: true, data: { session: session(), scannedAt: Date.now(), latest: null } });
    pending[0]?.resolve(response({ usage: { inputTokens: 1000 } }));
    await new Promise(r => setImmediate(r));

    const badge = elements.get('badge');
    const panel = elements.get('panel');
    // 1. 注入 WCO 样式必须强制顶栏可点击且 no-drag
    const wcoStyle = docElements.get('ag-topbar-host-fix') || createdEls.find(n => String(n.textContent || '').includes('#ag-context-meter') && String(n.textContent || '').includes('-webkit-app-region: no-drag !important'));
    assert.ok(wcoStyle && String(wcoStyle.textContent).includes('-webkit-app-region: no-drag !important; pointer-events: auto;'));

    // 2. 2.34.0 Rich Text 对话页不应误判 Marketplace，点击顶栏打开面板
    isMarketplace = false;
    badge.click();
    assert.equal(panel.hidden, false, '有 [contenteditable="true"] 的对话页点击顶栏应打开面板');

    // 3. 切入 Customizations / Installed（无输入框 + Installed 标题）触发 DOM 变更应自动收起并禁止重新打开
    isMarketplace = true;
    const beforeLen = scheduledTimers.length;
    if (typeof capturedObserverCb === 'function') {
      capturedObserverCb([{ type: 'childList', addedNodes: [{}] }]);
    }
    for (const item of scheduledTimers.slice(beforeLen)) {
      try { item.fn(); } catch { }
    }
    assert.equal(panel.hidden, true, '进入 Installed 页面后已打开面板应自动收起');
    badge.click();
    assert.equal(panel.hidden, true, '在 Installed 页面顶栏点击不应重新打开面板');

    // 4. 返回对话后可手动打开
    isMarketplace = false;
    badge.click();
    assert.equal(panel.hidden, false, '返回聊天页后点击顶栏应恢复打开');
  } finally {
    sandbox.__AGContextMeter.dispose();
  }
});

test('v0.9.0-beta.1 回复尾注去框、两轮独立对账不跨轮复用与 computeCacheHitSummary 口径回归', async () => {
  // 1. CSS 去框校验（主样式与宿主注入 CSS 均无边框、无背景、无阴影）
  const mainSrc = fs.readFileSync(require('node:path').join(__dirname, 'src/renderer/main.js'), 'utf8');
  assert.match(mainSrc, /\.ag-cm-turn-footer\s*\{[\s\S]*border:\s*0\s*!important;[\s\S]*background:\s*transparent\s*!important;[\s\S]*box-shadow:\s*none\s*!important;/);

  // 2. computeCacheHitSummary 全口径校验（inputIncludesCache / 排除输出 / Test Conversation 26% 汇总 / 0% vs —）
  const sIncl = core.computeCacheHitSummary([{ inputTokens: 100000, cacheReadTokens: 25000, outputTokens: 5000, inputIncludesCache: true }]);
  assert.equal(sIncl.totalInput, 100000);
  assert.equal(sIncl.uncachedInput, 75000);
  assert.equal(sIncl.cacheRead, 25000);
  assert.equal(sIncl.hitPct, 25, 'inputIncludesCache=true 时分母直接用总输入且排除输出');

  const sZero = core.computeCacheHitSummary([{ inputTokens: 31851, cacheReadTokens: 0, outputTokens: 57 }]);
  assert.equal(sZero.hitPct, 0);
  assert.equal(sZero.hitText, '0%', '确认 inputTokens>0 且 cacheRead=0 才显示 0%');

  const sMissing = core.computeCacheHitSummary([{ totalTokens: 1500 }]);
  assert.equal(sMissing.hitPct, null);
  assert.equal(sMissing.hitText, '—', '字段缺失或分母为 0 必须显示 —，绝不补成 0%');

  const real7Calls = [
    { callId: 'c1', inputTokens: 31082, cacheReadTokens: 0, outputTokens: 219 },
    { callId: 'c2', inputTokens: 32264, cacheReadTokens: 0, outputTokens: 152 },
    { callId: 'c3', inputTokens: 30625, cacheReadTokens: 0, outputTokens: 58 },
    { callId: 'c4', inputTokens: 2177, cacheReadTokens: 28573, outputTokens: 113 },
    { callId: 'c5', inputTokens: 2231, cacheReadTokens: 28699, outputTokens: 86 },
    { callId: 'c6', inputTokens: 31851, cacheReadTokens: 0, outputTokens: 57, streamingTps: 570 },
    { callId: 'c7', inputTokens: 32209, cacheReadTokens: 0, outputTokens: 57, streamingTps: 518.2 }
  ];
  const sumReal = core.computeCacheHitSummary(real7Calls);
  assert.equal(sumReal.uncachedInput, 162439);
  assert.equal(sumReal.cacheRead, 57272);
  assert.equal(sumReal.totalInput, 219711);
  assert.equal(sumReal.output, 742);
  assert.equal(sumReal.hitPct, 26);

  // 3. 两条独立回复严格尾对齐一对一绑定，且缺时间线时绝不跨轮复用
  const makeTb = () => {
    const row = {
      children: [],
      prepend(n) { n.parentElement = this; this.children.unshift(n); },
      appendChild(n) { n.parentElement = this; this.children.push(n); },
      querySelector(sel) {
        if (sel === '.ag-cm-turn-footer') return this.children.find(c => c.className === 'ag-cm-turn-footer') || null;
        return null;
      }
    };
    return { firstElementChild: row, row, getAttribute: () => null };
  };
  const tb1 = makeTb();
  const tb2 = makeTb();
  const h = harness(session(), {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/78799486-61aa-422e-b0dc-dc61314d4c1d', search: '' }
  });
  h.sandbox.document.querySelectorAll = sel => {
    if (sel && sel.includes('cascade-system-message-toolbar')) return [tb1, tb2];
    if (sel && sel.includes('.ag-cm-turn-footer')) return [tb1.row.children[0], tb2.row.children[0]].filter(Boolean);
    return [];
  };
  try {
    const api = h.sandbox.__AGContextMeter;
    api.setTurnFooterStatsEnabledForTest(true);
    // 只有 1 条记录却有 2 个主区 toolbar 时：仅最后一个 toolbar 挂载，前者绝不复用 turns[0]
    api.setComposerStateForTest({
      sessionCalls: [{ callId: 'quwBa7eRLpW6odAPxqKKsAM', modelLabel: 'Gemini 3.8 Flash', inputTokens: 31851, cacheReadTokens: 0, outputTokens: 57, streamingTps: 570 }],
      sessionStats: { usedTokens: 31908, limitTokens: 1000000, turnCount: 1, stepCount: 1 }
    });
    assert.equal(tb1.row.children.length, 0, 'M > T 时前置回复绝不允许复用 turns[0]');
    assert.equal(tb2.row.children.length, 1);

    // 7 轮时间线就位且视图仅挂载末尾两条 OK 时：从尾部一一对应绑定 Turn 6 和 Turn 7
    const tl = core.groupSessionCallsByTurns(
      [
        { stepIndex: 1, timestamp: 1795280000000 },
        { stepIndex: 4, timestamp: 1795281000000 },
        { stepIndex: 7, timestamp: 1795282000000 },
        { stepIndex: 9, timestamp: 1795283000000 },
        { stepIndex: 11, timestamp: 1795284000000 },
        { stepIndex: 13, timestamp: 1795288200000 },
        { stepIndex: 16, timestamp: 1795305900000 }
      ],
      [
        { callId: 'c1', stepIndex: 2, modelLabel: 'Gemini 3.8 Flash', inputTokens: 31082, cacheReadTokens: 0, outputTokens: 219 },
        { callId: 'c2', stepIndex: 5, modelLabel: 'Gemini 3.8 Flash', inputTokens: 32264, cacheReadTokens: 0, outputTokens: 152 },
        { callId: 'c3', stepIndex: 8, modelLabel: 'Gemini 3.8 Flash', inputTokens: 30625, cacheReadTokens: 0, outputTokens: 58 },
        { callId: 'c4', stepIndex: 10, modelLabel: 'Gemini 3.8 Flash', inputTokens: 2177, cacheReadTokens: 28573, outputTokens: 113 },
        { callId: 'c5', stepIndex: 12, modelLabel: 'Gemini 3.8 Flash', inputTokens: 2231, cacheReadTokens: 28699, outputTokens: 86 },
        { callId: 'quwBa7eRLpW6odAPxqKKsAM', stepIndex: 14, modelLabel: 'Gemini 3.8 Flash', inputTokens: 31851, cacheReadTokens: 0, outputTokens: 57, streamingTps: 570 },
        { callId: 'wTECa8iUMJaA6tkPqLCn4Qk', stepIndex: 17, modelLabel: 'Gemini 3.8 Flash', inputTokens: 32209, cacheReadTokens: 0, outputTokens: 57, streamingTps: 518.2 }
      ],
      { cascadeId: '78799486-61aa-422e-b0dc-dc61314d4c1d' }
    );
    api.setComposerStateForTest({
      sessionCalls: tl.turns.flatMap(t => t.calls || []),
      sessionTimeline: tl,
      sessionStats: { usedTokens: 32266, limitTokens: 1000000, turnCount: 7, stepCount: 17 }
    });
    const footerSnap = api.getTurnFooterStatsForTest();
    assert.equal(footerSnap.items.length, 2);
    assert.equal(footerSnap.items[0].callId, 'quwBa7eRLpW6odAPxqKKsAM');
    assert.equal(footerSnap.items[1].callId, 'wTECa8iUMJaA6tkPqLCn4Qk');
    assert.match(footerSnap.items[0].text, /本次请求.*31\.9K.*Out 57.*0%.*570 tok\/s/);
    assert.match(footerSnap.items[1].text, /本次请求.*32\.2K.*Out 57.*0%.*518 tok\/s/);
  } finally {
    h.sandbox.__AGContextMeter.dispose();
  }
});

test('v0.9.0-beta.1 窄窗下回复尾注优先保留完整 tok/s 速度且缓存命中率与未知区分', async () => {
  const tl = core.groupSessionCallsByTurns(
    [
      { stepIndex: 13, timestamp: 1795288200000 },
      { stepIndex: 16, timestamp: 1795305900000 }
    ],
    [
      { callId: 'quwBa7eRLpW6odAPxqKKsAM', stepIndex: 14, modelLabel: 'Gemini 3.8 Flash', inputTokens: 31851, cacheReadTokens: 0, outputTokens: 57, streamingTps: 570 },
      { callId: 'wTECa8iUMJaA6tkPqLCn4Qk', stepIndex: 17, modelLabel: 'Gemini 3.8 Flash', inputTokens: 32209, cacheReadTokens: 0, outputTokens: 57, streamingTps: 518.2 }
    ],
    { cascadeId: '78799486-61aa-422e-b0dc-dc61314d4c1d' }
  );
  const makeToolbar = (rowW) => {
    const row = {
      clientWidth: rowW,
      children: [],
      prepend(n) { n.parentElement = this; this.children.unshift(n); },
      appendChild(n) { n.parentElement = this; this.children.push(n); },
      querySelector(sel) {
        if (sel === '.ag-cm-turn-footer') return this.children.find(c => c.className === 'ag-cm-turn-footer') || null;
        return null;
      }
    };
    return { firstElementChild: row, clientWidth: rowW, row, getAttribute: () => null };
  };
  const tb1 = makeToolbar(178);
  const tb2 = makeToolbar(178);
  const h = harness(session(), {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/78799486-61aa-422e-b0dc-dc61314d4c1d', search: '' }
  });
  h.sandbox.document.querySelectorAll = sel => {
    if (sel && sel.includes('cascade-system-message-toolbar')) return [tb1, tb2];
    if (sel && sel.includes('.ag-cm-turn-footer')) return [tb1.row.children[0], tb2.row.children[0]].filter(Boolean);
    return [];
  };
  try {
    const api = h.sandbox.__AGContextMeter;
    api.setTurnFooterStatsEnabledForTest(true);
    api.setComposerStateForTest({
      sessionCalls: tl.turns.flatMap(t => t.calls || []),
      sessionTimeline: tl,
      sessionStats: { usedTokens: 32266, limitTokens: 1000000, turnCount: 2, stepCount: 17 }
    });
    const snap178 = api.getTurnFooterStatsForTest();
    assert.equal(snap178.items.length, 2);
    assert.match(snap178.items[0].text, /In 31\.9K.*0%.*570 tok\/s/);
    assert.match(snap178.items[1].text, /In 32\.2K.*0%.*518 tok\/s/);
  } finally {
    h.sandbox.__AGContextMeter.dispose();
  }
});

test('PR #79: 右侧分屏防抢焦点、可编辑控件保留聚焦、点空白关浮层与 aux/page 停靠保持及 Esc 守卫', () => {
  const shadowListeners = new Map();
  const docListeners = new Map();
  const elements = new Map();
  const makeNode = (tagName = 'div', id = '') => {
    const attrs = new Map();
    const classSet = new Set();
    const nodeListeners = new Map();
    if (id) attrs.set('id', id);
    const n = {
      tagName: String(tagName).toUpperCase(),
      style: { setProperty() { }, removeProperty() { }, getPropertyValue() { return ''; } },
      children: [],
      hidden: false,
      disabled: false,
      textContent: '',
      value: '',
      scrollTop: 0,
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); if (v) elements.set(String(v), n); },
      get className() { return Array.from(classSet).join(' '); },
      set className(v) { classSet.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(c => classSet.add(c)); },
      classList: {
        add(c) { classSet.add(c); },
        remove(c) { classSet.delete(c); },
        contains(c) { return classSet.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') n.id = v; },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener(type, fn) {
        if (!nodeListeners.has(type)) nodeListeners.set(type, []);
        nodeListeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!nodeListeners.has(type)) return;
        nodeListeners.set(type, nodeListeners.get(type).filter(x => x !== fn));
      },
      appendChild(c) { if (c) { c.parentElement = this; this.children.push(c); } return c; },
      replaceChildren(...arr) { this.children = [...arr]; },
      querySelectorAll() { return []; },
      querySelector() { return null; },
      getBoundingClientRect() { return { left: 100, top: 100, width: 120, height: 24, right: 220, bottom: 124 }; },
      contains(other) {
        let cur = other;
        while (cur) { if (cur === n) return true; cur = cur.parentElement; }
        return false;
      },
      closest(sel) {
        const selectors = String(sel).split(',').map(s => s.trim().toLowerCase());
        let cur = n;
        while (cur) {
          const t = String(cur.tagName || '').toLowerCase();
          for (const s of selectors) {
            if (s === t) return cur;
            if (s === '[contenteditable]' && cur.getAttribute('contenteditable') != null) return cur;
            if (s.startsWith('#') && cur.id === s.slice(1)) return cur;
          }
          cur = cur.parentElement;
        }
        return null;
      },
      click() { (nodeListeners.get('click') || []).forEach(fn => fn({ target: n })); },
      trigger(t, e) { (nodeListeners.get(t) || []).forEach(fn => fn(e || { target: n })); }
    };
    return n;
  };

  const rightEditor = makeNode('textarea', 'host-right-editor');
  let activeElement = rightEditor;
  let shadowActive = null;
  let focusCalls = [];

  const wrapFocus = (node, label) => {
    node.focus = () => {
      focusCalls.push(label);
      activeElement = node;
    };
    return node;
  };

  let hostNode = makeNode('div', 'ag-context-meter');
  const auxBox = makeNode('div', 'aux-pane');
  auxBox.getBoundingClientRect = () => ({ left: 900, top: 0, width: 320, height: 900, right: 1220, bottom: 900 });
  const shadowObj = {
    get activeElement() { return shadowActive; },
    set innerHTML(_) { },
    getElementById(id) {
      if (!elements.has(id)) {
        const tag = id.includes('input') ? 'input' : (id.includes('select') ? 'select' : 'button');
        const created = makeNode(tag, id);
        if (id === 'panel' || id === 'panel-tokens' || id === 'panel-quota' || id === 'overflow-menu' || id === 'color-picker-popover') {
          created.hidden = true;
        }
        created.remove = () => { };
        created.prepend = (...nodes) => { created.children.unshift(...nodes); };
        created.insertBefore = (c) => { created.appendChild(c); return c; };
        wrapFocus(created, id);
        elements.set(id, created);
      }
      return elements.get(id);
    },
    addEventListener(type, fn) {
      if (!shadowListeners.has(type)) shadowListeners.set(type, []);
      shadowListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      if (!shadowListeners.has(type)) return;
      shadowListeners.set(type, shadowListeners.get(type).filter(x => x !== fn));
    }
  };

  const docMock = {
    documentElement: makeNode('html'),
    body: makeNode('body'),
    hidden: false,
    get activeElement() { return activeElement; },
    getElementById(id) { return id === 'ag-context-meter' ? hostNode : elements.get(id) || null; },
    createElement(tag) {
      const node = makeNode(tag);
      node.remove = () => { };
      node.prepend = (...nodes) => { node.children.unshift(...nodes); };
      node.insertBefore = (c) => { node.appendChild(c); return c; };
      if (String(tag).toLowerCase() === 'div') {
        node.attachShadow = () => {
          hostNode = node;
          return shadowObj;
        };
      }
      return node;
    },
    querySelectorAll() { return []; },
    querySelector(sel) {
      if (sel && sel.includes('data-aux-pane-focus-scope')) return auxBox;
      return null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      if (!docListeners.has(type)) return;
      docListeners.set(type, docListeners.get(type).filter(x => x !== fn));
    },
    dispatchEvent(typeOrEv) {
      const ev = typeof typeOrEv === 'string' ? { type: typeOrEv } : typeOrEv;
      (docListeners.get(ev.type) || []).forEach(fn => fn(ev));
    }
  };
  docMock.body.prepend = (...nodes) => { docMock.body.children.unshift(...nodes); };
  docMock.body.insertBefore = (c) => { docMock.body.appendChild(c); return c; };

  const sandbox = {
    console, Math, Date, JSON, Number, String, Boolean, Array, Object, Set, Map, RegExp, Error, Promise,
    parseInt, parseFloat, isNaN, isFinite,
    setTimeout: () => 0, clearTimeout: () => { }, setInterval: () => 0, clearInterval: () => { },
    requestAnimationFrame: cb => { cb(); return 1; }, cancelAnimationFrame: () => { },
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/split-test', search: '' },
    document: docMock,
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); } },
    __AGContextMeterCore: core,
    ANTIGRAVITY_CONTEXT: { scan: async () => ({ activeConversationId: 'split-test', latest: {}, session: session() }) }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox);

  const api = sandbox.__AGContextMeter;
  try {
    // 1. 聚焦右窗格编辑器后点击额度/上下文/速度/用量与非可编辑按钮：必须 preventDefault + stopPropagation 且不丢焦点
    const dispatchShadowMouse = (type, target) => {
      let prevented = false;
      let stopped = false;
      const ev = {
        target,
        composedPath: () => [target, hostNode],
        preventDefault() { prevented = true; },
        stopPropagation() { stopped = true; }
      };
      (shadowListeners.get(type) || []).forEach(fn => fn(ev));
      return { prevented, stopped, ev };
    };

    for (const id of ['badge-quota', 'badge', 'badge-overflow', 'overflow-speed-btn', 'overflow-requests-btn']) {
      const btn = shadowObj.getElementById(id);
      const rDown = dispatchShadowMouse('mousedown', btn);
      const rPtr = dispatchShadowMouse('pointerdown', btn);
      const rClk = dispatchShadowMouse('click', btn);
      assert.equal(rDown.prevented, true, `${id} mousedown 必须阻止默认聚焦转移`);
      assert.equal(rDown.stopped, true);
      assert.equal(rPtr.stopped, true);
      assert.equal(rClk.stopped, true);
      assert.equal(activeElement, rightEditor, `点击 ${id} 后宿主右分屏焦点必须保持在 rightEditor`);
    }

    // 2. 可编辑控件 (input / textarea / select / option / label / [contenteditable]) 保留默认聚焦但隔离冒泡
    const editableInput = shadowObj.getElementById('ctx-custom-limit-input');
    const editableSelect = makeNode('select', 'ctx-model-select');
    const editableOption = makeNode('option');
    editableOption.parentElement = editableSelect;
    const editableLabel = makeNode('label');
    const editableDiv = makeNode('div');
    editableDiv.setAttribute('contenteditable', 'true');
    for (const ed of [editableInput, editableSelect, editableOption, editableLabel, editableDiv]) {
      const rEd = dispatchShadowMouse('mousedown', ed);
      assert.equal(rEd.prevented, false, `${ed.tagName} 必须保留原生聚焦与下拉/输入能力`);
      assert.equal(rEd.stopped, true);
    }

    // 3. 插件内部点击非触发空白区域应关闭 overflow-menu
    const om = shadowObj.getElementById('overflow-menu');
    om.hidden = false;
    const emptyDiv = makeNode('div');
    dispatchShadowMouse('click', emptyDiv);
    assert.equal(om.hidden, true, '点击插件内部空白应关闭溢出菜单');

    // 4. 在宿主右窗格按 Esc（焦点不在插件内）应关闭浮层且绝不调用任何 *.focus() 抢走焦点
    om.hidden = false;
    focusCalls = [];
    docMock.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(om.hidden, true);
    assert.equal(focusCalls.length, 0, '焦点不在插件内时 Esc 禁止抢回插件按钮');
    assert.equal(activeElement, rightEditor);

    // 5. 当焦点在插件内按 Esc 才归还聚焦到触发器
    activeElement = hostNode;
    shadowActive = om;
    om.hidden = false;
    focusCalls = [];
    docMock.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(om.hidden, true);
    assert.ok(focusCalls.length > 0, '焦点在插件内按 Esc 应归还聚焦到对应触发器');
  } finally {
    api.dispose();
  }
});

test('v0.9.0-beta.1: Customizations/插件市场/详情子页(含搜索框)全面避让所有弹窗浮层与辅助栏，返回聊天后恢复', async () => {
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  const docListeners = new Map();
  let mode = 'chat'; // 'chat' | 'customizations' | 'plugin_detail'
  const capturedObserverCbs = [];
  const scheduledTimers = [];

  const mkEl = () => {
    const attrs = new Map();
    const el = {
      style: { display: '', opacity: '', pointerEvents: '', setProperty() { }, removeProperty() { }, getPropertyValue() { return ''; } },
      children: [], hidden: false, textContent: '',
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); if (v) docElements.set(String(v), el); },
      get className() { return attrs.get('class') || ''; },
      set className(v) { attrs.set('class', String(v || '')); },
      classList: {
        add(c) { const a = (attrs.get('class') || '').split(/\s+/).filter(Boolean); if (!a.includes(c)) a.push(c); attrs.set('class', a.join(' ')); },
        remove(c) { attrs.set('class', (attrs.get('class') || '').split(/\s+/).filter(x => x !== c).join(' ')); },
        contains(c) { return (attrs.get('class') || '').split(/\s+/).includes(c); },
        toggle(c, f) { const h = this.contains(c); const w = f !== undefined ? Boolean(f) : !h; if (w) this.add(c); else this.remove(c); return w; }
      },
      addEventListener(t, fn) { if (!listeners.has(el)) listeners.set(el, new Map()); listeners.get(el).set(t, fn); },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id' && v) docElements.set(String(v), el); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      remove() { },
      appendChild(x) { if (x) { x.parentElement = el; el.children.push(x); } },
      contains(t) { return t === el || el.children.some(c => c?.contains?.(t)); },
      closest() { return null; },
      querySelectorAll() { return []; },
      replaceChildren() { el.children = []; },
      click() { listeners.get(el)?.get('click')?.(); },
      getBoundingClientRect() { return { left: 100, top: 100, width: 300, height: 400, right: 400, bottom: 500 }; },
      trigger(t, ev = {}) { listeners.get(el)?.get(t)?.(ev); }
    };
    return el;
  };

  const host = mkEl();
  host.isConnected = true;
  host.attachShadow = () => ({
    set innerHTML(_) { },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, mkEl());
      return elements.get(id);
    }
  });
  const searchTextboxNode = { tagName: 'INPUT', type: 'text', getAttribute: k => (k === 'placeholder' ? 'Search plugins...' : (k === 'role' ? 'textbox' : null)), closest: () => null, getBoundingClientRect: () => ({ width: 200, height: 32 }) };
  const chatComposerNode = { tagName: 'DIV', isContentEditable: true, getAttribute: () => null, closest: () => null, getBoundingClientRect: () => ({ width: 500, height: 80 }) };
  const customHeadingNode = { textContent: 'Customizations', closest: () => null };
  const sideNavCustomLink = { tagName: 'A', textContent: '自定义扩展', getAttribute: k => (k === 'href' ? '/customizations' : null), closest: sel => (sel && sel.includes('nav') ? {} : null) };
  const sideAuxPluginItem = { textContent: '插件', closest: sel => (sel && sel.includes('data-side-panel-open') ? {} : null) };
  const convToolbarNode = { getAttribute: k => (k === 'data-testid' ? 'cascade-system-message-toolbar' : null), closest: () => null };
  const backBtnNode = { getAttribute: k => k === 'aria-label' ? 'Back' : null, closest: sel => (mode === 'archived_chat' && sel && sel.includes('nav') ? {} : null) };
  const installBtnNode = { textContent: 'Install', closest: () => null };
  const auxContainer = mkEl();
  auxContainer.insertBefore = (n) => { auxContainer.children.unshift(n); n.parentElement = auxContainer; };

  let first = true;
  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111', hash: '' },
    document: {
      body: mkEl(), head: mkEl(), documentElement: mkEl(), hidden: false,
      createElement() { if (first) { first = false; return host; } return mkEl(); },
      getElementById: id => docElements.get(id) || null,
      querySelector(sel) {
        if (!sel) return null;
        if (sel.includes('aux-pane') || sel.includes('side-panel-focus-scope')) return auxContainer;
        if ((mode === 'plugin_detail' || mode === 'archived_chat') && sel.includes('Back')) return backBtnNode;
        if (mode === 'archived_chat' && sel.includes('cascade-system-message-toolbar')) return convToolbarNode;
        if (mode === 'chat' && sel.includes('[contenteditable="true"]')) return chatComposerNode;
        return null;
      },
      querySelectorAll(sel) {
        if (!sel) return [];
        if (sel.includes('role="textbox"')) return mode === 'chat' ? [chatComposerNode] : [searchTextboxNode];
        if (sel.includes('role="heading"')) {
          if (mode === 'customizations') return [customHeadingNode];
          if (mode === 'archived_chat') return [sideNavCustomLink, sideAuxPluginItem];
          return [];
        }
        if (mode === 'plugin_detail' && sel === 'button, [role="button"]') return [installBtnNode];
        return [];
      },
      addEventListener(t, fn) { if (!docListeners.has(t)) docListeners.set(t, new Set()); docListeners.get(t).add(fn); },
      removeEventListener(t, fn) { docListeners.get(t)?.delete(fn); },
      dispatchEvent(ev) { for (const fn of (docListeners.get(ev?.type || ev) || [])) fn(ev); }
    },
    window: { __APP_CONFIG__: { csrfToken: 'test' }, contextMeterAPI: { scan: async () => ({ ok: true, data: { session: session(), scannedAt: Date.now() } }) } },
    __AGContextMeterCore: core,
    AbortController, Date,
    MutationObserver: function (cb) { capturedObserverCbs.push(cb); return { observe() { }, disconnect() { } }; },
    setTimeout(fn, ms) { scheduledTimers.push({ fn, ms }); return scheduledTimers.length; },
    clearTimeout() { }, setInterval: () => 1, clearInterval() { },
    fetch: async () => response({ usage: { inputTokens: 1000 } })
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  let timerCursor = 0;
  const flushScheduledTimers = () => {
    while (timerCursor < scheduledTimers.length) {
      const t = scheduledTimers[timerCursor++];
      try { t?.fn?.(); } catch { }
    }
  };
  try {
    await new Promise(r => setImmediate(r));
    flushScheduledTimers();
    const api = sandbox.__AGContextMeter;
    elements.get('badge').click();
    assert.equal(elements.get('panel').hidden, false);

    // 切入 Customizations 页面（含搜索框）-> 自动全面避让且阻止一切弹窗/菜单打开
    mode = 'customizations';
    capturedObserverCbs.forEach(cb => { try { cb([{ type: 'childList', addedNodes: [{}] }]); } catch { } });
    flushScheduledTimers();

    assert.equal(host.getAttribute('data-marketplace-active'), 'true');
    assert.equal(elements.get('panel').hidden, true);
    elements.get('badge-overflow').click();
    assert.equal(elements.get('overflow-menu').hidden, true, '自定义扩展页点击溢出口禁止弹出 picker 菜单');
    elements.get('badge').trigger('mouseenter');
    assert.equal(elements.get('overflow-menu').hidden, true, '自定义扩展页悬停顶栏禁止弹出 picker 菜单');
    assert.equal(elements.get('context-tooltip').getAttribute('data-visible'), 'false');

    // 切入插件详情子页 (只有 Back + Install 按钮，无 Heading) -> 依然持续避让
    mode = 'plugin_detail';
    capturedObserverCbs.forEach(cb => { try { cb([{ type: 'childList', addedNodes: [{}] }]); } catch { } });
    flushScheduledTimers();
    assert.equal(host.getAttribute('data-marketplace-active'), 'true');
    elements.get('badge-overflow').click();
    assert.equal(elements.get('overflow-menu').hidden, true);

    // 切入已归档历史会话 (/c/... 无输入框，但左侧栏含「自定义扩展」链接与全局 Back 箭头、右侧含「插件」字样) -> 不得误触发避让
    mode = 'archived_chat';
    sandbox.location.pathname = '/c/1602135e-da38-4837-a3bc-3e993d35efab';
    capturedObserverCbs.forEach(cb => { try { cb([{ type: 'childList', addedNodes: [{}] }]); } catch { } });
    flushScheduledTimers();
    assert.equal(host.getAttribute('data-marketplace-active'), null, '已归档历史会话不得被左侧导航/全局后退误判为自定义扩展');
    elements.get('badge').click();
    assert.equal(elements.get('panel').hidden, false, '已归档历史会话中点击上下文入口应能正常打开面板');
    elements.get('badge').click();
    assert.equal(elements.get('panel').hidden, true, '再次点击上下文入口应正常收起面板');

    // 返回普通对话页 -> 自动恢复正常响应
    mode = 'chat';
    capturedObserverCbs.forEach(cb => { try { cb([{ type: 'childList', addedNodes: [{}] }]); } catch { } });
    flushScheduledTimers();
    assert.equal(host.getAttribute('data-marketplace-active'), null);
    elements.get('badge').click();
    assert.equal(elements.get('panel').hidden, false, '退出返回聊天页面后应恢复正常打开面板');
  } finally {
    sandbox.__AGContextMeter.dispose();
  }
});



function openSpeedTrend() {
  const h = harness();
  const doc = h.sandbox.document;
  doc.createElementNS = (_ns, tag) => Object.assign(doc.createElement(tag), { tagName: tag });
  const api = h.sandbox.__AGContextMeter;
  api.switchContextTabForTest('speed');
  return { h, api, svg: h.elements.get('speed-line-svg') };
}



test('Phase 2C (PR #102 & Issue #106): 无独立菜单栏/macOS隐藏标题栏注入空白拖区且全屏径向宿主保持0x0无全屏no-drag', async () => {
  const h = harness();
  try {
    if (!h.sandbox.document.head) h.sandbox.document.head = h.sandbox.document.createElement();
    const api = h.sandbox.__AGContextMeter;

    // Windows 顶栏 WCO / 无独立菜单栏时声明 @container/titlebar -webkit-app-region: drag，交互按钮保持 no-drag
    h.sandbox.navigator = { platform: 'Win32' };
    h.sandbox.window.innerWidth = 1280;
    h.sandbox.window.outerWidth = 1280;
    const tb = h.sandbox.document.createElement();
    tb.getBoundingClientRect = () => ({ top: 0, left: 0, right: 1280, bottom: 40, width: 1280, height: 40 });
    h.sandbox.document.querySelector = sel => (sel.includes('@container/titlebar') ? tb : null);
    api.syncWindowControlsOverlayForTest();
    const fixEl = h.sandbox.document.getElementById('ag-topbar-host-fix');
    assert.ok(fixEl);
    assert.match(fixEl.textContent, /\[class\*="@container\/titlebar"\][\s\S]*-webkit-app-region:\s*drag;/);
    assert.match(fixEl.textContent, /#ag-context-meter:not\(\[hidden\]\):not\(\[data-collapsed-hidden="true"\]\),\s*#ag-context-meter:not\(\[hidden\]\):not\(\[data-collapsed-hidden="true"\]\) \*:not\(\[hidden\]\) \{ -webkit-app-region: no-drag !important;/);

    // 3. macOS 隐藏标题栏（computeWindowControlsWidth 为 0）仍补齐空白拖动区
    h.sandbox.navigator = { platform: 'MacIntel' };
    api.syncWindowControlsOverlayForTest();
    assert.match(fixEl.textContent, /-webkit-app-region:\s*drag;/);
  } finally {
    h.sandbox.__AGContextMeter.dispose();
  }
});
