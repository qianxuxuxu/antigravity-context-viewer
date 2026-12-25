'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFileSync } = require('child_process');

const health = require('./meter-config-health');
const cli = require('./cli');

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function createIsolatedFixture(prefix = 'ag-health-test-') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const homeDir = path.join(root, 'home');
  const configDir = path.join(homeDir, '.gemini', 'config');
  const appDataDir = path.join(homeDir, '.gemini', 'antigravity');
  const workspaceDir = path.join(root, 'workspace');
  fs.mkdirSync(configDir, { recursive: true });
  fs.mkdirSync(appDataDir, { recursive: true });
  fs.mkdirSync(path.join(workspaceDir, '.git'), { recursive: true });
  return {
    root,
    homeDir,
    configDir,
    appDataDir,
    workspaceDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    }
  };
}

function snapshotTree(dir) {
  const result = [];
  const walk = cur => {
    const entries = fs.readdirSync(cur, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      const full = path.join(cur, ent.name);
      const st = fs.statSync(full);
      result.push(`${path.relative(dir, full)}:${ent.isDirectory() ? 'D' : 'F'}:${st.size}`);
      if (ent.isDirectory()) walk(full);
    }
  };
  walk(dir);
  return result;
}

test('1. 健康隔离配置应返回 ok 且严格 100% 只读不修改磁盘文件', () => {
  const fx = createIsolatedFixture('ag-health-ok-');
  try {
    writeText(path.join(fx.configDir, 'AGENTS.md'), '# Global Rules\nKeep edits minimal.\n');
    writeText(path.join(fx.workspaceDir, 'AGENTS.md'), '# Repo Rules\nRun tests before commit.\n');
    writeText(
      path.join(fx.workspaceDir, '.agents', 'rules', 'ts-only.md'),
      '---\ntrigger: glob\nglobs: "**/*.ts"\n---\nUse strict types.\n'
    );
    writeText(
      path.join(fx.configDir, 'skills', 'code-review', 'SKILL.md'),
      '---\nname: code-review\ndescription: >-\n  Review code diffs for correctness and security.\n---\n# Code Review\n'
    );
    writeText(
      path.join(fx.configDir, 'mcp_config.json'),
      JSON.stringify({
        mcpServers: {
          demo: {
            command: 'node',
            args: ['server.js'],
            tools: { ping: { eager: true } }
          }
        }
      })
    );
    writeText(
      path.join(fx.appDataDir, 'mcp', 'demo', 'ping.json'),
      JSON.stringify({ name: 'ping', description: 'Ping server', parameters: { type: 'object' } })
    );
    writeText(
      path.join(fx.workspaceDir, '.agents', 'agents', 'reviewer.md'),
      '---\nname: reviewer\ndescription: Read-only reviewer\ntools: [read_file, search_web, mcp_demo_ping]\n---\nReview carefully.\n'
    );

    const beforeTree = snapshotTree(fx.root);
    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });
    const afterTree = snapshotTree(fx.root);

    assert.deepEqual(afterTree, beforeTree, '诊断模块绝不能创建或修改任何文件');
    assert.equal(report.readOnly, true);
    assert.equal(report.status, 'ok');
    assert.equal(report.rules.status, 'ok');
    assert.equal(report.rules.alwaysOnCount, 2);
    assert.equal(report.rules.conditionalCount, 1);
    assert.equal(report.customization.status, 'ok');
    assert.equal(report.customization.breakdown.skills.activeCount, 1);
    assert.equal(report.customization.breakdown.mcp.cachedSchemaServerCount, 1);
    assert.equal(report.customization.breakdown.mcp.eagerToolCount, 1);
    assert.equal(report.customization.breakdown.subagents.g08IssueCount, 0);
    // 宿主内部状态始终诚实标记为 unverified
    assert.equal(report.hostVerification.status, 'unverified');
    assert.ok(report.hostVerification.items.length >= 3);
  } finally {
    fx.cleanup();
  }
});

