'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const core = require('./meter-core');
const collector = require('./meter-collector');

test('H1: cacheCreationInputTokens / cacheWriteTokens 全链路计费（Claude 5.5 5m 1.25x / 1h 2x、Gemini 4 2027-01-12 1.25x、models.dev & LiteLLM 解析）', () => {
  // 1. Claude Opus 5.5: $4 input, $5 (5m cacheWrite), $8 (1h cacheWrite), $0.20 cacheRead, $20 output
  const opus5m = core.calculateRequestApiCost({
    model: 'claude-opus-5-5',
    inputTokens: 100_000,
    cacheCreationInputTokens: 200_000,
    cacheReadTokens: 500_000,
    outputTokens: 50_000,
    date: '2026-12-25'
  });
  assert.equal(opus5m.isPriced, true);
  assert.equal(opus5m.cacheWriteTokens, 200_000);
  // 0.1*4 + 0.2*5 + 0.5*0.2 + 0.05*20 = 0.4 + 1.0 + 0.1 + 1.0 = 2.5
  assert.ok(Math.abs(opus5m.costUSD - 2.5) < 1e-6, `expected 2.5, got ${opus5m.costUSD}`);
  assert.ok(Math.abs(opus5m.cacheWriteCostUSD - 1.0) < 1e-6);

  // Claude Opus 5.5 mixed 5m + 1h cacheWrite
  const opusMixed = core.calculateRequestApiCost({
    model: 'claude-opus-5-5',
    inputTokens: 0,
    cacheWrite5mTokens: 100_000,
    cacheWrite1hTokens: 100_000,
    cacheReadTokens: 0,
    outputTokens: 0,
    date: '2026-12-25'
  });
  // 0.1*5 + 0.1*8 = 1.3
  assert.ok(Math.abs(opusMixed.costUSD - 1.3) < 1e-6, `expected 1.3, got ${opusMixed.costUSD}`);

  // Claude Sonnet 5.5: $2 input, $2.5 5m, $4 1h
  const sonnet1h = core.calculateRequestApiCost({
    model: 'claude-sonnet-5-5',
    inputTokens: 0,
    cacheWrite1hTokens: 500_000,
    cacheReadTokens: 0,
    outputTokens: 0,
    date: '2026-12-25'
  });
  assert.ok(Math.abs(sonnet1h.costUSD - 2.0) < 1e-6);

  // 2. Gemini 4 Neon: 2027-01-11 cacheWrite = $3.00 (1x), 2027-01-12 cacheWrite = $3.75 (1.25x)
  const neonBefore = core.calculateRequestApiCost({
    model: 'gemini-4-neon',
    inputTokens: 0,
    cacheCreationInputTokens: 1_000_000,
    cacheReadTokens: 0,
    outputTokens: 0,
    date: '2027-01-11'
  });
  const neonAfter = core.calculateRequestApiCost({
    model: 'gemini-4-neon',
    inputTokens: 0,
    cacheCreationInputTokens: 1_000_000,
    cacheReadTokens: 0,
    outputTokens: 0,
    date: '2027-01-12'
  });
  assert.ok(Math.abs(neonBefore.costUSD - 3.0) < 1e-6);
  assert.ok(Math.abs(neonAfter.costUSD - 3.75) < 1e-6);

  // Gemini Helium on 2027-01-12: cacheWrite = $1.875 (1.25x of $1.50)
  const heliumAfter = core.calculateRequestApiCost({
    model: 'gemini-helium',
    inputTokens: 0,
    cacheCreationInputTokens: 1_000_000,
    cacheReadTokens: 0,
    outputTokens: 0,
    date: '2027-01-12'
  });
  assert.ok(Math.abs(heliumAfter.costUSD - 1.875) < 1e-6);

  // 3. models.dev & LiteLLM cache_write parsing & merge backfill
  const md = core.parseModelsDevPricingCatalog({
    anthropic: {
      models: {
        'claude-test-6': {
          id: 'claude-test-6',
          cost: { input: 3, output: 15, cache_read: 0.3, cache_write: 3.75 }
        }
      }
    }
  });
  assert.equal(md['claude-test-6'][0].cacheWritePerMillion, 3.75);

  const ll = core.parseLiteLlmPricingCatalog({
    'anthropic/claude-test-6': {
      mode: 'chat',
      litellm_provider: 'anthropic',
      input_cost_per_token: 3e-6,
      output_cost_per_token: 15e-6,
      cache_read_input_token_cost: 0.3e-6,
      cache_creation_input_token_cost: 3.75e-6,
      cache_creation_input_token_cost_above_1hr: 6e-6
    }
  });
  assert.equal(ll['claude-test-6'][0].cacheWritePerMillion, 3.75);
  assert.equal(ll['claude-test-6'][0].cacheWrite1hPerMillion, 6);

  const merged = core.mergePricingCatalogs(md, ll);
  assert.equal(merged['claude-test-6'][0].cacheWrite1hPerMillion, 6);

  // 4. parseGeneratorCall preserves cacheCreationInputTokens without double-counting into inputTokens
  const gen = core.parseGeneratorCall({
    stepIndices: [1],
    created_at: '2026-12-25T08:00:00Z',
    chatModel: {
      model: 'claude-sonnet-5-5',
      usage: {
        responseId: 'resp-cw-1',
        inputTokens: 100_000,
        cacheCreationInputTokens: 200_000,
        cacheReadTokens: 300_000,
        outputTokens: 10_000
      }
    }
  }, 'cid-cw', 'desktop');
  assert.equal(gen.inputTokens, 100_000);
  assert.equal(gen.cacheWriteTokens, 200_000);
  assert.equal(gen.totalTokens, 610_000);
  // 0.1*2 + 0.2*2.5 + 0.3*0.1 + 0.01*10 = 0.2 + 0.5 + 0.03 + 0.1 = 0.83
  assert.ok(Math.abs(gen.costUSD - 0.83) < 1e-6, `expected 0.83, got ${gen.costUSD}`);
});

