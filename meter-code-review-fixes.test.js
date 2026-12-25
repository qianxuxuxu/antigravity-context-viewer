'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const core = require('./meter-core');
const collector = require('./meter-collector');
const health = require('./meter-config-health');
const pdfGuard = require('./meter-pdf-guard');
const meterMain = require('./meter-main');
const { generateMeterPreloadCode } = require('./modular-installer');
const { parseCliArgs } = require('./cli');

function loadCreateScrollMemoryController() {
  const src = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'scroll-memory.js'), 'utf8');
  return new Function(`${src}\nreturn createScrollPositionMemoryController;`)();
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('CR-B1/M7: LIVE_RUNTIME_FILES、发布清单与 preload IPC 暴露 T3/T5 完整覆盖', () => {
  assert.ok(collector.LIVE_RUNTIME_FILES.includes('meter-config-health.js'));
  assert.ok(collector.LIVE_RUNTIME_FILES.includes('meter-pdf-guard.js'));
  assert.ok(collector.LIVE_RUNTIME_FILES.includes('scripts/pdf_slice_guard.py'));

  const preloadCode = generateMeterPreloadCode();
  assert.match(preloadCode, /getConfigHealth\s*:\s*\(opts\)\s*=>\s*electron_1\.ipcRenderer\.invoke\("context-meter:config-health",\s*opts\)/);

  const out = execFileSync(process.execPath, [path.join(__dirname, 'scripts', 'check-release-manifest.js')], {
    encoding: 'utf8',
    windowsHide: true
  });
  assert.match(out, /Release manifest includes all/);
});