test('2. 规则单文件 24,000 UTF-8 字节精准检测（含中文 3 字节与 @[label](path) 展开）', () => {
  const fx = createIsolatedFixture('ag-health-24kb-');
  try {
    // 中文 7000 字 = 21,000 UTF-8 字节（>= 19,200 预警线，<= 24,000 红线），若误按 chars 统计则会漏报！
    const warnChinese = '规'.repeat(7000);
    assert.equal(warnChinese.length, 7000);
    assert.equal(Buffer.byteLength(warnChinese, 'utf8'), 21000);
    writeText(path.join(fx.workspaceDir, 'AGENTS.md'), warnChinese);

    // 中文 8500 字 = 25,500 UTF-8 字节（> 24,000 红线 -> risk_evicted）
    const overChinese = '严'.repeat(8500);
    writeText(path.join(fx.configDir, 'AGENTS.md'), overChinese);

    // 通过 @[part](./part.md) 展开后超出 24,000 B；同时验证代码块和行内代码中的示例不误报缺失引用
    writeText(path.join(fx.workspaceDir, '.agents', 'rules', 'part-big.txt'), 'A'.repeat(24500));
    writeText(
      path.join(fx.workspaceDir, '.agents', 'rules', 'with-include.md'),
      [
        '---',
        'trigger: always_on',
        '---',
        '说明：`@[示例](./does-not-exist-inline.md)` 不应被当成真实引用。',
        '```md',
        '@[代码块示例](./does-not-exist-fence.md)',
        '```',
        '真实展开：@[大块规则](./part-big.txt)'
      ].join('\n')
    );

    // 真实失效引用 -> warning
    writeText(
      path.join(fx.workspaceDir, '.agents', 'rules', 'broken-inc.md'),
      '---\ntrigger: model_decision\ndescription: Broken ref test\n---\n请加载 @[丢失](./missing-file.md)\n'
    );

    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    const wsRule = report.rules.items.find(r => r.displayPath === '<workspace>/AGENTS.md');
    const glRule = report.rules.items.find(r => r.displayPath === '~/.gemini/config/AGENTS.md');
    const incRule = report.rules.items.find(r => r.displayPath.endsWith('with-include.md'));
    const brkRule = report.rules.items.find(r => r.displayPath.endsWith('broken-inc.md'));

    assert.equal(wsRule.effectiveUtf8Bytes, 21000);
    assert.equal(wsRule.status, 'warning');

    assert.equal(glRule.effectiveUtf8Bytes, 25500);
    assert.equal(glRule.status, 'risk_evicted');

    assert.ok(incRule.effectiveUtf8Bytes > 24000, '展开 @[label](path) 后应触发 >24,000 B');
    assert.equal(incRule.brokenIncludes.length, 0, '代码块与行内代码中的 @[...] 不应误报失效引用');
    assert.equal(incRule.status, 'risk_evicted');

    assert.equal(brkRule.brokenIncludes.length, 1);
    assert.equal(brkRule.status, 'warning');
    assert.equal(report.rules.overFileLimitCount, 2);
    assert.equal(report.rules.nearFileLimitCount, 1);
  } finally {
    fx.cleanup();
  }
});

test('3. always_on 常驻规则 20,000 Token 降级红线与条件/内置规则豁免验证', () => {
  const fx = createIsolatedFixture('ag-health-rules-20k-');
  try {
    // 每个文件 5,000 个中文字符（15,000 B < 24KB，约 6,000 Token），4 个共约 24,000 Token > 20,000
    for (let i = 1; i <= 4; i++) {
      writeText(
        path.join(fx.configDir, 'rules', `always-${i}.md`),
        `---\ntrigger: always_on\n---\n${'条'.repeat(5000)}\n`
      );
    }
    // 条件规则（glob）与内置插件规则均不计入 always_on 20K 预算
    writeText(
      path.join(fx.configDir, 'rules', 'cond-large.md'),
      `---\ntrigger: glob\nglobs: "**/*.py"\n---\n${'条'.repeat(5000)}\n`
    );
    writeText(
      path.join(fx.appDataDir, 'builtin', 'plugins', 'core-builtin', 'rules', 'AGENTS.md'),
      `# Builtin Exempt\n${'内'.repeat(5000)}\n`
    );

    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    assert.equal(report.rules.alwaysOnCount, 4);
    assert.equal(report.rules.conditionalCount, 1);
    assert.equal(report.rules.builtinExemptCount, 1);
    assert.equal(report.rules.overFileLimitCount, 0);
    assert.ok(report.rules.alwaysOnEstimatedTokens > 20000);
    assert.equal(report.rules.budgetStatus, 'risk_evicted');
    assert.ok(report.rules.demotionCandidateCount >= 1);
    assert.equal(report.rules.items.find(r => r.displayPath.endsWith('cond-large.md')).status, 'ok');
    assert.equal(report.rules.items.find(r => r.displayPath.endsWith('always-4.md')).demotionCandidate, true);
    assert.equal(report.rules.items.find(r => r.displayPath.endsWith('always-4.md')).status, 'risk_evicted');
  } finally {
    fx.cleanup();
  }
});

