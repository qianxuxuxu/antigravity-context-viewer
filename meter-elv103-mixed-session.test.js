'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const core = require('./meter-core');
const collector = require('./meter-collector');

function makeTempDir(prefix = 'acm-elv103-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

const auditCid = '10000000-1111-2222-3333-444444444444';
const auditRow = { type: 'PLANNER_RESPONSE', step_index: 5, created_at: '2026-12-25T08:50:00Z',
  model: 'gemini-4-hydrogen', status: 'DONE', input_tokens: 1000, output_tokens: 100 };
function auditTimeline(rows) {
  return collector.parseTranscriptForSessionTimeline('test', auditCid, null, 'desktop', {
    fs: { existsSync: () => true, readFileSync: () => rows.map(x => JSON.stringify(x)).join('\n') }
  });
}
function auditFixture(t, rows) {
  const agDir = makeTempDir();
  t.after(() => fs.rmSync(agDir, { recursive: true, force: true }));
  const folder = path.join(agDir, 'brain', auditCid, '.system_generated', 'logs');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'transcript.jsonl'), rows.map(x => JSON.stringify(x)).join('\n')+'\n');
  return { agDir, stateDir: agDir, agCliDir: path.join(agDir, 'cli'), userStatus: {}, includeWsl: false, force: true };
}

test('尾部轮询先记第二条，日志补齐后按时间与用量找回两次请求', async t => {
  const b = { ...auditRow, input_tokens: 9000, output_tokens: 200, created_at: '2026-12-25T08:51:00Z' };
  const opts = auditFixture(t, [auditRow, b]);
  collector.recordModelCalls(auditTimeline([b]).calls, opts);
  for (let n = 0; n < 2; n++) {
    await collector.collectTokenHistoryAsync(opts);
    const ledger = collector.loadPricingLedger(opts.agDir, { readOnly: true });
    assert.deepEqual(Object.values(ledger.calls).map(c => c.inputTokens).sort(), [1000, 9000]);
    const tl = await collector.collectSessionTimelineCoreAsync(auditCid, opts);
    assert.equal(tl.sessionTokenTotals.totalTokens, 10300);
    collector.recordModelCalls(auditTimeline([b]).calls, opts);
    assert.equal(collector.loadPricingLedger(opts.agDir,{readOnly:true}).calls[auditCid+'#5'].inputTokens,1000);
  }
});

test('乱序流式快照与 ABA 重放不产生新请求', async t => {
  const a = auditRow, b = { ...a, input_tokens: 9000, created_at: '2026-12-25T08:51:00Z' };
  const rows = [a, { ...a, status: 'RUNNING', output_tokens: 50 }, b, a, b, a];
  assert.deepEqual(auditTimeline(rows).calls.map(c => c.inputTokens).sort(), [1000, 9000]);
  const hist = await collector.collectTokenHistoryAsync(auditFixture(t, rows));
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 2);
});

test('多次重试中的流式快照仅匹配唯一后补 ID', async t => {
  const rows = [{ ...auditRow, input_tokens: 9000, output_tokens: 200 },
    { ...auditRow, status: 'RUNNING', output_tokens: 10, created_at: '2026-12-25T08:53:00Z' },
    { ...auditRow, response_id: 'rpc-1', created_at: '2026-12-25T08:53:02Z' }];
  const opts = auditFixture(t, rows);
  const hist = await collector.collectTokenHistoryAsync(opts);
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 2);
  const tl = await collector.collectSessionTimelineCoreAsync(auditCid, opts);
  assert.equal(tl.sessionTokenTotals.totalTokens, 10300);
});

test('同秒不同输入或同量相隔一分钟保留两次重试', () => {
  const a = auditTimeline([auditRow]).calls[0];
  for (const b of [{ ...a, inputTokens: 2000 }, { ...a, timestamp: a.timestamp + 60000, created_at: '2026-12-25T08:51:00Z' }]) {
    assert.equal(core.groupSessionCallsByTurns([], [a,b], {cascadeId:auditCid}).totalCalls, 2);
  }
});

test('显式请求的跨步信息可核对同一镜像，仅步号相邻则保留两笔', t => {
  const opts = auditFixture(t, []);
  const real = core.parseGeneratorCall({stepIndices:[1,2],responseId:'multi-step',model:'gemini-4-hydrogen',
    created_at:auditRow.created_at,inputTokens:1000,outputTokens:100,status:'DONE'},auditCid);
  assert.deepEqual(real.stepIndices,[1,2]);
  const mirror = {...real,callId:auditCid+'#2',stepIndex:2,stepIndices:undefined};
  const count = r => core.groupSessionCallsByTurns([], [r,mirror], {cascadeId:auditCid}).totalCalls;
  assert.equal(count(real),1);
  assert.equal(count({...real,stepIndices:undefined}),2);
  collector.recordModelCalls([real,mirror],opts);
  assert.deepEqual(Object.keys(collector.loadPricingLedger(opts.agDir,{readOnly:true}).calls),['multi-step']);
});


test('匿名回执保留带 ID 的派发槽位', () => {
  const ids = ['20000000','30000000'].map(s => s + auditCid.slice(8));
  const rows = [{ ...auditRow, tool_calls: [{name:'invoke_subagent',id:'tc-1'}, {name:'invoke_subagent'}] },
    { type: 'GENERIC', step_index: 6, content: 'Created the following subagent:\n'+JSON.stringify({conversationId:ids[0]}) },
    { type: 'TOOL_RESULT', step_index: 7, tool_call_id: 'tc-1', content: JSON.stringify({conversationId:ids[1]}) }];
  assert.deepEqual(auditTimeline(rows).subagentLinks.map(l=>l.childCid), ids);
  const mixed = [{...auditRow,step_index:1,tool_calls:[{name:'invoke_subagent',id:'tc-1',args:{Role:'researcher'}}]},
    {...auditRow,step_index:2,tool_calls:[{name:'invoke_subagent',args:{Role:'coder'}}]},rows[1],rows[2]];
  assert.deepEqual(auditTimeline(mixed).subagentLinks.map(l=>[l.parentStepIndex,l.subagentRole]),[[2,'coder'],[1,'researcher']]);
  const invoke = step_index => ({...auditRow,step_index,tool_calls:[{name:'invoke_subagent'}]});
  const partial = auditTimeline([invoke(1),invoke(2),{...rows[1],step_index:3,content:JSON.stringify({conversationId:ids[0]})},
    invoke(5),{...rows[1],step_index:6,content:JSON.stringify({conversationId:ids[1]})}]);
  assert.deepEqual(partial.subagentLinks.map(l=>[l.childCid,l.parentStepIndex]),[[ids[1],5]]);
});

test('高修订失败可以更正显式成功，低修订成功不能反向覆盖', t => {
  const opts = auditFixture(t, []);
  const ok = { ...auditTimeline([auditRow]).calls[0], callId:'rpc-rev', outcomeStatus:'success', sourceRevision:1 };
  const bad = { ...ok, outputTokens:0, status:'failed', outcomeStatus:'failed', error:'timeout', sourceRevision:2 };
  collector.recordModelCalls([ok,bad,ok], opts);
  const call = collector.loadPricingLedger(opts.agDir,{readOnly:true}).calls[ok.callId];
  assert.equal(call.costUSD, 0);
  assert.equal(core.isFailedOrCanceledCall(call), true);
  assert.equal(call.sourceRevision,2);
  const legacy = {...ok,callId:'old',outcomeStatus:undefined,sourceRevision:undefined};
  collector.recordModelCalls([legacy,{...bad,callId:'old',sourceRevision:undefined}],opts);
  const corrected = collector.loadPricingLedger(opts.agDir,{readOnly:true}).calls.old;
  assert.equal(corrected.status,'failed');
  assert.equal(corrected.costUSD,0);
  for (const seq of [[ok,bad],[bad,ok]]) {
    assert.equal(core.isFailedOrCanceledCall(core.groupSessionCallsByTurns([],seq,{cascadeId:auditCid}).turns[0].calls[0]),true);
  }
});

test('未知模型的错误更正和零用量取消均单独计失败，参考估值只含有效调用', async t => {
  const legacy = { ...auditRow, model:'MODEL_PLACEHOLDER_M999', status: undefined, response_id:'legacy' };
  const rows = [legacy, {...legacy, error:'timeout'},
    {...legacy, response_id:'other', input_tokens:100000, output_tokens:10000},
    ...[1,2].map(i=>({type:'PLANNER_RESPONSE', step_index:8, created_at:'2026-12-25T08:55:0'+i+'Z', status:'CANCELED',error:i === 1 ? 'cancel' : undefined}))];
  const hist = await collector.collectTokenHistoryAsync(auditFixture(t,rows));
  const day = hist.dailyCostBySource.all['2026-12-25'];
  assert.equal(day.failedCallsCount, 3);
  assert.equal(day.unpricedTokens, 110000);
  assert.equal(day.pricedCostUSD, 0);
  assert.equal(day.hybridCostUSD, 0.1125);
  assert.equal(auditTimeline(rows).calls.filter(core.isFailedOrCanceledCall).length, 3);
  assert.equal(hist.recentRequestLogs.filter(r=>r.outcomeStatus==='canceled').length,2);
});

test('子会话数据库短暂缺 shm 时保留已证实关系，恢复后重新补填，删除后移除', async t => {
  const parent = '20000000'+auditCid.slice(8);
  const opts = auditFixture(t, [{...auditRow,response_id:'wal-call',modelId:'gemini-4-hydrogen',ttftSec:1,streamingSec:2}]);
  const dir = path.join(opts.agDir,'conversations');
  fs.mkdirSync(dir);
  const file = path.join(dir,auditCid+'.db');
  const db = new DatabaseSync(file);
  db.exec('CREATE TABLE trajectory_metadata_blob(data BLOB)');
  db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(Buffer.concat([Buffer.from([42,36]),Buffer.from(parent)]));
  db.close();
  const children = () => collector.collectVerifiedSubagentCallsForSessionSync({
    cascadeId:parent,rootEntries:[{dir:opts.agDir}]
  }).subagentLinks.map(link => link.childCid);
  const scan = async () => {
    await collector.collectTokenHistoryAsync({...opts,useWorker:false});
    return collector.loadPricingLedger(opts.agDir,{readOnly:true}).calls['wal-call'];
  };
  const bump = n => fs.utimesSync(dir,new Date(),new Date(Date.now()+n*2000));
  assert.deepEqual(children(),[auditCid]);
  fs.writeFileSync(file+'-wal','busy');
  bump(1);
  assert.deepEqual(children(),[auditCid]);
  assert.ok(!(await scan()).parentCascadeId);
  fs.unlinkSync(file+'-wal');
  bump(2);
  assert.equal((await scan()).parentCascadeId,parent);
  fs.unlinkSync(file);
  bump(3);
  assert.deepEqual(children(),[]);
});

test('信封时间与空闲证据保留早期轮次，祖先可跨层直接发信', t => {
  const root = auditCid, child = '20000000'+root.slice(8), grand = '30000000'+root.slice(8);
  const opts = auditFixture(t, []);
  const stamp = n => '2026-12-25T08:'+String(n).padStart(2,'0')+':00Z';
  const msg = (step_index,n,sender,body='task') => ({type:'SYSTEM_MESSAGE',source:'SYSTEM',step_index,
    content:'[Message] timestamp='+stamp(n)+' sender='+sender+' priority=HIGH content='+body});
  const idle = (step,n,key) => msg(step,n,'system','Subagent '+key+' has gone idle.');
  const plan = (step_index,n) => ({...auditRow,step_index,created_at:stamp(n)});
  const send = (step,n,key) => ({...plan(step,n), tool_calls:[{name:'send_message',args:{Recipient:key}}]});
  const write = (cid,rows) => {
    const dir = path.join(opts.agDir,'brain',cid);
    fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'transcript.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n'));
  };
  const inspect = rows => collector.collectVerifiedSubagentCallsForSessionSync({
    cascadeId:root,rootEntries:[{dir:opts.agDir}],initialLinks:[{childCid:child,parentCascadeId:root,parentStepIndex:1}],
    turns:[0,10,20].map(stepIndex=>({stepIndex})),dispatchEvents:auditTimeline(rows).dispatchEvents
  }).subagentCalls.map(c=>[c.stepIndex,c.parentStepIndex]);
  write(child,[msg(1,1,root),plan(2,2),msg(3,6,root),plan(4,7)]);
  assert.deepEqual(inspect([idle(3,3,child),send(11,5,child),idle(12,8,child),send(21,9,child)]),[[2,1],[4,11]]);
  const sameRole = [child,grand].map(childCid=>({childCid,parentCascadeId:root,parentStepIndex:1,subagentRole:'worker'}));
  const byUuid = collector.collectVerifiedSubagentCallsForSessionSync({
    cascadeId:root, rootEntries:[{dir:opts.agDir}], initialLinks:sameRole, turns:[0,10,20].map(stepIndex=>({stepIndex})),
    dispatchEvents:auditTimeline([send(11,3,'worker'),idle(12,4,child),send(21,5,child)]).dispatchEvents
  });
  assert.deepEqual(byUuid.subagentCalls.map(c=>c.parentStepIndex),[1,21]);
  write(child,[msg(1,1,root),{...plan(2,2),tool_calls:[{name:'invoke_subagent'}]},
    {type:'GENERIC',step_index:3,content:JSON.stringify({conversationId:grand})},idle(4,5,grand)]);
  write(grand,[msg(1,3,child),plan(2,4),msg(3,7,root),plan(4,8)]);
  assert.deepEqual(inspect([send(11,6,grand)]),[[2,1],[2,1],[4,11]]);
});

test('重试镜像在换序、短间隔和跨源合并中只消耗一个请求', () => {
  const a = { cascadeId: 'cid', callId: 'cid#5', stepIndex: 5, status: 'final',
    timestamp: 1760000000000, model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100 };
  const group = calls => core.groupSessionCallsByTurns([{ stepIndex: 0 }], calls, { cascadeId: 'cid' });
  for (const gap of [60000, 10000]) {
    const b = { ...a, inputTokens: 9000, timestamp: a.timestamp + gap };
    for (const rows of [[a,b,b], [b,b,a], [b,a,b], [a,{ ...b, callId:'cid#5@2' },b]]) {
      assert.equal(group(rows).sessionTokenTotals.totalTokens, 10200);
    }
  }
  const retry = { ...a, callId: 'cid#5@2', timestamp: a.timestamp + 60000 };
  for (const rows of [[a,retry], [retry,a]]) {
    assert.equal(group([...rows,{ ...a, callId:'rpc' }]).totalCalls, 2);
  }
});

test('流式 1h 缓存写入清零或改为 5m 不遗留旧费用，跨源不吞独立写入', () => {
  const a = { cascadeId:'cid', callId:'cid#5', stepIndex:5, status:'final', timestamp:1760000000000,
    model:'claude-opus-5-5', inputTokens:1000, outputTokens:100, cacheWriteTokens:100000, cacheWrite1hTokens:100000 };
  const b = { ...a, cacheWrite1hTokens:undefined, cacheWrite5mTokens:100000 };
  const cost = calls => core.groupSessionCallsByTurns([{stepIndex:0}],calls,{cascadeId:'cid'}).turns[0].calls
    .reduce((sum,c) => sum + core.calculateRequestApiCost(c).costUSD, 0);
  for (const end of [b,{...b,cacheWriteTokens:0,cacheWrite5mTokens:0,cacheReadTokens:50000,outputTokens:500}]) {
    assert.equal(cost([{ ...a,status:'streaming' },end]),cost([end]));
  }
  assert.equal(cost([a,{...b,callId:'cid#5@2'},{...b,callId:'rpc'}]).toFixed(3),'1.312');
});

test('账本对账在重读、无关写入、原始日志重扫后都保留编号重试', async t => {
  const agDir = makeTempDir();
  t.after(() => fs.rmSync(agDir, { recursive:true, force:true }));
  const opts = { agDir, stateDir:agDir, agCliDir:path.join(agDir,'cli'), includeWsl:false };
  const cid = '10000000-1111-2222-3333-444444444444';
  const a = { cascadeId:cid, callId:cid+'#5', stepIndex:5, source:'desktop', status:'final',
    model:'gemini-4-hydrogen', inputTokens:1000, outputTokens:100, created_at:'2026-12-25T01:00:00Z' };
  const b = { ...a, callId:cid+'#5@2', created_at:'2026-12-25T01:01:00Z' };
  const real = { ...a,callId:'rpc-a' };
  const keys = () => Object.keys(collector.loadPricingLedger(agDir,{readOnly:true}).calls).sort();
  collector.recordModelCalls([a,b,real],opts);
  assert.deepEqual(keys(),[b.callId,real.callId]);
  collector.recordModelCalls([{...a,stepIndex:8,callId:'rpc-other',inputTokens:2000,outputTokens:200}],opts);
  const folder = path.join(agDir,'brain',cid,'.system_generated','logs');
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'transcript.jsonl'),[a,b].map(c=>JSON.stringify({
    type:'PLANNER_RESPONSE', step_index:5, created_at:c.created_at, model:c.model, input_tokens:1000, output_tokens:100
  })).join('\n')+'\n');
  for (let i=0;i<2;i++) {
    const hist = await collector.collectTokenHistoryAsync({...opts,force:true,userStatus:{}});
    assert.deepEqual(keys(),[b.callId,real.callId,'rpc-other']);
    assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount,3);
    const tl = await collector.collectSessionTimelineCoreAsync(cid,opts);
    assert.equal(tl.sessionTokenTotals.totalTokens,4400);
  }
});

