'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const core = require('./meter-core');
const {
  classifyRequestError,
  summarize,
  summarizeTurnTiming,
  evaluateSessionRuntimeStatus,
  sanitizeErrorDiagnostic,
  ERROR_CLASSIFICATION_KINDS,
  RUNTIME_STALL_THRESHOLDS
} = core;

const rendererSource = fs.readFileSync(path.join(__dirname, 'meter-renderer.js'), 'utf8');

function makeRendererHarness(cascadeModelConfigs = []) {
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  const makeEl = () => {
    const attrs = new Map();
    const props = new Map();
    const el = {
      style: {
        display: '',
        opacity: '',
        color: '',
        width: '',
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [],
      hidden: false,
      textContent: '',
      title: '',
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
        contains(c) { return (attrs.get('class') || '').split(/\s+/).includes(c); }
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
      removeAttribute(k) { attrs.delete(k); },
      remove() { },
      appendChild(x) { if (x) { x.parentElement = this; this.children.push(x); } },
      querySelectorAll() { return []; },
      replaceChildren(...nodes) { this.children = nodes.filter(Boolean); },
      click() { listeners.get(el)?.get('click')?.(); },
      getBoundingClientRect() { return { left: 100, top: 100, width: 10, height: 10, right: 110, bottom: 110 }; },
      trigger(type, ev = {}) { listeners.get(el)?.get(type)?.(ev); }
    };
    return el;
  };
  const host = makeEl();
  host.attachShadow = () => ({
    set innerHTML(_v) { },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeEl());
      return elements.get(id);
    }
  });
  const pending = [];
  const scans = [];
  const timers = [];
  let fetchCount = 0;
  let first = true;
  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111' },
    document: {
      createElement: () => { if (first) { first = false; return host; } return makeEl(); },
      getElementById: id => docElements.get(id) || null,
      documentElement: { appendChild() { } },
      addEventListener() { },
      removeEventListener() { },
      hidden: false
    },
    window: {
      __APP_CONFIG__: { csrfToken: 'test-csrf' },
      contextMeterAPI: {
        scan: id => new Promise(resolve => scans.push({ id, resolve }))
      }
    },
    __AGContextMeterCore: core,
    AbortController,
    Date,
    setTimeout: () => 1,
    clearTimeout() { },
    setInterval(cb) { timers.push(cb); return timers.length; },
    clearInterval() { },
    fetch(url, options) {
      fetchCount++;
      return new Promise(resolve => pending.push({ url, options, resolve }));
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(rendererSource, sandbox);
  const scanSession = {
    groups: Object.fromEntries(['user', 'assistant', 'thinking', 'tools', 'summaries', 'system', 'definitions'].map(k => [k, core.empty()])),
    total: { chars: 120, low: 20, high: 60 },
    attachmentTotal: core.empty(),
    attachments: [],
    unknownFiles: 0,
    steps: 4,
    userMessages: 2,
    assistantMessages: 2
  };
  return {
    sandbox,
    api: sandbox.__AGContextMeter,
    elements,
    pending,
    scans,
    getFetchCount: () => fetchCount,
    flush: () => new Promise(resolve => setImmediate(resolve)),
    finishScan(i = 0, extra = {}) {
      scans[i].resolve({
        ok: true,
        data: {
          session: scanSession,
          scannedAt: Date.now(),
          cascadeModelConfigs,
          latest: null,
          ...extra
        }
      });
    }
  };
}

// ============================================================================
// 1. 429 与错误精准 6 级分型（解决 G06 误判）
// ============================================================================