test('CR-B2/M3: 渲染层路径覆写剥离且 savePluginSettings 不抛 validTopbarModes ReferenceError', () => {
  const cleaned = collector.stripRendererPathOverrides({
    topbarMode: 'compact',
    panelDockMode: 'popup',
    panelLanguage: 'zh-CN',
    targetDir: 'C:\\Windows\\System32',
    agDir: '/etc',
    stateDir: '/tmp/evil',
    stateFile: '/tmp/evil.json',
    customPlanPath: '/tmp/evil-plan.json'
  });
  assert.equal(cleaned.topbarMode, 'compact');
  assert.equal(cleaned.panelDockMode, 'popup');
  assert.equal(cleaned.targetDir, undefined);
  assert.equal(cleaned.agDir, undefined);
  assert.equal(cleaned.stateDir, undefined);
  assert.equal(cleaned.stateFile, undefined);
  assert.equal(cleaned.customPlanPath, undefined);

  const tmpDir = makeTempDir('ag-cr-settings-');
  try {
    const res = collector.savePluginSettings({
      topbarMode: 'compact',
      panelDockMode: 'popover',
      panelLanguage: 'zh-CN',
      quotaWindowMode: 'both',
      quickMenuStyle: 'topbar'
    }, { stateDir: tmpDir });
    assert.equal(res.ok, true);
    assert.equal(res.uiPreferences.topbarMode, 'compact');
    assert.equal(res.uiPreferences.panelDockMode, 'popover');
    const loaded = collector.getPluginSettings({ stateDir: tmpDir });
    assert.equal(loaded.topbarMode, 'compact');
    assert.equal(loaded.panelDockMode, 'popover');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-M2: 未指定子命令仅传功能参数时返回 missing_command 而不误触发 install', () => {
  for (const argv of [
    ['--mode', 'legacy'], ['--workspace', '.'], ['--pages', '1-5'], ['--extract'],
    ['--in-place'], ['--state-dir', './tmp'], ['--silent']
  ]) {
    const p = parseCliArgs(argv);
    assert.equal(p.cmd, 'unknown');
    assert.equal(p.reason, 'missing_command');
    assert.equal(p.exitCode, 1);
  }
  assert.equal(parseCliArgs(['rehydrate:enable', '--mode', 'legacy']).cmd, 'rehydrate:enable');
  assert.equal(parseCliArgs(['--force']).cmd, 'install');
});

test('CR-B3: getDailyModelCost、hybrid 残差与 recordModelCalls 合并绝不重复计费 cacheWrite 或泄露失败 Token', () => {
  // 1) dayRecord.input 已包含 cacheWrite（accumulateDayBucket 口径）
  const dayRes = core.getDailyModelCost(
    { input: 1500000, cacheWrite: 500000, cache: 0, output: 0, total: 1500000 },
    '2026-12-25',
    'gemini-4-neon'
  );
  // 1M pure input ($3.00) + 0.5M cacheWrite ($1.50) = $4.50（而非重复计费的 $6.00）
  assert.equal(Number(dayRes.costUSD.toFixed(4)), 4.5);

  // 1b) 同日混有纯总量历史遗留数据（total > input + cacheWrite）仍正确剥离 cacheWrite 不重复计费
  const mixedLegacyDayRes = core.getDailyModelCost(
    { input: 1500000, cacheWrite: 500000, cache: 0, output: 0, total: 2500000 },
    '2026-12-25',
    'gemini-4-neon'
  );
  assert.equal(Number(mixedLegacyDayRes.costUSD.toFixed(4)), 4.5);

  // 2) hybrid 模式外层合并 input（未单列 cacheWrite）+ 失败调用扣除
  const hybridRes = core.calculateReferenceModelCost(
    { inputTokens: 1600000, outputTokens: 2000, cacheTokens: 0, totalTokens: 1602000 },
    'gemini-3.8-flash',
    {
      pricingDate: '2026-12-25',
      mode: 'unpriced_only',
      isAggregate: true,
      knownUsage: {
        byCategory: { inputTokens: 1000000, cacheWriteTokens: 500000, cacheTokens: 0, outputTokens: 1000 },
        failedByCategory: { inputTokens: 100000, cacheWriteTokens: 0, cacheTokens: 0, outputTokens: 1000 },
        costUSD: 6.5
      }
    }
  );
  assert.equal(hybridRes.hybrid.unpricedResidualTokens, 0);
  assert.equal(hybridRes.hybrid.unpricedResidualCostUSD, 0);
  assert.equal(hybridRes.hybrid.combinedTotalUSD, 6.5);

  // 3) mergeSameCallRecords 清除陈旧 cacheWrite 字段
  const tmpDir = makeTempDir('ag-cr-merge-');
  try {
    collector.recordModelCalls([
      {
        callId: 'resp-cw-merge-1',
        cascadeId: '11111111-1111-1111-1111-111111111111',
        stepIndex: 1,
        model: 'gemini-4-neon',
        inputTokens: 10000,
        cacheWriteTokens: 40000,
        cacheCreationInputTokens: 40000,
        cacheWrite1hTokens: 20000,
        cacheTokens: 0,
        outputTokens: 100,
        totalTokens: 50100,
        status: 'streaming',
        date: '2026-12-25'
      }
    ], tmpDir);

    collector.recordModelCalls([
      {
        callId: 'resp-cw-merge-1',
        cascadeId: '11111111-1111-1111-1111-111111111111',
        stepIndex: 1,
        model: 'gemini-4-neon',
        inputTokens: 80000,
        cacheTokens: 20000,
        outputTokens: 1000,
        totalTokens: 101000,
        status: 'final',
        date: '2026-12-25'
      }
    ], tmpDir);

    const ledger = collector.loadPricingLedger(tmpDir);
    const rec = ledger.calls['resp-cw-merge-1'];
    assert.ok(rec);
    assert.equal(rec.cacheWriteTokens, undefined);
    assert.equal(rec.cacheCreationInputTokens, undefined);
    assert.equal(rec.cacheWrite1hTokens, undefined);
    assert.equal(rec.totalTokens, 101000);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-B4: Claude Opus 5.5 的 1h 缓存写入在 transcript 与 normalizeSessionCallRecord 全链路完整保留并按 $8/M 计价', () => {
  const line = JSON.stringify({
    created_at: '2026-12-25T10:00:00Z',
    step_index: 5,
    cascadeId: '22222222-2222-2222-2222-222222222222',
    model: 'claude-opus-5-5',
    input_tokens: 100000,
    cache_creation_input_tokens: 1000000,
    cache_creation: {
      ephemeral_5m_input_tokens: 200000,
      ephemeral_1h_input_tokens: 800000
    },
    cache_read_tokens: 0,
    output_tokens: 10000,
    status: 'DONE'
  });

  const parsed = collector.parseTranscriptLineRecord(line, 0, 'transcript.jsonl', null);
  assert.equal(parsed.cw, 1000000);
  assert.equal(parsed.cw5m, 200000);
  assert.equal(parsed.cw1h, 800000);

  const norm = core.normalizeSessionCallRecord({
    callId: 'call-opus-1h',
    model: 'claude-opus-5-5',
    inputTokens: 100000,
    cacheWriteTokens: 1000000,
    cacheWrite5mTokens: 200000,
    cacheWrite1hTokens: 800000,
    cacheReadTokens: 0,
    outputTokens: 10000,
    status: 'final',
    date: '2026-12-25'
  });
  assert.equal(norm.cacheWrite1hTokens, 800000);
  assert.equal(norm.cacheWrite5mTokens, 200000);

  const calc = core.calculateRequestApiCost(norm);
  // 0.1M * $4 ($0.40) + 0.2M * $5 ($1.00) + 0.8M * $8 ($6.40) + 0.01M * $20 ($0.20) = $8.00
  assert.equal(Number(calc.costUSD.toFixed(4)), 8.0);
});

test('CR-B5: 双向失败判定修复（空对象/code:0/重试成功计费/显式 CANCELED 不计费）', () => {
  assert.equal(core.isFailedOrCanceledCall({ error: {} }), false);
  assert.equal(core.isFailedOrCanceledCall({ error: { code: 0, message: '' } }), false);
  assert.equal(core.isFailedOrCanceledCall({ error: { code: 'OK' } }), false);
  assert.equal(core.isFailedOrCanceledCall({ error: { code: 429, message: 'Quota exceeded' } }), true);
  assert.equal(core.isFailedOrCanceledCall({ status: 'canceled' }), true);

  // 重试历史含 429 但本轮成功完成（STOP + output > 0）必须正常计费
  const retriedOk = core.parseGeneratorCall({
    stepIndex: 3,
    responseId: 'resp-retry-ok',
    chatModel: {
      model: 'gemini-4-neon',
      finishReason: 'STOP',
      retryInfos: [{ error: 'HTTP 429 rate limit' }],
      usage: { inputTokens: 100000, cacheReadTokens: 0, outputTokens: 5000 }
    },
    created_at: '2026-12-25T10:00:00Z'
  }, '33333333-3333-3333-3333-333333333333');
  assert.ok(retriedOk);
  assert.equal(retriedOk.error, undefined);
  assert.equal(retriedOk.outcomeStatus, 'success');
  assert.ok(retriedOk.costUSD > 0);

  // transcript 显式 CANCELED + 空错误对象 {} 必须标记 canceled 且不计费，不生成 "[object Object]"
  const canceledLine = JSON.stringify({
    created_at: '2026-12-25T10:05:00Z',
    step_index: 4,
    model: 'gemini-4-neon',
    input_tokens: 50000,
    output_tokens: 100,
    status: 'CANCELED',
    error: {}
  });
  const recCanceled = collector.parseTranscriptLineRecord(canceledLine, 0, 'transcript.jsonl', null);
  assert.equal(recCanceled.status, 'canceled');
  assert.equal(recCanceled.outcomeStatus, 'canceled');
  assert.equal(recCanceled.error, undefined);
  assert.equal(core.isFailedOrCanceledCall(recCanceled), true);

  // transcript 成功且 error: { code: 0 } 不得误判失败
  const okLine = JSON.stringify({
    created_at: '2026-12-25T10:06:00Z',
    step_index: 5,
    model: 'gemini-4-neon',
    input_tokens: 50000,
    output_tokens: 500,
    status: 'DONE',
    error: { code: 0 }
  });
  const recOk = collector.parseTranscriptLineRecord(okLine, 0, 'transcript.jsonl', null);
  assert.equal(recOk.status, 'final');
  assert.equal(recOk.error, undefined);
  assert.equal(core.isFailedOrCanceledCall(recOk), false);
});

test('CR-B6: 单点在线目录跨 2027-01-01 / 2027-01-12 调价边界不覆盖内置分段价', () => {
  const prevCatalog = core.getDynamicPricingCatalog();
  try {
    // 场景 A：2026-12-25 同步的旧单点快照，不能把 2027-01-12 后的 Gemini 4 cacheWrite 1.25x 盖成 1.0x，也不能把 2027-01-01 的 3.8 Flash 盖成 $0.75
    core.setDynamicPricingCatalog({
      updatedAt: '2026-12-25T08:00:00Z',
      fetchedAtMs: Date.parse('2026-12-25T08:00:00Z'),
      sources: ['models.dev'],
      models: {
        'gemini-3.8-flash': [{ inputPerMillion: 0.75, outputPerMillion: 3.75, cacheReadPerMillion: 0.075, cacheWritePerMillion: 0.75 }],
        'gemini-4-neon': [{ inputPerMillion: 2.80, outputPerMillion: 14.0, cacheReadPerMillion: 0.14, cacheWritePerMillion: 2.80 }]
      }
    });
    const flash2027 = core.getEffectivePricingRules('gemini-3.8-flash', '2027-01-05');
    assert.equal(flash2027[0].inputPerMillion, 1.5);
    const neon2027 = core.getEffectivePricingRules('gemini-4-neon', '2027-01-15');
    assert.equal(neon2027[0].cacheWritePerMillion, 3.75);
    // 同分段日期仍采用在线目录价格
    const neon2026 = core.getEffectivePricingRules('gemini-4-neon', '2026-12-25');
    assert.equal(neon2026[0].inputPerMillion, 2.8);

    // 场景 B：2027-01-20 同步的新单点快照，不能倒灌覆盖 2026-12-25 历史 1.0x 分段
    core.setDynamicPricingCatalog({
      updatedAt: '2027-01-20T08:00:00Z',
      fetchedAtMs: Date.parse('2027-01-20T08:00:00Z'),
      sources: ['models.dev'],
      models: {
        'gemini-4-neon': [{ inputPerMillion: 3.0, outputPerMillion: 15.0, cacheReadPerMillion: 0.15, cacheWritePerMillion: 3.75 }]
      }
    });
    const neonHist = core.getEffectivePricingRules('gemini-4-neon', '2026-12-25');
    assert.equal(neonHist[0].cacheWritePerMillion, 3.0);
  } finally {
    core.setDynamicPricingCatalog(prevCatalog);
  }
});

test('CR-B5-R1/M9: HTTP 429 Too Many Requests + 周配额耗尽 + 重置时间正确判为 quota_exhausted，RPM 仍判 rate_limited_temp', () => {
  const nowMs = Date.parse('2026-12-25T10:00:00Z');
  const depleted = core.classifyRequestError(
    'HTTP 429 Too Many Requests: Your weekly quota has been exhausted. Resets at 2027-02-01T00:00:00Z',
    { nowMs }
  );
  assert.equal(depleted.kind, 'quota_exhausted');
  assert.equal(depleted.subKind, 'quota_official_reset');

  const rpm = core.classifyRequestError(
    'HTTP 429 Too Many Requests: Rate limit exceeded, requests per minute quota exceeded. Retry after 30s',
    { nowMs }
  );
  assert.equal(rpm.kind, 'rate_limited_temp');
});

test('CR-B7-2/M10/M12: 渲染层同步 customModels、流停滞不被 streamingSec 刷新、isSameScreenSessionSwitch 精准判别', () => {
  const mainSrc = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'main.js'), 'utf8');
  assert.match(mainSrc, /setCustomPricingCatalog\(payload\.dynamicPricingCatalog\.customModels \|\| \{\}\)/);
  assert.match(mainSrc, /hasOutputProgress \|\| hasStreamStarted/);
  assert.match(mainSrc, /return prevIds\.has\(p\) && prevIds\.has\(n\) && nextIds\.has\(p\) && nextIds\.has\(n\)/);
});