test('终态成功不会被过期的错误和流式快照清零，失败落盘金额为零', t => {
  const agDir = makeTempDir();
  t.after(() => fs.rmSync(agDir, { recursive:true, force:true }));
  const opts = {agDir,stateDir:agDir,includeWsl:false};
  const ok = {callId:'rpc-ok',cascadeId:'cid',stepIndex:5,source:'desktop',status:'final',outcomeStatus:'success',model:'gemini-4-neon',
    inputTokens:100000,outputTokens:2000,created_at:'2026-12-25T01:00:00Z',date:'2026-12-25',costUSD:0.33,isPriced:true};
  collector.recordModelCalls([ok],opts);
  const bad = {...ok,status:'failed',outcomeStatus:'timeout',error:'timeout',outputTokens:3000};
  collector.recordModelCalls([bad,{...bad,callId:'other',date:'2026-12-24'}],opts);
  const {calls} = collector.loadPricingLedger(agDir,{readOnly:true});
  assert.equal(calls['rpc-ok'].costUSD,0.33);
  assert.equal(calls.other.costUSD,0);
  const event = {type:'PLANNER_RESPONSE',step_index:5,response_id:'rpc-ok',input_tokens:100000,output_tokens:2000,status:'DONE'};
  for (const status of ['FAILED','RUNNING']) {
    const data = [event,{...event,status,output_tokens:100}].map(x=>JSON.stringify(x)).join('\n');
    const tl = collector.parseTranscriptForSessionTimeline('test','cid',null,'desktop',{fs:{existsSync:()=>true,readFileSync:()=>data}});
    assert.deepEqual(tl.calls.map(c=>c.outputTokens),[2000]);
  }
});

test('混合工具匿名返回不能抢占桌面子代理回执', () => {
  const other='30000000-1111-2222-3333-444444444444',child='20000000-1111-2222-3333-444444444444';
  const rows = [{type:'PLANNER_RESPONSE',step_index:1,tool_calls:[{name:'read_file'},{name:'invoke_subagent'}]},
    {type:'TOOL_RESULT',step_index:2,content:JSON.stringify({conversationId:other})},
    {type:'GENERIC',source:'MODEL',step_index:3,content:'Created the following subagent:\n'+JSON.stringify({status:'ok',conversationId:child})}];
  const tl = collector.parseTranscriptForSessionTimeline('test','cid',null,'desktop',{fs:{existsSync:()=>true,readFileSync:()=>rows.map(x=>JSON.stringify(x)).join('\n')}});
  assert.deepEqual(tl.subagentLinks.map(l=>l.childCid),[child]);
});

test('失败请求不混入未计价统计，零用量失败与缓存写入在日账和归档中可核对', async t => {
  const agDir = makeTempDir();
  t.after(() => fs.rmSync(agDir, { recursive: true, force: true }));
  const cid = '10000000-1111-2222-3333-444444444444';
  const folder = path.join(agDir, 'brain', cid, '.system_generated', 'logs');
  fs.mkdirSync(folder, { recursive: true });
  const event = { type: 'PLANNER_RESPONSE', created_at: '2026-12-25T04:00:00Z', status: 'FAILED', error: 'timeout' };
  const rows = [
    { ...event, step_index: 1, response_id: 'fail-zero', input_tokens: 0, output_tokens: 0 },
    { ...event, step_index: 2, input_tokens: 0, output_tokens: 125 },
    { ...event, step_index: 3, response_id: 'ok', status: 'DONE', error: null, model: 'gemini-4-neon',
      input_tokens: 1000, cacheWriteTokens: 49000, cache_read_tokens: 50000, output_tokens: 100 }
  ];
  fs.writeFileSync(path.join(folder, 'transcript.jsonl'), rows.map(x => JSON.stringify(x)).join('\n'));
  const opts = { agDir, stateDir: agDir, agCliDir: path.join(agDir, 'cli'), userStatus: {}, includeWsl: false };
  const hist = await collector.collectTokenHistoryAsync({ ...opts, force: true });
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].failedCallsCount, 2);
  assert.equal(hist.costEstimate.failedCallsCount, 2);
  assert.equal(hist.costEstimate.unpricedRequestsCount, 0);
  assert.equal(hist.crossSessionInsights.sessionArchives[0].cacheReadPct, 50);
  const tl = await collector.collectSessionTimelineCoreAsync(cid, opts);
  assert.equal(tl.turns.flatMap(turn => turn.calls).filter(core.isFailedOrCanceledCall).length, 2);
});

test('子会话去重保留独立请求，终态成功清除旧错误，缓存写入解构守恒', () => {
  const base = { cascadeId: 'cid', stepIndex: 5, callId: 'cid#5', timestamp: 100000,
    inputTokens: 1000, cacheReadTokens: 2000, cacheWriteTokens: 5000, outputTokens: 500, model: 'gemini-4-hydrogen' };
  const group = (...calls) => core.groupSessionCallsByTurns([{ stepIndex: 0 }], calls, { cascadeId: 'cid' });
  const g = group({ ...base, status: 'streaming', error: '429 rate limit' }, { ...base, status: 'final' });
  assert.equal(core.isFailedOrCanceledCall(g.turns[0].calls[0]), false);
  assert.equal(g.sessionTokenTotals.cacheWriteTokens, 5000);
  assert.equal(g.modelBreakdown[0].cacheWriteTokens, 5000);
  assert.equal(g.agentFleetSummary.mainAgent.cacheWriteTokens, 5000);
  assert.equal(g.sessionTokenTotals.totalTokens, 8500);
  assert.equal(g.sessionTokenTotals.isConsistent, true);
  assert.equal(group(base, { ...base, timestamp: 160000, inputTokens: 9000 }).totalCalls, 2);
  assert.equal(group({ ...base, callId: 'cid#5@1', status: 'streaming', outputTokens: 1 }, { ...base, callId: 'rpc' }).totalCalls, 1);
  assert.equal(group({ ...base, callId: 'rpc1' }, { ...base, callId: 'rpc2' }).totalCalls, 2);
  assert.equal(group(base, { ...base, callId: 'cid#5@2', cacheWriteTokens: 0 }).totalCalls, 2);
  assert.equal(group({ ...base, status: 'failed', error: 'timeout' }).agentFleetSummary.mainAgent.costUSD, 0);
  assert.equal(group({ ...base, parentCascadeId: 'parent', agentRole: 'subagent' }).mainCallsCount, 1);
});

