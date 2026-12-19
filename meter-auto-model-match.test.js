const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('./meter-core');

test('Gemini Helium (M556-M559) 官方定价、配额共享池与模型归一化回归', () => {
  core.resetDynamicModelAliases();
  for (const id of [
    'MODEL_PLACEHOLDER_M556',
    'MODEL_PLACEHOLDER_M557',
    'MODEL_PLACEHOLDER_M558',
    'MODEL_PLACEHOLDER_M559',
    'gemini-helium-high',
    'Gemini Helium (Medium)',
    'Gemini 4 He'
  ]) {
    assert.equal(core.normalizeModelId(id), 'gemini-helium', `expected ${id} -> gemini-helium`);
  }

  assert.equal(core.getModelPoolKey({ modelId: 'gemini-helium-high', label: 'Gemini Helium (High)', modelOrAlias: { model: 'MODEL_PLACEHOLDER_M556' } }), 'gemini-helium');
  assert.equal(core.getSharedQuotaGroupKey({ modelId: 'gemini-helium-high', label: 'Gemini Helium (High)', modelOrAlias: { model: 'MODEL_PLACEHOLDER_M556' } }), 'shared_gemini_main');

  const calc = core.calculateRequestApiCost({
    model: 'MODEL_PLACEHOLDER_M556',
    inputTokens: 1_000_000,
    cacheReadTokens: 1_000_000,
    outputTokens: 1_000_000,
    date: '2026-12-19'
  });
  assert.equal(calc.isPriced, true);
  assert.equal(calc.modelKey, 'gemini-helium');
  assert.ok(Math.abs(calc.costUSD - (1.50 + 0.075 + 7.50)) < 1e-6);
});

test('未来新模型自动学习：从宿主 cascadeModelConfigs & noticeText 自动发现占位符、血缘链与路由角色', () => {
  core.resetDynamicModelAliases();
  try {
    const mockConfigs = [
      {
        modelId: 'gemini-4-hydrogen-high',
        label: 'Gemini Hydrogen (High)',
        modelOrAlias: { model: 'MODEL_PLACEHOLDER_M525' },
        noticeText: 'The precursor to Lithium for speed and efficiency'
      },
      {
        modelId: 'gemini-lithium-high',
        label: 'Gemini Lithium (High)',
        modelOrAlias: { model: 'MODEL_PLACEHOLDER_M777' }
      },
      {
        modelId: 'gemini-pro-orchestrator-neon',
        label: 'Orchestrator (Neon)',
        modelOrAlias: { model: 'MODEL_PLACEHOLDER_M537' },
        noticeText: 'Neon that may offload routine steps to Lithium. Same Neon-level quality, fewer tokens used.'
      }
    ];
    const reg = core.registerDynamicModelAliases(mockConfigs, null);
    assert.equal(reg.changed, true);

    // 1. 占位符自动反查展示名
    assert.equal(core.lookupModelDisplayLabel({ modelExactId: 'MODEL_PLACEHOLDER_M777' }), 'Gemini Lithium (High)');

    // 2. 在线价目尚未收录时，通过血缘链/同档匹配自动对标 Hydrogen / Helium 费率 ($1.50 / $7.50 / $0.075)
    assert.equal(core.inferModelPeerFallback('MODEL_PLACEHOLDER_M777'), 'gemini-4-hydrogen');
    const refCalc = core.calculateReferenceModelCost(
      { inputTokens: 1_000_000, cacheTokens: 1_000_000, outputTokens: 1_000_000 },
      'MODEL_PLACEHOLDER_M777',
      { pricingDate: '2026-12-20' }
    );
    assert.equal(refCalc.isPeerFallback, true);
    assert.equal(refCalc.modelKey, 'gemini-4-hydrogen');
    assert.ok(Math.abs(refCalc.totalCostUSD - 9.075) < 1e-6);

    // 3. 路由角色自动升级为 Lithium 执行器
    const roles = core.resolveAutoRouteRoles(mockConfigs, []);
    assert.equal(roles.fastLabel, 'Lithium');
    assert.equal(roles.mainLabel, 'Neon');
  } finally {
    core.resetDynamicModelAliases();
  }
});

test('同档自动匹配：Neon ↔ Argon 与未来元素新模型 (Krypton) 自动回退同档费率', () => {
  core.resetDynamicModelAliases();
  // 未来元素新模型在 models.dev 收录前自动按 Neon 同档估算 ($3/$15/$0.15)
  assert.equal(core.inferModelPeerFallback('Gemini Krypton (High)'), 'gemini-4-neon');
  const krCost = core.calculateReferenceModelCost(
    { inputTokens: 1_000_000, cacheTokens: 0, outputTokens: 0 },
    'Gemini Krypton (High)',
    { pricingDate: '2026-12-20' }
  );
  assert.equal(krCost.isPeerFallback, true);
  assert.equal(krCost.modelKey, 'gemini-4-neon');
  assert.ok(Math.abs(krCost.totalCostUSD - 3.0) < 1e-6);

  // 账号仅有 Argon 时主力路由自动对齐 Argon；有 Helium 时轻量路由自动升级 Helium
  const rolesArgonHelium = core.resolveAutoRouteRoles([
    { modelId: 'gemini-4-argon-high', label: 'Gemini 4 Argon (High)' },
    { modelId: 'gemini-helium-high', label: 'Gemini Helium (High)' }
  ], []);
  assert.equal(rolesArgonHelium.mainKey, 'gemini-4-argon');
  assert.equal(rolesArgonHelium.mainLabel, 'Argon');
  assert.equal(rolesArgonHelium.fastKey, 'gemini-helium');
  assert.equal(rolesArgonHelium.fastLabel, 'Helium');

  // 无配置未就绪时默认展示最新一代 Helium，且若后续 Neon/Carbon 出现新继任者也会自动滚到最新
  const defaultRoles = core.resolveAutoRouteRoles([], []);
  assert.equal(defaultRoles.fastLabel, 'Helium');
  assert.equal(defaultRoles.mainLabel, 'Neon');

  const futureMainRoles = core.resolveAutoRouteRoles([], [], {
    baseModels: [
      { variants: [{ modelId: 'gemini-4-neon-high', label: 'Gemini Neon (High)', noticeText: 'The precursor to Krypton for reasoning' }] },
      { variants: [{ modelId: 'gemini-krypton-high', label: 'Gemini Krypton (High)' }] }
    ]
  });
  assert.equal(futureMainRoles.mainLabel, 'Krypton');
  core.resetDynamicModelAliases();
});