test('4. 嵌套子目录孤立规则检测与工作区祖先链精确回溯', () => {
  const fx = createIsolatedFixture('ag-health-orphans-');
  try {
    writeText(path.join(fx.workspaceDir, 'AGENTS.md'), '# Root Active Rule\n');
    writeText(path.join(fx.workspaceDir, 'packages', 'api', 'AGENTS.md'), '# Nested API Rule\n');
    writeText(path.join(fx.workspaceDir, 'services', 'billing', 'GEMINI.md'), '# Nested Billing Rule\n');
    writeText(path.join(fx.workspaceDir, 'apps', 'web', '.agents', 'rules', 'web.md'), '# Nested Dot Rules\n');
    writeText(path.join(fx.workspaceDir, '.agents', 'rules', 'sub', 'deep.md'), '# Nested Inside rules/\n');
    // 忽略目录内的文件不得误报
    writeText(path.join(fx.workspaceDir, 'node_modules', 'some-pkg', 'AGENTS.md'), '# Ignored\n');
    writeText(path.join(fx.workspaceDir, 'dist', 'AGENTS.md'), '# Ignored Build\n');

    const rootReport = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    assert.equal(rootReport.rules.nestedOrphansStatus, 'warning');
    assert.equal(rootReport.rules.nestedOrphanCount, 4);
    const orphanPaths = rootReport.rules.nestedOrphanRules.map(o => o.displayPath).sort();
    assert.ok(orphanPaths.some(p => p.endsWith('packages/api/AGENTS.md')));
    assert.ok(orphanPaths.some(p => p.endsWith('services/billing/GEMINI.md')));
    assert.ok(orphanPaths.some(p => p.endsWith('apps/web/.agents/rules/web.md')));
    assert.ok(orphanPaths.some(p => p.endsWith('.agents/rules/sub/deep.md')));
    assert.equal(orphanPaths.some(p => p.includes('node_modules') || p.includes('/dist/')), false);

    // 若从子目录 packages/api 启动工作区，应向上回溯同时激活 packages/api/AGENTS.md 与根 AGENTS.md，
    // 仅保留祖先仓库根 .agents/rules/sub/deep.md 为 nested_rules_subdir 孤立规则，不再误报其他分支子目录
    const subReport = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: path.join(fx.workspaceDir, 'packages', 'api')
    });
    assert.equal(subReport.rules.alwaysOnCount, 2);
    assert.ok(subReport.rules.items.some(r => r.displayPath === '<workspace>/AGENTS.md'));
    assert.ok(subReport.rules.items.some(r => r.displayPath === '<repo>/AGENTS.md'));
    assert.equal(subReport.rules.nestedOrphanCount, 1);
    assert.equal(subReport.rules.nestedOrphanRules[0].kind, 'nested_rules_subdir');
    assert.equal(subReport.rules.nestedOrphanRules[0].displayPath, '<repo>/.agents/rules/sub/deep.md');
  } finally {
    fx.cleanup();
  }
});