test('仅通过工具回执发现后代，按空闲和收信步骤分轮，缺证据留在会话内', async () => {
  const ids = [1, 2, 3, 4, 5].map(n => n + '0000000-1111-2222-3333-444444444444');
  const [root, child, grand, leaf, unrelated] = ids;
  const user = step_index => ({ type: 'USER_INPUT', step_index, content: 'go' });
  const call = (step_index, ...tool_calls) => ({ type: 'PLANNER_RESPONSE', step_index, input_tokens: 100, output_tokens: 10, tool_calls });
  const spawn = { name: 'invoke_subagent', args: {} };
  const receipt = (step_index, conversationId) => ({ type: 'GENERIC', step_index, content: JSON.stringify({ conversationId }) });
  const message = (step_index, sender, content) => ({ type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index,
    content: '[Message] timestamp=2026-12-28T00:00:00Z sender=' + sender + ' priority=MESSAGE_PRIORITY_HIGH content=' + content });
  const events = new Map([
    [root, [user(0), call(1, spawn), receipt(2, child), call(3, { name: 'read_file' }),
      { ...receipt(4, unrelated), type: 'TOOL_RESULT' }, message(5, 'system', 'Subagent ' + child + ' has gone idle.'),
      user(10), call(11, { name: 'send_message', args: { Recipient: JSON.stringify(child) } })]],
    [child, [message(1, root, 'initial'), call(2), message(3, root, 'next'), call(4, spawn), receipt(5, grand)]],
    [grand, [call(1, spawn), receipt(2, leaf)]],
    [leaf, [call(1, spawn), receipt(2, root)]],
    [unrelated, [call(1)]]
  ]);
  const dir = makeTempDir();
  try {
    const write = id => {
      const folder = path.join(dir, 'brain', id);
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, 'transcript.jsonl'), events.get(id).map(e => JSON.stringify(e)).join('\n'));
    };
    ids.forEach(write);
    const run = () => collector.collectSessionTimelineCoreAsync(root, { agDir: dir, agCliDir: path.join(dir, 'cli'), includeWsl: false });
    const tl = await run();
    assert.equal(tl.subagentLinks.length, 3);
    assert.equal(tl.totalCalls, 7);
    assert.deepEqual(tl.turns.map(t => t.calls.filter(c => c.agentRole === 'subagent').length), [1, 3]);
    // Direct child view has no USER_INPUT. A verified parent message starts each local turn.
    const direct = await collector.collectSessionTimelineCoreAsync(child, {
      agDir: dir, agCliDir: path.join(dir, 'cli'), includeWsl: false,
      liveCalls: [{ cascadeId: child, parentCascadeId: root, stepIndex: 2, callId: child + '#2', inputTokens: 100, outputTokens: 10 }]
    });
    assert.equal(direct.mainCallsCount, 2);
    assert.deepEqual(direct.turns.map(t => [t.stepIndex, t.subagentCallCount]), [[1, 0], [3, 2]]);
    assert.equal(direct.unlinkedSubagentCalls.length, 0);
    events.set(root, events.get(root).filter(e => e.step_index !== 5));
    write(root);
    const ambiguous = await run();
    assert.equal(ambiguous.unlinkedSubagentCalls.length, 3);
    assert.ok(ambiguous.unlinkedSubagentCalls.every(c => c.turnAttribution === 'ambiguous'));
    assert.equal(ambiguous.sessionTokenTotals.totalTokens, tl.sessionTokenTotals.totalTokens);
    events.set(root, [call(1, { name: 'read_file' }), { ...receipt(2, unrelated), type: 'TOOL_RESULT' },
      call(3, spawn), { ...receipt(25, child), type: 'TOOL_RESULT' },
      { ...call(30), response_id: 'rpc-a' }, { ...call(30), response_id: 'rpc-b' },
      { step_index: 31, cache_creation_input_tokens: 5000 }, call(31)]);
    write(root);
    const p = collector.parseTranscriptForSessionTimeline(path.join(dir, 'brain', root, 'transcript.jsonl'), root);
    assert.deepEqual(p.subagentLinks.map(l => l.parentStepIndex), [3]);
    assert.deepEqual(p.calls.slice(-4).map(c => c.callId), ['rpc-a', 'rpc-b', root + '#31', root + '#31@2']);
    const desktop = { ...receipt(3, child), source: 'MODEL',
      content: 'Created At: 2026-12-29T12:00:00Z\nCompleted At: 2026-12-29T12:00:00Z\nCreated the following subagent:\n' +
        JSON.stringify({ conversationId: child, logAbsoluteUri: 'local' }) + '\nDetails' };
    events.set(root, [user(0), call(1, spawn, { name: 'run_command' }), desktop,
      call(4, { ...spawn, id: 'x' }), call(5, { ...spawn, id: 'y' }),
      { ...receipt(6, grand), type: 'TOOL_RESULT', tool_call_id: 'y' },
      { ...receipt(7, leaf), type: 'TOOL_RESULT', tool_call_id: 'x' }]);
    write(root);
    const links = collector.parseTranscriptForSessionTimeline(path.join(dir, 'brain', root, 'transcript.jsonl'), root).subagentLinks;
    assert.deepEqual(links.map(l => l.parentStepIndex), [1, 5, 4]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('ELV-103 1: 中途换模型、Orchestrator 各变体与模型未知按实际执行模型独立分桶且与会话总量恒等', async () => {
  const cascadeId = '11111111-2222-4333-8444-555555555555';
  const turns = [
    { stepIndex: 0, timestamp: Date.parse('2026-11-20T10:00:00Z'), preview: 'Mixed models round 1' },
    { stepIndex: 10, timestamp: Date.parse('2026-11-20T10:05:00Z'), preview: 'Orchestrator & unknown round 2' }
  ];

  const calls = [
    // Turn 1: 中途换模型 (Hydrogen High -> 3.8 Flash -> Carbon Medium)
    {
      callId: 'rpc-h2-1',
      cascadeId,
      stepIndex: 1,
      model: 'Gemini 4 Hydrogen (High)',
      modelExactId: 'MODEL_PLACEHOLDER_M525',
      modelLabel: 'Gemini 4 Hydrogen (High)',
      inputTokens: 1000,
      cacheReadTokens: 4000,
      outputTokens: 200,
      created_at: '2026-11-20T10:00:05Z',
      timestamp: Date.parse('2026-11-20T10:00:05Z'),
      status: 'final'
    },
    {
      callId: 'rpc-flash-2',
      cascadeId,
      stepIndex: 3,
      model: 'gemini-3.8-flash-high',
      modelExactId: 'MODEL_PLACEHOLDER_M318',
      modelLabel: 'Gemini 3.8 Flash (High)',
      inputTokens: 500,
      cacheReadTokens: 2500,
      outputTokens: 150,
      created_at: '2026-11-20T10:01:05Z',
      timestamp: Date.parse('2026-11-20T10:01:05Z'),
      status: 'final'
    },
    {
      callId: 'rpc-c4-3',
      cascadeId,
      stepIndex: 5,
      model: 'Gemini 4 Carbon (Medium)',
      modelExactId: 'MODEL_PLACEHOLDER_M437',
      modelLabel: 'Gemini 4 Carbon (Medium)',
      inputTokens: 800,
      cacheReadTokens: 1200,
      outputTokens: 300,
      created_at: '2026-11-20T10:02:05Z',
      timestamp: Date.parse('2026-11-20T10:02:05Z'),
      status: 'final'
    },
    // Turn 2: Orchestrator (Carbon) + Orchestrator (Argon) + Orchestrator (Neon) + Worker + Unknown (checkpoint & unmapped placeholder)
    {
      callId: 'rpc-orch-carbon',
      cascadeId,
      stepIndex: 11,
      model: 'gemini-pro-orchestrator',
      modelExactId: 'MODEL_PLACEHOLDER_M667',
      modelLabel: 'Orchestrator (Carbon)',
      inputTokens: 2000,
      cacheReadTokens: 3000,
      outputTokens: 400,
      created_at: '2026-11-20T10:05:10Z',
      timestamp: Date.parse('2026-11-20T10:05:10Z'),
      status: 'final'
    },
    {
      callId: 'rpc-orch-argon',
      cascadeId,
      stepIndex: 12,
      model: 'MODEL_PLACEHOLDER_M668',
      inputTokens: 1200,
      cacheReadTokens: 1800,
      outputTokens: 250,
      created_at: '2026-11-20T10:05:25Z',
      timestamp: Date.parse('2026-11-20T10:05:25Z'),
      status: 'final'
    },
    {
      callId: 'rpc-orch-neon',
      cascadeId,
      stepIndex: 13,
      model: 'MODEL_PLACEHOLDER_M537',
      inputTokens: 600,
      cacheReadTokens: 1400,
      outputTokens: 100,
      created_at: '2026-11-20T10:05:40Z',
      timestamp: Date.parse('2026-11-20T10:05:40Z'),
      status: 'final'
    },
    {
      callId: 'rpc-worker-h2',
      cascadeId,
      stepIndex: 14,
      model: 'gemini-flash-worker-agy',
      inputTokens: 400,
      cacheReadTokens: 600,
      outputTokens: 80,
      created_at: '2026-11-20T10:05:55Z',
      timestamp: Date.parse('2026-11-20T10:05:55Z'),
      status: 'final'
    },
    {
      callId: `${cascadeId}#15`,
      cascadeId,
      stepIndex: 15,
      model: '',
      inputTokens: 900,
      cacheReadTokens: 3100,
      outputTokens: 220,
      created_at: '2026-11-20T10:06:10Z',
      timestamp: Date.parse('2026-11-20T10:06:10Z'),
      status: 'final'
    },
    {
      callId: 'rpc-unknown-placeholder',
      cascadeId,
      stepIndex: 16,
      model: 'MODEL_PLACEHOLDER_M998',
      inputTokens: 300,
      cacheReadTokens: 700,
      outputTokens: 90,
      created_at: '2026-11-20T10:06:25Z',
      timestamp: Date.parse('2026-11-20T10:06:25Z'),
      status: 'final'
    }
  ];

  const grouped = core.groupSessionCallsByTurns(turns, calls, { cascadeId });
  assert.equal(grouped.totalCalls, 9);
  assert.equal(grouped.sessionTokenTotals.isConsistent, true);
  assert.equal(grouped.sessionTokenTotals.callCount, 9);

  // Hydrogen 家族包含常规 High (5200) + Orchestrator worker (1080) = 6280, 变体各自可查
  const h2 = grouped.modelBreakdown.find(m => m.modelKey === 'gemini-4-hydrogen');
  assert.ok(h2);
  assert.equal(h2.callCount, 2);
  assert.equal(h2.totalTokens, 5200 + 1080);
  assert.equal(h2.variants.length, 2);
  assert.ok(h2.variants.some(v => v.variantLabel === 'Gemini 4 Hydrogen (Orchestrator)' && v.totalTokens === 1080));

  // Orchestrator Carbon / Argon / Neon 各自独立归属且不混用
  const oc = grouped.modelBreakdown.find(m => m.modelKey === 'orchestrator:carbon');
  const oa = grouped.modelBreakdown.find(m => m.modelKey === 'orchestrator:argon');
  const on = grouped.modelBreakdown.find(m => m.modelKey === 'orchestrator:neon');
  assert.equal(oc?.modelLabel, 'Orchestrator (Carbon)');
  assert.equal(oc?.totalTokens, 5400);
  assert.equal(oa?.modelLabel, 'Orchestrator (Argon)');
  assert.equal(oa?.totalTokens, 3250);
  assert.equal(on?.modelLabel, 'Orchestrator (Neon)');
  assert.equal(on?.totalTokens, 2100);

  // 模型未知（无模型字段 checkpoint 与未映射 placeholder）清晰保留并计入总量
  const unattr = grouped.modelBreakdown.find(m => m.modelKey === core.UNATTRIBUTED_MODEL_KEY);
  const unmappedPh = grouped.modelBreakdown.find(m => m.modelKey === 'unknown:model_placeholder_m998');
  assert.equal(unattr?.isUnknown, true);
  assert.equal(unattr?.modelLabel, '未知模型');
  assert.equal(unattr?.totalTokens, 4220);
  assert.equal(unmappedPh?.isUnknown, true);
  assert.equal(unmappedPh?.rawModelId, 'MODEL_PLACEHOLDER_M998');
  assert.equal(unmappedPh?.totalTokens, 1090);

  // 逐条明细求和 === 按模型汇总之和 === 会话总量
  const flatCalls = grouped.turns.flatMap(t => t.calls);
  const detailSum = flatCalls.reduce((s, c) => s + (c.totalTokens || 0), 0);
  const breakdownSum = grouped.modelBreakdown.reduce((s, m) => s + m.totalTokens, 0);
  assert.equal(detailSum, grouped.sessionTokenTotals.totalTokens);
  assert.equal(breakdownSum, grouped.sessionTokenTotals.totalTokens);

  // Orchestrator Carbon M667 计费识别为 gemini-4-carbon 而非 gemini-4-argon
  const costRes = core.calculateRequestApiCost({
    model: 'gemini-pro-orchestrator',
    modelExactId: 'MODEL_PLACEHOLDER_M667',
    modelLabel: 'Orchestrator (Carbon)',
    inputTokens: 2000,
    cacheReadTokens: 3000,
    outputTokens: 400,
    date: '2026-11-20'
  });
  assert.equal(costRes.modelKey, 'gemini-4-carbon');
});

test('ELV-103 2: 跨源重复 (bot-*/RPC/#step + Orchestrator M667 双记) 严格消重、同 step 真重试不误合并且三端统一', async () => {
  const tmpDir = makeTempDir('acm-elv103-xsrc-');
  const agDir = path.join(tmpDir, 'antigravity');
  const agCliDir = path.join(tmpDir, 'antigravity-cli');
  const stateDir = path.join(tmpDir, 'state');
  const mainCid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const subCid = 'ffffffff-1111-4222-8333-444444444444';

  try {
    fs.mkdirSync(path.join(agDir, 'brain', mainCid, '.system_generated', 'logs'), { recursive: true });
    fs.mkdirSync(path.join(agDir, 'brain', subCid, '.system_generated', 'logs'), { recursive: true });
    fs.mkdirSync(path.join(agDir, 'conversations'), { recursive: true });
    fs.mkdirSync(agCliDir, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });

    // 主会话 SQLite 数据库仅存部分 step 的 responseId (例如 step 823 存了最新一条的 responseId)
    const dbMain = new DatabaseSync(path.join(agDir, 'conversations', `${mainCid}.db`));
    dbMain.exec('CREATE TABLE gen_metadata (id INTEGER PRIMARY KEY, data BLOB)');
    dbMain.close();

    // 构造主会话 transcript：
    // step 0: 用户消息
    // step 1: Hydrogen 调用 1 (1000/2000/300 = 3300) -> 将与 ledger 中 RPC ID (rpc-step-1) 合并
    // step 2: NON-model 工具报错噪音行 (无 Token、无 chatModel) -> 必须过滤
    // step 3: CHECKPOINT 无模型系统压缩 (2000/5000/400 = 7400) -> 仅在 transcript，归为未知模型
    // step 5: 同 stepIndex 两次不同时间/Token 的真实调用 (模拟 step 823: 重试)，均应独立保留！
    // step 6: Orchestrator (Carbon) 调用 (5000/1000/200 = 6200) ->  ledger 内存在 #6 和 RPC 双记，须消重为 1 次
    // step 7: invoke_subagent 派生 subCid
    const transcriptMain = [
      JSON.stringify({ step_index: 0, type: 'USER_INPUT', created_at: '2026-11-20T12:00:00Z', content: 'run mixed audit' }),
      JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', created_at: '2026-11-20T12:00:05Z', model: 'gemini-4-hydrogen-high', input_tokens: 1000, cache_read_tokens: 2000, output_tokens: 300 }),
      JSON.stringify({ step_index: 2, type: 'GENERIC', status: 'ERROR', error: 'invalid line range', created_at: '2026-11-20T12:00:10Z' }),
      JSON.stringify({ step_index: 3, source: 'SYSTEM', type: 'CHECKPOINT', created_at: '2026-11-20T12:00:20Z', input_tokens: 2000, cache_read_tokens: 5000, output_tokens: 400 }),
      JSON.stringify({ step_index: 5, type: 'PLANNER_RESPONSE', created_at: '2026-11-20T12:01:00Z', model: 'gemini-3.8-flash-high', input_tokens: 1500, cache_read_tokens: 0, output_tokens: 100 }),
      JSON.stringify({ step_index: 5, type: 'PLANNER_RESPONSE', created_at: '2026-11-20T12:04:00Z', model: 'gemini-3.8-flash-high', input_tokens: 1200, cache_read_tokens: 1500, output_tokens: 120 }),
      JSON.stringify({
        step_index: 6, type: 'PLANNER_RESPONSE', created_at: '2026-11-20T12:05:00Z', model: 'gemini-pro-orchestrator', input_tokens: 5000, cache_read_tokens: 1000, output_tokens: 200,
        tool_calls: [{ name: 'invoke_subagent', args: { Role: '"Research"', TypeName: '"research"' } }]
      }),
      JSON.stringify({ step_index: 7, type: 'GENERIC', created_at: '2026-11-20T12:05:05Z', content: JSON.stringify({ conversationId: subCid }) })
    ].join('\n') + '\n';
    fs.writeFileSync(path.join(agDir, 'brain', mainCid, '.system_generated', 'logs', 'transcript.jsonl'), transcriptMain, 'utf8');

    // 子代理 transcript：1 次 Hydrogen Worker 调用 (400/800/100 = 1300)
    fs.writeFileSync(path.join(agDir, 'brain', subCid, '.system_generated', 'logs', 'transcript.jsonl'), [
      JSON.stringify({ step_index: 0, type: 'USER_INPUT', created_at: '2026-11-20T12:05:02Z', content: 'subagent task' }),
      JSON.stringify({ step_index: 1, type: 'PLANNER_RESPONSE', created_at: '2026-11-20T12:05:04Z', model: 'gemini-flash-worker-agy', input_tokens: 400, cache_read_tokens: 800, output_tokens: 100 })
    ].join('\n') + '\n', 'utf8');

    // pricing_ledger_v1.json 刻意注入：
    // - step 1 的 RPC 记录 (与 transcript 重复, 应合并为 1 条并保留 RPC ID 与测速)
    // - step 5 两条真实调用对应的两个不同 RPC 记录 (其中第二条带 dateIsProvisional: true, 应各自匹配对应 transcript 并继承真实时间)
    // - step 6 的历史双记: mainCid#6 (M667 / gemini-pro-orchestrator) + rpc-orch-6 (Orchestrator (Carbon), prov: true)
    // - subCid step 1 的 RPC 记录 (与子代理 transcript 重复)
    fs.writeFileSync(path.join(agDir, 'pricing_ledger_v1.json'), JSON.stringify({
      version: '1.0.0',
      calls: {
        'rpc-step-1': {
          callId: 'rpc-step-1', cascadeId: mainCid, source: 'desktop', stepIndex: 1,
          model: 'Gemini 4 Hydrogen (High)', modelExactId: 'MODEL_PLACEHOLDER_M525', modelLabel: 'Gemini 4 Hydrogen (High)',
          inputTokens: 1000, cacheReadTokens: 2000, outputTokens: 300, totalTokens: 3300,
          ttftSec: 1.5, streamingSec: 3.0, durationSec: 4.5,
          created_at: '2026-11-20T12:00:05Z', timestamp: Date.parse('2026-11-20T12:00:05Z'), dateIsProvisional: false, status: 'final'
        },
        'rpc-step-5-first': {
          callId: 'rpc-step-5-first', cascadeId: mainCid, source: 'desktop', stepIndex: 5,
          model: 'Gemini 3.8 Flash (High)', modelExactId: 'MODEL_PLACEHOLDER_M318', modelLabel: 'Gemini 3.8 Flash (High)',
          inputTokens: 1500, cacheReadTokens: 0, outputTokens: 100, totalTokens: 1600,
          created_at: '2026-11-20T12:01:00Z', timestamp: Date.parse('2026-11-20T12:01:00Z'), dateIsProvisional: false, status: 'final'
        },
        'rpc-step-5-retry': {
          callId: 'rpc-step-5-retry', cascadeId: mainCid, source: 'desktop', stepIndex: 5,
          model: 'Gemini 3.8 Flash (High)', modelExactId: 'model_placeholder_m318',
          inputTokens: 1200, cacheReadTokens: 1500, outputTokens: 120, totalTokens: 2820,
          timestamp: Date.parse('2026-11-20T18:00:00Z'), dateIsProvisional: true, status: 'final'
        },
        [`${mainCid}#6`]: {
          callId: `${mainCid}#6`, cascadeId: mainCid, source: 'desktop', stepIndex: 6,
          model: 'gemini-pro-orchestrator', modelExactId: 'MODEL_PLACEHOLDER_M667', modelLabel: 'Orchestrator (Carbon)', modelKey: 'gemini-4-argon',
          inputTokens: 5000, cacheReadTokens: 1000, outputTokens: 200, totalTokens: 6200,
          ttftSec: 2.1, streamingSec: 4.0,
          created_at: '2026-11-20T12:05:00Z', timestamp: Date.parse('2026-11-20T12:05:00Z'), dateIsProvisional: false, status: 'final'
        },
        'rpc-orch-6': {
          callId: 'rpc-orch-6', cascadeId: mainCid, source: 'desktop', stepIndex: 6,
          model: 'Orchestrator (Carbon)', modelExactId: 'gemini-pro-orchestrator', modelKey: 'gemini-4-carbon',
          inputTokens: 5000, cacheReadTokens: 1000, outputTokens: 200, totalTokens: 6200,
          timestamp: Date.parse('2026-11-20T18:00:00Z'), dateIsProvisional: true, status: 'final'
        },
        'rpc-sub-1': {
          callId: 'rpc-sub-1', cascadeId: subCid, source: 'desktop', stepIndex: 1,
          model: 'Gemini 4 Hydrogen (Orchestrator)', modelExactId: 'gemini-flash-worker-agy',
          inputTokens: 400, cacheReadTokens: 800, outputTokens: 100, totalTokens: 1300,
          created_at: '2026-11-20T12:05:04Z', timestamp: Date.parse('2026-11-20T12:05:04Z'), dateIsProvisional: false, status: 'final'
        }
      }
    }, null, 2), 'utf8');

    // 1. 账本读取阶段即在内存自动消重 Orchestrator Carbon 双记并修正计费 modelKey
    const roLedger = collector.loadPricingLedger(agDir, { readOnly: true });
    assert.equal(Object.keys(roLedger.calls).length, 5, 'M667 双记应在账本加载态合并为 1 条 rpc-orch-6');
    assert.ok(roLedger.calls['rpc-orch-6']);
    assert.equal(roLedger.calls[`${mainCid}#6`], undefined);
    assert.equal(roLedger.calls['rpc-orch-6'].modelKey, 'gemini-4-carbon');
    assert.equal(roLedger.calls['rpc-orch-6'].dateIsProvisional, false);

    // 2. 采集链路结果精确核对
    const colTl = await collector.collectSessionTimelineAsync(mainCid, { agDir, agCliDir, stateDir, wslRoots: [] });

    const expectedTotalTok = 3300 + 7400 + 1600 + 2820 + 6200 + 1300; // = 22620, 共 6 次真实调用
    for (const [name, obj] of [
      ['collector', colTl]
    ]) {
      assert.equal(obj.totalCalls, 6, `${name}: 应精确计为 6 次真实调用 (过滤 step 2 噪音、不丢 step 5 两次重试、不重复计主/子)`);
      assert.equal(obj.mainCallsCount, 5, `${name}: 主代理 5 次`);
      assert.equal(obj.subagentCallsCount, 1, `${name}: 子代理 1 次`);
      assert.equal(obj.sessionTokenTotals.totalTokens, expectedTotalTok, `${name}: 会话总 Token 守恒`);
      assert.equal(obj.sessionTokenTotals.isConsistent, true, `${name}: isConsistent`);
      assert.equal(obj.agentFleetSummary.dedupVerified, true, `${name}: dedupVerified`);
    }

    // step 5 两次调用都完整保留且第二条拿回权威创建时间 12:04:00Z
    const step5Calls = colTl.turns.flatMap(t => t.calls).filter(c => c.stepIndex === 5);
    assert.equal(step5Calls.length, 2);
    assert.deepEqual(step5Calls.map(c => c.totalTokens).sort((a, b) => a - b), [1600, 2820]);
    const retryCall = step5Calls.find(c => c.totalTokens === 2820);
    assert.equal(retryCall.created_at, '2026-11-20T12:04:00Z');

    // 验证逐模型合计 === 会话总量
    const sumBreakdown = colTl.modelBreakdown.reduce((s, m) => s + m.totalTokens, 0);
    assert.equal(sumBreakdown, expectedTotalTok);
    assert.equal(colTl.modelBreakdown.find(m => m.modelKey === 'gemini-4-hydrogen')?.totalTokens, 3300 + 1300);
    assert.equal(colTl.modelBreakdown.find(m => m.modelKey === 'gemini-3.8-flash')?.totalTokens, 1600 + 2820);
    assert.equal(colTl.modelBreakdown.find(m => m.modelKey === 'orchestrator:carbon')?.totalTokens, 6200);
    assert.equal(colTl.modelBreakdown.find(m => m.modelKey === core.UNATTRIBUTED_MODEL_KEY)?.totalTokens, 7400);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ───────────────────────────────────────────────────────────────────────────
// 2026-12-30 独立复审回归测试 (D1.2–D1.6, D2.1–D2.4, D3.1–D3.2, D3.5, D5.2–D5.6)
// ───────────────────────────────────────────────────────────────────────────

test('D1.2: 尾部轮询先见 [B, C]，补齐 [A, B, C] 后同时平移且不丢条不双计', async t => {
  const a = { ...auditRow, input_tokens: 1000, output_tokens: 100, created_at: '2026-12-25T08:50:00Z' };
  const b = { ...auditRow, input_tokens: 5000, output_tokens: 200, created_at: '2026-12-25T08:51:00Z' };
  const c = { ...auditRow, input_tokens: 9000, output_tokens: 300, created_at: '2026-12-25T08:52:00Z' };
  const opts = auditFixture(t, [a, b, c]);
  collector.recordModelCalls(auditTimeline([b, c]).calls, opts);
  const hist = await collector.collectTokenHistoryAsync(opts);
  const ledger = collector.loadPricingLedger(opts.agDir, { readOnly: true });
  const sumTok = Object.values(ledger.calls).reduce((s, r) => s + (r.totalTokens || 0), 0);
  assert.equal(Object.keys(ledger.calls).length, 3);
  assert.equal(sumTok, 15600);
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 3);
  assert.equal(Number(hist.dailyCostBySource.all['2026-12-25'].pricedCostUSD.toFixed(6)), 0.027);
  const tl = await collector.collectSessionTimelineCoreAsync(auditCid, opts);
  assert.equal(tl.totalCalls, 3);
  assert.equal(tl.sessionTokenTotals.totalTokens, 15600);
});

test('D1.3: 尾部轮询先与 rpc-B 对账写死 mergedFallbackKey 后，补齐 [A, B] 仍能重对齐合并 B', async t => {
  const a = { ...auditRow, input_tokens: 1000, output_tokens: 100, created_at: '2026-12-25T08:50:00Z' };
  const b = { ...auditRow, input_tokens: 9000, output_tokens: 200, created_at: '2026-12-25T08:51:00Z' };
  const opts = auditFixture(t, [a, b]);
  const bFallback = auditTimeline([b]).calls[0];
  const rpcB = { ...bFallback, callId: 'rpc-B' };
  collector.recordModelCalls([bFallback, rpcB], opts);
  const hist = await collector.collectTokenHistoryAsync(opts);
  const ledger = collector.loadPricingLedger(opts.agDir, { readOnly: true });
  assert.equal(Object.keys(ledger.calls).length, 2);
  assert.equal(Object.values(ledger.calls).reduce((s, r) => s + r.totalTokens, 0), 10300);
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 2);
  const tl = await collector.collectSessionTimelineCoreAsync(auditCid, opts);
  assert.equal(tl.totalCalls, 2);
  assert.equal(tl.sessionTokenTotals.totalTokens, 10300);
});

test('D1.4: 稀疏 @3（无 @2）时尾部无后缀回放 C 不会覆写基键 A', t => {
  const opts = auditFixture(t, []);
  const mk = (callId, inp, out, ts) => ({
    cascadeId: auditCid, callId, stepIndex: 5, source: 'desktop', status: 'final',
    model: 'gemini-4-hydrogen', inputTokens: inp, outputTokens: out, created_at: ts
  });
  const a = mk(auditCid + '#5', 1000, 100, '2026-12-25T08:50:00Z');
  const b = mk('rpc-2', 5000, 200, '2026-12-25T08:51:00Z');
  const c = mk(auditCid + '#5@3', 9000, 300, '2026-12-25T08:52:00Z');
  collector.recordModelCalls([a, b, c], opts);
  collector.recordModelCalls([{ ...c, callId: auditCid + '#5' }], opts);
  const calls = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls;
  assert.equal(calls[auditCid + '#5'].inputTokens, 1000);
  assert.equal(Object.values(calls).reduce((s, r) => s + r.totalTokens, 0), 15600);
  assert.equal(Object.keys(calls).length, 3);
});

test('D1.5: parseGeneratorCall 识别大写 RUNNING/GENERATING/PENDING 为 streaming', () => {
  for (const st of ['RUNNING', 'GENERATING', 'PENDING', 'STEP_RUNNING']) {
    const parsed = core.parseGeneratorCall({ status: st, stepIndices: [5], model: 'gemini-4-hydrogen', inputTokens: 100, outputTokens: 10 }, auditCid);
    assert.equal(parsed.status, 'streaming', st);
  }
  const cmRunning = core.parseGeneratorCall({ stepIndices: [5], chatModel: { status: 'RUNNING', model: 'gemini-4-hydrogen', usage: { inputTokens: 100, outputTokens: 10 } } }, auditCid);
  assert.equal(cmRunning.status, 'streaming');
});

test('D1.6: 同秒同输入输出增长顺序无关不虚增，且同基键 10s 重试保留两条', async t => {
  const row1 = { ...auditRow, input_tokens: 1000, output_tokens: 100 };
  const row2 = { ...auditRow, input_tokens: 1000, output_tokens: 200 };
  const fwd = auditTimeline([row1, row2]).calls;
  const rev = auditTimeline([row2, row1]).calls;
  assert.equal(fwd.length, rev.length);
  assert.deepEqual(fwd.map(c => c.outputTokens).sort(), [100, 200]);
  assert.deepEqual(rev.map(c => c.outputTokens).sort(), [100, 200]);

  const opts = auditFixture(t, [row1, row2]);
  collector.recordModelCalls([
    { callId: auditCid + '#5', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: row1.created_at },
    { callId: auditCid + '#5@2', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: row2.created_at }
  ], opts);
  const hist = await collector.collectTokenHistoryAsync({ ...opts, readOnly: true });
  const day = hist.dailyCostBySource.all['2026-12-25'];
  assert.ok(day.pricedCostUSD <= 0.00525 + 1e-9, `day.pricedCostUSD=${day.pricedCostUSD}`);

  const retryA = { cascadeId: auditCid, callId: auditCid + '#5', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: 1760000000000 };
  const retryB = { ...retryA, timestamp: retryA.timestamp + 10000 };
  assert.equal(core.groupSessionCallsByTurns([], [retryA, retryB], { cascadeId: auditCid }).totalCalls, 2);
});

test('D2.1: 并发多步 stepIndices 重叠重试在 groupSessionCallsByTurns 中不双计', () => {
  const ts1 = Date.parse('2026-12-25T08:50:00Z');
  const ts2 = ts1 + 5000;
  for (const sameUsage of [false, true]) {
    const r1 = core.parseGeneratorCall({ stepIndices: [1, 2], responseId: 'multi-1', model: 'gemini-4-hydrogen', created_at: new Date(ts1).toISOString(), inputTokens: 1000, outputTokens: 100, status: 'DONE' }, auditCid);
    const r2 = core.parseGeneratorCall({ stepIndices: [1, 2], responseId: 'multi-2', model: 'gemini-4-hydrogen', created_at: new Date(ts2).toISOString(), inputTokens: sameUsage ? 1000 : 2000, outputTokens: sameUsage ? 100 : 200, status: 'DONE' }, auditCid);
    const m1 = { ...r1, callId: auditCid + '#2', stepIndex: 2, stepIndices: undefined };
    const m2 = { ...r2, callId: auditCid + '#2@2', stepIndex: 2, stepIndices: undefined };
    const grouped = core.groupSessionCallsByTurns([], [r1, r2, m1, m2], { cascadeId: auditCid });
    assert.equal(grouped.totalCalls, 2, `sameUsage=${sameUsage}`);
  }
});

test('D2.2 & D2.3: 共享 responseId 跨步在三层均只计 1 次，且多步对账保留原 stepIndex', async t => {
  const opts = auditFixture(t, []);
  const dir = path.join(opts.agDir, 'conversations');
  fs.mkdirSync(dir);
  const encVarint = (n) => {
    const bytes = [];
    let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v);
    return Buffer.from(bytes);
  };
  const fieldBytes = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fieldVarint = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  // gen_metadata: field 2 = [stepIndex 2], field 1 = chatModel{ field 4{ field 7 = responseId }, field 19 = rawModel }
  const chatModel = Buffer.concat([
    fieldBytes(4, fieldBytes(7, Buffer.from('resp-shared-1'))),
    fieldBytes(19, Buffer.from('gemini-4-hydrogen'))
  ]);
  const metaBlob = Buffer.concat([
    fieldBytes(1, chatModel),
    fieldVarint(2, 2)
  ]);
  const db = new DatabaseSync(path.join(dir, auditCid + '.db'));
  db.exec('CREATE TABLE gen_metadata(data BLOB)');
  db.prepare('INSERT INTO gen_metadata VALUES(?)').run(metaBlob);
  db.close();

  const logFolder = path.join(opts.agDir, 'brain', auditCid, '.system_generated', 'logs');
  fs.writeFileSync(path.join(logFolder, 'transcript.jsonl'), JSON.stringify({
    type: 'PLANNER_RESPONSE', step_index: 2, created_at: '2026-12-25T08:50:00Z',
    model: 'gemini-4-hydrogen', status: 'DONE', input_tokens: 1000, output_tokens: 100
  }) + '\n');

  const rpc = {
    callId: 'resp-shared-1', cascadeId: auditCid, stepIndex: 1, source: 'desktop',
    model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, status: 'final',
    created_at: '2026-12-25T08:50:00Z', timestamp: Date.parse('2026-12-25T08:50:00Z')
  };
  const shifted = { ...rpc, callId: auditCid + '#2', responseId: 'resp-shared-1', stepIndex: 2 };
  assert.equal(core.groupSessionCallsByTurns([], [rpc, shifted], { cascadeId: auditCid }).totalCalls, 1);

  collector.recordModelCalls([rpc, shifted], opts);
  assert.equal(Object.keys(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls).length, 1);

  const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 1);

  // D2.3: 多步记录对账不篡改原 stepIndex
  const opts2 = auditFixture(t, []);
  const multi = { ...rpc, callId: 'multi-shift', stepIndex: 1, stepIndices: [1, 2] };
  const mirror2 = { ...rpc, callId: auditCid + '#2', stepIndex: 2 };
  collector.recordModelCalls([multi, mirror2], opts2);
  assert.equal(collector.loadPricingLedger(opts2.agDir, { readOnly: true }).calls['multi-shift'].stepIndex, 1);
});