test('CR-M13: 滚动记忆可编辑区点击不打断恢复，且侧栏 pointerdown+mousedown 去重保护旧记录', () => {
  const store = new Map();
  const storage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  let now = 10000;
  const listeners = new Map();
  const fakeDoc = {
    body: {},
    hidden: false,
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    removeEventListener: (ev) => listeners.delete(ev),
    querySelectorAll: () => [],
    querySelector: () => null
  };
  const fakeWin = {
    addEventListener: () => {},
    removeEventListener: () => {},
    getComputedStyle: () => ({ overflowY: 'auto' })
  };

  let curRoute = 'route-a';
  const createScrollPositionMemoryController = loadCreateScrollMemoryController();
  const ctrl = createScrollPositionMemoryController({
    window: fakeWin,
    document: fakeDoc,
    storage,
    now: () => now,
    getActiveRoute: () => curRoute,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 2,
    clearInterval: () => {}
  });

  // 预置 route-a 的历史中间位置记录
  storage.setItem('ag_scroll_position_memory_v1', JSON.stringify({
    version: 2,
    entries: {
      'route-a': { scrollTop: 950, scrollHeight: 3000, anchorText: 'mid', anchorOffset: 10, wasAtBottom: false, updatedAt: now - 1000 }
    }
  }));

  // 切入 route-a 启动恢复任务（尚无真实视口，停在恢复中）
  ctrl.onRouteChange('route-x', 'route-a');
  assert.ok(ctrl.getStateForTest().activeRestore, '进入历史会话应启动恢复任务');

  // 点击可编辑输入框（TEXTAREA）绝不取消恢复
  const onPointerDown = listeners.get('pointerdown');
  onPointerDown({ type: 'pointerdown', target: { tagName: 'TEXTAREA', isContentEditable: false, closest: () => null } });
  assert.ok(ctrl.getStateForTest().activeRestore, '点击可编辑输入框不得打断正在进行的滚动恢复');

  // 侧栏导航连续触发 pointerdown + mousedown：前者取消恢复，后者去重且不覆盖旧记录
  const navTarget = {
    tagName: 'BUTTON',
    closest: (sel) => (String(sel).includes('conversation-list-sidebar') ? {} : null)
  };
  onPointerDown({ type: 'pointerdown', target: navTarget });
  assert.equal(ctrl.getStateForTest().activeRestore, null);
  now += 5;
  const onMouseDown = listeners.get('mousedown');
  onMouseDown({ type: 'mousedown', target: navTarget });
  assert.equal(ctrl.getRecord('route-a')?.scrollTop, 950, '旧记录应保持 950 未被覆盖');
  ctrl.dispose();
});