test('T4-1: 额度剩余 85% 收到 429 / RESOURCE_EXHAUSTED 必须判为 rate_limited_temp 而非 quota_exhausted', () => {
  const nowMs = Date.parse('2026-12-25T07:00:00Z');
  const cascadeModelConfigs = [
    {
      modelId: 'gemini-4-neon-high',
      label: 'Gemini 4 Neon (High)',
      quotaInfo: { remainingFraction: 0.85, resetTime: '2026-12-25T12:00:00Z' }
    }
  ];

  // 1) 通用 RESOURCE_EXHAUSTED (code 429) + 额度 85% + Retry-After 头
  const res1 = classifyRequestError(
    {
      error: 'rpc error: code = ResourceExhausted desc = RESOURCE_EXHAUSTED (code 429)',
      httpStatus: 429,
      headers: { 'Retry-After': '45' }
    },
    { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs, nowMs }
  );
  assert.equal(res1.kind, ERROR_CLASSIFICATION_KINDS.RATE_LIMITED_TEMP);
  assert.notEqual(res1.kind, 'quota_exhausted');
  assert.equal(res1.badgeText, '临时限流');
  assert.equal(res1.httpStatus, 429);
  assert.equal(res1.retryAfterSec, 45);
  assert.equal(res1.remainingFraction, 0.85);
  assert.ok(res1.nextRetryAt);
  assert.ok(res1.nextRetryText);
  assert.match(res1.detail, /临时限流\/并发排队，非额度耗尽/);
  assert.match(res1.detail, /85%/);
  assert.match(res1.detail, /45/);

  // 2) 即便错误文案含宽泛 "Quota exceeded"，只要额度快照明确剩余 85% 且无官方长期重置时间，仍判为 rate_limited_temp
  const res2 = classifyRequestError(
    'HTTP 429 RESOURCE_EXHAUSTED: Quota exceeded for requests per minute',
    { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs, nowMs }
  );
  assert.equal(res2.kind, 'rate_limited_temp');
  assert.match(res2.detail, /非额度耗尽/);

  // 3) 通用 RESOURCE_EXHAUSTED (code 429) 既无 0% 快照也无官方重置时间 -> 判为 rate_limited_temp（不再无条件误判额度耗尽）
  const res3 = classifyRequestError(
    'rpc error: code = ResourceExhausted desc = RESOURCE_EXHAUSTED (code 429)',
    { currentModel: 'Gemini 4 Neon (High)', nowMs }
  );
  assert.equal(res3.kind, 'rate_limited_temp');
  assert.match(res3.detail, /临时限流\/并发排队，非额度耗尽/);

  // 4) 通过 summarize() 透传额度快照同样输出 rate_limited_temp
  const sum = summarize({
    chatModel: {
      modelDisplayName: 'Gemini 4 Neon (High)',
      usage: { inputTokens: 12000 },
      chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } },
      retryInfos: [{ error: 'HTTP 429 RESOURCE_EXHAUSTED: retry after 30s' }]
    }
  }, { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs, nowMs });
  assert.equal(sum.status, 'rate_limited_temp');
  assert.equal(sum.errorClassification.kind, 'rate_limited_temp');
  assert.equal(sum.errorClassification.retryAfterSec, 30);
});

test('T4-2: 额度 0% 收到 429 或官方明确返回额度耗尽重置时间 -> 判为 quota_exhausted', () => {
  const nowMs = Date.parse('2026-12-25T07:00:00Z');
  const zeroConfigs = [
    {
      modelId: 'gemini-4-neon-high',
      label: 'Gemini 4 Neon (High)',
      quotaInfo: { remainingFraction: 0, resetTime: '2026-12-25T12:00:00Z' }
    }
  ];

  // 1) 额度快照明确 0% + HTTP 429
  const resZero = classifyRequestError(
    'HTTP 429 RESOURCE_EXHAUSTED (code 429)',
    { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs: zeroConfigs, nowMs }
  );
  assert.equal(resZero.kind, 'quota_exhausted');
  assert.equal(resZero.badgeText, '额度耗尽');
  assert.equal(resZero.remainingFraction, 0);
  assert.equal(resZero.resetTime, '2026-12-25T12:00:00Z');
  assert.ok(resZero.resetTimeZh);
  assert.match(resZero.detail, /额度已用尽/);

  // 2) 无快照但官方错误原文明确返回额度耗尽重置时间（相对时长 >= 10m）
  const resOfficialRel = classifyRequestError(
    'You have exhausted your capacity on this model. Your quota will reset after 4h59m.',
    { currentModel: 'Gemini 4 Neon (High)', nowMs }
  );
  assert.equal(resOfficialRel.kind, 'quota_exhausted');
  assert.equal(resOfficialRel.subKind, 'quota_official_reset');
  assert.ok(resOfficialRel.resetTime);
  assert.ok(resOfficialRel.resetTimeZh);

  // 3) 官方错误原文带 ISO 长期重置时间戳
  const resOfficialIso = classifyRequestError(
    'HTTP 429 RESOURCE_EXHAUSTED: Quota exhausted, resets at 2026-12-26T00:00:00Z',
    { currentModel: 'Gemini 4 Neon (High)', nowMs }
  );
  assert.equal(resOfficialIso.kind, 'quota_exhausted');
  assert.equal(resOfficialIso.resetTime, '2026-12-26T00:00:00Z');
});