test('D2.4: 纯缓存写入且 stepIndex 为空在 readOnly 扫描下不双计', async t => {
  const opts = auditFixture(t, [{
    type: 'PLANNER_RESPONSE', step_index: 5, created_at: '2026-12-25T08:50:00Z',
    model: 'claude-opus-5-5', status: 'DONE', input_tokens: 0, cache_creation_input_tokens: 10000,
    cache_read_tokens: 0, output_tokens: 0
  }]);
  collector.recordModelCalls([{
    callId: 'cw-only-rpc', cascadeId: auditCid, stepIndex: null, source: 'desktop', status: 'final',
    model: 'claude-opus-5-5', inputTokens: 0, cacheWriteTokens: 10000, cacheReadTokens: 0, outputTokens: 0,
    totalTokens: 10000, created_at: '2026-12-25T08:50:00Z'
  }], opts);
  const hist = await collector.collectTokenHistoryAsync({ ...opts, readOnly: true });
  assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 1);
});

test('D3.1 & D3.2: 迟到匿名回执跨 USER_INPUT 不错归下一轮；匿名 GENERIC 不抢删 tc-1', () => {
  const ids = ['20000000', '30000000'].map(s => s + auditCid.slice(8));
  const lateRows = [
    { ...auditRow, step_index: 1, tool_calls: [{ name: 'invoke_subagent', args: { Role: 'researcher' } }] },
    { type: 'USER_INPUT', step_index: 10, content: 'next turn' },
    { ...auditRow, step_index: 11, tool_calls: [{ name: 'invoke_subagent', args: { Role: 'coder' } }] },
    { type: 'GENERIC', step_index: 12, content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: ids[0] }) }
  ];
  const lateLinks = auditTimeline(lateRows).subagentLinks;
  assert.equal(lateLinks.length, 1);
  assert.equal(lateLinks[0].parentStepIndex, null);
  assert.equal(lateLinks[0].confidence, 'verified_unassigned');

  const raceRows = [
    { ...auditRow, step_index: 1, tool_calls: [{ name: 'invoke_subagent', id: 'tc-1', args: { Role: 'r1' } }] },
    { ...auditRow, step_index: 2, tool_calls: [{ name: 'invoke_subagent', id: 'tc-2', args: { Role: 'r2' } }] },
    { type: 'GENERIC', step_index: 3, content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: ids[0] }) },
    { type: 'TOOL_RESULT', step_index: 4, tool_call_id: 'tc-1', content: JSON.stringify({ conversationId: ids[1] }) }
  ];
  const raceLinks = auditTimeline(raceRows).subagentLinks;
  assert.equal(raceLinks.length, 2);
  assert.deepEqual(raceLinks.find(l => l.childCid === ids[1])?.parentStepIndex, 1);
});

test('D3.5: 子会话以 USER_INPUT 为首条任务时不会切掉首次 send_message 收信', t => {
  const root = auditCid;
  const child = '20000000' + root.slice(8);
  const agDir = makeTempDir();
  t.after(() => fs.rmSync(agDir, { recursive: true, force: true }));
  const write = (cid, rows) => {
    const folder = path.join(agDir, 'brain', cid, '.system_generated', 'logs');
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'transcript.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  };
  const msg = (step_index, sec, sender) => ({
    type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index,
    created_at: `2026-12-25T08:50:0${sec}Z`,
    content: `<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-25T08:50:0${sec}Z sender=${sender} priority=MESSAGE_PRIORITY_HIGH content=hi`
  });
  write(root, [
    { type: 'USER_INPUT', step_index: 0, content: 't1' },
    { ...auditRow, step_index: 1, tool_calls: [{ name: 'invoke_subagent', id: 't1', args: { Role: 'w' } }] },
    { type: 'TOOL_RESULT', step_index: 2, tool_call_id: 't1', content: JSON.stringify({ conversationId: child }) },
    { type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index: 3, created_at: '2026-12-25T08:50:03Z',
      content: `<SYSTEM_MESSAGE>\n[Message] timestamp=2026-12-25T08:50:03Z sender=system priority=MESSAGE_PRIORITY_HIGH content=Subagent ${child} has gone idle.` },
    { type: 'USER_INPUT', step_index: 10, content: 't2' },
    { ...auditRow, step_index: 11, tool_calls: [{ name: 'send_message', args: { Recipient: child, Message: 'again' } }] }
  ]);
  write(child, [
    { type: 'USER_INPUT', step_index: 0, created_at: '2026-12-25T08:50:01Z', content: 'initial user task' },
    { ...auditRow, step_index: 1, created_at: '2026-12-25T08:50:02Z', input_tokens: 1000, output_tokens: 100 },
    msg(5, 5, root),
    { ...auditRow, step_index: 6, created_at: '2026-12-25T08:50:06Z', input_tokens: 2000, output_tokens: 100 }
  ]);
  const parentParsed = collector.parseTranscriptForSessionTimeline(
    path.join(agDir, 'brain', root, '.system_generated', 'logs', 'transcript.jsonl'), root, null, 'desktop'
  );
  const res = collector.collectVerifiedSubagentCallsForSessionSync({
    cascadeId: root, rootEntries: [{ dir: agDir }],
    initialLinks: parentParsed.subagentLinks, dispatchEvents: parentParsed.dispatchEvents, turns: parentParsed.turns
  });
  assert.equal(res.subagentCalls.find(c => c.stepIndex === 6)?.parentStepIndex, 11);
  assert.equal(res.subagentCalls.find(c => c.stepIndex === 6)?.turnAttribution, 'verified');
});

test('D5.2 & D5.3: 高修订缩小成功用量全链路生效，旧 final 逆序不翻转失败态', async t => {
  const opts = auditFixture(t, []);
  const r1 = { ...auditTimeline([auditRow]).calls[0], callId: 'rpc-shrink', inputTokens: 1000, outputTokens: 200, outcomeStatus: 'success', sourceRevision: 1 };
  const r2 = { ...r1, outputTokens: 50, sourceRevision: 2 };
  collector.recordModelCalls([r1, r2, r1], opts);
  const led = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['rpc-shrink'];
  assert.equal(led.outputTokens, 50);
  assert.equal(led.sourceRevision, 2);
  const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
  assert.equal(hist.recentRequestLogs.find(r => r.callId === 'rpc-shrink')?.outputTokens, 50);
  for (const seq of [[r1, r2], [r2, r1]]) {
    assert.equal(core.groupSessionCallsByTurns([], seq, { cascadeId: auditCid }).turns[0].calls[0].outputTokens, 50);
  }

  // D5.3: [failed, legacyFinalOnly] 逆序保持失败态且计费为零
  const legacy = { ...auditTimeline([auditRow]).calls[0], callId: 'old-rev', outcomeStatus: undefined, sourceRevision: undefined };
  const failed = { ...legacy, outputTokens: 0, status: 'failed', outcomeStatus: 'failed', error: 'timeout' };
  const opts2 = auditFixture(t, []);
  collector.recordModelCalls([failed, legacy], opts2);
  const ledRev = collector.loadPricingLedger(opts2.agDir, { readOnly: true }).calls['old-rev'];
  assert.equal(core.isFailedOrCanceledCall(ledRev), true);
  assert.equal(ledRev.costUSD, 0);
  const gRev = core.groupSessionCallsByTurns([], [failed, legacy], { cascadeId: auditCid }).turns[0].calls[0];
  assert.equal(core.isFailedOrCanceledCall(gRev), true);
});

test('D5.4, D5.5 & D5.6: 账本独有速度回填不被 checkedDbs 误杀；删库重建与在位 WAL checkpoint 立即可见', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const mkGen = (step, respId, model, ttft, stream) => Buffer.concat([
    fb(1, Buffer.concat([
      fb(4, fb(7, Buffer.from(respId))),
      fb(11, dur(ttft)),
      fb(12, dur(stream)),
      fb(19, Buffer.from(model))
    ])),
    fv(2, step)
  ]);

  // D5.4
  const opts = auditFixture(t, [{ ...auditRow, step_index: 1, model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }]);
  const convDir = path.join(opts.agDir, 'conversations');
  fs.mkdirSync(convDir);
  const dbPath = path.join(convDir, auditCid + '.db');
  const writeDb = (parent, model, ttft, stream, step1Ttft = 1) => {
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE IF NOT EXISTS gen_metadata(data BLOB); CREATE TABLE IF NOT EXISTS trajectory_metadata_blob(data BLOB); DELETE FROM gen_metadata; DELETE FROM trajectory_metadata_blob;');
    db.prepare('INSERT INTO gen_metadata VALUES(?)').run(mkGen(1, 'step1-log', model, step1Ttft, 1));
    db.prepare('INSERT INTO gen_metadata VALUES(?)').run(mkGen(2, 'step2-rpc-only', model, ttft, stream));
    db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
    db.close();
  };
  const parentA = '20000000' + auditCid.slice(8);
  const parentB = '30000000' + auditCid.slice(8);
  writeDb(parentA, 'gemini-4-hydrogen', 2, 4, 1);
  collector.recordModelCalls([{
    callId: 'step2-rpc-only', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final',
    model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: '2026-12-25T08:50:00Z'
  }], opts);
  const hist1 = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
  assert.equal(hist1.speedRecords.find(r => r.callId === 'step2-rpc-only')?.durationSec, 6);

  // D5.5: 删除重建 .db 后暖缓存扫描更新关系/模型/速度
  fs.unlinkSync(dbPath);
  const nextTime = new Date(Date.now() + 5000);
  writeDb(parentB, 'gemini-4-neon', 5, 3, 7);
  fs.utimesSync(dbPath, nextTime, nextTime);
  await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
  const updatedStep1 = Object.values(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls)
    .find(c => c.stepIndex === 1 && c.cascadeId === auditCid);
  assert.equal(updatedStep1?.parentCascadeId, parentB);
  assert.equal(updatedStep1?.modelExactId || updatedStep1?.model, 'gemini-4-neon');
  assert.equal(updatedStep1?.ttftSec, 7);

  // D5.6: 在位 WAL checkpoint(TRUNCATE) 不改变目录 mtimeMs 也能立刻刷新父子关系
  const walCid = '40000000' + auditCid.slice(8);
  const walDbPath = path.join(convDir, walCid + '.db');
  const walDb = new DatabaseSync(walDbPath);
  walDb.exec('PRAGMA journal_mode=WAL; CREATE TABLE trajectory_metadata_blob(data BLOB);');
  walDb.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parentA)));
  walDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  try {
    const queryParent = p => collector.collectVerifiedSubagentCallsForSessionSync({
      cascadeId: p, rootEntries: [{ dir: opts.agDir }]
    }).subagentLinks.map(x => x.childCid);
    assert.deepEqual(queryParent(parentA), [walCid]);
    const dirMtimeBefore = fs.statSync(convDir).mtimeMs;
    const future = new Date(Date.now() + 8000);
    walDb.prepare('DELETE FROM trajectory_metadata_blob').run();
    walDb.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parentB)));
    walDb.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    fs.utimesSync(walDbPath, future, future);
    assert.equal(fs.statSync(convDir).mtimeMs, dirMtimeBefore);
    assert.deepEqual(queryParent(parentA), []);
    assert.deepEqual(queryParent(parentB).sort(), [auditCid, walCid].sort());
  } finally {
    walDb.close();
  }
});