test('H2 & M5: 动态本地日期默认口径与 2027-01-01 3.8 Flash 调价按日分段切换', () => {
  const flash2026 = core.calculateRequestApiCost({
    model: 'gemini-3.8-flash',
    inputTokens: 1_000_000,
    cacheReadTokens: 1_000_000,
    outputTokens: 1_000_000,
    date: '2026-12-31'
  });
  const flash2027 = core.calculateRequestApiCost({
    model: 'gemini-3.8-flash',
    inputTokens: 1_000_000,
    cacheReadTokens: 1_000_000,
    outputTokens: 1_000_000,
    date: '2027-01-01'
  });
  assert.ok(Math.abs(flash2026.costUSD - (0.75 + 0.075 + 3.75)) < 1e-6);
  assert.ok(Math.abs(flash2027.costUSD - (1.50 + 0.15 + 7.50)) < 1e-6);

  // 跨日区间按各自日期分段计价（2026-11-30 Carbon $2/$10 vs 2026-12-01 Carbon $4/$20）
  core.clearDailyCostCache();
  const interval = core.calculateIntervalCost({
    '2026-11-30': { input: 1_000_000, cache: 0, output: 0, total: 1_000_000 },
    '2026-12-01': { input: 1_000_000, cache: 0, output: 0, total: 1_000_000 }
  }, ['2026-11-30', '2026-12-01'], 'gemini-4-carbon', { todayStr: '2026-12-25' });
  assert.ok(Math.abs(interval.totalCostUSD - 6.0) < 1e-4, `expected $2 + $4 = $6, got ${interval.totalCostUSD}`);

  // 缺省日期取当前本地日期而非 2026-11-08
  const refNow = core.calculateReferenceModelCost({ inputTokens: 1_000_000, cacheTokens: 0, outputTokens: 0 }, 'gemini-4-carbon');
  assert.notEqual(refNow.pricingDate, '2026-11-08');
  assert.notEqual(refNow.pricingDate, '2026-11-09');
});

test('H4: parseGeneratorCall 透传 Orchestrator (Neon) M537、getModelPoolKey 防劫持及 Argon 退役后默认归属', () => {
  core.resetDynamicModelAliases();
  // 1. parseGeneratorCall 必须将 modelExactId (M537) 透传给 calculateRequestApiCost，归为 Neon ($3/$15) 而非 Argon ($4/$20)
  const orchNeonCall = core.parseGeneratorCall({
    stepIndices: [2],
    created_at: '2026-12-20T10:00:00Z',
    chatModel: {
      model: 'gemini-pro-orchestrator',
      modelId: 'MODEL_PLACEHOLDER_M537',
      usage: {
        responseId: 'resp-orch-neon-1',
        inputTokens: 1_000_000,
        cacheReadTokens: 0,
        outputTokens: 0
      }
    }
  }, 'cid-orch-neon', 'desktop');
  assert.equal(orchNeonCall.modelKey, 'gemini-4-neon');
  assert.ok(Math.abs(orchNeonCall.costUSD - 3.0) < 1e-6, `expected Neon $3.00, got ${orchNeonCall.costUSD}`);

  // 2. getModelPoolKey 中 Neon 不得被裸 gemini-pro-orchestrator 劫持至 Argon
  assert.equal(
    core.getModelPoolKey({
      model: 'gemini-pro-orchestrator',
      modelExactId: 'MODEL_PLACEHOLDER_M537',
      modelLabel: 'Orchestrator (Neon)'
    }),
    'gemini-4-neon'
  );

  // 3. 动态别名展开遇到 bare gemini-pro-orchestrator + 具体 label 时优先采用 label
  core.registerDynamicModelAliases([
    {
      modelId: 'gemini-pro-orchestrator',
      label: 'Orchestrator (Neon)',
      modelOrAlias: { model: 'MODEL_PLACEHOLDER_M537' }
    }
  ]);
  assert.equal(core.normalizeModelId('MODEL_PLACEHOLDER_M537'), 'gemini-4-neon');
  core.resetDynamicModelAliases();

  // 4. Argon 2026-12-15 退役后裸 gemini-pro-orchestrator 计价归属 Carbon
  const postRetire = core.calculateRequestApiCost({
    model: 'gemini-pro-orchestrator',
    inputTokens: 1_000_000,
    cacheReadTokens: 0,
    outputTokens: 0,
    date: '2026-12-20'
  });
  assert.equal(postRetire.modelKey, 'gemini-4-carbon');
  assert.ok(Math.abs(postRetire.costUSD - 4.0) < 1e-6);

  // 5. resolveModelUsageBucket 泛化任意 Orchestrator (<Codename>)
  const customOrch = core.resolveModelUsageBucket({ model: 'gemini-pro-orchestrator', modelLabel: 'Orchestrator (Krypton)' });
  assert.equal(customOrch.variantKey, 'orchestrator:krypton');
  assert.equal(customOrch.variantLabel, 'Orchestrator (Krypton)');
});