test('5. 自定义配置 20K 共享预算体检（Skills 淘汰推演 + 停用插件剔除 + skills.json + Legacy Workflows）', () => {
  const fx = createIsolatedFixture('ag-health-custom-20k-');
  try {
    // 1 个高优先级工作区 Skill
    writeText(
      path.join(fx.workspaceDir, '.agents', 'skills', 'ws-core', 'SKILL.md'),
      '---\nname: ws-core\ndescription: Workspace core skill stays high priority.\n---\n# WS Core\n'
    );

    // 全局启用插件放置 30 个长中文描述 Skills（每个约 720 Token -> 合计约 21,600 Token > 20,000）
    writeText(
      path.join(fx.configDir, 'plugins', 'heavy-pack', 'plugin.json'),
      JSON.stringify({ name: 'heavy-pack' })
    );
    for (let i = 1; i <= 30; i++) {
      const idx = String(i).padStart(2, '0');
      writeText(
        path.join(fx.configDir, 'plugins', 'heavy-pack', 'skills', `skill-${idx}`, 'SKILL.md'),
        `---\nname: skill-${idx}\ndescription: "${'详'.repeat(600)}"\n---\n# Skill ${idx}\n`
      );
    }

    // 停用插件（经 config.json 关闭）不得计入活跃 20K 预算
    writeText(
      path.join(fx.configDir, 'plugins', 'disabled-pack', 'plugin.json'),
      JSON.stringify({ name: 'disabled-pack' })
    );
    writeText(
      path.join(fx.configDir, 'plugins', 'disabled-pack', 'skills', 'huge-off', 'SKILL.md'),
      `---\nname: huge-off\ndescription: "${'禁'.repeat(5000)}"\n---\n`
    );
    writeText(
      path.join(fx.configDir, 'config.json'),
      JSON.stringify({
        plugins: { 'disabled-pack': { enabled: false } },
        secretToken: 'SHOULD_NEVER_APPEAR_IN_REPORT_9988'
      })
    );

    // 通过 skills.json 注册外部目录并测试 exclude + 无 frontmatter 预警
    const extraSkillsDir = path.join(fx.root, 'shared-skills');
    writeText(
      path.join(extraSkillsDir, 'kept-skill', 'SKILL.md'),
      '---\nname: kept-skill\ndescription: Loaded via skills.json.\n---\n'
    );
    writeText(
      path.join(extraSkillsDir, 'excluded-skill', 'SKILL.md'),
      '---\nname: excluded-skill\ndescription: Must be excluded.\n---\n'
    );
    writeText(path.join(fx.configDir, 'skills', 'broken-no-fm', 'SKILL.md'), '# Missing Frontmatter\n');
    writeText(
      path.join(fx.configDir, 'skills.json'),
      JSON.stringify({
        entries: [{ path: extraSkillsDir, exclude: ['excluded-skill'] }]
      })
    );

    // Legacy workflow（应标记 warning 并计入共享预算）
    writeText(
      path.join(fx.configDir, 'global_workflows', 'old-release.md'),
      '---\nname: old-release\ndescription: Legacy release flow\n---\nStep 1\n'
    );

    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    assert.equal(report.customization.budgetStatus, 'risk_evicted');
    assert.ok(report.customization.totalEstimatedTokens > 20000);
    assert.ok(report.customization.evictionRiskSkills.length > 0, '超限时应标出最可能被淘汰的 Skills');
    assert.equal(
      report.customization.skills.some(s => s.name === 'huge-off'),
      false,
      '已停用插件的 Skill 不得计入活跃清单'
    );
    assert.equal(
      report.customization.skills.some(s => s.name === 'kept-skill'),
      true,
      'skills.json 声明的技能应被扫描'
    );
    assert.equal(
      report.customization.skills.some(s => s.name === 'excluded-skill'),
      false,
      'skills.json exclude 列表应生效'
    );
    // 工作区高优先级 Skill 应保留为 ok，低优先级尾部插件 Skill 被标为 risk_evicted
    const wsSkill = report.customization.skills.find(s => s.name === 'ws-core');
    assert.equal(wsSkill.status, 'ok');
    assert.equal(wsSkill.evictionCandidate, false);
    assert.ok(report.customization.evictionRiskSkills.every(s => s.status === 'risk_evicted'));
    assert.equal(report.customization.skills.find(s => s.dirName === 'broken-no-fm').status, 'warning');
    assert.equal(report.customization.breakdown.workflows.count, 1);
    assert.equal(report.customization.breakdown.workflows.status, 'warning');
    assert.equal(
      JSON.stringify(report).includes('SHOULD_NEVER_APPEAR_IN_REPORT_9988'),
      false,
      '绝不能泄露 config.json 中的非白名单敏感字段'
    );
  } finally {
    fx.cleanup();
  }
});