test('二轮独立复审补漏: localSpeedDb、删库仅改/清父关系与 label、首插重算、responseId 修订缩量、跨源 D1.3、跨轮 D3.1/D3.2、D1.5', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const parentA = '20000000' + auditCid.slice(8);
  const parentB = '30000000' + auditCid.slice(8);

  // 1. D5.4: step 1 在日志且无速度，不得污染同会话 localSpeedDb 导致 step 2 RPC-only 丢速度
  {
    const opts = auditFixture(t, [{ ...auditRow, step_index: 1, response_id: 's1-log', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }]);
    const convDir = path.join(opts.agDir, 'conversations');
    fs.mkdirSync(convDir);
    const db = new DatabaseSync(path.join(convDir, auditCid + '.db'));
    db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
    db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat([fb(4, fb(7, Buffer.from('s1-log'))), fb(19, Buffer.from('gemini-4-hydrogen'))])), fv(2, 1)]));
    db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat([fb(4, fb(7, Buffer.from('s2-rpc'))), fb(11, dur(2)), fb(12, dur(4)), fb(19, Buffer.from('gemini-4-hydrogen'))])), fv(2, 2)]));
    db.close();
    collector.recordModelCalls([
      { callId: 's1-log', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: '2026-12-25T08:50:00Z' },
      { callId: 's2-rpc', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: '2026-12-25T08:50:01Z' }
    ], opts);
    const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    assert.equal(hist.speedRecords.find(r => r.callId === 's2-rpc')?.durationSec, 6);
  }

  // 2. D5.5: 删库重建仅改 parentCascadeId 须更新；清除 parentCascadeId 与切换模型缺 label 须清除旧值
  {
    const opts = auditFixture(t, [{ ...auditRow, step_index: 1, response_id: 's1-rel', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }]);
    const convDir = path.join(opts.agDir, 'conversations');
    fs.mkdirSync(convDir);
    const dbPath = path.join(convDir, auditCid + '.db');
    const writeDb = (parent, model, label, bumpMs) => {
      const db = new DatabaseSync(dbPath);
      db.exec('CREATE TABLE IF NOT EXISTS gen_metadata(data BLOB); CREATE TABLE IF NOT EXISTS trajectory_metadata_blob(data BLOB); DELETE FROM gen_metadata; DELETE FROM trajectory_metadata_blob;');
      const inner = [fb(4, fb(7, Buffer.from('s1-rel'))), fb(11, dur(1)), fb(12, dur(1)), fb(19, Buffer.from(model))];
      if (label) inner.push(fb(21, Buffer.from(label)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      if (parent) db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(dbPath, dt, dt);
    };
    writeDb(parentA, 'gemini-4-hydrogen', 'Gemini 4 Hydrogen', 2000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    fs.unlinkSync(dbPath);
    writeDb(parentB, 'gemini-4-hydrogen', 'Gemini 4 Hydrogen', 5000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    assert.equal(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-rel']?.parentCascadeId, parentB);
    fs.unlinkSync(dbPath);
    writeDb(null, 'gemini-4-neon', null, 8000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    const cleared = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-rel'];
    assert.equal(cleared?.parentCascadeId ?? null, null);
    assert.notEqual(cleared?.modelLabel, 'Gemini 4 Hydrogen');
  }

  // 3. D5.2: 首插记录 (!existing) 须按分量重算过期 totalTokens 与缺失费用
  {
    const opts = auditFixture(t, []);
    collector.recordModelCalls([{
      callId: 'fresh-rev2', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final',
      model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 50, totalTokens: 1200,
      sourceRevision: 2, created_at: '2026-12-25T08:50:00Z'
    }], opts);
    const fresh = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['fresh-rev2'];
    assert.equal(fresh.totalTokens, 1050);
    assert.equal(fresh.isPriced, true);
  }

  // 4. D2.2 + D5.2: 共享显式 responseId 跨步高修订缩量只计 1 条；readOnly 扫描匹配 transcript callId
  {
    const r1 = { callId: 'resp-shared-rev', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, sourceRevision: 1, created_at: '2026-12-25T08:50:00Z' };
    const r2 = { callId: auditCid + '#2', responseId: 'resp-shared-rev', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 50, sourceRevision: 2, created_at: '2026-12-25T08:50:01Z' };
    assert.equal(core.groupSessionCallsByTurns([], [r1, r2], { cascadeId: auditCid }).totalCalls, 1);
    const opts = auditFixture(t, []);
    collector.recordModelCalls([r1, r2], opts);
    assert.equal(Object.keys(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls).length, 1);

    const optsRo = auditFixture(t, [{ ...auditRow, step_index: 1, response_id: 'resp-ro', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }]);
    collector.recordModelCalls([{
      callId: auditCid + '#2', responseId: 'resp-ro', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final',
      model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: '2026-12-25T08:50:00Z'
    }], optsRo);
    const histRo = await collector.collectTokenHistoryAsync({ ...optsRo, readOnly: true, useWorker: false });
    assert.equal(histRo.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 1);
  }

  // 5. D1.3: groupSessionCallsByTurns 隔离 desktop/cli 且对 rawRowsByKey 统一归一化 agentRole
  {
    const t1 = Date.parse('2026-12-25T08:50:00Z');
    const t2 = Date.parse('2026-12-25T08:50:05Z');
    const rpcDesk = { callId: 'rpc-desk', source: 'desktop', cascadeId: auditCid, stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 9000, outputTokens: 200, timestamp: t2, mergedFallbackKey: auditCid + '#5' };
    const cliA = { callId: auditCid + '#5', source: 'cli', cascadeId: auditCid, stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1 };
    const cliB = { callId: auditCid + '#5@2', source: 'cli', cascadeId: auditCid, stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 9000, outputTokens: 200, timestamp: t2 };
    const gCross = core.groupSessionCallsByTurns([], [rpcDesk, cliA, cliB], { cascadeId: auditCid });
    assert.equal(gCross.turns.flatMap(x => x.calls).find(c => c.callId === 'rpc-desk')?.mergedFallbackKey, auditCid + '#5');

    const rpc1 = { callId: 'rpc-1', cascadeId: auditCid, agentRole: 'subagent', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1, mergedFallbackKey: auditCid + '#5' };
    const rowA = { callId: auditCid + '#5', cascadeId: auditCid, agentRole: 'subagent', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1 };
    const rowB = { callId: auditCid + '#5@2', cascadeId: auditCid, agentRole: 'subagent', stepIndex: 5, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t1 };
    const gRole = core.groupSessionCallsByTurns([], [rpc1, rowA, rowB], { cascadeId: auditCid });
    assert.equal(gRole.turns.flatMap(x => x.calls).find(c => c.callId === 'rpc-1')?.mergedFallbackKey, auditCid + '#5');
  }

  // 6. D3.1 / D3.2: 带 ID 派发跨 USER_INPUT 遇匿名回执不强绑；同 step 匿名 GENERIC 后补 TOOL_RESULT 升级角色并释放槽位
  {
    const c1 = '11111111' + auditCid.slice(8);
    const c2 = '22222222' + auditCid.slice(8);
    const c3 = '33333333' + auditCid.slice(8);
    const tlCross = auditTimeline([
      { type: 'PLANNER_RESPONSE', step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'researcher' } }] },
      { type: 'USER_INPUT', step_index: 5, content: 'next turn' },
      { type: 'GENERIC', step_index: 6, source: 'MODEL', content: JSON.stringify({ conversationId: c1 }) }
    ]);
    assert.equal(tlCross.subagentLinks[0]?.parentStepIndex, null);
    assert.equal(tlCross.subagentLinks[0]?.confidence, 'verified_unassigned');

    const tlUpgrade = auditTimeline([
      { type: 'PLANNER_RESPONSE', step_index: 1, tool_calls: [
        { id: 'tc-1', name: 'invoke_subagent', args: { Role: 'researcher' } },
        { id: 'tc-2', name: 'invoke_subagent', args: { Role: 'coder' } }
      ] },
      { type: 'GENERIC', step_index: 2, source: 'MODEL', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 3, tool_call_id: 'tc-1', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 4, tool_call_id: 'tc-2', content: JSON.stringify({ conversationId: c2 }) },
      { type: 'PLANNER_RESPONSE', step_index: 10, tool_calls: [{ id: 'tc-3', name: 'invoke_subagent', args: { Role: 'tester' } }] },
      { type: 'GENERIC', step_index: 11, source: 'MODEL', content: JSON.stringify({ conversationId: c3 }) }
    ]);
    assert.equal(tlUpgrade.subagentLinks.find(l => l.childCid === c1)?.subagentRole, 'researcher');
    assert.equal(tlUpgrade.subagentLinks.find(l => l.childCid === c2)?.subagentRole, 'coder');
    assert.equal(tlUpgrade.subagentLinks.find(l => l.childCid === c3)?.parentStepIndex, 10);
  }

  // 7. D1.5: CORTEX_STEP_STATUS_PENDING / IN_PROGRESS 均识别为 streaming
  for (const st of ['CORTEX_STEP_STATUS_PENDING', 'IN_PROGRESS', 'MODEL_GENERATING']) {
    const p = core.parseGeneratorCall({ stepIndices: [1], status: st, chatModel: { model: 'gemini-4-hydrogen', usage: { inputTokens: 100, outputTokens: 10 } } }, auditCid);
    assert.equal(p.status, 'streaming', st);
  }
});

test('三轮复审回归: D2.2 流式/3+步共享 responseId、D5.5 同耗时互换/清空速度/完整日志 prevSig、D3.5 非父首信与直出 PLANNER_RESPONSE', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const t1 = '2026-12-25T08:50:00Z';

  // 1a. D2.2: 流式显式 ID + final 回退 ID 共享 responseId（无 sourceRevision）只计 1 条
  {
    const r1 = { callId: 'resp-str', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'streaming', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 20, created_at: t1 };
    const r2 = { callId: auditCid + '#2', responseId: 'resp-str', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: t1 };
    const g = core.groupSessionCallsByTurns([], [r1, r2], { cascadeId: auditCid });
    assert.equal(g.totalCalls, 1);
    assert.equal(g.turns.flatMap(x => x.calls)[0].outputTokens, 200);
    assert.equal(g.turns.flatMap(x => x.calls)[0].status, 'final');

    const gRev = core.groupSessionCallsByTurns([], [
      { ...r1, status: 'final', outputTokens: 200 },
      { ...r2, status: 'streaming', outputTokens: 20 }
    ], { cascadeId: auditCid });
    assert.equal(gRev.totalCalls, 1);
    assert.equal(gRev.turns.flatMap(x => x.calls)[0].outputTokens, 200);
  }

  // 1b. D2.2: 3+ 步共享同一显式 responseId；但第 3 步 final Token 不一致且无 revision 时不强并
  {
    const r1 = { callId: 'resp-x', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: t1 };
    const r2 = { callId: auditCid + '#2', responseId: 'resp-x', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: t1 };
    const r3 = { callId: auditCid + '#3', responseId: 'resp-x', cascadeId: auditCid, stepIndex: 3, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: t1 };
    assert.equal(core.groupSessionCallsByTurns([], [r1, r2, r3], { cascadeId: auditCid }).totalCalls, 1);
    const opts = auditFixture(t, []);
    collector.recordModelCalls([r1, r2, r3], opts);
    assert.equal(Object.keys(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls).length, 1);

    const r3Bad = { ...r3, outputTokens: 999 };
    assert.equal(core.groupSessionCallsByTurns([], [r1, r2, r3Bad], { cascadeId: auditCid }).totalCalls, 2);
    const optsBad = auditFixture(t, []);
    collector.recordModelCalls([r1, r2, r3Bad], optsBad);
    assert.equal(Object.keys(collector.loadPricingLedger(optsBad.agDir, { readOnly: true }).calls).length, 2);

    const roOpts = auditFixture(t, [
      { ...auditRow, step_index: 2, model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 },
      { ...auditRow, step_index: 3, model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 }
    ]);
    const roConv = path.join(roOpts.agDir, 'conversations');
    fs.mkdirSync(roConv);
    const roDb = new DatabaseSync(path.join(roConv, auditCid + '.db'));
    roDb.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
    for (const s of [2, 3]) {
      roDb.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat([fb(4, fb(7, Buffer.from('resp-ro3'))), fb(19, Buffer.from('gemini-4-hydrogen'))])), fv(2, s)]));
    }
    roDb.close();
    collector.recordModelCalls([
      { callId: 'resp-ro3', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: t1 }
    ], roOpts);
    const histRo3 = await collector.collectTokenHistoryAsync({ ...roOpts, readOnly: true, useWorker: false });
    assert.equal(histRo3.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 1);
  }

  // 2a. D5.5: 同总耗时 ttft/stream 互换落盘；重建 .db 清空速度清除磁盘旧值；部分清空重算 durationSec/tps 并清 streamingTps
  {
    const opts = auditFixture(t, [{ ...auditRow, step_index: 1, response_id: 's1-spd', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }]);
    const convDir = path.join(opts.agDir, 'conversations');
    fs.mkdirSync(convDir);
    const dbPath = path.join(convDir, auditCid + '.db');
    const writeSpeedDb = (ttft, stream, bumpMs, model = 'gemini-4-hydrogen') => {
      const db = new DatabaseSync(dbPath);
      db.exec('CREATE TABLE IF NOT EXISTS gen_metadata(data BLOB); CREATE TABLE IF NOT EXISTS trajectory_metadata_blob(data BLOB); DELETE FROM gen_metadata; DELETE FROM trajectory_metadata_blob;');
      const inner = [fb(4, fb(7, Buffer.from('s1-spd'))), fb(19, Buffer.from(model))];
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(dbPath, dt, dt);
    };
    writeSpeedDb(1, 4, 2000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    let rec = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-spd'];
    assert.equal(rec.ttftSec, 1); assert.equal(rec.streamingSec, 4); assert.equal(rec.durationSec, 5);

    fs.unlinkSync(dbPath);
    writeSpeedDb(2, 3, 5000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    rec = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-spd'];
    assert.equal(rec.ttftSec, 2); assert.equal(rec.streamingSec, 3); assert.equal(rec.durationSec, 5);
    assert.equal(rec.streamingTps, Number((100 / 3).toFixed(1)));

    fs.unlinkSync(dbPath);
    writeSpeedDb(2, null, 8000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    rec = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-spd'];
    assert.equal(rec.ttftSec, 2); assert.equal(rec.streamingSec ?? null, null);
    assert.equal(rec.streamingTps ?? null, null); assert.equal(rec.durationSec, 2);

    fs.unlinkSync(dbPath);
    writeSpeedDb(null, null, 11000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    rec = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-spd'];
    assert.equal(rec.ttftSec ?? null, null); assert.equal(rec.streamingSec ?? null, null);
    assert.equal(rec.durationSec ?? null, null); assert.equal(rec.tps ?? null, null);
  }

  // 2b. D5.5: transcript 自带速度不得因 .db 重建清空而被抹掉；完整 transcript Scan 1 也须记录 prevSig 以便后续检测 dbChanged
  {
    const opts = auditFixture(t, [{
      ...auditRow, step_index: 1, response_id: 's1-full', model: 'gemini-4-hydrogen',
      modelLabel: 'Gemini 4 Hydrogen', modelExactId: 'gemini-4-hydrogen-exact',
      ttftSec: 1, streamingSec: 4, input_tokens: 1000, output_tokens: 100
    }]);
    const convDir = path.join(opts.agDir, 'conversations');
    fs.mkdirSync(convDir);
    const dbPath = path.join(convDir, auditCid + '.db');
    const parentA = '20000000' + auditCid.slice(8);
    const parentB = '30000000' + auditCid.slice(8);
    const writeFullDb = (parent, model, ttft, stream, bumpMs) => {
      const db = new DatabaseSync(dbPath);
      db.exec('CREATE TABLE IF NOT EXISTS gen_metadata(data BLOB); CREATE TABLE IF NOT EXISTS trajectory_metadata_blob(data BLOB); DELETE FROM gen_metadata; DELETE FROM trajectory_metadata_blob;');
      const inner = [fb(4, fb(7, Buffer.from('s1-full'))), fb(19, Buffer.from(model))];
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      if (parent) db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(dbPath, dt, dt);
    };
    writeFullDb(parentA, 'gemini-4-hydrogen', 1, 4, 2000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    // Even if transcript also carries rootCascadeId on Scan 1:
    const optsComplete = auditFixture(t, [{
      ...auditRow, step_index: 1, response_id: 's1-comp', model: 'gemini-4-hydrogen',
      chatModel: { model: 'gemini-4-hydrogen', modelId: 'gemini-4-hydrogen-exact', modelDisplayName: 'Gemini 4 Hydrogen', timeToFirstToken: '1s', streamingDuration: '4s', usage: { inputTokens: 1000, outputTokens: 100 } },
      input_tokens: 1000, output_tokens: 100
    }]);
    const cDir2 = path.join(optsComplete.agDir, 'conversations');
    fs.mkdirSync(cDir2);
    const dbP2 = path.join(cDir2, auditCid + '.db');
    const writeDb2 = (parent, model, ttft, stream, bumpMs) => {
      const db = new DatabaseSync(dbP2);
      db.exec('CREATE TABLE IF NOT EXISTS gen_metadata(data BLOB); CREATE TABLE IF NOT EXISTS trajectory_metadata_blob(data BLOB); DELETE FROM gen_metadata; DELETE FROM trajectory_metadata_blob;');
      const inner = [fb(4, fb(7, Buffer.from('s1-comp'))), fb(19, Buffer.from(model))];
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      if (parent) db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(dbP2, dt, dt);
    };
    writeDb2(parentA, 'gemini-4-hydrogen', 1, 4, 2000);
    await collector.collectTokenHistoryAsync({ ...optsComplete, useWorker: false });
    fs.unlinkSync(dbP2);
    writeDb2(parentB, 'gemini-4-neon', null, null, 5000);
    await collector.collectTokenHistoryAsync({ ...optsComplete, useWorker: false });
    const compRec = collector.loadPricingLedger(optsComplete.agDir, { readOnly: true }).calls['s1-comp'];
    assert.equal(compRec.parentCascadeId, parentB);
    assert.equal(compRec.model, 'gemini-4-neon');
    assert.equal(compRec.ttftSec, 1);
    assert.equal(compRec.streamingSec, 4);

    // Clear speed in rebuilt .db for transcript-owned speed -> stays intact
    fs.unlinkSync(dbPath);
    writeFullDb(parentB, 'gemini-4-hydrogen', null, null, 5000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    const kept = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls['s1-full'];
    assert.equal(kept.ttftSec, 1);
    assert.equal(kept.streamingSec, 4);
    assert.equal(kept.parentCascadeId, parentB);
  }

  // 2c. D5.5: existingReq 重复行路径传播 _dbRefreshed / _dbClearFields
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meter-d55-dup-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const agDir = path.join(dir, 'ag');
    const cliDir = path.join(dir, 'cli');
    const log1 = path.join(agDir, 'brain', auditCid, '.system_generated', 'logs');
    const log2 = path.join(dir, 'extra', 'brain', auditCid, '.system_generated', 'logs');
    fs.mkdirSync(log1, { recursive: true });
    fs.mkdirSync(log2, { recursive: true });
    const conv1 = path.join(agDir, 'conversations');
    const conv2 = path.join(dir, 'extra', 'conversations');
    fs.mkdirSync(conv1, { recursive: true });
    fs.mkdirSync(conv2, { recursive: true });
    const line = JSON.stringify({ ...auditRow, step_index: 1, response_id: 's1-dup', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }) + '\n';
    fs.writeFileSync(path.join(log1, 'transcript.jsonl'), line);
    fs.writeFileSync(path.join(log2, 'transcript.jsonl'), line);
    const writeDupDb = (cDir, ttft, stream, bumpMs) => {
      const p = path.join(cDir, auditCid + '.db');
      if (fs.existsSync(p)) fs.unlinkSync(p);
      const db = new DatabaseSync(p);
      db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
      const inner = [fb(4, fb(7, Buffer.from('s1-dup'))), fb(19, Buffer.from('gemini-4-hydrogen'))];
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(p, dt, dt);
    };
    writeDupDb(conv1, 1, 4, 2000);
    writeDupDb(conv2, 1, 4, 2000);
    const opts = { agDir, agCliDir: cliDir, stateDir: dir, extraAgDirs: [path.join(dir, 'extra')], includeWsl: false, userStatus: {}, useWorker: false };
    await collector.collectTokenHistoryAsync(opts);
    assert.equal(collector.loadPricingLedger(agDir, { readOnly: true }).calls['s1-dup'].ttftSec, 1);
    writeDupDb(conv2, null, null, 6000);
    await collector.collectTokenHistoryAsync({ ...opts, force: true });
    const afterDup = collector.loadPricingLedger(agDir, { readOnly: true }).calls['s1-dup'];
    assert.equal(afterDup.ttftSec ?? null, null);
    assert.equal(afterDup.streamingSec ?? null, null);
  }

  // 3. D3.5: 首条消息为非父 peerX 或直出 PLANNER_RESPONSE 时不得切掉父代理唯一 send_message；正常父首信仍剥离
  {
    const runChild = (firstLines) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meter-d35-'));
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
      const parentId = 'parent00-1111-2222-3333-444444444444';
      const childId = 'child000-1111-2222-3333-444444444444';
      const peerId = 'peerxxxx-1111-2222-3333-444444444444';
      const cLogs = path.join(dir, 'brain', childId, '.system_generated', 'logs');
      fs.mkdirSync(cLogs, { recursive: true });
      const childEvents = [
        ...firstLines(parentId, peerId),
        { type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index: 5, created_at: '2026-12-25T08:52:00Z', content: `<SYSTEM_MESSAGE>[Message] timestamp=2026-12-25T08:52:00Z sender=${parentId} priority=HIGH content=second task` },
        { type: 'PLANNER_RESPONSE', status: 'DONE', step_index: 6, response_id: 'c-s6', created_at: '2026-12-25T08:52:05Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }
      ];
      fs.writeFileSync(path.join(cLogs, 'transcript.jsonl'), childEvents.map(e => JSON.stringify(e)).join('\n') + '\n');
      const res = collector.collectVerifiedSubagentCallsForSessionSync({
        cascadeId: parentId,
        rootEntries: [{ dir, source: 'desktop' }],
        initialLinks: [{ childCid: childId, parentCascadeId: parentId, parentStepIndex: 1, confidence: 'verified_tool_output' }],
        dispatchEvents: [
          { kind: 'idle', peer: childId, stepIndex: 10, timestamp: Date.parse('2026-12-25T08:51:50Z') },
          { kind: 'send', peer: childId, stepIndex: 11, timestamp: Date.parse('2026-12-25T08:52:00Z') }
        ],
        turns: [{ stepIndex: 1 }, { stepIndex: 11 }]
      });
      return res.subagentCalls;
    };

    const peerFirst = runChild((_, peerId) => [
      { type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index: 0, created_at: '2026-12-25T08:50:00Z', content: `<SYSTEM_MESSAGE>[Message] timestamp=2026-12-25T08:50:00Z sender=${peerId} priority=HIGH content=hi from peer` },
      { type: 'PLANNER_RESPONSE', status: 'DONE', step_index: 1, response_id: 'c-s1', created_at: '2026-12-25T08:50:05Z', model: 'gemini-4-hydrogen', input_tokens: 500, output_tokens: 50 }
    ]);
    assert.equal(peerFirst.find(c => c.callId === 'c-s6')?.parentStepIndex, 11);
    assert.equal(peerFirst.find(c => c.callId === 'c-s6')?.turnAttribution, 'verified');

    const plannerFirst = runChild(() => [
      { type: 'PLANNER_RESPONSE', status: 'DONE', step_index: 0, response_id: 'c-s0', created_at: '2026-12-25T08:50:05Z', model: 'gemini-4-hydrogen', input_tokens: 500, output_tokens: 50 }
    ]);
    assert.equal(plannerFirst.find(c => c.callId === 'c-s6')?.parentStepIndex, 11);
    assert.equal(plannerFirst.find(c => c.callId === 'c-s6')?.turnAttribution, 'verified');

    const parentFirst = runChild((parentId) => [
      { type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index: 0, created_at: '2026-12-25T08:50:00Z', content: `<SYSTEM_MESSAGE>[Message] timestamp=2026-12-25T08:50:00Z sender=${parentId} priority=HIGH content=initial task` },
      { type: 'PLANNER_RESPONSE', status: 'DONE', step_index: 1, response_id: 'c-s1', created_at: '2026-12-25T08:50:05Z', model: 'gemini-4-hydrogen', input_tokens: 500, output_tokens: 50 }
    ]);
    assert.equal(parentFirst.find(c => c.callId === 'c-s1')?.parentStepIndex, 1);
    assert.equal(parentFirst.find(c => c.callId === 'c-s6')?.parentStepIndex, 11);
    assert.equal(parentFirst.find(c => c.callId === 'c-s6')?.turnAttribution, 'verified');
  }
});

test('四轮复审回归: D2.2 流式宿主升级后拒绝不一致终态、D5.5 existingReq 反序刷新防回填、D3.5 tool_calls 首行不误切', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const t1 = '2026-12-25T08:50:00Z';

  // 1. D2.2: streaming 或空用量宿主 + matching final(200) + mismatched final(999)（无 revision）必须保持 2 条
  for (const r1 of [
    { callId: 'resp-x', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'streaming', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 20, created_at: t1 },
    { callId: 'resp-x', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 0, outputTokens: 0, created_at: t1 }
  ]) {
    const r2 = { callId: auditCid + '#2', responseId: 'resp-x', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: t1 };
    const r3 = { callId: auditCid + '#3', responseId: 'resp-x', cascadeId: auditCid, stepIndex: 3, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 999, created_at: t1 };
    const g = core.groupSessionCallsByTurns([], [r1, r2, r3], { cascadeId: auditCid });
    assert.equal(g.totalCalls, 2);
    assert.deepEqual(g.turns.flatMap(x => x.calls).map(c => c.outputTokens).sort((a, b) => a - b), [200, 999]);

    const opts = auditFixture(t, []);
    collector.recordModelCalls([r1, r2, r3], opts);
    const ledgerCalls = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls;
    assert.equal(Object.keys(ledgerCalls).length, 2);
    assert.deepEqual(Object.values(ledgerCalls).map(c => c.outputTokens).sort((a, b) => a - b), [200, 999]);
  }

  // 2. D5.5: existingReq 反序（先扫重建清空/降级 .db 的 conv1，后扫未刷新旧 .db 的 conv2）不得回填旧速度或旧高 rank 模型
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meter-d55-rev-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const agDir = path.join(dir, 'ag');
    const extraDir = path.join(dir, 'extra');
    const cliDir = path.join(dir, 'cli');
    for (const base of [agDir, extraDir]) {
      fs.mkdirSync(path.join(base, 'brain', auditCid, '.system_generated', 'logs'), { recursive: true });
      fs.mkdirSync(path.join(base, 'conversations'), { recursive: true });
      const line = JSON.stringify({ ...auditRow, step_index: 1, response_id: 's1-rev-dup', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }) + '\n';
      fs.writeFileSync(path.join(base, 'brain', auditCid, '.system_generated', 'logs', 'transcript.jsonl'), line);
    }
    const writeDupDb = (base, model, ttft, stream, bumpMs) => {
      const p = path.join(base, 'conversations', auditCid + '.db');
      if (fs.existsSync(p)) fs.unlinkSync(p);
      const db = new DatabaseSync(p);
      db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
      const inner = [fb(4, fb(7, Buffer.from('s1-rev-dup'))), fb(19, Buffer.from(model))];
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(p, dt, dt);
    };
    writeDupDb(agDir, 'gemini-4-hydrogen', 1, 4, 2000);
    writeDupDb(extraDir, 'gemini-4-hydrogen', 1, 4, 2000);
    const opts = { agDir, agCliDir: cliDir, stateDir: dir, extraAgDirs: [extraDir], includeWsl: false, userStatus: {}, useWorker: false };
    await collector.collectTokenHistoryAsync(opts);

    writeDupDb(agDir, 'gemini-pro-orchestrator', 2, null, 6000);
    await collector.collectTokenHistoryAsync({ ...opts, force: true });
    let rec = collector.loadPricingLedger(agDir, { readOnly: true }).calls['s1-rev-dup'];
    assert.equal(rec.model, 'gemini-pro-orchestrator');
    assert.equal(rec.ttftSec, 2);
    assert.equal(rec.streamingSec ?? null, null);
    assert.equal(rec.streamingTps ?? null, null);
    assert.equal(rec.durationSec, 2);

    writeDupDb(agDir, 'gemini-pro-orchestrator', null, null, 9000);
    await collector.collectTokenHistoryAsync({ ...opts, force: true });
    rec = collector.loadPricingLedger(agDir, { readOnly: true }).calls['s1-rev-dup'];
    assert.equal(rec.ttftSec ?? null, null);
    assert.equal(rec.streamingSec ?? null, null);
    assert.equal(rec.durationSec ?? null, null);
    assert.equal(rec.tps ?? null, null);
  }

  // 3. D3.5: 子会话首条事件为 tool_calls（无 PLANNER_RESPONSE）随后收到父代理唯一 send_message 不得被误切
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meter-d35-tc-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const parentId = 'parent00-1111-2222-3333-444444444444';
    const childId = 'child000-1111-2222-3333-444444444444';
    const cLogs = path.join(dir, 'brain', childId, '.system_generated', 'logs');
    fs.mkdirSync(cLogs, { recursive: true });
    const evs = [
      { step_index: 0, created_at: '2026-12-25T08:50:00Z', tool_calls: [{ name: 'read_file', id: 'tc1' }] },
      { type: 'SYSTEM_MESSAGE', source: 'SYSTEM', step_index: 5, created_at: '2026-12-25T08:52:00Z', content: `<SYSTEM_MESSAGE>[Message] timestamp=2026-12-25T08:52:00Z sender=${parentId} priority=HIGH content=second task` },
      { type: 'PLANNER_RESPONSE', status: 'DONE', step_index: 6, response_id: 'c-s6', created_at: '2026-12-25T08:52:05Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }
    ];
    fs.writeFileSync(path.join(cLogs, 'transcript.jsonl'), evs.map(e => JSON.stringify(e)).join('\n') + '\n');
    const res = collector.collectVerifiedSubagentCallsForSessionSync({
      cascadeId: parentId,
      rootEntries: [{ dir, source: 'desktop' }],
      initialLinks: [{ childCid: childId, parentCascadeId: parentId, parentStepIndex: 1, confidence: 'verified_tool_output' }],
      dispatchEvents: [
        { kind: 'idle', peer: childId, stepIndex: 10, timestamp: Date.parse('2026-12-25T08:51:50Z') },
        { kind: 'send', peer: childId, stepIndex: 11, timestamp: Date.parse('2026-12-25T08:52:00Z') }
      ],
      turns: [{ stepIndex: 1 }, { stepIndex: 11 }]
    });
    const c6 = res.subagentCalls.find(c => c.callId === 'c-s6');
    assert.equal(c6?.parentStepIndex, 11);
    assert.equal(c6?.turnAttribution, 'verified');
  }
});

test('五轮复审回归: R1 桌面多子代理不污染、R2 磁盘 mergedFallbackKey 对齐与 source 隔离、R3 readOnly/纯日志 db 共享 responseId、R5 瞬态缺库与冷重启、R7a/R7b', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const parentA = '20000000' + auditCid.slice(8);
  const parentB = '30000000' + auditCid.slice(8);
  const c1 = '11111111' + auditCid.slice(8);
  const c2 = '22222222' + auditCid.slice(8);
  const c3 = '33333333' + auditCid.slice(8);

  // R1 (D3.2): 纯桌面 tc.id + GENERIC 跨轮及同轮派发不得滞留污染后续子代理；同时保持 TOOL_RESULT 原位升级
  {
    const deskCross = auditTimeline([
      { type: 'PLANNER_RESPONSE', step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'researcher' } }] },
      { type: 'GENERIC', step_index: 2, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c1 }) },
      { type: 'USER_INPUT', step_index: 10, content: 'turn 2' },
      { type: 'PLANNER_RESPONSE', step_index: 11, tool_calls: [{ id: 'tc-2', name: 'invoke_subagent', args: { Role: 'coder' } }] },
      { type: 'GENERIC', step_index: 12, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c2 }) }
    ]).subagentLinks;
    assert.equal(deskCross.find(l => l.childCid === c1)?.parentStepIndex, 1);
    assert.equal(deskCross.find(l => l.childCid === c1)?.subagentRole, 'researcher');
    assert.equal(deskCross.find(l => l.childCid === c2)?.parentStepIndex, 11);
    assert.equal(deskCross.find(l => l.childCid === c2)?.subagentRole, 'coder');
    assert.equal(deskCross.find(l => l.childCid === c2)?.confidence, 'verified_tool_output');

    const deskSameTurn = auditTimeline([
      { type: 'PLANNER_RESPONSE', step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'r1' } }] },
      { type: 'GENERIC', step_index: 2, source: 'MODEL', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'PLANNER_RESPONSE', step_index: 5, tool_calls: [{ id: 'tc-2', name: 'invoke_subagent', args: { Role: 'r2' } }] },
      { type: 'GENERIC', step_index: 6, source: 'MODEL', content: JSON.stringify({ conversationId: c2 }) }
    ]).subagentLinks;
    assert.equal(deskSameTurn.find(l => l.childCid === c2)?.parentStepIndex, 5);
    assert.equal(deskSameTurn.find(l => l.childCid === c2)?.subagentRole, 'r2');

    const swapped = auditTimeline([
      { type: 'PLANNER_RESPONSE', step_index: 1, tool_calls: [
        { id: 'tc-1', name: 'invoke_subagent', args: { Role: 'researcher' } },
        { id: 'tc-2', name: 'invoke_subagent', args: { Role: 'coder' } }
      ] },
      { type: 'GENERIC', step_index: 2, source: 'MODEL', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 3, tool_call_id: 'tc-2', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 4, source: 'MODEL', content: JSON.stringify({ conversationId: c2 }) },
      { type: 'PLANNER_RESPONSE', step_index: 10, tool_calls: [{ id: 'tc-3', name: 'invoke_subagent', args: { Role: 'tester' } }] },
      { type: 'GENERIC', step_index: 11, source: 'MODEL', content: JSON.stringify({ conversationId: c3 }) }
    ]).subagentLinks;
    assert.equal(swapped.find(l => l.childCid === c1)?.subagentRole, 'coder');
    assert.equal(swapped.find(l => l.childCid === c2)?.subagentRole, 'researcher');
    assert.equal(swapped.find(l => l.childCid === c3)?.parentStepIndex, 10);
  }

  // R2 (D1.3): 同用量重试写盘更新 mergedFallbackKey 不丢 A；realKeys 两遍 claimed 不碰撞；groupSessionCallsByTurns 按 source 隔离
  {
    const rowA = { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:00Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 };
    const rowB = { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:05Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 };
    const opts = auditFixture(t, [rowA, rowB]);
    collector.recordModelCalls([
      { callId: auditCid + '#5', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: rowB.created_at },
      { callId: 'rpc-B', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: rowB.created_at }
    ], opts);
    const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    assert.equal(hist.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 2);
    const disk = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls;
    assert.equal(Object.keys(disk).length, 2);
    assert.equal(disk['rpc-B']?.mergedFallbackKey, auditCid + '#5@2');
    assert.equal(Boolean(disk[auditCid + '#5']), true);

    const row1 = { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:00Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 };
    const row2 = { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:05Z', model: 'gemini-4-hydrogen', input_tokens: 5000, output_tokens: 200 };
    const opts2 = auditFixture(t, [row1, row2]);
    collector.recordModelCalls([
      { callId: 'rpc-B', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 5000, outputTokens: 200, created_at: row2.created_at, mergedFallbackKey: auditCid + '#5' },
      { callId: 'rpc-C', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 9000, outputTokens: 300, date: '2026-12-25', dateIsProvisional: true, mergedFallbackKey: auditCid + '#5@2' }
    ], opts2);
    const hist2 = await collector.collectTokenHistoryAsync({ ...opts2, useWorker: false });
    assert.equal(hist2.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 3);

    const gSrc = core.groupSessionCallsByTurns([], [
      { callId: 'same-id', source: 'desktop', cascadeId: auditCid, stepIndex: 1, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100 },
      { callId: 'same-id', source: 'cli', cascadeId: auditCid, stepIndex: 1, status: 'final', model: 'gemini-4-hydrogen', inputTokens: 2000, outputTokens: 200 }
    ], { cascadeId: auditCid });
    assert.equal(gSrc.totalCalls, 2);
  }

  // R3 (D2.2): readOnly 流式宿主升级一致性、纯日志+.db 共享 responseId 单条、跨步+同步骤镜像共存单条
  {
    const mkRespDb = (dir, steps, respId) => {
      const convDir = path.join(dir, 'conversations');
      fs.mkdirSync(convDir, { recursive: true });
      const db = new DatabaseSync(path.join(convDir, auditCid + '.db'));
      db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
      for (const st of steps) {
        db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([
          fb(1, Buffer.concat([fb(4, fb(7, Buffer.from(respId))), fb(19, Buffer.from('gemini-4-hydrogen'))])),
          fv(2, st)
        ]));
      }
      db.close();
    };
    const optsRo = auditFixture(t, [
      { ...auditRow, step_index: 2, created_at: '2026-12-25T08:50:01Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 },
      { ...auditRow, step_index: 3, created_at: '2026-12-25T08:50:02Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 999 }
    ]);
    mkRespDb(optsRo.agDir, [2, 3], 'resp-ro-stream');
    collector.recordModelCalls([{
      callId: 'resp-ro-stream', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'streaming',
      model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 20, created_at: '2026-12-25T08:50:00Z'
    }], optsRo);
    const hRo = await collector.collectTokenHistoryAsync({ ...optsRo, readOnly: true, useWorker: false });
    const hRw = await collector.collectTokenHistoryAsync({ ...optsRo, readOnly: false, useWorker: false });
    assert.equal(hRo.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 2);
    assert.equal(hRw.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 2);
    assert.equal(hRo.dailyMap['2026-12-25'].output, 1199);
    assert.equal(hRw.dailyMap['2026-12-25'].output, 1199);

    const optsRoEq = auditFixture(t, [
      { ...auditRow, step_index: 2, created_at: '2026-12-25T08:50:01Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 },
      { ...auditRow, step_index: 3, created_at: '2026-12-25T08:50:02Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 }
    ]);
    mkRespDb(optsRoEq.agDir, [2, 3], 'resp-ro-eq');
    collector.recordModelCalls([{
      callId: 'resp-ro-eq', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'streaming',
      model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 20, created_at: '2026-12-25T08:50:00Z'
    }], optsRoEq);
    const hRoEq = await collector.collectTokenHistoryAsync({ ...optsRoEq, readOnly: true, useWorker: false });
    assert.equal(hRoEq.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 1);
    assert.equal(hRoEq.dailyMap['2026-12-25'].output, 200);

    // 纯日志 + .db 共享 responseId（无既有 RPC 记录）三层均为 1
    const optsDbOnly = auditFixture(t, [
      { ...auditRow, step_index: 1, created_at: '2026-12-25T08:50:00Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 },
      { ...auditRow, step_index: 2, created_at: '2026-12-25T08:50:01Z', model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 200 }
    ]);
    const convDbOnly = path.join(optsDbOnly.agDir, 'conversations');
    fs.mkdirSync(convDbOnly);
    const dbOnly = new DatabaseSync(path.join(convDbOnly, auditCid + '.db'));
    dbOnly.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
    dbOnly.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([
      fb(1, Buffer.concat([fb(4, fb(7, Buffer.from('resp-db-only'))), fb(19, Buffer.from('gemini-4-hydrogen'))])),
      fv(2, 1), fv(2, 2)
    ]));
    dbOnly.close();
    const hDbOnly = await collector.collectTokenHistoryAsync({ ...optsDbOnly, useWorker: false });
    assert.equal(hDbOnly.dailyCostBySource.all['2026-12-25'].effectiveCallsCount, 1);
    assert.equal(Object.keys(collector.loadPricingLedger(optsDbOnly.agDir, { readOnly: true }).calls).length, 1);
    const gDbOnly = core.groupSessionCallsByTurns([], [
      { callId: auditCid + '#1', responseId: 'resp-db-only', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200 },
      { callId: auditCid + '#2', responseId: 'resp-db-only', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200 }
    ], { cascadeId: auditCid });
    assert.equal(gDbOnly.totalCalls, 1);

    // 跨步 responseId 镜像 + 同步骤无 responseId 镜像共存
    const optsCo = auditFixture(t, []);
    const coCalls = [
      { callId: 'resp-5', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, date: '2026-12-25', dateIsProvisional: true },
      { callId: auditCid + '#2', responseId: 'resp-5', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, created_at: '2026-12-25T08:50:00Z' },
      { callId: auditCid + '#5', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, date: '2026-12-25', dateIsProvisional: true }
    ];
    collector.recordModelCalls(coCalls, optsCo);
    assert.equal(Object.keys(collector.loadPricingLedger(optsCo.agDir, { readOnly: true }).calls).length, 1);
    assert.equal(core.groupSessionCallsByTurns([], coCalls, { cascadeId: auditCid }).totalCalls, 1);
  }

  // R5 (D5.5): 瞬态缺库后恢复刷新、改 responseId 与清 agentRole、模拟冷重启刷新
  {
    const opts = auditFixture(t, [{ ...auditRow, step_index: 1, model: 'gemini-4-hydrogen', input_tokens: 1000, output_tokens: 100 }]);
    const convDir = path.join(opts.agDir, 'conversations');
    fs.mkdirSync(convDir);
    const dbPath = path.join(convDir, auditCid + '.db');
    const writeDb = (parent, model, respId, ttft, stream, bumpMs) => {
      if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
      const db = new DatabaseSync(dbPath);
      db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
      const inner = [fb(4, fb(7, Buffer.from(respId))), fb(19, Buffer.from(model))];
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
      if (parent) db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
      db.close();
      const dt = new Date(Date.now() + bumpMs);
      fs.utimesSync(dbPath, dt, dt);
    };
    writeDb(parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    // Scan 2: 瞬态缺库
    fs.unlinkSync(dbPath);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    // Scan 3: 恢复重建并改 responseId、清空 parentCascadeId
    writeDb(null, 'gemini-4-neon', 'resp-new', 7, 3, 5000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    const rec3 = Object.values(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls)[0];
    assert.equal(rec3.parentCascadeId ?? null, null);
    assert.equal(rec3.agentRole ?? null, null);
    assert.equal(rec3.responseId, 'resp-new');
    assert.equal(rec3.modelExactId || rec3.model, 'gemini-4-neon');
    assert.equal(rec3.ttftSec, 7);

    // 模拟冷重启：清除 require 缓存后重建 .db 仍能刷新既有账本
    writeDb(parentB, 'gemini-4-hydrogen', 'resp-cold', 4, 2, 9000);
    delete require.cache[require.resolve('./meter-collector')];
    const freshCollector = require('./meter-collector');
    await freshCollector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    const recCold = Object.values(freshCollector.loadPricingLedger(opts.agDir, { readOnly: true }).calls)[0];
    assert.equal(recCold.parentCascadeId, parentB);
    assert.equal(recCold.responseId, 'resp-cold');
    assert.equal(recCold.ttftSec, 4);
  }

  // R7a (D5.6): 首次遇到 wal_without_shm，随后原地截断 -wal 不改目录 mtimeMs 也能在 15s 内刷新
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meter-d56-first-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const convDir = path.join(dir, 'conversations');
    fs.mkdirSync(convDir);
    const walCid = '50000000' + auditCid.slice(8);
    const dbPath = path.join(convDir, walCid + '.db');
    const walPath = dbPath + '-wal';
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE trajectory_metadata_blob(data BLOB);');
    db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parentA)));
    db.close();
    fs.writeFileSync(walPath, Buffer.alloc(64, 1));
    const query = () => collector.collectVerifiedSubagentCallsForSessionSync({
      cascadeId: parentA, rootEntries: [{ dir }]
    }).subagentLinks.map(x => x.childCid);
    assert.deepEqual(query(), []);
    const dirMtime = fs.statSync(convDir).mtimeMs;
    fs.truncateSync(walPath, 0);
    assert.equal(fs.statSync(convDir).mtimeMs, dirMtime);
    assert.deepEqual(query(), [walCid]);
  }

  // R7b (D1.6b): groupSessionCallsByTurns dedupMap 不折叠不同 generatorRowIndex 的同键同秒同量记录
  {
    const t0 = Date.parse('2026-12-25T08:50:00Z');
    const gRow = core.groupSessionCallsByTurns([], [
      { callId: auditCid + '#5', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t0, generatorRowIndex: 0 },
      { callId: auditCid + '#5', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, timestamp: t0, generatorRowIndex: 1 }
    ], { cascadeId: auditCid });
    assert.equal(gRow.totalCalls, 2);
  }
});