test('T4-3: 300s stream idle timeout 与无首字节超时 -> 判为 upstream_stall_timeout 且不武断归咎本地代理', () => {
  const zeroConfigs = [
    {
      modelId: 'gemini-4-neon-high',
      label: 'Gemini 4 Neon (High)',
      quotaInfo: { remainingFraction: 0, resetTime: '2026-12-25T12:00:00Z' }
    }
  ];

  const cases = [
    'request failed: stream idle timeout (5m0s): context deadline exceeded',
    'stream idle timeout after 300s with no first byte',
    'Post "https://daily-cloudcode-pa.googleapis.com/v1internal:streamGenerateContent": context deadline exceeded',
    'HTTP 504 Gateway Timeout: upstream request timeout'
  ];

  for (const msg of cases) {
    const res = classifyRequestError(msg, { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs: zeroConfigs });
    assert.equal(res.kind, 'upstream_stall_timeout', msg);
    assert.equal(res.badgeText, '上游超时', msg);
    assert.match(res.detail, /并非必然本地代理故障/, msg);
    assert.doesNotMatch(res.detail, /请检查本地网络代理/, msg);
    assert.doesNotMatch(res.diagnostic, /https:\/\/daily-cloudcode-pa/, msg);
  }

  const sum = summarize({
    chatModel: {
      modelDisplayName: 'Gemini 4 Neon (High)',
      retryInfos: [{ error: 'request failed: stream idle timeout (5m0s): context deadline exceeded' }]
    }
  }, { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs: zeroConfigs });
  assert.equal(sum.exceeded, false);
  assert.equal(sum.network, false);
  assert.equal(sum.upstreamTimeout, true);
  assert.equal(sum.status, 'upstream_stall_timeout');
});

test('T4-4: 401/403 凭据或权限失效 -> auth_error；真实上下文超限 -> context_overflow；证据不足 -> network_or_unknown', () => {
  const zeroConfigs = [
    {
      modelId: 'gemini-4-neon-high',
      label: 'Gemini 4 Neon (High)',
      quotaInfo: { remainingFraction: 0 }
    }
  ];

  // 401 / 403 优先于 0% 额度快照
  const auth401 = classifyRequestError('HTTP 401 Unauthorized: credentials expired', { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs: zeroConfigs });
  assert.equal(auth401.kind, 'auth_error');
  assert.equal(auth401.httpStatus, 401);
  assert.equal(auth401.badgeText, '认证');

  const auth403 = classifyRequestError({ error: 'PERMISSION_DENIED: access denied', httpStatus: 403 }, { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs: zeroConfigs });
  assert.equal(auth403.kind, 'auth_error');
  assert.equal(auth403.httpStatus, 403);

  // 真实上下文超限
  const overflow = classifyRequestError('The input token count exceeds the maximum number of tokens allowed 1048576.');
  assert.equal(overflow.kind, 'context_overflow');
  assert.equal(overflow.serviceLimit, 1048576);
  assert.equal(overflow.badgeText, '超限');

  // 证据不足 -> network_or_unknown (原因待确认) 且脱敏
  const unknown = classifyRequestError('Post "https://api.internal.test/v1?key=AIzaSyAbCdEfGhIjKlMnOpQrStUv": Bearer secret_tok_987654321 unexpected status 500');
  assert.equal(unknown.kind, 'network_or_unknown');
  assert.equal(unknown.subKind, 'unknown');
  assert.equal(unknown.title, '原因待确认');
  assert.equal(unknown.badgeText, '待确认');
  assert.doesNotMatch(unknown.diagnostic, /https:\/\/api\.internal/);
  assert.doesNotMatch(unknown.diagnostic, /AIzaSy/);
  assert.doesNotMatch(unknown.diagnostic, /secret_tok_987654321/);
  assert.match(unknown.diagnostic, /<API>/);
  assert.match(unknown.diagnostic, /<REDACTED>/);

  // 明确连接错误 -> network_or_unknown (subKind = network)
  const eof = classifyRequestError('request failed: Post "https://daily-cloudcode-pa.googleapis.com/v1": EOF');
  assert.equal(eof.kind, 'network_or_unknown');
  assert.equal(eof.subKind, 'network');
  assert.equal(sanitizeErrorDiagnostic('api_key=sk-abcdefghijklmnop'), 'api_key=<REDACTED>');
});