test('6. G08 自定义子代理 YAML 工具名校验（拼写错误、外部命名、未知工具与旧版 IDE unverified）', () => {
  const fx = createIsolatedFixture('ag-health-g08-');
  try {
    writeText(
      path.join(fx.configDir, 'mcp_config.json'),
      JSON.stringify({
        mcpServers: {
          cachedsrv: { command: 'node', args: ['a.js'] },
          liveonly: { command: 'node', args: ['b.js'] },
          offmcp: { command: 'node', args: ['c.js'], disabled: true }
        }
      })
    );
    writeText(
      path.join(fx.appDataDir, 'mcp', 'cachedsrv', 'query.json'),
      JSON.stringify({ name: 'query', description: 'Run query' })
    );

    // 子代理 A：包含拼写错误、大小写错误、外部工具名、未知工具、未声明/停用 MCP 工具、重复声明
    writeText(
      path.join(fx.workspaceDir, '.agents', 'agents', 'buggy-agent.md'),
      [
        '---',
        'name: buggy-agent',
        'description: Agent with broken tool names',
        'tools:',
        '  - read_file',
        '  - read_file',
        '  - read_flie',
        '  - Read_File',
        '  - Bash',
        '  - WebFetch',
        '  - totally_unknown_xyz',
        '  - mcp_ghost_ping',
        '  - mcp_offmcp_run',
        '  - mcp_cachedsrv_wrongtool',
        '---',
        'System prompt'
      ].join('\n')
    );

    // 子代理 B：旧版 IDE 工具名 + 未缓存的活跃 MCP 工具 + 通配符 -> unverified
    writeText(
      path.join(fx.configDir, 'agents', 'legacy-agent.md'),
      [
        '---',
        'name: legacy-agent',
        'description: Agent using legacy IDE and uncached MCP tools',
        'tools: [view_file, grep_search, mcp_liveonly_list, mcp_*]',
        '---',
        'System prompt'
      ].join('\n')
    );

    // 子代理 C：与内置子代理重名
    writeText(
      path.join(fx.configDir, 'agents', 'research.md'),
      '---\nname: research\ndescription: Collides with builtin\ntools: [read_file, mcp_cachedsrv_query]\n---\n'
    );

    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    const buggy = report.customization.subagents.find(a => a.name === 'buggy-agent');
    assert.equal(buggy.g08Status, 'warning');
    const codes = new Map(buggy.g08Issues.map(i => [`${i.tool}:${i.code}`, i]));
    assert.equal(codes.get('read_flie:G08_TOOL_TYPO')?.suggestedTool, 'read_file');
    assert.equal(codes.get('read_flie:G08_TOOL_TYPO')?.hangRisk, true);
    assert.equal(codes.get('Read_File:G08_TOOL_CASE_MISMATCH')?.suggestedTool, 'read_file');
    assert.equal(codes.get('Bash:G08_FOREIGN_TOOL_NAME')?.suggestedTool, 'run_command');
    assert.equal(codes.get('WebFetch:G08_FOREIGN_TOOL_NAME')?.suggestedTool, 'search_web');
    assert.equal(codes.get('totally_unknown_xyz:G08_UNKNOWN_TOOL')?.hangRisk, true);
    assert.equal(codes.get('mcp_ghost_ping:G08_UNDECLARED_MCP_TOOL')?.hangRisk, true);
    assert.equal(codes.get('mcp_offmcp_run:G08_DISABLED_MCP_TOOL')?.hangRisk, true);
    assert.equal(codes.get('mcp_cachedsrv_wrongtool:G08_MCP_TOOL_NOT_IN_CACHE')?.hangRisk, true);
    assert.ok(codes.has('read_file:G08_DUPLICATE_TOOL'));

    const legacy = report.customization.subagents.find(a => a.name === 'legacy-agent');
    assert.equal(legacy.g08Status, 'unverified');
    assert.equal(legacy.status, 'unverified');
    assert.ok(legacy.g08Issues.every(i => i.status === 'unverified'));

    const collided = report.customization.subagents.find(a => a.name === 'research');
    assert.equal(collided.g08Status, 'ok');
    assert.equal(collided.status, 'warning');
    assert.ok(collided.reasons.some(r => r.includes('内置子代理')));
  } finally {
    fx.cleanup();
  }
});