test('六轮复审回归: R1 3槽乱序/2槽跨步/2槽非错配、R2 claimed阻断与跨源碰撞、R3 时间线callId/多锚点/零用量取消、R5 extraAgDirs冷重启与pinned模型变化', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const parentA = '20000000' + auditCid.slice(8);
  const parentB = '30000000' + auditCid.slice(8);
  const c1 = '11111111' + auditCid.slice(8);
  const c2 = '22222222' + auditCid.slice(8);
  const c3 = '33333333' + auditCid.slice(8);
  const writeDb = (dbPath, parent, model, respId, ttft, stream, bumpMs) => {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
    const inner = [fb(4, fb(7, Buffer.from(respId))), fb(19, Buffer.from(model))];
    if (ttft != null) inner.push(fb(11, dur(ttft)));
    if (stream != null) inner.push(fb(12, dur(stream)));
    db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
    if (parent) db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
    db.close();
    const dt = new Date(Date.now() + bumpMs);
    fs.utimesSync(dbPath, dt, dt);
  };

  // R1-F1: 3 槽并行乱序回执不丢第 3 个子代理
  {
    const links = auditTimeline([
      { ...auditRow, step_index: 1, tool_calls: [
        { id: 'tc-1', name: 'invoke_subagent', args: { Role: 'r1' } },
        { id: 'tc-2', name: 'invoke_subagent', args: { Role: 'r2' } },
        { id: 'tc-3', name: 'invoke_subagent', args: { Role: 'r3' } }
      ] },
      { type: 'GENERIC', step_index: 2, source: 'MODEL', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 3, source: 'MODEL', content: JSON.stringify({ conversationId: c2 }) },
      { type: 'TOOL_RESULT', step_index: 4, tool_call_id: 'tc-1', content: JSON.stringify({ conversationId: c2 }) },
      { type: 'TOOL_RESULT', step_index: 5, tool_call_id: 'tc-3', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 6, source: 'MODEL', content: JSON.stringify({ conversationId: c3 }) }
    ]).subagentLinks;
    assert.equal(links.length, 3);
    assert.equal(links.find(l => l.childCid === c1)?.subagentRole, 'r3');
    assert.equal(links.find(l => l.childCid === c2)?.subagentRole, 'r1');
    assert.equal(links.find(l => l.childCid === c3)?.parentStepIndex, 1);
  }

  // R1-F2: 2 槽同轮跨步回收清理 ambiguousStep，不产生 role 与 parentStepIndex:null 矛盾
  {
    const links = auditTimeline([
      { ...auditRow, step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'r1' } }] },
      { ...auditRow, step_index: 5, tool_calls: [{ id: 'tc-2', name: 'invoke_subagent', args: { Role: 'r2' } }] },
      { type: 'GENERIC', step_index: 6, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 7, tool_call_id: 'tc-2', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 8, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c2 }) }
    ]).subagentLinks;
    const l2 = links.find(l => l.childCid === c2);
    assert.equal(l2?.parentStepIndex, 1);
    assert.equal(l2?.subagentRole, 'r1');
    assert.equal(l2?.confidence, 'verified_tool_output');
  }

  // R1-F3 (a/b): 2 槽非错配 fromPool === 'claimed' 清理剩余唯一槽位
  {
    const linksA = auditTimeline([
      { ...auditRow, step_index: 1, tool_calls: [
        { id: 'tc-1', name: 'invoke_subagent', args: { Role: 'researcher' } },
        { id: 'tc-2', name: 'invoke_subagent', args: { Role: 'coder' } }
      ] },
      { type: 'GENERIC', step_index: 2, source: 'MODEL', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 3, tool_call_id: 'tc-1', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 4, source: 'MODEL', content: JSON.stringify({ conversationId: c2 }) }
    ]).subagentLinks;
    assert.equal(linksA.find(l => l.childCid === c2)?.subagentRole, 'coder');

    const linksB = auditTimeline([
      { ...auditRow, step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'r1' } }] },
      { type: 'USER_INPUT', step_index: 5, content: 'turn 2' },
      { ...auditRow, step_index: 11, tool_calls: [{ id: 'tc-2', name: 'invoke_subagent', args: { Role: 'r2' } }] },
      { type: 'GENERIC', step_index: 12, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 13, tool_call_id: 'tc-1', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 14, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c2 }) }
    ]).subagentLinks;
    const l2b = linksB.find(l => l.childCid === c2);
    assert.equal(l2b?.parentStepIndex, 11);
    assert.equal(l2b?.subagentRole, 'r2');
    assert.equal(l2b?.confidence, 'verified_tool_output');
  }

  // R2-F1: 有时间戳非匹配 realKey 不阻断精确移动
  {
    const opts = auditFixture(t, [
      { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:00Z', input_tokens: 1000, output_tokens: 100 },
      { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:05Z', input_tokens: 5000, output_tokens: 200 }
    ]);
    collector.recordModelCalls([
      { callId: 'rpc-B', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 5000, outputTokens: 200, created_at: '2026-12-25T08:50:05Z', mergedFallbackKey: auditCid + '#5' },
      { callId: 'rpc-X', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 9000, outputTokens: 300, created_at: '2026-12-25T08:50:09Z', mergedFallbackKey: auditCid + '#5@2' }
    ], opts);
    const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    const disk = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls;
    assert.equal(hist.dailyCostBySource.all['2026-12-25']?.effectiveCallsCount, 3);
    assert.equal(Object.keys(disk).length, 3);
    assert.equal(disk['rpc-B']?.mergedFallbackKey, auditCid + '#5@2');
  }

  // R2-F2: desktop 与 cli 共享同 cascadeId 与显式 response_id / 回退键 cid#5 互不吞并
  for (const rid of ['shared-src-1', undefined]) {
    const opts = auditFixture(t, [{ ...auditRow, step_index: 5, ...(rid ? { response_id: rid } : {}), input_tokens: 1000, output_tokens: 100 }]);
    const cliLogDir = path.join(opts.agCliDir, 'brain', auditCid, '.system_generated', 'logs');
    fs.mkdirSync(cliLogDir, { recursive: true });
    fs.writeFileSync(path.join(cliLogDir, 'transcript.jsonl'), JSON.stringify({ ...auditRow, step_index: 5, ...(rid ? { response_id: rid } : {}), input_tokens: 2000, output_tokens: 200 }) + '\n');
    const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false });
    assert.equal(hist.dailyCostBySource.all['2026-12-25']?.effectiveCallsCount, 2);
    assert.equal(hist.dailyCostBySource.desktop['2026-12-25']?.effectiveCallsCount, 1);
    assert.equal(hist.dailyCostBySource.cli['2026-12-25']?.effectiveCallsCount, 1);
  }

  // R3-F1 (a/b): collectSessionTimelineCoreAsync 不覆写 callId 为 .db responseId
  for (const [rows, steps, rid] of [
    [[
      { ...auditRow, step_index: 1, status: 'RUNNING', created_at: '2026-12-25T08:50:00Z', input_tokens: 1000, output_tokens: 20 },
      { ...auditRow, step_index: 2, status: 'DONE', created_at: '2026-12-25T08:50:01Z', input_tokens: 1000, output_tokens: 200 },
      { ...auditRow, step_index: 3, status: 'DONE', created_at: '2026-12-25T08:50:02Z', input_tokens: 1000, output_tokens: 999 }
    ], [1, 2, 3], 'resp-db-strm3'],
    [[
      { ...auditRow, step_index: 1, status: 'DONE', created_at: '2026-12-25T08:50:00Z', input_tokens: 1000, output_tokens: 200 },
      { ...auditRow, step_index: 2, status: 'DONE', created_at: '2026-12-25T08:50:01Z', input_tokens: 1000, output_tokens: 999 }
    ], [1, 2], 'resp-2diff']
  ]) {
    const opts = auditFixture(t, rows);
    const dbPath = path.join(opts.agDir, 'conversations', auditCid + '.db');
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
    for (const st of steps) {
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([
        fb(1, Buffer.concat([fb(4, fb(7, Buffer.from(rid))), fb(19, Buffer.from('gemini-4-hydrogen'))])),
        fv(2, st)
      ]));
    }
    db.close();
    const tl = await collector.collectSessionTimelineCoreAsync(auditCid, opts);
    assert.equal(tl.totalCalls, 2);
    assert.equal(tl.turns.flatMap(x => x.calls).reduce((a, c) => a + (c.outputTokens || 0), 0), 1199);
  }

  // R3-F2: groupSessionCallsByTurns 多锚点对齐 3 步共享 responseId
  {
    const g = core.groupSessionCallsByTurns([], [
      { callId: auditCid + '#1', responseId: 'resp-db-3', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200 },
      { callId: auditCid + '#2', responseId: 'resp-db-3', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 999 },
      { callId: auditCid + '#3', responseId: 'resp-db-3', cascadeId: auditCid, stepIndex: 3, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 999 }
    ], { cascadeId: auditCid });
    assert.equal(g.totalCalls, 2);
    assert.equal(g.turns.flatMap(x => x.calls).reduce((a, c) => a + (c.outputTokens || 0), 0), 1199);
  }

  // R3-F3: 零 Token 终态 canceled 不得吞并无修订非零 final
  {
    const cCalls = [
      { callId: auditCid + '#1', responseId: 'resp-c0', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'canceled', outcomeStatus: 'canceled', model: 'gemini-4-hydrogen', inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      { callId: auditCid + '#2', responseId: 'resp-c0', cascadeId: auditCid, stepIndex: 2, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, totalTokens: 1200 }
    ];
    assert.equal(core.groupSessionCallsByTurns([], cCalls, { cascadeId: auditCid }).totalCalls, 2);
    const opts = auditFixture(t, []);
    collector.recordModelCalls(cCalls, opts);
    assert.equal(Object.keys(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls).length, 2);
  }

  const writeLog = (dir, rows) => {
    const logDir = path.join(dir, 'brain', auditCid, '.system_generated', 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    fs.writeFileSync(path.join(logDir, 'transcript.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  };
  // R5-F1 (a/b/c): extraAgDirs 多副本冷重启刷新
  {
    // (a) Scan 1 双副本，冷重启删 dbA 重建 dbB
    const extraDir = makeTempDir();
    t.after(() => fs.rmSync(extraDir, { recursive: true, force: true }));
    const logRow = [{ ...auditRow, step_index: 1, input_tokens: 1000, output_tokens: 100 }];
    const opts = { ...auditFixture(t, logRow), extraAgDirs: [extraDir] };
    writeLog(extraDir, logRow);
    const dbA = path.join(opts.agDir, 'conversations', auditCid + '.db');
    const dbB = path.join(extraDir, 'conversations', auditCid + '.db');
    writeDb(dbA, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    writeDb(dbB, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });
    fs.unlinkSync(dbA);
    writeDb(dbB, parentB, 'gemini-4-neon', 'resp-extra-new', 7, 3, 5000);
    delete require.cache[require.resolve('./meter-collector')];
    const freshA = require('./meter-collector');
    await freshA.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });
    const recA = Object.values(freshA.loadPricingLedger(opts.agDir, { readOnly: true }).calls)[0];
    assert.equal(recA?.parentCascadeId, parentB);
    assert.equal(recA?.modelExactId || recA?.model, 'gemini-4-neon');
    assert.equal(recA?.responseId, 'resp-extra-new');
    assert.equal(recA?.ttftSec, 7);

    // (b) dbA 不变，仅重建 dbB 后冷重启
    const extraDirB = makeTempDir();
    t.after(() => fs.rmSync(extraDirB, { recursive: true, force: true }));
    const optsB = { ...auditFixture(t, logRow), extraAgDirs: [extraDirB] };
    writeLog(extraDirB, logRow);
    const dbA2 = path.join(optsB.agDir, 'conversations', auditCid + '.db');
    const dbB2 = path.join(extraDirB, 'conversations', auditCid + '.db');
    writeDb(dbA2, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    writeDb(dbB2, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    await freshA.collectTokenHistoryAsync({ ...optsB, useWorker: false, force: true });
    writeDb(dbB2, parentB, 'gemini-4-neon', 'resp-b-only', 6, 2, 6000);
    delete require.cache[require.resolve('./meter-collector')];
    const freshB = require('./meter-collector');
    await freshB.collectTokenHistoryAsync({ ...optsB, useWorker: false, force: true });
    const recB = Object.values(freshB.loadPricingLedger(optsB.agDir, { readOnly: true }).calls)[0];
    assert.equal(recB?.parentCascadeId, parentB);
    assert.equal(recB?.modelExactId || recB?.model, 'gemini-4-neon');
    assert.equal(recB?.responseId, 'resp-b-only');

    // (c) Scan 1 仅 extraDir 有 .db，冷重启删 dbB 改由 agDir 提供重建 .db
    const extraDirC = makeTempDir();
    t.after(() => fs.rmSync(extraDirC, { recursive: true, force: true }));
    const optsC = { ...auditFixture(t, logRow), extraAgDirs: [extraDirC] };
    writeLog(extraDirC, logRow);
    const dbA3 = path.join(optsC.agDir, 'conversations', auditCid + '.db');
    const dbB3 = path.join(extraDirC, 'conversations', auditCid + '.db');
    writeDb(dbB3, parentA, 'gemini-4-hydrogen', 'resp-b1', 1, 2, 1000);
    await freshB.collectTokenHistoryAsync({ ...optsC, useWorker: false, force: true });
    fs.unlinkSync(dbB3);
    writeDb(dbA3, parentB, 'gemini-4-neon', 'resp-a2', 8, 2, 7000);
    delete require.cache[require.resolve('./meter-collector')];
    const freshC = require('./meter-collector');
    await freshC.collectTokenHistoryAsync({ ...optsC, useWorker: false, force: true });
    const recC = Object.values(freshC.loadPricingLedger(optsC.agDir, { readOnly: true }).calls)[0];
    assert.equal(recC?.parentCascadeId, parentB);
    assert.equal(recC?.modelExactId || recC?.model, 'gemini-4-neon');
    assert.equal(recC?.responseId, 'resp-a2');
    assert.equal(recC?.ttftSec, 8);
  }

  // R5-F2: RPC 入账记录经 mergedFallbackKey 钉死后，.db 重建变更模型不双计且刷新元数据
  {
    const opts = auditFixture(t, [{ ...auditRow, step_index: 1, input_tokens: 1000, output_tokens: 100 }]);
    const dbPath = path.join(opts.agDir, 'conversations', auditCid + '.db');
    writeDb(dbPath, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    collector.recordModelCalls([{
      callId: 'resp-old', cascadeId: auditCid, stepIndex: 1, source: 'desktop', status: 'final',
      model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: '2026-12-25T08:50:00Z', mergedFallbackKey: auditCid + '#1'
    }], opts);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });
    writeDb(dbPath, parentB, 'gemini-4-neon', 'resp-new', 7, 3, 5000);
    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });
    const disk = collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls;
    assert.equal(Object.keys(disk).length, 1);
    const updated = disk['resp-old'];
    assert.equal(updated?.modelExactId || updated?.model, 'gemini-4-neon');
    assert.equal(updated?.parentCascadeId, parentB);
    assert.equal(updated?.responseId, 'resp-new');
    assert.equal(updated?.ttftSec, 7);
  }
});