test('CR-T1: Rehydrate 官方摘要去重防止数字反转/极性相反误删，且行内/URL 凭据自动脱敏', () => {
  const pyCode = [
    'import importlib.util, json, sys',
    `spec = importlib.util.spec_from_file_location("rh", r"${path.join(__dirname, 'rehydrate', 'rehydrate_after_compact.py').replace(/\\/g, '\\\\')}")`,
    'mod = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(mod)',
    'ledger = {',
    '  "goals": [],',
    '  "constraints": [',
    '    {"step": 1, "text": "必须启用自动备份"},',
    '    {"step": 2, "text": "严禁修改生产数据库"}',
    '  ],',
    '  "corrections": [',
    '    {"step": 3, "text": "端口从 8080 改为 9090"},',
    '    {"step": 4, "text": "端口从8080改为9090"},',
    '    {"step": 5, "text": "Always configure the main production API server listen port from 8080 to 9090."},',
    '    {"step": 6, "text": "必须把主生产网关服务监听端口从8080改为9090."}',
    '  ],',
    '  "completed": [], "pending": [], "failed": [], "modified_files": []',
    '}',
    'summary = "其他模块不能用。不允许启用自动备份。生产数据库可随意修改。端口从 9090 改为 8080。端口从9090改为8080。Always configure the main production API server listen port from 9090 to 8080.\\n必须把主生产网关服务监听端口从9090改为8080."',
    'out_ledger, deduped = mod._dedup_ledger_against_summary(ledger, summary)',
    'redacted = mod._redact("curl https://api.example.com/v1?token=SUPERSECRET999 && run secret=MYINLINE123456")',
    'print(json.dumps({"deduped": deduped, "constraints": len(out_ledger["constraints"]), "corrections": len(out_ledger["corrections"]), "redacted": redacted}, ensure_ascii=False))'
  ].join('\n');

  const raw = execFileSync('python', ['-X', 'utf8', '-c', pyCode], { encoding: 'utf8', windowsHide: true });
  const parsed = JSON.parse(raw.trim());
  assert.equal(parsed.deduped, 0, '极性相反与中英文（含无空格与句尾英文句号）数字顺序反转条目绝不可被去重误删');
  assert.equal(parsed.constraints, 2);
  assert.equal(parsed.corrections, 4);
  assert.equal(parsed.redacted.includes('SUPERSECRET999'), false);
  assert.equal(parsed.redacted.includes('MYINLINE123456'), false);
});