// ============================================================================
// 2. 分阶段耗时与疑似卡死监测（解决 G17）
// ============================================================================

test('T4-5: evaluateSessionRuntimeStatus 细分 5 阶段与疑似卡死阈值转换（绝不自动重试/强杀/切模型）', () => {
  assert.equal(RUNTIME_STALL_THRESHOLDS.firstTokenSec, 90);
  assert.equal(RUNTIME_STALL_THRESHOLDS.streamIdleSec, 60);

  // 1) waiting_first_token (< 60s running, 60..89s slow, >= 90s suspected_stall)
  const w15 = evaluateSessionRuntimeStatus({ isWaitingFirstToken: true, firstTokenWaitSec: 15 });
  assert.equal(w15.state, 'running');
  assert.equal(w15.phase, 'waiting_first_token');
  assert.equal(w15.label, '已等待首字 15s');
  assert.equal(w15.isSuspectedStall, false);
  assert.equal(w15.autoAction, 'none');

  const w72 = evaluateSessionRuntimeStatus({ isWaitingFirstToken: true, firstTokenWaitSec: 72 });
  assert.equal(w72.state, 'slow');
  assert.equal(w72.phase, 'waiting_first_token');
  assert.equal(w72.label, '已等待首字 72s');
  assert.equal(w72.isSuspectedStall, false);

  const w89 = evaluateSessionRuntimeStatus({ isWaitingFirstToken: true, firstTokenWaitSec: 89 });
  assert.equal(w89.phase, 'waiting_first_token');
  assert.equal(w89.isSuspectedStall, false);

  const w90 = evaluateSessionRuntimeStatus({ isWaitingFirstToken: true, firstTokenWaitSec: 90 });
  assert.equal(w90.state, 'slow');
  assert.equal(w90.phase, 'suspected_stall');
  assert.equal(w90.stallReason, 'first_token_timeout');
  assert.equal(w90.isSuspectedStall, true);
  assert.equal(w90.autoAction, 'none');
  assert.match(w90.label, /疑似卡死.*90s/);
  assert.match(w90.detail, /不会自动重试、强杀或切换模型/);
  assert.ok(w90.suggestion && w90.suggestion.length > 0);

  // 2) streaming (< 60s idle -> streaming, >= 60s idle -> suspected_stall)
  const sActive = evaluateSessionRuntimeStatus({ isStreaming: true, streamElapsedSec: 18, streamIdleSec: 12 });
  assert.equal(sActive.state, 'running');
  assert.equal(sActive.phase, 'streaming');
  assert.equal(sActive.label, '流式生成中');
  assert.equal(sActive.isSuspectedStall, false);

  const s59 = evaluateSessionRuntimeStatus({ isStreaming: true, streamIdleSec: 59 });
  assert.equal(s59.phase, 'streaming');
  assert.equal(s59.isSuspectedStall, false);

  const s60 = evaluateSessionRuntimeStatus({ isStreaming: true, streamIdleSec: 60 });
  assert.equal(s60.state, 'slow');
  assert.equal(s60.phase, 'suspected_stall');
  assert.equal(s60.stallReason, 'stream_idle');
  assert.equal(s60.isSuspectedStall, true);
  assert.equal(s60.autoAction, 'none');
  assert.match(s60.label, /疑似卡死.*60s/);
  assert.match(s60.detail, /不会自动重试、强杀或切换模型/);
  assert.ok(s60.suggestion);

  // 3) tool_running：即便运行 150s 也不误判为卡死
  const toolRun = evaluateSessionRuntimeStatus({ isToolRunning: true, activeToolName: 'run_command', toolElapsedSec: 150 });
  assert.equal(toolRun.state, 'running');
  assert.equal(toolRun.phase, 'tool_running');
  assert.equal(toolRun.label, '工具执行中');
  assert.equal(toolRun.isSuspectedStall, false);
  assert.equal(toolRun.autoAction, 'none');
  assert.match(toolRun.detail, /run_command/);
  assert.match(toolRun.detail, /150s/);

  // 4) waiting_approval：等待审批期间绝不误判卡死
  const approval = evaluateSessionRuntimeStatus({ isWaitingApproval: true, approvalWaitSec: 210 });
  assert.equal(approval.state, 'running');
  assert.equal(approval.phase, 'waiting_approval');
  assert.equal(approval.label, '等待审批');
  assert.equal(approval.isSuspectedStall, false);
  assert.equal(approval.autoAction, 'none');
  assert.match(approval.detail, /审批/);

  // 5) 联动 summarizeTurnTiming 检测工具执行与等待审批
  const baseMs = Date.parse('2026-12-25T07:00:00Z');
  const timingApproval = summarizeTurnTiming({
    steps: [
      { userInput: { userResponse: 'run build' }, metadata: { createdAt: '2026-12-25T07:00:00Z' } },
      { status: 'CORTEX_STEP_STATUS_WAITING_FOR_USER', metadata: { createdAt: '2026-12-25T07:00:05Z', toolCall: { name: 'run_command' } } }
    ],
    cascadeStatus: 'CASCADE_RUN_STATUS_WAITING_FOR_USER',
    nowMs: baseMs + 40_000
  });
  assert.equal(timingApproval.isWaitingApproval, true);
  const rtFromTiming = evaluateSessionRuntimeStatus({ turnTiming: timingApproval, cascadeStatus: 'CASCADE_RUN_STATUS_WAITING_FOR_USER' });
  assert.equal(rtFromTiming.phase, 'waiting_approval');
  assert.equal(rtFromTiming.isSuspectedStall, false);

  // 6) 英文模式不含中文
  const w90En = evaluateSessionRuntimeStatus({ isWaitingFirstToken: true, firstTokenWaitSec: 95 }, 'en');
  assert.equal(w90En.phase, 'suspected_stall');
  assert.doesNotMatch(`${w90En.label} ${w90En.detail} ${w90En.suggestion}`, /[\u4e00-\u9fff]/);
});