test('七轮收口回归: R1-F2/F3, R2-F2, R3-F2/F3, R5-F1, R6-F2', async t => {
  const encVarint = (n) => {
    const bytes = []; let v = n;
    while (v >= 0x80) { bytes.push((v & 0x7f) | 0x80); v >>>= 7; }
    bytes.push(v); return Buffer.from(bytes);
  };
  const fb = (num, buf) => Buffer.concat([encVarint((num << 3) | 2), encVarint(buf.length), buf]);
  const fv = (num, val) => Buffer.concat([encVarint((num << 3) | 0), encVarint(val)]);
  const dur = (sec) => Buffer.concat([fv(1, sec)]);
  const parentA = '20000000' + auditCid.slice(8);
  const c1 = '11111111' + auditCid.slice(8);
  const c2 = '22222222' + auditCid.slice(8);
  const c3 = '33333333' + auditCid.slice(8);
  const writeDb = (dbPath, parent, model, respId, ttft, stream, bumpMs) => {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE gen_metadata(data BLOB); CREATE TABLE trajectory_metadata_blob(data BLOB);');
    if (respId || model || ttft != null || stream != null) {
      const inner = [];
      if (respId) inner.push(fb(4, fb(7, Buffer.from(respId))));
      if (model) inner.push(fb(19, Buffer.from(model)));
      if (ttft != null) inner.push(fb(11, dur(ttft)));
      if (stream != null) inner.push(fb(12, dur(stream)));
      db.prepare('INSERT INTO gen_metadata VALUES(?)').run(Buffer.concat([fb(1, Buffer.concat(inner)), fv(2, 1)]));
    }
    if (parent) db.prepare('INSERT INTO trajectory_metadata_blob VALUES(?)').run(fb(5, Buffer.from(parent)));
    db.close();
    const dt = new Date(Date.now() + bumpMs);
    fs.utimesSync(dbPath, dt, dt);
  };

  // R1-F2: USER_INPUT 必须对 anonymousClaimedInvokes 标记 crossedTurn，防止退回后匿名跨轮误绑
  {
    const links = auditTimeline([
      { ...auditRow, step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'r1' } }] },
      { ...auditRow, step_index: 2, tool_calls: [{ id: 'tc-2', name: 'invoke_subagent', args: { Role: 'r2' } }] },
      { type: 'GENERIC', step_index: 3, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c1 }) },
      { type: 'USER_INPUT', step_index: 4, content: 'turn 2' },
      { type: 'TOOL_RESULT', step_index: 5, tool_call_id: 'tc-2', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'GENERIC', step_index: 6, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c2 }) }
    ]).subagentLinks;
    const l1 = links.find(l => l.childCid === c1);
    const l2 = links.find(l => l.childCid === c2);
    assert.equal(l1?.parentStepIndex, 2);
    assert.equal(l1?.subagentRole, 'r2');
    assert.equal(l1?.confidence, 'verified_tool_output');
    assert.equal(l2?.parentStepIndex, null);
    assert.equal(l2?.subagentRole, '');
    assert.equal(l2?.confidence, 'verified_unassigned');
  }

  // R1-F3: 3 槽直出 TOOL_RESULT 消歧后清理唯一剩余槽位 uncertain/ambiguousStep
  {
    const links = auditTimeline([
      { ...auditRow, step_index: 1, tool_calls: [{ id: 'tc-1', name: 'invoke_subagent', args: { Role: 'r1' } }] },
      { ...auditRow, step_index: 5, tool_calls: [{ id: 'tc-2', name: 'invoke_subagent', args: { Role: 'r2' } }] },
      { ...auditRow, step_index: 9, tool_calls: [{ id: 'tc-3', name: 'invoke_subagent', args: { Role: 'r3' } }] },
      { type: 'GENERIC', step_index: 10, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 11, tool_call_id: 'tc-1', content: JSON.stringify({ conversationId: c1 }) },
      { type: 'TOOL_RESULT', step_index: 12, tool_call_id: 'tc-2', content: JSON.stringify({ conversationId: c2 }) },
      { type: 'GENERIC', step_index: 13, source: 'MODEL', content: 'Created the following subagent:\n' + JSON.stringify({ conversationId: c3 }) }
    ]).subagentLinks;
    const l3 = links.find(l => l.childCid === c3);
    assert.equal(l3?.parentStepIndex, 9);
    assert.equal(l3?.subagentRole, 'r3');
    assert.equal(l3?.confidence, 'verified_tool_output');
  }

  // R2-F2 (a): desktop 12-20 与 cli 12-25 共享显式 ID / 回退键 cid#5 二次扫描互不串日期且暖扫描 0 次 .lock
  for (const rid of ['shared-src-1', undefined]) {
    const deskRow = { ...auditRow, step_index: 5, created_at: '2026-12-20T08:50:00Z', ...(rid ? { response_id: rid } : {}), input_tokens: 1000, output_tokens: 100 };
    const cliRow = { ...auditRow, step_index: 5, created_at: '2026-12-25T08:50:00Z', ...(rid ? { response_id: rid } : {}), input_tokens: 2000, output_tokens: 200 };
    const opts = auditFixture(t, [deskRow]);
    const cliLogDir = path.join(opts.agCliDir, 'brain', auditCid, '.system_generated', 'logs');
    fs.mkdirSync(cliLogDir, { recursive: true });
    fs.writeFileSync(path.join(cliLogDir, 'transcript.jsonl'), JSON.stringify(cliRow) + '\n');

    await collector.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });

    let lockOpens = 0;
    const origOpenSync = fs.openSync;
    fs.openSync = function (p, ...rest) {
      if (String(p).endsWith('.lock')) lockOpens++;
      return origOpenSync.call(this, p, ...rest);
    };
    let hist2;
    try {
      hist2 = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });
    } finally {
      fs.openSync = origOpenSync;
    }
    assert.equal(lockOpens, 0, `warm scan lock count for rid=${rid}`);
    assert.equal(hist2.dailyCostBySource.desktop['2026-12-20']?.effectiveCallsCount, 1);
    assert.equal(hist2.dailyCostBySource.desktop['2026-12-25'], undefined);
    assert.equal(hist2.dailyCostBySource.cli['2026-12-25']?.effectiveCallsCount, 1);
  }

  // R2-F2 (b): cli 回退键升级到已被 desktop 占用的 shared-src-1 (readOnly) 不覆写 desktop 12-20
  {
    const opts = auditFixture(t, []);
    const cliLogDir = path.join(opts.agCliDir, 'brain', auditCid, '.system_generated', 'logs');
    fs.mkdirSync(cliLogDir, { recursive: true });
    fs.writeFileSync(path.join(cliLogDir, 'transcript.jsonl'), JSON.stringify({
      ...auditRow, step_index: 5, response_id: 'shared-src-1', created_at: '2026-12-25T08:50:00Z', input_tokens: 2000, output_tokens: 200
    }) + '\n');
    collector.recordModelCalls([
      { callId: 'shared-src-1', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 100, created_at: '2026-12-20T08:50:00Z' },
      { callId: auditCid + '#5', cascadeId: auditCid, stepIndex: 5, source: 'cli', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 2000, outputTokens: 200, created_at: '2026-12-25T08:50:00Z' }
    ], opts);
    const histRo = await collector.collectTokenHistoryAsync({ ...opts, readOnly: true, useWorker: false, force: true });
    assert.equal(histRo.dailyCostBySource.desktop['2026-12-20']?.effectiveCallsCount, 1);
    assert.equal(histRo.dailyCostBySource.cli['2026-12-25']?.effectiveCallsCount, 1);
  }

  // R3-F2: 显式 resp-db-3 + 2 条不同用量回退调用双层一致合并为 2 条 (out=1199)
  {
    const r3Calls = [
      { callId: 'resp-db-3', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200 },
      { callId: auditCid + '#6', responseId: 'resp-db-3', cascadeId: auditCid, stepIndex: 6, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 999 },
      { callId: auditCid + '#7', responseId: 'resp-db-3', cascadeId: auditCid, stepIndex: 7, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 999 }
    ];
    const g = core.groupSessionCallsByTurns([], r3Calls, { cascadeId: auditCid });
    assert.equal(g.totalCalls, 2);
    assert.equal(g.turns.flatMap(x => x.calls).reduce((a, c) => a + (c.outputTokens || 0), 0), 1199);
    const opts = auditFixture(t, []);
    collector.recordModelCalls(r3Calls, opts);
    const disk = Object.values(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls);
    assert.equal(disk.length, 2);
    assert.equal(disk.reduce((a, c) => a + (c.outputTokens || 0), 0), 1199);
  }

  // R3-F3: 同步带/不带 responseId 零 Token canceled/failed 不被 final 吞并（双层一致）
  for (const status of ['canceled', 'failed']) {
    for (const withRid of [false, true]) {
      const pair = [
        { callId: 'resp-c0', cascadeId: auditCid, stepIndex: 5, source: 'desktop', status: 'final', model: 'gemini-4-hydrogen', inputTokens: 1000, outputTokens: 200, totalTokens: 1200 },
        { callId: auditCid + '#5', ...(withRid ? { responseId: 'resp-c0' } : {}), cascadeId: auditCid, stepIndex: 5, source: 'desktop', status, outcomeStatus: status, model: 'gemini-4-hydrogen', inputTokens: 0, outputTokens: 0, totalTokens: 0 }
      ];
      assert.equal(core.groupSessionCallsByTurns([], pair, { cascadeId: auditCid }).totalCalls, 2, `${status} withRid=${withRid} core`);
      const opts = auditFixture(t, []);
      collector.recordModelCalls(pair, opts);
      assert.equal(Object.keys(collector.loadPricingLedger(opts.agDir, { readOnly: true }).calls).length, 2, `${status} withRid=${withRid} collector`);
    }
  }

  // R5-F1: 冷重启清空 .db 时清空 responseId（单目录 & extraAgDirs dbA 不变仅清空 dbB）
  {
    const logRow = [{ ...auditRow, step_index: 1, input_tokens: 1000, output_tokens: 100 }];
    const opts1 = auditFixture(t, logRow);
    const db1 = path.join(opts1.agDir, 'conversations', auditCid + '.db');
    writeDb(db1, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    await collector.collectTokenHistoryAsync({ ...opts1, useWorker: false, force: true });
    assert.equal(Object.values(collector.loadPricingLedger(opts1.agDir, { readOnly: true }).calls)[0]?.responseId, 'resp-old');
    writeDb(db1, null, null, null, null, null, 5000);
    delete require.cache[require.resolve('./meter-collector')];
    const fresh1 = require('./meter-collector');
    await fresh1.collectTokenHistoryAsync({ ...opts1, useWorker: false, force: true });
    const rec1 = Object.values(fresh1.loadPricingLedger(opts1.agDir, { readOnly: true }).calls)[0];
    assert.equal(rec1?.responseId, undefined);
    assert.equal(rec1?.parentCascadeId, undefined);
    assert.equal(rec1?.ttftSec, undefined);

    const extraDir = makeTempDir();
    t.after(() => fs.rmSync(extraDir, { recursive: true, force: true }));
    const opts2 = { ...auditFixture(t, logRow), extraAgDirs: [extraDir] };
    const extraLogDir = path.join(extraDir, 'brain', auditCid, '.system_generated', 'logs');
    fs.mkdirSync(extraLogDir, { recursive: true });
    fs.writeFileSync(path.join(extraLogDir, 'transcript.jsonl'), JSON.stringify(logRow[0]) + '\n');
    const dbA = path.join(opts2.agDir, 'conversations', auditCid + '.db');
    const dbB = path.join(extraDir, 'conversations', auditCid + '.db');
    writeDb(dbA, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    writeDb(dbB, parentA, 'gemini-4-hydrogen', 'resp-old', 1, 2, 1000);
    await fresh1.collectTokenHistoryAsync({ ...opts2, useWorker: false, force: true });
    writeDb(dbB, null, null, null, null, null, 6000);
    delete require.cache[require.resolve('./meter-collector')];
    const fresh2 = require('./meter-collector');
    await fresh2.collectTokenHistoryAsync({ ...opts2, useWorker: false, force: true });
    const rec2 = Object.values(fresh2.loadPricingLedger(opts2.agDir, { readOnly: true }).calls)[0];
    assert.equal(rec2?.responseId, undefined);
    assert.equal(rec2?.parentCascadeId, undefined);
    assert.equal(rec2?.ttftSec, undefined);
  }

  // R6-F2: collectTokenHistoryAsync -> normalizeTokenHistoryPayload 端到端含 summary 未来日排除
  {
    const fmtYmd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const now = new Date();
    const today = fmtYmd(now);
    const tomorrow = fmtYmd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const opts = auditFixture(t, [
      { ...auditRow, step_index: 1, created_at: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0).toISOString(), input_tokens: 90000, output_tokens: 10000 },
      { ...auditRow, step_index: 2, created_at: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString(), input_tokens: 180000, output_tokens: 20000 }
    ]);
    const hist = await collector.collectTokenHistoryAsync({ ...opts, useWorker: false, force: true });
    assert.equal(hist.summary.grandTotalTokens, 100000);
    assert.equal(hist.summary.monthTokens, 100000);
    assert.equal(hist.summary.yearTokens, 100000);
    assert.equal(hist.summary.activeDaysCount, 1);
    assert.equal(hist.firstUseDate, today);

    const norm = core.normalizeTokenHistoryPayload({
      ...hist,
      firstUseDate: tomorrow,
      summary: {
        ...hist.summary,
        grandTotalTokens: 300000,
        monthTokens: 300000,
        totalInputTokens: 270000,
        totalOutputTokens: 30000
      }
    }, { todayStr: today });
    assert.equal(norm.summary.grandTotalTokens, 100000);
    assert.equal(norm.summary.monthTokens, 100000);
    assert.equal(norm.firstUseDate, today);

    const optsOnlyTomorrow = auditFixture(t, [
      { ...auditRow, step_index: 1, created_at: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0).toISOString(), input_tokens: 180000, output_tokens: 20000 }
    ]);
    const histTomorrow = await collector.collectTokenHistoryAsync({ ...optsOnlyTomorrow, useWorker: false, force: true });
    assert.equal(histTomorrow.summary.grandTotalTokens, 0);
    assert.equal(histTomorrow.firstUseDate, null);
    assert.equal(core.normalizeTokenHistoryPayload(histTomorrow, { todayStr: today }).firstUseDate, null);
  }
});