test('H5 & M6: 在线价目优先更新现行日期同时保护历史优惠分段、强刷同步全量重算、多段前缀与无日期别名', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-h5-audit-'));
  const agDir = path.join(tmpDir, 'ag');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(agDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  const prevDyn = core.getDynamicPricingCatalog();
  try {
    // M6: 多段 region 前缀剥离 + 带日期后缀自动生成最新无日期别名
    const parsed = core.parseLiteLlmPricingCatalog({
      'vertex_ai/us/gemini-4-neon-20261118': {
        mode: 'chat',
        litellm_provider: 'vertex_ai',
        input_cost_per_token: 3.0e-6,
        output_cost_per_token: 15.0e-6,
        cache_read_input_token_cost: 0.15e-6
      },
      'vertex_ai/global/gemini-4-neon-20261220': {
        mode: 'chat',
        litellm_provider: 'vertex_ai',
        input_cost_per_token: 2.5e-6,
        output_cost_per_token: 12.5e-6,
        cache_read_input_token_cost: 0.125e-6
      }
    });
    const merged = core.mergePricingCatalogs(parsed);
    assert.ok(merged['gemini-4-neon'], '带 8 位日期后缀应自动生成无日期别名');
    assert.equal(merged['gemini-4-neon'][0].inputPerMillion, 2.5, '最新日期版本应胜出');

    // 先写入一条按内置价 $3.00 计价的记录
    collector.recordModelCalls([{
      callId: 'call-reprice-neon-1',
      cascadeId: 'cid-reprice',
      source: 'desktop',
      model: 'gemini-4-neon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      totalTokens: 1_000_000,
      date: '2026-12-25',
      created_at: '2026-12-25T10:00:00Z',
      status: 'final'
    }], { agDir, stateDir });

    // 强制在线同步新价格 ($2.50) -> 应自动重算已计价账本记录
    const syncRes = await collector.syncPricingCatalogAsync({
      force: true,
      stateDir,
      agDir,
      fetcher: async (url) => {
        if (url.includes('models.dev')) {
          return {
            google: {
              models: {
                'gemini-4-neon': { id: 'gemini-4-neon', cost: { input: 2.5, output: 12.5, cache_read: 0.125 } },
                'gemini-4-carbon': { id: 'gemini-4-carbon', cost: { input: 4.5, output: 22.0, cache_read: 0.225 } }
              }
            }
          };
        }
        return {};
      }
    });
    assert.equal(syncRes.ok, true);
    assert.equal(syncRes.repricedCount, 1);

    const ledger = collector.loadPricingLedger(agDir);
    assert.ok(Math.abs(ledger.calls['call-reprice-neon-1'].costUSD - 2.5) < 1e-6);

    // 验证历史优惠分段仍受保护（2026-11-20 Carbon 仍保持内置 $2.00，不被在线 $4.50 倒灌）
    const novCarbon = core.calculateRequestApiCost({
      model: 'gemini-4-carbon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      date: '2026-11-20'
    });
    assert.ok(Math.abs(novCarbon.costUSD - 2.0) < 1e-6);
    const decCarbon = core.calculateRequestApiCost({
      model: 'gemini-4-carbon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      date: '2026-12-25'
    });
    assert.ok(Math.abs(decCarbon.costUSD - 4.5) < 1e-6);
  } finally {
    core.setDynamicPricingCatalog(prevDyn || {});
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('H6 & M2 & M3: noticeText 保留与持久化、AG_DISABLE_WSL_SCAN=1 下价格加载、停用词防护与第三方厂商隔离', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-h6-audit-'));
  const stateDir = path.join(tmpDir, 'state');
  const agDir = path.join(tmpDir, 'ag');
  const cliDir = path.join(tmpDir, 'cli');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.mkdirSync(agDir, { recursive: true });
  fs.mkdirSync(cliDir, { recursive: true });

  const prevWsl = process.env.AG_DISABLE_WSL_SCAN;
  const prevDyn = core.getDynamicPricingCatalog();
  core.resetDynamicModelAliases();
  try {
    // 1. fetchQuotaSnapshotFromHost 应保留 noticeText 并写入 dynamic_model_aliases.json
    const qRes = await collector.fetchQuotaSnapshotFromHost({
      stateDir,
      userStatus: {
        userStatus: {
          email: 'audit@example.com',
          cascadeModelConfigData: {
            clientModelConfigs: [
              {
                modelId: 'gemini-4-neon-high',
                label: 'Gemini 4 Neon (High)',
                modelOrAlias: { model: 'MODEL_PLACEHOLDER_M532' },
                noticeText: 'The precursor to Barium for reasoning'
              },
              {
                modelId: 'gemini-barium-high',
                label: 'Gemini Barium (High)',
                modelOrAlias: { model: 'MODEL_PLACEHOLDER_M888' }
              }
            ]
          }
        }
      }
    });
    assert.equal(qRes.ok, true);
    assert.equal(qRes.cascadeModelConfigs[0].noticeText, 'The precursor to Barium for reasoning');
    const aliasFile = path.join(stateDir, 'dynamic_model_aliases.json');
    assert.equal(fs.existsSync(aliasFile), true, '应落盘 dynamic_model_aliases.json');
    const savedAliases = JSON.parse(fs.readFileSync(aliasFile, 'utf8'));
    assert.equal(savedAliases.lineage?.barium?.precursor, 'neon');

    // 2. 即使 AG_DISABLE_WSL_SCAN=1，collectTokenHistoryAsync 冷启动也必须加载持久化的别名与动态价格目录
    process.env.AG_DISABLE_WSL_SCAN = '1';
    core.resetDynamicModelAliases();
    assert.equal(core.getDynamicModelAliases().lineage?.barium, undefined);

    const hist = await collector.collectTokenHistoryAsync({
      force: true,
      agDir,
      agCliDir: cliDir,
      stateDir,
      userStatus: { userTier: { name: 'Pro' }, planStatus: { availablePromptCredits: 100 } }
    });
    assert.equal(hist.dynamicModelAliases?.lineage?.barium?.precursor, 'neon', '禁用 WSL 扫描时仍须冷启动加载持久化别名');

    // 3. M2: 停用词与小写普通英文词不得污染血缘表
    core.resetDynamicModelAliases();
    core.registerDynamicModelAliases([
      {
        modelId: 'gemini-4-neon-high',
        label: 'Gemini 4 Neon (High)',
        noticeText: 'The precursor to the faster model and offload routine steps to a small worker'
      }
    ]);
    const lin = core.getDynamicModelAliases().lineage;
    assert.equal(lin.the, undefined);
    assert.equal(lin.faster, undefined);
    assert.equal(lin.a, undefined);

    // 4. M3: 第三方厂商模型不得被元素映射表误归入 Gemini 4；Haiku 不得抬价至 Sonnet
    assert.equal(core.inferModelPeerFallback('openai/gpt-carbon'), null);
    assert.equal(core.inferModelPeerFallback('qwen-neon-72b'), null);
    assert.equal(core.inferModelPeerFallback('deepseek-argon-v3'), null);
    assert.equal(core.inferModelPeerFallback('claude-haiku-5-5-preview'), 'claude-haiku-5-5');
    const haikuCost = core.calculateRequestApiCost({
      model: 'claude-haiku-5-5',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      date: '2026-12-25'
    });
    assert.ok(Math.abs(haikuCost.costUSD - 0.80) < 1e-6);
  } finally {
    if (prevWsl === undefined) delete process.env.AG_DISABLE_WSL_SCAN;
    else process.env.AG_DISABLE_WSL_SCAN = prevWsl;
    core.setDynamicPricingCatalog(prevDyn || {});
    core.resetDynamicModelAliases();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('H3 & H10: 失败/超时/取消请求剥离有效花费主账，单独记录 failedCostUSD，且按日权威账本完全对齐', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-h10-audit-'));
  const agDir = path.join(tmpDir, 'ag');
  const cliDir = path.join(tmpDir, 'cli');
  const cid = '11111111-2222-3333-4444-555555555555';
  const logsDir = path.join(agDir, 'brain', cid, '.system_generated', 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  fs.mkdirSync(cliDir, { recursive: true });

  // 1. summarizeApiCost 单元验证
  const summary = core.summarizeApiCost([
    {
      model: 'gemini-4-neon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      date: '2026-12-25',
      status: 'final'
    },
    {
      model: 'gemini-4-neon',
      inputTokens: 2_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      date: '2026-12-25',
      status: 'final',
      outcomeStatus: 'network',
      error: 'context deadline exceeded (300s timeout)'
    },
    {
      model: 'gemini-4-carbon',
      inputTokens: 1_000_000,
      cacheReadTokens: 0,
      outputTokens: 0,
      date: '2026-12-25',
      status: 'final',
      outcomeStatus: 'canceled'
    }
  ]);
  assert.ok(Math.abs(summary.pricedCostUSD - 3.0) < 1e-6, '主账只能计入成功请求 $3.00');
  assert.equal(summary.pricedRequestsCount, 1);
  assert.equal(summary.failedCallsCount, 2);
  assert.ok(Math.abs(summary.failedCostUSD - 10.0) < 1e-6, '失败/取消理论费用 ($6 + $4 = $10) 须单独记入 failedCostUSD');
  assert.ok(Math.abs(summary.byCategoryCostUSD.inputUSD - 3.0) < 1e-6);

  // 2. collectTokenHistoryAsync 端到端验证：1 次成功 + 1 次 300s 超时失败 + 1 次非首步断缓存冷读
  try {
    const lines = [
      JSON.stringify({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-25T02:00:00Z',
        model: 'gemini-4-neon',
        input_tokens: 100_000,
        cache_read_tokens: 0,
        output_tokens: 1_000
      }),
      JSON.stringify({
        step_index: 2,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-25T02:05:00Z',
        model: 'gemini-4-neon',
        input_tokens: 1_000_000,
        cache_read_tokens: 0,
        output_tokens: 0,
        error: 'context deadline exceeded'
      }),
      JSON.stringify({
        step_index: 3,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-25T02:06:00Z',
        model: 'gemini-4-neon',
        input_tokens: 90_000,
        cache_read_tokens: 10_000,
        output_tokens: 1_000
      })
    ];
    fs.writeFileSync(path.join(logsDir, 'transcript.jsonl'), lines.join('\n') + '\n', 'utf8');

    const hist = await collector.collectTokenHistoryAsync({
      force: true,
      agDir,
      agCliDir: cliDir,
      userStatus: { userTier: { name: 'Pro' }, planStatus: { availablePromptCredits: 100 } }
    });

    const dayRec = hist.dailyCostBySource?.all?.['2026-12-25'];
    assert.ok(dayRec, '必须生成 2026-12-25 权威按日成本记录');
    assert.equal(dayRec.effectiveCallsCount, 2);
    assert.equal(dayRec.failedCallsCount, 1);
    assert.ok(Math.abs(dayRec.failedCostUSD - 3.0) < 1e-4, `失败超时 $3.00 须单列，got ${dayRec.failedCostUSD}`);
    // 有效花费: step1 (0.1*3 + 0.001*15 = 0.315) + step3 (0.09*3 + 0.01*0.15 + 0.001*15 = 0.2865) = 0.6015
    assert.ok(Math.abs(dayRec.pricedCostUSD - 0.6015) < 1e-4, `有效主账应为 0.6015, got ${dayRec.pricedCostUSD}`);
    assert.ok(Math.abs(dayRec.hybridCostUSD - 0.6015) < 1e-4, `混合日账应等于有效花费（失败未算残差）, got ${dayRec.hybridCostUSD}`);
    // step3 为非首步、总输入 100K >= 20K 且命中 10% < 80% -> 应产生实测断缓存损耗 (90K - 5K) * (3 - 0.15) / 1e6 = 0.24225
    assert.equal(dayRec.coldMissCallsCount, 1);
    assert.ok(Math.abs(dayRec.coldMissLossUSD - 0.24225) < 1e-4, `got ${dayRec.coldMissLossUSD}`);
    assert.ok(Math.abs(hist.costEstimate.pricedCostUSD - 0.6015) < 1e-4);
    assert.equal(hist.costEstimate.failedCallsCount, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('H7 & M1 & M4: swarm 子代理识别、>200K 单次阶梯价与 responseTokens 不误回退', () => {
  // M1: calculateReferenceModelCost 单次 >200K 启用高阶梯价，聚合口径不误触发
  const proUnder = core.calculateReferenceModelCost(
    { inputTokens: 100_000, cacheTokens: 0, outputTokens: 0 },
    'gemini-3.1-pro-preview',
    { pricingDate: '2026-12-25', singleRequest: true }
  );
  const proOver = core.calculateReferenceModelCost(
    { inputTokens: 300_000, cacheTokens: 0, outputTokens: 0 },
    'gemini-3.1-pro-preview',
    { pricingDate: '2026-12-25', singleRequest: true }
  );
  const proAgg = core.calculateReferenceModelCost(
    { inputTokens: 300_000, cacheTokens: 0, outputTokens: 0 },
    'gemini-3.1-pro-preview',
    { pricingDate: '2026-12-25', isAggregate: true }
  );
  assert.equal(proUnder.matchedTier.inputPerMillion, 2.0);
  assert.equal(proOver.matchedTier.inputPerMillion, 4.0);
  assert.equal(proAgg.matchedTier.inputPerMillion, 2.0);

  // M4: 纯思考输出 (thinking === output) 时 responseTokens 必须为 0
  const thinkOnly = core.parseGeneratorCall({
    stepIndices: [1],
    created_at: '2026-12-25T10:00:00Z',
    chatModel: {
      model: 'gemini-4-neon',
      usage: { responseId: 'resp-think-only', inputTokens: 1000, outputTokens: 800, thinkingOutputTokens: 800 }
    }
  }, 'cid-t', 'desktop');
  assert.equal(thinkOnly.responseTokens, 0);

  const sumThinkOnly = core.summarize({
    chatModel: {
      model: 'gemini-4-neon',
      usage: { inputTokens: 1000, outputTokens: 800, thinkingOutputTokens: 800 }
    }
  });
  assert.equal(sumThinkOnly.speed.responseTokens, 0);

  // H7: parseTranscriptForSessionTimeline 识别 swarm 工具调用与 child conversationId
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-swarm-h7-'));
  const mainCid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const workerCid = '99999999-8888-7777-6666-555555555555';
  const tp = path.join(tmpDir, 'transcript.jsonl');
  try {
    fs.writeFileSync(tp, [
      JSON.stringify({ step_index: 0, type: 'USER_INPUT', created_at: '2026-12-25T03:00:00Z', content: 'start swarm' }),
      JSON.stringify({
        step_index: 1,
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-25T03:00:05Z',
        model: 'gemini-4-neon',
        input_tokens: 1000,
        output_tokens: 100,
        tool_calls: [{ name: 'swarm', args: { action: 'add', name: 'auditor', brief: 'audit pricing' } }]
      }),
      JSON.stringify({
        step_index: 2,
        type: 'TOOL_RESULT',
        created_at: '2026-12-25T03:00:06Z',
        content: `Spawned worker auditor (conversationId: ${workerCid})`
      })
    ].join('\n') + '\n', 'utf8');
    const parsed = collector.parseTranscriptForSessionTimeline(tp, mainCid, tmpDir, 'desktop');
    assert.equal(parsed.subagentLinks.length, 1);
    assert.equal(parsed.subagentLinks[0].childCid, workerCid);
    assert.equal(parsed.subagentLinks[0].parentStepIndex, 1);
    assert.equal(parsed.subagentLinks[0].subagentRole, 'auditor');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('H11 & 方案 A: 渲染产物彻底清除 4x 权重误导文案与所有拍脑袋经验倍率，项目 4/6 仅展示实测指标', () => {
  const rendererPath = path.join(__dirname, 'meter-renderer.js');
  const src = fs.readFileSync(rendererPath, 'utf8');

  // H11: 严禁残留任何子代理 4x 订阅权重文案
  assert.doesNotMatch(src, /4×\s*权重|按\s*4×/, '构建产物中不得残留任何失实的子代理 4x 权重文案');
  // 方案 A: 严禁残留已废除的经验倍率常量
  assert.doesNotMatch(src, /SYS_PREFIX_CACHE_FLOOR|CARBON_THINKING_MULT|NEON_MED_OUT_FACTOR/, '不得残留已废除的经验倍率常量');
  // L1: 严禁残留 6.67 汇率兜底
  assert.doesNotMatch(src, /:\s*6\.67\b/, '不得残留 6.67 异常汇率兜底');
  // 方案 A 标题已切换为纯实测口径
  assert.match(src, /本会话消耗实测诊断/);
  assert.match(src, /所选周期消耗实测分析/);
});

test('H3 & H7 & H10 & L4 & 方案 A (渲染器实跑): 权威按日成本对齐 4 卡/热力图/周期卡、失败调用剔除、子代理按轮归属与 Turn Footer 保留 span', () => {
  const rendererSrc = fs.readFileSync(path.join(__dirname, 'meter-renderer.js'), 'utf8');
  const elements = new Map();
  const docElements = new Map();
  const makeEl = (tag = 'div') => {
    const attrs = new Map();
    const listeners = new Map();
    const props = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      style: {
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [],
      hidden: false,
      _textContent: '',
      get textContent() {
        if (this.children.length > 0 && !this._textContent) {
          return this.children.map(c => (typeof c === 'string' ? c : (c.textContent ?? c.nodeValue ?? ''))).join('');
        }
        return this._textContent;
      },
      set textContent(v) {
        this._textContent = String(v ?? '');
        this.children = [];
      },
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
        toggle(c, on) {
          if (on === undefined) on = !this.contains(c);
          if (on) this.add(c); else this.remove(c);
        },
        contains(c) { return (attrs.get('class') || '').split(/\s+/).includes(c); }
      },
      addEventListener(type, fn) { listeners.set(type, fn); },
      removeEventListener(type) { listeners.delete(type); },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id' && v) docElements.set(String(v), el); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(x) { if (x) { x.parentElement = this; this.children.push(x); } return x; },
      prepend(x) { if (x) { x.parentElement = this; this.children.unshift(x); } },
      replaceChildren(...nodes) { this._textContent = ''; this.children = []; for (const n of nodes) this.appendChild(n); },
      querySelectorAll() { return []; },
      querySelector(sel) {
        if (sel === '.ag-cm-turn-footer') return this.children.find(c => c.className === 'ag-cm-turn-footer') || null;
        return null;
      },
      closest() { return null; },
      remove() {},
      click() { listeners.get('click')?.({ stopPropagation() {} }); }
    };
    return el;
  };

  const root = {
    getElementById(id) {
      if (!elements.has(id)) {
        const el = makeEl('div');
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
    row: makeEl('div'),
    get firstElementChild() { return this.row; },
    getAttribute: () => null,
    clientWidth: 600
  };
  let first = true;
  const host = makeEl('div');
  host.attachShadow = () => root;
  const store = new Map();
  const activeTimeouts = new Set();
  const activeIntervals = new Set();
  const trackedSetTimeout = (fn, ms, ...args) => {
    const id = setTimeout(() => { activeTimeouts.delete(id); fn(...args); }, ms);
    if (typeof id.unref === 'function') id.unref();
    activeTimeouts.add(id);
    return id;
  };
  const trackedClearTimeout = (id) => { activeTimeouts.delete(id); clearTimeout(id); };
  const trackedSetInterval = (fn, ms, ...args) => {
    const id = setInterval(fn, ms, ...args);
    if (typeof id.unref === 'function') id.unref();
    activeIntervals.add(id);
    return id;
  };
  const trackedClearInterval = (id) => { activeIntervals.delete(id); clearInterval(id); };

  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/audit-renderer-sess', search: '' },
    localStorage: {
      getItem: k => (store.has(k) ? String(store.get(k)) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    window: {
      location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/audit-renderer-sess', search: '' },
      addEventListener() {},
      removeEventListener() {},
      contextMeterAPI: { saveSettings: async () => ({ ok: true }) }
    },
    document: {
      body: makeEl('body'),
      head: makeEl('head'),
      documentElement: makeEl('html'),
      createElement(tag) {
        if (first) { first = false; return host; }
        return makeEl(tag);
      },
      createTextNode(txt) { return { nodeType: 3, nodeValue: String(txt ?? ''), textContent: String(txt ?? '') }; },
      getElementById: id => docElements.get(id) || null,
      querySelectorAll: sel => {
        if (sel && sel.includes('cascade-system-message-toolbar')) return [tbMain];
        if (sel && sel.includes('.ag-cm-turn-footer')) return [tbMain.row.children[0]].filter(Boolean);
        return [];
      },
      querySelector: sel => (sel && sel.includes('.ag-cm-turn-footer') ? (tbMain.row.children[0] || null) : null),
      addEventListener() {},
      removeEventListener() {}
    },
    setTimeout: trackedSetTimeout,
    clearTimeout: trackedClearTimeout,
    setInterval: trackedSetInterval,
    clearInterval: trackedClearInterval,
    __AGContextMeterCore: core,
    console
  };

  vm.createContext(sandbox);
  vm.runInContext(rendererSrc, sandbox);
  const api = sandbox.__AGContextMeter;

  try {
    // 1. H10 + 方案 A (项目 4) + L4 (Turn Footer 保留 span 不被 textContent 覆写抹除)
    api.setComposerStateForTest({
      sessionCalls: [
        {
          callId: 'c-ok-1',
          model: 'gemini-4-neon',
          modelLabel: 'Gemini 4 Neon (High)',
          inputTokens: 100_000,
          cacheReadTokens: 0,
          outputTokens: 1_000,
          date: '2026-12-25',
          status: 'final'
        },
        {
          callId: 'c-timeout-2',
          model: 'gemini-4-neon',
          modelLabel: 'Gemini 4 Neon (High)',
          inputTokens: 1_000_000,
          cacheReadTokens: 0,
          outputTokens: 0,
          date: '2026-12-25',
          status: 'final',
          outcomeStatus: 'network',
          error: 'context deadline exceeded'
        },
        {
          callId: 'c-miss-3',
          model: 'gemini-4-neon',
          modelLabel: 'Gemini 4 Neon (High)',
          inputTokens: 90_000,
          cacheReadTokens: 10_000,
          outputTokens: 1_000,
          date: '2026-12-25',
          status: 'final'
        }
      ],
      sessionStats: { usedTokens: 100_000, limitTokens: 200_000, turnCount: 1, stepCount: 3 }
    });

    // L4: Turn Footer 在中文模式下使用 replaceChildren 构造子 span 后，不得被 badge.textContent = text 抹除子 span
    const badge = tbMain.row.children[0];
    assert.ok(badge, '应渲染 Turn Footer 徽标');
    assert.ok(badge.children.some(c => c.className === 'ag-tf-lbl'), '必须保留 .ag-tf-lbl span');
    assert.ok(badge.children.some(c => c.className === 'ag-tf-price'), '必须保留 .ag-tf-price span');
    assert.doesNotMatch(badge.title || '', /4×/, 'Turn Footer 提示严禁出现 4x 权重');

    // 方案 A 项目 4: 应剔除 1 次超时失败，且不包含任何虚构倍率
    const raReason = elements.get('ctx-ra-reason')?.textContent || '';
    assert.match(raReason, /剔除\s*1\s*次失败|剥离\s*1\s*次失败/, '项目 4 诊断必须明确汇报剔除的 1 次超时失败');
    assert.match(elements.get('ctx-ra-rule')?.textContent || '', /纯实测|100% 基于本会话真实请求/);

    // 2. H3 + 方案 A (项目 6): 注入权威 dailyCostMap 后 4 卡与热力图周期卡完全对齐
    const now = new Date();
    const ymd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    api.applyTokenHistoryPayload({
      schemaVersion: '0.9.3',
      firstUseDate: ymd,
      dailyMap: { [ymd]: { total: 202_000, input: 190_000, cache: 10_000, output: 2_000, steps: 2 } },
      dailyMapBySource: {
        all: { [ymd]: { total: 202_000, input: 190_000, cache: 10_000, output: 2_000, steps: 2 } },
        desktop: { [ymd]: { total: 202_000, input: 190_000, cache: 10_000, output: 2_000, steps: 2 } },
        cli: {}
      },
      dailyCostBySource: {
        all: {
          [ymd]: {
            pricedCostUSD: 0.6015,
            residualCostUSD: 0,
            hybridCostUSD: 0.6015,
            failedCostUSD: 3.0,
            failedCallsCount: 1,
            effectiveCallsCount: 2,
            coldMissLossUSD: 0.24225,
            coldMissCallsCount: 1,
            byCategoryCostUSD: {
              inputUSD: 0.57,
              cacheWriteUSD: 0,
              cacheReadUSD: 0.0015,
              outputUSD: 0.03,
              hybridInputUSD: 0.57,
              hybridCacheWriteUSD: 0,
              hybridCacheReadUSD: 0.0015,
              hybridOutputUSD: 0.03
            },
            byModelCostUSD: {
              'gemini-4-neon:high': { costUSD: 0.6015, calls: 2, tokens: 202_000, modelKey: 'gemini-4-neon', modelLabel: 'Gemini 4 Neon (High)' }
            }
          }
        },
        desktop: {},
        cli: {}
      },
      summary: { grandTotalTokens: 202_000, todayTokens: 202_000, monthTokens: 202_000, yearTokens: 202_000, totalConversations: 1 }
    });

    // 今日卡片费用应精确等于权威 dailyCostMap 的 $0.60（剔除了 $3.00 超时失败）
    assert.match(elements.get('t-today-cost')?.textContent || '', /0\.60/, `今日卡片应显示 $0.60，实际: ${elements.get('t-today-cost')?.textContent}`);
    assert.match(elements.get('t-total-cost')?.textContent || '', /0\.60/, `累计卡片应与今日对齐显示 $0.60，实际: ${elements.get('t-total-cost')?.textContent}`);
    assert.match(elements.get('h-pa-title')?.textContent || '', /所选周期消耗实测分析/);
    assert.match(elements.get('h-pa-reason')?.textContent || '', /剥离\s*1\s*次失败/);

    // 未知模型只展示单列参考，四张卡、热力图汇总与周期分析不得混入旧混合金额。
    const unknown = { total: 110000, input: 100000, output: 10000, cache: 0, steps: 1 };
    const day = { pricedCostUSD: 0, residualCostUSD: 0.1125, hybridCostUSD: 0.1125,
      unpricedEffectiveCallsCount: 1, unpricedTokens: 110000, effectiveCallsCount: 1,
      byCategoryCostUSD: { inputUSD: 0, hybridInputUSD: 0.075, outputUSD: 0, hybridOutputUSD: 0.0375 } };
    api.applyTokenHistoryPayload({
      schemaVersion: '0.9.3', firstUseDate: ymd, dailyMap: { [ymd]: unknown },
      dailyMapBySource: { all: { [ymd]: unknown }, desktop: { [ymd]: unknown }, cli: {} },
      dailyCostBySource: { all: { [ymd]: day }, desktop: { [ymd]: day }, cli: {} },
      summary: { grandTotalTokens: 110000, todayTokens: 110000, monthTokens: 110000, yearTokens: 110000, totalConversations: 1 }
    });
    for (const id of ['t-today-cost', 't-month-cost', 't-year-cost', 't-total-cost', 'h-sum-cost']) {
      assert.doesNotMatch(elements.get(id).textContent, /0\.11/, id);
      assert.match(elements.get(id).title, /未计价.*110,000.*Flash.*0\.1125/, id);
    }
    assert.match(elements.get('h-pa-reason').textContent, /未计价.*Flash.*0\.1125/);
  } finally {
    try { api?.dispose?.(); } catch { }
    for (const id of activeTimeouts) clearTimeout(id);
    for (const id of activeIntervals) clearInterval(id);
  }
});