test('7. 四态 unverified 诚实标注与敏感凭据脱敏（MCP 无缓存、损坏 config.json、legacy SSE）', () => {
  const fx = createIsolatedFixture('ag-health-unverified-');
  try {
    // 损坏的 config.json -> 插件开关状态无法确认 (unverified)
    writeText(path.join(fx.configDir, 'config.json'), '{ broken json !!!');
    writeText(
      path.join(fx.configDir, 'plugins', 'my-plugin', 'plugin.json'),
      JSON.stringify({ name: 'my-plugin' })
    );
    // MCP 含 env/headers 敏感值 + 无本地缓存 + legacy SSE URL
    writeText(
      path.join(fx.configDir, 'mcp_config.json'),
      JSON.stringify({
        mcpServers: {
          remote_uncached: {
            url: 'https://mcp.example.com/mcp?apiKey=SECRET_QUERY_777',
            headers: { Authorization: 'Bearer TOP_SECRET_BEARER_888' }
          },
          legacy_sse: {
            url: 'https://legacy.example.com/sse',
            env: { TOKEN: 'SECRET_ENV_VAL_666' }
          }
        }
      })
    );

    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    assert.equal(report.paths.configJsonReadable, false);
    assert.equal(report.paths.configJsonStatus, 'unverified');
    assert.equal(report.plugins.items[0].enablementVerified, false);
    assert.equal(report.plugins.items[0].status, 'unverified');

    const uncached = report.customization.mcpServers.find(s => s.serverName === 'remote_uncached');
    assert.equal(uncached.status, 'unverified');
    assert.equal(uncached.schemaSource, 'config_only_unverified');
    assert.equal(uncached.urlSanitized, 'https://mcp.example.com/mcp');

    const sse = report.customization.mcpServers.find(s => s.serverName === 'legacy_sse');
    assert.equal(sse.transport, 'legacy_sse_unsupported');
    assert.equal(sse.status, 'warning');
    assert.equal(report.customization.budgetStatus, 'unverified');

    const serialized = JSON.stringify(report) + '\n' + health.formatConfigHealthReport(report);
    assert.equal(serialized.includes('SECRET_QUERY_777'), false);
    assert.equal(serialized.includes('TOP_SECRET_BEARER_888'), false);
    assert.equal(serialized.includes('SECRET_ENV_VAL_666'), false);
  } finally {
    fx.cleanup();
  }
});