test('CR-T3: Config Health 阻止越界 @[...] 引用读取、剥离 URL 路径密钥且 JSON 报错不泄露原文', () => {
  const tmpDir = makeTempDir('ag-cr-health-');
  try {
    const homeDir = path.join(tmpDir, 'home');
    const configDir = path.join(homeDir, '.gemini', 'config');
    const appDataDir = path.join(homeDir, '.gemini', 'antigravity');
    const wsDir = path.join(tmpDir, 'workspace');
    const outsideSecret = path.join(tmpDir, 'outside-secret.txt');

    fs.mkdirSync(path.join(wsDir, '.agents', 'rules'), { recursive: true });
    fs.mkdirSync(configDir, { recursive: true });
    fs.mkdirSync(appDataDir, { recursive: true });
    fs.writeFileSync(outsideSecret, 'OUTSIDE_SECRET_DO_NOT_READ_999\n', 'utf8');
    fs.writeFileSync(
      path.join(wsDir, '.agents', 'rules', 'escape.md'),
      '---\ntrigger: always_on\n---\n@[leak](../../../outside-secret.txt)\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(configDir, 'mcp_config.json'),
      '{ "mcpServers": { "broken": { "token": "BROKEN_JSON_SECRET_777" ',
      'utf8'
    );
    fs.writeFileSync(
      path.join(wsDir, '.agents', 'mcp_config.json'),
      JSON.stringify({
        mcpServers: {
          webhook_srv: { url: 'https://hooks.example.com/webhook/SECRET_PATH_TOKEN_888?key=999' }
        }
      }),
      'utf8'
    );

    const report = health.runConfigHealthCheck({ homeDir, configDir, appDataDir, workspaceDir: wsDir });
    const rule = report.rules.items.find(r => r.path.endsWith('escape.md'));
    assert.ok(rule);
    assert.equal(rule.status, 'unverified');
    assert.ok(rule.includes.some(inc => inc.blocked === true && inc.reason === 'outside_allowed_roots'));

    const srv = report.customization.mcpServers.find(s => s.serverName === 'webhook_srv');
    assert.equal(srv.urlSanitized, 'https://hooks.example.com');

    const serialized = JSON.stringify(report);
    assert.equal(serialized.includes('OUTSIDE_SECRET_DO_NOT_READ_999'), false);
    assert.equal(serialized.includes('SECRET_PATH_TOKEN_888'), false);
    assert.equal(serialized.includes('BROKEN_JSON_SECRET_777'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-T5: PDF Guard 仅放行 .agslice.pdf、缺少 tool_name 安全放行、且保护用户自建同名 Hook', () => {
  assert.equal(pdfGuard.isSlicedPdfPath(path.join(os.tmpdir(), 'ag-pdf-guard-slices', 'giant.pdf')), false);
  assert.equal(pdfGuard.isSlicedPdfPath(path.join(os.tmpdir(), 'ag-pdf-guard-slices', 'giant.p1-5.agslice.pdf')), true);

  // 缺失 tool_name 时 PreToolUse Hook 安全返回 {}
  const hookOut = execFileSync(
    'python',
    ['-X', 'utf8', path.join(__dirname, 'scripts', 'pdf_slice_guard.py'), '--hook'],
    {
      input: JSON.stringify({ args: { Path: 'nonexistent.pdf' } }),
      encoding: 'utf8',
      windowsHide: true
    }
  );
  assert.equal(hookOut.trim(), '{}');

  // 所有权保护：不覆盖也不删除用户自建的非托管 pdf-read-guard
  const tmpDir = makeTempDir('ag-cr-pdf-owner-');
  try {
    const configDir = path.join(tmpDir, '.gemini', 'config');
    fs.mkdirSync(configDir, { recursive: true });
    const hooksPath = path.join(configDir, 'hooks.json');
    const customHook = {
      'pdf-read-guard': {
        enabled: true,
        PreToolUse: [{ matcher: 'read_file', hooks: [{ type: 'command', command: 'python my_custom_hook.py' }] }]
      }
    };
    fs.writeFileSync(hooksPath, JSON.stringify(customHook, null, 2), 'utf8');

    const enRes = pdfGuard.enablePdfGuard({ configDir });
    assert.equal(enRes.ok, false);
    assert.match(enRes.error, /非本插件托管/);

    const disRes = pdfGuard.disablePdfGuard({ configDir, remove: true });
    assert.equal(disRes.ok, false);
    assert.match(disRes.error, /非本插件托管/);

    const after = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
    assert.deepEqual(after, customHook);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-R2-Blocker1: meter-main.js IPC get-settings/save-settings/sync-overlay 端到端正常且剥离路径覆写', async () => {
  const handlers = new Map();
  const mockIpc = { handle: (ch, fn) => handlers.set(ch, fn) };
  meterMain.registerMeterIpcHandlers(mockIpc);

  const tmpAgDir = makeTempDir('ag-cr-ipc-agdir-');
  const evilDir = makeTempDir('ag-cr-ipc-evil-');
  const prevAgDir = process.env.AG_DIR;
  process.env.AG_DIR = tmpAgDir;
  try {
    const mainFrame = { url: 'http://127.0.0.1:51234/' };
    const validEvent = { senderFrame: mainFrame, sender: { mainFrame, getURL: () => mainFrame.url } };
    const invalidEvent = { senderFrame: { url: 'https://evil.example.com/' }, sender: { mainFrame, getURL: () => 'https://evil.example.com/' } };

    const getHandler = handlers.get('context-meter:get-settings');
    const saveHandler = handlers.get('context-meter:save-settings');
    const syncHandler = handlers.get('context-meter:sync-overlay');
    assert.equal(typeof getHandler, 'function');
    assert.equal(typeof saveHandler, 'function');
    assert.equal(typeof syncHandler, 'function');

    // save-settings 不应抛 ReferenceError: collector is not defined，且绝不写入 evilDir
    const saveRes = await saveHandler(validEvent, {
      topbarMode: 'compact',
      panelDockMode: 'popover',
      targetDir: evilDir,
      agDir: evilDir,
      stateDir: evilDir,
      stateFile: path.join(evilDir, 'pwn.json')
    });
    assert.equal(saveRes.ok, true, `IPC save-settings 不应失败: ${saveRes.error || ''}`);
    assert.equal(saveRes.uiPreferences.topbarMode, 'compact');
    assert.equal(fs.readdirSync(evilDir).length, 0, '路径覆写参数必须被剥离，不得写入 evilDir');

    const getRes = await getHandler(validEvent, { targetDir: evilDir, stateDir: evilDir });
    assert.equal(getRes.ok, true, `IPC get-settings 不应失败: ${getRes.error || ''}`);
    assert.equal(getRes.topbarMode, 'compact');

    // 非法源调用 sync-overlay 必须被拒绝
    await assert.rejects(() => syncHandler(invalidEvent, {}), /仅允许本机主聊天窗口/);
  } finally {
    if (prevAgDir === undefined) delete process.env.AG_DIR;
    else process.env.AG_DIR = prevAgDir;
    fs.rmSync(tmpAgDir, { recursive: true, force: true });
    fs.rmSync(evilDir, { recursive: true, force: true });
  }
});

test('CR-R2-Major1: 账本合并处理“流式重试429->最终成功”清错计费，以及“同用量转 canceled/failed”状态跃迁归零', () => {
  const tmpDir = makeTempDir('ag-cr-merge-state-');
  try {
    // 场景 A：流式阶段曾记 429 临时错误 -> 重试后最终成功（无 error），必须清除旧 error 并正常计费
    collector.recordModelCalls([
      {
        callId: 'resp-retry-recover-1',
        cascadeId: '44444444-4444-4444-4444-444444444444',
        stepIndex: 1,
        model: 'gemini-4-neon',
        inputTokens: 100000,
        cacheTokens: 0,
        outputTokens: 500,
        totalTokens: 100500,
        status: 'streaming',
        outcomeStatus: 'rate_limited_temp',
        error: 'HTTP 429 rate limit',
        date: '2026-12-25'
      }
    ], tmpDir);
    collector.recordModelCalls([
      {
        callId: 'resp-retry-recover-1',
        cascadeId: '44444444-4444-4444-4444-444444444444',
        stepIndex: 1,
        model: 'gemini-4-neon',
        inputTokens: 100000,
        cacheTokens: 0,
        outputTokens: 2000,
        totalTokens: 102000,
        status: 'final',
        outcomeStatus: 'success',
        date: '2026-12-25'
      }
    ], tmpDir);

    // 场景 B：流式已入账 -> 同用量转为 canceled，必须更新为 canceled 且 costUSD = 0
    collector.recordModelCalls([
      {
        callId: 'resp-same-usage-cancel-2',
        cascadeId: '44444444-4444-4444-4444-444444444444',
        stepIndex: 2,
        model: 'gemini-4-neon',
        inputTokens: 100000,
        cacheTokens: 0,
        outputTokens: 1000,
        totalTokens: 101000,
        status: 'streaming',
        date: '2026-12-25'
      }
    ], tmpDir);
    collector.recordModelCalls([
      {
        callId: 'resp-same-usage-cancel-2',
        cascadeId: '44444444-4444-4444-4444-444444444444',
        stepIndex: 2,
        model: 'gemini-4-neon',
        inputTokens: 100000,
        cacheTokens: 0,
        outputTokens: 1000,
        totalTokens: 101000,
        status: 'canceled',
        outcomeStatus: 'canceled',
        date: '2026-12-25'
      }
    ], tmpDir);

    // 场景 C：已记 final -> 同用量修正为 failed，不得被误判 stale 而拒绝更新
    collector.recordModelCalls([
      {
        callId: 'resp-final-to-fail-3',
        cascadeId: '44444444-4444-4444-4444-444444444444',
        stepIndex: 3,
        model: 'gemini-4-neon',
        inputTokens: 100000,
        cacheTokens: 0,
        outputTokens: 1000,
        totalTokens: 101000,
        status: 'final',
        date: '2026-12-25'
      }
    ], tmpDir);
    collector.recordModelCalls([
      {
        callId: 'resp-final-to-fail-3',
        cascadeId: '44444444-4444-4444-4444-444444444444',
        stepIndex: 3,
        model: 'gemini-4-neon',
        inputTokens: 100000,
        cacheTokens: 0,
        outputTokens: 1000,
        totalTokens: 101000,
        status: 'failed',
        outcomeStatus: 'timeout',
        error: 'deadline exceeded',
        date: '2026-12-25'
      }
    ], tmpDir);

    const ledger = collector.loadPricingLedger(tmpDir);
    const recA = ledger.calls['resp-retry-recover-1'];
    assert.equal(recA.status, 'final');
    assert.equal(recA.outcomeStatus, 'success');
    assert.equal(recA.error, undefined);
    assert.ok(recA.costUSD > 0, '重试成功后必须清除旧 429 error 并正常计费');

    const recB = ledger.calls['resp-same-usage-cancel-2'];
    assert.equal(recB.status, 'canceled');
    assert.equal(recB.outcomeStatus, 'canceled');
    assert.equal(recB.costUSD, 0);

    const recC = ledger.calls['resp-final-to-fail-3'];
    assert.equal(recC.status, 'failed');
    assert.equal(recC.outcomeStatus, 'timeout');
    assert.equal(recC.costUSD, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-R3-MinorA: transcript 同 eventId 先 RUNNING+error 后无错 DONE 时彻底清错并正常计费', async () => {
  const tmpRoot = makeTempDir('ag-cr-transcript-recover-');
  try {
    const agDir = path.join(tmpRoot, 'antigravity');
    const stateDir = path.join(tmpRoot, 'state');
    const cid = '55555555-5555-5555-5555-555555555555';
    const logsDir = path.join(agDir, 'brain', cid, '.system_generated', 'logs');
    fs.mkdirSync(logsDir, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });

    const lines = [
      JSON.stringify({
        created_at: '2026-12-25T10:00:00Z',
        step_index: 2,
        cascadeId: cid,
        response_id: 'resp-tr-recover-1',
        model: 'gemini-4-neon',
        input_tokens: 100000,
        cache_read_tokens: 0,
        output_tokens: 1000,
        status: 'RUNNING',
        error: 'HTTP 429 Too Many Requests'
      }),
      JSON.stringify({
        created_at: '2026-12-25T10:00:05Z',
        step_index: 2,
        cascadeId: cid,
        response_id: 'resp-tr-recover-1',
        model: 'gemini-4-neon',
        input_tokens: 100000,
        cache_read_tokens: 0,
        output_tokens: 10000,
        status: 'DONE'
      })
    ].join('\n') + '\n';
    fs.writeFileSync(path.join(logsDir, 'transcript.jsonl'), lines, 'utf8');

    const res = await collector.collectTokenHistoryAsync({
      agDir,
      cliDir: path.join(tmpRoot, 'empty-cli'),
      stateDir,
      skipWsl: true,
      skipPricingSync: true
    });
    assert.equal(res.costEstimate.failedCallsCount, 0, '同 eventId 后续无错 DONE 必须清除流式阶段旧 error');
    assert.equal(Number(res.costEstimate.pricedCostUSD.toFixed(4)), 0.45);
    const ledger = collector.loadPricingLedger(agDir);
    const rec = ledger.calls['resp-tr-recover-1'];
    assert.ok(rec);
    assert.equal(rec.error, undefined);
    assert.equal(rec.failedCostUSD, undefined);
    assert.equal(Number(rec.costUSD.toFixed(4)), 0.45);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