// ============================================================================
// 3. 极薄 UI 接入端到端验证（零多余弹窗、精准标签、下次可重试时间、温和卡死提示）
// ============================================================================

test('T4-6: 极薄 UI 接入展示 429 临时限流（含下次可重试时间）、上游超时与温和卡死提示且零自动重试', async () => {
  const cascadeModelConfigs = [
    {
      modelId: 'gemini-4-neon-high',
      label: 'Gemini 4 Neon (High)',
      quotaInfo: { remainingFraction: 0.85, resetTime: '2026-12-25T12:00:00Z' }
    }
  ];
  const h = makeRendererHarness(cascadeModelConfigs);
  try {
    h.finishScan();
    // 1) 正常完成请求时诊断条隐藏（零噪音）
    h.pending[0].resolve({
      ok: true,
      json: async () => ({
        generatorMetadata: [{
          chatModel: {
            modelDisplayName: 'Gemini 4 Neon (High)',
            usage: { inputTokens: 15000, outputTokens: 300 },
            chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } }
          }
        }]
      })
    });
    await h.flush();
    assert.equal(h.api.getRuntimeDiagnosticsStateForTest().hidden, true);

    // 2) 额度剩余 85% 收到 429（带 Retry-After 30s）-> 展示「临时限流」与下次可重试时间，不误判额度耗尽
    const rateSummary = summarize({
      chatModel: {
        modelDisplayName: 'Gemini 4 Neon (High)',
        usage: { inputTokens: 15000 },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } },
        retryInfos: [{ error: 'HTTP 429 RESOURCE_EXHAUSTED: Retry-After: 30s' }]
      }
    }, { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs });
    h.api.setContextLatestForTest(rateSummary, cascadeModelConfigs);

    assert.equal(h.elements.get('badge-pct-val').textContent, '临时限流');
    const rateUi = h.api.getRuntimeDiagnosticsStateForTest();
    assert.equal(rateUi.hidden, false);
    assert.equal(rateUi.tone, 'warn');
    assert.equal(rateUi.kind, 'rate_limited_temp');
    assert.equal(rateUi.badgeText, '临时限流');
    assert.equal(rateUi.retryHidden, false);
    assert.match(rateUi.retryText, /下次可重试/);
    assert.match(rateUi.detailText, /非额度耗尽/);
    assert.match(rateUi.detailText, /85%/);

    // 3) 上游 300s stream idle timeout -> 展示「上游超时」，不武断归咎本地代理
    const timeoutSummary = summarize({
      chatModel: {
        modelDisplayName: 'Gemini 4 Neon (High)',
        usage: { inputTokens: 15000 },
        chatStartMetadata: { contextWindowMetadata: { maxContextTokens: 256000 } },
        retryInfos: [{ error: 'request failed: stream idle timeout (5m0s): context deadline exceeded' }]
      }
    }, { currentModel: 'Gemini 4 Neon (High)', cascadeModelConfigs });
    h.api.setContextLatestForTest(timeoutSummary, cascadeModelConfigs);

    const timeoutUi = h.api.getRuntimeDiagnosticsStateForTest();
    assert.equal(timeoutUi.hidden, false);
    assert.equal(timeoutUi.tone, 'warn');
    assert.equal(timeoutUi.kind, 'upstream_stall_timeout');
    assert.equal(timeoutUi.badgeText, '上游超时');
    assert.match(timeoutUi.detailText, /并非必然本地代理故障/);
    assert.doesNotMatch(timeoutUi.detailText, /请检查本地网络代理/);

    // 4) 疑似卡死阶段（等待首字 95s）：温和提示且不发起任何自动 fetch 重试
    const fetchBeforeStall = h.getFetchCount();
    h.api.setContextLatestForTest({
      actual: 15000,
      used: 15000,
      budget: 256000,
      percent: 5.86,
      model: 'Gemini 4 Neon (High)',
      status: 'reported',
      error: '',
      errorClassification: { kind: 'none' }
    }, cascadeModelConfigs);
    h.api.setRuntimeStatusInputForTest({ isWaitingFirstToken: true, firstTokenWaitSec: 95 });

    const stallUi = h.api.getRuntimeDiagnosticsStateForTest();
    assert.equal(stallUi.hidden, false);
    assert.equal(stallUi.tone, 'warn');
    assert.equal(stallUi.phase, 'suspected_stall');
    assert.equal(stallUi.badgeText, '疑似卡死');
    assert.match(stallUi.titleText, /95s/);
    assert.match(stallUi.detailText, /不会自动重试、强杀或切换模型/);
    assert.equal(stallUi.hintHidden, false);
    assert.equal(stallUi.speedRuntimePhase, 'suspected_stall');
    assert.match(stallUi.speedTitle, /疑似卡死/);
    assert.equal(h.getFetchCount(), fetchBeforeStall, '疑似卡死提示绝不能触发自动重试 fetch');

    // 4) 工具执行与等待审批阶段正常显示，恢复 idle 后隐藏
    h.api.setRuntimeStatusInputForTest({ isToolRunning: true, activeToolName: 'run_command', toolElapsedSec: 22 });
    const toolUi = h.api.getRuntimeDiagnosticsStateForTest();
    assert.equal(toolUi.hidden, false);
    assert.equal(toolUi.tone, 'info');
    assert.equal(toolUi.phase, 'tool_running');
    assert.equal(toolUi.badgeText, '工具执行中');

    h.api.setRuntimeStatusInputForTest({ isWaitingApproval: true, approvalWaitSec: 10 });
    const approvalUi = h.api.getRuntimeDiagnosticsStateForTest();
    assert.equal(approvalUi.hidden, false);
    assert.equal(approvalUi.phase, 'waiting_approval');
    assert.equal(approvalUi.badgeText, '等待审批');

    h.api.setRuntimeStatusInputForTest({});
    assert.equal(h.api.getRuntimeDiagnosticsStateForTest().hidden, true);
  } finally {
    h.api.dispose();
  }
});