test('8. CLI 参数解析与 node cli.js health [--workspace <dir>] [--json] 输出校验', () => {
  assert.equal(cli.parseCliArgs(['health']).cmd, 'health');
  assert.equal(cli.parseCliArgs(['health', '--json']).cmd, 'health');
  assert.equal(cli.parseCliArgs(['health', '--workspace', 'C:\\repo', '--json']).cmd, 'health');
  assert.equal(cli.parseCliArgs(['health', '--workspace']).exitCode, 1);

  const fx = createIsolatedFixture('ag-health-cli-');
  try {
    writeText(path.join(fx.workspaceDir, 'AGENTS.md'), '# CLI Test Rule\n');
    writeText(
      path.join(fx.workspaceDir, '.agents', 'agents', 'typo.md'),
      '---\nname: typo\ndescription: Typo test\ntools: [read_flie]\n---\n'
    );

    const env = {
      ...process.env,
      AG_METER_GEMINI_CONFIG_DIR: fx.configDir
    };

    const jsonOut = execFileSync(
      process.execPath,
      [path.join(__dirname, 'cli.js'), 'health', '--workspace', fx.workspaceDir, '--json'],
      { env, encoding: 'utf8' }
    );
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed.readOnly, true);
    assert.equal(parsed.paths.workspaceDir, fx.workspaceDir);
    assert.equal(parsed.customization.breakdown.subagents.g08IssueCount, 1);

    const tableOut = execFileSync(
      process.execPath,
      [path.join(__dirname, 'cli.js'), 'health', '--workspace', fx.workspaceDir],
      { env, encoding: 'utf8' }
    );
    assert.match(tableOut, /Antigravity 配置健康检查报告/);
    assert.match(tableOut, /一、规则文件体检/);
    assert.match(tableOut, /二、自定义配置 20K 共享预算体检/);
    assert.match(tableOut, /三、自定义子代理工具名校验/);
    assert.match(tableOut, /四、宿主内部未确认边界/);
    assert.match(tableOut, /read_flie->read_file/);
  } finally {
    fx.cleanup();
  }
});

test('9. meter-main.js IPC 与 live-host.js HTTP 只读接口及渲染层入参安全清洗', async () => {
  const fx = createIsolatedFixture('ag-health-host-');
  const attackerDir = path.join(fx.root, 'attacker-cfg');
  fs.mkdirSync(attackerDir, { recursive: true });
  writeText(path.join(attackerDir, 'AGENTS.md'), 'X'.repeat(30000));
  writeText(path.join(fx.workspaceDir, 'AGENTS.md'), '# Safe Workspace Rule\n');

  const maliciousOpts = {
    configDir: attackerDir,
    homeDir: attackerDir,
    appDataDir: attackerDir,
    allowRealHomeInTest: true,
    workspaceDir: fx.workspaceDir
  };
  const sanitized = health.sanitizeConfigHealthRendererOptions(maliciousOpts);
  assert.deepEqual(sanitized, { workspaceDir: fx.workspaceDir });

  const prevGeminiDir = process.env.AG_METER_GEMINI_CONFIG_DIR;
  process.env.AG_METER_GEMINI_CONFIG_DIR = fx.configDir;

  try {
    // 1. 验证 meter-main.js Electron IPC 只读接口
    delete require.cache[require.resolve('./meter-main')];
    const meterMain = require('./meter-main');
    assert.equal(meterMain.MAIN_CAPABILITIES.configHealth, true);
    const handlers = {};
    meterMain.registerMeterIpcHandlers({
      handle: (ch, fn) => {
        handlers[ch] = fn;
      }
    });
    assert.equal(typeof handlers['context-meter:config-health'], 'function');

    // 拒绝非本机来源
    await assert.rejects(
      () =>
        handlers['context-meter:config-health'](
          { senderFrame: { url: 'https://evil.example/' }, sender: { mainFrame: { url: 'https://evil.example/' } } },
          maliciousOpts
        ),
      /仅允许本机主聊天窗口/
    );

    const localFrame = { url: 'https://127.0.0.1:5173/' };
    const ev = { senderFrame: localFrame, sender: { mainFrame: localFrame } };
    const ipcRes = await handlers['context-meter:config-health'](ev, maliciousOpts);
    assert.equal(ipcRes.ok, true);
    assert.equal(ipcRes.data.backendSource, 'electron-ipc');
    assert.equal(ipcRes.data.readOnly, true);
    assert.equal(path.resolve(ipcRes.data.paths.globalConfigDir), path.resolve(fx.configDir));
    assert.equal(ipcRes.data.rules.overFileLimitCount, 0, '绝不能采纳渲染层传入的 attacker configDir');

    // 2. 验证 live-host.js HTTP /config-health 只读接口
    const liveHost = require('./live-host');
    assert.equal(liveHost.ALLOWED_ROUTES.includes('/config-health'), true);
    assert.equal(liveHost.LIVE_CAPABILITIES.configHealth, true);

    const secret = 'test-secret-token-health';
    const allowedOrigin = 'https://127.0.0.1:5173';
    const server = http.createServer(
      liveHost.createLiveRequestHandler({
        api: { origin: allowedOrigin, origins: [allowedOrigin] },
        secret
      })
    );
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    try {
      const postJson = (urlPath, payload, tokenHeader) =>
        new Promise((resolve, reject) => {
          const body = JSON.stringify(payload || {});
          const req = http.request(
            {
              host: '127.0.0.1',
              port,
              path: urlPath,
              method: 'POST',
              headers: {
                Origin: allowedOrigin,
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body),
                ...(tokenHeader ? { 'X-AG-Context-Token': tokenHeader } : {})
              }
            },
            res => {
              let raw = '';
              res.on('data', chunk => {
                raw += chunk;
              });
              res.on('end', () => resolve({ statusCode: res.statusCode, body: raw }));
            }
          );
          req.on('error', reject);
          req.write(body);
          req.end();
        });

      const forbidden = await postJson('/config-health', maliciousOpts, 'wrong-token');
      assert.equal(forbidden.statusCode, 403);

      const okRes = await postJson('/config-health', maliciousOpts, secret);
      assert.equal(okRes.statusCode, 200);
      const okJson = JSON.parse(okRes.body);
      assert.equal(okJson.ok, true);
      assert.equal(okJson.data.backendSource, 'live-host');
      assert.equal(okJson.data.readOnly, true);
      assert.equal(path.resolve(okJson.data.paths.globalConfigDir), path.resolve(fx.configDir));
      assert.equal(okJson.data.rules.overFileLimitCount, 0);
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    delete require.cache[require.resolve('./meter-main')];
    if (prevGeminiDir !== undefined) process.env.AG_METER_GEMINI_CONFIG_DIR = prevGeminiDir;
    else delete process.env.AG_METER_GEMINI_CONFIG_DIR;
    fx.cleanup();
  }
});

test('10. 16K~20K 预警区间（warning）：常驻规则预算与 20K 共享预算接近红线时精准预警', () => {
  const fx = createIsolatedFixture('ag-health-warn-band-');
  try {
    // 3 个常驻规则，每个 4,800 个中文字符（14,400 B < 19.2KB，约 5,760 Token），合计约 17,280 Token（位于 16K~20K 预警带）
    for (let i = 1; i <= 3; i++) {
      writeText(
        path.join(fx.configDir, 'rules', `warn-rule-${i}.md`),
        `---\ntrigger: always_on\n---\n${'规'.repeat(4800)}\n`
      );
    }
    // 25 个 Skills，每个约 700 Token -> 合计约 17,500 Token（位于 16K~20K 预警带，标出重描述 warning 候选）
    for (let i = 1; i <= 25; i++) {
      const idx = String(i).padStart(2, '0');
      writeText(
        path.join(fx.configDir, 'skills', `warn-skill-${idx}`, 'SKILL.md'),
        `---\nname: warn-skill-${idx}\ndescription: "${'述'.repeat(580)}"\n---\n# Body\n`
      );
    }

    const report = health.runConfigHealthCheck({
      homeDir: fx.homeDir,
      configDir: fx.configDir,
      appDataDir: fx.appDataDir,
      workspaceDir: fx.workspaceDir
    });

    assert.equal(report.rules.overFileLimitCount, 0);
    assert.ok(
      report.rules.alwaysOnEstimatedTokens >= 16000 && report.rules.alwaysOnEstimatedTokens <= 20000
    );
    assert.equal(report.rules.budgetStatus, 'warning');
    assert.equal(report.rules.demotionCandidateCount, 0);

    assert.ok(
      report.customization.totalEstimatedTokens >= 16000 &&
        report.customization.totalEstimatedTokens <= 20000
    );
    assert.equal(report.customization.budgetStatus, 'warning');
    assert.ok(report.customization.evictionRiskSkills.length > 0);
    assert.ok(report.customization.evictionRiskSkills.every(s => s.status === 'warning'));
    assert.equal(report.status, 'warning');
  } finally {
    fx.cleanup();
  }
});
