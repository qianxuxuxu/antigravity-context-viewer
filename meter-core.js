(function (root) {
  'use strict';
  const number = value => value !== undefined && value !== null && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
  function parseDurationSec(value) {
    if (value === undefined || value === null) return null;
    if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
    const match = String(value).trim().match(/^([\d.]+)\s*s?$/i);
    if (!match) return null;
    const num = parseFloat(match[1]);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  const MODEL_USAGE_ID_FALLBACK_LABELS = {
    'gemini-flash-worker-agy': 'Gemini 4 Hydrogen (Orchestrator)',
    'model_placeholder_m669': 'Gemini 4 Hydrogen (Orchestrator)',
    'placeholder-m669': 'Gemini 4 Hydrogen (Orchestrator)',
    'm669': 'Gemini 4 Hydrogen (Orchestrator)',
    'model_placeholder_m667': 'Orchestrator (Carbon)',
    'placeholder-m667': 'Orchestrator (Carbon)',
    'm667': 'Orchestrator (Carbon)',
    'model_placeholder_m681': 'Orchestrator (Argon)',
    'placeholder-m681': 'Orchestrator (Argon)',
    'm681': 'Orchestrator (Argon)',
    'model_placeholder_m668': 'Orchestrator (Argon)',
    'placeholder-m668': 'Orchestrator (Argon)',
    'm668': 'Orchestrator (Argon)',
    'model_placeholder_m670': 'Gemini 4 Carbon',
    'placeholder-m670': 'Gemini 4 Carbon',
    'm670': 'Gemini 4 Carbon',
    'gemini-4-hydrogen-sonar': 'Gemini 4 Hydrogen',
    'model_placeholder_m578': 'Gemini 4 Hydrogen',
    'm578': 'Gemini 4 Hydrogen',
    'gemini-4-hydrogen-tiered-high': 'Gemini 4 Hydrogen (High)',
    'model_placeholder_m530': 'Gemini 4 Hydrogen (High)',
    'm530': 'Gemini 4 Hydrogen (High)',
    'gemini-4-hydrogen-tiered-xhigh': 'Gemini 4 Hydrogen (XHigh)',
    'model_placeholder_m531': 'Gemini 4 Hydrogen (XHigh)',
    'm531': 'Gemini 4 Hydrogen (XHigh)',
    'model_placeholder_m525': 'Gemini 4 Hydrogen (High)',
    'm525': 'Gemini 4 Hydrogen (High)',
    'model_placeholder_m526': 'Gemini 4 Hydrogen (Medium)',
    'm526': 'Gemini 4 Hydrogen (Medium)',
    'model_placeholder_m527': 'Gemini 4 Hydrogen (Low)',
    'm527': 'Gemini 4 Hydrogen (Low)',
    'model_placeholder_m528': 'Gemini 4 Hydrogen (XHigh)',
    'm528': 'Gemini 4 Hydrogen (XHigh)',
    'model_placeholder_m532': 'Gemini 4 Neon (High)',
    'placeholder-m532': 'Gemini 4 Neon (High)',
    'm532': 'Gemini 4 Neon (High)',
    'model_placeholder_m533': 'Gemini 4 Neon (Medium)',
    'placeholder-m533': 'Gemini 4 Neon (Medium)',
    'm533': 'Gemini 4 Neon (Medium)',
    'model_placeholder_m534': 'Gemini 4 Neon (Low)',
    'placeholder-m534': 'Gemini 4 Neon (Low)',
    'm534': 'Gemini 4 Neon (Low)',
    'model_placeholder_m535': 'Gemini 4 Neon (XHigh)',
    'placeholder-m535': 'Gemini 4 Neon (XHigh)',
    'm535': 'Gemini 4 Neon (XHigh)',
    'model_placeholder_m536': 'Gemini 4 Neon',
    'placeholder-m536': 'Gemini 4 Neon',
    'm536': 'Gemini 4 Neon',
    'model_placeholder_m537': 'Orchestrator (Neon)',
    'placeholder-m537': 'Orchestrator (Neon)',
    'm537': 'Orchestrator (Neon)',
    'gemini-helium': 'Gemini Helium',
    'gemini-helium-high': 'Gemini Helium (High)',
    'model_placeholder_m556': 'Gemini Helium (High)',
    'placeholder-m556': 'Gemini Helium (High)',
    'm556': 'Gemini Helium (High)',
    'gemini-helium-medium': 'Gemini Helium (Medium)',
    'model_placeholder_m557': 'Gemini Helium (Medium)',
    'placeholder-m557': 'Gemini Helium (Medium)',
    'm557': 'Gemini Helium (Medium)',
    'gemini-helium-low': 'Gemini Helium (Low)',
    'model_placeholder_m558': 'Gemini Helium (Low)',
    'placeholder-m558': 'Gemini Helium (Low)',
    'm558': 'Gemini Helium (Low)',
    'gemini-helium-xhigh': 'Gemini Helium (XHigh)',
    'model_placeholder_m559': 'Gemini Helium (XHigh)',
    'placeholder-m559': 'Gemini Helium (XHigh)',
    'm559': 'Gemini Helium (XHigh)',
    'model_placeholder_m417': 'Gemini 4 Argon (High)',
    'm417': 'Gemini 4 Argon (High)',
    'model_placeholder_m418': 'Gemini 4 Argon (Medium)',
    'm418': 'Gemini 4 Argon (Medium)',
    'model_placeholder_m419': 'Gemini 4 Argon (Low)',
    'm419': 'Gemini 4 Argon (Low)',
    'model_placeholder_m421': 'Gemini 4 Argon',
    'm421': 'Gemini 4 Argon',
    'model_placeholder_m427': 'Gemini 4 Carbon (High)',
    'm427': 'Gemini 4 Carbon (High)',
    'model_placeholder_m437': 'Gemini 4 Carbon (Medium)',
    'm437': 'Gemini 4 Carbon (Medium)',
    'model_placeholder_m438': 'Gemini 4 Carbon (Low)',
    'm438': 'Gemini 4 Carbon (Low)',
    'gemini-3.8-flash-tiered': 'Gemini 3.8 Flash',
    'model_placeholder_m322': 'Gemini 3.8 Flash',
    'm322': 'Gemini 3.8 Flash',
    'model_placeholder_m318': 'Gemini 3.8 Flash (High)',
    'm318': 'Gemini 3.8 Flash (High)',
    'model_placeholder_m319': 'Gemini 3.8 Flash (Medium)',
    'm319': 'Gemini 3.8 Flash (Medium)',
    'model_placeholder_m320': 'Gemini 3.8 Flash (Low)',
    'm320': 'Gemini 3.8 Flash (Low)',
    'model_placeholder_m400': 'Claude Opus 5.5 (Low)',
    'm400': 'Claude Opus 5.5 (Low)',
    'model_placeholder_m401': 'Claude Opus 5.5 (Medium)',
    'm401': 'Claude Opus 5.5 (Medium)',
    'model_placeholder_m402': 'Claude Opus 5.5 (High)',
    'm402': 'Claude Opus 5.5 (High)',
    'model_placeholder_m538': 'Claude Opus 5.5',
    'm538': 'Claude Opus 5.5',
    'model_placeholder_m403': 'Claude Sonnet 5.5 (Low)',
    'm403': 'Claude Sonnet 5.5 (Low)',
    'model_placeholder_m404': 'Claude Sonnet 5.5 (Medium)',
    'm404': 'Claude Sonnet 5.5 (Medium)',
    'model_placeholder_m405': 'Claude Sonnet 5.5 (High)',
    'm405': 'Claude Sonnet 5.5 (High)',
    'model_placeholder_m539': 'Claude Sonnet 5.5',
    'm539': 'Claude Sonnet 5.5',
    'model_placeholder_m198': 'Gemini 3.5 Flash-Lite',
    'm198': 'Gemini 3.5 Flash-Lite',
    'gemini-3.1-flash-lite': 'Gemini 3.1 Flash-Lite',
    'model_placeholder_m50': 'Gemini 3.1 Flash-Lite',
    'm50': 'Gemini 3.1 Flash-Lite',
    'gemini-3-flash': 'Gemini 3 Flash',
    'model_placeholder_m18': 'Gemini 3 Flash',
    'm18': 'Gemini 3 Flash'
  };

  // 运行时动态模型别名与代际血缘自动学习表（从宿主实时 cascadeModelConfigs / availableModels / noticeText 自动同步并持久化）
  let DYNAMIC_MODEL_ALIAS_LABELS = Object.create(null);
  let DYNAMIC_MODEL_LINEAGE = Object.create(null);

  function extractCodenameSlug(rawName) {
    const s = String(rawName || '').trim().toLowerCase()
      .replace(/\s*\((?:low|medium|high|xhigh|minimal|thinking|extended|preview|orchestrator)\)\s*/gi, ' ')
      .replace(/^(?:gemini(?:[-_\s]*\d+(?:\.\d+)?)?|claude(?:[-_\s]*\d+(?:\.\d+)?)?|orchestrator)[-_\s]+/i, '')
      .replace(/[-_\s]+(?:low|medium|high|xhigh|minimal|thinking|extended|preview|disabled|tiered|sonar|eap|trial)$/i, '')
      .replace(/[^a-z0-9.]+/g, ' ')
      .trim();
    if (!s) return '';
    const first = s.split(/\s+/)[0] || '';
    return /^[a-z][a-z0-9.-]{1,24}$/.test(first) ? first : '';
  }

  const LINEAGE_STOPWORDS = new Set([
    'the', 'a', 'an', 'our', 'your', 'this', 'that', 'these', 'those', 'it', 'its',
    'fast', 'faster', 'fastest', 'speed', 'efficiency', 'routine', 'step', 'steps',
    'model', 'models', 'task', 'tasks', 'code', 'coding', 'default', 'other', 'more',
    'all', 'any', 'some', 'most', 'new', 'next', 'legacy', 'previous', 'current',
    'google', 'gemini', 'claude', 'openai', 'anthropic', 'antigravity', 'orchestrator',
    'pro', 'flash', 'lite', 'high', 'low', 'medium', 'xhigh', 'minimal', 'thinking',
    'preview', 'standard', 'extended', 'reasoning', 'agent', 'agents', 'user', 'users'
  ]);

  function isValidLineageCodename(rawWord) {
    if (!rawWord || typeof rawWord !== 'string') return false;
    const lower = rawWord.trim().toLowerCase();
    if (!/^[a-z][a-z0-9.-]{1,24}$/.test(lower)) return false;
    if (LINEAGE_STOPWORDS.has(lower)) return false;
    return true;
  }

  function registerLineageFromNotice(sourceName, noticeText) {
    const txt = String(noticeText || '').trim();
    if (!txt) return false;
    let changed = false;
    const srcCodename = extractCodenameSlug(sourceName);
    // 例："The precursor to Helium for speed and efficiency" -> Helium 继承 Hydrogen (fast/executor)
    // 严格要求目标代号首字母大写（去掉全局 /i 防止吞并 "to the" / "to faster" 等普通英文词）
    const mPrecursor = txt.match(/\b(?:[Pp]recursor|[Pp]redecessor)\s+to\s+([A-Z][A-Za-z0-9.-]{1,24})\b/);
    if (mPrecursor && srcCodename && isValidLineageCodename(mPrecursor[1])) {
      const succ = mPrecursor[1].toLowerCase();
      if (succ !== srcCodename) {
        const prev = DYNAMIC_MODEL_LINEAGE[succ] || {};
        if (prev.precursor !== srcCodename) {
          DYNAMIC_MODEL_LINEAGE[succ] = { ...prev, precursor: srcCodename, updatedAt: Date.now() };
          changed = true;
        }
      }
    }
    // 例："The successor to Neon..." / "replaces Argon" -> 当前模型继承目标前代
    const mSuccessor = txt.match(/\b(?:[Ss]uccessor\s+to|[Rr]eplaces|[Uu]pgrade\s+from)\s+([A-Z][A-Za-z0-9.-]{1,24})\b/);
    if (mSuccessor && srcCodename && isValidLineageCodename(mSuccessor[1])) {
      const pre = mSuccessor[1].toLowerCase();
      if (pre !== srcCodename) {
        const prev = DYNAMIC_MODEL_LINEAGE[srcCodename] || {};
        if (prev.precursor !== pre) {
          DYNAMIC_MODEL_LINEAGE[srcCodename] = { ...prev, precursor: pre, updatedAt: Date.now() };
          changed = true;
        }
      }
    }
    // 例："Neon that may offload routine steps to Helium." -> Helium 为 Orchestrator 默认执行器 (fast)
    const mOffload = txt.match(/\b[Oo]ffload\b[\s\S]{0,40}\bto\s+([A-Z][A-Za-z0-9.-]{1,24})\b/);
    if (mOffload && isValidLineageCodename(mOffload[1])) {
      const execName = mOffload[1].toLowerCase();
      const prev = DYNAMIC_MODEL_LINEAGE[execName] || {};
      if (prev.role !== 'fast' || prev.isOrchestratorExecutor !== true) {
        DYNAMIC_MODEL_LINEAGE[execName] = {
          ...prev,
          role: 'fast',
          isOrchestratorExecutor: true,
          precursor: prev.precursor || 'hydrogen',
          updatedAt: Date.now()
        };
        changed = true;
      }
    }
    return changed;
  }

  function registerDynamicModelAliases(cascadeModelConfigs = [], availableModels = null) {
    let addedOrChanged = 0;
    const putAlias = (rawKey, entry) => {
      if (!rawKey || !entry || (!entry.label && !entry.modelId)) return;
      for (const k of buildLookupKeysForModel(rawKey)) {
        if (!k) continue;
        const prev = DYNAMIC_MODEL_ALIAS_LABELS[k];
        if (!prev || prev.label !== entry.label || prev.modelId !== entry.modelId || (entry.noticeText && prev.noticeText !== entry.noticeText)) {
          DYNAMIC_MODEL_ALIAS_LABELS[k] = {
            label: entry.label || prev?.label || '',
            modelId: entry.modelId || prev?.modelId || '',
            noticeText: entry.noticeText || prev?.noticeText || ''
          };
          addedOrChanged++;
        }
      }
    };

    if (Array.isArray(cascadeModelConfigs)) {
      for (const cfg of cascadeModelConfigs) {
        if (!cfg || typeof cfg !== 'object') continue;
        const lbl = String(cfg.label || cfg.displayName || '').trim();
        const mId = String(cfg.modelId || '').trim();
        const alias = String(cfg.modelOrAlias?.model || cfg.alias || '').trim();
        const noticeFromField = typeof cfg.notice === 'string' ? cfg.notice : (cfg.notice?.text || '');
        const noticeText = String(cfg.noticeText || noticeFromField || cfg.clientNotice || cfg.badgeText || cfg.description || '').trim();
        const hasCleanLabel = lbl && !/^model_placeholder_/i.test(lbl) && !/^placeholder[-_]/i.test(lbl);
        const hasCleanId = mId && !/^model_placeholder_/i.test(mId) && !/^placeholder[-_]/i.test(mId);
        if (hasCleanLabel || hasCleanId) {
          const entry = {
            label: hasCleanLabel ? lbl : '',
            modelId: hasCleanId ? mId : '',
            noticeText
          };
          if (alias) putAlias(alias, entry);
          if (mId && alias && mId !== alias) putAlias(mId, entry);
          if (cfg.model && cfg.model !== alias) putAlias(cfg.model, entry);
        }
        if (noticeText && (hasCleanLabel || hasCleanId)) {
          if (registerLineageFromNotice(hasCleanLabel ? lbl : mId, noticeText)) {
            addedOrChanged++;
          }
        }
      }
    }

    if (availableModels && typeof availableModels === 'object') {
      for (const [k, v] of Object.entries(availableModels)) {
        if (!v || typeof v !== 'object') continue;
        const lbl = String(v.displayName || v.label || '').trim();
        const mId = String(v.modelId || v.normalizedId || k || '').trim();
        const alias = String(v.model || '').trim();
        const noticeText = String(v.noticeText || v.description || '').trim();
        const hasCleanLabel = lbl && !/^model_placeholder_/i.test(lbl);
        const hasCleanId = mId && !/^model_placeholder_/i.test(mId);
        if (hasCleanLabel || hasCleanId) {
          const entry = { label: hasCleanLabel ? lbl : '', modelId: hasCleanId ? mId : '', noticeText };
          if (alias) putAlias(alias, entry);
          if (k) putAlias(k, entry);
        }
        if (noticeText && (hasCleanLabel || hasCleanId)) {
          if (registerLineageFromNotice(hasCleanLabel ? lbl : mId, noticeText)) {
            addedOrChanged++;
          }
        }
      }
    }
    return { changed: addedOrChanged > 0, count: Object.keys(DYNAMIC_MODEL_ALIAS_LABELS).length };
  }

  function loadDynamicModelAliases(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return false;
    let loaded = false;
    if (snapshot.aliases && typeof snapshot.aliases === 'object') {
      for (const [k, v] of Object.entries(snapshot.aliases)) {
        if (!k || !v || typeof v !== 'object') continue;
        DYNAMIC_MODEL_ALIAS_LABELS[String(k).toLowerCase()] = {
          label: String(v.label || ''),
          modelId: String(v.modelId || ''),
          noticeText: String(v.noticeText || '')
        };
        loaded = true;
      }
    }
    if (snapshot.lineage && typeof snapshot.lineage === 'object') {
      for (const [k, v] of Object.entries(snapshot.lineage)) {
        if (!k || !v || typeof v !== 'object') continue;
        DYNAMIC_MODEL_LINEAGE[String(k).toLowerCase()] = { ...v };
        loaded = true;
      }
    }
    return loaded;
  }

  function getDynamicModelAliases() {
    const aliases = {};
    for (const [k, v] of Object.entries(DYNAMIC_MODEL_ALIAS_LABELS)) {
      aliases[k] = { ...v };
    }
    const lineage = {};
    for (const [k, v] of Object.entries(DYNAMIC_MODEL_LINEAGE)) {
      lineage[k] = { ...v };
    }
    return { aliases, lineage };
  }

  function resetDynamicModelAliases() {
    DYNAMIC_MODEL_ALIAS_LABELS = Object.create(null);
    DYNAMIC_MODEL_LINEAGE = Object.create(null);
  }

  function buildLookupKeysForModel(val) {
    const clean = String(val || '').trim().toLowerCase();
    if (!clean) return [];
    const stripped = clean.replace(/^model_/, '');
    const keys = [clean, stripped];
    const mPh = stripped.match(/placeholder[_-]?(m\d+)$/);
    if (mPh) keys.push(`model_placeholder_${mPh[1]}`, `placeholder-${mPh[1]}`, mPh[1]);
    return Array.from(new Set(keys));
  }

  function getModelPoolKey(raw, extraHint = '') {
    if (!raw && !extraHint) return 'unknown';
    const rawParts = (raw && typeof raw === 'object')
      ? [raw.modelExactId, raw.modelId, raw.model, raw.label, raw.modelDisplayName, raw.modelLabel, raw.responseModel, raw.modelOrAlias?.model, raw.poolKey, extraHint]
      : [raw, extraHint];
    const tokens = rawParts.filter(v => typeof v === 'string' && v.trim()).map(v => v.trim());
    if (!tokens.length) return 'unknown';
    const expanded = [...tokens];
    for (const tok of tokens) {
      for (const lk of buildLookupKeysForModel(tok)) {
        const dyn = DYNAMIC_MODEL_ALIAS_LABELS[lk];
        if (dyn && (dyn.label || dyn.modelId)) {
          if (dyn.label) expanded.push(dyn.label);
          if (dyn.modelId) expanded.push(dyn.modelId);
          break;
        }
        const mapped = MODEL_USAGE_ID_FALLBACK_LABELS[lk];
        if (mapped) {
          expanded.push(mapped);
          break;
        }
      }
    }
    const s = expanded.join(' ').toLowerCase().trim();
    if (!s) return 'unknown';
    if (s.includes('carbon') || s.includes('gemini-4-carbon') || s.includes('m670') || s.includes('m667')) {
      return 'gemini-4-carbon';
    }
    // 显式 Neon / Helium / Hydrogen 必须优先于裸 gemini-pro-orchestrator 匹配，避免 Orchestrator (Neon) 被劫持到 Argon 池
    if (s.includes('neon') || s.includes('gemini-4-neon') || /\bm537\b/.test(s)) {
      return 'gemini-4-neon';
    }
    if (s.includes('helium') || s.includes('gemini-helium') || /\bgemini[-_ ]?(?:4[-_ ]?)?he\b/.test(s)) {
      return 'gemini-helium';
    }
    if (s.includes('hydrogen') || s.includes('gemini-4-hydrogen') || s.includes('worker-agy') || /\bm669\b/.test(s)) {
      return 'gemini-4-hydrogen';
    }
    // 其次匹配 Argon / Orchestrator (Argon)，允许裸 gemini-pro-orchestrator 与已知变体但不吞并未知后缀
    if (s.includes('argon') || s.includes('gemini-4-argon') || s.includes('m668') || s.includes('m681') || /\bgemini-pro-orchestrator(?:-(?:argon|g1(?:-pro)?))?(?![a-z0-9-])/.test(s)) {
      return 'gemini-4-argon';
    }
    if (s.includes('flash') || s.includes('gemini-3.8-flash') || s.includes('gemini-3-flash') || s.includes('gemini-2.5-flash')) {
      return 'gemini-3.8-flash';
    }
    if (s.includes('pro') && (s.includes('gemini-3') || s.includes('gemini-4') || s.includes('high') || s.includes('low'))) {
      return 'gemini-4-hydrogen';
    }
    if (s.includes('opus') || s.includes('claude-opus')) return 'claude-opus-5-5';
    if (s.includes('sonnet') || s.includes('claude-sonnet')) return 'claude-sonnet-5-5';
    if (s.includes('claude')) return 'claude-sonnet-5-5';
    if (s.includes('gpt-oss') || s.includes('gpt')) return 'gpt-oss-120b';
    const cleanedUnknown = s
      .replace(/\b(?:model_)?placeholder[_-]?m\d+\b/gi, ' ')
      .replace(/\b(?:low|medium|high|xhigh|minimal|thinking|disabled)\b/gi, ' ')
      .replace(/[^a-z0-9_-]/g, '');
    return cleanedUnknown || s.replace(/[^a-z0-9_-]/g, '') || 'unknown';
  }

  function getSharedQuotaGroupKey(raw, extraHint = '') {
    const pk = getModelPoolKey(raw, extraHint);
    if (pk === 'gemini-4-neon' || pk === 'gemini-helium' || pk === 'gemini-4-hydrogen' || pk === 'gemini-3.8-flash') return 'shared_gemini_main';
    if (pk === 'claude-opus-5-5' || pk === 'claude-sonnet-5-5' || pk === 'gpt-oss-120b') return 'shared_3p_pool';
    if (pk === 'gemini-4-argon') return 'shared_gemini_argon';
    if (pk === 'gemini-4-carbon') return 'shared_gemini_carbon';
    return pk && pk !== 'unknown' ? `shared_${pk}` : 'unknown';
  }

  function formatLocalDateStr(dt) {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function formatResetTimeZh(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      const m = d.getMonth() + 1;
      const day = d.getDate();
      const h = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${m}月${day}日 ${h}:${min}`;
    } catch {
      return String(isoStr);
    }
  }

  function parseQuotaFraction(rawQuota, options = {}) {
    if (!rawQuota || typeof rawQuota !== 'object') {
      return { fraction: null, hasValue: false, isExhausted: false, source: 'missing' };
    }
    const candidates = [
      rawQuota.remainingFraction,
      rawQuota.remaining_fraction,
      rawQuota.fraction
    ];
    for (const c of candidates) {
      if (typeof c === 'number' && Number.isFinite(c)) {
        const clamped = Math.max(0, Math.min(1, c));
        return {
          fraction: clamped,
          hasValue: true,
          isExhausted: clamped === 0,
          source: 'fraction'
        };
      }
    }
    const amtCandidates = [rawQuota.remainingAmount, rawQuota.remaining_amount, rawQuota.remaining];
    for (const rawAmt of amtCandidates) {
      if (rawAmt === undefined || rawAmt === null || rawAmt === '') continue;
      // Protobuf int64 在 protojson 中常序列化为十进制数字字符串
      const amt = typeof rawAmt === 'number'
        ? rawAmt
        : (typeof rawAmt === 'string' && /^-?\d+(\.\d+)?$/.test(rawAmt.trim()) ? Number(rawAmt.trim()) : NaN);
      if (Number.isFinite(amt)) {
        if (amt <= 0) {
          return { fraction: 0, hasValue: true, isExhausted: true, source: 'amount_zero' };
        }
        const rawTotal = rawQuota.limit ?? rawQuota.totalAmount ?? rawQuota.total ?? null;
        const total = rawTotal === null || rawTotal === undefined || rawTotal === '' ? NaN : Number(rawTotal);
        if (Number.isFinite(total) && total > 0) {
          const clamped = Math.max(0, Math.min(1, amt / total));
          return { fraction: clamped, hasValue: true, isExhausted: clamped === 0, source: 'amount_ratio' };
        }
        // 正余量但缺少可靠的额度总量依据时，返回未知比例而非强行换算或落入零额度耗尽
        return { fraction: null, hasValue: false, isExhausted: false, source: 'amount_without_total' };
      }
    }
    // 仅在有明确协议依据的消息（exa.codeium_common_pb.QuotaInfo，普通 proto3 float + json omitempty）中，
    // 若非不可用/已禁用且存在有效 resetTime、同时无其它冲突字段时，才将省略的 remainingFraction 按 0 耗尽处理；
    // 对于 QuotaSummaryBucket（oneof remaining）或未指明契约的任意缺字段响应，证据不足一律视为未知。
    const canInferProto3ScalarZero = options.schemaKind === 'codeium_quota_info' || options.allowProto3ZeroDefault === true;
    const isExplicitlyDisabled = Boolean(options.unavailable || rawQuota.disabled === true);
    const hasResetStr = typeof (rawQuota.resetTime || rawQuota.reset_time) === 'string'
      && String(rawQuota.resetTime || rawQuota.reset_time).trim().length > 0
      && !isNaN(Date.parse(rawQuota.resetTime || rawQuota.reset_time));
    if (canInferProto3ScalarZero && !isExplicitlyDisabled && hasResetStr) {
      return { fraction: 0, hasValue: true, isExhausted: true, source: 'proto3_zero_with_reset' };
    }
    return { fraction: null, hasValue: false, isExhausted: false, source: 'missing' };
  }

  function formatQuotaPercentText(fraction) {
    if (fraction === null || fraction === undefined || !Number.isFinite(Number(fraction))) return '未知';
    const f = Math.max(0, Math.min(1, Number(fraction)));
    if (f === 0) return '0%';
    const pct = f * 100;
    if (pct < 0.1) return '<0.1%';
    if (pct < 1) return `${pct.toFixed(1)}%`;
    return `${Math.round(pct)}%`;
  }

  function formatQuotaResetMeta(resetTimeIso, nowMs = Date.now()) {
    if (!resetTimeIso || typeof resetTimeIso !== 'string') {
      return {
        hasResetTime: false,
        resetTimeIso: null,
        resetAtMs: null,
        resetTimeText: null,
        countdownText: null,
        countdownMs: null,
        isResetPassed: false
      };
    }
    const parsedMs = Date.parse(resetTimeIso);
    if (!Number.isFinite(parsedMs)) {
      return {
        hasResetTime: false,
        resetTimeIso: null,
        resetAtMs: null,
        resetTimeText: null,
        countdownText: null,
        countdownMs: null,
        isResetPassed: false
      };
    }
    const d = new Date(parsedMs);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const resetTimeText = `${mm}-${dd} ${hh}:${mi}`;
    const diffMs = parsedMs - nowMs;
    if (diffMs <= 0) {
      return {
        hasResetTime: true,
        resetTimeIso,
        resetAtMs: parsedMs,
        resetTimeText,
        countdownText: '已到重置时间（待确认）',
        countdownMs: 0,
        isResetPassed: true
      };
    }
    const totalSec = Math.ceil(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    let countdownText;
    if (days > 0) countdownText = `${days}天${hours}小时`;
    else if (hours > 0) countdownText = `${hours}小时${mins}分`;
    else if (mins > 0) countdownText = `${mins}分`;
    else countdownText = `${Math.max(1, secs)}秒`;
    return {
      hasResetTime: true,
      resetTimeIso,
      resetAtMs: parsedMs,
      resetTimeText,
      countdownText,
      countdownMs: diffMs,
      isResetPassed: false
    };
  }

  const DECORATIVE_BADGE_TAG_RE = /^(new|beta|preview|alpha|experimental|recommended|updated|hot|popular|最新|预览|預覽|推荐|推薦)$/i;

  /**
   * 判断模型角标文本是否仅为装饰性标签，不能作为不可用或故障原因
   */
  function isDecorativeBadgeTagTitle(tagTitle) {
    return typeof tagTitle === 'string' && DECORATIVE_BADGE_TAG_RE.test(tagTitle.trim());
  }

  /**
   * 将账号套餐字段规范化为精确允许匹配的套餐标识集合，禁止宽泛子串误放行受限账号
   */
  function buildAllowedTierMatchSet(planStatus) {
    if (!planStatus || typeof planStatus !== 'object') return null;
    const rawTierKey = typeof planStatus.tierKey === 'string' ? planStatus.tierKey.trim().toLowerCase() : '';
    const rawTierId = typeof planStatus.tierId === 'string' ? planStatus.tierId.trim().toLowerCase() : '';
    const rawTeamsTier = typeof planStatus.teamsTier === 'string' ? planStatus.teamsTier.trim().toLowerCase() : '';

    // 套餐尚未识别且无任何具体层级标识时，不执行 allowedTiers 猜测拦截
    if (planStatus.status === 'unidentified' || ((!rawTierKey || rawTierKey === 'unknown') && !rawTierId && !rawTeamsTier)) {
      return null;
    }

    const tokens = new Set();
    if (rawTierId) tokens.add(rawTierId);
    if (rawTeamsTier) tokens.add(rawTeamsTier);
    if (rawTierKey && rawTierKey !== 'unknown' && rawTierKey !== 'custom') tokens.add(rawTierKey);

    const isUltraTier = rawTierKey === 'ultra' ||
      rawTierId === 'g1-ultra-tier' ||
      rawTeamsTier === 'teams_tier_pro_ultimate' ||
      rawTeamsTier === 'teams_tier_ultra';
    const isProTier = !isUltraTier && (
      rawTierKey === 'pro' ||
      rawTierId === 'g1-pro-tier' ||
      rawTeamsTier === 'teams_tier_pro'
    );
    const isPlusTier = rawTierKey === 'plus' ||
      rawTierId === 'g1-plus-tier' ||
      rawTeamsTier === 'teams_tier_plus';
    const isFreeTier = rawTierKey === 'free' ||
      rawTierId === 'free-tier' ||
      rawTeamsTier === 'teams_tier_free';

    if (isUltraTier) {
      // Ultra 账号向上覆盖 Ultimate，并兼容上游可能回传或缺失 TEAMS_TIER_PRO 的情况；不放行未声明的企业专享档位
      tokens.add('ultra');
      tokens.add('g1-ultra-tier');
      tokens.add('teams_tier_pro_ultimate');
      tokens.add('teams_tier_ultra');
      tokens.add('ultimate');
      tokens.add('teams_tier_pro');
      tokens.add('g1-pro-tier');
      tokens.add('pro');
    } else if (isProTier) {
      tokens.add('pro');
      tokens.add('g1-pro-tier');
      tokens.add('teams_tier_pro');
    } else if (isPlusTier) {
      tokens.add('plus');
      tokens.add('g1-plus-tier');
      tokens.add('teams_tier_plus');
    } else if (isFreeTier) {
      tokens.add('free');
      tokens.add('free-tier');
      tokens.add('teams_tier_free');
    }

    return tokens.size > 0 ? tokens : null;
  }

  function classifyModelQuotaAvailability(config, planStatus = null) {
    if (!config || typeof config !== 'object') {
      return { noPermission: false, unavailable: false, reason: null, noticeTitle: null, noticeText: null };
    }
    const tagTitle = typeof config.tagTitle === 'string' ? config.tagTitle.trim() : '';
    const tagDesc = typeof config.tagDescription === 'string' ? config.tagDescription.trim() : '';
    const isTagUnavailable = /^(unavailable|disabled|不可用|无权限|無權限)$/i.test(tagTitle) || /unavailable|disabled|不可用|无权限|無權限/i.test(tagTitle);
    const isDecorativeBadgeTag = isDecorativeBadgeTagTitle(tagTitle);
    const isExplicitNoticeTag = /^notice$/i.test(tagTitle);
    const isTagNotice = !isTagUnavailable && (Boolean(tagDesc) || isExplicitNoticeTag || (Boolean(tagTitle) && !isDecorativeBadgeTag));

    let tierBlocked = false;
    let tierReason = null;
    if (Array.isArray(config.allowedTiers) && config.allowedTiers.length > 0) {
      const allowedTokens = buildAllowedTierMatchSet(planStatus);
      if (allowedTokens) {
        const hit = config.allowedTiers.some((v) => {
          const norm = String(v || '').trim().toLowerCase();
          if (!norm) return false;
          return allowedTokens.has(norm)
            || allowedTokens.has(norm.replace(/-/g, '_'))
            || allowedTokens.has(norm.replace(/_/g, '-'));
        });
        if (!hit) {
          tierBlocked = true;
          tierReason = `仅限 ${config.allowedTiers.join(' / ')} 套餐可用`;
        }
      }
    }

    const explicitlyDisabled = Boolean(
      config.disabled === true ||
      config.enabled === false ||
      config.unavailable === true ||
      config.isUnavailable === true ||
      config.status === 'unavailable' ||
      isTagUnavailable ||
      tierBlocked
    );

    const hasConfigNotice = typeof config.notice === 'string' && config.notice.trim() && !explicitlyDisabled;
    const noticeText = isTagNotice
      ? (tagDesc || (!isDecorativeBadgeTag ? tagTitle : null))
      : (hasConfigNotice ? config.notice.trim() : null);

    // 清洗服务端或上游缓存中可能被装饰角标污染的 reason，确保真实故障原因不被 New 等角标覆盖
    const rawConfigReason = typeof config.unavailabilityReason === 'string' ? config.unavailabilityReason.trim() : '';
    const cleanConfigReason = (rawConfigReason && !isDecorativeBadgeTagTitle(rawConfigReason)) ? rawConfigReason : '';
    const nonDecorativeTagTitle = (!isDecorativeBadgeTag && tagTitle) ? tagTitle : null;

    const unavailabilityReason = tierBlocked
      ? (cleanConfigReason || tierReason || tagDesc || nonDecorativeTagTitle || '当前套餐无权访问该模型')
      : (cleanConfigReason || tagDesc || nonDecorativeTagTitle || tierReason || '当前套餐无权访问该模型');

    return {
      noPermission: explicitlyDisabled,
      unavailable: explicitlyDisabled,
      reason: explicitlyDisabled ? unavailabilityReason : null,
      noticeTitle: (noticeText && (isTagNotice || hasConfigNotice)) ? (tagTitle || 'Notice') : null,
      noticeText: noticeText || null
    };
  }

  function resolveModelQuota(modelIdOrName, cascadeModelConfigs, options = {}) {
    if (!Array.isArray(cascadeModelConfigs) || !cascadeModelConfigs.length || !modelIdOrName) {
      return null;
    }
    const rawStr = typeof modelIdOrName === 'object'
      ? String(modelIdOrName.modelId || modelIdOrName.modelOrAlias?.model || modelIdOrName.label || modelIdOrName.model || '')
      : String(modelIdOrName);
    const poolKey = getModelPoolKey(rawStr);
    const targetLower = rawStr.trim().toLowerCase();
    const targetStripped = targetLower.replace(/^model_/, '');

    // 1. 优先精准匹配 modelId / modelOrAlias.model / model / label（兼容 MODEL_ 前缀）
    let matched = cascadeModelConfigs.find(c => {
      if (!c || typeof c !== 'object') return false;
      const cands = [c.modelId, c.modelOrAlias?.model, c.model, c.label]
        .filter(v => typeof v === 'string' && v.trim())
        .map(v => v.trim().toLowerCase());
      return cands.some(v => v === targetLower || v.replace(/^model_/, '') === targetStripped);
    });

    // 2. 匹配同一产品组 / 配额池
    if (!matched && poolKey !== 'unknown') {
      matched = cascadeModelConfigs.find(c => {
        const cPool = getModelPoolKey(c);
        return cPool === poolKey;
      });
    }

    if (!matched) return null;

    const avail = classifyModelQuotaAvailability(matched, options?.planStatus || null);
    const qi = matched.quotaInfo || {};
    const parsed = parseQuotaFraction(qi, { unavailable: avail.noPermission, schemaKind: 'codeium_quota_info' });
    const poolNames = {
      'gemini-4-argon': 'Gemini 4 Argon 配额池（周限额）',
      'gemini-4-neon': 'Gemini 4 Neon / Helium / Hydrogen / 3.8 Flash 共享池',
      'gemini-helium': 'Gemini Helium / Neon / Hydrogen 共享池',
      'gemini-4-hydrogen': 'Gemini 4 Hydrogen / 3.8 Flash 共享池',
      'gemini-3.8-flash': 'Gemini 3.8 Flash / Hydrogen 共享池',
      'gemini-4-carbon': 'Gemini 4 Carbon 配额池',
      'claude-opus-5-5': 'Claude / GPT-OSS 第三方共享池',
      'claude-sonnet-5-5': 'Claude / GPT-OSS 第三方共享池',
      'gpt-oss-120b': 'Claude / GPT-OSS 第三方共享池'
    };

    return {
      modelId: matched.modelId || matched.modelOrAlias?.model || '',
      label: matched.label || rawStr,
      poolKey,
      sharedGroupKey: getSharedQuotaGroupKey(matched),
      poolName: poolNames[poolKey] || (matched.label ? `${matched.label} 配额池` : '专属模型配额池'),
      remainingFraction: parsed.fraction,
      resetTime: qi.resetTime || null,
      isExhausted: parsed.isExhausted,
      noPermission: avail.noPermission,
      unavailabilityReason: avail.reason,
      noticeText: avail.noticeText
    };
  }

  const ERROR_CLASSIFICATION_KINDS = Object.freeze({
    NONE: 'none',
    QUOTA_EXHAUSTED: 'quota_exhausted',
    RATE_LIMITED_TEMP: 'rate_limited_temp',
    UPSTREAM_STALL_TIMEOUT: 'upstream_stall_timeout',
    CONTEXT_OVERFLOW: 'context_overflow',
    AUTH_ERROR: 'auth_error',
    NETWORK_OR_UNKNOWN: 'network_or_unknown',
    CANCELED: 'canceled'
  });

  const RUNTIME_STALL_THRESHOLDS = Object.freeze({
    firstTokenSec: 90,
    streamIdleSec: 60
  });

  function sanitizeErrorDiagnostic(raw, maxLen = 120) {
    let text = String(raw || '')
      .replace(/https?:\/\/[^\s"'<>]+/g, '<API>')
      .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer <REDACTED>')
      .replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,})\b/g, '<REDACTED>')
      .replace(/\b(api[_-]?key|access[_-]?token|csrf[_-]?token|authorization)\s*[:=]\s*["']?[^\s"',;}{]+["']?/gi, '$1=<REDACTED>')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length > maxLen) text = text.slice(0, Math.max(0, maxLen - 3)) + '...';
    return text;
  }

  function extractHttpStatusCode(input, options, errorText) {
    const cands = [
      typeof input === 'object' && input ? input.httpStatus : null,
      typeof input === 'object' && input ? input.statusCode : null,
      typeof input === 'object' && input ? input.status : null,
      options?.httpStatus,
      options?.statusCode
    ];
    for (const c of cands) {
      if (c === null || c === undefined || c === '') continue;
      const n = Number(c);
      if (Number.isInteger(n) && n >= 100 && n <= 599) return n;
    }
    const err = String(errorText || '');
    const explicitMatch = err.match(/(?:HTTP(?:\/[\d.]+)?\s+|status(?:\s*code)?\s*[:=]?\s*|code\s*[:=(]?\s*|\(code\s+)(401|403|429|500|502|503|504)\b/i);
    if (explicitMatch) return Number(explicitMatch[1]);
    const phraseMatch = err.match(/\b(401|403|429|500|502|503|504)\s+(?:unauthorized|forbidden|too\s+many\s+requests|resource_exhausted|internal\s+server\s+error|bad\s+gateway|service\s+unavailable|gateway\s+time-?out)\b/i);
    if (phraseMatch) return Number(phraseMatch[1]);
    const bareStatusMatch = err.match(/^\s*(401|403|429|500|502|503|504)\s*$/);
    if (bareStatusMatch) return Number(bareStatusMatch[1]);
    return null;
  }

  function parseCompoundDurationTextSec(rawText) {
    if (!rawText || typeof rawText !== 'string') return null;
    const s = rawText.trim();
    if (!s) return null;
    const compound = s.match(/^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?(?![a-z])\s*)?(?:(\d+(?:\.\d+)?)\s*m(?:in(?:s|utes?)?)?(?![a-z])\s*)?(?:(\d+(?:\.\d+)?)\s*(ms|s|secs?|seconds)?(?![a-z]))?$/i);
    if (compound && (compound[1] || compound[2] || compound[3])) {
      let total = 0;
      if (compound[1]) total += Number(compound[1]) * 3600;
      if (compound[2]) total += Number(compound[2]) * 60;
      if (compound[3]) {
        const val = Number(compound[3]);
        const unit = (compound[4] || 's').toLowerCase();
        total += unit === 'ms' ? (val / 1000) : val;
      }
      if (Number.isFinite(total) && total >= 0) return Number(total.toFixed(2));
    }
    return null;
  }

  function parseRetryAfterValue(raw, nowMs) {
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number') {
      return Number.isFinite(raw) && raw >= 0 ? Number(raw.toFixed(2)) : null;
    }
    const str = String(raw).trim();
    if (!str) return null;
    if (/^\d+(?:\.\d+)?$/.test(str)) {
      const n = Number(str);
      return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : null;
    }
    const dur = parseCompoundDurationTextSec(str);
    if (dur !== null) return dur;
    const parsedDate = Date.parse(str);
    if (Number.isFinite(parsedDate)) {
      return Math.max(0, Math.ceil((parsedDate - nowMs) / 1000));
    }
    return null;
  }

  function extractRetryAfterAndReset(input, options, errorText, nowMs) {
    let retryAfterSec = null;
    const headerSources = [
      typeof input === 'object' && input ? input.headers : null,
      options?.headers
    ];
    const directRetryCands = [
      typeof input === 'object' && input ? input.retryAfterSec : null,
      options?.retryAfterSec,
      typeof input === 'object' && input ? input.retryAfter : null,
      options?.retryAfter
    ];
    for (const hdr of headerSources) {
      if (hdr && typeof hdr === 'object') {
        for (const [k, v] of Object.entries(hdr)) {
          if (String(k).toLowerCase() === 'retry-after') directRetryCands.push(v);
        }
      }
    }
    for (const cand of directRetryCands) {
      const parsed = parseRetryAfterValue(cand, nowMs);
      if (parsed !== null) {
        retryAfterSec = parsed;
        break;
      }
    }

    const err = String(errorText || '');
    if (retryAfterSec === null) {
      const retryPhrase = err.match(/(?:retry[- ]?after|retry\s+in|try\s+again\s+in|please\s+wait|wait)\s*[:=]?\s*(?=\d)((?:\d+(?:\.\d+)?\s*h(?:ours?|rs?)?(?![a-z])\s*)?(?:\d+(?:\.\d+)?\s*m(?:in(?:s|utes?)?)?(?![a-z])\s*)?(?:\d+(?:\.\d+)?\s*(?:ms|s|secs?|seconds)?(?![a-z]))?)/i);
      if (retryPhrase && retryPhrase[1]) {
        const parsed = parseCompoundDurationTextSec(retryPhrase[1]);
        if (parsed !== null) retryAfterSec = parsed;
      }
    }
    if (retryAfterSec === null) {
      const retryIsoMatch = err.match(/(?:retry[- ]?after|retry\s+at)\s*[:=]?\s*(20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))/i);
      if (retryIsoMatch && retryIsoMatch[1]) {
        const parsed = parseRetryAfterValue(retryIsoMatch[1], nowMs);
        if (parsed !== null) retryAfterSec = parsed;
      }
    }

    let errorResetDurationSec = null;
    const resetDurMatch = err.match(/reset(?:s)?\s+(?:after|in)\s*[:=]?\s*(?=\d)((?:\d+(?:\.\d+)?\s*h(?:ours?|rs?)?(?![a-z])\s*)?(?:\d+(?:\.\d+)?\s*m(?:in(?:s|utes?)?)?(?![a-z])\s*)?(?:\d+(?:\.\d+)?\s*(?:ms|s|secs?|seconds)?(?![a-z]))?)/i);
    if (resetDurMatch && resetDurMatch[1]) {
      const parsed = parseCompoundDurationTextSec(resetDurMatch[1]);
      if (parsed !== null) errorResetDurationSec = parsed;
    }

    let errorResetIso = null;
    const resetIsoMatch = err.match(/(?:reset(?:s)?\s+(?:at|on|time)?\s*[:=]?\s*)(20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))/i);
    if (resetIsoMatch && resetIsoMatch[1] && Number.isFinite(Date.parse(resetIsoMatch[1]))) {
      const isoDiffSec = (Date.parse(resetIsoMatch[1]) - nowMs) / 1000;
      if (isoDiffSec > 0 && isoDiffSec <= 300) {
        if (retryAfterSec === null) retryAfterSec = Math.ceil(isoDiffSec);
      } else {
        errorResetIso = resetIsoMatch[1];
      }
    }

    if (retryAfterSec === null && errorResetDurationSec !== null && errorResetDurationSec <= 300) {
      retryAfterSec = errorResetDurationSec;
    }

    return { retryAfterSec, errorResetDurationSec, errorResetIso };
  }

  function formatNextRetryMeta(retryAfterSec, nowMs) {
    if (retryAfterSec === null || retryAfterSec === undefined || !Number.isFinite(Number(retryAfterSec)) || Number(retryAfterSec) <= 0) {
      return { retryAfterSec: retryAfterSec === 0 ? 0 : null, nextRetryAt: null, nextRetryText: null };
    }
    const sec = Number(retryAfterSec);
    const targetMs = nowMs + Math.round(sec * 1000);
    const d = new Date(targetMs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return {
      retryAfterSec: sec,
      nextRetryAt: d.toISOString(),
      nextRetryText: `${hh}:${mi}:${ss}`
    };
  }

  function resolveEffectiveQuotaSnapshot(input, options, modelQuota) {
    const sources = [
      options?.quotaSnapshot,
      options?.quota,
      typeof input === 'object' && input ? input.quotaSnapshot : null,
      typeof input === 'object' && input ? input.quota : null,
      options,
      typeof input === 'object' && input ? input : null,
      modelQuota
    ];
    let remainingFraction = null;
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      if (src.remainingFraction !== undefined && src.remainingFraction !== null && src.remainingFraction !== '' && Number.isFinite(Number(src.remainingFraction))) {
        remainingFraction = Math.max(0, Math.min(1, Number(src.remainingFraction)));
        break;
      }
      if (src.remainingPct !== undefined && src.remainingPct !== null && src.remainingPct !== '' && Number.isFinite(Number(src.remainingPct))) {
        remainingFraction = Math.max(0, Math.min(1, Number(src.remainingPct) / 100));
        break;
      }
    }
    let resetTime = null;
    for (const src of sources) {
      if (!src || typeof src !== 'object') continue;
      if (typeof src.resetTime === 'string' && src.resetTime.trim()) {
        resetTime = src.resetTime.trim();
        break;
      }
    }
    const poolName = (typeof options?.poolName === 'string' && options.poolName.trim())
      || (typeof options?.quotaSnapshot?.poolName === 'string' && options.quotaSnapshot.poolName.trim())
      || modelQuota?.poolName
      || null;
    return { remainingFraction, resetTime, poolName };
  }

  function extractTimeoutDurationText(errorText) {
    const err = String(errorText || '');
    const m = err.match(/\b(\d+m\d+s|\d+(?:\.\d+)?\s*(?:s|sec|seconds|m|min|minutes))\b/i);
    if (!m) return null;
    const sec = parseCompoundDurationTextSec(m[1]);
    if (sec === null || sec <= 0) return m[1];
    return sec >= 60 ? `${Math.round(sec)}s` : `${sec}s`;
  }

  function classifyRequestError(input, options = {}) {
    const rawObj = (input && typeof input === 'object') ? input : null;
    const error = typeof input === 'string'
      ? input
      : String(rawObj?.error || rawObj?.message || rawObj?.modelErrorMessage || rawObj?.shortError || rawObj?.fullError || '');
    const currentModel = options.currentModel || options.model || rawObj?.currentModel || rawObj?.model || '';
    const cascadeConfigs = Array.isArray(options.cascadeModelConfigs) && options.cascadeModelConfigs.length
      ? options.cascadeModelConfigs
      : (Array.isArray(options.userStatus?.cascadeModelConfigs) ? options.userStatus.cascadeModelConfigs : []);
    const modelQuota = resolveModelQuota(currentModel, cascadeConfigs, { planStatus: options.planStatus || null });
    const quotaSnap = resolveEffectiveQuotaSnapshot(rawObj, options, modelQuota);
    const nowMs = Number.isFinite(Number(options.nowMs ?? rawObj?.nowMs)) ? Number(options.nowMs ?? rawObj?.nowMs) : Date.now();
    const httpStatus = extractHttpStatusCode(rawObj, options, error);

    if (!error && httpStatus === null) {
      return {
        kind: 'none',
        subKind: null,
        title: '正常',
        badgeText: '正常',
        detail: '',
        suggestion: null,
        httpStatus: null,
        serviceLimit: null,
        retryAfterSec: null,
        nextRetryAt: null,
        nextRetryText: null,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction: quotaSnap.remainingFraction,
        modelOrPool: quotaSnap.poolName || currentModel || null,
        diagnostic: ''
      };
    }

    // 脱敏清洗诊断摘要（去除完整 URL 与凭据令牌冗余）
    const diagnostic = sanitizeErrorDiagnostic(error || (httpStatus ? `HTTP ${httpStatus}` : ''), 120);
    const { retryAfterSec, errorResetDurationSec, errorResetIso } = extractRetryAfterAndReset(rawObj, options, error, nowMs);
    const retryMeta = formatNextRetryMeta(retryAfterSec, nowMs);

    // 1. 上下文容量超限 (context_overflow)
    // 明确排除 Go context.DeadlineExceeded / stream idle timeout 超时错误
    const isDeadlineOrIdleTimeout = /stream\s+idle\s+timeout|context\s+deadline\s+exceeded|\bdeadline\s+exceeded\b|\bDeadlineExceeded\b|first\s*byte\s*timeout|no\s+first\s+byte|ttft\s+timeout|response\s+header\s+timeout|awaiting\s+headers|upstream\s+(?:request\s+)?timeout|stream\s+timeout|\b300s\s*timeout\b/i.test(error)
      || httpStatus === 504
      || /\b504\b.*(?:gateway\s+time-?out|timeout)/i.test(error);
    const overflowMatch = !isDeadlineOrIdleTimeout && error.match(/input token count exceeds|context\s*(?:window|length|tokens?|limit|size|capacity)?.{0,35}(?:exceed|too long)|maximum context length|prompt exceeds maximum context length|max_tokens exceeded|exceeds the maximum number of tokens/i);
    if (overflowMatch) {
      const serviceLimit = number(error.match(/(?:allowed|limit(?:\s+of)?|length(?:\s+is|\s+of)?)\s*[:=]?\s*([\d,]+)/i)?.[1]?.replaceAll(',', ''));
      return {
        kind: 'context_overflow',
        subKind: 'context_limit',
        title: '超限告警',
        badgeText: '超限',
        detail: `输入超出模型容量上限${serviceLimit ? `（${serviceLimit} tokens）` : ''}，请精简上下文或新建会话`,
        suggestion: '可先执行上下文压缩、清理冗余附件或新开会话后再继续。',
        httpStatus,
        serviceLimit,
        retryAfterSec: null,
        nextRetryAt: null,
        nextRetryText: null,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction: quotaSnap.remainingFraction,
        modelOrPool: currentModel || null,
        diagnostic
      };
    }

    // 2. 身份认证与权限失效 (auth_error: 401/403)
    const authMatch = httpStatus === 401
      || httpStatus === 403
      || /\b(?:UNAUTHENTICATED|Unauthenticated|PERMISSION_DENIED|PermissionDenied|invalid[_ ]api[_ ]key|api\s+key\s+(?:not\s+valid|invalid|expired)|credentials?\s+expired|token\s+expired|auth(?:entication)?\s+failed|permission\s+denied|access\s+denied|not\s+authorized|account\s+suspended)\b/i.test(error)
      || /(?:^|[\s:(])(?:HTTP(?:\/[\d.]+)?\s+|status(?:\s*code)?\s*[:=]?\s*|code\s*[:=]?\s*)?(?:401|403)(?=\s*(?:Unauthorized|Forbidden|[:,\)\]]|$))/i.test(error);
    if (authMatch) {
      const codeHint = httpStatus === 401 ? '401' : (httpStatus === 403 ? '403' : (/\b401\b/.test(error) ? '401' : (/\b403\b/.test(error) ? '403' : '401/403')));
      return {
        kind: 'auth_error',
        subKind: codeHint === '401' ? 'unauthenticated' : (codeHint === '403' ? 'forbidden' : 'auth'),
        title: '认证异常',
        badgeText: '认证',
        detail: `身份认证失败或缺少访问权限（${codeHint}），请检查账号登录状态、凭据有效性或订阅权限`,
        suggestion: '请确认当前账号登录态未过期，并核对当前套餐是否包含该模型访问权限。',
        httpStatus: httpStatus || (codeHint === '401' ? 401 : (codeHint === '403' ? 403 : null)),
        serviceLimit: null,
        retryAfterSec: null,
        nextRetryAt: null,
        nextRetryText: null,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction: quotaSnap.remainingFraction,
        modelOrPool: currentModel || null,
        diagnostic
      };
    }

    // 取消只证明请求已中断，不证明由谁取消；普通 Go context 取消也属于此类。
    const canceledMatch = /(?:\bcontext cancel(?:l)?ed\b|\buser cancel(?:l)?ed\b|request was aborted|AbortError|\bcode\s*=\s*Canceled\b)/i.test(error);

    // 识别明确传输层连接错误（用于防止在 0% 快照下把本地断连误标为额度耗尽）
    const clearTransportNetMatch = !isDeadlineOrIdleTimeout && /(?:\bEOF\b|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed|Failed to fetch|NetworkError|TLS\s+handshake|ERR_CONNECTION_)/i.test(error);

    // 识别 429 / RESOURCE_EXHAUSTED 与额度耗尽 vs 临时限流证据
    const remainingFraction = quotaSnap.remainingFraction;
    const hasQuotaRemaining = remainingFraction !== null && remainingFraction > 0.0001;
    const isQuotaDepletedSnapshot = remainingFraction !== null && remainingFraction <= 0.0001;
    // 仅将明确的分钟/秒级速率或并发限制归入短窗口限流，避免 HTTP 429 通用短语（Too Many Requests / Rate limit）误否决真实周/日/月额度耗尽
    const isPerMinuteOrConcurrencyQuota = /(?:per\s*minute|per\s*second|\brpm\b|\bqpm\b|\btpm\b|requests?\s*per\s*(?:min|sec)|tokens?\s*per\s*(?:min|sec)|concurrent|concurrency|burst|short[- ]?term\s+rate\s*limit)/i.test(error);
    const hasShortRetryAfter = retryMeta.retryAfterSec !== null && retryMeta.retryAfterSec >= 0 && retryMeta.retryAfterSec <= 300;
    const hasOfficialLongResetInError = Boolean(
      errorResetIso
      || (errorResetDurationSec !== null && errorResetDurationSec >= 600)
    );
    const hasExplicitQuotaDepletionText = !isPerMinuteOrConcurrencyQuota && Boolean(
      /\bout\s+of\s+quota\b/i.test(error)
      || /\b(?:daily|weekly|monthly|free\s+tier|billing|plan)\s+quota\b/i.test(error)
      || /\bexhausted\s+your\s+(?:current\s+)?quota\b/i.test(error)
      || /\bquota\s+(?:exceeded|reached|limit|exhausted|depleted)\b.{0,80}(?:perweek|perday|permonth|\b(?:week|weekly|day|daily|month|monthly|pool|billing|plan|credits?)\b)/i.test(error)
      || /\b(?:week|weekly|day|daily|month|monthly)\s+pool\b.{0,50}\b(?:quota|exhausted|exceeded)\b/i.test(error)
      || (/\b(?:quota|capacity)\b.{0,50}\b(?:exhausted|exceeded|depleted|reset)\b|\b(?:exhausted|exceeded|depleted)\b.{0,50}\b(?:quota|capacity)\b/i.test(error) && hasOfficialLongResetInError)
      || (/\b(?:RESOURCE_EXHAUSTED|ResourceExhausted)\b/i.test(error) && hasOfficialLongResetInError)
    );
    const is429OrResourceExhausted = httpStatus === 429
      || /(?:RESOURCE_EXHAUSTED|ResourceExhausted|\b429\b|too\s*many\s*requests|rate\s*limit|RateLimitError|quota\s*(?:exceeded|reached|limit|exhausted|depleted)|out\s+of\s+quota|exhausted.*(?:capacity|quota)|throttl|concurrency\s*limit)/i.test(error);

    const effectiveResetIso = errorResetIso
      || (errorResetDurationSec !== null && errorResetDurationSec >= 600 ? new Date(nowMs + Math.round(errorResetDurationSec * 1000)).toISOString() : null)
      || quotaSnap.resetTime
      || null;

    const buildQuotaExhaustedResult = (subKind) => {
      const resetTimeZh = effectiveResetIso ? formatResetTimeZh(effectiveResetIso) : null;
      const poolName = quotaSnap.poolName || (currentModel ? `${currentModel} 专属配额` : '模型配额');
      return {
        kind: 'quota_exhausted',
        subKind,
        title: '额度耗尽',
        badgeText: '额度耗尽',
        detail: `${poolName}额度已用尽${resetTimeZh ? `，预计 ${resetTimeZh} 重置` : ''}。可手动切换其他可用模型`,
        suggestion: '可前往模型额度看板核对重置时间，或由你手动切换到仍有余量的模型。',
        httpStatus: httpStatus || (/\b429\b/.test(error) ? 429 : null),
        serviceLimit: null,
        retryAfterSec: null,
        nextRetryAt: null,
        nextRetryText: null,
        resetTime: effectiveResetIso,
        resetTimeZh,
        remainingFraction,
        modelOrPool: poolName,
        diagnostic
      };
    };

    // 组合重试日志中，若已出现明确官方长期额度耗尽文案：
    // - 带官方重置时间（>=10m 或未来 ISO 时间戳）-> 直接判定 quota_exhausted（即使响应同时带通用 429 或短 Retry-After）；
    // - 不带官方重置时间（如周/月配额指标名）且非短 Retry-After 且快照无明确余量 -> 判定 quota_exhausted（优先于后续连接超时）。
    if (hasExplicitQuotaDepletionText && (hasOfficialLongResetInError || (!hasShortRetryAfter && !hasQuotaRemaining))) {
      return buildQuotaExhaustedResult(hasOfficialLongResetInError ? 'quota_official_reset' : 'quota_explicit');
    }

    // 3. 上游响应/流空闲超时 (upstream_stall_timeout) —— 不再武断归咎本地代理
    if (isDeadlineOrIdleTimeout) {
      const timeoutText = extractTimeoutDurationText(error);
      const isStreamIdle = /stream\s+idle\s+timeout/i.test(error);
      const subKind = isStreamIdle ? 'stream_idle_timeout' : (httpStatus === 504 ? 'gateway_timeout' : 'deadline_exceeded');
      return {
        kind: 'upstream_stall_timeout',
        subKind,
        title: '上游响应超时',
        badgeText: '上游超时',
        detail: `上游流空闲或首响应超时${timeoutText ? `（${timeoutText}）` : ''}，多为服务端排队或长推理无输出导致，并非必然本地代理故障`,
        suggestion: '建议先稍候观察或精简单轮上下文后再手动重发，无需第一时间反复切换本地代理。',
        httpStatus,
        serviceLimit: null,
        retryAfterSec: retryMeta.retryAfterSec,
        nextRetryAt: retryMeta.nextRetryAt,
        nextRetryText: retryMeta.nextRetryText,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction,
        modelOrPool: currentModel || null,
        diagnostic
      };
    }

    // 4. 精准区分 quota_exhausted 与 rate_limited_temp (解决 G06 通用 429/RESOURCE_EXHAUSTED 误判)
    if (!canceledMatch && isQuotaDepletedSnapshot && !clearTransportNetMatch) {
      return buildQuotaExhaustedResult('quota_zero_snapshot');
    }

    if (is429OrResourceExhausted) {
      // 只要快照明确显示仍有剩余额度，或带有短时间 Retry-After，或缺少 0%/官方额度重置证据，均判为临时限流而非额度耗尽
      const remainingPctText = hasQuotaRemaining ? formatQuotaPercentText(remainingFraction) : null;
      const retryNote = retryMeta.retryAfterSec !== null && retryMeta.retryAfterSec > 0
        ? `，建议约 ${retryMeta.retryAfterSec} 秒后（${retryMeta.nextRetryText}）再试`
        : '，请稍候手动重试';
      const remainNote = remainingPctText ? `（当前额度快照仍余 ${remainingPctText}）` : '';
      return {
        kind: 'rate_limited_temp',
        subKind: hasQuotaRemaining ? 'quota_remaining_429' : (hasShortRetryAfter ? 'retry_after_429' : 'concurrency_or_rpm'),
        title: '临时限流',
        badgeText: '临时限流',
        detail: `临时限流/并发排队，非额度耗尽${remainNote}${retryNote}`,
        suggestion: retryMeta.retryAfterSec > 0
          ? `可等待至 ${retryMeta.nextRetryText} 后再手动发起，无需误判为配额用尽。`
          : '通常为短时并发排队或每分钟频率限制，稍候数十秒手动重发即可。',
        httpStatus: httpStatus || 429,
        serviceLimit: null,
        retryAfterSec: retryMeta.retryAfterSec,
        nextRetryAt: retryMeta.nextRetryAt,
        nextRetryText: retryMeta.nextRetryText,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction,
        modelOrPool: quotaSnap.poolName || currentModel || null,
        diagnostic
      };
    }

    // 5. 请求取消或中断 (canceled)，不推断取消发起方或当前轮次状态
    if (canceledMatch) {
      return {
        kind: 'canceled',
        subKind: 'canceled',
        title: '请求中断',
        badgeText: '已中断',
        detail: '最近一次生成请求已中断，无法仅凭此记录确定取消来源或当前请求状态',
        suggestion: null,
        httpStatus,
        serviceLimit: null,
        retryAfterSec: null,
        nextRetryAt: null,
        nextRetryText: null,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction,
        modelOrPool: currentModel || null,
        diagnostic
      };
    }

    // 6. 网络或未知原因 (network_or_unknown) —— 明确证据不足时标为「原因待确认」而非臆断
    if (clearTransportNetMatch) {
      let cleanNet = '连接失败或中断';
      if (/ECONNRESET|socket hang up/i.test(error)) cleanNet = '连接被对端重置';
      else if (/ECONNREFUSED/i.test(error)) cleanNet = '连接被拒绝';
      else if (/ETIMEDOUT/i.test(error)) cleanNet = 'TCP 建连超时';
      else if (/ENOTFOUND|EAI_AGAIN/i.test(error)) cleanNet = 'DNS 域名解析失败';
      else if (/\bEOF\b/i.test(error)) cleanNet = '服务端过早关闭连接 (EOF)';
      else if (/TLS/i.test(error)) cleanNet = 'TLS 握手失败';

      return {
        kind: 'network_or_unknown',
        subKind: 'network',
        title: '连接异常',
        badgeText: '网络',
        detail: `连接异常（${cleanNet}），请核查网络连接或上游可达性`,
        suggestion: '请确认当前网络链路畅通后手动重试；单凭连接中断无法断定一定是本地代理问题。',
        httpStatus,
        serviceLimit: null,
        retryAfterSec: retryMeta.retryAfterSec,
        nextRetryAt: retryMeta.nextRetryAt,
        nextRetryText: retryMeta.nextRetryText,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction,
        modelOrPool: currentModel || null,
        diagnostic
      };
    }

    const unavailMatch = httpStatus === 502
      || httpStatus === 503
      || /(?:UNAVAILABLE|\b503\b|\b502\b|server overloaded|high demand|Bad Gateway|Service Unavailable)/i.test(error);
    if (unavailMatch) {
      return {
        kind: 'network_or_unknown',
        subKind: 'service_unavailable',
        title: '服务受限',
        badgeText: '服务异常',
        detail: `上游模型服务暂时过载或不可用${httpStatus ? `（HTTP ${httpStatus}）` : ''}，请稍候手动重试`,
        suggestion: '服务端瞬时波动通常会在短暂等待后恢复，建议稍候再试。',
        httpStatus: httpStatus || (/\b503\b/.test(error) ? 503 : (/\b502\b/.test(error) ? 502 : null)),
        serviceLimit: null,
        retryAfterSec: retryMeta.retryAfterSec,
        nextRetryAt: retryMeta.nextRetryAt,
        nextRetryText: retryMeta.nextRetryText,
        resetTime: null,
        resetTimeZh: null,
        remainingFraction,
        modelOrPool: currentModel || null,
        diagnostic
      };
    }

    // 证据不足兜底：原因待确认
    return {
      kind: 'network_or_unknown',
      subKind: 'unknown',
      title: '原因待确认',
      badgeText: '待确认',
      detail: `请求失败，现有证据不足以确认具体原因（${diagnostic}）`,
      suggestion: '可稍候手动重试或核对脱敏错误摘要，暂不归因于额度耗尽或本地代理。',
      httpStatus,
      serviceLimit: null,
      retryAfterSec: retryMeta.retryAfterSec,
      nextRetryAt: retryMeta.nextRetryAt,
      nextRetryText: retryMeta.nextRetryText,
      resetTime: null,
      resetTimeZh: null,
      remainingFraction,
      modelOrPool: currentModel || null,
      diagnostic
    };
  }

  function summarize(metadata, options = {}) {
    const m = metadata?.chatModel;
    if (!m) return null;
    const lastRetry = (m.retryInfos || []).at(-1);
    const error = String(lastRetry?.error || m.error || '');
    const model = m.modelDisplayName || m.responseModel || m.model || options.currentModel || '';
    const modelRaw = String(m.model || m.modelOrAlias?.model || m.responseModel || m.modelDisplayName || options.currentModel || '').trim();
    const modelId = resolveStableModelId(m, options.cascadeModelConfigs || []) || resolveStableModelId(options.currentModel, options.cascadeModelConfigs || []) || null;

    // 执行结构化错误分类
    const classification = error ? classifyRequestError(error, {
      currentModel: model,
      cascadeModelConfigs: options.cascadeModelConfigs || [],
      userStatus: options.userStatus || null,
      quotaSnapshot: options.quotaSnapshot || null,
      remainingFraction: options.remainingFraction,
      resetTime: options.resetTime,
      retryAfterSec: options.retryAfterSec,
      httpStatus: options.httpStatus,
      nowMs: options.nowMs
    }) : { kind: 'none' };

    const exceeded = classification.kind === 'context_overflow';
    const network = classification.kind === 'network_or_unknown' && classification.subKind === 'network';
    const upstreamTimeout = classification.kind === 'upstream_stall_timeout';
    const serviceLimit = classification.serviceLimit || null;

    const usage = lastRetry ? lastRetry.usage : m.usage;
    const input = number(usage?.inputTokens);
    const cacheWrite = number(usage?.cacheCreationInputTokens ?? usage?.cacheWriteTokens ?? usage?.cacheWriteInputTokens);
    const cached = number(usage?.cacheReadTokens), output = number(usage?.outputTokens);
    const thinking = number(usage?.thinkingOutputTokens), responseTokens = number(usage?.responseOutputTokens);
    const hasInput = (input || 0) + (cacheWrite || 0) + (cached || 0) > 0;

    // 解耦维度：错误发生时不强制归零已有上下文用量
    const prevContext = options.previousValidContext || null;
    let actual = hasInput && !error ? (input || 0) + (cacheWrite || 0) + (cached || 0) + (output || 0) : null;
    if (actual === null && prevContext && prevContext.actual != null && !exceeded) {
      actual = prevContext.actual;
    }

    const context = m.chatStartMetadata?.contextWindowMetadata;
    const estimate = number(context?.estimatedTokensUsed) || prevContext?.estimate || null;
    const budget = number(context?.maxContextTokens) || prevContext?.budget || null;

    // 计算生成耗时与输出速度 (Tokens Per Second)，区分早期 warming 与已稳态 streamingTps
    const MIN_SETTLED_STREAM_SEC = 0.45;
    const MIN_SETTLED_STREAM_TOKENS = 12;
    const ttft = parseDurationSec(m.timeToFirstToken);
    const streamingSec = parseDurationSec(m.streamingDuration);
    const duration = (ttft !== null && streamingSec !== null) ? (ttft + streamingSec) : (ttft ?? streamingSec ?? null);
    let tps = null;
    if (output && duration && duration > 0) {
      tps = Number((output / duration).toFixed(1));
    }
    let streamingTps = null;
    if (output && streamingSec && streamingSec > 0) {
      streamingTps = Number((output / streamingSec).toFixed(1));
    }
    const isSettledStream = Boolean(output && streamingSec !== null && (
      streamingSec >= MIN_SETTLED_STREAM_SEC || (streamingSec > 0.05 && output >= MIN_SETTLED_STREAM_TOKENS)
    ));
    const isWarming = Boolean(output && output > 0 && !isSettledStream && (
      streamingSec === null || streamingSec < MIN_SETTLED_STREAM_SEC
    ));
    const speedPhase = isWarming ? 'warming' : (isSettledStream || tps !== null ? 'settled' : 'idle');
    const speedInputTokens = hasInput ? ((input || 0) + (cacheWrite || 0) + (cached || 0)) : null;
    const speedExp = (!error && output != null && ttft != null && duration != null && streamingTps != null)
      ? calculateExperienceScore({
        outputTokens: output,
        totalInputTokens: speedInputTokens,
        ttftSec: ttft,
        streamingSec,
        totalDurationSec: duration,
        streamSpeed: streamingTps
      })
      : { available: false, score: null, grade: null, ruleVersion: ELV91_SCORE_RULE_VERSION };
    const speed = (tps !== null || duration !== null || output !== null || ttft !== null) ? {
      tps,
      streamingTps,
      streamSpeed: streamingTps,
      phase: speedPhase,
      isWarmingStream: isWarming,
      displayTps: speedPhase === 'warming' ? null : (streamingTps ?? tps ?? null),
      duration: duration !== null ? Number(duration.toFixed(2)) : null,
      ttft: ttft !== null ? Number(ttft.toFixed(2)) : null,
      streamingSec: streamingSec !== null ? Number(streamingSec.toFixed(2)) : null,
      ttftRatio: (ttft !== null && duration !== null && duration > 0) ? Number(Math.min(100, Math.max(0, (ttft / duration) * 100)).toFixed(1)) : null,
      outputTokens: output ?? 0,
      thinkingTokens: thinking ?? 0,
      responseTokens: responseTokens ?? (output != null ? Math.max(0, output - Math.min(output, thinking || 0)) : 0),
      totalInputTokens: speedInputTokens,
      eScore: speedExp.score,
      eGrade: speedExp.grade,
      scoreRuleVersion: ELV91_SCORE_RULE_VERSION
    } : null;

    let status = 'pending';
    if (exceeded) status = 'exceeded';
    else if (network) status = 'network';
    else if (classification.kind === 'quota_exhausted') status = 'quota_exhausted';
    else if (classification.kind === 'rate_limited_temp') status = 'rate_limited_temp';
    else if (classification.kind === 'upstream_stall_timeout') status = 'upstream_stall_timeout';
    else if (classification.kind === 'auth_error') status = 'auth_error';
    else if (classification.kind === 'network_or_unknown' && classification.subKind === 'service_unavailable') status = 'service_unavailable';
    else if (classification.kind === 'canceled') status = 'canceled';
    else if (error) status = 'failed';
    else if (actual !== null) status = 'reported';
    else if (estimate > 0) status = 'estimated';

    const usedVal = actual ?? (estimate > 0 ? estimate : null);
    const percentVal = actual !== null && budget > 0 && !exceeded ? (actual / budget * 100) : null;
    const effectiveInputTotal = hasInput ? (input || 0) + (cacheWrite || 0) + (cached || 0) : (prevContext?.input || null);
    const effectiveCached = hasInput ? (cached || 0) : (prevContext?.cached || 0);
    const effectiveUncached = hasInput
      ? (input || 0) + (cacheWrite || 0)
      : (prevContext?.uncachedInput ?? (effectiveInputTotal != null ? Math.max(0, effectiveInputTotal - effectiveCached) : null));
    const cacheHit = computeCacheReadStats({ inputTokens: effectiveUncached, cacheReadTokens: effectiveCached });

    return {
      used: usedVal,
      actual,
      estimate: estimate > 0 ? estimate : null,
      budget: budget > 0 ? budget : null,
      serviceLimit,
      exceeded,
      network,
      upstreamTimeout,
      error,
      errorClassification: classification,
      estimated: actual === null,
      input: effectiveInputTotal,
      uncachedInput: effectiveUncached,
      cacheWrite: cacheWrite || 0,
      cached: effectiveCached,
      cacheHitRate: cacheHit.cacheReadPct,
      output: output ?? (prevContext?.output ?? null),
      percent: percentVal,
      model,
      modelId,
      modelRaw,
      status,
      speed
    };
  }
  function measure(text, outAcc = null) {
    text = String(text || '');
    const len = text.length;
    let chars = 0, bytes = 0, cjk = 0;
    for (let i = 0; i < len; i++) {
      const c = text.charCodeAt(i);
      if (c <= 127) {
        chars++;
        bytes++;
      } else if (c <= 2047) {
        chars++;
        bytes += 2;
      } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < len) {
        const c2 = text.charCodeAt(i + 1);
        if (c2 >= 0xDC00 && c2 <= 0xDFFF) {
          i++;
          chars++;
          bytes += 4;
          continue;
        }
        chars++;
        bytes += 3;
      } else {
        chars++;
        bytes += 3;
        if ((c >= 0x2e80 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff)) cjk++;
      }
    }
    if (outAcc) {
      outAcc.chars += chars;
      outAcc.bytes += bytes;
      outAcc.cjk += cjk;
      return outAcc;
    }
    const middle = (chars - cjk) / 4 + cjk * 1.2;
    return { chars, bytes, low: Math.ceil(middle * .7), high: Math.ceil(Math.max(middle * 1.6, bytes / 2)) };
  }
  /**
   * 对上下文组成预览文本执行脱敏与安全截断，屏蔽本地用户目录前缀与敏感凭据
   */
  function sanitizeCompositionPreview(rawText, maxLen = 120) {
    let clean = sanitizeCommandPreview(String(rawText || ''), maxLen * 2);
    if (!clean) return '';
    clean = clean
      .replace(/[A-Za-z]:\\Users\\[^\\\s"'<>]+\\/gi, '~\\')
      .replace(/\/(?:Users|home)\/[^/\s"'<>]+\//gi, '~/');
    if (maxLen > 8 && clean.length > maxLen) {
      return clean.slice(0, maxLen - 1) + '…';
    }
    return clean;
  }

  function add(a, b) { for (const k of ['chars', 'bytes', 'low', 'high']) a[k] += b[k] || 0; return a; }
  const empty = () => ({ chars: 0, bytes: 0, low: 0, high: 0 });
  function analyzeSteps(steps) {
    const groups = { user: empty(), assistant: empty(), thinking: empty(), tools: empty(), summaries: empty() };
    const compositionSubgroups = {
      injections: empty(),
      skills: empty(),
      injectionCount: 0,
      skillCount: 0,
      userCount: 0,
      assistantCount: 0,
      thinkingCount: 0,
      toolCount: 0,
      summaryCount: 0
    };
    const stepCompositionItems = {
      injections: [],
      skills: [],
      summaries: [],
      user: [],
      assistant: [],
      thinking: [],
      tools: []
    };
    const sequentialSlices = [];
    const MAX_COMP_ENTRIES = 200;
    const MAX_SLICE_ENTRIES = 400;
    const MAX_DETAIL_STEPS = 1500;
    const startDetailIdx = steps.length > MAX_DETAIL_STEPS ? steps.length - MAX_DETAIL_STEPS : 0;
    const estPairMid = (m) => {
      if (!m) return 0;
      const l = Number(m.low || 0);
      const h = Number(m.high || 0);
      return (l <= 0 && h <= 0) ? 0 : Math.round((l + h) / 2);
    };
    const countTextLines = (raw) => {
      const s = String(raw || '');
      if (!s) return 0;
      let lines = 1;
      for (let idx = 0; idx < s.length; idx++) {
        if (s.charCodeAt(idx) === 10) lines++;
      }
      return lines;
    };
    const resolveStepStatus = (stepObj) => {
      const stUpper = String(stepObj?.status || stepObj?.metadata?.status || '').trim().toUpperCase();
      if (stepObj?.error || stepObj?.errorMessage || /(?:^|_)(?:ERROR|FAILED|CANCELED|CANCELLED|ABORTED)$/.test(stUpper)) return 'error';
      if (/(?:^|_)(?:RUNNING|PENDING|GENERATING|IN_PROGRESS|STREAMING|QUEUED)$/.test(stUpper)) return 'running';
      return 'ok';
    };
    const resolveSourceTag = (cat, label, rawObj) => {
      if (cat === 'user') return 'user';
      if (cat === 'skills') return 'skill';
      if (cat === 'injections' || cat === 'summaries') return 'host';
      const lbl = String(label || '');
      if (/^mcp[_\-:]/i.test(lbl) || rawObj?.mcp || rawObj?.mcpTool) return 'mcp';
      if (/skill\.md/i.test(String(rawObj?.viewFile?.absolutePathUri || ''))) return 'skill';
      if (cat === 'tools') return 'builtin';
      return 'host';
    };
    const pushCompEntry = (cat, stepIndex, label, measured, previewRaw, extra = {}) => {
      const list = stepCompositionItems[cat];
      if (!list) return;
      const tok = estPairMid(measured);
      if (tok <= 0 && !(measured?.chars > 0)) return;
      const cleanStr = typeof previewRaw === 'string'
        ? previewRaw
        : (previewRaw && typeof previewRaw === 'object' ? JSON.stringify(previewRaw) : String(previewRaw || ''));
      const seqOrder = sequentialSlices.length + 1;
      const entryId = `${cat}-${stepIndex ?? 'na'}-${list.length + 1}`;
      const subKind = extra.subKind || cat;
      const sourceTag = extra.sourceTag || resolveSourceTag(cat, label, extra.rawObj);
      const status = extra.status || 'ok';
      const lineCount = Number.isFinite(Number(extra.lineCount)) ? Number(extra.lineCount) : countTextLines(cleanStr);
      const preview = sanitizeCompositionPreview(cleanStr, 140);
      const fullSnippet = sanitizeCompositionPreview(cleanStr, 2400);
      if (list.length < MAX_COMP_ENTRIES) {
        list.push({
          id: entryId,
          seqOrder,
          stepIndex,
          category: cat,
          subKind,
          sourceTag,
          status,
          lineCount,
          label: String(label || cat),
          tokens: tok,
          chars: Number(measured?.chars || 0),
          preview,
          fullSnippet
        });
      }
      if (sequentialSlices.length < MAX_SLICE_ENTRIES && cat !== 'injections' && cat !== 'skills') {
        sequentialSlices.push({
          id: `slice-${seqOrder}`,
          seqOrder,
          stepIndex,
          category: cat,
          subKind,
          sourceTag,
          status,
          lineCount,
          label: String(label || cat),
          tokens: tok,
          chars: Number(measured?.chars || 0),
          preview,
          fullSnippet
        });
      }
    };
    const media = new Map();
    let userMessages = 0, assistantMessages = 0, latestStepError = null, lastUserAt = -1, lastAssistantAt = -1;
    let checkpointCount = 0, lastCheckpointIndex = -1, lastCheckpointFailed = false, inProgressCheckpointIndex = -1, lastModelStepAt = -1;
    let postCheckpointText = empty();
    let postCheckpointMediaRefs = new Map();
    const skip = new Set(['metadata', 'userConfig', 'lastUserConfig', 'userAgentSpec', 'activeUserState', 'thinkingSignature', 'thumbnail', 'inlineData', 'media', 'modelUsage', 'tokenUsage', 'mendelExperimentIds']);
    // 直接按与原 content()+measure() 等价的逻辑流式累计 chars/bytes/cjk，避免分配巨型中间拼接字符串
    const toolAcc = { chars: 0, bytes: 0, cjk: 0 };
    function recordPostCheckpointMedia(uriKey) {
      if (lastCheckpointIndex >= 0 && uriKey) {
        postCheckpointMediaRefs.set(uriKey, (postCheckpointMediaRefs.get(uriKey) || 0) + 1);
      }
    }
    function accumulateContent(value, acc) {
      if (typeof value === 'string') { measure(value, acc); return; }
      if (typeof value === 'number' || typeof value === 'boolean') { measure(String(value), acc); return; }
      if (!value) return;
      if (Array.isArray(value)) {
        for (let idx = 0; idx < value.length; idx++) {
          if (idx > 0) { acc.chars += 1; acc.bytes += 1; }
          accumulateContent(value[idx], acc);
        }
        return;
      }
      const keys = Object.keys(value);
      let wrote = false;
      for (let idx = 0; idx < keys.length; idx++) {
        const key = keys[idx];
        if (skip.has(key)) continue;
        if (wrote) { acc.chars += 1; acc.bytes += 1; }
        wrote = true;
        measure(key, acc);
        acc.chars += 2; // ': '
        acc.bytes += 2;
        accumulateContent(value[key], acc);
      }
    }
    function attachments(value, source, withinStep = new Set()) {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) { for (const v of value) attachments(v, source, withinStep); return; }
      if (value.uri && (value.mimeType || value.inlineData !== undefined)) {
        const key = String(value.uri);
        if (!withinStep.has(key)) {
          withinStep.add(key);
          const prior = media.get(key);
          if (prior) prior.references++;
          else media.set(key, { uri: key, name: String(value.description || key.split(/[\\/]/).pop()), mime: String(value.mimeType || ''), references: 1, source });
          recordPostCheckpointMedia(key);
        }
      } else if (value.inlineData && !value.uri) {
        const key = `inline-${media.size}`;
        const rawData = typeof value.inlineData === 'string' ? value.inlineData : (value.inlineData.data || '');
        const mime = String(value.mimeType || value.inlineData.mimeType || '');
        if (!withinStep.has(key)) {
          withinStep.add(key);
          const inlineUri = `inline:${key}`;
          media.set(key, {
            uri: inlineUri,
            inlineData: rawData,
            name: String(value.description || (mime.startsWith('image/') ? '内嵌图像' : '内嵌附件')),
            mime,
            references: 1,
            source
          });
          recordPostCheckpointMedia(inlineUri);
        }
      }
      for (const [key, v] of Object.entries(value)) if (!skip.has(key) || key === 'media') attachments(v, source, withinStep);
    }
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const stepIdx = Number.isInteger(Number(s?.stepIndex ?? s?.idx)) ? Number(s.stepIndex ?? s.idx) : i;
      const allowDetail = i >= startDetailIdx;
      const stepStatus = resolveStepStatus(s);
      if (s.userInput) {
        userMessages++; lastUserAt = i;
        compositionSubgroups.userCount++;
        const u = s.userInput;
        const uText = u.userResponse || (u.items || []).map(item => item.text || '').join('\n');
        const uMeasured = measure(uText);
        add(groups.user, uMeasured);
        if (allowDetail) {
          pushCompEntry('user', stepIdx, `U#${compositionSubgroups.userCount}`, uMeasured, uText, { subKind: 'user', sourceTag: 'user', status: stepStatus });
        }
        if (uText.includes('<SYSTEM_MESSAGE>') || uText.includes('[POST-COMPACT REHYDRATION') || uText.includes('<RULE[') || uText.includes('<CONTEXT_SUMMARY>') || uText.includes('<EXT_CONTEXT_INJECT>') || uText.includes('AGENTS.md')) {
          add(compositionSubgroups.injections, uMeasured);
          compositionSubgroups.injectionCount++;
          if (allowDetail) {
            pushCompEntry('injections', stepIdx, `Inject@${stepIdx}`, uMeasured, uText, { subKind: 'injection', sourceTag: 'host', status: stepStatus });
          }
        }
        if (uText.includes('<skills>') || /SKILL\.md/i.test(uText)) {
          const skillTagMatch = uText.match(/<skills>[\s\S]*?<\/skills>/i);
          const skillMeasured = skillTagMatch ? measure(skillTagMatch[0]) : uMeasured;
          add(compositionSubgroups.skills, skillMeasured);
          compositionSubgroups.skillCount++;
          if (allowDetail) {
            pushCompEntry('skills', stepIdx, `Skill@${stepIdx}`, skillMeasured, skillTagMatch ? skillTagMatch[0] : uText, { subKind: 'skill', sourceTag: 'skill', status: stepStatus });
          }
        }
        if (lastCheckpointIndex >= 0) add(postCheckpointText, uMeasured);
        // Canonical media and item inline previews represent the same upload.
        attachments(u.media?.length ? u.media : u.items, 'user');
      } else if (s.plannerResponse) {
        assistantMessages++; lastAssistantAt = i; lastModelStepAt = i;
        compositionSubgroups.assistantCount++;
        const aRaw = s.plannerResponse.modifiedResponse || s.plannerResponse.response || '';
        const tRaw = s.plannerResponse.thinking || '';
        const aMeasured = measure(aRaw);
        const tMeasured = measure(tRaw);
        add(groups.assistant, aMeasured);
        add(groups.thinking, tMeasured);
        if (tMeasured.chars > 0) {
          compositionSubgroups.thinkingCount++;
          if (allowDetail) {
            pushCompEntry('thinking', stepIdx, `Think#${compositionSubgroups.thinkingCount}`, tMeasured, tRaw, { subKind: 'thinking', sourceTag: 'host', status: stepStatus });
          }
        }
        if (aMeasured.chars > 0 && allowDetail) {
          pushCompEntry('assistant', stepIdx, `A#${compositionSubgroups.assistantCount}`, aMeasured, aRaw, { subKind: 'text', sourceTag: 'host', status: stepStatus });
        }
        if (lastCheckpointIndex >= 0) {
          add(postCheckpointText, aMeasured);
          add(postCheckpointText, tMeasured);
        }
        attachments(s.plannerResponse, 'assistant');
      } else if (s.errorMessage) {
        const e = s.errorMessage.error || {};
        latestStepError = { index: i, text: e.modelErrorMessage || e.shortError || e.fullError || '', id: e.errorId || '' };
      } else if (s.checkpoint) {
        const cp = s.checkpoint;
        const rawStepStatus = String(s.status || s.metadata?.status || '').trim().toUpperCase();
        const isCpInProgress = Boolean(rawStepStatus && /(?:^|_)(?:RUNNING|PENDING|GENERATING|IN_PROGRESS|STREAMING|QUEUED)$/.test(rawStepStatus));
        const isCpStepFailed = Boolean(rawStepStatus && /(?:^|_)(?:ERROR|FAILED|CANCELED|CANCELLED|ABORTED)$/.test(rawStepStatus));
        const cpText = [cp.sessionSummary, cp.codeChangeSummary, cp.userIntent, cp.memorySummary]
          .filter(v => typeof v === 'string' && v.length > 0)
          .join('\n');
        const cpMeasured = measure(cpText);
        add(groups.summaries, cpMeasured);
        if (cpMeasured.chars > 0) {
          compositionSubgroups.summaryCount++;
          if (allowDetail) {
            pushCompEntry('summaries', stepIdx, `Checkpoint@${stepIdx}`, cpMeasured, cpText, { subKind: 'summary', sourceTag: 'host', status: stepStatus });
          }
        }
        if (isCpInProgress) {
          inProgressCheckpointIndex = i;
        } else if (cp.modelSummarizationFailed === true || isCpStepFailed) {
          lastCheckpointFailed = true;
          inProgressCheckpointIndex = -1;
        } else {
          checkpointCount++;
          lastCheckpointIndex = i;
          lastCheckpointFailed = false;
          inProgressCheckpointIndex = -1;
          postCheckpointText = { ...cpMeasured };
          postCheckpointMediaRefs = new Map();
        }
      } else {
        toolAcc.chars = 0; toolAcc.bytes = 0; toolAcc.cjk = 0;
        const stepKeys = Object.keys(s);
        let wroteStep = false;
        const withinToolStep = new Set();
        for (let kIdx = 0; kIdx < stepKeys.length; kIdx++) {
          const k = stepKeys[kIdx];
          if (k === 'type' || k === 'status' || k === 'metadata' || k === 'error') continue;
          if (!skip.has(k)) {
            if (wroteStep) { toolAcc.chars += 1; toolAcc.bytes += 1; }
            wroteStep = true;
            measure(k, toolAcc);
            toolAcc.chars += 2;
            toolAcc.bytes += 2;
            accumulateContent(s[k], toolAcc);
          }
          if (!skip.has(k) || k === 'media') {
            attachments(s[k], 'assistant', withinToolStep);
          }
        }
        if (toolAcc.chars > 0 || toolAcc.bytes > 0) {
          lastModelStepAt = i;
          const middle = (toolAcc.chars - toolAcc.cjk) / 4 + toolAcc.cjk * 1.2;
          const toolMeasured = {
            chars: toolAcc.chars,
            bytes: toolAcc.bytes,
            low: Math.ceil(middle * .7),
            high: Math.ceil(Math.max(middle * 1.6, toolAcc.bytes / 2))
          };
          add(groups.tools, toolMeasured);
          compositionSubgroups.toolCount++;
          const toolNameHint = (Array.isArray(s.tool_calls) && s.tool_calls[0]?.name)
            || (s.runCommand ? 'run_command' : (s.viewFile ? 'read_file' : (s.writeToFile ? 'write_file' : stepKeys.find(k => !['type', 'status', 'metadata', 'error', 'stepIndex', 'idx', 'createdAt', 'timestamp'].includes(k)) || 'tool')));
          let toolRawPreview = '';
          if (Array.isArray(s.tool_calls) && s.tool_calls.length) {
            toolRawPreview = s.tool_calls.map(tc => `${tc.name || toolNameHint}: ${JSON.stringify(tc.args || {})}${tc.output ? `\n-> ${String(tc.output)}` : ''}`).join('\n');
          } else if (typeof s.content === 'string' && s.content.trim()) {
            toolRawPreview = s.content;
          } else if (s.runCommand) {
            toolRawPreview = `run_command: ${s.runCommand.commandLine || s.runCommand.command || ''}${s.runCommand.output ? `\n${s.runCommand.output}` : ''}`;
          } else if (s.viewFile) {
            toolRawPreview = `read_file: ${s.viewFile.absolutePathUri || s.viewFile.path || ''}${s.viewFile.content ? `\n${s.viewFile.content}` : ''}`;
          } else if (s.writeToFile) {
            toolRawPreview = `write_file: ${s.writeToFile.targetFileUri || s.writeToFile.path || ''}`;
          } else {
            toolRawPreview = `${toolNameHint} ${toolAcc.chars} chars`;
          }
          if (allowDetail) {
            pushCompEntry('tools', stepIdx, `${toolNameHint}@${stepIdx}`, toolMeasured, toolRawPreview, {
              subKind: (typeof s.content === 'string' && s.type === 'TOOL_RESULT') ? 'tool_result' : 'tool_call',
              rawObj: s,
              status: stepStatus
            });
          }
          if (lastCheckpointIndex >= 0) add(postCheckpointText, toolMeasured);
          const stepTypeUpper = String(s.type || '').toUpperCase();
          const isExplicitInjection = Boolean(
            s.systemMessage || s.injectSteps || s.injectedSteps || s.contextInject || s.ruleInject || stepTypeUpper === 'SYSTEM_MESSAGE'
          );
          if (isExplicitInjection) {
            add(compositionSubgroups.injections, toolMeasured);
            compositionSubgroups.injectionCount++;
            if (allowDetail) {
              pushCompEntry('injections', stepIdx, `System@${stepIdx}`, toolMeasured, s.systemMessage?.content || s.systemMessage || toolRawPreview || toolNameHint, {
                subKind: 'injection',
                sourceTag: 'host',
                status: stepStatus
              });
            }
          }
          // 识别技能读取/注入工具步骤（如读取 SKILL.md）
          let isSkillStep = false;
          try {
            const rawToolCalls = Array.isArray(s.tool_calls) ? s.tool_calls : [];
            if (rawToolCalls.some(tc => /skill\.md/i.test(String(tc?.args?.Path || tc?.args?.AbsolutePath || tc?.args?.file_path || '')))) {
              isSkillStep = true;
            } else if (s.viewFile?.absolutePathUri && /skill\.md/i.test(String(s.viewFile.absolutePathUri))) {
              isSkillStep = true;
            }
          } catch { }
          if (isSkillStep) {
            add(compositionSubgroups.skills, toolMeasured);
            compositionSubgroups.skillCount++;
            if (allowDetail) {
              pushCompEntry('skills', stepIdx, `SKILL.md@${stepIdx}`, toolMeasured, s.viewFile?.absolutePathUri || toolRawPreview || toolNameHint, {
                subKind: 'skill',
                sourceTag: 'skill',
                status: stepStatus
              });
            }
          }
        }
      }
    }
    const total = Object.values(groups).reduce(add, empty());
    const currentError = latestStepError && latestStepError.index > Math.max(lastUserAt, lastAssistantAt, lastCheckpointIndex)
      ? latestStepError
      : null;
    const postCheckpoint = lastCheckpointIndex >= 0 ? {
      checkpointIndex: lastCheckpointIndex,
      textTotal: postCheckpointText,
      mediaRefs: Object.fromEntries(postCheckpointMediaRefs)
    } : null;
    return {
      groups,
      compositionSubgroups,
      stepCompositionItems,
      sequentialSlices,
      total,
      media: [...media.values()],
      steps: steps.length,
      userMessages,
      assistantMessages,
      lastUserAt,
      lastAssistantAt,
      lastModelStepAt,
      checkpointCount,
      lastCheckpointIndex,
      lastCheckpointFailed,
      inProgressCheckpointIndex,
      postCheckpoint,
      currentError
    };
  }

  /**
   * 汇总会话上下文 9 维组成明细（支持宿主实报与可见内容估算分离、逐步前缀还原、顺序切片、残差标注与脱敏条目列表）
   */
  function buildSessionCompositionBreakdown(session, latestSummary = null, options = {}) {
    const groups = session?.groups || {};
    const sub = session?.compositionSubgroups || {};
    const compEntries = session?.stepCompositionItems || {};
    const estMid = (g) => {
      if (!g) return 0;
      const l = Number(g.low || 0);
      const h = Number(g.high || 0);
      if (l <= 0 && h <= 0) return 0;
      return Math.round((l + h) / 2);
    };
    const parseIntOpt = (v) => (v !== null && v !== undefined && v !== '' && Number.isInteger(Number(v))) ? Number(v) : null;
    const targetStep = parseIntOpt(options.targetStepIndex);
    const compareStep = parseIntOpt(options.compareStepIndex);
    const hasStepItems = Boolean(
      compEntries && Object.values(compEntries).some(arr => Array.isArray(arr) && arr.length > 0)
    );
    const sumEntriesUpTo = (cat, limitStep) => {
      const list = Array.isArray(compEntries?.[cat]) ? compEntries[cat] : [];
      if (limitStep === null) return null;
      const matched = list.filter(e => Number(e.stepIndex) <= limitStep);
      return {
        tokens: matched.reduce((s, e) => s + Number(e.tokens || 0), 0),
        chars: matched.reduce((s, e) => s + Number(e.chars || 0), 0),
        count: matched.length,
        entries: matched
      };
    };

    const definitionsCount = Number(session?.definitionsCount || (groups.definitions?.chars > 0 ? 1 : 0));
    const systemCount = Number(session?.systemCount || (groups.system?.chars > 0 ? 1 : 0));

    const rawDefs = [
      { key: 'system', data: groups.system || empty(), count: systemCount, source: 'host_prompt_sections', overlapped: false },
      { key: 'definitions', data: groups.definitions || empty(), count: definitionsCount, source: 'host_tools_schema', overlapped: false },
      { key: 'injections', data: sub.injections || empty(), count: Number(sub.injectionCount || 0), source: 'transcript_steps', overlapped: true },
      { key: 'skills', data: sub.skills || empty(), count: Number(sub.skillCount || 0), source: 'transcript_steps', overlapped: true },
      { key: 'summaries', data: groups.summaries || empty(), count: Number(sub.summaryCount ?? session?.checkpointCount ?? (groups.summaries?.chars > 0 ? 1 : 0)), source: 'transcript_steps', overlapped: false },
      { key: 'user', data: groups.user || empty(), count: Number(sub.userCount ?? session?.userMessages ?? 0), source: 'transcript_steps', overlapped: false },
      { key: 'assistant', data: groups.assistant || empty(), count: Number(sub.assistantCount ?? session?.assistantMessages ?? 0), source: 'transcript_steps', overlapped: false },
      { key: 'thinking', data: groups.thinking || empty(), count: Number(sub.thinkingCount ?? (groups.thinking?.chars > 0 ? (session?.assistantMessages || 1) : 0)), source: 'transcript_steps', overlapped: false },
      { key: 'tools', data: groups.tools || empty(), count: Number(sub.toolCount ?? (groups.tools?.chars > 0 ? 1 : 0)), source: 'transcript_steps', overlapped: false }
    ];

    const actualTokens = (latestSummary && latestSummary.actual != null && Number.isFinite(Number(latestSummary.actual)))
      ? Number(latestSummary.actual)
      : null;
    const budgetTokens = (latestSummary && latestSummary.budget != null && Number.isFinite(Number(latestSummary.budget)) && Number(latestSummary.budget) > 0)
      ? Number(latestSummary.budget)
      : (Number.isFinite(Number(options.budgetTokens)) && Number(options.budgetTokens) > 0 ? Number(options.budgetTokens) : null);

    let stepBounded = false;
    const items = rawDefs.map(item => {
      const fullMedian = estMid(item.data);
      const allEntries = Array.isArray(compEntries?.[item.key]) ? compEntries[item.key] : [];
      let effectiveMedian = fullMedian;
      let effectiveCount = item.count;
      let effectiveChars = Number(item.data?.chars || 0);
      let effectiveEntries = allEntries;
      let deltaTokens = null;
      let deltaCount = null;
      let deltaItems = null;
      if (targetStep !== null && hasStepItems && item.key !== 'system' && item.key !== 'definitions') {
        const snap = sumEntriesUpTo(item.key, targetStep);
        if (snap) {
          stepBounded = true;
          effectiveMedian = snap.tokens;
          effectiveCount = snap.count;
          effectiveChars = snap.chars;
          effectiveEntries = snap.entries;
          if (compareStep !== null) {
            const baseSnap = sumEntriesUpTo(item.key, compareStep);
            if (baseSnap) {
              deltaTokens = snap.tokens - baseSnap.tokens;
              deltaCount = snap.count - baseSnap.count;
              deltaItems = snap.count - baseSnap.count;
            }
          }
        }
      } else if (compareStep !== null && hasStepItems && item.key !== 'system' && item.key !== 'definitions') {
        const baseSnap = sumEntriesUpTo(item.key, compareStep);
        if (baseSnap) {
          deltaTokens = fullMedian - baseSnap.tokens;
          deltaCount = item.count - baseSnap.count;
          deltaItems = item.count - baseSnap.count;
        }
      }
      return {
        ...item,
        count: effectiveCount,
        median: effectiveMedian,
        low: targetStep !== null && stepBounded && item.key !== 'system' && item.key !== 'definitions'
          ? Math.round(effectiveMedian * 0.7)
          : Number(item.data?.low || 0),
        high: targetStep !== null && stepBounded && item.key !== 'system' && item.key !== 'definitions'
          ? Math.round(effectiveMedian * 1.4)
          : Number(item.data?.high || 0),
        chars: effectiveChars,
        deltaTokens,
        deltaCount,
        deltaItems,
        entries: effectiveEntries
      };
    });

    const estimatedTotalMedian = items
      .filter(it => !it.overlapped)
      .reduce((acc, it) => acc + it.median, 0);
    const denomForUsed = (actualTokens !== null && actualTokens > 0) ? actualTokens : estimatedTotalMedian;
    for (const it of items) {
      it.pct = estimatedTotalMedian > 0 ? Math.round((it.median / estimatedTotalMedian) * 1000) / 10 : 0;
      it.pctOfUsed = denomForUsed > 0 ? Math.round((it.median / denomForUsed) * 1000) / 10 : 0;
      it.pctOfBudget = budgetTokens > 0 ? Math.round((it.median / budgetTokens) * 1000) / 10 : null;
    }
    const unaccountedTokens = (actualTokens !== null && actualTokens > estimatedTotalMedian)
      ? Math.max(0, actualTokens - estimatedTotalMedian)
      : 0;
    const coverageScope = (actualTokens !== null && estimatedTotalMedian === 0)
      ? 'host_only'
      : (targetStep !== null && !stepBounded && estimatedTotalMedian > 0)
        ? 'session_approx'
        : (unaccountedTokens > 0 ? 'partial_estimate' : (estimatedTotalMedian > 0 ? 'estimated_visible' : 'unavailable'));

    const rawSlices = Array.isArray(session?.sequentialSlices) ? session.sequentialSlices : [];
    let sequentialSlices = rawSlices;
    if (targetStep !== null && rawSlices.length) {
      sequentialSlices = rawSlices.filter(sl => sl.stepIndex == null || Number(sl.stepIndex) <= targetStep);
    }
    if (!sequentialSlices.length && items.some(it => Array.isArray(it.entries) && it.entries.length > 0)) {
      const rebuilt = [];
      for (const it of items) {
        if (it.key === 'injections' || it.key === 'skills') continue;
        for (const ent of (it.entries || [])) {
          rebuilt.push({
            id: ent.id || `${it.key}-${rebuilt.length + 1}`,
            seqOrder: ent.seqOrder || (rebuilt.length + 1),
            stepIndex: ent.stepIndex ?? null,
            category: it.key,
            subKind: ent.subKind || it.key,
            sourceTag: ent.sourceTag || 'host',
            status: ent.status || 'ok',
            lineCount: ent.lineCount || 0,
            label: ent.label || it.key,
            tokens: Number(ent.tokens || 0),
            chars: Number(ent.chars || 0),
            preview: ent.preview || '',
            fullSnippet: ent.fullSnippet || ent.preview || ''
          });
        }
      }
      rebuilt.sort((a, b) => (a.seqOrder - b.seqOrder) || ((a.stepIndex ?? 0) - (b.stepIndex ?? 0)));
      sequentialSlices = rebuilt.slice(0, 400);
    }

    return {
      items,
      sequentialSlices,
      estimatedTotalMedian,
      actualTokens,
      budgetTokens,
      unaccountedTokens,
      diffTokens: (actualTokens !== null && estimatedTotalMedian > 0) ? (actualTokens - estimatedTotalMedian) : null,
      coverageScope,
      stepScope: targetStep !== null ? (stepBounded ? 'step_bounded' : 'session_approx') : 'session_full',
      targetStepIndex: targetStep,
      compareStepIndex: compareStep
    };
  }

  /**
   * 命令行敏感凭据脱敏与单行摘要提取（用于文件/命令活动审计，绝不暴露明文密钥或 Token）
   */
  function sanitizeCommandPreview(cmdText, maxLen = 160) {
    let clean = String(cmdText || '').replace(/\r?\n+/g, ' ; ').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    clean = clean
      .replace(/((?:--?(?:token|api[-_]?key|secret|password|passwd|auth|bearer|cookie|session|credential|pat)[=\s]+))("[^"]*"|'[^']*'|[^\s;&|]+)/gi, '$1***')
      .replace(/\b([A-Z0-9_]*(?:TOKEN|KEY|SECRET|PASSWORD|PASSWD|COOKIE|AUTH|GCLI_ACCESS_TOKEN|AGY_ACCOUNT)[A-Z0-9_]*)=("[^"]*"|'[^']*'|[^\s;&|]+)/gi, '$1=***')
      .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi, '$1 ***')
      .replace(/([?&](?:token|key|secret|password|access_token|auth)=)[^&\s"']+/gi, '$1***')
      .replace(/\b(?:sk|ghp|gho|github_pat|AIza|ya29\.[A-Za-z0-9_-]{8,})[A-Za-z0-9._-]{8,}\b/g, '***');
    if (maxLen > 8 && clean.length > maxLen) {
      return clean.slice(0, maxLen - 1) + '…';
    }
    return clean;
  }

  /**
   * 提取命令行实际主程序名（跳过 cd 前缀、环境变量赋值与常见外壳包装器）
   */
  function extractCommandProgram(cmdText) {
    let s = String(cmdText || '').trim();
    if (!s) return 'unknown';
    s = s.replace(/^\s*(?:cd|Set-Location)\s+(?:"[^"]*"|'[^']*'|\S+)\s*(?:&&|;)\s*/i, '');
    s = s.replace(/^\s*(?:set|export)\s+[A-Za-z_][A-Za-z0-9_]*=[^;&|\s]+\s*(?:&&|;)?\s*/i, '');
    s = s.replace(/^\s*(?:[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+)+/, '');
    s = s.replace(/^\s*&\s*/, '').trim();
    const firstMatch = s.match(/^(?:"([^"]+)"|'([^']+)'|([^\s;&|()]+))/);
    let token = (firstMatch && (firstMatch[1] || firstMatch[2] || firstMatch[3])) || '';
    if (!token) return 'unknown';
    token = token.split(/[\\/]/).pop() || token;
    token = token.replace(/\.(?:exe|cmd|bat|ps1)$/i, '');
    const lower = token.toLowerCase();
    if (['env', 'sudo', 'command', 'exec', 'nohup', 'time'].includes(lower)) {
      const rest = s.slice(firstMatch[0].length).trim();
      if (rest) return extractCommandProgram(rest);
    }
    return token || 'unknown';
  }

  /**
   * 提取单条 CortexStepGeneratorMetadata 关联的最大步序号；缺失时返回 -1
   */
  function extractGeneratorMaxStep(metadata) {
    if (!metadata || typeof metadata !== 'object') return -1;
    let maxStep = -1;
    if (Array.isArray(metadata.stepIndices)) {
      for (const raw of metadata.stepIndices) {
        const n = Number(raw);
        if (Number.isInteger(n) && n >= 0 && n > maxStep) maxStep = n;
      }
    }
    for (const cand of [metadata.stepIndex, metadata.step_index, metadata.chatModel?.chatStartMetadata?.startStepIndex]) {
      if (cand !== undefined && cand !== null && cand !== '') {
        const n = Number(cand);
        if (Number.isInteger(n) && n >= 0 && n > maxStep) maxStep = n;
      }
    }
    return maxStep;
  }

  /**
   * 判定会话最新成功的压缩检查点是否晚于（或恰好对应）最近一次模型调用，
   * 即当前是否处于“已完成压缩、尚未产生压缩后新对话实测账单”状态。
   */
  function isCheckpointNewerThanGenerator(session, latestGeneratorMeta = null, summarizedLatest = null) {
    const cpIdx = Number.isInteger(session?.lastCheckpointIndex) ? session.lastCheckpointIndex : -1;
    if (cpIdx < 0) return false;
    if (!latestGeneratorMeta) return true;
    const genMaxStep = extractGeneratorMaxStep(latestGeneratorMeta);
    if (genMaxStep >= 0) {
      if (genMaxStep <= cpIdx) return true;
      // 步序已越过检查点，但新推理尚在流式首包前（无实测 actual 且无错误）时暂保压缩态防闪烁
      const hasPostCompactOutcome = Boolean(
        summarizedLatest && (summarizedLatest.actual !== null || Boolean(summarizedLatest.error))
      );
      return !hasPostCompactOutcome;
    }
    // 元数据未携带 stepIndices 时，回退核对轨迹中检查点之后是否出现过任何模型响应或工具步骤
    const lastModelStep = Number.isInteger(session?.lastModelStepAt)
      ? session.lastModelStepAt
      : (Number.isInteger(session?.lastAssistantAt) ? session.lastAssistantAt : -1);
    return lastModelStep <= cpIdx;
  }

  /**
   * 构建压缩后（Post-Compact）上下文窗口状态快照：
   * - 优先采信宿主当前步序对应的 ContextWindowUsage.estimatedTokensUsed；
   * - 本地兜底采用 [system + definitions + 最新 checkpoint 摘要 + 检查点后步骤与附件] 的区间中位值；
   * - actual 严格保持 null（不冒充服务端返回账单），同时提供 postCompactEstimate 与 percent 驱动圆环回落。
   */
  function buildPostCompactSummary(options = {}) {
    const session = options.session || null;
    const prev = options.previousLatest || null;
    const hCwu = options.hostContextWindowUsage || null;
    const cpIdx = Number.isInteger(session?.lastCheckpointIndex) ? session.lastCheckpointIndex : -1;

    let activeRange = null;
    if (session?.postCompactActiveTotal) {
      activeRange = { ...session.postCompactActiveTotal };
    } else if (session?.postCheckpoint?.textTotal) {
      activeRange = add(
        add(
          add({ ...session.postCheckpoint.textTotal }, options.postCheckpointAttachmentTotal || empty()),
          options.system || session?.groups?.system || empty()
        ),
        options.definitions || session?.groups?.definitions || empty()
      );
    }

    let localMidpoint = null;
    if (activeRange) {
      const low = Number(activeRange.low) || 0;
      const high = Number(activeRange.high) || 0;
      const mid = Math.round((low + high) / 2);
      localMidpoint = (activeRange.chars > 0 && mid <= 0) ? 1 : mid;
    }

    const hostUsed = number(hCwu?.estimatedTokensUsed ?? hCwu?.estimated_tokens_used);
    const hostStep = Number.isInteger(Number(hCwu?.lastStepIndex ?? hCwu?.last_step_index))
      ? Number(hCwu.lastStepIndex ?? hCwu.last_step_index)
      : -1;
    const hostAfterCompact = Boolean(hCwu?.estimatedAfterCompaction ?? hCwu?.estimated_after_compaction);
    const canUseHostUsage = hostUsed !== null && hostUsed > 0 && (
      hostAfterCompact || (cpIdx >= 0 && hostStep >= cpIdx)
    );

    const estimatedUsed = canUseHostUsage
      ? Math.round(hostUsed)
      : localMidpoint;
    const estimateSource = canUseHostUsage
      ? 'host_context_window_usage'
      : (localMidpoint !== null ? 'local_post_checkpoint_midpoint' : 'unknown');

    const hostBudget = number(hCwu?.maxContextTokens ?? hCwu?.max_context_tokens);
    const budget = (hostBudget && hostBudget > 0)
      ? hostBudget
      : ((prev?.budget && prev.budget > 0)
        ? prev.budget
        : (number(options.defaultBudgetFallback) > 0 ? number(options.defaultBudgetFallback) : null));

    const percentVal = (estimatedUsed !== null && budget && budget > 0)
      ? (estimatedUsed / budget * 100)
      : null;

    const effectiveCpIdx = Math.max(cpIdx, hostAfterCompact ? hostStep : -1);
    const resolvedCpIndex = effectiveCpIdx >= 0 ? effectiveCpIdx : null;
    const resolvedCpCount = Number(session?.checkpointCount) > 0
      ? Number(session.checkpointCount) + (cpIdx >= 0 && hostAfterCompact && hostStep > cpIdx ? 1 : 0)
      : (hostAfterCompact || resolvedCpIndex !== null ? 1 : 0);

    return {
      used: estimatedUsed,
      actual: null,
      estimate: estimatedUsed,
      postCompactEstimate: estimatedUsed,
      postCompactRange: activeRange,
      postCompactSource: estimateSource,
      compacted: true,
      checkpointIndex: resolvedCpIndex,
      checkpointCount: resolvedCpCount,
      budget: budget && budget > 0 ? budget : null,
      serviceLimit: null,
      exceeded: false,
      network: false,
      error: '',
      errorClassification: { kind: 'none' },
      estimated: true,
      input: null,
      cached: 0,
      output: null,
      percent: percentVal,
      model: prev?.model || '',
      modelId: prev?.modelId || null,
      modelRaw: prev?.modelRaw || '',
      status: 'compacted',
      speed: prev?.speed || null
    };
  }

  /**
   * ELV-95: 从会话步骤与模型调用记录中识别五类上下文变化事件及变化前后 Token：
   * - compaction: 上下文压缩（成功 checkpoint）
   * - prune: 裁剪上下文（显式 prune 步骤或无检查点时的上下文显著缩水）
   * - inject: 上下文注入（systemMessage / injectSteps / Post-Compact 恢复 / 大块文件附件）
   * - model: 主会话模型切换
   * - mode: 规划/执行模式或思考档位切换
   */
  function detectContextChangeEvents(steps = [], calls = [], options = {}) {
    const safeSteps = Array.isArray(steps) ? steps : [];
    const validStepInt = (v) => (v !== null && v !== undefined && v !== '' && Number.isInteger(Number(v))) ? Number(v) : null;
    const safeCalls = (Array.isArray(calls) ? calls : [])
      .filter(c => c && typeof c === 'object' && c.agentRole !== 'subagent')
      .slice()
      .sort((a, b) => {
        const sa = validStepInt(a.stepIndex) ?? Number.MAX_SAFE_INTEGER;
        const sb = validStepInt(b.stepIndex) ?? Number.MAX_SAFE_INTEGER;
        if (sa !== sb) return sa - sb;
        return (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0);
      });

    const getCallContextTokens = (call) => {
      if (!call || typeof call !== 'object') return null;
      const inp = number(call.totalInputTokens ?? call.inputTokens ?? call.totalTokens);
      if (inp !== null) return Math.round(inp);
      const out = number(call.outputTokens);
      return out !== null ? Math.round(out) : null;
    };

    const midpointTokens = (m) => {
      if (!m || !m.chars) return 0;
      const low = Number(m.low) || 0;
      const high = Number(m.high) || 0;
      const mid = Math.round((low + high) / 2);
      return mid > 0 ? mid : 1;
    };

    const findNextCallAtOrAfter = (stepIdx, tsMs = null) => {
      for (const c of safeCalls) {
        const cs = validStepInt(c.stepIndex);
        if (cs !== null && stepIdx >= 0 && cs > stepIdx) return c;
        if (cs === null && tsMs && Number(c.timestamp) > tsMs) return c;
      }
      return null;
    };

    const findLastCallBefore = (stepIdx, tsMs = null) => {
      let last = null;
      for (const c of safeCalls) {
        const cs = validStepInt(c.stepIndex);
        if (cs !== null && stepIdx >= 0 && cs < stepIdx) {
          last = c;
        } else if (cs === null && tsMs && Number(c.timestamp) < tsMs) {
          last = c;
        }
      }
      return last;
    };

    const events = [];
    let runningEstTokens = 0;
    let lastKnownTokens = null;
    let cpOrdinal = 0;
    const recordedSteps = new Set();

    for (let i = 0; i < safeSteps.length; i++) {
      const s = safeSteps[i];
      if (!s || typeof s !== 'object') continue;
      const stepIdx = Number.isInteger(Number(s.stepIndex ?? s.idx)) ? Number(s.stepIndex ?? s.idx) : i;
      const stepTs = parseTimestampMs(s.timestamp || s.createdAt || s.metadata?.createdAt) || null;
      const callBefore = findLastCallBefore(stepIdx, stepTs);
      const callBeforeTok = getCallContextTokens(callBefore);
      const baselineTok = callBeforeTok !== null ? callBeforeTok : (lastKnownTokens !== null ? lastKnownTokens : (runningEstTokens > 0 ? runningEstTokens : null));

      if (s.checkpoint) {
        const cp = s.checkpoint;
        const rawSt = String(s.status || s.metadata?.status || '').trim().toUpperCase();
        const isRunning = Boolean(rawSt && /(?:^|_)(?:RUNNING|PENDING|GENERATING|IN_PROGRESS|STREAMING|QUEUED)$/.test(rawSt));
        const isFailed = Boolean(rawSt && /(?:^|_)(?:ERROR|FAILED|CANCELED|CANCELLED|ABORTED)$/.test(rawSt));
        const cpText = [cp.sessionSummary, cp.codeChangeSummary, cp.userIntent, cp.memorySummary]
          .filter(v => typeof v === 'string' && v.length > 0)
          .join('\n');
        const cpMid = midpointTokens(measure(cpText));
        if (!isRunning && !isFailed && cp.modelSummarizationFailed !== true) {
          cpOrdinal++;
          const nextCall = findNextCallAtOrAfter(stepIdx, stepTs);
          const nextTok = getCallContextTokens(nextCall);
          const afterTok = nextTok !== null ? nextTok : cpMid;
          const beforeTok = baselineTok !== null ? baselineTok : (runningEstTokens > 0 ? runningEstTokens : null);
          events.push({
            id: `ev-compaction-${stepIdx}`,
            type: 'compaction',
            source: 'step_checkpoint',
            callId: nextCall?.callId || callBefore?.callId || null,
            stepIndex: stepIdx,
            timestamp: stepTs,
            beforeTokens: beforeTok,
            afterTokens: afterTok,
            deltaTokens: beforeTok !== null && afterTok !== null ? afterTok - beforeTok : null,
            checkpointIndex: stepIdx,
            checkpointCount: cpOrdinal,
            detail: `#${stepIdx}`
          });
          runningEstTokens = afterTok;
          lastKnownTokens = afterTok;
          recordedSteps.add(`compaction:${stepIdx}`);
        }
        continue;
      }

      if (s.prune || s.contextPrune || s.pruneContext || s.contextPruned) {
        const pruneObj = s.prune || s.contextPrune || s.pruneContext || s.contextPruned || {};
        const bTok = number(pruneObj.beforeTokens) ?? baselineTok;
        const aTok = number(pruneObj.afterTokens) ?? (findNextCallAtOrAfter(stepIdx, stepTs) ? getCallContextTokens(findNextCallAtOrAfter(stepIdx, stepTs)) : null);
        events.push({
          id: `ev-prune-${stepIdx}`,
          type: 'prune',
          source: 'step_prune',
          callId: callBefore?.callId || null,
          stepIndex: stepIdx,
          timestamp: stepTs,
          beforeTokens: bTok,
          afterTokens: aTok,
          deltaTokens: bTok !== null && aTok !== null ? aTok - bTok : null,
          detail: pruneObj.reason || ''
        });
        if (aTok !== null) {
          runningEstTokens = aTok;
          lastKnownTokens = aTok;
        }
        recordedSteps.add(`prune:${stepIdx}`);
        continue;
      }

      const injectSource = s.systemMessage || s.injectSteps || s.injectedSteps || s.contextInject || s.ruleInject;
      if (injectSource) {
        const injectText = typeof injectSource === 'string'
          ? injectSource
          : JSON.stringify(injectSource);
        const injTok = midpointTokens(measure(injectText));
        const bTok = baselineTok !== null ? baselineTok : 0;
        const aTok = bTok + injTok;
        events.push({
          id: `ev-inject-${stepIdx}`,
          type: 'inject',
          source: 'step_inject',
          callId: findNextCallAtOrAfter(stepIdx, stepTs)?.callId || callBefore?.callId || null,
          stepIndex: stepIdx,
          timestamp: stepTs,
          beforeTokens: bTok,
          afterTokens: aTok,
          deltaTokens: injTok,
          detail: injectText.includes('POST-COMPACT REHYDRATION') ? 'post-compact-rehydrate' : ''
        });
        runningEstTokens = aTok;
        lastKnownTokens = aTok;
        recordedSteps.add(`inject:${stepIdx}`);
        continue;
      }

      if (s.userInput) {
        const u = s.userInput;
        const rawText = String(u.userResponse || (u.items || []).map(it => it.text || '').join('\n') || '');
        const uTok = midpointTokens(measure(rawText));
        const mediaList = Array.isArray(u.media) ? u.media : [];
        const hasRehydrateTag = rawText.includes('[POST-COMPACT REHYDRATION') || rawText.includes('<EXT_CONTEXT_INJECT>');
        if (hasRehydrateTag || mediaList.length > 0) {
          const mediaBytes = mediaList.reduce((acc, m) => acc + (Number(m?.bytes || m?.sizeBytes || 0) || (typeof m?.inlineData === 'string' ? m.inlineData.length : 0)), 0);
          const mediaTok = hasRehydrateTag ? uTok : Math.max(mediaList.length * 250, Math.round(mediaBytes / 4));
          const bTok = baselineTok !== null ? baselineTok : 0;
          const aTok = bTok + mediaTok;
          events.push({
            id: `ev-inject-${stepIdx}`,
            type: 'inject',
            source: 'step_user_media',
            callId: findNextCallAtOrAfter(stepIdx, stepTs)?.callId || callBefore?.callId || null,
            stepIndex: stepIdx,
            timestamp: stepTs,
            beforeTokens: bTok,
            afterTokens: aTok,
            deltaTokens: mediaTok,
            detail: hasRehydrateTag ? 'rehydrate' : (mediaList[0]?.description || mediaList[0]?.uri || `${mediaList.length} file(s)`)
          });
          recordedSteps.add(`inject:${stepIdx}`);
        }
        runningEstTokens += uTok;
        if (lastKnownTokens !== null) lastKnownTokens += uTok;
      } else if (s.plannerResponse) {
        const pTok = midpointTokens(measure((s.plannerResponse.modifiedResponse || s.plannerResponse.response || '') + (s.plannerResponse.thinking || '')));
        runningEstTokens += pTok;
        if (lastKnownTokens !== null) lastKnownTokens += pTok;
      } else if (s.modeChange || s.agentModeChange || s.planningModeChange) {
        const mc = s.modeChange || s.agentModeChange || s.planningModeChange || {};
        events.push({
          id: `ev-mode-${stepIdx}`,
          type: 'mode',
          source: 'step_mode',
          callId: findNextCallAtOrAfter(stepIdx, stepTs)?.callId || callBefore?.callId || null,
          stepIndex: stepIdx,
          timestamp: stepTs,
          beforeTokens: baselineTok,
          afterTokens: baselineTok,
          deltaTokens: 0,
          modeFrom: String(mc.from || mc.previousMode || ''),
          modeTo: String(mc.to || mc.nextMode || mc.mode || ''),
          detail: `${mc.from || '?'} -> ${mc.to || mc.mode || '?'}`
        });
        recordedSteps.add(`mode:${stepIdx}`);
      } else if (s.modelChange) {
        const modc = s.modelChange || {};
        events.push({
          id: `ev-model-${stepIdx}`,
          type: 'model',
          source: 'step_model',
          callId: findNextCallAtOrAfter(stepIdx, stepTs)?.callId || callBefore?.callId || null,
          stepIndex: stepIdx,
          timestamp: stepTs,
          beforeTokens: baselineTok,
          afterTokens: baselineTok,
          deltaTokens: 0,
          modelFrom: String(modc.from || modc.previousModel || ''),
          modelTo: String(modc.to || modc.nextModel || modc.model || ''),
          detail: `${modc.from || '?'} -> ${modc.to || modc.model || '?'}`
        });
        recordedSteps.add(`model:${stepIdx}`);
      } else if (s.errorMessage || s.error || /(?:^|_)(?:ERROR|FAILED|CANCELED|CANCELLED|ABORTED)$/.test(String(s.status || s.metadata?.status || '').trim().toUpperCase())) {
        const eObj = s.errorMessage?.error || s.error || {};
        const errText = typeof eObj === 'string' ? eObj : (eObj.modelErrorMessage || eObj.shortError || eObj.fullError || s.status || 'aborted');
        events.push({
          id: `ev-error-${stepIdx}`,
          type: 'error',
          source: 'step_error',
          callId: callBefore?.callId || null,
          stepIndex: stepIdx,
          timestamp: stepTs,
          beforeTokens: baselineTok,
          afterTokens: baselineTok,
          deltaTokens: 0,
          detail: sanitizeCompositionPreview(errText, 90)
        });
        recordedSteps.add(`error:${stepIdx}`);
      } else {
        const sTok = midpointTokens(measure(JSON.stringify(s)));
        runningEstTokens += sTok;
      }
    }

    // 遍历主调用流检测：model 切换、mode（如 effort/模式）切换、异常中断；无压缩或剪枝证据时的显著降幅记为 unknown_drop 避免误判
    const checkpointSteps = new Set(events.filter(e => e.type === 'compaction').map(e => e.stepIndex));
    const explicitPruneSteps = new Set(events.filter(e => e.type === 'prune').map(e => e.stepIndex));
    let prevCall = null;
    for (const c of safeCalls) {
      const cStep = Number.isInteger(Number(c.stepIndex)) ? Number(c.stepIndex) : -1;
      const cTs = Number(c.timestamp) || null;
      const cModelKey = String(c.modelExactId || c.modelRaw || c.modelLabel || '').trim();
      const cModelLabel = String(c.modelLabel || c.modelExactId || c.modelRaw || '').trim();
      const cEffortOrMode = String(c.agentMode || c.mode || c.effort || '').trim();
      const cTok = getCallContextTokens(c);

      if (c.error || c.outcomeStatus === 'failed') {
        const evKey = `error:${cStep >= 0 ? cStep : c.callId}`;
        if (!recordedSteps.has(evKey)) {
          recordedSteps.add(evKey);
          events.push({
            id: `ev-error-${cStep >= 0 ? cStep : c.callId}`,
            type: 'error',
            source: 'call_sequence',
            callId: c.callId || null,
            stepIndex: cStep,
            timestamp: cTs,
            beforeTokens: cTok,
            afterTokens: cTok,
            deltaTokens: 0,
            detail: sanitizeCompositionPreview(c.error || 'failed', 90)
          });
        }
      }

      if (prevCall) {
        const prevStep = Number.isInteger(Number(prevCall.stepIndex)) ? Number(prevCall.stepIndex) : -1;
        const prevTok = getCallContextTokens(prevCall);
        const crossedCp = Array.from(checkpointSteps).some(cpS => cpS >= prevStep && (cStep < 0 || cpS <= cStep));
        const crossedPrune = Array.from(explicitPruneSteps).some(pS => pS >= prevStep && (cStep < 0 || pS <= cStep));

        const prevModelKey = String(prevCall.modelExactId || prevCall.modelRaw || prevCall.modelLabel || '').trim();
        const prevModelLabel = String(prevCall.modelLabel || prevCall.modelExactId || prevCall.modelRaw || '').trim();
        if (cModelKey && prevModelKey && cModelKey.toLowerCase() !== prevModelKey.toLowerCase()) {
          const evKey = `model:${cStep >= 0 ? cStep : c.callId}`;
          if (!recordedSteps.has(evKey)) {
            recordedSteps.add(evKey);
            events.push({
              id: `ev-model-${cStep >= 0 ? cStep : c.callId}`,
              type: 'model',
              source: 'call_sequence',
              callId: c.callId || null,
              stepIndex: cStep,
              timestamp: cTs,
              beforeTokens: prevTok,
              afterTokens: cTok,
              deltaTokens: (prevTok !== null && cTok !== null) ? cTok - prevTok : null,
              modelFrom: prevModelLabel || prevModelKey,
              modelTo: cModelLabel || cModelKey,
              detail: `${prevModelLabel || prevModelKey} → ${cModelLabel || cModelKey}`
            });
          }
        }

        const prevMode = String(prevCall.agentMode || prevCall.mode || prevCall.effort || '').trim();
        if (cEffortOrMode && prevMode && cEffortOrMode.toLowerCase() !== prevMode.toLowerCase()) {
          const evKey = `mode:${cStep >= 0 ? cStep : c.callId}`;
          if (!recordedSteps.has(evKey)) {
            recordedSteps.add(evKey);
            events.push({
              id: `ev-mode-${cStep >= 0 ? cStep : c.callId}`,
              type: 'mode',
              source: 'call_sequence',
              callId: c.callId || null,
              stepIndex: cStep,
              timestamp: cTs,
              beforeTokens: prevTok,
              afterTokens: cTok,
              deltaTokens: (prevTok !== null && cTok !== null) ? cTok - prevTok : null,
              modeFrom: prevMode,
              modeTo: cEffortOrMode,
              detail: `${prevMode} → ${cEffortOrMode}`
            });
          }
        }

        if (!crossedCp && !crossedPrune && prevTok !== null && cTok !== null && prevTok >= 8000 && cTok < prevTok * 0.72) {
          const evKey = `unknown-drop:${cStep >= 0 ? cStep : c.callId}`;
          if (!recordedSteps.has(evKey)) {
            recordedSteps.add(evKey);
            events.push({
              id: `ev-unknown-drop-${cStep >= 0 ? cStep : c.callId}`,
              type: 'unknown_drop',
              source: 'call_sequence',
              callId: c.callId || null,
              stepIndex: cStep,
              timestamp: cTs,
              beforeTokens: prevTok,
              afterTokens: cTok,
              deltaTokens: cTok - prevTok,
              detail: 'context_drop_unknown'
            });
          }
        }
      }
      prevCall = c;
    }

    const optTurns = Array.isArray(options.turns) ? options.turns : [];
    const resolveTurnNum = (stepIdx, tsMs) => {
      let matched = null;
      for (const t of optTurns) {
        if (!t) continue;
        if (stepIdx >= 0 && t.stepIndex != null && Number(t.stepIndex) <= stepIdx) {
          matched = t.turnIndex;
        } else if (tsMs && t.timestamp && Number(t.timestamp) <= tsMs + 2000) {
          matched = t.turnIndex;
        }
      }
      return matched;
    };
    for (const ev of events) {
      if (ev.turnIndex == null) {
        ev.turnIndex = resolveTurnNum(Number(ev.stepIndex ?? -1), ev.timestamp);
      }
    }

    events.sort((a, b) => {
      const sa = Number.isInteger(a.stepIndex) && a.stepIndex >= 0 ? a.stepIndex : Number.MAX_SAFE_INTEGER;
      const sb = Number.isInteger(b.stepIndex) && b.stepIndex >= 0 ? b.stepIndex : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return (a.timestamp || 0) - (b.timestamp || 0);
    });
    return events.length > 400 ? events.slice(-400) : events;
  }

  /**
   * 构建全链路会话执行轨迹与多轨横向甘特时间轴数据（严格基于本地真实步骤与调用，设步骤 <= 1500 防膨胀）
   */
  function buildExecutionTrace(steps = [], calls = [], options = {}) {
    const safeSteps = Array.isArray(steps) ? steps.slice(-1500) : [];
    const safeCalls = Array.isArray(calls) ? calls.slice() : [];
    const turns = Array.isArray(options.turns) ? options.turns : [];
    const toolEntries = Array.isArray(options.toolEntries) ? options.toolEntries : [];

    const resolveTurn = (stepIdx, tsMs) => {
      let matched = null;
      for (const t of turns) {
        if (!t) continue;
        if (stepIdx != null && t.stepIndex != null && Number(t.stepIndex) <= stepIdx) {
          matched = t.turnIndex;
        } else if (tsMs && t.timestamp && Number(t.timestamp) <= tsMs + 2000) {
          matched = t.turnIndex;
        }
      }
      return matched;
    };

    const callByStep = new Map();
    for (const c of safeCalls) {
      if (!c || c.stepIndex == null) continue;
      const sk = Number(c.stepIndex);
      if (!callByStep.has(sk)) callByStep.set(sk, []);
      callByStep.get(sk).push(c);
    }

    const nodes = [];
    const stepQuickSummaries = [];
    let currentUserIntent = '';

    for (let i = 0; i < safeSteps.length; i++) {
      const s = safeSteps[i];
      if (!s || typeof s !== 'object') continue;
      const stepIdx = Number.isInteger(Number(s.stepIndex ?? s.idx)) ? Number(s.stepIndex ?? s.idx) : i;
      const endMs = parseTimestampMs(s.timestamp || s.createdAt || s.metadata?.createdAt) || null;
      const stepCalls = callByStep.get(stepIdx) || [];
      const firstCall = stepCalls[0] || null;
      const turnIndex = resolveTurn(stepIdx, endMs || firstCall?.timestamp || null);
      const rawStatus = String(s.status || s.metadata?.status || '').trim().toUpperCase();
      const isErr = Boolean(s.error || s.errorMessage || /(?:^|_)(?:ERROR|FAILED|CANCELED|CANCELLED|ABORTED)$/.test(rawStatus));
      const isRun = /(?:^|_)(?:RUNNING|PENDING|GENERATING|IN_PROGRESS|STREAMING|QUEUED)$/.test(rawStatus);
      const status = isErr ? 'error' : (isRun ? 'running' : 'ok');

      if (s.userInput) {
        const uText = String(s.userInput.userResponse || (s.userInput.items || []).map(it => it?.text || '').join('\n') || '');
        const cleanIntent = sanitizeCompositionPreview(uText, 96);
        currentUserIntent = cleanIntent;
        const hasInject = uText.includes('<SYSTEM_MESSAGE>') || uText.includes('[POST-COMPACT REHYDRATION') || uText.includes('<RULE[') || uText.includes('<CONTEXT_SUMMARY>');
        const estTok = Math.round(measure(uText).low * 1.2);
        nodes.push({
          id: `trace-u-${stepIdx}-${nodes.length}`,
          stepIndex: stepIdx,
          turnIndex,
          category: hasInject ? 'injection' : 'user',
          subKind: hasInject ? 'injection' : 'user',
          label: hasInject ? '上下文注入' : '用户输入',
          summary: cleanIntent || '用户消息',
          detail: sanitizeCompositionPreview(uText, 2200),
          argsSummary: '',
          outputSummary: '',
          status,
          startMs: endMs,
          endMs,
          durationSec: 0,
          tokens: estTok,
          modelLabel: '',
          agentRole: 'main'
        });
        stepQuickSummaries.push({
          stepIndex: stepIdx,
          turnIndex,
          intent: cleanIntent || '发起对话轮次',
          loaded: hasInject ? '系统规则 / 上下文恢复注入' : (Array.isArray(s.userInput.media) && s.userInput.media.length ? `附件 ${s.userInput.media.length} 项` : '用户提示词'),
          action: '提交上下文至模型'
        });
      } else if (s.plannerResponse) {
        const aText = String(s.plannerResponse.modifiedResponse || s.plannerResponse.response || '');
        const tText = String(s.plannerResponse.thinking || '');
        const durSec = firstCall?.durationSec ?? ((firstCall?.ttftSec || 0) + (firstCall?.streamingSec || 0)) ?? null;
        const totalTok = firstCall?.totalTokens ?? (aText.length + tText.length > 0 ? Math.round(measure(aText + tText).low * 1.2) : 0);
        const callEndMs = firstCall?.timestamp || endMs || null;
        const callStartMs = (callEndMs && durSec && durSec > 0) ? Math.max(0, callEndMs - Math.round(durSec * 1000)) : callEndMs;
        if (tText) {
          nodes.push({
            id: `trace-think-${stepIdx}-${nodes.length}`,
            stepIndex: stepIdx,
            turnIndex,
            category: 'thinking',
            subKind: 'thinking',
            label: '模型思考',
            summary: sanitizeCompositionPreview(tText, 96),
            detail: sanitizeCompositionPreview(tText, 2200),
            argsSummary: '',
            outputSummary: '',
            status,
            startMs: callStartMs,
            endMs: firstCall?.ttftSec && callStartMs ? callStartMs + Math.round(firstCall.ttftSec * 1000) : callStartMs,
            durationSec: firstCall?.ttftSec != null ? Number(firstCall.ttftSec) : 0,
            tokens: Number(firstCall?.thinkingTokens || measure(tText).low || 0),
            modelLabel: firstCall?.modelLabel || firstCall?.model || '',
            agentRole: firstCall?.agentRole || 'main'
          });
        }
        nodes.push({
          id: `trace-asst-${stepIdx}-${nodes.length}`,
          stepIndex: stepIdx,
          turnIndex,
          category: 'assistant',
          subKind: 'assistant',
          label: '助手输出',
          summary: sanitizeCompositionPreview(aText, 96) || (firstCall ? `${firstCall.modelLabel || firstCall.model || 'Model'} 响应` : '模型响应'),
          detail: sanitizeCompositionPreview(aText, 2200),
          argsSummary: '',
          outputSummary: '',
          status,
          startMs: callStartMs,
          endMs: callEndMs,
          durationSec: durSec != null ? Number(Number(durSec).toFixed(2)) : 0,
          tokens: totalTok,
          modelLabel: firstCall?.modelLabel || firstCall?.model || '',
          agentRole: firstCall?.agentRole || 'main'
        });
        stepQuickSummaries.push({
          stepIndex: stepIdx,
          turnIndex,
          intent: currentUserIntent || '推理生成',
          loaded: tText ? `思考 ${Math.round(measure(tText).low * 1.2)} tok` : '无外显思考',
          action: sanitizeCompositionPreview(aText, 84) || '生成模型回复'
        });
      } else if (s.checkpoint) {
        const cp = s.checkpoint;
        const cpTxt = [cp.userIntent, cp.sessionSummary, cp.codeChangeSummary].filter(Boolean).join(' · ');
        nodes.push({
          id: `trace-cp-${stepIdx}-${nodes.length}`,
          stepIndex: stepIdx,
          turnIndex,
          category: 'system',
          subKind: 'compaction',
          label: '压缩检查点',
          summary: sanitizeCompositionPreview(cpTxt, 96) || `压缩检查点 S${stepIdx}`,
          detail: sanitizeCompositionPreview(cpTxt, 2200),
          argsSummary: '',
          outputSummary: '',
          status,
          startMs: endMs,
          endMs,
          durationSec: 0,
          tokens: Math.round(measure(cpTxt).low * 1.2),
          modelLabel: '',
          agentRole: 'main'
        });
      } else if (Array.isArray(s.tool_calls) && s.tool_calls.length > 0) {
        const loadedNames = [];
        for (const tc of s.tool_calls) {
          if (!tc || !tc.name) continue;
          loadedNames.push(tc.name);
          const argsStr = sanitizeCompositionPreview(JSON.stringify(tc.args || {}), 1800);
          const outStr = sanitizeCompositionPreview(tc.output || s.content || '', 1800);
          const tDur = Number(tc.durationSec ?? tc.duration_sec ?? firstCall?.durationSec ?? 0) || 0;
          nodes.push({
            id: `trace-tool-${stepIdx}-${nodes.length}`,
            stepIndex: stepIdx,
            turnIndex,
            category: 'tool',
            subKind: tc.name,
            label: tc.name,
            summary: sanitizeCompositionPreview(`${tc.name} ${argsStr}`, 96),
            detail: outStr || argsStr,
            argsSummary: argsStr,
            outputSummary: outStr,
            status: (tc.error || status === 'error') ? 'error' : status,
            startMs: (endMs && tDur > 0) ? Math.max(0, endMs - Math.round(tDur * 1000)) : endMs,
            endMs,
            durationSec: Number(tDur.toFixed(2)),
            tokens: Number(firstCall?.totalTokens || Math.round(measure(argsStr + outStr).low * 1.2)),
            modelLabel: firstCall?.modelLabel || firstCall?.model || '',
            agentRole: firstCall?.agentRole || 'main'
          });
        }
        stepQuickSummaries.push({
          stepIndex: stepIdx,
          turnIndex,
          intent: currentUserIntent || '执行工具链路',
          loaded: loadedNames.join(' · ') || '工具返回',
          action: `调用 ${loadedNames.length} 个工具`
        });
      } else if (s.runCommand || s.viewFile || s.writeToFile || s.systemMessage || s.injectSteps || s.injectedSteps) {
        const isInj = Boolean(s.systemMessage || s.injectSteps || s.injectedSteps);
        const label = isInj ? '上下文注入' : (s.runCommand ? 'run_command' : (s.viewFile ? 'read_file' : 'write_file'));
        const rawTxt = isInj
          ? (typeof (s.systemMessage?.content || s.systemMessage) === 'string' ? (s.systemMessage?.content || s.systemMessage) : JSON.stringify(s.systemMessage || s.injectSteps || s.injectedSteps))
          : JSON.stringify(s.runCommand || s.viewFile || s.writeToFile || {});
        nodes.push({
          id: `trace-step-${stepIdx}-${nodes.length}`,
          stepIndex: stepIdx,
          turnIndex,
          category: isInj ? 'injection' : 'tool',
          subKind: label,
          label,
          summary: sanitizeCompositionPreview(rawTxt, 96),
          detail: sanitizeCompositionPreview(rawTxt, 2000),
          argsSummary: isInj ? '' : sanitizeCompositionPreview(rawTxt, 1200),
          outputSummary: '',
          status,
          startMs: endMs,
          endMs,
          durationSec: 0,
          tokens: Math.round(measure(rawTxt).low * 1.2),
          modelLabel: '',
          agentRole: 'main'
        });
      }
    }

    // 补充 transcript 中有但 rawSteps 未覆盖的子代理/模型调用节点，保持时间线完整
    const existingStepCats = new Set(nodes.map(n => `${n.agentRole}:${n.stepIndex}:${n.category}`));
    for (const c of safeCalls) {
      if (!c) continue;
      const role = c.agentRole === 'subagent' ? 'subagent' : 'main';
      const sIdx = c.stepIndex ?? null;
      const key = `${role}:${sIdx}:assistant`;
      if (role === 'main' && sIdx != null && existingStepCats.has(key)) continue;
      const dur = c.durationSec ?? ((Number(c.ttftSec) || 0) + (Number(c.streamingSec) || 0));
      const endMs = Number(c.timestamp) || null;
      const startMs = (endMs && dur > 0) ? Math.max(0, endMs - Math.round(dur * 1000)) : endMs;
      nodes.push({
        id: `trace-call-${c.callId || nodes.length}`,
        stepIndex: sIdx,
        turnIndex: resolveTurn(sIdx, endMs),
        category: role === 'subagent' ? 'subagent' : 'assistant',
        subKind: role === 'subagent' ? (c.subagentType || 'subagent') : 'model_call',
        label: role === 'subagent' ? `子代理 ${c.subagentType || c.subagentRole || ''}`.trim() : (c.attributedModelLabel || c.modelLabel || c.model || '模型调用'),
        summary: sanitizeCompositionPreview(`${c.attributedModelLabel || c.modelLabel || c.model || ''} · ${Number(c.totalTokens || 0)} tok`, 96),
        detail: `模型 ${c.attributedModelLabel || c.modelLabel || c.model || '未知'} · 输入 ${Number(c.inputTokens || 0)} · 缓存 ${Number(c.cacheReadTokens || 0)} · 输出 ${Number(c.outputTokens || 0)}`,
        argsSummary: '',
        outputSummary: c.error ? String(c.error) : '',
        status: c.error || c.outcomeStatus === 'failed' ? 'error' : (c.status === 'streaming' ? 'running' : 'ok'),
        startMs,
        endMs,
        durationSec: Number(Number(dur || 0).toFixed(2)),
        tokens: Number(c.totalTokens || 0),
        modelLabel: c.attributedModelLabel || c.modelLabel || c.model || '',
        agentRole: role
      });
    }

    // 补充 toolEntries 中尚未出现的操作（如来自 liveSteps 的工具条目）
    const existingToolNodes = new Set(nodes.filter(n => n.category === 'tool').map(n => `${n.stepIndex}:${n.label}`));
    for (const te of toolEntries) {
      if (!te || !te.name) continue;
      const k = `${te.stepIndex ?? 'na'}:${te.name}`;
      if (existingToolNodes.has(k)) continue;
      existingToolNodes.add(k);
      const tDur = Number(te.durationSec || 0) || 0;
      const endMs = Number(te.timestamp) || null;
      nodes.push({
        id: `trace-te-${te.stepIndex ?? 'na'}-${nodes.length}`,
        stepIndex: te.stepIndex ?? null,
        turnIndex: resolveTurn(te.stepIndex ?? null, endMs),
        category: 'tool',
        subKind: te.name,
        label: te.name,
        summary: sanitizeCompositionPreview(`${te.name} ${JSON.stringify(te.args || {})}`, 96),
        detail: sanitizeCompositionPreview(JSON.stringify(te.args || {}), 1800),
        argsSummary: sanitizeCompositionPreview(JSON.stringify(te.args || {}), 1400),
        outputSummary: sanitizeCompositionPreview(te.output || '', 1200),
        status: te.error ? 'error' : 'ok',
        startMs: (endMs && tDur > 0) ? Math.max(0, endMs - Math.round(tDur * 1000)) : endMs,
        endMs,
        durationSec: Number(tDur.toFixed(2)),
        tokens: 0,
        modelLabel: '',
        agentRole: 'main'
      });
    }

    nodes.sort((a, b) => {
      const sa = Number.isInteger(a.stepIndex) ? a.stepIndex : Number.MAX_SAFE_INTEGER;
      const sb = Number.isInteger(b.stepIndex) ? b.stepIndex : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return (Number(a.startMs || a.endMs || 0)) - (Number(b.startMs || b.endMs || 0));
    });

    const boundedNodes = nodes.slice(-1500);
    const validTsList = boundedNodes.flatMap(n => [n.startMs, n.endMs]).filter(ts => Number.isFinite(ts) && ts > 0);
    const hasExactTimestamps = validTsList.length >= 2;
    const minTs = hasExactTimestamps ? Math.min(...validTsList) : 0;
    const maxTs = hasExactTimestamps ? Math.max(...validTsList) : 0;
    const totalSpanSec = hasExactTimestamps && maxTs > minTs
      ? Math.max(0.5, Number(((maxTs - minTs) / 1000).toFixed(2)))
      : Math.max(1, boundedNodes.length);

    const ganttTracks = {
      user: [],
      thinking: [],
      tool: [],
      assistant: [],
      subagent: []
    };
    for (let i = 0; i < boundedNodes.length; i++) {
      const n = boundedNodes[i];
      const trackKey = n.agentRole === 'subagent'
        ? 'subagent'
        : (n.category === 'thinking' ? 'thinking'
          : (n.category === 'tool' ? 'tool'
            : (n.category === 'assistant' ? 'assistant' : 'user')));
      const startOffsetSec = hasExactTimestamps && n.startMs
        ? Math.max(0, Number(((n.startMs - minTs) / 1000).toFixed(2)))
        : i;
      const durSec = n.durationSec > 0 ? n.durationSec : (hasExactTimestamps ? 0.25 : 0.85);
      ganttTracks[trackKey].push({
        id: `g-${n.id}`,
        nodeId: n.id,
        stepIndex: n.stepIndex,
        turnIndex: n.turnIndex,
        startOffsetSec,
        durationSec: durSec,
        label: n.label,
        summary: n.summary,
        status: n.status,
        category: n.category
      });
    }

    return {
      nodes: boundedNodes,
      ganttTracks,
      hasExactTimestamps,
      totalSpanSec,
      stepQuickSummaries: stepQuickSummaries.slice(-400)
    };
  }

  // 官方 Developer API Standard 公开费率表 (USD / 百万 Token)
  // 官方 Developer API Standard 公开费率表 (USD / 百万 Token)
  // 来源: https://ai.google.dev/gemini-api/docs/pricing , https://aistudio.google.com/docs/pricing
  //       https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/
  //       https://platform.claude.com/docs/en/about-claude/pricing
  // 核对日期: 2026-12-25 (含 Gemini 4 全系 2027-01-12 缓存写入 1.25x、Claude 5.5 5m 1.25x / 1h 2x 缓存写入、3.8 Flash 2027-01-01 恢复正价)
  const GEMINI_PRICING_TABLE = {
    'gemini-3.8-flash': [
      {
        effectiveTo: '2026-12-31',
        isPromoSegment: true,
        inputPerMillion: 0.75,
        outputPerMillion: 3.75,
        cacheReadPerMillion: 0.075,
        cacheWritePerMillion: 0.75
      },
      {
        effectiveFrom: '2027-01-01',
        inputPerMillion: 1.50,
        outputPerMillion: 7.50,
        cacheReadPerMillion: 0.15,
        cacheWritePerMillion: 1.50
      }
    ],
    'gemini-4-hydrogen': [
      {
        effectiveTo: '2027-01-11',
        inputPerMillion: 1.50,
        outputPerMillion: 7.50,
        cacheReadPerMillion: 0.075,
        cacheWritePerMillion: 1.50
      },
      {
        effectiveFrom: '2027-01-12',
        inputPerMillion: 1.50,
        outputPerMillion: 7.50,
        cacheReadPerMillion: 0.075,
        cacheWritePerMillion: 1.875
      }
    ],
    // Gemini Helium 官方定价（Hydrogen 继任者：$1.50 / $7.50 / $0.075 per 1M tokens；2027-01-12 起缓存写入 1.25× = $1.875）
    'gemini-helium': [
      {
        effectiveTo: '2027-01-11',
        inputPerMillion: 1.50,
        outputPerMillion: 7.50,
        cacheReadPerMillion: 0.075,
        cacheWritePerMillion: 1.50
      },
      {
        effectiveFrom: '2027-01-12',
        inputPerMillion: 1.50,
        outputPerMillion: 7.50,
        cacheReadPerMillion: 0.075,
        cacheWritePerMillion: 1.875
      }
    ],
    // Gemini 4 Neon 官方定价（$3.00 / $15.00 / $0.15 per 1M tokens；2027-01-12 起缓存写入 1.25× = $3.75）
    'gemini-4-neon': [
      {
        effectiveTo: '2027-01-11',
        inputPerMillion: 3.00,
        outputPerMillion: 15.00,
        cacheReadPerMillion: 0.15,
        cacheWritePerMillion: 3.00
      },
      {
        effectiveFrom: '2027-01-12',
        inputPerMillion: 3.00,
        outputPerMillion: 15.00,
        cacheReadPerMillion: 0.15,
        cacheWritePerMillion: 3.75
      }
    ],
    'gemini-4-carbon': [
      {
        effectiveTo: '2026-11-30',
        isPromoSegment: true,
        inputPerMillion: 2.00,
        outputPerMillion: 10.00,
        cacheReadPerMillion: 0.10,
        cacheWritePerMillion: 2.00
      },
      {
        effectiveFrom: '2026-12-01',
        effectiveTo: '2027-01-11',
        inputPerMillion: 4.00,
        outputPerMillion: 20.00,
        cacheReadPerMillion: 0.20,
        cacheWritePerMillion: 4.00
      },
      {
        effectiveFrom: '2027-01-12',
        inputPerMillion: 4.00,
        outputPerMillion: 20.00,
        cacheReadPerMillion: 0.20,
        cacheWritePerMillion: 5.00
      }
    ],
    'gemini-4-argon': [
      {
        effectiveTo: '2026-11-30',
        isPromoSegment: true,
        inputPerMillion: 2.00,
        outputPerMillion: 10.00,
        cacheReadPerMillion: 0.10,
        cacheWritePerMillion: 2.00
      },
      {
        effectiveFrom: '2026-12-01',
        effectiveTo: '2027-01-11',
        inputPerMillion: 4.00,
        outputPerMillion: 20.00,
        cacheReadPerMillion: 0.20,
        cacheWritePerMillion: 4.00
      },
      {
        effectiveFrom: '2027-01-12',
        inputPerMillion: 4.00,
        outputPerMillion: 20.00,
        cacheReadPerMillion: 0.20,
        cacheWritePerMillion: 5.00
      }
    ],
    'gemini-3.1-pro-preview': [
      {
        maxPromptTokens: 200000,
        inputPerMillion: 2.00,
        outputPerMillion: 12.00,
        cacheReadPerMillion: 0.20
      },
      {
        minPromptTokens: 200001,
        inputPerMillion: 4.00,
        outputPerMillion: 18.00,
        cacheReadPerMillion: 0.40
      }
    ],
    'gemini-3.5-flash-lite': [
      {
        inputPerMillion: 0.30,
        outputPerMillion: 2.50,
        cacheReadPerMillion: 0.03
      }
    ],
    'gemini-2.5-pro': [
      {
        maxPromptTokens: 200000,
        inputPerMillion: 1.25,
        outputPerMillion: 10.00,
        cacheReadPerMillion: 0.125
      },
      {
        minPromptTokens: 200001,
        inputPerMillion: 2.50,
        outputPerMillion: 15.00,
        cacheReadPerMillion: 0.25
      }
    ],
    'claude-opus-5-5': [
      {
        inputPerMillion: 4.00,
        outputPerMillion: 20.00,
        cacheReadPerMillion: 0.20,
        cacheWritePerMillion: 5.00,
        cacheWrite1hPerMillion: 8.00
      }
    ],
    'claude-sonnet-5-5': [
      {
        inputPerMillion: 2.00,
        outputPerMillion: 10.00,
        cacheReadPerMillion: 0.10,
        cacheWritePerMillion: 2.50,
        cacheWrite1hPerMillion: 4.00
      }
    ],
    'claude-haiku-5-5': [
      {
        inputPerMillion: 0.80,
        outputPerMillion: 4.00,
        cacheReadPerMillion: 0.04,
        cacheWritePerMillion: 1.00,
        cacheWrite1hPerMillion: 1.60
      }
    ]
  };

  // 运行时动态价格目录（由 models.dev / LiteLLM 自动同步填充）与用户自定义覆写表
  let DYNAMIC_PRICING_TABLE = Object.create(null);
  let CUSTOM_PRICING_TABLE = Object.create(null);
  let DYNAMIC_PRICING_META = {
    updatedAt: null,
    fetchedAtMs: 0,
    sources: [],
    modelCount: 0,
    customCount: 0
  };

  function roundPricingNum(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return null;
    return Number(n.toFixed(6));
  }

  function normalizePricingRuleList(rawRules) {
    const list = Array.isArray(rawRules) ? rawRules : (rawRules && typeof rawRules === 'object' ? [rawRules] : []);
    const out = [];
    for (const r of list) {
      if (!r || typeof r !== 'object') continue;
      const inp = roundPricingNum(r.inputPerMillion ?? r.input);
      const outp = roundPricingNum(r.outputPerMillion ?? r.output);
      if (inp === null || outp === null) continue;
      const rawCache = r.cacheReadPerMillion ?? r.cacheRead ?? r.cache_read;
      const cacheRead = rawCache != null ? roundPricingNum(rawCache) : 0;
      const rawCacheWrite = r.cacheWritePerMillion ?? r.cacheWrite ?? r.cache_write ?? r.cacheCreationPerMillion;
      const cacheWrite = rawCacheWrite != null ? roundPricingNum(rawCacheWrite) : null;
      const rawCacheWrite1h = r.cacheWrite1hPerMillion ?? r.cacheWrite1h ?? r.cache_write_1h;
      const cacheWrite1h = rawCacheWrite1h != null ? roundPricingNum(rawCacheWrite1h) : null;
      const rule = {
        inputPerMillion: inp,
        outputPerMillion: outp,
        cacheReadPerMillion: cacheRead !== null ? cacheRead : 0
      };
      if (cacheWrite !== null) rule.cacheWritePerMillion = cacheWrite;
      if (cacheWrite1h !== null) rule.cacheWrite1hPerMillion = cacheWrite1h;
      if (rawCache == null) rule._cacheMissing = true;
      if (r.isPromoSegment === true) rule.isPromoSegment = true;
      if (Number.isFinite(Number(r.minPromptTokens)) && Number(r.minPromptTokens) > 0) {
        rule.minPromptTokens = Number(r.minPromptTokens);
      }
      if (Number.isFinite(Number(r.maxPromptTokens)) && Number(r.maxPromptTokens) > 0) {
        rule.maxPromptTokens = Number(r.maxPromptTokens);
      }
      if (typeof r.effectiveFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.effectiveFrom)) {
        rule.effectiveFrom = r.effectiveFrom;
      }
      if (typeof r.effectiveTo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.effectiveTo)) {
        rule.effectiveTo = r.effectiveTo;
      }
      out.push(rule);
    }
    return out;
  }

  function sanitizeDynamicCatalogKey(rawKey) {
    if (!rawKey || typeof rawKey !== 'string') return '';
    let s = rawKey.trim().toLowerCase();
    // 剥离尾部括号档位/思考标记，例如 "Gemini 4 Neon (XHigh)" -> "gemini 4 neon"
    s = s.replace(/\s*\((?:low|medium|high|xhigh|minimal|thinking|extended|preview)\)\s*$/i, '').trim();
    // 剥离多段云厂商区域前缀（例如 vertex_ai/us/gemini-4-neon、vertex_ai/global/claude-sonnet-5-5）
    s = s.replace(/^(?:vertex_ai|google-vertex|vertex)\/(?:us|eu|europe|asia|global|us-[a-z0-9-]+|europe-[a-z0-9-]+|asia-[a-z0-9-]+)\//i, '');
    // 剥离常见厂商/路由前缀
    s = s.replace(/^(?:models|google|gemini|vertex_ai|vertex|google-vertex|anthropic|openai|xai|deepseek|mistral|alibaba|qwen|zhipu|moonshotai)\//i, '');
    s = s.replace(/^model_/, '');
    s = s.replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!s || s.length > 120 || s.startsWith('placeholder-') || s.includes(':')) return '';
    return s;
  }

  function parseModelsDevPricingCatalog(rawJson) {
    const models = Object.create(null);
    if (!rawJson || typeof rawJson !== 'object') return models;
    const providerOrder = ['google', 'anthropic', 'openai', 'xai', 'deepseek', 'mistral', 'qwen', 'alibaba', 'moonshotai', 'zhipu', 'google-vertex'];
    for (const provKey of providerOrder) {
      const prov = rawJson[provKey];
      const provModels = prov && typeof prov === 'object' ? prov.models : null;
      if (!provModels || typeof provModels !== 'object') continue;
      for (const [mId, item] of Object.entries(provModels)) {
        if (!item || typeof item !== 'object' || !item.cost || typeof item.cost !== 'object') continue;
        const key = sanitizeDynamicCatalogKey(item.id || mId);
        if (!key) continue;
        const baseIn = roundPricingNum(item.cost.input);
        const baseOut = roundPricingNum(item.cost.output);
        if (baseIn === null || baseOut === null) continue;
        const hasCache = item.cost.cache_read != null && roundPricingNum(item.cost.cache_read) !== null;
        const baseCache = hasCache ? roundPricingNum(item.cost.cache_read) : 0;
        const baseCacheWrite = item.cost.cache_write != null ? roundPricingNum(item.cost.cache_write) : null;
        const baseCacheWrite1h = item.cost.cache_write_1h != null ? roundPricingNum(item.cost.cache_write_1h) : null;
        const rules = [];
        const over200 = item.cost.context_over_200k;
        if (over200 && typeof over200 === 'object' && roundPricingNum(over200.input) !== null && roundPricingNum(over200.output) !== null) {
          rules.push({
            maxPromptTokens: 200000,
            inputPerMillion: baseIn,
            outputPerMillion: baseOut,
            cacheReadPerMillion: baseCache,
            ...(baseCacheWrite !== null ? { cacheWritePerMillion: baseCacheWrite } : {}),
            ...(baseCacheWrite1h !== null ? { cacheWrite1hPerMillion: baseCacheWrite1h } : {}),
            ...(hasCache ? {} : { _cacheMissing: true })
          });
          const hiCache = over200.cache_read != null ? roundPricingNum(over200.cache_read) : baseCache;
          const hiCacheWrite = over200.cache_write != null ? roundPricingNum(over200.cache_write) : baseCacheWrite;
          const hiCacheWrite1h = over200.cache_write_1h != null ? roundPricingNum(over200.cache_write_1h) : baseCacheWrite1h;
          rules.push({
            minPromptTokens: 200001,
            inputPerMillion: roundPricingNum(over200.input),
            outputPerMillion: roundPricingNum(over200.output),
            cacheReadPerMillion: hiCache !== null ? hiCache : 0,
            ...(hiCacheWrite !== null ? { cacheWritePerMillion: hiCacheWrite } : {}),
            ...(hiCacheWrite1h !== null ? { cacheWrite1hPerMillion: hiCacheWrite1h } : {})
          });
        } else {
          rules.push({
            inputPerMillion: baseIn,
            outputPerMillion: baseOut,
            cacheReadPerMillion: baseCache,
            ...(baseCacheWrite !== null ? { cacheWritePerMillion: baseCacheWrite } : {}),
            ...(baseCacheWrite1h !== null ? { cacheWrite1hPerMillion: baseCacheWrite1h } : {}),
            ...(hasCache ? {} : { _cacheMissing: true })
          });
        }
        if (!models[key]) {
          models[key] = rules;
        } else if ((models[key][0]?._cacheMissing && hasCache) || (models[key][0]?.cacheWritePerMillion == null && baseCacheWrite !== null)) {
          models[key] = rules;
        }
      }
    }
    return models;
  }

  function parseLiteLlmPricingCatalog(rawJson) {
    const models = Object.create(null);
    if (!rawJson || typeof rawJson !== 'object') return models;
    const providerRank = (prov, rawKey) => {
      const p = String(prov || '').toLowerCase();
      if (p === 'gemini' || rawKey.startsWith('gemini/')) return 1;
      if (p === 'anthropic' || rawKey.startsWith('anthropic/')) return 2;
      if (p === 'openai' || rawKey.startsWith('openai/')) return 3;
      if (p === 'xai' || p === 'deepseek' || p === 'mistral') return 4;
      if (p === 'vertex_ai-language-models' || p === 'vertex_ai' || rawKey.startsWith('vertex_ai/')) return 5;
      return 99;
    };
    const chosenRank = Object.create(null);
    for (const [rawKey, item] of Object.entries(rawJson)) {
      if (!item || typeof item !== 'object' || rawKey === 'sample_spec') continue;
      if (item.mode && item.mode !== 'chat' && item.mode !== 'completion' && item.mode !== 'responses') continue;
      if (/(?:^ft:|:batch|:flex|:priority|\/batch$|\/flex$)/i.test(rawKey)) continue;
      const rank = providerRank(item.litellm_provider, rawKey);
      if (rank >= 99) continue;
      const key = sanitizeDynamicCatalogKey(rawKey);
      if (!key) continue;
      const inpTok = Number(item.input_cost_per_token);
      const outTok = Number(item.output_cost_per_token);
      if (!Number.isFinite(inpTok) || inpTok < 0 || !Number.isFinite(outTok) || outTok < 0) continue;
      const inpM = roundPricingNum(inpTok * 1e6);
      const outM = roundPricingNum(outTok * 1e6);
      const rawCacheTok = item.cache_read_input_token_cost;
      const hasCache = rawCacheTok != null && Number.isFinite(Number(rawCacheTok)) && Number(rawCacheTok) >= 0;
      const cacheM = hasCache ? roundPricingNum(Number(rawCacheTok) * 1e6) : 0;
      const rawCacheWriteTok = item.cache_creation_input_token_cost;
      const cacheWriteM = (rawCacheWriteTok != null && Number.isFinite(Number(rawCacheWriteTok)) && Number(rawCacheWriteTok) >= 0)
        ? roundPricingNum(Number(rawCacheWriteTok) * 1e6)
        : null;
      const rawCacheWrite1hTok = item.cache_creation_input_token_cost_above_1hr;
      const cacheWrite1hM = (rawCacheWrite1hTok != null && Number.isFinite(Number(rawCacheWrite1hTok)) && Number(rawCacheWrite1hTok) >= 0)
        ? roundPricingNum(Number(rawCacheWrite1hTok) * 1e6)
        : null;

      const hiInTok = Number(item.input_cost_per_token_above_200k_tokens);
      const hiOutTok = Number(item.output_cost_per_token_above_200k_tokens);
      const hasOver200 = Number.isFinite(hiInTok) && hiInTok >= 0 && Number.isFinite(hiOutTok) && hiOutTok >= 0;
      const rules = [];
      if (hasOver200) {
        const hiCacheTok = Number(item.cache_read_input_token_cost_above_200k_tokens);
        const hiCacheM = (Number.isFinite(hiCacheTok) && hiCacheTok >= 0) ? roundPricingNum(hiCacheTok * 1e6) : cacheM;
        const hiCacheWriteTok = Number(item.cache_creation_input_token_cost_above_200k_tokens);
        const hiCacheWriteM = (Number.isFinite(hiCacheWriteTok) && hiCacheWriteTok >= 0) ? roundPricingNum(hiCacheWriteTok * 1e6) : cacheWriteM;
        rules.push({
          maxPromptTokens: 200000,
          inputPerMillion: inpM,
          outputPerMillion: outM,
          cacheReadPerMillion: cacheM,
          ...(cacheWriteM !== null ? { cacheWritePerMillion: cacheWriteM } : {}),
          ...(cacheWrite1hM !== null ? { cacheWrite1hPerMillion: cacheWrite1hM } : {}),
          ...(hasCache ? {} : { _cacheMissing: true })
        });
        rules.push({
          minPromptTokens: 200001,
          inputPerMillion: roundPricingNum(hiInTok * 1e6),
          outputPerMillion: roundPricingNum(hiOutTok * 1e6),
          cacheReadPerMillion: hiCacheM,
          ...(hiCacheWriteM !== null ? { cacheWritePerMillion: hiCacheWriteM } : {}),
          ...(cacheWrite1hM !== null ? { cacheWrite1hPerMillion: cacheWrite1hM } : {})
        });
      } else {
        rules.push({
          inputPerMillion: inpM,
          outputPerMillion: outM,
          cacheReadPerMillion: cacheM,
          ...(cacheWriteM !== null ? { cacheWritePerMillion: cacheWriteM } : {}),
          ...(cacheWrite1hM !== null ? { cacheWrite1hPerMillion: cacheWrite1hM } : {}),
          ...(hasCache ? {} : { _cacheMissing: true })
        });
      }
      const prevRank = chosenRank[key];
      const shouldReplace = prevRank === undefined
        || rank < prevRank
        || (rank === prevRank && models[key]?.[0]?._cacheMissing && hasCache)
        || (rank === prevRank && models[key]?.[0]?.cacheWritePerMillion == null && cacheWriteM !== null)
        || (rank === prevRank && rules.length > (models[key]?.length || 0));
      if (shouldReplace) {
        chosenRank[key] = rank;
        models[key] = rules;
      }
    }
    return models;
  }

  function parseTimestampMs(val) {
    if (val === undefined || val === null || val === '') return null;
    if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : null;
    const ms = Date.parse(String(val));
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }

  function mergeTimeIntervals(intervals) {
    if (!Array.isArray(intervals) || !intervals.length) return 0;
    const valid = [];
    for (const item of intervals) {
      if (!Array.isArray(item) || item.length < 2) continue;
      const s = Number(item[0]);
      const e = Number(item[1]);
      if (Number.isFinite(s) && Number.isFinite(e) && e > s) valid.push([s, e]);
    }
    if (!valid.length) return 0;
    valid.sort((a, b) => a[0] - b[0]);
    let mergedMs = 0;
    let curStart = valid[0][0];
    let curEnd = valid[0][1];
    for (let i = 1; i < valid.length; i++) {
      const [s, e] = valid[i];
      if (s <= curEnd) {
        if (e > curEnd) curEnd = e;
      } else {
        mergedMs += curEnd - curStart;
        curStart = s;
        curEnd = e;
      }
    }
    mergedMs += curEnd - curStart;
    return mergedMs / 1000;
  }

  function formatCompactDurationSec(sec, options = {}) {
    if (sec === undefined || sec === null || !Number.isFinite(Number(sec)) || Number(sec) < 0) return '—';
    const val = Number(sec);
    const live = options.live === true;
    if (val < 60) {
      if (live) return `${Math.max(0, Math.floor(val))}s`;
      return `${Number(val.toFixed(2))}s`;
    }
    const totalSec = live ? Math.floor(val) : Math.round(val);
    if (totalSec < 3600) {
      const m = Math.floor(totalSec / 60);
      const s = totalSec % 60;
      return `${m}m ${String(s).padStart(2, '0')}s`;
    }
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return s > 0 ? `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s` : `${h}h ${String(m).padStart(2, '0')}m`;
  }

  /**
   * 汇总最新一轮用户交互 (基于最新 userInput stepIndex 边界) 的真实端到端墙钟耗时与去向拆解：
   * wallDurationSec = ttftSec (各步首字等待合计) + streamingSec (各步流式生成合计) + toolWallSec (工具并发去重墙钟) + scheduleGapSec (钩子/等待/间隙)
   */
  function summarizeTurnTiming(options = {}) {
    const steps = Array.isArray(options.steps) ? options.steps : [];
    const baseStepOffset = Number.isInteger(Number(options.stepOffset)) && Number(options.stepOffset) >= 0
      ? Number(options.stepOffset)
      : 0;
    const explicitMinStepIdx = options.minStepIndex !== undefined && options.minStepIndex !== null && Number.isInteger(Number(options.minStepIndex)) && Number(options.minStepIndex) >= 0
      ? Number(options.minStepIndex)
      : null;
    const explicitExecId = typeof options.turnExecutionId === 'string' && options.turnExecutionId.trim()
      ? options.turnExecutionId.trim()
      : null;
    const generatorMetadata = Array.isArray(options.generatorMetadata) ? options.generatorMetadata : [];
    const cascadeStatus = typeof options.cascadeStatus === 'string' && options.cascadeStatus.trim()
      ? options.cascadeStatus.trim()
      : null;
    const fallbackTurnStartMs = parseTimestampMs(options.fallbackTurnStartMs);
    const nowMs = Number.isFinite(Number(options.nowMs)) ? Number(options.nowMs) : (parseTimestampMs(options.nowMs) ?? Date.now());

    const getStepGlobalIndex = (s, localIdx) => {
      const rawIdx = s?.metadata?.sourceTrajectoryStepInfo?.stepIndex;
      if (rawIdx !== undefined && rawIdx !== null && rawIdx !== '' && Number.isInteger(Number(rawIdx)) && Number(rawIdx) >= 0) {
        return Number(rawIdx);
      }
      return baseStepOffset + localIdx;
    };

    const getGmStepIndices = (g) => {
      if (!g || typeof g !== 'object') return [];
      if (Array.isArray(g.stepIndices) && g.stepIndices.length > 0) {
        return g.stepIndices.map(Number).filter(n => Number.isFinite(n) && n >= 0);
      }
      const single = g.stepIndex ?? g.step_index;
      if (single !== undefined && single !== null && single !== '' && Number.isFinite(Number(single)) && Number(single) >= 0) {
        return [Number(single)];
      }
      return [];
    };

    let lastUserIdx = -1;
    let lastUserGlobalIdx = null;
    let latestStepExecId = null;
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      if (!s || typeof s !== 'object') continue;
      if (s.userInput) {
        lastUserIdx = i;
        lastUserGlobalIdx = getStepGlobalIndex(s, i);
      }
      const eid = s.metadata?.executionId ? String(s.metadata.executionId).trim() : '';
      if (eid) latestStepExecId = eid;
    }

    let turnExecutionId = explicitExecId;
    if (lastUserIdx >= 0 && steps[lastUserIdx]?.metadata?.executionId) {
      turnExecutionId = String(steps[lastUserIdx].metadata.executionId).trim();
    }
    if (latestStepExecId) {
      turnExecutionId = latestStepExecId;
    }
    if (!turnExecutionId) {
      for (let i = generatorMetadata.length - 1; i >= 0; i--) {
        const eid = generatorMetadata[i]?.executionId ? String(generatorMetadata[i].executionId).trim() : '';
        if (eid) {
          turnExecutionId = eid;
          break;
        }
      }
    }

    let turnStartStepIndex = explicitMinStepIdx;
    let turnSteps = [];
    let turnStepGlobalIndices = [];
    if (steps.length > 0) {
      if (lastUserIdx >= 0) {
        turnStartStepIndex = explicitMinStepIdx !== null && lastUserGlobalIdx !== null
          ? Math.max(explicitMinStepIdx, lastUserGlobalIdx)
          : lastUserGlobalIdx;
        for (let i = lastUserIdx; i < steps.length; i++) {
          const gIdx = getStepGlobalIndex(steps[i], i);
          if (turnStartStepIndex !== null && gIdx < turnStartStepIndex) continue;
          if (steps[i]) {
            turnSteps.push(steps[i]);
            turnStepGlobalIndices.push(gIdx);
          }
        }
      } else if (explicitMinStepIdx !== null) {
        for (let i = 0; i < steps.length; i++) {
          const gIdx = getStepGlobalIndex(steps[i], i);
          if (gIdx >= explicitMinStepIdx && steps[i]) {
            turnSteps.push(steps[i]);
            turnStepGlobalIndices.push(gIdx);
          }
        }
      } else if (turnExecutionId) {
        for (let i = 0; i < steps.length; i++) {
          if (steps[i] && String(steps[i].metadata?.executionId || '').trim() === turnExecutionId) {
            turnSteps.push(steps[i]);
            turnStepGlobalIndices.push(getStepGlobalIndex(steps[i], i));
          }
        }
      }
    }

    let turnStartMs = null;
    let lastActivityMs = null;
    let hasInFlightStep = false;
    for (const s of turnSteps) {
      const m = s?.metadata || {};
      const cMs = parseTimestampMs(m.createdAt);
      if (s.userInput && cMs !== null && (turnStartMs === null || cMs < turnStartMs)) {
        turnStartMs = cMs;
      }
      const candidates = [m.createdAt, m.viewableAt, m.finishedGeneratingAt, m.startedAt, m.completedAt];
      const transitions = Array.isArray(m.internalMetadata?.statusTransitions) ? m.internalMetadata.statusTransitions : [];
      for (const tr of transitions) {
        if (tr?.timestamp) candidates.push(tr.timestamp);
      }
      for (const rawTs of candidates) {
        const ts = parseTimestampMs(rawTs);
        if (ts !== null) {
          if (turnStartMs === null || ts < turnStartMs) turnStartMs = ts;
          if (lastActivityMs === null || ts > lastActivityMs) lastActivityMs = ts;
        }
      }
      const lastTrStatus = transitions.length ? String(transitions[transitions.length - 1]?.updatedStatus || '') : String(s.status || '');
      if (
        !s.userInput &&
        !m.completedAt &&
        /RUNNING|GENERATING|PENDING/i.test(lastTrStatus) &&
        !/DONE|COMPLETED|ERROR|CANCELED|FAILED/i.test(lastTrStatus)
      ) {
        hasInFlightStep = true;
      }
    }

    const isFreshLocalDispatch = Boolean(
      fallbackTurnStartMs !== null &&
      (lastActivityMs === null || fallbackTurnStartMs > lastActivityMs + 200)
    );
    if (isFreshLocalDispatch) {
      turnStartMs = fallbackTurnStartMs;
      turnExecutionId = null;
      turnStartStepIndex = null;
      turnSteps = [];
      turnStepGlobalIndices = [];
      lastActivityMs = null;
    } else if (turnStartMs === null && fallbackTurnStartMs !== null) {
      turnStartMs = fallbackTurnStartMs;
    }

    const tailGm = generatorMetadata.length ? generatorMetadata[generatorMetadata.length - 1] : null;
    const tailGmStreaming = Boolean(
      !isFreshLocalDispatch &&
      tailGm &&
      (tailGm.isStreaming === true || tailGm.status === 'streaming')
    );

    let isRunning = false;
    if (cascadeStatus === 'CASCADE_RUN_STATUS_RUNNING') {
      isRunning = true;
    } else if (cascadeStatus !== null) {
      isRunning = isFreshLocalDispatch;
    } else {
      isRunning = Boolean(isFreshLocalDispatch || hasInFlightStep || tailGmStreaming);
    }

    let turnGms = [];
    if (!isFreshLocalDispatch) {
      if (turnStartStepIndex !== null) {
        turnGms = generatorMetadata.filter(g => {
          if (!g) return false;
          const idxs = getGmStepIndices(g);
          if (idxs.length > 0) {
            return idxs.some(idx => idx >= turnStartStepIndex);
          }
          return Boolean(turnExecutionId && String(g.executionId || '').trim() === turnExecutionId);
        });
      } else if (turnExecutionId) {
        turnGms = generatorMetadata.filter(g => g && String(g.executionId || '').trim() === turnExecutionId);
      } else if (steps.length === 0 && tailGm) {
        turnGms = [tailGm];
      }
    }

    let ttftSec = 0;
    let latestTtftSec = null;
    let streamingSec = 0;
    let llmDurationSec = 0;
    let outputTokens = 0;
    let thinkingTokens = 0;
    let responseTokens = 0;
    let maxSettledGmStepIdx = -1;
    const settledGmStepSet = new Set();
    for (const g of turnGms) {
      const cm = g?.chatModel || {};
      const lastRetry = (cm.retryInfos || []).at(-1);
      const usage = lastRetry ? lastRetry.usage : cm.usage;
      const tSec = parseDurationSec(cm.timeToFirstToken);
      const sSec = parseDurationSec(cm.streamingDuration);
      if (tSec !== null) {
        ttftSec += tSec;
        latestTtftSec = tSec;
        for (const idx of getGmStepIndices(g)) {
          settledGmStepSet.add(idx);
          if (idx > maxSettledGmStepIdx) maxSettledGmStepIdx = idx;
        }
      }
      if (sSec !== null) streamingSec += sSec;
      if (tSec !== null || sSec !== null) llmDurationSec += (tSec || 0) + (sSec || 0);
      const out = number(usage?.outputTokens) || 0;
      const think = number(usage?.thinkingOutputTokens) || 0;
      const resp = number(usage?.responseOutputTokens);
      outputTokens += out;
      thinkingTokens += think;
      responseTokens += resp !== null ? resp : Math.max(0, out - think);
    }

    const toolIntervals = [];
    const completedToolIntervals = [];
    let activeToolStartMs = null;
    let activeToolName = null;
    let isWaitingApproval = Boolean(
      cascadeStatus && /WAITING_FOR_USER|WAITING_APPROVAL|AWAITING_APPROVAL|PENDING_APPROVAL/i.test(cascadeStatus)
    );
    let approvalWaitStartMs = null;
    let toolCallCount = 0;
    for (const s of turnSteps) {
      const m = s?.metadata || {};
      const transitions = Array.isArray(m.internalMetadata?.statusTransitions) ? m.internalMetadata.statusTransitions : [];
      const lastTrStatus = transitions.length ? String(transitions[transitions.length - 1]?.updatedStatus || '') : String(s.status || '');
      if (
        !m.completedAt
        && (
          s.waitingForUser === true
          || m.waitingForUser === true
          || /WAITING_FOR_USER|WAITING_APPROVAL|AWAITING_APPROVAL|PENDING_APPROVAL/i.test(lastTrStatus)
        )
      ) {
        isWaitingApproval = true;
        const apMs = parseTimestampMs(transitions[transitions.length - 1]?.timestamp ?? m.createdAt);
        if (apMs !== null && (approvalWaitStartMs === null || apMs < approvalWaitStartMs)) {
          approvalWaitStartMs = apMs;
        }
      }
      const runningTr = transitions.find(tr => /RUNNING/i.test(String(tr?.updatedStatus || '')) && tr?.timestamp);
      const doneTr = [...transitions].reverse().find(tr => /DONE|COMPLETED|ERROR|CANCELED|FAILED/i.test(String(tr?.updatedStatus || '')) && tr?.timestamp);
      const isToolStep = Boolean(m.toolCall) || (!s.userInput && !s.plannerResponse && !s.checkpoint && !s.errorMessage && (m.startedAt || runningTr || m.toolSource));
      if (!isToolStep) continue;
      toolCallCount++;
      const isTerminal = Boolean(m.completedAt || doneTr) || /DONE|COMPLETED|ERROR|CANCELED|FAILED/i.test(lastTrStatus);
      const isQueuedOnly = !isTerminal && !m.startedAt && !runningTr && /GENERATING|PENDING/i.test(lastTrStatus);
      const stMs = isQueuedOnly
        ? null
        : (
          parseTimestampMs(m.startedAt) ??
          parseTimestampMs(runningTr?.timestamp) ??
          (isTerminal ? parseTimestampMs(m.finishedGeneratingAt ?? m.viewableAt ?? m.createdAt) : null)
        );
      const completedMs = parseTimestampMs(m.completedAt) ?? parseTimestampMs(doneTr?.timestamp);
      if (stMs !== null) {
        if (completedMs !== null && completedMs > stMs) {
          completedToolIntervals.push([stMs, completedMs]);
          toolIntervals.push([stMs, completedMs]);
        } else if (completedMs === null && isRunning && !isTerminal) {
          if (activeToolStartMs === null || stMs < activeToolStartMs) {
            activeToolStartMs = stMs;
            const rawTool = m.toolCall?.name || m.toolName || m.toolSource || '';
            if (typeof rawTool === 'string' && rawTool.trim()) activeToolName = rawTool.trim();
          }
          if (nowMs > stMs) {
            toolIntervals.push([stMs, nowMs]);
          }
        }
      }
    }
    const activeToolElapsedSec = (activeToolStartMs !== null && nowMs >= activeToolStartMs)
      ? Number(((nowMs - activeToolStartMs) / 1000).toFixed(2))
      : null;
    const approvalWaitSec = (isWaitingApproval && approvalWaitStartMs !== null && nowMs >= approvalWaitStartMs)
      ? Number(((nowMs - approvalWaitStartMs) / 1000).toFixed(2))
      : null;
    const completedToolWallSec = mergeTimeIntervals(completedToolIntervals);
    const rawToolWallSec = mergeTimeIntervals(toolIntervals);

    let inFlightTtftAnchorMs = null;
    if (isRunning && activeToolStartMs === null && !tailGmStreaming) {
      if (turnSteps.length === 0) {
        inFlightTtftAnchorMs = turnStartMs;
      } else {
        const lastIdx = turnSteps.length - 1;
        const lastStep = turnSteps[lastIdx];
        const lastGlobalIdx = turnStepGlobalIndices[lastIdx];
        const lm = lastStep?.metadata || {};
        if (lastStep?.plannerResponse) {
          if (!lm.viewableAt && !lm.finishedGeneratingAt && !lm.completedAt && !settledGmStepSet.has(lastGlobalIdx)) {
            inFlightTtftAnchorMs = parseTimestampMs(lm.createdAt) ?? lastActivityMs ?? turnStartMs;
          }
        } else if (lastStep?.userInput) {
          if (turnGms.length === 0) {
            inFlightTtftAnchorMs = parseTimestampMs(lm.createdAt) ?? turnStartMs;
          }
        } else if (lm.completedAt && maxSettledGmStepIdx >= 0 && lastGlobalIdx > maxSettledGmStepIdx) {
          inFlightTtftAnchorMs = parseTimestampMs(lm.completedAt) ?? lastActivityMs;
        }
      }
    }
    const inFlightTtftSec = (inFlightTtftAnchorMs !== null && nowMs >= inFlightTtftAnchorMs)
      ? Number(((nowMs - inFlightTtftAnchorMs) / 1000).toFixed(2))
      : null;

    const minPhysicalWallSec = llmDurationSec + rawToolWallSec;
    let wallDurationSec = null;
    let hasAuthoritativeWallClock = false;
    if (turnStartMs !== null) {
      if (isRunning) {
        wallDurationSec = Math.max(minPhysicalWallSec, Math.max(0, (nowMs - turnStartMs) / 1000));
        hasAuthoritativeWallClock = true;
      } else if (lastActivityMs !== null && lastActivityMs >= turnStartMs) {
        wallDurationSec = Math.max(minPhysicalWallSec, (lastActivityMs - turnStartMs) / 1000);
        hasAuthoritativeWallClock = true;
      }
    }
    if (wallDurationSec === null && minPhysicalWallSec > 0) {
      wallDurationSec = minPhysicalWallSec;
    }

    const nonLlmSec = wallDurationSec !== null ? Math.max(0, wallDurationSec - llmDurationSec) : 0;
    const toolWallSec = Math.min(rawToolWallSec, nonLlmSec > 0 ? nonLlmSec : rawToolWallSec);
    const scheduleGapSec = Math.max(0, nonLlmSec - toolWallSec);
    const endToEndTps = (outputTokens > 0 && wallDurationSec && wallDurationSec > 0)
      ? Number((outputTokens / wallDurationSec).toFixed(1))
      : null;

    return {
      executionId: turnExecutionId || null,
      turnStartStepIndex,
      isRunning,
      hasAuthoritativeWallClock,
      turnStartMs,
      lastActivityMs,
      activeToolStartMs,
      activeToolName,
      activeToolElapsedSec,
      isWaitingApproval,
      approvalWaitSec,
      completedToolWallSec: Number(completedToolWallSec.toFixed(2)),
      inFlightTtftAnchorMs,
      inFlightTtftSec,
      llmCalls: turnGms.length,
      toolCalls: toolCallCount,
      wallDurationSec: wallDurationSec !== null ? Number(wallDurationSec.toFixed(2)) : null,
      llmDurationSec: Number(llmDurationSec.toFixed(2)),
      ttftSec: Number(ttftSec.toFixed(2)),
      latestTtftSec: latestTtftSec !== null ? Number(latestTtftSec.toFixed(2)) : null,
      streamingSec: Number(streamingSec.toFixed(2)),
      toolWallSec: Number(toolWallSec.toFixed(2)),
      nonLlmSec: Number(nonLlmSec.toFixed(2)),
      scheduleGapSec: Number(scheduleGapSec.toFixed(2)),
      outputTokens,
      thinkingTokens,
      responseTokens,
      endToEndTps
    };
  }

  function mergePricingCatalogs(...catalogs) {
    const merged = Object.create(null);
    for (const cat of catalogs) {
      if (!cat || typeof cat !== 'object') continue;
      const map = (cat.models && typeof cat.models === 'object') ? cat.models : cat;
      for (const [rawKey, rawRules] of Object.entries(map)) {
        const key = sanitizeDynamicCatalogKey(rawKey);
        if (!key) continue;
        const rules = normalizePricingRuleList(rawRules);
        if (!rules.length) continue;
        if (!merged[key]) {
          merged[key] = rules;
        } else {
          // 若主源缺 cache_read / cache_write 或缺 200K 阶梯而备源更完整，则定向补齐
          const existing = merged[key];
          if (existing.length === 1 && rules.length > 1 && existing[0].inputPerMillion === rules[0].inputPerMillion) {
            merged[key] = rules;
          } else {
            merged[key] = existing.map((er, idx) => {
              const fb = rules[idx] || rules[0];
              if (!fb) return er;
              const copy = { ...er };
              if (copy._cacheMissing && !fb._cacheMissing) {
                copy.cacheReadPerMillion = fb.cacheReadPerMillion;
                delete copy._cacheMissing;
              }
              if (copy.cacheWritePerMillion == null && fb.cacheWritePerMillion != null) {
                copy.cacheWritePerMillion = fb.cacheWritePerMillion;
              }
              if (copy.cacheWrite1hPerMillion == null && fb.cacheWrite1hPerMillion != null) {
                copy.cacheWrite1hPerMillion = fb.cacheWrite1hPerMillion;
              }
              return copy;
            });
          }
        }
      }
    }
    // 为带 8 位发布日期后缀的模型自动生成无日期别名（如 claude-sonnet-5-5-20261115 -> claude-sonnet-5-5，最新日期优先）
    const datelessBestDate = Object.create(null);
    for (const key of Object.keys(merged)) {
      const m = key.match(/^(.+)-(\d{8})$/);
      if (!m) continue;
      const baseKey = m[1];
      const dateStamp = m[2];
      if (merged[baseKey] && !datelessBestDate[baseKey]) continue;
      if (!datelessBestDate[baseKey] || dateStamp > datelessBestDate[baseKey]) {
        datelessBestDate[baseKey] = dateStamp;
        merged[baseKey] = merged[key].map(r => ({ ...r }));
      }
    }
    // 清理内部临时标记
    const clean = Object.create(null);
    for (const [k, list] of Object.entries(merged)) {
      clean[k] = list.map((r) => {
        const { _cacheMissing, ...rest } = r;
        return rest;
      });
    }
    return clean;
  }

  function setDynamicPricingCatalog(catalog) {
    const next = Object.create(null);
    let count = 0;
    const rawModels = catalog && typeof catalog === 'object'
      ? (catalog.models && typeof catalog.models === 'object' ? catalog.models : (!Array.isArray(catalog) && !catalog.updatedAt && !catalog.sources ? catalog : {}))
      : {};
    for (const [rawKey, rawRules] of Object.entries(rawModels)) {
      const key = sanitizeDynamicCatalogKey(rawKey);
      if (!key) continue;
      const rules = normalizePricingRuleList(rawRules).map(({ _cacheMissing, ...rest }) => rest);
      if (!rules.length) continue;
      next[key] = rules;
      count++;
    }
    DYNAMIC_PRICING_TABLE = next;
    DYNAMIC_PRICING_META = {
      updatedAt: catalog?.updatedAt || null,
      fetchedAtMs: Number(catalog?.fetchedAtMs) || 0,
      sources: Array.isArray(catalog?.sources) ? catalog.sources.filter(Boolean).map(String) : [],
      modelCount: count,
      customCount: Object.keys(CUSTOM_PRICING_TABLE).length
    };
    if (typeof clearDailyCostCache === 'function') clearDailyCostCache();
    return { ...DYNAMIC_PRICING_META };
  }

  function setCustomPricingCatalog(customMap) {
    const next = Object.create(null);
    let count = 0;
    const rawModels = customMap && typeof customMap === 'object'
      ? (customMap.models && typeof customMap.models === 'object' ? customMap.models : customMap)
      : {};
    for (const [rawKey, rawRules] of Object.entries(rawModels)) {
      const key = sanitizeDynamicCatalogKey(rawKey);
      if (!key) continue;
      const rules = normalizePricingRuleList(rawRules).map(({ _cacheMissing, ...rest }) => rest);
      if (!rules.length) continue;
      next[key] = rules;
      count++;
    }
    CUSTOM_PRICING_TABLE = next;
    DYNAMIC_PRICING_META.customCount = count;
    if (typeof clearDailyCostCache === 'function') clearDailyCostCache();
    return count;
  }

  function getDynamicPricingCatalog() {
    const models = {};
    for (const [k, v] of Object.entries(DYNAMIC_PRICING_TABLE)) {
      models[k] = v.map(r => ({ ...r }));
    }
    const customModels = {};
    for (const [k, v] of Object.entries(CUSTOM_PRICING_TABLE)) {
      customModels[k] = v.map(r => ({ ...r }));
    }
    return {
      ...DYNAMIC_PRICING_META,
      models,
      customModels
    };
  }

  function lookupDynamicModelKey(raw) {
    const hasCustom = Object.keys(CUSTOM_PRICING_TABLE).length > 0;
    const hasDynamic = Object.keys(DYNAMIC_PRICING_TABLE).length > 0;
    if (!hasCustom && !hasDynamic) return null;
    // 若入参是运行时自动学习到的新占位符 ID，先展开为真实模型名/ID 再查动态目录
    let expandedRaw = raw;
    if (typeof raw === 'string' && /^(?:model_)?placeholder[_-]?m\d+$/i.test(raw.trim())) {
      for (const lk of buildLookupKeysForModel(raw)) {
        const dyn = DYNAMIC_MODEL_ALIAS_LABELS[lk];
        if (dyn && (dyn.modelId || dyn.label)) {
          const mid = String(dyn.modelId || '').trim();
          const lbl = String(dyn.label || '').trim();
          expandedRaw = (mid && !/^gemini-pro-orchestrator$/i.test(mid)) ? mid : (lbl || mid);
          break;
        }
      }
    }
    const base = sanitizeDynamicCatalogKey(expandedRaw);
    if (!base) return null;
    const candidates = [base];
    const pushUnique = (v) => { if (v && !candidates.includes(v)) candidates.push(v); };
    // 尝试点号与连字符互换（如 claude-sonnet-4.6 <-> claude-sonnet-4-6）
    if (base.includes('.')) pushUnique(base.replace(/\./g, '-'));
    if (/(?:^|-)(\d+)-(\d+)(?=-|$)/.test(base)) pushUnique(base.replace(/(\d+)-(\d+)/g, '$1.$2'));
    // 尝试剥离尾部档位词、实验后缀或 8 位日期后缀 / -latest / -preview（绝不剥离独立补丁版本号如 -5-5-1）
    for (const c of [...candidates]) {
      const strippedTier = c.replace(/-(?:low|medium|high|xhigh|minimal|thinking|eap|trial|disabled|tiered|sonar|cyber|permissive)$/i, '');
      pushUnique(strippedTier);
      pushUnique(strippedTier.replace(/-(?:low|medium|high|xhigh|minimal|thinking|eap|trial|disabled|tiered|sonar|cyber|permissive)$/i, ''));
      pushUnique(c.replace(/-\d{8}$/, ''));
      pushUnique(c.replace(/-(?:latest|preview)$/i, ''));
    }
    // 兼容命名代际省略/补全（如 gemini-4-helium <-> gemini-helium、gemini-neon <-> gemini-4-neon）
    for (const c of [...candidates]) {
      const mNoGen = c.match(/^gemini-(?:\d+(?:\.\d+)?)-([a-z][a-z0-9-]+)$/);
      if (mNoGen) pushUnique(`gemini-${mNoGen[1]}`);
      const mBareGem = c.match(/^gemini-([a-z][a-z-]+)$/);
      if (mBareGem) pushUnique(`gemini-4-${mBareGem[1]}`);
    }
    for (const cand of candidates) {
      if (CUSTOM_PRICING_TABLE[cand]) return cand;
    }
    for (const cand of candidates) {
      if (DYNAMIC_PRICING_TABLE[cand]) return cand;
    }
    return null;
  }

  function getTodayLocalDateStr() {
    return formatLocalDateStr(new Date());
  }

  function getEffectivePricingRules(modelKey, reqDate = null) {
    if (!modelKey) return null;
    if (CUSTOM_PRICING_TABLE[modelKey]) return CUSTOM_PRICING_TABLE[modelKey];
    const builtinRules = GEMINI_PRICING_TABLE[modelKey] || null;
    const dynamicRules = DYNAMIC_PRICING_TABLE[modelKey] || null;
    const effDate = (typeof reqDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(reqDate))
      ? reqDate.slice(0, 10)
      : getTodayLocalDateStr();

    const builtinMatched = (builtinRules && builtinRules.length)
      ? builtinRules.filter((r) => {
        if (!r) return false;
        if (r.effectiveTo && effDate > r.effectiveTo) return false;
        if (r.effectiveFrom && effDate < r.effectiveFrom) return false;
        return true;
      })
      : [];

    // 历史优惠分段（如 Carbon 2026-11-30 前 $2/$10、3.8 Flash 2026-12-31 前 $0.75/$3.75）优先保留内置分段价，不被现行单点在线价倒灌覆盖
    if (builtinMatched.length) {
      const promoMatches = builtinMatched.filter((r) => Boolean(r.isPromoSegment && r.effectiveTo));
      if (promoMatches.length) return promoMatches;
    }

    // 现行日期：在线同步目录 (models.dev / LiteLLM) 优先于内置静态价；
    // 但若在线目录为无日期区间的单点快照且跨越了内置已知调价边界（同步日早于新分段生效日，或同步日晚于历史分段截止日），优先采用内置对应日期分段防错价
    if (dynamicRules && dynamicRules.length) {
      if (!builtinRules || !builtinRules.length) return dynamicRules;
      const dynamicHasDateBounds = dynamicRules.some((r) => r && (r.effectiveFrom || r.effectiveTo));
      if (!dynamicHasDateBounds && builtinMatched.length) {
        let syncDate = null;
        if (DYNAMIC_PRICING_META?.fetchedAtMs > 0) {
          syncDate = formatLocalDateStr(new Date(DYNAMIC_PRICING_META.fetchedAtMs));
        } else if (typeof DYNAMIC_PRICING_META?.updatedAt === 'string' && DYNAMIC_PRICING_META.updatedAt.trim()) {
          const dt = new Date(DYNAMIC_PRICING_META.updatedAt);
          if (!Number.isNaN(dt.getTime())) syncDate = formatLocalDateStr(dt);
          else if (/^\d{4}-\d{2}-\d{2}/.test(DYNAMIC_PRICING_META.updatedAt)) syncDate = DYNAMIC_PRICING_META.updatedAt.slice(0, 10);
        }
        const catalogDate = syncDate || getTodayLocalDateStr();
        const crossesFutureTransition = builtinMatched.every((r) => Boolean(r.effectiveFrom && catalogDate < r.effectiveFrom));
        const crossesPastTransition = builtinMatched.every((r) => Boolean(r.effectiveTo && catalogDate > r.effectiveTo));
        if (crossesFutureTransition || crossesPastTransition) {
          return builtinMatched;
        }
      }
      const builtinActive = builtinMatched[0] || builtinRules[0];
      return dynamicRules.map((dr) => {
        const copy = { ...dr };
        if ((copy.cacheReadPerMillion == null || copy.cacheReadPerMillion === 0) && builtinActive?.cacheReadPerMillion > 0 && copy.inputPerMillion === builtinActive.inputPerMillion) {
          copy.cacheReadPerMillion = builtinActive.cacheReadPerMillion;
        }
        if (copy.cacheWritePerMillion == null && builtinActive?.cacheWritePerMillion != null && copy.inputPerMillion === builtinActive.inputPerMillion) {
          copy.cacheWritePerMillion = builtinActive.cacheWritePerMillion;
        }
        if (copy.cacheWrite1hPerMillion == null && builtinActive?.cacheWrite1hPerMillion != null && copy.inputPerMillion === builtinActive.inputPerMillion) {
          copy.cacheWrite1hPerMillion = builtinActive.cacheWrite1hPerMillion;
        }
        return copy;
      });
    }

    return builtinRules;
  }


  function extractModelString(req) {
    if (!req) return '';
    if (typeof req === 'string') return req;
    const cm = req.chatModel;
    const lbl = cm?.modelDisplayName || req.modelLabel || req.modelDisplayName || '';
    const exactId = req.modelExactId || cm?.modelId || req.modelId || '';
    const mRaw = cm?.responseModel || cm?.model || req.responseModel || req.model || req.chatModel || '';
    if (typeof lbl === 'string' && lbl.trim() && !/^model_placeholder_/i.test(lbl.trim()) && !/^placeholder[-_]/i.test(lbl.trim())) {
      return lbl.trim();
    }
    if (
      typeof mRaw === 'string' &&
      mRaw.trim().toLowerCase() === 'gemini-pro-orchestrator' &&
      typeof exactId === 'string' &&
      exactId.trim()
    ) {
      return exactId.trim();
    }
    return mRaw || exactId || '';
  }

  function normalizeModelId(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let effectiveRaw = raw.trim();
    // 若为运行时自动发现的新占位符 ID，先展开为真实 modelId / label
    if (/^(?:model_)?placeholder[_-]?m\d+$/i.test(effectiveRaw)) {
      for (const lk of buildLookupKeysForModel(effectiveRaw)) {
        const dyn = DYNAMIC_MODEL_ALIAS_LABELS[lk];
        if (dyn && (dyn.modelId || dyn.label)) {
          const mid = String(dyn.modelId || '').trim();
          const lbl = String(dyn.label || '').trim();
          effectiveRaw = (mid && !/^gemini-pro-orchestrator$/i.test(mid)) ? mid : (lbl || mid);
          break;
        }
      }
    }
    const str = effectiveRaw.toLowerCase();
    // 优先命中自定义覆写表中的精确模型名
    const customHit = Object.keys(CUSTOM_PRICING_TABLE).length > 0 ? (() => {
      const cleaned = sanitizeDynamicCatalogKey(effectiveRaw);
      return cleaned && CUSTOM_PRICING_TABLE[cleaned] ? cleaned : null;
    })() : null;
    if (customHit) return customHit;
    if (str.includes('3.8-flash') || str.includes('3.8 flash') || str.includes('flash-n') || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:318|319|320|322)(?=$|[^a-z0-9])/.test(str)) return 'gemini-3.8-flash';
    if (str.includes('helium') || /\bgemini[-_ ]?(?:4[-_ ]?)?he\b/.test(str) || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:556|557|558|559)(?=$|[^a-z0-9])/.test(str)) return 'gemini-helium';
    if (str.includes('4-hydrogen') || str.includes('4 hydrogen') || str.includes('hydrogen') || str.includes('worker-agy') || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:525|526|527|528|530|531|578|669)(?=$|[^a-z0-9])/.test(str)) return 'gemini-4-hydrogen';
    if (str.includes('4-neon') || str.includes('4 neon') || /\bneon\b/.test(str) || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:532|533|534|535|536|537)(?=$|[^a-z0-9])/.test(str)) return 'gemini-4-neon';
    // 注：2.32.1 客户端已将裸 gemini-pro-orchestrator 明确归为 Orchestrator (Argon)，而 M667/M670/carbon 归为 gemini-4-carbon；未知 orchestrator 后缀保持未计价
    if (str.includes('4-carbon') || str.includes('4 carbon') || str.includes('carbon') || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:427|437|438|667|670)(?=$|[^a-z0-9])/.test(str)) return 'gemini-4-carbon';
    if (str.includes('4-argon') || str.includes('4 argon') || str.includes('argon') || /\bgemini-pro-orchestrator(?:-(?:argon|g1(?:-pro)?))?$/.test(str) || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:417|418|419|421|668|681)(?=$|[^a-z0-9])/.test(str)) return 'gemini-4-argon';
    if (str.includes('3.1-pro') || str.includes('3.1 pro')) return 'gemini-3.1-pro-preview';
    if (str.includes('3.5-flash-lite') || str.includes('3.5 flash-lite') || str.includes('flash-lite')) return 'gemini-3.5-flash-lite';
    if (str.includes('2.5-pro') || str.includes('2.5 pro')) return 'gemini-2.5-pro';
    if (/(?:opus[-_ ]5[._-]5(?![0-9]|\.[0-9]|[-_](?!20\d{6}(?![0-9]))[0-9])|5[._-]5(?![0-9]|\.[0-9]|[-_](?!20\d{6}(?![0-9]))[0-9])[-_ ]opus)/.test(str) || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:400|401|402|538)(?=$|[^a-z0-9])/.test(str)) return 'claude-opus-5-5';
    if (/(?:sonnet[-_ ]5[._-]5(?![0-9]|\.[0-9]|[-_](?!20\d{6}(?![0-9]))[0-9])|5[._-]5(?![0-9]|\.[0-9]|[-_](?!20\d{6}(?![0-9]))[0-9])[-_ ]sonnet)/.test(str) || /(?:^|[^a-z0-9])(?:(?:model_)?placeholder[_-]?)?m(?:403|404|405|539)(?=$|[^a-z0-9])/.test(str)) return 'claude-sonnet-5-5';
    if (/(?:haiku[-_ ]5[._-]5(?![0-9]|\.[0-9]|[-_](?!20\d{6}(?![0-9]))[0-9])|5[._-]5(?![0-9]|\.[0-9]|[-_](?!20\d{6}(?![0-9]))[0-9])[-_ ]haiku)/.test(str)) return 'claude-haiku-5-5';
    return lookupDynamicModelKey(effectiveRaw);
  }

  /**
   * 未来新模型自动同档/代际匹配兜底（在线价目 models.dev/LiteLLM 尚未收录首发新模型时使用）：
   * - 优先依据宿主 noticeText 自动解析出的血缘链（如 "precursor to Helium" / "offload to X"）
   * - 其次按元素/家族同档规则自动对齐：如 He/Helium/Lithium ↔ Hydrogen、Neon ↔ Argon / Krypton / Xenon、Carbon ↔ Ultra
   */
  const PEER_FAMILY_EQUIVALENCE = {
    // 轻量高速 / 执行器同档（对标 Hydrogen / Helium: $1.50 / $7.50 / $0.075）
    helium: 'gemini-helium',
    he: 'gemini-helium',
    hydrogen: 'gemini-4-hydrogen',
    lithium: 'gemini-helium',
    beryllium: 'gemini-helium',
    boron: 'gemini-helium',
    // 主力规划 / 推理同档（对标 Neon ↔ Argon: $3.00 / $15.00 / $0.15）
    neon: 'gemini-4-neon',
    ne: 'gemini-4-neon',
    argon: 'gemini-4-argon',
    ar: 'gemini-4-argon',
    krypton: 'gemini-4-neon',
    kr: 'gemini-4-neon',
    xenon: 'gemini-4-neon',
    xe: 'gemini-4-neon',
    radon: 'gemini-4-neon',
    nitrogen: 'gemini-4-neon',
    oxygen: 'gemini-4-neon',
    silicon: 'gemini-4-neon',
    // 超重型思考同档（对标 Carbon: $4.00 / $20.00 / $0.20）
    carbon: 'gemini-4-carbon',
    diamond: 'gemini-4-carbon',
    titanium: 'gemini-4-carbon'
  };

  function inferModelPeerFallback(raw) {
    if (!raw || typeof raw !== 'string') return null;
    let effectiveRaw = raw.trim();
    if (/^(?:model_)?placeholder[_-]?m\d+$/i.test(effectiveRaw)) {
      for (const lk of buildLookupKeysForModel(effectiveRaw)) {
        const dyn = DYNAMIC_MODEL_ALIAS_LABELS[lk];
        if (dyn && (dyn.modelId || dyn.label)) {
          const mid = String(dyn.modelId || '').trim();
          const lbl = String(dyn.label || '').trim();
          effectiveRaw = (mid && !/^gemini-pro-orchestrator$/i.test(mid)) ? mid : (lbl || mid);
          break;
        }
      }
    }
    const str = effectiveRaw.toLowerCase();
    if (!str || /^unknown$|^unattributed$/i.test(str)) return null;

    // 1. 先查从宿主 noticeText 自动学到的血缘链（最多追溯 3 跳）
    const codename = extractCodenameSlug(effectiveRaw);
    if (codename && DYNAMIC_MODEL_LINEAGE[codename]) {
      let cur = codename;
      for (let hop = 0; hop < 3; hop++) {
        const info = DYNAMIC_MODEL_LINEAGE[cur];
        if (!info) break;
        if (info.precursor) {
          const direct = normalizeModelId(info.precursor) || PEER_FAMILY_EQUIVALENCE[info.precursor];
          if (direct) return direct;
          cur = info.precursor;
        } else if (info.role === 'fast') {
          return 'gemini-helium';
        } else {
          break;
        }
      }
    }

    // 2. 查元素/同档映射表（仅限非显式第三方厂商模型，防止 gpt-carbon / qwen-neon / deepseek-argon 误套 Gemini 费率）
    const isExplicitThirdParty = /\b(?:openai|gpt|deepseek|qwen|mistral|llama|grok|xai|claude|anthropic|moonshot|kimi|glm|zhipu|minimax|cohere|command)\b/i.test(str);
    if (!isExplicitThirdParty) {
      if (codename && PEER_FAMILY_EQUIVALENCE[codename]) {
        return PEER_FAMILY_EQUIVALENCE[codename];
      }
      for (const [token, peerKey] of Object.entries(PEER_FAMILY_EQUIVALENCE)) {
        if (token.length <= 2) {
          if (new RegExp(`\\bgemini[-_ ]?(?:\\d+[-_ ]?)?${token}\\b`).test(str)) return peerKey;
        } else if (new RegExp(`\\b${token}\\b`).test(str)) {
          return peerKey;
        }
      }
    }

    // 3. 通用家族后缀启发式兜底
    if (str.includes('gemini')) {
      if (str.includes('flash-lite') || str.includes('flash lite') || str.includes('nano')) return 'gemini-3.5-flash-lite';
      if (str.includes('flash') || str.includes('worker') || str.includes('mini') || str.includes('fast')) return 'gemini-3.8-flash';
      if (str.includes('ultra') || str.includes('deep')) return 'gemini-4-carbon';
      return 'gemini-4-neon';
    }
    if (str.includes('claude')) {
      if (str.includes('opus')) return 'claude-opus-5-5';
      if (str.includes('haiku')) return 'claude-haiku-5-5';
      return 'claude-sonnet-5-5';
    }
    return null;
  }

  /**
   * 根据宿主实时模型清单 + groupedModels + 自动学到的血缘关系，自动选出当前账号最新一代各定位模型（轻量执行器 / 主力 / 重型模型），
   * 供诊断与模型家族归属自动跟着新模型升级（如 Hydrogen -> Helium -> 未来继任者、Argon -> Neon -> 未来继任者）。
   */
  function resolveAutoRouteRoles(cascadeModelConfigs = [], calls = [], groupedModels = null) {
    const configs = [];
    if (Array.isArray(cascadeModelConfigs)) {
      for (const c of cascadeModelConfigs) {
        if (c && typeof c === 'object') configs.push(c);
      }
    }
    if (groupedModels && typeof groupedModels === 'object') {
      for (const bm of (Array.isArray(groupedModels.baseModels) ? groupedModels.baseModels : [])) {
        for (const v of (Array.isArray(bm?.variants) ? bm.variants : [])) {
          if (v && typeof v === 'object') configs.push(v);
        }
      }
      for (const pr of (Array.isArray(groupedModels.orchestrator?.presets) ? groupedModels.orchestrator.presets : [])) {
        if (pr && typeof pr === 'object') configs.push(pr);
      }
    }
    if (configs.length > 0) {
      registerDynamicModelAliases(configs, null);
    }
    const availableConfigs = configs.filter(c => c && !c.unavailable && !/disabled$/i.test(String(c.modelId || '')));
    const recentCallModels = (Array.isArray(calls) ? calls : [])
      .map(c => String(c?.attributedModelLabel || c?.modelLabel || c?.model || c?.modelExactId || '').trim())
      .filter(Boolean);

    const hasModelHint = (re) => (
      availableConfigs.some(c => re.test(`${c.label || ''} ${c.modelId || ''} ${c.modelOrAlias?.model || ''} ${c.alias || ''}`)) ||
      recentCallModels.some(m => re.test(m))
    );
    const isSlugAvailable = (slug) => {
      if (!slug || !availableConfigs.length) return false;
      const re = new RegExp(`\\b${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      return availableConfigs.some(c => re.test(`${c.label || ''} ${c.modelId || ''} ${c.modelOrAlias?.model || ''} ${c.alias || ''}`));
    };
    const titleCase = (slug) => slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : '';
    const pickBestLineageEntry = (entries) => {
      if (!entries.length) return null;
      const sorted = entries.slice().sort((a, b) => {
        const avA = isSlugAvailable(a[0]) ? 1 : 0;
        const avB = isSlugAvailable(b[0]) ? 1 : 0;
        if (avA !== avB) return avB - avA;
        return (Number(b[1]?.updatedAt) || 0) - (Number(a[1]?.updatedAt) || 0);
      });
      return sorted[0];
    };
    const findLatestSuccessor = (seedSlugs) => {
      let current = null;
      const visited = new Set();
      for (const seed of seedSlugs) {
        let cur = seed;
        for (let hop = 0; hop < 4; hop++) {
          if (visited.has(cur)) break;
          visited.add(cur);
          const nextMatches = Object.entries(DYNAMIC_MODEL_LINEAGE).filter(([k, v]) => v && v.precursor === cur && !visited.has(k));
          const bestNext = pickBestLineageEntry(nextMatches);
          if (bestNext) {
            cur = bestNext[0];
            current = cur;
          } else {
            break;
          }
        }
      }
      return current;
    };

    // 1. 自动寻找最新轻量/执行器模型（优先查宿主当前可用且最新的 Orchestrator offload 执行器 -> 最新血缘继任者 -> Helium -> 仅在宿主明示无 Helium 只有 Hydrogen 时回退 Hydrogen）
    let fastKey = 'gemini-helium';
    let fastLabel = 'Helium';
    let fastMatchRe = /helium|hydrogen|worker/i;
    const dynamicExecEntries = Object.entries(DYNAMIC_MODEL_LINEAGE).filter(([, v]) => v && v.isOrchestratorExecutor);
    const dynamicExecEntry = pickBestLineageEntry(dynamicExecEntries);
    const dynamicFastSucc = findLatestSuccessor(['helium', 'hydrogen']);
    const chosenFastSlug = dynamicExecEntry ? dynamicExecEntry[0] : dynamicFastSucc;
    if (chosenFastSlug && chosenFastSlug !== 'hydrogen') {
      fastKey = normalizeModelId(`gemini-${chosenFastSlug}`) || inferModelPeerFallback(`gemini-${chosenFastSlug}`) || 'gemini-helium';
      fastLabel = titleCase(chosenFastSlug);
      fastMatchRe = new RegExp(`${chosenFastSlug}|helium|hydrogen|worker`, 'i');
    } else if (availableConfigs.length > 0 && !hasModelHint(/helium/i) && hasModelHint(/hydrogen/i)) {
      fastKey = 'gemini-4-hydrogen';
      fastLabel = 'Hydrogen';
      fastMatchRe = /hydrogen|worker/i;
    }

    // 2. 自动寻找最新主力模型（追随 Neon/Argon 血缘继任者 -> Neon -> 若仅含 Argon 则对齐 Argon）
    let mainKey = 'gemini-4-neon';
    let mainLabel = 'Neon';
    let mainMatchRe = /\b(?:neon|argon)\b/i;
    const dynamicMainSucc = findLatestSuccessor(['neon', 'argon']);
    if (dynamicMainSucc && dynamicMainSucc !== 'argon' && dynamicMainSucc !== 'neon') {
      mainKey = normalizeModelId(`gemini-${dynamicMainSucc}`) || inferModelPeerFallback(`gemini-${dynamicMainSucc}`) || 'gemini-4-neon';
      mainLabel = titleCase(dynamicMainSucc);
      mainMatchRe = new RegExp(`\\b(?:${dynamicMainSucc}|neon|argon)\\b`, 'i');
    } else if (availableConfigs.length > 0 && !hasModelHint(/\bneon\b/i) && hasModelHint(/\bargon\b/i)) {
      mainKey = 'gemini-4-argon';
      mainLabel = 'Argon';
      mainMatchRe = /\b(?:argon|neon)\b/i;
    }

    // 3. 自动寻找最新重型思考模型（追随 Carbon 血缘继任者 -> Carbon）
    let heavyKey = 'gemini-4-carbon';
    let heavyLabel = 'Carbon';
    const dynamicHeavySucc = findLatestSuccessor(['carbon']);
    if (dynamicHeavySucc && dynamicHeavySucc !== 'carbon') {
      heavyKey = normalizeModelId(`gemini-${dynamicHeavySucc}`) || inferModelPeerFallback(`gemini-${dynamicHeavySucc}`) || 'gemini-4-carbon';
      heavyLabel = titleCase(dynamicHeavySucc);
    }

    return {
      fastKey,
      fastLabel,
      fastMatchRe,
      mainKey,
      mainLabel,
      mainMatchRe,
      heavyKey,
      heavyLabel
    };
  }

  /**
   * 解析准确模型标识用于按模型保存上下文偏好（不做计费家族归一化）
   * 优先级：精确 ID 字段 -> cascadeModelConfigs 精确 ID 匹配 -> 仅在无准确 ID 时按唯一 label 反查 -> 规范化原始标识
   */
  function resolveStableModelId(input, cascadeModelConfigs = []) {
    let idCandidates = [];
    let labelCandidates = [];

    if (typeof input === 'string') {
      const s = input.trim();
      if (!s) return null;
      idCandidates = [s];
      labelCandidates = [s];
    } else if (input && typeof input === 'object') {
      const cm = input.chatModel || input;
      const displaySet = new Set(
        [cm.modelDisplayName, cm.label]
          .filter(v => typeof v === 'string' && v.trim())
          .map(v => v.trim())
      );
      const rawIds = [
        cm.modelId,
        cm.modelOrAlias?.model,
        cm.modelRaw,
        cm.chatStartMetadata?.model,
        cm.responseModel,
        cm.model
      ];
      const seenId = new Set();
      for (const val of rawIds) {
        if (typeof val !== 'string') continue;
        const t = val.trim();
        if (!t || seenId.has(t)) continue;
        // summarize 结果里的 model 可能是纯显示名（与 modelDisplayName 相同），此时不应挤占准确 ID
        if (val === cm.model && displaySet.has(t) && (cm.modelId || cm.modelRaw || cm.modelOrAlias?.model)) {
          continue;
        }
        seenId.add(t);
        idCandidates.push(t);
      }
      labelCandidates = Array.from(displaySet);
    }

    if (!idCandidates.length && !labelCandidates.length) return null;

    const pickConfigCanonicalId = (cfg) => {
      const alias = String(cfg?.modelOrAlias?.model || '').trim();
      const mId = String(cfg?.modelId || '').trim();
      if (alias && mId) {
        // 若同一 alias 被多个不同 modelId（如 low/high 档位）共用，则以具体 modelId 区分档位；否则优先 alias
        const sameAliasCount = cascadeModelConfigs.filter(
          x => String(x?.modelOrAlias?.model || '').trim().toLowerCase() === alias.toLowerCase()
        ).length;
        return (sameAliasCount > 1 ? mId : alias).toLowerCase();
      }
      const chosen = alias || mId || String(cfg?.label || '').trim();
      return chosen ? chosen.toLowerCase() : null;
    };

    const stripModelPrefix = (v) => String(v || '').trim().toLowerCase().replace(/^model_/, '');

    if (Array.isArray(cascadeModelConfigs) && cascadeModelConfigs.length) {
      // 1. 优先按准确 ID 精确匹配（兼容 Protobuf MODEL_ 前缀，绝不受 label 文本影响）
      for (const cand of idCandidates) {
        const candLower = cand.toLowerCase();
        const candStripped = stripModelPrefix(cand);
        const matched = cascadeModelConfigs.find((c) => {
          const mId = String(c?.modelId || '').trim().toLowerCase();
          const aliasId = String(c?.modelOrAlias?.model || '').trim().toLowerCase();
          return (
            (mId && (mId === candLower || stripModelPrefix(mId) === candStripped)) ||
            (aliasId && (aliasId === candLower || stripModelPrefix(aliasId) === candStripped))
          );
        });
        if (matched) {
          return pickConfigCanonicalId(matched);
        }
      }

      // 2. 仅当没有任何可独立识别的准确 ID 时，才允许按唯一 label 反查
      const hasDistinctId = idCandidates.some(id => !labelCandidates.includes(id));
      if (!hasDistinctId) {
        for (const lblCand of labelCandidates) {
          const lblLower = lblCand.toLowerCase();
          const labelMatches = cascadeModelConfigs.filter(
            c => String(c?.label || '').trim().toLowerCase() === lblLower
          );
          if (labelMatches.length === 1) {
            return pickConfigCanonicalId(labelMatches[0]);
          }
        }
      }
    }

    const chosen = (idCandidates[0] || labelCandidates[0] || '').trim().toLowerCase();
    return chosen || null;
  }

  // 力度档位白名单（按长度降序排列，防止 Extra High / XHigh 被部分匹配为 High/Extra）
  const EFFORT_WHITELIST = ['Extra High', 'XHigh', 'Low', 'Medium', 'High', 'Extra', 'Minimal', 'Max'];
  // 预编译档位解析正则，避免 groupModelProduct 高频调用时重复编译 RegExp
  const EFFORT_REGEX_PARTS = EFFORT_WHITELIST.map(e => e.replace(/\s+/g, '\\s+')).join('|');
  const EFFORT_PAREN_RE = new RegExp(`^(.+?)\\s*[\\(（](${EFFORT_REGEX_PARTS})[\\)）]\\s*$`, 'i');
  const EFFORT_SUFFIX_RE = new RegExp(`^(.+?)\\s+(${EFFORT_REGEX_PARTS})\\s*$`, 'i');
  const EFFORT_LABEL_ZH = {
    Low: '低（Low）',
    Medium: '中（Medium）',
    High: '高（High）',
    XHigh: '超高（XHigh）',
    Extra: '超高（Extra）',
    'Extra High': '超高（Extra High）'
  };
  const EFFORT_LABEL_TW = {
    Low: '低（Low）',
    Medium: '中（Medium）',
    High: '高（High）',
    XHigh: '超高（XHigh）',
    Extra: '超高（Extra）',
    'Extra High': '超高（Extra High）'
  };

  function normalizeEffortValue(raw) {
    if (typeof raw !== 'string') return null;
    const s = raw.trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').toLowerCase();
    if (!s) return null;
    if (s === 'x high' || s === 'xhigh') return 'XHigh';
    for (const item of EFFORT_WHITELIST) {
      if (item.toLowerCase() === s) return item;
    }
    return null;
  }

  /**
   * 拆分模型展示名与尾部重复档位括号，确保产品名与思考档位分离且不重复拼接。
   * 例如 "Gemini 4 Hydrogen (High) (High)" -> { baseLabel: "Gemini 4 Hydrogen", effort: "High" }
   */
  function splitModelDisplayAndEffort(displayText, explicitEffort = null) {
    let baseLabel = String(displayText || '').trim();
    let extractedEffort = normalizeEffortValue(explicitEffort || '');
    for (let i = 0; i < 4 && baseLabel; i++) {
      const mParen = baseLabel.match(EFFORT_PAREN_RE);
      if (mParen) {
        baseLabel = mParen[1].trim();
        if (!extractedEffort) extractedEffort = normalizeEffortValue(mParen[2]);
        continue;
      }
      const mSuffix = baseLabel.match(EFFORT_SUFFIX_RE);
      if (mSuffix) {
        baseLabel = mSuffix[1].trim();
        if (!extractedEffort) extractedEffort = normalizeEffortValue(mSuffix[2]);
        continue;
      }
      break;
    }
    return {
      baseLabel,
      effort: extractedEffort || null
    };
  }

  /**
   * 核对 MODEL_PLACEHOLDER_* 原始 ID 与客户端配置/可用模型表的可靠映射关系：
   * 分别输出 rawPlaceholderId、stableModelId、displayName 与 effort；
   * 严禁把未映射的原始占位 ID 直接冒充为已验证的实际路由模型。
   */
  function resolvePlaceholderModelInfo(rawInput, cascadeModelConfigs = [], availableModels = null) {
    const rawStr = typeof rawInput === 'string'
      ? rawInput.trim()
      : String(rawInput?.modelId || rawInput?.modelOrAlias?.model || rawInput?.modelRaw || rawInput?.model || rawInput?.modelExactId || '').trim();
    const isPlaceholder = /^model_placeholder_/i.test(rawStr);
    const configs = Array.isArray(cascadeModelConfigs) ? cascadeModelConfigs : [];
    const stripPrefix = s => String(s || '').trim().toLowerCase().replace(/^model_/, '');

    let matchedCfg = null;
    if (rawStr && configs.length) {
      const low = rawStr.toLowerCase();
      const stripped = stripPrefix(rawStr);
      matchedCfg = configs.find(c => {
        const mId = String(c?.modelId || '').trim().toLowerCase();
        const alias = String(c?.modelOrAlias?.model || '').trim().toLowerCase();
        return (mId && (mId === low || stripPrefix(mId) === stripped))
          || (alias && (alias === low || stripPrefix(alias) === stripped));
      }) || null;
    }

    let matchedAvailKey = null;
    let matchedAvailObj = null;
    if (!matchedCfg && rawStr && availableModels && typeof availableModels === 'object') {
      const low = rawStr.toLowerCase();
      const stripped = stripPrefix(rawStr);
      for (const [k, v] of Object.entries(availableModels)) {
        const vk = String(v?.model || '').trim().toLowerCase();
        if (k.toLowerCase() === low || (vk && (vk === low || stripPrefix(vk) === stripped))) {
          matchedAvailKey = k;
          matchedAvailObj = v;
          break;
        }
      }
    }

    const explicitDisplay = (rawInput && typeof rawInput === 'object')
      ? String(rawInput.modelDisplayName || rawInput.modelLabel || '').trim()
      : '';
    const rawRespModel = (rawInput && typeof rawInput === 'object')
      ? String(rawInput.responseModel || rawInput.chatStartMetadata?.model || '').trim()
      : '';

    const rawDisplay = matchedCfg?.label
      || matchedAvailObj?.displayName
      || (explicitDisplay && !/^model_placeholder_/i.test(explicitDisplay) ? explicitDisplay : '')
      || '';
    const split = splitModelDisplayAndEffort(rawDisplay, (rawInput && typeof rawInput === 'object') ? rawInput.effort : null);

    const stableFromCfg = matchedCfg?.modelId
      ? String(matchedCfg.modelId).trim().toLowerCase()
      : (matchedAvailKey ? String(matchedAvailKey).trim().toLowerCase() : null);
    const nonPlaceholderCfgId = (stableFromCfg && !/^model_placeholder_/i.test(stableFromCfg)) ? stableFromCfg : null;
    const rawStrSlug = (!isPlaceholder && rawStr && /\s/.test(rawStr) && matchedCfg?.modelId && !/^model_placeholder_/i.test(matchedCfg.modelId))
      ? matchedCfg.modelId.toLowerCase()
      : null;
    const derivedSlug = split.baseLabel
      ? `${split.baseLabel}${split.effort ? `-${split.effort}` : ''}`.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '')
      : null;
    const cleanNonPlaceholderRaw = (!isPlaceholder && rawStr && !/\s/.test(rawStr)) ? rawStr.toLowerCase() : null;
    const hasReliableMapping = Boolean(
      (matchedCfg && (matchedCfg.label || (matchedCfg.modelId && !/^model_placeholder_/i.test(matchedCfg.modelId))))
      || (matchedAvailObj && matchedAvailObj.displayName)
      || (rawDisplay && !/^model_placeholder_/i.test(rawDisplay))
      || (rawRespModel && !/^model_placeholder_/i.test(rawRespModel))
    );

    const mappingSource = matchedCfg
      ? 'cascadeModelConfigs'
      : (matchedAvailObj ? 'availableModels' : ((rawDisplay || rawRespModel) ? 'explicit_response' : (isPlaceholder ? 'unmapped_placeholder' : 'direct_id')));

    return {
      rawPlaceholderId: isPlaceholder ? rawStr : null,
      rawId: rawStr || null,
      stableModelId: nonPlaceholderCfgId || rawStrSlug || cleanNonPlaceholderRaw || (hasReliableMapping ? derivedSlug : null),
      displayName: split.baseLabel || null,
      effort: split.effort || null,
      isPlaceholder,
      isMapped: hasReliableMapping,
      isRoutedModelVerified: Boolean((rawRespModel && !/^model_placeholder_/i.test(rawRespModel)) || hasReliableMapping),
      mappingSource
    };
  }

  /**
   * 统一解析请求模型标识：支持字符串或对象入参、解析 MODEL_PLACEHOLDER_* 占位符并保留原始值以供回退对比
   */
  function resolveRequestedModelDisplay(rawRequested, cascadeModelConfigs = [], availableModels = null) {
    let rawStr = '';
    if (typeof rawRequested === 'string') {
      rawStr = rawRequested.trim();
    } else if (rawRequested && typeof rawRequested === 'object') {
      rawStr = String(
        rawRequested.model
        || rawRequested.alias
        || rawRequested.modelOrAlias?.model
        || rawRequested.modelOrAlias?.alias
        || rawRequested.choice?.value
        || rawRequested.modelId
        || ''
      ).trim();
    }
    if (!rawStr || /^unknown$/i.test(rawStr) || rawStr === 'unattributed') {
      return { text: null, rawId: null, stableId: null, effort: null, isPlaceholder: false, isResolved: false };
    }
    const phInfo = resolvePlaceholderModelInfo(rawStr, cascadeModelConfigs, availableModels);
    const low = rawStr.toLowerCase();
    const strippedLow = low.replace(/^model_/, '');
    const fbLabel = MODEL_USAGE_ID_FALLBACK_LABELS[low] || MODEL_USAGE_ID_FALLBACK_LABELS[strippedLow] || null;
    const effortText = phInfo.effort ? formatEffortLabel(phInfo.effort, 'en') : '';
    const baseDisplay = phInfo.displayName || '';
    let resolvedLabel = '';
    if (baseDisplay) {
      resolvedLabel = effortText && !baseDisplay.toLowerCase().includes(effortText.toLowerCase())
        ? `${baseDisplay} ${effortText}`
        : baseDisplay;
    } else if (fbLabel) {
      resolvedLabel = fbLabel.replace(/\s*\((High|Medium|Low|XHigh|Max|Extra High|Minimal)\)$/i, ' $1');
    } else if (phInfo.isPlaceholder && phInfo.stableModelId && !/^model_placeholder_/i.test(phInfo.stableModelId)) {
      resolvedLabel = phInfo.stableModelId;
    } else if (!phInfo.isPlaceholder && /^MODEL_/i.test(rawStr)) {
      resolvedLabel = normalizeModelId(rawStr) || rawStr;
    } else {
      resolvedLabel = rawStr;
    }
    const stableId = (phInfo.stableModelId && !/^model_placeholder_/i.test(phInfo.stableModelId))
      ? phInfo.stableModelId
      : (normalizeModelId(resolvedLabel) || normalizeModelId(rawStr) || null);
    const isResolved = Boolean(!phInfo.isPlaceholder || phInfo.isMapped || fbLabel);
    return {
      text: resolvedLabel || rawStr,
      rawId: rawStr,
      stableId,
      effort: phInfo.effort || null,
      isPlaceholder: phInfo.isPlaceholder,
      isResolved
    };
  }

  /**
   * 档位展示映射：默认/英文返回标准英文名（如 Extra High），中文面板按繁简返回对照标签
   * @param {string} effort 原始力度值
   * @param {string} [lang='en'] 语言代码（'en' | 'zh-CN' | 'zh-TW'）
   */
  function formatEffortLabel(effort, lang = 'en') {
    if (!effort) return '';
    const norm = normalizeEffortValue(effort);
    if (!norm) return String(effort);
    const l = typeof lang === 'string' ? lang.trim().toLowerCase() : 'en';
    if (l === 'zh-cn' || l === 'zh-hans' || l === 'zh') {
      return EFFORT_LABEL_ZH[norm] || norm;
    }
    if (l === 'zh-tw' || l === 'zh-hant' || l === 'tw') {
      return EFFORT_LABEL_TW[norm] || norm;
    }
    return norm;
  }

  /**
   * 按名称或准确 ID 前缀识别厂商（不使用模糊子串匹配）
   */
  function detectModelVendor(productLabel, modelId) {
    const candidates = [productLabel, modelId]
      .filter(v => typeof v === 'string' && v.trim())
      .map(v => v.trim().toLowerCase());
    for (const c of candidates) {
      if (c.startsWith('product:google:')) return 'Google';
      if (c.startsWith('product:anthropic:')) return 'Anthropic';
      if (c.startsWith('product:openai:')) return 'OpenAI';
      if (/^(?:models\/)?(?:gemini|google|gemma|imagen|veo)\b/.test(c)) return 'Google';
      if (/^(?:models\/)?(?:claude|anthropic)\b/.test(c)) return 'Anthropic';
      if (/^(?:models\/)?(?:gpt|openai|o1|o3|o4|chatgpt|codex)\b/.test(c)) return 'OpenAI';
    }
    return '其他';
  }

  /**
   * 模型产品分组纯函数：
   * 将同一产品的不同力度档位归为同一个 productKey；
   * Carbon/Argon 等产品后缀、版本号与代际保持独立，不进行模糊合并。
   */
  function groupModelProduct(config) {
    const obj = (config && typeof config === 'object') ? config : { label: typeof config === 'string' ? config : '' };
    const cm = obj.chatModel || obj;
    const rawId = String(cm.modelId || cm.modelOrAlias?.model || cm.modelRaw || (typeof config === 'string' ? config : '') || '').trim();
    const rawLabel = String(cm.label || cm.modelDisplayName || cm.model || '').trim();
    const explicitEffort = normalizeEffortValue(cm.effort || cm.thinkingEffort || cm.reasoningEffort || obj.effort || '');

    let effort = explicitEffort;
    let productLabel = rawLabel;

    // 仅当末尾括号（半角或全角）或后缀属于白名单档位词时才拆分为 effort（复用模块级预编译正则）
    const parenRe = EFFORT_PAREN_RE;
    const suffixRe = EFFORT_SUFFIX_RE;

    if (productLabel) {
      const mParen = productLabel.match(parenRe);
      if (mParen) {
        productLabel = mParen[1].trim();
        if (!effort) effort = normalizeEffortValue(mParen[2]);
      } else {
        const mSuffix = productLabel.match(suffixRe);
        if (mSuffix) {
          productLabel = mSuffix[1].trim();
          if (!effort) effort = normalizeEffortValue(mSuffix[2]);
        }
      }
    }

    if (!productLabel && rawId) {
      const idEffortRe = /^(.+?)[-_](extra[-_]?high|x[-_]?high|low|medium|high|extra|minimal|max)$/i;
      const mId = rawId.match(idEffortRe);
      if (mId) {
        productLabel = mId[1].trim();
        if (!effort) effort = normalizeEffortValue(mId[2]);
      } else {
        productLabel = rawId;
      }
    }

    if (!productLabel) productLabel = 'Unknown';
    const vendor = detectModelVendor(productLabel, rawId);
    const vendorSlugMap = { Google: 'google', Anthropic: 'anthropic', OpenAI: 'openai', 其他: 'other' };
    let slug = productLabel
      .toLowerCase()
      .replace(/[^a-z0-9.\u4e00-\u9fa5]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const pkMatch = rawId.toLowerCase().match(/^product:(google|anthropic|openai|other):(.+)$/);
    if (pkMatch && productLabel.toLowerCase() === rawId.toLowerCase()) {
      slug = pkMatch[2];
    }
    const productKey = `product:${vendorSlugMap[vendor] || 'other'}:${slug || rawId.toLowerCase() || 'unknown'}`;

    return {
      productKey,
      productLabel,
      vendor,
      effort: effort || null
    };
  }

  /**
   * 1000 进制 K 换算格式化，全项目统一口径（如 512000 -> 512K, 786432 -> 786.4K）
   */
  function formatTokensK(v) {
    if (v == null || !Number.isFinite(Number(v))) return '—';
    const num = Number(v);
    if (num >= 1e6) return `${parseFloat((num / 1e6).toFixed(2))}M`;
    if (num >= 1000) return `${parseFloat((num / 1000).toFixed(1))}K`;
    return Math.round(num).toLocaleString('en-US');
  }

  /**
   * 判定单条记录是否为有效的实测速度样本
   */
  function isValidSpeedSample(call) {
    if (!call || typeof call !== 'object') return false;
    if (call.status !== 'final') return false;
    if (call.isEstimated === true || call.isSynthetic === true) return false;
    const out = Number(call.outputTokens);
    const dur = Number(call.durationSec);
    if (!Number.isFinite(out) || out <= 0) return false;
    if (!Number.isFinite(dur) || dur <= 0) return false;
    return true;
  }

  /**
   * 逐条请求速率统一口径：保留原始小数耗时精度，解除 < 0.2s 有效流式样本限制，并标明不可计算原因
   */
  function resolveRequestRowSpeed(rec) {
    if (!rec || typeof rec !== 'object') {
      return { calculable: false, speed: null, rawSpeed: null, source: 'unavailable', reasonCode: 'missing_record', isShortStream: false };
    }
    const outp = Math.max(0, Number(rec.outputTokens ?? 0) || 0);
    const isStreaming = rec.status === 'streaming' || String(rec.outcomeStatus || '').toLowerCase() === 'streaming';
    const sSecRaw = rec.streamingSec != null && Number.isFinite(Number(rec.streamingSec)) ? Number(rec.streamingSec) : null;
    const durRaw = rec.durationSec != null && Number.isFinite(Number(rec.durationSec)) && Number(rec.durationSec) > 0 ? Number(rec.durationSec) : null;
    const ttftRaw = rec.ttftSec != null && Number.isFinite(Number(rec.ttftSec)) && Number(rec.ttftSec) >= 0 ? Number(rec.ttftSec) : null;
    const sTpsRaw = rec.streamingTps != null && Number.isFinite(Number(rec.streamingTps)) && Number(rec.streamingTps) > 0 ? Number(rec.streamingTps) : null;
    const tpsRaw = rec.tps != null && Number.isFinite(Number(rec.tps)) && Number(rec.tps) > 0 ? Number(rec.tps) : null;

    if (outp <= 0) {
      return {
        calculable: false,
        speed: null,
        rawSpeed: null,
        source: isStreaming ? 'waiting' : 'unavailable',
        reasonCode: isStreaming ? 'awaiting_first_token' : 'no_output_tokens',
        isShortStream: false,
        streamingSec: sSecRaw,
        durationSec: durRaw
      };
    }

    if (sTpsRaw !== null && !(sSecRaw !== null && sSecRaw <= 0)) {
      const exactRaw = (sSecRaw !== null && sSecRaw > 0) ? (outp / sSecRaw) : sTpsRaw;
      const calcVal = (sSecRaw !== null && sSecRaw > 0) ? exactRaw : sTpsRaw;
      return {
        calculable: true,
        speed: Number(calcVal.toFixed(1)),
        rawSpeed: calcVal,
        source: 'streaming',
        reasonCode: null,
        isShortStream: sSecRaw !== null && sSecRaw < 0.2,
        streamingSec: sSecRaw,
        durationSec: durRaw
      };
    }

    if (sSecRaw !== null && sSecRaw > 0) {
      const calcRaw = outp / sSecRaw;
      return {
        calculable: true,
        speed: Number(calcRaw.toFixed(1)),
        rawSpeed: calcRaw,
        source: 'streaming',
        reasonCode: null,
        isShortStream: sSecRaw < 0.2,
        streamingSec: sSecRaw,
        durationSec: durRaw
      };
    }

    if ((sSecRaw !== null && sSecRaw <= 0) || (sSecRaw === null && ttftRaw !== null && durRaw !== null && durRaw <= ttftRaw)) {
      return {
        calculable: false,
        speed: null,
        rawSpeed: null,
        source: 'unavailable',
        reasonCode: 'non_streaming_final',
        isShortStream: false,
        streamingSec: sSecRaw,
        durationSec: durRaw
      };
    }

    if (durRaw === null || durRaw <= 0) {
      return {
        calculable: false,
        speed: null,
        rawSpeed: null,
        source: 'unavailable',
        reasonCode: 'missing_duration',
        isShortStream: false,
        streamingSec: sSecRaw,
        durationSec: durRaw
      };
    }

    if (!isStreaming && sSecRaw === null && tpsRaw !== null && outp >= 20) {
      const calcOverall = durRaw > 0 ? (outp / durRaw) : tpsRaw;
      return {
        calculable: true,
        speed: Number(calcOverall.toFixed(1)),
        rawSpeed: calcOverall,
        source: 'overall',
        reasonCode: null,
        isShortStream: false,
        streamingSec: null,
        durationSec: durRaw
      };
    }

    return {
      calculable: false,
      speed: null,
      rawSpeed: null,
      source: 'unavailable',
      reasonCode: 'missing_streaming_duration',
      isShortStream: false,
      streamingSec: sSecRaw,
      durationSec: durRaw
    };
  }

  /**
   * 汇总当前会话的平均生成速度（与 ELV-91 纯流式口径对齐：优先累计输出 / 累计流式耗时，缺失流式耗时时回退整体平均）
   */
  function summarizeSessionSpeed(sessionCalls, fallbackSpeed = null) {
    let count = 0;
    let totalOutputTokens = 0;
    let totalDurationSec = 0;
    let singleOverallTps = null;

    let streamCount = 0;
    let totalStreamTokens = 0;
    let totalStreamingSec = 0;
    let singleStreamTps = null;

    const list = Array.isArray(sessionCalls) ? sessionCalls : [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!isValidSpeedSample(c)) continue;
      const out = Number(c.outputTokens);
      const dur = Number(c.durationSec);
      count += 1;
      totalOutputTokens += out;
      totalDurationSec += dur;
      if (count === 1) singleOverallTps = c.tps;

      let sSec = Number(c.streamingSec);
      const sTps = Number(c.streamingTps ?? c.streamSpeed);
      if ((!Number.isFinite(sSec) || sSec < 0.05) && Number.isFinite(sTps) && sTps > 0) {
        sSec = out / sTps;
      }
      if (Number.isFinite(sSec) && sSec >= 0.05) {
        streamCount += 1;
        totalStreamTokens += out;
        totalStreamingSec += sSec;
        if (streamCount === 1) singleStreamTps = (Number.isFinite(sTps) && sTps > 0) ? sTps : null;
      }
    }

    if (count > 0 && totalDurationSec > 0 && totalOutputTokens > 0) {
      const avgOverallTps = (count === 1 && Number.isFinite(Number(singleOverallTps)) && Number(singleOverallTps) > 0)
        ? Number(Number(singleOverallTps).toFixed(1))
        : Number((totalOutputTokens / totalDurationSec).toFixed(1));
      let avgStreamTps = null;
      if (streamCount > 0 && totalStreamingSec >= 0.05 && totalStreamTokens > 0) {
        avgStreamTps = (streamCount === 1 && Number.isFinite(Number(singleStreamTps)) && Number(singleStreamTps) > 0)
          ? Number(Number(singleStreamTps).toFixed(1))
          : Number((totalStreamTokens / totalStreamingSec).toFixed(1));
      }
      return {
        avgTps: avgStreamTps ?? avgOverallTps,
        avgStreamTps,
        avgOverallTps,
        count,
        streamCount,
        totalOutputTokens,
        totalDurationSec: Number(totalDurationSec.toFixed(2)),
        totalStreamingSec: totalStreamingSec >= 0.05 ? Number(totalStreamingSec.toFixed(2)) : null,
        isFallback: false
      };
    }

    if (fallbackSpeed && !fallbackSpeed.isSampleSparse) {
      const fbStreamTps = Number(fallbackSpeed.streamSpeed ?? fallbackSpeed.streamingTps);
      const fbOverallTps = Number(fallbackSpeed.overallTps ?? fallbackSpeed.tps);
      const fbHeadline = (Number.isFinite(fbStreamTps) && fbStreamTps > 0)
        ? Number(fbStreamTps.toFixed(1))
        : ((Number.isFinite(fbOverallTps) && fbOverallTps > 0) ? Number(fbOverallTps.toFixed(1)) : null);
      if (fbHeadline !== null) {
        const fbOut = Number(fallbackSpeed.outputTokens);
        const fbDur = Number(fallbackSpeed.totalDurationSec ?? fallbackSpeed.durationSec ?? fallbackSpeed.duration);
        const fbStreamSec = Number(fallbackSpeed.streamingSec);
        return {
          avgTps: fbHeadline,
          avgStreamTps: (Number.isFinite(fbStreamTps) && fbStreamTps > 0) ? Number(fbStreamTps.toFixed(1)) : null,
          avgOverallTps: (Number.isFinite(fbOverallTps) && fbOverallTps > 0) ? Number(fbOverallTps.toFixed(1)) : null,
          count: 1,
          streamCount: (Number.isFinite(fbStreamTps) && fbStreamTps > 0) ? 1 : 0,
          totalOutputTokens: Number.isFinite(fbOut) && fbOut > 0 ? fbOut : 0,
          totalDurationSec: Number.isFinite(fbDur) && fbDur > 0 ? Number(fbDur.toFixed(2)) : null,
          totalStreamingSec: Number.isFinite(fbStreamSec) && fbStreamSec >= 0.05 ? Number(fbStreamSec.toFixed(2)) : null,
          isFallback: true
        };
      }
    }

    return null;
  }

  function computeMedian(values) {
    const clean = (Array.isArray(values) ? values : [])
      .map(Number)
      .filter(v => Number.isFinite(v))
      .sort((a, b) => a - b);
    if (!clean.length) return null;
    const mid = Math.floor(clean.length / 2);
    return clean.length % 2 === 1 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
  }

  const MAX_SPEED_SAMPLES_PER_MODEL = 200;

  function parseSpeedDateRange(raw) {
    const parse = value => {
      const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
      if (!hit) return null;
      const [, y, m, d] = hit.map(Number);
      const date = new Date(y, m - 1, d);
      return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
    };
    const first = parse(raw?.start);
    const last = parse(raw?.end);
    if (!first || !last || +first > +last) return null;
    return { startMs: +first, endMs: +new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1) };
  }

  /**
   * 按准确模型 ID（含档位）汇总速度对比统计（中位数、样本数、时间范围与折线序列）
   */
  function summarizeSpeedByModel(calls, options = {}) {
    const days = options.days;
    const originFilter = options.origin || 'all';
    const metric = options.metric || 'tps';
    const nowMs = Number.isFinite(Number(options.nowMs)) ? Number(options.nowMs) : Date.now();
    const rangeDays = Number(days);
    let cutoffMs = Number.isFinite(options.startMs) ? options.startMs : null;
    const endMs = Number.isFinite(options.endMs) ? options.endMs : null;
    if (cutoffMs === null && [1, 3, 5, 7, 30].includes(rangeDays)) {
      if (options.calendarDays) {
        const now = new Date(nowMs);
        cutoffMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - rangeDays + 1).getTime();
      } else cutoffMs = nowMs - rangeDays * 86400000;
    }
    const cascadeConfigs = Array.isArray(options.cascadeModelConfigs) ? options.cascadeModelConfigs : [];

    const groups = new Map();
    for (const c of (Array.isArray(calls) ? calls : [])) {
      if (!isValidSpeedSample(c)) continue;
      if (originFilter !== 'all') {
        const recOrigin = c.origin === 'speed-test' ? 'speed-test' : 'chat';
        if (recOrigin !== originFilter) continue;
      }
      const ts = Number(c.timestamp) || (c.created_at ? Date.parse(c.created_at) : 0) || (c.date ? Date.parse(c.date) : 0) || 0;
      if (cutoffMs !== null && (!ts || ts < cutoffMs)) continue;
      if (endMs !== null && (!ts || ts >= endMs)) continue;

      const exactId = String(c.modelExactId || resolveStableModelId(c, cascadeConfigs) || c.model || '').trim().toLowerCase();
      if (!exactId) continue;

      const rawLabel = String(c.modelLabel || c.model || exactId).trim();
      const prod = groupModelProduct({ modelId: exactId, label: rawLabel, effort: c.effort });
      const outputTokens = Number(c.outputTokens);
      const durationSec = Number(c.durationSec);
      const tpsVal = Number.isFinite(Number(c.tps)) && Number(c.tps) > 0
        ? Number(c.tps)
        : Number((outputTokens / durationSec).toFixed(1));
      const ttftVal = (c.ttftSec !== undefined && c.ttftSec !== null && Number.isFinite(Number(c.ttftSec)) && Number(c.ttftSec) >= 0)
        ? Number(c.ttftSec)
        : null;
      const streamingVal = (c.streamingSec !== undefined && c.streamingSec !== null && Number.isFinite(Number(c.streamingSec)) && Number(c.streamingSec) >= 0)
        ? Number(c.streamingSec)
        : null;
      const inVal = (c.inputTokens != null || c.cacheReadTokens != null || c.cacheTokens != null)
        ? (Number(c.inputTokens) || 0) + (Number(c.cacheReadTokens ?? c.cacheTokens) || 0)
        : null;

      if (!groups.has(exactId)) {
        groups.set(exactId, {
          modelExactId: exactId,
          modelLabel: rawLabel,
          productKey: prod.productKey,
          productLabel: prod.productLabel,
          vendor: prod.vendor,
          effort: c.effort || prod.effort || null,
          records: []
        });
      }
      const g = groups.get(exactId);
      g.records.push({
        callId: c.callId || null,
        ts,
        tps: tpsVal,
        ttftSec: ttftVal,
        streamingSec: streamingVal,
        durationSec,
        outputTokens,
        inputTokens: inVal,
        origin: c.origin === 'speed-test' ? 'speed-test' : 'chat'
      });
    }

    const result = [];
    for (const g of groups.values()) {
      // 按时间降序截断保留最近 200 条
      g.records.sort((a, b) => b.ts - a.ts);
      const recent = options.fullHistory === true ? g.records : g.records.slice(0, MAX_SPEED_SAMPLES_PER_MODEL);
      if (!recent.length) continue;

      const medTps = computeMedian(recent.map(r => r.tps));
      const ttftList = recent.map(r => r.ttftSec).filter(v => v !== null);
      const medTtft = ttftList.length ? computeMedian(ttftList) : null;
      const medDur = computeMedian(recent.map(r => r.durationSec));
      const medOut = computeMedian(recent.map(r => r.outputTokens));
      const inList = recent.map(r => r.inputTokens).filter(v => v !== null && v > 0);
      const medIn = inList.length ? computeMedian(inList) : null;

      const tsList = recent.map(r => r.ts).filter(t => t > 0);
      const minTs = tsList.length ? Math.min(...tsList) : null;
      const maxTs = tsList.length ? Math.max(...tsList) : null;

      // 折线图使用时间升序排列
      const samples = recent.slice().sort((a, b) => a.ts - b.ts);

      result.push({
        modelExactId: g.modelExactId,
        modelLabel: g.modelLabel,
        productKey: g.productKey,
        productLabel: g.productLabel,
        vendor: g.vendor,
        effort: g.effort,
        count: recent.length,
        lowSample: recent.length < 3,
        medianTps: medTps !== null ? Number(medTps.toFixed(1)) : null,
        medianTtft: medTtft !== null ? Number(medTtft.toFixed(2)) : null,
        medianDuration: medDur !== null ? Number(medDur.toFixed(2)) : null,
        medianOutputTokens: medOut !== null ? Math.round(medOut) : null,
        medianInputTokens: medIn !== null ? Math.round(medIn) : null,
        minTs,
        maxTs,
        samples
      });
    }

    result.sort((a, b) => {
      if (metric === 'ttft') {
        if (a.medianTtft == null && b.medianTtft == null) return 0;
        if (a.medianTtft == null) return 1;
        if (b.medianTtft == null) return -1;
        return a.medianTtft - b.medianTtft;
      }
      if (metric === 'duration') {
        if (a.medianDuration == null && b.medianDuration == null) return 0;
        if (a.medianDuration == null) return 1;
        if (b.medianDuration == null) return -1;
        return a.medianDuration - b.medianDuration;
      }
      if (a.medianTps == null && b.medianTps == null) return 0;
      if (a.medianTps == null) return 1;
      if (b.medianTps == null) return -1;
      return b.medianTps - a.medianTps;
    });

    return result;
  }

  const FAILED_OUTCOME_STATUSES = new Set([
    'failed', 'error', 'network', 'network_error', 'network_or_unknown', 'canceled', 'cancelled',
    'timeout', 'timed_out', 'upstream_stall_timeout', 'exceeded', 'context_overflow',
    'rate_limited', 'rate_limited_temp', 'quota_exhausted', 'auth_error', 'service_unavailable', 'aborted'
  ]);

  function hasMeaningfulErrorValue(err) {
    if (!err) return false;
    if (typeof err === 'string') {
      const s = err.trim();
      if (!s) return false;
      if (/^(?:ok|none|null|undefined|\{\}|\[\])$/i.test(s)) return false;
      return true;
    }
    if (typeof err === 'number') return Number.isFinite(err) && err !== 0;
    if (typeof err === 'boolean') return err === true;
    if (typeof err === 'object') {
      if (Array.isArray(err)) return err.some(hasMeaningfulErrorValue);
      const keys = Object.keys(err);
      if (!keys.length) return false;
      const msg = String(err.message ?? err.errorMessage ?? err.detail ?? err.reason ?? (typeof err.error === 'string' ? err.error : '')).trim();
      const codeRaw = err.code ?? err.statusCode ?? err.grpcCode ?? err.status;
      const codeStr = codeRaw != null ? String(codeRaw).trim().toUpperCase() : '';
      const isOkCode = codeRaw === 0 || codeStr === '0' || codeStr === 'OK' || codeStr === 'SUCCESS';
      if (msg && !/^(?:ok|none|success)$/i.test(msg)) return true;
      if (err.error && typeof err.error === 'object' && hasMeaningfulErrorValue(err.error)) return true;
      if (codeRaw != null && !isOkCode && codeStr !== '') return true;
      if (err.ok === false || err.failed === true) return true;
      return false;
    }
    return false;
  }

  function formatErrorValueToText(err, maxLen = 500) {
    if (!hasMeaningfulErrorValue(err)) return '';
    let text = '';
    if (typeof err === 'string') {
      text = err.trim();
    } else if (typeof err === 'object') {
      const parts = [];
      const code = err.code ?? err.statusCode ?? err.grpcCode ?? err.status;
      const msg = err.message ?? err.errorMessage ?? err.detail ?? err.reason
        ?? (typeof err.error === 'string' ? err.error : (err.error && typeof err.error === 'object' ? formatErrorValueToText(err.error, maxLen) : ''));
      if (code != null && String(code).trim() && !/^(?:0|ok|success)$/i.test(String(code).trim())) {
        parts.push(String(code).trim());
      }
      if (msg && String(msg).trim()) parts.push(String(msg).trim());
      text = parts.length ? parts.join(': ') : (() => { try { return JSON.stringify(err); } catch { return ''; } })();
    } else {
      text = String(err).trim();
    }
    return maxLen > 0 && text.length > maxLen ? text.slice(0, maxLen) : text;
  }

  function isFailedOrCanceledCall(call) {
    if (!call || typeof call !== 'object') return false;
    if (hasMeaningfulErrorValue(call.error)) return true;
    const out = String(call.outcomeStatus || '').trim().toLowerCase();
    if (out && FAILED_OUTCOME_STATUSES.has(out)) return true;
    const st = String(call.status || '').trim().toLowerCase();
    if (st && FAILED_OUTCOME_STATUSES.has(st)) return true;
    return false;
  }

  function extractCacheWriteSplitTokens(req) {
    if (!req || typeof req !== 'object') return { cacheWrite: 0, cacheWrite5m: 0, cacheWrite1h: 0 };
    const rawTotal = Number(
      req.cacheWriteTokens
      ?? req.cacheCreationInputTokens
      ?? req.cache_creation_input_tokens
      ?? req.cacheWriteInputTokens
      ?? req.cacheWrite
      ?? 0
    );
    const total = Number.isFinite(rawTotal) && rawTotal > 0 ? rawTotal : 0;
    const raw1h = Number(
      req.cacheWrite1hTokens
      ?? req.cacheCreation1hInputTokens
      ?? req.ephemeral_1h_input_tokens
      ?? req.cache_creation?.ephemeral_1h_input_tokens
      ?? 0
    );
    const cw1hRaw = Number.isFinite(raw1h) && raw1h > 0 ? raw1h : 0;
    const raw5m = Number(
      req.cacheWrite5mTokens
      ?? req.cacheCreation5mInputTokens
      ?? req.ephemeral_5m_input_tokens
      ?? req.cache_creation?.ephemeral_5m_input_tokens
      ?? 0
    );
    const cw5mRaw = Number.isFinite(raw5m) && raw5m > 0 ? raw5m : 0;
    if (cw5mRaw > 0 || cw1hRaw > 0) {
      if (total > 0 && cw5mRaw === 0) {
        const cw1h = Math.min(total, cw1hRaw);
        return { cacheWrite: total, cacheWrite5m: Math.max(0, total - cw1h), cacheWrite1h: cw1h };
      }
      const cwTot = Math.max(total, cw5mRaw + cw1hRaw);
      const cw5m = cw5mRaw > 0 ? cw5mRaw : Math.max(0, cwTot - cw1hRaw);
      return { cacheWrite: cwTot, cacheWrite5m: cw5m, cacheWrite1h: cw1hRaw };
    }
    return { cacheWrite: total, cacheWrite5m: total, cacheWrite1h: 0 };
  }

  function calculateRequestApiCost(req) {
    if (!req) return { costUSD: null, isPriced: false, reason: '缺失请求数据' };
    const isFailed = isFailedOrCanceledCall(req);
    const reqDate = (() => {
      let d = getTodayLocalDateStr();
      const hasExplicitDate = req.date && /^\d{4}-\d{2}-\d{2}/.test(String(req.date));
      const isProv = req.dateIsProvisional === true || req.dateSource === 'provisional';
      if (!isProv && req.created_at && (!hasExplicitDate || !req.dateSource || req.dateSource === 'created_at')) {
        const dt = new Date(req.created_at);
        if (!Number.isNaN(dt.getTime())) {
          d = formatLocalDateStr(dt);
        } else if (hasExplicitDate) {
          d = String(req.date).slice(0, 10);
        }
      } else if (hasExplicitDate) {
        d = String(req.date).slice(0, 10);
      } else if (req.created_at) {
        const dt = new Date(req.created_at);
        d = !Number.isNaN(dt.getTime()) ? formatLocalDateStr(dt) : String(req.created_at).slice(0, 10);
      }
      return d;
    })();

    const rawModel = extractModelString(req);
    let modelKey = normalizeModelId(rawModel);
    // Argon 已于 2026-12-15 退役并默认路由至 Carbon：退役日后裸 gemini-pro-orchestrator 统一按 Carbon 归属
    if (modelKey === 'gemini-4-argon' && reqDate >= '2026-12-15' && String(rawModel || '').trim().toLowerCase() === 'gemini-pro-orchestrator') {
      modelKey = 'gemini-4-carbon';
    }
    const tierRules = getEffectivePricingRules(modelKey, reqDate);
    if (!modelKey || !tierRules || !tierRules.length) {
      return { costUSD: null, isPriced: false, isFailed, modelKey: null, rawModel, reason: !rawModel ? '缺模型名称' : '未知模型或无官方公开费率' };
    }
    const input = Math.max(0, Number(req.inputTokens ?? req.input_tokens ?? req.input ?? 0) || 0);
    const cwSplit = extractCacheWriteSplitTokens(req);
    const cacheWrite = cwSplit.cacheWrite;
    const cache = Math.max(0, Number(req.cacheTokens ?? req.cacheReadTokens ?? req.cache_read_tokens ?? req.cached ?? 0) || 0);
    const output = Math.max(0, Number(req.outputTokens ?? req.output_tokens ?? req.output ?? 0) || 0);
    const thinking = Math.max(0, Number(req.thinkingTokens ?? req.thinking_output_tokens ?? req.thinking ?? 0) || 0);
    const totalPrompt = input + cacheWrite + cache;

    let matchedTier = null;
    const dateEligibleRules = tierRules.filter((rule) => {
      if (!rule) return false;
      if (rule.effectiveTo && reqDate > rule.effectiveTo) return false;
      if (rule.effectiveFrom && reqDate < rule.effectiveFrom) return false;
      return true;
    });
    const candidateRules = dateEligibleRules.length ? dateEligibleRules : tierRules;

    for (const rule of candidateRules) {
      if (rule.maxPromptTokens && totalPrompt > rule.maxPromptTokens) continue;
      if (rule.minPromptTokens && totalPrompt < rule.minPromptTokens) continue;
      matchedTier = rule;
      break;
    }

    if (!matchedTier) {
      matchedTier = candidateRules[candidateRules.length - 1] || tierRules[0];
    }

    const cwRate5m = matchedTier.cacheWritePerMillion ?? matchedTier.inputPerMillion;
    const cwRate1h = matchedTier.cacheWrite1hPerMillion ?? cwRate5m;
    const costInput = (input * matchedTier.inputPerMillion) / 1000000;
    const costCacheWrite = ((cwSplit.cacheWrite5m * cwRate5m) + (cwSplit.cacheWrite1h * cwRate1h)) / 1000000;
    const costCache = (cache * matchedTier.cacheReadPerMillion) / 1000000;
    const costOutput = (output * matchedTier.outputPerMillion) / 1000000;
    const totalCost = costInput + costCacheWrite + costCache + costOutput;

    return {
      costUSD: Number(totalCost.toFixed(6)),
      inputCostUSD: Number(costInput.toFixed(6)),
      cacheWriteCostUSD: Number(costCacheWrite.toFixed(6)),
      cacheReadCostUSD: Number(costCache.toFixed(6)),
      outputCostUSD: Number(costOutput.toFixed(6)),
      isPriced: true,
      isFailed,
      modelKey,
      matchedTier,
      inputTokens: input,
      cacheWriteTokens: cacheWrite,
      cacheWrite1hTokens: cwSplit.cacheWrite1h,
      cacheTokens: cache,
      cacheReadTokens: cache,
      outputTokens: output,
      thinkingTokens: thinking,
      totalTokens: input + cacheWrite + cache + output
    };
  }

  function summarizeSessionRequestCosts(calls) {
    let costUSD = 0;
    let savingsUSD = 0;
    let unpriced = 0;
    let failedCallsCount = 0;
    let failedCostUSD = 0;
    const rows = [];
    for (const call of calls || []) {
      if (!call || (call.status && call.status !== 'final' && !isFailedOrCanceledCall(call))) continue;
      const calc = calculateRequestApiCost(call);
      if (isFailedOrCanceledCall(call)) {
        failedCallsCount++;
        if (calc.isPriced && Number.isFinite(calc.costUSD)) failedCostUSD += calc.costUSD;
        continue;
      }
      const input = Number(call.inputTokens ?? call.input_tokens ?? 0);
      const cw = calc.cacheWriteTokens || 0;
      const cache = Number(call.cacheTokens ?? call.cacheReadTokens ?? call.cache_read_tokens ?? 0);
      const output = Number(call.outputTokens ?? call.output_tokens ?? 0);
      if (!(input + cw + cache + output > 0)) continue;
      const saved = calc.isPriced ? Math.max(0, cache * (calc.matchedTier.inputPerMillion - calc.matchedTier.cacheReadPerMillion) / 1e6) : null;
      if (calc.isPriced) {
        costUSD += calc.costUSD;
        savingsUSD += saved;
      } else unpriced++;
      rows.push({ call, input, cacheWrite: cw, cache, output, costUSD: calc.costUSD, savingsUSD: saved });
    }
    return {
      rows,
      costUSD,
      savingsUSD,
      unpriced,
      failedCallsCount,
      failedCostUSD: Number(failedCostUSD.toFixed(6)),
      savingsRatio: costUSD + savingsUSD > 0 ? savingsUSD / (costUSD + savingsUSD) : 0
    };
  }

  function summarizeSessionHybridCost(calls = []) {
    let knownCostUSD = 0;
    const residual = { inputTokens: 0, cacheWriteTokens: 0, cacheTokens: 0, outputTokens: 0 };
    let latestEstimateUSD = null;
    const todayPricingDate = getTodayLocalDateStr();
    const latest = calls[calls.length - 1];
    for (const call of calls) {
      if (!call || isFailedOrCanceledCall(call)) continue;
      if (call.isPriced && Number.isFinite(call.costUSD) && call.costUSD >= 0) {
        knownCostUSD += call.costUSD;
        continue;
      }
      const cw = extractCacheWriteSplitTokens(call).cacheWrite;
      const usage = {
        inputTokens: Math.max(0, Number(call.inputTokens) || 0),
        cacheWriteTokens: cw,
        cacheTokens: Math.max(0, Number(call.cacheTokens ?? call.cacheReadTokens) || 0),
        outputTokens: Math.max(0, Number(call.outputTokens) || 0)
      };
      residual.inputTokens += usage.inputTokens;
      residual.cacheWriteTokens += usage.cacheWriteTokens;
      residual.cacheTokens += usage.cacheTokens;
      residual.outputTokens += usage.outputTokens;
      if (call === latest && usage.inputTokens + usage.cacheWriteTokens + usage.cacheTokens + usage.outputTokens > 0) {
        latestEstimateUSD = calculateReferenceModelCost(usage, 'gemini-3.8-flash', {
          pricingDate: call.date || todayPricingDate,
          singleRequest: true
        }).totalCostUSD;
      }
    }
    const estimate = calculateReferenceModelCost(residual, 'gemini-3.8-flash', {
      pricingDate: todayPricingDate,
      isAggregate: true,
      knownUsage: { costUSD: knownCostUSD }
    }).hybrid;
    return { ...estimate, latestEstimateUSD };
  }

  function summarizeApiCost(requests = [], extraUnpricedCount = 0, extraUnpricedReasons = {}, extraUnpricedTokens = 0) {
    let pricedCostUSD = 0;
    let pricedInputCostUSD = 0;
    let pricedCacheWriteCostUSD = 0;
    let pricedCacheReadCostUSD = 0;
    let pricedOutputCostUSD = 0;
    let pricedTokens = 0;
    let pricedInputTokens = 0;
    let pricedCacheWriteTokens = 0;
    let pricedCacheTokens = 0;
    let pricedOutputTokens = 0;
    let pricedThinkingTokens = 0;
    let failedCallsCount = 0;
    let failedCostUSD = 0;
    let failedTokens = 0;
    let failedInputTokens = 0;
    let failedCacheWriteTokens = 0;
    let failedCacheTokens = 0;
    let failedOutputTokens = 0;
    let unpricedTokens = Number(extraUnpricedTokens) || 0;
    let pricedRequestsCount = 0;
    let unpricedRequestsCount = Number(extraUnpricedCount) || 0;
    const unpricedReasons = {
      missingModel: Number(extraUnpricedReasons.missingModel || 0),
      unsupportedModel: Number(extraUnpricedReasons.unsupportedModel || 0),
      missingUsage: Number(extraUnpricedReasons.missingUsage || 0)
    };
    const byModel = {};

    for (const req of requests) {
      const calc = calculateRequestApiCost(req);
      if (isFailedOrCanceledCall(req)) {
        failedCallsCount += 1;
        const inpF = Math.max(0, Number(req?.inputTokens ?? req?.input_tokens ?? req?.input ?? 0) || 0);
        const cwF = extractCacheWriteSplitTokens(req).cacheWrite;
        const capF = Math.max(0, Number(req?.cacheTokens ?? req?.cacheReadTokens ?? req?.cache_read_tokens ?? req?.cached ?? 0) || 0);
        const outF = Math.max(0, Number(req?.outputTokens ?? req?.output_tokens ?? req?.output ?? 0) || 0);
        failedInputTokens += inpF;
        failedCacheWriteTokens += cwF;
        failedCacheTokens += capF;
        failedOutputTokens += outF;
        failedTokens += (inpF + cwF + capF + outF);
        if (calc.isPriced && Number.isFinite(calc.costUSD)) {
          failedCostUSD += calc.costUSD;
        }
        continue;
      }
      if (calc.isPriced) {
        pricedCostUSD += calc.costUSD;
        pricedInputCostUSD += (calc.inputCostUSD || 0);
        pricedCacheWriteCostUSD += (calc.cacheWriteCostUSD || 0);
        pricedCacheReadCostUSD += (calc.cacheReadCostUSD || 0);
        pricedOutputCostUSD += (calc.outputCostUSD || 0);
        pricedTokens += calc.totalTokens;
        pricedInputTokens += (calc.inputTokens || 0);
        pricedCacheWriteTokens += (calc.cacheWriteTokens || 0);
        pricedCacheTokens += (calc.cacheTokens || 0);
        pricedOutputTokens += (calc.outputTokens || 0);
        pricedThinkingTokens += (calc.thinkingTokens || 0);
        pricedRequestsCount += 1;
        if (!byModel[calc.modelKey]) {
          byModel[calc.modelKey] = { requests: 0, costUSD: 0, tokens: 0 };
        }
        byModel[calc.modelKey].requests += 1;
        byModel[calc.modelKey].costUSD = Number((byModel[calc.modelKey].costUSD + calc.costUSD).toFixed(6));
        byModel[calc.modelKey].tokens += calc.totalTokens;
      } else {
        unpricedRequestsCount += 1;
        const inp = Number(req.inputTokens ?? req.input_tokens ?? req.input ?? 0);
        const cw = extractCacheWriteSplitTokens(req).cacheWrite;
        const cap = Number(req.cacheTokens ?? req.cacheReadTokens ?? req.cache_read_tokens ?? req.cached ?? 0);
        const outp = Number(req.outputTokens ?? req.output_tokens ?? req.output ?? 0);
        const tot = inp + cw + cap + outp;
        unpricedTokens += tot;
        const rawM = extractModelString(req);
        if (!rawM) unpricedReasons.missingModel += 1;
        else if (tot === 0) unpricedReasons.missingUsage += 1;
        else unpricedReasons.unsupportedModel += 1;
      }
    }

    const totalRequests = pricedRequestsCount + unpricedRequestsCount;
    const totalTok = pricedTokens + unpricedTokens;
    let coveragePercent = null;
    let tokenCoveragePercent = null;
    let requestCoveragePercent = null;
    let isPartialCoverage = false;

    if (totalRequests > 0 || unpricedTokens > 0) {
      if (totalRequests > 0) {
        requestCoveragePercent = Number(((pricedRequestsCount / totalRequests) * 100).toFixed(1));
      }
      if (totalTok > 0) {
        tokenCoveragePercent = Number(((pricedTokens / totalTok) * 100).toFixed(1));
      }
      if (pricedRequestsCount === 0) {
        coveragePercent = 0;
      } else if (unpricedRequestsCount > 0 || unpricedTokens > 0) {
        isPartialCoverage = true;
        // 当存在未计价历史记录或未知 token 未计时，不能虚假呈现 100% 覆盖
        if (unpricedTokens === 0) {
          coveragePercent = requestCoveragePercent;
        } else {
          const baseReqCov = requestCoveragePercent ?? 100;
          coveragePercent = Math.min(tokenCoveragePercent ?? baseReqCov, baseReqCov);
        }
        if (coveragePercent >= 100) coveragePercent = 99.9;
      } else {
        coveragePercent = 100;
      }
    }

    return {
      pricedCostUSD: Number((Math.round((pricedCostUSD + Number.EPSILON) * 10000) / 10000).toFixed(4)),
      pricedRequestsCount,
      unpricedRequestsCount,
      pricedTokens,
      unpricedTokens,
      failedCallsCount,
      failedCostUSD: Number((Math.round((failedCostUSD + Number.EPSILON) * 10000) / 10000).toFixed(4)),
      failedTokens,
      failedByCategory: {
        inputTokens: failedInputTokens,
        cacheWriteTokens: failedCacheWriteTokens,
        cacheTokens: failedCacheTokens,
        outputTokens: failedOutputTokens
      },
      byCategory: {
        inputTokens: pricedInputTokens,
        cacheWriteTokens: pricedCacheWriteTokens,
        cacheTokens: pricedCacheTokens,
        outputTokens: pricedOutputTokens,
        thinkingTokens: pricedThinkingTokens
      },
      byCategoryCostUSD: {
        inputUSD: Number((Math.round((pricedInputCostUSD + Number.EPSILON) * 10000) / 10000).toFixed(4)),
        cacheWriteUSD: Number((Math.round((pricedCacheWriteCostUSD + Number.EPSILON) * 10000) / 10000).toFixed(4)),
        cacheReadUSD: Number((Math.round((pricedCacheReadCostUSD + Number.EPSILON) * 10000) / 10000).toFixed(4)),
        outputUSD: Number((Math.round((pricedOutputCostUSD + Number.EPSILON) * 10000) / 10000).toFixed(4))
      },
      coveragePercent,
      tokenCoveragePercent,
      requestCoveragePercent,
      isPartialCoverage,
      unpricedReasons,
      byModel
    };
  }

  function extractCallId(row, cascadeId = null, fallbackStepIndex = null) {
    if (!row || typeof row !== 'object') return '';
    const u = row.chatModel?.usage || row.usage || {};
    const explicit =
      u.responseId ||
      u.response_id ||
      row.response_id ||
      row.responseId ||
      u.messageId ||
      u.message_id ||
      row.message_id ||
      row.messageId ||
      row.callId ||
      row.call_id ||
      '';
    if (explicit) return String(explicit);
    const stepIdx = row.stepIndices?.[0] ?? row.stepIndex ?? row.step_index ?? fallbackStepIndex;
    if (cascadeId && stepIdx !== null && stepIdx !== undefined) {
      return `${cascadeId}#${stepIdx}`;
    }
    return '';
  }

  function parseGeneratorCall(row, cascadeId = null, source = 'desktop', options = {}) {
    if (!row || typeof row !== 'object') return null;
    const cm = row.chatModel || {};
    const u = cm.usage || {};
    const hasExplicitInput = u.inputTokens !== undefined || row.inputTokens !== undefined || row.input_tokens !== undefined;
    const hasExplicitCacheWrite = u.cacheCreationInputTokens !== undefined || u.cacheWriteTokens !== undefined || u.cacheWriteInputTokens !== undefined
      || row.cacheCreationInputTokens !== undefined || row.cache_creation_input_tokens !== undefined || row.cacheWriteTokens !== undefined || row.cacheWriteInputTokens !== undefined;
    const hasExplicitCache = u.cacheReadTokens !== undefined || row.cacheTokens !== undefined || row.cacheReadTokens !== undefined || row.cache_read_tokens !== undefined;
    const hasExplicitOutput = u.outputTokens !== undefined || row.outputTokens !== undefined || row.output_tokens !== undefined;
    const hasInputCacheFields = Boolean(hasExplicitInput || hasExplicitCacheWrite || hasExplicitCache);
    const model = cm.modelDisplayName || cm.responseModel || cm.model || row.model || row.modelId || '';
    const cascadeConfigs = Array.isArray(options.cascadeModelConfigs) ? options.cascadeModelConfigs : [];
    const availableModels = options.availableModels || options.userStatus?.availableModels || null;
    const rawRequestedCandidate = row.requestedModel
      ?? row.requested_model
      ?? row.metadata?.requestedModel
      ?? cm.requestedModel
      ?? cm.chatStartMetadata?.requestedModel
      ?? row.chatStartMetadata?.requestedModel
      ?? cm.modelOrAlias
      ?? ((row.chatModel && cm.model && (cm.responseModel || /^model_placeholder_/i.test(String(cm.model)))) ? cm.model : null);
    const reqModelMeta = resolveRequestedModelDisplay(rawRequestedCandidate, cascadeConfigs, availableModels);
    const modelExactId = resolveStableModelId(row, cascadeConfigs) || resolveStableModelId(model, cascadeConfigs) || null;
    const modelLabelRaw = String(cm.modelDisplayName || row.modelLabel || model || modelExactId || '').trim();
    const productMeta = groupModelProduct({
      modelId: modelExactId || cm.modelId || cm.model || row.modelId,
      label: modelLabelRaw,
      effort: cm.effort || row.effort
    });

    const input = hasExplicitInput ? Math.max(0, Number(u.inputTokens ?? row.inputTokens ?? row.input_tokens) || 0) : 0;
    const cwSplit = extractCacheWriteSplitTokens({
      cacheCreationInputTokens: u.cacheCreationInputTokens ?? row.cacheCreationInputTokens ?? row.cache_creation_input_tokens,
      cacheWriteTokens: u.cacheWriteTokens ?? u.cacheWriteInputTokens ?? row.cacheWriteTokens ?? row.cacheWriteInputTokens,
      cacheWrite1hTokens: u.cacheCreation1hInputTokens ?? u.cacheWrite1hTokens ?? row.cacheWrite1hTokens ?? row.cacheCreation1hInputTokens,
      cacheWrite5mTokens: u.cacheCreation5mInputTokens ?? u.cacheWrite5mTokens ?? row.cacheWrite5mTokens ?? row.cacheCreation5mInputTokens,
      cache_creation: u.cacheCreation || u.cache_creation || row.cache_creation
    });
    const cacheWrite = cwSplit.cacheWrite;
    const cached = hasExplicitCache ? Math.max(0, Number(u.cacheReadTokens ?? row.cacheTokens ?? row.cacheReadTokens ?? row.cache_read_tokens) || 0) : 0;
    const output = hasExplicitOutput ? Math.max(0, Number(u.outputTokens ?? row.outputTokens ?? row.output_tokens) || 0) : 0;
    const thinking = Math.max(0, Number(u.thinkingOutputTokens ?? row.thinkingTokens ?? row.thinking_output_tokens ?? 0) || 0);
    const responseTokens = Number(u.responseOutputTokens ?? row.responseTokens ?? Math.max(0, output - Math.min(output, thinking)));
    const totalTokens = input + cacheWrite + cached + output;

    const lastRetry = Array.isArray(cm.retryInfos) && cm.retryInfos.length ? cm.retryInfos[cm.retryInfos.length - 1] : null;
    const directError = formatErrorValueToText(cm.error) || formatErrorValueToText(row.error);
    const rawRowStatus = String(row.status || cm.status || '').trim().toLowerCase();
    const rawFinishReason = String(cm.finishReason || row.finishReason || '').trim();
    const isExplicitCanceled = /(?:cancel|abort)/.test(rawRowStatus) || /(?:cancel|abort)/i.test(rawFinishReason);
    const isExplicitFailedStatus = /(?:fail|error|timeout|timed_out|exceeded)/.test(rawRowStatus);
    const hasSuccessCompletion = !directError && !isExplicitCanceled && !isExplicitFailedStatus && Boolean(
      output > 0
      || (rawFinishReason && !/(?:error|cancel|abort|unspecified|unknown)/i.test(rawFinishReason))
      || /^(?:done|completed|final|success|succeeded|cascade_step_status_done|step_status_done)$/.test(rawRowStatus)
      || row.done === true
    );
    // 仅在调用未成功完成时才回退读取历史 retryInfos 错误，防止重试后最终成功的调用被历史 429 误归零
    const rawError = directError || (!hasSuccessCompletion ? formatErrorValueToText(lastRetry?.error) : '');
    const errorClassification = rawError
      ? classifyRequestError(rawError, {
        currentModel: modelLabelRaw || model,
        cascadeModelConfigs: cascadeConfigs,
        userStatus: options.userStatus || null
      })
      : null;

    const rawStepIdx = row.stepIndices?.[0] ?? row.stepIndex ?? row.step_index;
    const parsedStepIdx = rawStepIdx !== undefined && rawStepIdx !== null && rawStepIdx !== '' ? Number(rawStepIdx) : NaN;
    const stepIndex = Number.isInteger(parsedStepIdx) && parsedStepIdx >= 0 ? parsedStepIdx : null;
    const stepIndices = Array.isArray(row.stepIndices)
      ? [...new Set(row.stepIndices.filter(v => v != null && v !== '').map(Number).filter(v => Number.isInteger(v) && v >= 0))]
      : [];
    const callId = extractCallId(row, cascadeId, stepIndex ?? 0);
    if (!callId) return null;

    // 完成状态管理：依据完成标记或耗时证据判定 final，流式中或只有部分文本时判定 streaming；显式取消/失败保留终态语义
    const hasExplicitFinish = Boolean(
      isExplicitCanceled ||
      isExplicitFailedStatus ||
      row.status === 'final' ||
      row.status === 'completed' ||
      cm.finishReason ||
      row.finishReason ||
      row.done === true ||
      (cm.streamingDuration != null && cm.timeToFirstToken != null)
    );
    const isExplicitStreamingStatus = /^(?:streaming|running|generating|pending|in_progress)$/.test(rawRowStatus)
      || /(?:_running|_streaming|_generating|_pending|_in_progress)$/.test(rawRowStatus);
    const hasUsage = totalTokens > 0;
    const status = isExplicitCanceled
      ? 'canceled'
      : (hasExplicitFinish || (hasUsage && !row.isStreaming && !isExplicitStreamingStatus) ? 'final' : 'streaming');
    const isEstimated = !hasUsage || output === 0;

    // 日期与时间戳：优先按真实创建时间转为本地日历日；RPC 缺失时间时显式标记 provisional 以便后续被权威时间校准覆盖
    let callDate = null;
    let callTimestamp = null;
    let dateSource = null;
    let dateIsProvisional = false;
    const rawCreatedAt = row.created_at || row.createdAt || row.timestamp;
    if (rawCreatedAt) {
      const dt = new Date(rawCreatedAt);
      if (!Number.isNaN(dt.getTime())) {
        callDate = formatLocalDateStr(dt);
        callTimestamp = dt.getTime();
        dateSource = 'created_at';
      }
    } else if (row.date && /^\d{4}-\d{2}-\d{2}/.test(String(row.date))) {
      callDate = String(row.date).slice(0, 10);
      callTimestamp = new Date(callDate).getTime();
      dateIsProvisional = Boolean(row.dateIsProvisional || row.dateSource === 'provisional');
      dateSource = dateIsProvisional ? 'provisional' : (row.dateSource || 'explicit_date');
    } else if (source === 'desktop' && typeof window !== 'undefined') {
      callTimestamp = Date.now();
      callDate = formatLocalDateStr(new Date(callTimestamp));
      dateSource = 'provisional';
      dateIsProvisional = true;
    } else {
      dateIsProvisional = true;
    }

    let sourceRevision = null;
    const rawRev = row.sourceRevision ?? row.revision ?? row.metadataRevision;
    if (rawRev !== undefined && rawRev !== null && rawRev !== '') {
      const revNum = Number(rawRev);
      if (Number.isFinite(revNum)) sourceRevision = revNum;
    } else {
      const rawUpdated = row.updated_at ?? row.sourceUpdatedAt;
      if (rawUpdated !== undefined && rawUpdated !== null && rawUpdated !== '') {
        const updTs = typeof rawUpdated === 'number' ? rawUpdated : Date.parse(String(rawUpdated));
        if (Number.isFinite(updTs)) sourceRevision = updTs;
      }
    }

    const reqObj = {
      model,
      modelExactId: modelExactId || undefined,
      modelLabel: (modelLabelRaw && modelLabelRaw !== model) ? modelLabelRaw : undefined,
      ...(reqModelMeta.text ? { requestedModel: reqModelMeta.text } : {}),
      inputTokens: input,
      cacheWriteTokens: cacheWrite,
      ...(cwSplit.cacheWrite1h > 0 ? { cacheWrite1hTokens: cwSplit.cacheWrite1h, cacheWrite5mTokens: cwSplit.cacheWrite5m } : {}),
      cacheTokens: cached,
      cacheReadTokens: cached,
      outputTokens: output,
      thinkingTokens: thinking,
      ...(rawError ? { error: rawError } : {}),
      date: callDate,
      ...(dateSource ? { dateSource } : {}),
      dateIsProvisional
    };
    const costCalc = calculateRequestApiCost(reqObj);
    const modelKey = costCalc.modelKey || normalizeModelId(extractModelString(reqObj)) || normalizeModelId(model);

    // 解析实测速度字段（绝不补零或估算缺失速度）
    const ttftSecRaw = parseDurationSec(cm.timeToFirstToken) ?? (row.ttftSec !== undefined && row.ttftSec !== null && Number.isFinite(Number(row.ttftSec)) && Number(row.ttftSec) >= 0 ? Number(row.ttftSec) : null);
    const streamingSecRaw = parseDurationSec(cm.streamingDuration) ?? (row.streamingSec !== undefined && row.streamingSec !== null && Number.isFinite(Number(row.streamingSec)) && Number(row.streamingSec) >= 0 ? Number(row.streamingSec) : null);
    let durationSecRaw = null;
    if (ttftSecRaw !== null && streamingSecRaw !== null) {
      durationSecRaw = ttftSecRaw + streamingSecRaw;
    } else if (ttftSecRaw !== null || streamingSecRaw !== null) {
      durationSecRaw = ttftSecRaw ?? streamingSecRaw;
    } else if (row.durationSec !== undefined && row.durationSec !== null && Number.isFinite(Number(row.durationSec)) && Number(row.durationSec) > 0) {
      durationSecRaw = Number(row.durationSec);
    }

    const speedFields = {};
    if (status === 'final' && !isEstimated && output > 0 && durationSecRaw !== null && durationSecRaw > 0) {
      if (ttftSecRaw !== null) speedFields.ttftSec = Number(ttftSecRaw.toFixed(4));
      if (streamingSecRaw !== null) speedFields.streamingSec = Number(streamingSecRaw.toFixed(4));
      speedFields.durationSec = Number(durationSecRaw.toFixed(4));
      speedFields.tps = (row.tps !== undefined && row.tps !== null && Number.isFinite(Number(row.tps)) && Number(row.tps) > 0)
        ? Number(Number(row.tps).toFixed(1))
        : Number((output / durationSecRaw).toFixed(1));
      if (streamingSecRaw !== null && streamingSecRaw > 0) {
        speedFields.streamingTps = Number((output / streamingSecRaw).toFixed(1));
      }
      speedFields.origin = row.origin === 'speed-test' ? 'speed-test' : 'chat';
    } else {
      if (ttftSecRaw !== null && ttftSecRaw >= 0) speedFields.ttftSec = Number(ttftSecRaw.toFixed(4));
      if (streamingSecRaw !== null && streamingSecRaw >= 0) speedFields.streamingSec = Number(streamingSecRaw.toFixed(4));
      if (durationSecRaw !== null && durationSecRaw > 0) speedFields.durationSec = Number(durationSecRaw.toFixed(4));
    }

    let outcomeStatus = isExplicitCanceled
      ? 'canceled'
      : (isExplicitFailedStatus ? 'failed' : (status === 'streaming' ? 'streaming' : 'success'));
    if (rawError && !isExplicitCanceled) {
      outcomeStatus = (errorClassification && errorClassification.kind && errorClassification.kind !== 'none')
        ? errorClassification.kind
        : 'failed';
      if (outcomeStatus === 'context_overflow') outcomeStatus = 'exceeded';
      else if (outcomeStatus === 'network_or_unknown') {
        outcomeStatus = errorClassification?.subKind === 'network'
          ? 'network'
          : (errorClassification?.subKind === 'service_unavailable' ? 'service_unavailable' : 'failed');
      } else if (outcomeStatus === 'network_error') outcomeStatus = 'network';
      else if (outcomeStatus === 'unknown') outcomeStatus = 'failed';
    }

    const callRecord = {
      callId,
      source,
      cascadeId,
      stepIndex,
      ...(stepIndices.length > 1 ? { stepIndices } : {}),
      ...(reqModelMeta.text ? { requestedModel: reqModelMeta.text } : {}),
      ...(reqModelMeta.rawId && reqModelMeta.rawId !== reqModelMeta.text ? { requestedModelRaw: reqModelMeta.rawId } : {}),
      model,
      modelKey,
      modelExactId: modelExactId || undefined,
      modelLabel: (modelLabelRaw && modelLabelRaw !== model) ? modelLabelRaw : undefined,
      effort: productMeta.effort || undefined,
      inputTokens: input,
      ...(cacheWrite > 0 ? { cacheWriteTokens: cacheWrite, cacheCreationInputTokens: cacheWrite } : {}),
      ...(cwSplit.cacheWrite1h > 0 ? { cacheWrite1hTokens: cwSplit.cacheWrite1h, cacheWrite5mTokens: cwSplit.cacheWrite5m } : {}),
      cacheTokens: cached,
      cacheReadTokens: cached,
      outputTokens: output,
      thinkingTokens: thinking,
      responseTokens,
      totalTokens,
      hasInputCacheFields,
      status,
      outcomeStatus,
      ...(rawError ? { error: rawError, errorClassification } : {}),
      isEstimated,
      isPriced: costCalc.isPriced,
      costUSD: isFailedOrCanceledCall({ error: rawError, outcomeStatus, status }) ? 0 : (costCalc.costUSD ?? 0),
      ...(isFailedOrCanceledCall({ error: rawError, outcomeStatus, status }) && costCalc.isPriced && (costCalc.costUSD ?? 0) > 0 ? { failedCostUSD: costCalc.costUSD } : {}),
      date: callDate,
      ...(dateSource ? { dateSource } : {}),
      dateIsProvisional,
      created_at: rawCreatedAt ? String(rawCreatedAt) : null,
      timestamp: callTimestamp,
      ...(sourceRevision !== null ? { sourceRevision } : {}),
      ...speedFields
    };
    return callRecord;
  }

  function parseUserPlanStatus(raw) {
    if (!raw || typeof raw !== 'object') {
      return {
        status: 'unidentified',
        tierKey: 'unknown',
        tierSpecKey: 'unknown',
        tierName: '未知',
        tierId: null,
        teamsTier: null,
        planName: '未知',
        email: null,
        region: '未知',
        currency: 'USD',
        billingCycle: '未知',
        officialPriceMonthly: null,
        priceRangeNote: '未知',
        actualPricePaid: null,
        isPriceEstimated: true,
        promptCredits: null,
        flowCredits: null,
        pricingTableVerifiedDate: '2026-12',
        updatedAt: null
      };
    }
    const us = raw.userStatus || raw;
    const userTier = us.userTier || {};
    const planStatus = us.planStatus || {};
    const planInfo = planStatus.planInfo || {};
    const email = us.email || null;
    const rawTierName = String(userTier.name || planInfo.planName || '').trim();

    // 只有具备明确权益证据时才识别套餐，避免空对象或缺省状态被当成 Free
    const hasTierEvidence = Boolean(
      rawTierName ||
      userTier.id ||
      planInfo.teamsTier ||
      planStatus.availablePromptCredits !== undefined ||
      planInfo.monthlyPromptCredits !== undefined
    );

    if (!hasTierEvidence) {
      return {
        status: 'unidentified',
        tierKey: 'unknown',
        tierSpecKey: 'unknown',
        tierName: '未知',
        tierId: null,
        teamsTier: null,
        planName: '未知',
        email,
        region: '未知',
        currency: 'USD',
        billingCycle: '未知',
        officialPriceMonthly: null,
        priceRangeNote: '未知',
        actualPricePaid: null,
        isPriceEstimated: true,
        promptCredits: null,
        flowCredits: null,
        pricingTableVerifiedDate: '2026-12',
        updatedAt: null
      };
    }

    let tierKey = 'unknown';
    let tierSpecKey = 'unknown';
    let tierDisplayName = '未知';
    let officialPrice = null;
    let priceRange = null;
    const rawTeamsTier = typeof planInfo.teamsTier === 'string' ? planInfo.teamsTier.trim() : '';

    let multiplier = null;
    if (Number.isFinite(Number(userTier.multiplier)) && Number(userTier.multiplier) > 0) {
      multiplier = Number(userTier.multiplier);
    } else if (Number.isFinite(Number(planInfo.multiplier)) && Number(planInfo.multiplier) > 0) {
      multiplier = Number(planInfo.multiplier);
    } else if (Number.isFinite(Number(planStatus.quotaMultiplier)) && Number(planStatus.quotaMultiplier) > 0) {
      multiplier = Number(planStatus.quotaMultiplier);
    } else if (Number.isFinite(Number(userTier.tierMultiplier)) && Number(userTier.tierMultiplier) > 0) {
      multiplier = Number(userTier.tierMultiplier);
    }

    if (/ultra/i.test(rawTierName) || /ultra/i.test(userTier.id || '') || /pro_ultimate|teams_tier_ultra/i.test(rawTeamsTier)) {
      tierKey = 'ultra';
      let detectedMultiplierStr = null;
      const combinedMeta = `${rawTierName} ${userTier.id || ''} ${rawTeamsTier}`;
      const multStrMatch = combinedMeta.match(/(?:ultra)?[_\-\s]*(\d+x)\b/i);
      if (multStrMatch) {
        detectedMultiplierStr = multStrMatch[1].toLowerCase();
        if (!multiplier) multiplier = parseInt(detectedMultiplierStr, 10);
      } else if (multiplier) {
        detectedMultiplierStr = `${multiplier}x`;
      }

      const subTierMatch = rawTierName.match(/ultra\s*([0-9a-zA-Z\-_]+)/i);
      if (detectedMultiplierStr) {
        tierDisplayName = `Google AI Ultra ${detectedMultiplierStr}`;
        tierSpecKey = multiplier === 5 ? 'ultra_5x' : (multiplier === 20 ? 'ultra_20x' : 'ultra');
        officialPrice = multiplier === 5 ? 99.99 : (multiplier === 20 ? 199.99 : null);
        priceRange = officialPrice !== null ? `$${officialPrice}/月 · 公开参考` : `Google AI Ultra ${detectedMultiplierStr}`;
      } else if (subTierMatch && !['plan', 'tier'].includes(subTierMatch[1].toLowerCase())) {
        tierDisplayName = `Google AI Ultra ${subTierMatch[1]}`;
        tierSpecKey = 'ultra';
        officialPrice = null;
        priceRange = '$99.99–$199.99/月 · 待选择档位';
      } else {
        tierDisplayName = 'Google AI Ultra';
        tierSpecKey = 'ultra';
        officialPrice = null;
        priceRange = '$99.99–$199.99/月 · 待选择档位';
      }
    } else if (/pro/i.test(rawTierName) || /pro/i.test(userTier.id || '') || /^teams_tier_pro$/i.test(rawTeamsTier)) {
      tierKey = 'pro';
      tierSpecKey = 'pro';
      tierDisplayName = 'Google AI Pro';
      officialPrice = 19.99;
      priceRange = '$19.99/月 · 公开参考';
    } else if (/plus/i.test(rawTierName) || /plus/i.test(userTier.id || '') || /^teams_tier_plus$/i.test(rawTeamsTier)) {
      tierKey = 'plus';
      tierSpecKey = 'plus';
      tierDisplayName = 'Google AI Plus';
      officialPrice = 4.99;
      priceRange = '$4.99/月 · 公开参考';
    } else if (/free/i.test(rawTierName) || /free/i.test(userTier.id || '') || /^teams_tier_free$/i.test(rawTeamsTier)) {
      tierKey = 'free';
      tierSpecKey = 'free';
      tierDisplayName = 'Free';
      officialPrice = 0;
      priceRange = '$0/月 · 公开参考';
    } else {
      tierKey = 'custom';
      tierSpecKey = 'custom';
      tierDisplayName = rawTierName || rawTeamsTier || '未知套餐';
      officialPrice = null;
      priceRange = '费率未知';
    }

    return {
      status: 'identified',
      tierKey,
      tierSpecKey,
      tierName: tierDisplayName,
      multiplier,
      tierId: userTier.id || null,
      teamsTier: planInfo.teamsTier || null,
      planName: planInfo.planName || tierDisplayName,
      email,
      region: '未知',
      currency: 'USD',
      billingCycle: officialPrice !== null ? '月付 · 公开参考' : '未知',
      officialPriceMonthly: officialPrice,
      priceRangeNote: priceRange,
      actualPricePaid: null,
      isPriceEstimated: true,
      promptCredits: {
        available: planStatus.availablePromptCredits ?? null,
        monthly: planInfo.monthlyPromptCredits ?? null
      },
      flowCredits: {
        available: planStatus.availableFlowCredits ?? null,
        monthly: planInfo.monthlyFlowCredits ?? null
      },
      pricingTableVerifiedDate: '2026-12',
      updatedAt: new Date().toISOString()
    };
  }

  function calculateReferenceModelCost(tokenTotals = {}, modelKey = 'gemini-3.8-flash', options = {}) {
    if (!tokenTotals || typeof tokenTotals !== 'object') {
      tokenTotals = {};
    }
    const input = Math.max(0, Number(tokenTotals.inputTokens ?? tokenTotals.input ?? tokenTotals.totalInputTokens ?? 0) || 0);
    const cwSplit = extractCacheWriteSplitTokens(tokenTotals);
    const cacheWrite = cwSplit.cacheWrite;
    const cache = Math.max(0, Number(tokenTotals.cacheTokens ?? tokenTotals.cacheReadTokens ?? tokenTotals.cache ?? tokenTotals.totalCacheTokens ?? 0) || 0);
    const output = Math.max(0, Number(tokenTotals.outputTokens ?? tokenTotals.output ?? tokenTotals.totalOutputTokens ?? 0) || 0);
    const total = Math.max(0, Number(tokenTotals.totalTokens ?? tokenTotals.total ?? tokenTotals.grandTotalTokens ?? (input + cacheWrite + cache + output)) || 0);
    const hasBreakdown = (input + cacheWrite + cache + output) > 0;

    const exactNormKey = normalizeModelId(modelKey);
    const peerFallbackKey = (!exactNormKey && options.allowPeerFallback !== false) ? inferModelPeerFallback(modelKey) : null;
    const normKey = exactNormKey || peerFallbackKey || 'gemini-3.8-flash';
    const isPeerFallback = Boolean(!exactNormKey && peerFallbackKey);
    const reqDate = options.pricingDate ? String(options.pricingDate).slice(0, 10) : getTodayLocalDateStr();
    const tierRules = getEffectivePricingRules(normKey, reqDate) || GEMINI_PRICING_TABLE['gemini-3.8-flash'];
    const singlePromptCheck = (options.isAggregate !== true && (
      (options.promptTokens != null && Number(options.promptTokens) > 0)
      || options.singleRequest === true
    ))
      ? (options.promptTokens != null && Number(options.promptTokens) > 0 ? Number(options.promptTokens) : (input + cacheWrite + cache))
      : null;

    let matchedTier = null;
    const dateEligibleRules = tierRules.filter((rule) => {
      if (!rule) return false;
      if (rule.effectiveTo && reqDate > rule.effectiveTo) return false;
      if (rule.effectiveFrom && reqDate < rule.effectiveFrom) return false;
      return true;
    });
    const candidateRules = dateEligibleRules.length ? dateEligibleRules : tierRules;
    for (const rule of candidateRules) {
      if (singlePromptCheck !== null) {
        if (rule.maxPromptTokens && singlePromptCheck > rule.maxPromptTokens) continue;
        if (rule.minPromptTokens && singlePromptCheck < rule.minPromptTokens) continue;
      }
      matchedTier = rule;
      break;
    }
    if (!matchedTier) matchedTier = candidateRules[candidateRules.length - 1] || tierRules[0];

    const cwRate5m = matchedTier.cacheWritePerMillion ?? matchedTier.inputPerMillion;
    const cwRate1h = matchedTier.cacheWrite1hPerMillion ?? cwRate5m;

    let inputCost = 0;
    let cacheWriteCost = 0;
    let cacheCost = 0;
    let outputCost = 0;
    let totalCost = 0;
    let unpricedTokens = 0;

    if (hasBreakdown) {
      inputCost = (input * matchedTier.inputPerMillion) / 1000000;
      cacheWriteCost = ((cwSplit.cacheWrite5m * cwRate5m) + (cwSplit.cacheWrite1h * cwRate1h)) / 1000000;
      cacheCost = (cache * matchedTier.cacheReadPerMillion) / 1000000;
      outputCost = (output * matchedTier.outputPerMillion) / 1000000;
      totalCost = inputCost + cacheWriteCost + cacheCost + outputCost;
    } else if (total > 0) {
      if (options.simulationSplit && typeof options.simulationSplit === 'object') {
        const inRatio = Number(options.simulationSplit.inputRatio || 0.8);
        const outRatio = Number(options.simulationSplit.outputRatio || 0.2);
        const simIn = total * inRatio;
        const simOut = total * outRatio;
        inputCost = (simIn * matchedTier.inputPerMillion) / 1000000;
        outputCost = (simOut * matchedTier.outputPerMillion) / 1000000;
        totalCost = inputCost + outputCost;
      } else {
        unpricedTokens = total;
      }
    }

    // 混合模式：已识别按实际模型，仅未知部分按参考模型折算（精确按分类扣除已计价与失败调用 Token，防止 cacheWrite 或失败请求回流残差）
    let hybrid = null;
    if (options.mode === 'unpriced_only' || options.knownUsage) {
      const ku = options.knownUsage || {};
      const knownIn = Number(ku.inputTokens ?? ku.byCategory?.inputTokens ?? ku.input ?? 0);
      const knownCacheWrite = Number(ku.cacheWriteTokens ?? ku.byCategory?.cacheWriteTokens ?? 0);
      const knownCache = Number(ku.cacheTokens ?? ku.cacheReadTokens ?? ku.byCategory?.cacheTokens ?? ku.cache ?? 0);
      const knownOut = Number(ku.outputTokens ?? ku.byCategory?.outputTokens ?? ku.output ?? 0);
      const knownCost = Number(ku.costUSD ?? ku.pricedCostUSD ?? 0);
      const excl = ku.failedByCategory || options.excludedUsage || {};
      const exclIn = Math.max(0, Number(excl.inputTokens || 0) || 0);
      const exclCw = Math.max(0, Number(excl.cacheWriteTokens || 0) || 0);
      const exclCap = Math.max(0, Number(excl.cacheTokens ?? excl.cacheReadTokens ?? 0) || 0);
      const exclOut = Math.max(0, Number(excl.outputTokens || 0) || 0);

      // 若外层未单列 cacheWriteTokens（旧口径将 input 与 cacheWrite 合并在 input 中），则扣减残差时一并扣除 knownCacheWrite 与 exclCw
      const residualIn = cacheWrite > 0
        ? Math.max(0, input - knownIn - exclIn)
        : Math.max(0, input - knownIn - knownCacheWrite - exclIn - exclCw);
      const residualCacheWrite = cacheWrite > 0
        ? Math.max(0, cacheWrite - knownCacheWrite - exclCw)
        : 0;
      const residualCache = Math.max(0, cache - knownCache - exclCap);
      const residualOut = Math.max(0, output - knownOut - exclOut);

      const resInCost = (residualIn * matchedTier.inputPerMillion) / 1000000;
      const resCacheWriteCost = (residualCacheWrite * cwRate5m) / 1000000;
      const resCacheCost = (residualCache * matchedTier.cacheReadPerMillion) / 1000000;
      const resOutCost = (residualOut * matchedTier.outputPerMillion) / 1000000;
      const resTotalCost = resInCost + resCacheWriteCost + resCacheCost + resOutCost;

      const combined = resTotalCost === 0 ? knownCost : Number((knownCost + resTotalCost).toFixed(4));
      hybrid = {
        knownCostUSD: knownCost,
        unpricedResidualTokens: residualIn + residualCacheWrite + residualCache + residualOut,
        unpricedResidualCostUSD: Number(resTotalCost.toFixed(4)),
        combinedTotalUSD: combined,
        residualTokensBreakdown: {
          input: residualIn,
          cacheWrite: residualCacheWrite,
          cache: residualCache,
          output: residualOut,
          inputCostUSD: Number(resInCost.toFixed(4)),
          cacheWriteCostUSD: Number(resCacheWriteCost.toFixed(4)),
          cacheCostUSD: Number(resCacheCost.toFixed(4)),
          outputCostUSD: Number(resOutCost.toFixed(4))
        }
      };
    }

    const modelNameMap = {
      'gemini-3.8-flash': 'Gemini 3.8 Flash Standard',
      'gemini-helium': 'Gemini Helium',
      'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
      'gemini-4-neon': 'Gemini 4 Neon',
      'gemini-4-carbon': 'Gemini 4 Carbon',
      'gemini-4-argon': 'Gemini 4 Argon',
      'gemini-3.1-pro-preview': 'Gemini 3.1 Pro Preview',
      'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
      'gemini-2.5-pro': 'Gemini 2.5 Pro',
      'claude-opus-5-5': 'Claude Opus 5.5',
      'claude-sonnet-5-5': 'Claude Sonnet 5.5',
      'claude-haiku-5-5': 'Claude Haiku 5.5'
    };

    const cacheRateRatioPct = matchedTier.inputPerMillion > 0
      ? Number(((matchedTier.cacheReadPerMillion / matchedTier.inputPerMillion) * 100).toFixed(1))
      : 10;

    return {
      modelKey: normKey,
      modelDisplayName: modelNameMap[normKey] || normKey,
      isPeerFallback,
      peerFallbackKey: isPeerFallback ? peerFallbackKey : null,
      pricingDate: reqDate,
      matchedTier,
      hasBreakdown,
      inputTokens: input,
      cacheWriteTokens: cacheWrite,
      cacheTokens: cache,
      cacheReadTokens: cache,
      outputTokens: output,
      totalTokens: total,
      inputCostUSD: Number(inputCost.toFixed(4)),
      cacheWriteCostUSD: Number(cacheWriteCost.toFixed(4)),
      cacheCostUSD: Number(cacheCost.toFixed(4)),
      outputCostUSD: Number(outputCost.toFixed(4)),
      totalCostUSD: Number(totalCost.toFixed(4)),
      formattedTotalUSD: Number(totalCost.toFixed(2)),
      categoryBreakdown: {
        input: {
          tokens: input,
          ratePerMillion: matchedTier.inputPerMillion,
          costUSD: Number(inputCost.toFixed(4))
        },
        cacheWrite: {
          tokens: cacheWrite,
          ratePerMillion: cwRate5m,
          costUSD: Number(cacheWriteCost.toFixed(4))
        },
        cache: {
          tokens: cache,
          ratePerMillion: matchedTier.cacheReadPerMillion,
          costUSD: Number(cacheCost.toFixed(4))
        },
        output: {
          tokens: output,
          ratePerMillion: matchedTier.outputPerMillion,
          costUSD: Number(outputCost.toFixed(4))
        }
      },
      isSimulation: !hasBreakdown && total > 0 && !!options.simulationSplit,
      unpricedTokens,
      hybrid,
      exclusionsNote: '估值未包含项目：缓存存储费用、向量检索与搜索接地费用。',
      pricingNote: `缓存读取按官方 ${cacheRateRatioPct}% 费率折算，不作普通输入计价；输出已含 thinking token，不重复计算。`
    };
  }

  // 官方依据订阅获取方式预设表 · 2026-11 口径
  const SUBSCRIPTION_ACQUISITION_PRESETS = [
    {
      id: 'normal_paid',
      name: '正常付费订阅',
      category: 'paid',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: 'https://one.google.com/about/plans',
      defaultPaid: 19.99,
      note: '按月或按年常规全额付费订阅'
    },
    {
      id: 'student_offer',
      name: '学生认证优惠 · Google One AI Student',
      category: 'discount',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: 'https://support.google.com/googleone/thread/460703251/updates-to-google-one-ai-student-offers-for-2026',
      defaultPaid: 0,
      note: '学生资格验证试用或专享折扣 · 按地区提供 Plus 与 Pro'
    },
    {
      id: 'pixel_bundle',
      name: 'Google Pixel 设备赠送',
      category: 'bundle_free',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: 'https://support.google.com/pixelphone/answer/13529884',
      defaultPaid: 0,
      note: '购买指定 Pixel 机型附赠权益 · 如 Pixel 11 Pro 系列赠送 6 个月'
    },
    {
      id: 'chromebook_bundle',
      name: 'Chromebook Plus 设备赠送',
      category: 'bundle_free',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: 'https://www.google.com/chromebook/chromebookplus/',
      defaultPaid: 0,
      note: '符合资格的 Chromebook Plus 设备赠送 Google AI Pro 权益'
    },
    {
      id: 'samsung_galaxy',
      name: 'Samsung Galaxy 设备指定活动',
      category: 'bundle_free',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: 'https://www.samsung.com/hk_en/offer/content-services-offer/tnc/',
      defaultPaid: 0,
      note: '指定 Galaxy 机型区域专享 Google AI Pro 活动 · 需在有效领取期内'
    },
    {
      id: 'jio_offer',
      name: 'Jio 运营商套餐权益',
      category: 'partner',
      status: 'expired_claim_active_use',
      verifiedDate: '2026-11',
      sourceUrl: 'https://www.jio.com/help/faq/mobile/offers/google-gemini-offer/',
      defaultPaid: 0,
      note: '历史活动 · 新领取已截止 · 已兑换者享有最长 18 个月权益'
    },
    {
      id: 'partner_carrier',
      name: '其他运营商 / 合作伙伴权益',
      category: 'partner',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: '',
      defaultPaid: 0,
      note: '宽带、通信套餐或第三方平台绑定的 AI 订阅权益'
    },
    {
      id: 'family_sharing',
      name: '家庭组共享 / 他人赠送',
      category: 'sharing',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: '',
      defaultPaid: 0,
      note: '加入家庭组成员车位或受赠权益 · 非公开促销'
    },
    {
      id: 'official_promo',
      name: 'Google 官方限时试用 / 促销活动',
      category: 'promo',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: '',
      defaultPaid: 0,
      note: '新用户首月免费或其他官方优惠码兑换'
    },
    {
      id: 'custom_source',
      name: '其他 / 自由自定义来源',
      category: 'custom',
      status: 'active',
      verifiedDate: '2026-11',
      sourceUrl: '',
      defaultPaid: null,
      note: '用户自定义填写的特定渠道或活动'
    }
  ];

  // 2026-11 各档位规格、倍率、云存储、Prompt/Flow 额度池基准及 Cloud Credits 参考
  const SUBSCRIPTION_TIER_SPECS = {
    free: {
      key: 'free',
      tierKey: 'free',
      name: 'Free',
      nameZh: '免费版',
      nameTw: '免費版',
      nameEn: 'Free',
      officialPriceUSD: 0,
      multiplier: null,
      windowDescZh: '每周基础刷新',
      windowDescTw: '每週基礎重新整理',
      windowDescEn: 'Weekly baseline refresh',
      storage: '15 GB',
      promptMonthly: null,
      flowPoolMonthly: null,
      flowOfficialZh: 'Flow 50/天',
      flowOfficialTw: 'Flow 50/天',
      flowOfficialEn: 'Flow 50/day',
      cloudCreditsZh: null,
      cloudCreditsTw: null,
      cloudCreditsEn: null
    },
    plus: {
      key: 'plus',
      tierKey: 'plus',
      name: 'Google AI Plus',
      nameZh: 'Google AI Plus',
      nameTw: 'Google AI Plus',
      nameEn: 'Google AI Plus',
      officialPriceUSD: 4.99,
      multiplier: null,
      windowDescZh: '基础提升窗口',
      windowDescTw: '基礎提升視窗',
      windowDescEn: 'Enhanced tier window',
      storage: '400 GB / 2 TB',
      promptMonthly: null,
      flowPoolMonthly: null,
      flowOfficialZh: 'Flow 50/天 + 200/月',
      flowOfficialTw: 'Flow 50/天 + 200/月',
      flowOfficialEn: 'Flow 50/day + 200/mo',
      cloudCreditsZh: null,
      cloudCreditsTw: null,
      cloudCreditsEn: null
    },
    pro: {
      key: 'pro',
      tierKey: 'pro',
      name: 'Google AI Pro',
      nameZh: 'Google AI Pro',
      nameTw: 'Google AI Pro',
      nameEn: 'Google AI Pro',
      officialPriceUSD: 19.99,
      multiplier: 1,
      windowDescZh: '1x · 5h+7d 窗口',
      windowDescTw: '1x · 5h+7d 視窗',
      windowDescEn: '1x · 5h+7d window',
      storage: '5 TB',
      promptMonthly: 50000,
      flowPoolMonthly: 150000,
      flowOfficialZh: '官方 +1,000/月',
      flowOfficialTw: '官方 +1,000/月',
      flowOfficialEn: 'Official +1,000/mo',
      cloudCreditsZh: '$10/月 Cloud Credits',
      cloudCreditsTw: '$10/月 Cloud Credits',
      cloudCreditsEn: '$10/mo Cloud Credits'
    },
    ultra_5x: {
      key: 'ultra_5x',
      tierKey: 'ultra',
      name: 'Google AI Ultra 5x',
      nameZh: 'Google AI Ultra 5x',
      nameTw: 'Google AI Ultra 5x',
      nameEn: 'Google AI Ultra 5x',
      officialPriceUSD: 99.99,
      multiplier: 5,
      windowDescZh: '5x Pro 窗口',
      windowDescTw: '5x Pro 視窗',
      windowDescEn: '5x Pro window',
      storage: '20 TB',
      promptMonthly: 250000,
      flowPoolMonthly: 750000,
      flowOfficialZh: '官方 +10,000/月',
      flowOfficialTw: '官方 +10,000/月',
      flowOfficialEn: 'Official +10,000/mo',
      cloudCreditsZh: '$40/月 Cloud Credits',
      cloudCreditsTw: '$40/月 Cloud Credits',
      cloudCreditsEn: '$40/mo Cloud Credits'
    },
    ultra_20x: {
      key: 'ultra_20x',
      tierKey: 'ultra',
      name: 'Google AI Ultra 20x',
      nameZh: 'Google AI Ultra 20x',
      nameTw: 'Google AI Ultra 20x',
      nameEn: 'Google AI Ultra 20x',
      officialPriceUSD: 199.99,
      multiplier: 20,
      windowDescZh: '20x Pro 窗口',
      windowDescTw: '20x Pro 視窗',
      windowDescEn: '20x Pro window',
      storage: '30 TB',
      promptMonthly: 1000000,
      flowPoolMonthly: 3000000,
      flowOfficialZh: '官方 +25,000/月',
      flowOfficialTw: '官方 +25,000/月',
      flowOfficialEn: 'Official +25,000/mo',
      cloudCreditsZh: '$100/月 Cloud Credits',
      cloudCreditsTw: '$100/月 Cloud Credits',
      cloudCreditsEn: '$100/mo Cloud Credits'
    },
    ultra: {
      key: 'ultra',
      tierKey: 'ultra',
      name: 'Google AI Ultra',
      nameZh: 'Google AI Ultra',
      nameTw: 'Google AI Ultra',
      nameEn: 'Google AI Ultra',
      officialPriceUSD: null,
      priceRangeUSD: [99.99, 199.99],
      priceRangeTextZh: '$99.99–$199.99/月',
      priceRangeTextTw: '$99.99–$199.99/月',
      priceRangeTextEn: '$99.99–$199.99/mo',
      multiplier: null,
      windowDescZh: '5x–20x Pro 窗口',
      windowDescTw: '5x–20x Pro 視窗',
      windowDescEn: '5x–20x Pro window',
      storage: '20–30 TB',
      promptMonthly: null,
      flowPoolMonthly: null,
      flowOfficialZh: '官方 +10,000–25,000/月',
      flowOfficialTw: '官方 +10,000–25,000/月',
      flowOfficialEn: 'Official +10,000–25,000/mo',
      cloudCreditsZh: '$40–$100/月 Cloud Credits',
      cloudCreditsTw: '$40–$100/月 Cloud Credits',
      cloudCreditsEn: '$40–$100/mo Cloud Credits'
    }
  };

  // 分套餐 × 分地区官方月付参考价二维矩阵 · 2026-11 校准
  const SUBSCRIPTION_TIER_REGION_PRICES = {
    US: { currency: 'USD', symbol: '$', plus: 4.99, pro: 19.99, ultra_5x: 99.99, ultra_20x: 199.99 },
    JP: { currency: 'JPY', symbol: '¥', plus: 750, pro: 2900, ultra_5x: 14500, ultra_20x: 32000 },
    KR: { currency: 'KRW', symbol: '₩', plus: 7000, pro: 29000, ultra_5x: 119000, ultra_20x: 300000 },
    TW: { currency: 'TWD', symbol: 'NT$', plus: 160, pro: 650, ultra_5x: 3250, ultra_20x: 6500 },
    HK: { currency: 'HKD', symbol: 'HK$', plus: 38, pro: 158, ultra_5x: 799, ultra_20x: 1588 },
    EU: { currency: 'EUR', symbol: '€', plus: 5.49, pro: 21.99, ultra_5x: 99.99, ultra_20x: 219.99 },
    GB: { currency: 'GBP', symbol: '£', plus: 4.99, pro: 18.99, ultra_5x: 94.99, ultra_20x: 189.99 },
    AU: { currency: 'AUD', symbol: 'AU$', plus: 7.99, pro: 32.99, ultra_5x: 164.99, ultra_20x: 329.99 },
    SG: { currency: 'SGD', symbol: 'S$', plus: 6.99, pro: 28.99, ultra_5x: 139.99, ultra_20x: 279.99 },
    CA: { currency: 'CAD', symbol: 'CA$', plus: 6.99, pro: 26.99, ultra_5x: 139.99, ultra_20x: 279.99 },
    IN: { currency: 'INR', symbol: '₹', plus: 499, pro: 1950, ultra_5x: 6500, ultra_20x: 19500 },
    TR: { currency: 'TRY', symbol: '₺', plus: 199.99, pro: 869.99, ultra_5x: 4749.99, ultra_20x: 8999.99 },
    BR: { currency: 'BRL', symbol: 'R$', plus: 24.90, pro: 96.90, ultra_5x: 499.90, ultra_20x: 999.90 },
    EG: { currency: 'EGP', symbol: 'EGP ', plus: 239.99, pro: 939.99, ultra_5x: 4399.99, ultra_20x: 8799.99 }
  };

  const CURRENCY_SYMBOLS = {
    USD: '$',
    CNY: '¥',
    JPY: '¥',
    HKD: 'HK$',
    EUR: '€',
    GBP: '£',
    SGD: 'S$',
    TRY: '₺',
    NGN: '₦',
    TWD: 'NT$',
    PHP: '₱',
    INR: '₹',
    BRL: 'R$',
    CAD: 'CA$',
    AUD: 'AU$',
    MYR: 'RM ',
    KRW: '₩',
    NZD: 'NZ$',
    THB: '฿',
    VND: '₫',
    IDR: 'Rp ',
    PKR: '₨ ',
    MXN: '$',
    ARS: '$',
    CLP: '$',
    COP: '$',
    PEN: 'S/ ',
    CHF: 'CHF ',
    UAH: '₴',
    PLN: 'zł ',
    SEK: 'kr ',
    NOK: 'kr ',
    DKK: 'kr ',
    CZK: 'Kč ',
    HUF: 'Ft ',
    RON: 'lei ',
    ZAR: 'R ',
    EGP: 'EGP ',
    KES: 'KSh ',
    AED: 'AED ',
    SAR: 'SAR ',
    ILS: '₪ '
  };

  // 订阅地区参考价与静态汇率，供本地估算使用 · 基准货币 CNY · 2026-11
  const SUBSCRIPTION_REGIONS_PRESET = [
    // 亚太与大洋洲
    { id: 'TW', name: '中国台湾', nameTw: '中國台灣', nameEn: 'Taiwan', flag: '🇹🇼', currency: 'TWD', symbol: 'NT$', monthlyPrice: 650, rateToCNY: 0.21, aliases: ['tw', 'ntd', 'twd', 'taiwan', '台湾', '台灣', '中国台湾', '中國台灣', '台区', '台區'] },
    { id: 'HK', name: '中国香港', nameTw: '中國香港', nameEn: 'Hong Kong', flag: '🇭🇰', currency: 'HKD', symbol: 'HK$', monthlyPrice: 158.00, rateToCNY: 0.857, aliases: ['hk', 'hong kong', '香港', '中国香港', '中國香港', '港区', '港區'] },
    { id: 'JP', name: '日本', nameTw: '日本', nameEn: 'Japan', flag: '🇯🇵', currency: 'JPY', symbol: '¥', monthlyPrice: 2900, rateToCNY: 0.0425, aliases: ['jp', 'japan', '日本', '日区', '日區'] },
    { id: 'KR', name: '韩国', nameTw: '韓國', nameEn: 'South Korea', flag: '🇰🇷', currency: 'KRW', symbol: '₩', monthlyPrice: 29000, rateToCNY: 0.0051, aliases: ['kr', 'korea', 'south korea', '韩国', '韓國', '韩区', '韓區'] },
    { id: 'AU', name: '澳大利亚', nameTw: '澳洲', nameEn: 'Australia', flag: '🇦🇺', currency: 'AUD', symbol: 'AU$', monthlyPrice: 32.99, rateToCNY: 4.45, aliases: ['au', 'aud', 'australia', '澳大利亚', '澳洲', '澳大利亞', '澳区', '澳區', '澳大利亚 (澳区)', '澳洲 (澳區)'] },
    { id: 'NZ', name: '新西兰', nameTw: '紐西蘭', nameEn: 'New Zealand', flag: '🇳🇿', currency: 'NZD', symbol: 'NZ$', monthlyPrice: 34.99, rateToCNY: 4.05, aliases: ['nz', 'nzd', 'new zealand', '新西兰', '紐西蘭'] },
    { id: 'SG', name: '新加坡', nameTw: '新加坡', nameEn: 'Singapore', flag: '🇸🇬', currency: 'SGD', symbol: 'S$', monthlyPrice: 28.99, rateToCNY: 5.12, aliases: ['sg', 'singapore', '新加坡', '星洲'] },
    { id: 'MY', name: '马来西亚', nameTw: '馬來西亞', nameEn: 'Malaysia', flag: '🇲🇾', currency: 'MYR', symbol: 'RM ', monthlyPrice: 97.99, rateToCNY: 1.55, aliases: ['my', 'myr', 'malaysia', '马来西亚', '馬來西亞', '大马', '大馬'] },
    { id: 'TH', name: '泰国', nameTw: '泰國', nameEn: 'Thailand', flag: '🇹🇭', currency: 'THB', symbol: '฿', monthlyPrice: 750, rateToCNY: 0.20, aliases: ['th', 'thb', 'thailand', '泰国', '泰國'] },
    { id: 'VN', name: '越南', nameTw: '越南', nameEn: 'Vietnam', flag: '🇻🇳', currency: 'VND', symbol: '₫', monthlyPrice: 489000, rateToCNY: 0.00028, aliases: ['vn', 'vnd', 'vietnam', '越南'] },
    { id: 'ID', name: '印度尼西亚', nameTw: '印度尼西亞', nameEn: 'Indonesia', flag: '🇮🇩', currency: 'IDR', symbol: 'Rp ', monthlyPrice: 309000, rateToCNY: 0.00044, aliases: ['id', 'idr', 'indonesia', '印度尼西亚', '印度尼西亞', '印尼'] },
    { id: 'PH', name: '菲律宾', nameTw: '菲律賓', nameEn: 'Philippines', flag: '🇵🇭', currency: 'PHP', symbol: '₱', monthlyPrice: 1100, rateToCNY: 0.117, aliases: ['ph', 'php', 'philippines', '菲律宾', '菲律賓'] },
    { id: 'IN', name: '印度', nameTw: '印度', nameEn: 'India', flag: '🇮🇳', currency: 'INR', symbol: '₹', monthlyPrice: 1950, rateToCNY: 0.076, aliases: ['in', 'inr', 'india', '印度', '印区', '印區'] },
    { id: 'PK', name: '巴基斯坦', nameTw: '巴基斯坦', nameEn: 'Pakistan', flag: '🇵🇰', currency: 'PKR', symbol: '₨ ', monthlyPrice: 5600, rateToCNY: 0.024, aliases: ['pk', 'pkr', 'pakistan', '巴基斯坦'] },

    // 北美与拉美
    { id: 'US', name: '美国', nameTw: '美國', nameEn: 'United States', flag: '🇺🇸', currency: 'USD', symbol: '$', monthlyPrice: 19.99, rateToCNY: 6.72, aliases: ['us', 'usa', 'united states', '美国', '美國', '美区', '美區'] },
    { id: 'CA', name: '加拿大', nameTw: '加拿大', nameEn: 'Canada', flag: '🇨🇦', currency: 'CAD', symbol: 'CA$', monthlyPrice: 26.99, rateToCNY: 4.88, aliases: ['ca', 'cad', 'canada', '加拿大'] },
    { id: 'MX', name: '墨西哥', nameTw: '墨西哥', nameEn: 'Mexico', flag: '🇲🇽', currency: 'MXN', symbol: '$', monthlyPrice: 395, rateToCNY: 0.36, aliases: ['mx', 'mxn', 'mexico', '墨西哥'] },
    { id: 'BR', name: '巴西', nameTw: '巴西', nameEn: 'Brazil', flag: '🇧🇷', currency: 'BRL', symbol: 'R$', monthlyPrice: 96.90, rateToCNY: 1.18, aliases: ['br', 'brl', 'brazil', '巴西'] },
    { id: 'TR', name: '土耳其', nameTw: '土耳其', nameEn: 'Turkey', flag: '🇹🇷', currency: 'TRY', symbol: '₺', monthlyPrice: 869.99, rateToCNY: 0.133, aliases: ['tr', 'try', 'turkey', '土耳其', '土区', '土區'] },
    { id: 'AR', name: '阿根廷', nameTw: '阿根廷', nameEn: 'Argentina', flag: '🇦🇷', currency: 'ARS', symbol: '$', monthlyPrice: 19999, rateToCNY: 0.0065, aliases: ['ar', 'ars', 'argentina', '阿根廷'] },
    { id: 'CL', name: '智利', nameTw: '智利', nameEn: 'Chile', flag: '🇨🇱', currency: 'CLP', symbol: '$', monthlyPrice: 18990, rateToCNY: 0.0072, aliases: ['cl', 'clp', 'chile', '智利'] },
    { id: 'CO', name: '哥伦比亚', nameTw: '哥倫比亞', nameEn: 'Colombia', flag: '🇨🇴', currency: 'COP', symbol: '$', monthlyPrice: 84900, rateToCNY: 0.0016, aliases: ['co', 'cop', 'colombia', '哥伦比亚', '哥倫比亞'] },
    { id: 'PE', name: '秘鲁', nameTw: '秘魯', nameEn: 'Peru', flag: '🇵🇪', currency: 'PEN', symbol: 'S/ ', monthlyPrice: 76.90, rateToCNY: 1.82, aliases: ['pe', 'pen', 'peru', '秘鲁', '秘魯'] },

    // 欧洲与欧亚
    { id: 'GB', name: '英国', nameTw: '英國', nameEn: 'United Kingdom', flag: '🇬🇧', currency: 'GBP', symbol: '£', monthlyPrice: 18.99, rateToCNY: 8.75, aliases: ['gb', 'uk', 'gbp', 'united kingdom', '英国', '英國', '英区', '英區'] },
    { id: 'EU', name: '欧洲', nameTw: '歐洲', nameEn: 'Europe', flag: '🇪🇺', currency: 'EUR', symbol: '€', monthlyPrice: 21.99, rateToCNY: 7.52, aliases: ['eu', 'eur', 'euro', 'europe', 'europe / eu', '欧洲', '歐洲', '欧盟', '歐盟', '欧洲/欧盟', '德國', '德国', '法国', '法國', '意大利', '義大利', '西班牙', '荷兰', '荷蘭', '欧洲/欧盟 (德法意西荷等)', '歐洲/歐盟 (德法義西荷等)'] },
    { id: 'CH', name: '瑞士', nameTw: '瑞士', nameEn: 'Switzerland', flag: '🇨🇭', currency: 'CHF', symbol: 'CHF ', monthlyPrice: 17.00, rateToCNY: 7.85, aliases: ['ch', 'chf', 'switzerland', '瑞士'] },
    { id: 'UA', name: '乌克兰', nameTw: '烏克蘭', nameEn: 'Ukraine', flag: '🇺🇦', currency: 'UAH', symbol: '₴', monthlyPrice: 900, rateToCNY: 0.162, aliases: ['ua', 'uah', 'ukraine', '乌克兰', '烏克蘭'] },
    { id: 'PL', name: '波兰', nameTw: '波蘭', nameEn: 'Poland', flag: '🇵🇱', currency: 'PLN', symbol: 'zł ', monthlyPrice: 97.99, rateToCNY: 1.72, aliases: ['pl', 'pln', 'poland', '波兰', '波蘭'] },
    { id: 'SE', name: '瑞典', nameTw: '瑞典', nameEn: 'Sweden', flag: '🇸🇪', currency: 'SEK', symbol: 'kr ', monthlyPrice: 239, rateToCNY: 0.65, aliases: ['se', 'sek', 'sweden', '瑞典'] },
    { id: 'NO', name: '挪威', nameTw: '挪威', nameEn: 'Norway', flag: '🇳🇴', currency: 'NOK', symbol: 'kr ', monthlyPrice: 239, rateToCNY: 0.63, aliases: ['no', 'nok', 'norway', '挪威'] },
    { id: 'DK', name: '丹麦', nameTw: '丹麥', nameEn: 'Denmark', flag: '🇩🇰', currency: 'DKK', symbol: 'kr ', monthlyPrice: 169, rateToCNY: 1.01, aliases: ['dk', 'dkk', 'denmark', '丹麦', '丹麥'] },
    { id: 'CZ', name: '捷克', nameTw: '捷克', nameEn: 'Czechia', flag: '🇨🇿', currency: 'CZK', symbol: 'Kč ', monthlyPrice: 529, rateToCNY: 0.30, aliases: ['cz', 'czk', 'czech', 'czechia', '捷克'] },
    { id: 'HU', name: '匈牙利', nameTw: '匈牙利', nameEn: 'Hungary', flag: '🇭🇺', currency: 'HUF', symbol: 'Ft ', monthlyPrice: 8990, rateToCNY: 0.0185, aliases: ['hu', 'huf', 'hungary', '匈牙利'] },
    { id: 'RO', name: '罗马尼亚', nameTw: '羅馬尼亞', nameEn: 'Romania', flag: '🇷🇴', currency: 'RON', symbol: 'lei ', monthlyPrice: 109.99, rateToCNY: 1.51, aliases: ['ro', 'ron', 'romania', '罗马尼亚', '羅馬尼亞'] },

    // 中东与非洲
    { id: 'NG', name: '尼日利亚', nameTw: '奈及利亞', nameEn: 'Nigeria', flag: '🇳🇬', currency: 'NGN', symbol: '₦', monthlyPrice: 28500, rateToCNY: 0.0042, aliases: ['ng', 'ngn', 'nigeria', '尼日利亚', '奈及利亞', '尼区', '尼區'] },
    { id: 'ZA', name: '南非', nameTw: '南非', nameEn: 'South Africa', flag: '🇿🇦', currency: 'ZAR', symbol: 'R ', monthlyPrice: 429.99, rateToCNY: 0.38, aliases: ['za', 'zar', 'south africa', '南非'] },
    { id: 'EG', name: '埃及', nameTw: '埃及', nameEn: 'Egypt', flag: '🇪🇬', currency: 'EGP', symbol: 'EGP ', monthlyPrice: 939.99, rateToCNY: 0.136, aliases: ['eg', 'egp', 'egypt', '埃及'] },
    { id: 'KE', name: '肯尼亚', nameTw: '肯亞', nameEn: 'Kenya', flag: '🇰🇪', currency: 'KES', symbol: 'KSh ', monthlyPrice: 2800, rateToCNY: 0.052, aliases: ['ke', 'kes', 'kenya', '肯尼亚', '肯亞'] },
    { id: 'AE', name: '阿联酋', nameTw: '阿聯酋', nameEn: 'United Arab Emirates', flag: '🇦🇪', currency: 'AED', symbol: 'AED ', monthlyPrice: 76.99, rateToCNY: 1.83, aliases: ['ae', 'aed', 'uae', 'emirates', 'united arab emirates', '阿联酋', '阿聯酋', '迪拜', '杜拜'] },
    { id: 'SA', name: '沙特阿拉伯', nameTw: '沙烏地阿拉伯', nameEn: 'Saudi Arabia', flag: '🇸🇦', currency: 'SAR', symbol: 'SAR ', monthlyPrice: 85.99, rateToCNY: 1.79, aliases: ['sa', 'sar', 'saudi', 'saudi arabia', '沙特', '沙特阿拉伯', '沙烏地阿拉伯'] },
    { id: 'IL', name: '以色列', nameTw: '以色列', nameEn: 'Israel', flag: '🇮🇱', currency: 'ILS', symbol: '₪ ', monthlyPrice: 79.90, rateToCNY: 1.85, aliases: ['il', 'ils', 'israel', '以色列'] },

    // 大中华区/人民币与自定义
    { id: 'CN', name: '中国大陆', nameTw: '中國大陸', nameEn: 'China Mainland', flag: '🇨🇳', currency: 'CNY', symbol: '¥', monthlyPrice: 140.00, rateToCNY: 1.0, aliases: ['cn', 'cny', 'china', 'china mainland', '中国', '中國', '中国大陆', '中國大陸', '中国大陆 (CNY)', '中國大陸 (CNY)', '人民币', '人民幣', '国内', '國內'] }
  ];

  function resolvePlanSpecKey(tierKey = null, multiplier = null, override = null) {
    const ov = typeof override === 'string' ? override.trim().toLowerCase() : '';
    if (ov === 'free' || ov === 'teams_tier_free') return 'free';
    if (ov === 'plus' || ov === 'teams_tier_plus') return 'plus';
    if (ov === 'pro' || ov === 'teams_tier_pro') return 'pro';
    if (ov === 'ultra_5x' || ov === 'ultra 5x' || ov === 'ultra-5x' || ov === '5x') return 'ultra_5x';
    if (ov === 'ultra_20x' || ov === 'ultra 20x' || ov === 'ultra-20x' || ov === '20x') return 'ultra_20x';
    if (ov === 'ultra' || ov === 'google ai ultra') return 'ultra';
    const tk = typeof tierKey === 'string' ? tierKey.trim().toLowerCase() : '';
    const mult = Number(multiplier);
    if (tk === 'free') return 'free';
    if (tk === 'plus') return 'plus';
    if (tk === 'pro') return 'pro';
    if (tk === 'ultra_5x' || tk === 'ultra 5x' || tk === 'ultra-5x') return 'ultra_5x';
    if (tk === 'ultra_20x' || tk === 'ultra 20x' || tk === 'ultra-20x') return 'ultra_20x';
    if (tk === 'ultra') {
      if (mult === 5) return 'ultra_5x';
      if (mult === 20) return 'ultra_20x';
      return 'ultra';
    }
    return 'unknown';
  }

  function getPlanTierSpec(specKey) {
    return SUBSCRIPTION_TIER_SPECS[specKey] || null;
  }

  /**
   * 查询指定地区 + 指定套餐的官方参考月价（2026-11 二维矩阵优先，其余地区按 USD 参考价换算）
   */
  function getRegionPlanReferencePrice(regionOrPreset, specKey = 'pro') {
    const preset = (typeof regionOrPreset === 'string')
      ? findRegionPreset(regionOrPreset)
      : (regionOrPreset && typeof regionOrPreset === 'object' ? regionOrPreset : null);
    const sk = (specKey && SUBSCRIPTION_TIER_SPECS[specKey]) ? specKey : 'pro';
    if (sk === 'free') {
      return {
        available: true,
        isRange: false,
        monthlyPrice: 0,
        currency: preset?.currency || 'USD',
        symbol: preset?.symbol || '$',
        source: 'preset_region'
      };
    }
    if (sk === 'ultra') {
      return {
        available: false,
        isRange: true,
        monthlyPrice: null,
        minUsd: 99.99,
        maxUsd: 199.99,
        currency: preset?.currency || 'USD',
        symbol: preset?.symbol || '$',
        source: 'unknown'
      };
    }
    if (!preset) {
      const spec = SUBSCRIPTION_TIER_SPECS[sk];
      return {
        available: spec && spec.officialPriceUSD !== null && spec.officialPriceUSD !== undefined,
        isRange: false,
        monthlyPrice: spec?.officialPriceUSD ?? null,
        currency: 'USD',
        symbol: '$',
        source: 'official_reference'
      };
    }
    const matrixRow = SUBSCRIPTION_TIER_REGION_PRICES[preset.id];
    if (matrixRow && matrixRow[sk] !== undefined) {
      return {
        available: true,
        isRange: false,
        monthlyPrice: Number(matrixRow[sk]),
        currency: matrixRow.currency,
        symbol: matrixRow.symbol || preset.symbol || (CURRENCY_SYMBOLS[matrixRow.currency] || '$'),
        source: 'preset_region'
      };
    }
    if (sk === 'pro' && Number.isFinite(Number(preset.monthlyPrice))) {
      return {
        available: true,
        isRange: false,
        monthlyPrice: Number(preset.monthlyPrice),
        currency: preset.currency,
        symbol: preset.symbol || (CURRENCY_SYMBOLS[preset.currency] || '$'),
        source: 'preset_region'
      };
    }
    const spec = SUBSCRIPTION_TIER_SPECS[sk];
    if (spec && Number.isFinite(Number(spec.officialPriceUSD))) {
      const usdRef = Number(spec.officialPriceUSD);
      const converted = preset.currency === 'USD'
        ? usdRef
        : convertCurrency(usdRef, 'USD', preset.currency, preset.id);
      if (converted !== null && Number.isFinite(converted)) {
        const rounded = (preset.currency === 'JPY' || preset.currency === 'KRW' || preset.currency === 'VND' || preset.currency === 'IDR' || preset.currency === 'CLP' || preset.currency === 'COP' || preset.currency === 'HUF' || preset.currency === 'TWD' || preset.currency === 'INR' || preset.currency === 'NGN')
          ? Math.round(converted)
          : Number(converted.toFixed(2));
        return {
          available: true,
          isRange: false,
          monthlyPrice: rounded,
          currency: preset.currency,
          symbol: preset.symbol || (CURRENCY_SYMBOLS[preset.currency] || '$'),
          source: 'preset_converted'
        };
      }
    }
    return {
      available: false,
      isRange: false,
      monthlyPrice: null,
      currency: preset.currency || 'USD',
      symbol: preset.symbol || '$',
      source: 'unknown'
    };
  }

  function findRegionPreset(regionQuery) {
    if (!regionQuery || typeof regionQuery !== 'string') return null;
    const raw = regionQuery.trim();
    if (!raw) return null;
    const q = raw.toLowerCase();
    const stripped = raw.replace(/\s*\([A-Za-z]{2,4}\)\s*$/i, '').trim().toLowerCase();
    return SUBSCRIPTION_REGIONS_PRESET.find(r =>
      r.id.toLowerCase() === q ||
      r.name.toLowerCase() === q ||
      (r.nameTw && r.nameTw.toLowerCase() === q) ||
      (r.nameEn && r.nameEn.toLowerCase() === q) ||
      (stripped && (
        r.name.toLowerCase() === stripped ||
        (r.nameTw && r.nameTw.toLowerCase() === stripped) ||
        (r.nameEn && r.nameEn.toLowerCase() === stripped)
      )) ||
      r.aliases.some(a => a.toLowerCase() === q || q.includes(a.toLowerCase()))
    ) || null;
  }

  function resolveCurrencyRateToCNY(currency, regionQuery = null) {
    let cur = String(currency || '').toUpperCase();
    if (cur === 'NTD') cur = 'TWD';
    if (cur === 'CNY') return 1.0;
    let preset = findRegionPreset(regionQuery);
    if (!preset || (cur && preset.currency !== cur)) {
      preset = SUBSCRIPTION_REGIONS_PRESET.find(r => r.currency === cur);
    }
    if (preset && preset.rateToCNY) return preset.rateToCNY;
    if (cur === 'USD') return 6.72;
    if (cur === 'HKD') return 0.857;
    if (cur === 'TWD') return 0.21;
    if (cur === 'JPY') return 0.0425;
    if (cur === 'EUR') return 7.52;
    if (cur === 'GBP') return 8.75;
    return null;
  }

  function convertToCNY(amount, currency, regionQuery = null) {
    if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return null;
    const num = Number(amount);
    if (num === 0) return 0;
    const rate = resolveCurrencyRateToCNY(currency, regionQuery);
    if (!rate) return null;
    return Number((num * rate).toFixed(2));
  }

  /**
   * 跨币种通用换算（依托 CNY 基准静态汇率，支持 USD / HKD / TWD / CNY 及全部预设地区币种）。
   */
  function convertCurrency(amount, fromCurrency, toCurrency, regionQuery = null) {
    if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return null;
    const num = Number(amount);
    if (num === 0) return 0;
    let from = String(fromCurrency || 'USD').trim().toUpperCase();
    let to = String(toCurrency || 'USD').trim().toUpperCase();
    if (from === 'NTD') from = 'TWD';
    if (to === 'NTD') to = 'TWD';
    if (from === to) return Number(num.toFixed(2));
    const fromRate = resolveCurrencyRateToCNY(from, regionQuery);
    const toRate = resolveCurrencyRateToCNY(to, null);
    if (!fromRate || !toRate) return null;
    return Number(((num * fromRate) / toRate).toFixed(2));
  }

  function resolveEffectivePlanStatus(livePlanStatus, customSettings, options = {}) {
    const rawLive = livePlanStatus && typeof livePlanStatus === 'object' ? livePlanStatus : null;
    const rawCustom = customSettings && typeof customSettings === 'object' ? customSettings : null;
    const cachedLive = options.cachedLivePlan && typeof options.cachedLivePlan === 'object' ? options.cachedLivePlan : null;

    // 当前账号标识
    const currentEmail = rawLive?.email || options.currentEmail || cachedLive?.email || null;
    const customAccount = rawCustom?.email || rawCustom?.account || null;

    // 账号隔离验证：若自定义设置声明了具体账号（非 default），且与当前账号（非 default）不匹配，则不得套用
    const normCustomAcc = customAccount ? String(customAccount).trim().toLowerCase() : '';
    const normCurrentEmail = currentEmail ? String(currentEmail).trim().toLowerCase() : '';
    const isCustomAccountMatched = !normCustomAcc || normCustomAcc === 'default' || !normCurrentEmail || normCurrentEmail === 'default' || normCustomAcc === normCurrentEmail;
    const effectiveCustom = isCustomAccountMatched ? rawCustom : null;

    // 1. 套餐名称与识别状态
    let status = 'unidentified';
    let tierKey = 'unknown';
    let tierName = '未知';
    let tierId = null;
    let teamsTier = null;
    let planName = '未知';
    let tierSource = 'unknown';
    let multiplier = rawLive?.multiplier || cachedLive?.multiplier || null;

    const rawTierOverride = effectiveCustom?.planTierOverride || effectiveCustom?.tierOverride || effectiveCustom?.planTier || null;
    const normTierOverride = (typeof rawTierOverride === 'string' && rawTierOverride.trim() && rawTierOverride.trim().toLowerCase() !== 'auto')
      ? rawTierOverride.trim()
      : null;

    const sanitizeTierDisplayName = (rawName) => String(rawName || '')
      .replace(/\s*[（(]([^）)]+)[）)]/g, (_, inner) => (/^\s*\d+x\s*$/i.test(inner) ? ` ${inner.trim().toLowerCase()}` : ''))
      .replace(/\s+/g, ' ')
      .trim();
    if (normTierOverride) {
      status = (rawLive && rawLive.status === 'identified') ? 'identified' : 'custom';
      tierSource = 'custom';
      tierId = rawLive?.tierId || cachedLive?.tierId || null;
      teamsTier = rawLive?.teamsTier || cachedLive?.teamsTier || null;
      const lowerOverride = normTierOverride.toLowerCase();

      if (lowerOverride === 'free' || lowerOverride === 'teams_tier_free') {
        tierKey = 'free';
        tierName = 'Free';
        planName = 'Free';
        multiplier = null;
      } else if (lowerOverride === 'pro' || lowerOverride === 'teams_tier_pro') {
        tierKey = 'pro';
        tierName = 'Google AI Pro';
        planName = 'Google AI Pro';
        multiplier = 1;
      } else if (lowerOverride === 'plus' || lowerOverride === 'teams_tier_plus') {
        tierKey = 'plus';
        tierName = 'Google AI Plus';
        planName = 'Google AI Plus';
        multiplier = null;
      } else if (lowerOverride === 'ultra_5x' || lowerOverride === 'ultra 5x' || lowerOverride === 'ultra-5x' || lowerOverride === '5x') {
        tierKey = 'ultra';
        tierName = 'Google AI Ultra 5x';
        planName = 'Google AI Ultra 5x';
        multiplier = 5;
      } else if (lowerOverride === 'ultra_20x' || lowerOverride === 'ultra 20x' || lowerOverride === 'ultra-20x' || lowerOverride === '20x') {
        tierKey = 'ultra';
        tierName = 'Google AI Ultra 20x';
        planName = 'Google AI Ultra 20x';
        multiplier = 20;
      } else if (lowerOverride === 'ultra' || lowerOverride === 'google ai ultra') {
        tierKey = 'ultra';
        tierName = 'Google AI Ultra';
        planName = 'Google AI Ultra';
        multiplier = null;
      } else {
        const multMatch = normTierOverride.match(/(\d+x)/i);
        if (/ultra/i.test(normTierOverride)) {
          tierKey = 'ultra';
          if (multMatch) {
            multiplier = parseInt(multMatch[1], 10);
            tierName = `Google AI Ultra ${multMatch[1].toLowerCase()}`;
          } else {
            tierName = sanitizeTierDisplayName(normTierOverride);
          }
        } else {
          tierKey = 'custom';
          tierName = normTierOverride;
        }
        planName = tierName;
      }
    } else if (rawLive && rawLive.status === 'identified' && rawLive.tierKey !== 'unknown') {
      status = 'identified';
      tierKey = rawLive.tierKey;
      tierName = sanitizeTierDisplayName(rawLive.tierName) || rawLive.tierName;
      tierId = rawLive.tierId;
      teamsTier = rawLive.teamsTier || null;
      planName = rawLive.planName || tierName;
      tierSource = 'live';
      multiplier = rawLive.multiplier || multiplier;
    } else if (effectiveCustom && effectiveCustom.tierName) {
      status = 'custom';
      tierKey = effectiveCustom.tierKey || 'custom';
      tierName = sanitizeTierDisplayName(effectiveCustom.tierName);
      tierId = effectiveCustom.tierId || rawLive?.tierId || cachedLive?.tierId || null;
      teamsTier = effectiveCustom.teamsTier || rawLive?.teamsTier || cachedLive?.teamsTier || null;
      planName = tierName;
      tierSource = 'custom';
    } else if (cachedLive && cachedLive.status === 'identified' && cachedLive.tierKey !== 'unknown') {
      status = 'identified';
      tierKey = cachedLive.tierKey;
      tierName = sanitizeTierDisplayName(cachedLive.tierName) || cachedLive.tierName;
      tierId = cachedLive.tierId;
      teamsTier = cachedLive.teamsTier || null;
      planName = cachedLive.planName || tierName;
      tierSource = 'cached_live';
      multiplier = cachedLive.multiplier || multiplier;
    }
    const tierSpecKey = resolvePlanSpecKey(tierKey, multiplier, normTierOverride || tierName);
    const tierSpec = getPlanTierSpec(tierSpecKey);
    const liveTierSpecKey = (rawLive && rawLive.status === 'identified' && rawLive.tierKey !== 'unknown')
      ? resolvePlanSpecKey(rawLive.tierKey, rawLive.multiplier, rawLive.tierName)
      : ((cachedLive && cachedLive.status === 'identified' && cachedLive.tierKey !== 'unknown')
        ? resolvePlanSpecKey(cachedLive.tierKey, cachedLive.multiplier, cachedLive.tierName)
        : 'unknown');

    // 2A. 账号所在地区 (accountRegion / country) 独立取值：仅表示本地记录，不影响订阅国家与币种
    let country = '未知';
    let countrySource = 'unknown';
    const customAccVal = effectiveCustom?.accountRegion || effectiveCustom?.country;
    const isLiveCountryValid = rawLive?.country && rawLive.countrySource !== 'custom' && !String(rawLive.country).includes('未知');
    const isCachedCountryValid = cachedLive?.country && !String(cachedLive.country).includes('未知');
    if (isLiveCountryValid) {
      country = String(rawLive.country).trim();
      countrySource = 'live';
    } else if (customAccVal && typeof customAccVal === 'string' && customAccVal.trim() && !customAccVal.includes('未知')) {
      country = customAccVal.trim();
      countrySource = 'custom';
    } else if (isCachedCountryValid) {
      country = String(cachedLive.country).trim();
      countrySource = 'cached_live';
    }

    // 2B. 订阅国家 (subscriptionCountry / subscriptionRegion / region) 独立取值：购买/结算所在地区，允许与账号所在地区不同
    let region = '未知';
    let regionSource = 'unknown';
    const liveRegVal = rawLive?.subscriptionCountry || rawLive?.subscriptionRegion || rawLive?.region;
    const customRegVal = effectiveCustom?.subscriptionCountry || effectiveCustom?.subscriptionRegion || effectiveCustom?.region;
    const cachedRegVal = cachedLive?.subscriptionCountry || cachedLive?.subscriptionRegion || cachedLive?.region;
    const isLiveRegionValid = liveRegVal && rawLive?.regionSource !== 'custom' && rawLive?.regionSource !== 'preset_region' && !String(liveRegVal).includes('未知');
    const isCachedRegionValid = cachedRegVal && !String(cachedRegVal).includes('未知');

    if (isLiveRegionValid) {
      region = String(liveRegVal).trim();
      regionSource = 'live';
    } else if (customRegVal && typeof customRegVal === 'string' && customRegVal.trim() && !customRegVal.includes('未知')) {
      region = customRegVal.trim();
      regionSource = 'custom';
    } else if (isCachedRegionValid) {
      region = String(cachedRegVal).trim();
      regionSource = 'cached_live';
    }
    const subscriptionRegion = region;
    const subscriptionCountry = region;

    // 3. 订阅获取方式与活动有效期
    const customAcqId = effectiveCustom?.acquisitionSource || 'normal_paid';
    const presetAcq = SUBSCRIPTION_ACQUISITION_PRESETS.find(p => p.id === customAcqId) || null;
    const acquisitionSource = customAcqId;
    const acquisitionSourceName = effectiveCustom?.acquisitionSourceName || presetAcq?.name || '正常付费订阅';
    const acquisitionCategory = effectiveCustom?.acquisitionCategory || presetAcq?.category || 'paid';
    const validStartDate = effectiveCustom?.validStartDate || null;
    const validEndDate = effectiveCustom?.validEndDate || null;

    let isExpired = false;
    if (validEndDate && /^\d{4}-\d{2}-\d{2}$/.test(String(validEndDate))) {
      const today = getTodayLocalDateStr();
      if (String(validEndDate) < today) {
        isExpired = true;
      }
    }

    // 4. 订阅币种 (subscriptionCurrency / currency)、价格模式与实付价格解析
    // 明确区分两种价格模式：
    // 'preset': 跟随订阅国家参考价 (按所选国家实时派生参考定价与币种，不固定用户实付)
    // 'custom': 自定义实付金额 (尊重用户手动填写的金额，含 0 元，切换国家不覆盖)
    let priceMode = effectiveCustom?.priceMode;
    if (priceMode !== 'preset' && priceMode !== 'custom') {
      const hasCustomPaid = Boolean(effectiveCustom && (effectiveCustom.isZeroExtraCost || (effectiveCustom.actualPricePaid !== null && effectiveCustom.actualPricePaid !== undefined && effectiveCustom.actualPricePaid !== '')));
      if (effectiveCustom?.priceSource === 'preset_region') {
        priceMode = 'preset';
      } else if (hasCustomPaid && (effectiveCustom?.priceSource === 'custom' || !findRegionPreset(region) || effectiveCustom?.actualPricePaid !== findRegionPreset(region)?.monthlyPrice)) {
        priceMode = 'custom';
      } else {
        priceMode = 'preset';
      }
    }

    let actualPricePaid = null;
    let officialPriceMonthly = tierSpec?.officialPriceUSD ?? rawLive?.officialPriceMonthly ?? cachedLive?.officialPriceMonthly ?? null;
    const matchedRegionPreset = findRegionPreset(region);
    let rawCur = (effectiveCustom?.subscriptionCurrency || effectiveCustom?.currency) ? String(effectiveCustom.subscriptionCurrency || effectiveCustom.currency).trim().toUpperCase() : '';
    if (rawCur === 'NTD') rawCur = 'TWD';
    const isValidCustomCurrency = Boolean(rawCur && (CURRENCY_SYMBOLS[rawCur] || SUBSCRIPTION_REGIONS_PRESET.some(p => p.currency === rawCur)));
    // 显式锁定币种：明确声明为 custom 来源，或自定义模式下指定了币种，或币种与当前地区预设不一致且明确传入
    const isManualCurrency = isValidCustomCurrency && (
      effectiveCustom?.currencySource === 'custom' ||
      priceMode === 'custom' ||
      (matchedRegionPreset && rawCur !== matchedRegionPreset.currency && effectiveCustom?.currencySource !== 'preset_region')
    );

    let currency = 'USD';
    let currencySource = 'default';
    if (isManualCurrency) {
      currency = rawCur;
      currencySource = 'custom';
    } else if (matchedRegionPreset) {
      currency = matchedRegionPreset.currency;
      currencySource = 'preset_region';
    } else if (rawLive?.currency) {
      currency = rawLive.currency;
      currencySource = 'live';
    } else if (isValidCustomCurrency) {
      currency = rawCur;
      currencySource = 'custom';
    } else {
      currency = 'USD';
      currencySource = 'default';
    }
    if (currency === 'NTD') currency = 'TWD';
    if (!CURRENCY_SYMBOLS[currency]) currency = matchedRegionPreset?.currency || 'USD';

    const matchedCurrencyPreset = SUBSCRIPTION_REGIONS_PRESET.find(p => p.currency === currency);
    const curSymbol = CURRENCY_SYMBOLS[currency]
      || (matchedRegionPreset && matchedRegionPreset.currency === currency ? matchedRegionPreset.symbol : null)
      || (matchedCurrencyPreset ? matchedCurrencyPreset.symbol : null)
      || (currency + ' ');
    let billingCycle = '未知';
    let priceRangeNote = '未知';
    let isPriceEstimated = true;
    let priceSource = 'unknown';

    const isLivePaidValid = rawLive && rawLive.priceSource !== 'custom' && rawLive.priceSource !== 'preset_region' && rawLive.actualPricePaid !== null && rawLive.actualPricePaid !== undefined && Number.isFinite(Number(rawLive.actualPricePaid)) && Number(rawLive.actualPricePaid) >= 0;

    if (isLivePaidValid && !normTierOverride) {
      priceMode = 'live';
      actualPricePaid = Number(rawLive.actualPricePaid);
      isPriceEstimated = false;
      priceSource = 'live';
      billingCycle = rawLive.billingCycle || '月付';
      priceRangeNote = `${acquisitionSourceName} · 实际结算 ${curSymbol}${actualPricePaid} · ${billingCycle}`;
    } else if (priceMode === 'custom') {
      const isCustomZeroConfirmed = Boolean(effectiveCustom && (effectiveCustom.isZeroExtraCost || effectiveCustom.actualPricePaid === 0 || effectiveCustom.actualPricePaid === '0'));
      const isCustomPaidValid = Boolean(effectiveCustom && effectiveCustom.actualPricePaid !== null && effectiveCustom.actualPricePaid !== undefined && effectiveCustom.actualPricePaid !== '' && Number.isFinite(Number(effectiveCustom.actualPricePaid)) && Number(effectiveCustom.actualPricePaid) >= 0);

      if (isCustomZeroConfirmed) {
        actualPricePaid = 0;
        isPriceEstimated = false;
        priceSource = 'custom';
        billingCycle = effectiveCustom?.billingCycle || '随套餐赠送/免费';
        priceRangeNote = isExpired
          ? `${acquisitionSourceName} · 权益已到期`
          : `${acquisitionSourceName} · 订阅额外实付 ${curSymbol}0 · 用户确认`;
      } else if (isCustomPaidValid) {
        actualPricePaid = Number(effectiveCustom.actualPricePaid);
        isPriceEstimated = false;
        priceSource = 'custom';
        billingCycle = effectiveCustom.billingCycle || '月付';
        priceRangeNote = isExpired
          ? `${acquisitionSourceName} · 权益已到期`
          : `${acquisitionSourceName} · 用户实付 ${curSymbol}${actualPricePaid} · ${billingCycle}`;
      } else {
        actualPricePaid = null;
        isPriceEstimated = false;
        priceSource = 'custom';
        billingCycle = effectiveCustom?.billingCycle || '月付';
        priceRangeNote = `${acquisitionSourceName} · 待设置实付金额`;
      }
    } else {
      // priceMode === 'preset' 跟随订阅国家参考价，严格按二维矩阵派生；未指定子档的 Ultra 保持范围而不回退 Pro $19.99
      priceMode = 'preset';
      const effLookupSpecKey = (tierSpecKey === 'unknown' || tierSpecKey === 'custom') ? 'pro' : tierSpecKey;
      const isUnsplitUltra = effLookupSpecKey === 'ultra';
      if (effLookupSpecKey === 'free') {
        actualPricePaid = 0;
        officialPriceMonthly = 0;
        isPriceEstimated = false;
        priceSource = matchedRegionPreset ? 'preset_region' : 'official_reference';
        billingCycle = effectiveCustom?.billingCycle || '免费版';
        priceRangeNote = `${acquisitionSourceName} · ${curSymbol}0 · ${billingCycle}`;
      } else if (isUnsplitUltra) {
        actualPricePaid = null;
        officialPriceMonthly = null;
        isPriceEstimated = false;
        priceSource = 'unknown';
        billingCycle = effectiveCustom?.billingCycle || '月付';
        priceRangeNote = `${acquisitionSourceName} · $99.99–$199.99/月 · 待选择档位`;
      } else if (matchedRegionPreset && effLookupSpecKey !== 'unknown') {
        const refObj = getRegionPlanReferencePrice(matchedRegionPreset, effLookupSpecKey);
        if (refObj.available && refObj.monthlyPrice !== null) {
          actualPricePaid = Number(refObj.monthlyPrice);
          isPriceEstimated = true;
          priceSource = 'preset_region';
          billingCycle = effectiveCustom?.billingCycle || '月付';
          priceRangeNote = `${acquisitionSourceName} · 地区参考价 ${curSymbol}${actualPricePaid} · ${billingCycle}`;
        } else {
          actualPricePaid = null;
          isPriceEstimated = false;
          priceSource = 'unknown';
          billingCycle = effectiveCustom?.billingCycle || '月付';
          priceRangeNote = `${acquisitionSourceName} · 待设置订阅国家与价格`;
        }
      } else if (officialPriceMonthly !== null) {
        actualPricePaid = null;
        isPriceEstimated = true;
        priceSource = 'official_reference';
        billingCycle = '月付';
        priceRangeNote = `${acquisitionSourceName} · 官方参考价 $${officialPriceMonthly}/月`;
      } else {
        actualPricePaid = null;
        isPriceEstimated = false;
        priceSource = 'unknown';
        billingCycle = '未知';
        priceRangeNote = `${acquisitionSourceName} · 待设置订阅国家与价格`;
      }
    }

    // 5. 用户自定义备注（仅展示，不参与计算）
    const customNote = effectiveCustom?.customNote ? String(effectiveCustom.customNote).trim() : null;

    // 6. 额度池（自动识别/同档展示宿主实报；手动切换为其他套餐时切换至估算/基准并保留宿主实报副注）
    const promptCredits = rawLive?.promptCredits || cachedLive?.promptCredits || null;
    const flowCredits = rawLive?.flowCredits || cachedLive?.flowCredits || null;
    const hasHostLiveCredits = Boolean(
      (promptCredits && (promptCredits.available != null || promptCredits.monthly != null)) ||
      (flowCredits && (flowCredits.available != null || flowCredits.monthly != null))
    );
    const isManualTierOverride = Boolean(normTierOverride);
    const isDifferentFromHostTier = Boolean(
      isManualTierOverride && (!liveTierSpecKey || liveTierSpecKey === 'unknown' || liveTierSpecKey !== tierSpecKey)
    );
    const creditDisplayBasis = (isDifferentFromHostTier || (!hasHostLiveCredits && tierSpec))
      ? (tierSpecKey === 'pro' ? 'official_baseline' : 'plan_estimate')
      : 'host_live';
    const effectivePromptCredits = creditDisplayBasis === 'host_live'
      ? {
        available: promptCredits?.available ?? null,
        monthly: promptCredits?.monthly ?? tierSpec?.promptMonthly ?? null,
        basis: 'host_live',
        hostLive: promptCredits
      }
      : {
        available: null,
        monthly: tierSpec?.promptMonthly ?? null,
        basis: creditDisplayBasis,
        hostLive: hasHostLiveCredits ? promptCredits : null
      };
    const effectiveFlowCredits = creditDisplayBasis === 'host_live'
      ? {
        available: flowCredits?.available ?? null,
        monthly: flowCredits?.monthly ?? tierSpec?.flowPoolMonthly ?? null,
        officialText: tierSpec?.flowOfficialZh || null,
        basis: 'host_live',
        hostLive: flowCredits
      }
      : {
        available: null,
        monthly: tierSpec?.flowPoolMonthly ?? null,
        officialText: tierSpec?.flowOfficialZh || null,
        basis: creditDisplayBasis,
        hostLive: hasHostLiveCredits ? flowCredits : null
      };

    // 根据地区与币种自动折合人民币 CNY
    const rateRegion = (matchedRegionPreset && matchedRegionPreset.currency === currency) ? region : null;
    const effectiveRate = (matchedRegionPreset && matchedRegionPreset.currency === currency)
      ? matchedRegionPreset.rateToCNY
      : (matchedCurrencyPreset ? matchedCurrencyPreset.rateToCNY : (currency === 'USD' ? 6.72 : (currency === 'HKD' ? 0.857 : (currency === 'JPY' ? 0.0425 : (currency === 'CNY' ? 1.0 : null)))));
    const actualPricePaidCNY = actualPricePaid !== null ? convertToCNY(actualPricePaid, currency, rateRegion) : null;
    const actualPricePaidUSD = actualPricePaid !== null ? convertCurrency(actualPricePaid, currency, 'USD', rateRegion) : null;
    const cnyFormatted = actualPricePaidCNY !== null ? (currency === 'CNY' ? ('¥' + actualPricePaidCNY) : ('折合 ≈ ¥' + actualPricePaidCNY.toFixed(1) + ' CNY')) : null;

    if (actualPricePaidCNY !== null && actualPricePaid > 0 && currency !== 'CNY') {
      priceRangeNote += ' · ' + cnyFormatted;
    }

    return {
      status,
      tierKey,
      tierSpecKey,
      tierName,
      tierId,
      teamsTier,
      planName,
      planTierOverride: normTierOverride || 'auto',
      multiplier: multiplier || tierSpec?.multiplier || null,
      planSpec: tierSpec || null,
      email: currentEmail,
      accountRegion: country,
      country,
      countrySource,
      subscriptionCountry: region,
      subscriptionRegion,
      region,
      regionSource,
      regionPreset: matchedRegionPreset,
      subscriptionCurrency: currency,
      currency,
      currencySource,
      currencySymbol: curSymbol,
      actualPricePaidUSD,
      actualPricePaidCNY,
      cnyFormatted,
      exchangeRateToCNY: effectiveRate,
      billingCycle,
      acquisitionSource,
      acquisitionSourceName,
      acquisitionCategory,
      isZeroExtraCost: actualPricePaid === 0,
      validStartDate,
      validEndDate,
      isExpired,
      officialPriceMonthly,
      priceRangeNote,
      priceMode,
      actualPricePaid,
      isPriceEstimated,
      priceSource,
      customNote,
      promptCredits,
      flowCredits,
      creditDisplayBasis,
      effectivePromptCredits,
      effectiveFlowCredits,
      sources: {
        tier: tierSource,
        country: countrySource,
        region: regionSource,
        currency: currencySource,
        price: priceSource,
        acquisition: effectiveCustom?.acquisitionSource ? 'custom' : 'default'
      },
      hasCustomSettings: Boolean(effectiveCustom && (normTierOverride || effectiveCustom.country || effectiveCustom.region || effectiveCustom.subscriptionRegion || effectiveCustom.currency || effectiveCustom.actualPricePaid !== undefined || effectiveCustom.customNote || effectiveCustom.acquisitionSource)),
      pricingTableVerifiedDate: '2026-12',
      updatedAt: effectiveCustom?.updatedAt || rawLive?.updatedAt || new Date().toISOString()
    };
  }

  function normalizeTokenHistoryPayload(payload, options = {}) {
    if (!payload || typeof payload !== 'object') return null;
    const source = options.source || 'all';
    const todayStr = options.todayStr || getTodayLocalDateStr();
    const pricingDate = options.pricingDate || todayStr;
    const modelId = options.modelId || 'gemini-3.8-flash';

    const dailyMapBySource = payload.dailyMapBySource && typeof payload.dailyMapBySource === 'object'
      ? payload.dailyMapBySource
      : { all: payload.dailyMap || {}, desktop: {}, cli: {} };

    const targetMap = dailyMapBySource[source] || dailyMapBySource.all || payload.dailyMap || {};
    const normalizedMap = {};
    let hasFutureDailyEntries = false;
    for (const [k, rec] of Object.entries(targetMap)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !rec) continue;
      if (k > todayStr) hasFutureDailyEntries = true;
      normalizedMap[k] = {
        total: Number(rec.total) || 0,
        input: Number(rec.input) || 0,
        output: Number(rec.output) || 0,
        cache: Number(rec.cache) || 0,
        ...(Number(rec.cacheWrite) > 0 ? { cacheWrite: Number(rec.cacheWrite) } : {}),
        steps: Number(rec.steps) || 0
      };
    }

    const currentMonthPrefix = todayStr.slice(0, 7);
    const currentYearPrefix = todayStr.slice(0, 4);

    let grandTotalTokens = 0;
    let totalInputTokens = 0;
    let totalCacheWriteTokens = 0;
    let totalOutputTokens = 0;
    let totalCacheTokens = 0;
    let todayTokens = 0;
    let monthTokens = 0;
    let yearTokens = 0;
    let currentMonthInput = 0;
    let currentMonthCacheWrite = 0;
    let currentMonthOutput = 0;
    let currentMonthCache = 0;
    let activeDaysCount = 0;

    for (const [k, rec] of Object.entries(normalizedMap)) {
      if (k > todayStr) continue;
      if (rec.total > 0) activeDaysCount++;
      grandTotalTokens += rec.total;
      totalInputTokens += rec.input;
      totalCacheWriteTokens += Number(rec.cacheWrite) || 0;
      totalOutputTokens += rec.output;
      totalCacheTokens += rec.cache;

      if (k === todayStr) todayTokens += rec.total;
      if (k.startsWith(currentMonthPrefix)) {
        monthTokens += rec.total;
        currentMonthInput += rec.input;
        currentMonthCacheWrite += Number(rec.cacheWrite) || 0;
        currentMonthOutput += rec.output;
        currentMonthCache += rec.cache;
      }
      if (k.startsWith(currentYearPrefix)) {
        yearTokens += rec.total;
      }
    }

    const rawSum = payload.summary || {};
    const isScopedAccountView = Boolean(options.scopedAccountView || payload.scopedAccountView);
    if (source === 'all' && !isScopedAccountView && !hasFutureDailyEntries) {
      if (Number(rawSum.totalInputTokens) > totalInputTokens) totalInputTokens = Number(rawSum.totalInputTokens);
      if (Number(rawSum.totalOutputTokens) > totalOutputTokens) totalOutputTokens = Number(rawSum.totalOutputTokens);
      if (Number(rawSum.totalCacheTokens) > totalCacheTokens) totalCacheTokens = Number(rawSum.totalCacheTokens);
      if (Number(rawSum.grandTotalTokens) > grandTotalTokens) grandTotalTokens = Number(rawSum.grandTotalTokens);
      if (Number(rawSum.currentMonthInput) > currentMonthInput) currentMonthInput = Number(rawSum.currentMonthInput);
      if (Number(rawSum.currentMonthOutput) > currentMonthOutput) currentMonthOutput = Number(rawSum.currentMonthOutput);
      if (Number(rawSum.currentMonthCache) > currentMonthCache) currentMonthCache = Number(rawSum.currentMonthCache);
      if (Number(rawSum.monthTokens) > monthTokens) monthTokens = Number(rawSum.monthTokens);
    }

    const refMonth = payload.referenceCost?.currentMonth;
    const refAll = payload.referenceCost?.all;
    if (refMonth && !isScopedAccountView && !hasFutureDailyEntries) {
      if (refMonth.inputTokens && !currentMonthInput) currentMonthInput = Number(refMonth.inputTokens);
      if (refMonth.cacheTokens && !currentMonthCache) currentMonthCache = Number(refMonth.cacheTokens);
      if (refMonth.outputTokens && !currentMonthOutput) currentMonthOutput = Number(refMonth.outputTokens);
      if (refMonth.totalTokens && !monthTokens) monthTokens = Number(refMonth.totalTokens);
      else if (!monthTokens && (currentMonthInput || currentMonthOutput || currentMonthCache)) {
        monthTokens = currentMonthInput + currentMonthOutput + currentMonthCache;
      }
    }
    if (refAll && !isScopedAccountView && !hasFutureDailyEntries) {
      if (refAll.inputTokens && !totalInputTokens) totalInputTokens = Number(refAll.inputTokens);
      if (refAll.cacheTokens && !totalCacheTokens) totalCacheTokens = Number(refAll.cacheTokens);
      if (refAll.outputTokens && !totalOutputTokens) totalOutputTokens = Number(refAll.outputTokens);
      if (refAll.totalTokens && !grandTotalTokens) grandTotalTokens = Number(refAll.totalTokens);
      else if (!grandTotalTokens && (totalInputTokens || totalOutputTokens || totalCacheTokens)) {
        grandTotalTokens = totalInputTokens + totalOutputTokens + totalCacheTokens;
      }
    }

    const allCacheStats = summarizeDailyMapCacheStats(normalizedMap, '', todayStr);
    const monthCacheStats = summarizeDailyMapCacheStats(normalizedMap, currentMonthPrefix, todayStr);
    const cacheReadStatsBySource = (!hasFutureDailyEntries && payload.cacheReadStatsBySource && typeof payload.cacheReadStatsBySource === 'object')
      ? payload.cacheReadStatsBySource
      : {
        all: summarizeDailyMapCacheStats(dailyMapBySource.all || normalizedMap, '', todayStr),
        desktop: summarizeDailyMapCacheStats(dailyMapBySource.desktop || {}, '', todayStr),
        cli: summarizeDailyMapCacheStats(dailyMapBySource.cli || {}, '', todayStr)
      };

    const rawConvs = Object.prototype.hasOwnProperty.call(rawSum, 'totalConversations')
      ? Number(rawSum.totalConversations)
      : null;
    const activeKeysSorted = Object.keys(normalizedMap)
      .filter(k => k <= todayStr && normalizedMap[k] && normalizedMap[k].total > 0)
      .sort();
    const computedFirstUseDate = activeKeysSorted.length > 0 ? activeKeysSorted[0] : null;
    const rawDeclaredFirstUseDate = Object.prototype.hasOwnProperty.call(payload, 'firstUseDate')
      ? (payload.firstUseDate || null)
      : (rawSum.firstUseDate || null);
    const declaredFirstUseDate = (rawDeclaredFirstUseDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDeclaredFirstUseDate) && rawDeclaredFirstUseDate <= todayStr)
      ? rawDeclaredFirstUseDate
      : null;
    // 切换账号或切换数据来源时，首次记录日期必须严格收敛到当前筛选范围的真实有效日期
    const effectiveFirstUseDate = (isScopedAccountView || source !== 'all')
      ? computedFirstUseDate
      : (declaredFirstUseDate && computedFirstUseDate
        ? (computedFirstUseDate < declaredFirstUseDate ? computedFirstUseDate : declaredFirstUseDate)
        : (declaredFirstUseDate || computedFirstUseDate || null));
    const effectiveConversations = (source !== 'all' && grandTotalTokens === 0 && activeDaysCount === 0)
      ? 0
      : ((rawConvs !== null && Number.isFinite(rawConvs)) ? rawConvs : activeDaysCount);
    const summary = {
      grandTotalTokens,
      totalInputTokens,
      totalOutputTokens,
      totalCacheTokens,
      todayTokens,
      monthTokens,
      yearTokens,
      currentMonthInput,
      currentMonthOutput,
      currentMonthCache,
      activeDaysCount,
      totalConversations: effectiveConversations,
      firstUseDate: effectiveFirstUseDate,
      cacheReadStats: allCacheStats,
      currentMonthCacheReadStats: monthCacheStats
    };

    let referenceCost = (source !== 'all' && payload.referenceCostBySource?.[source])
      ? payload.referenceCostBySource[source]
      : (source === 'all' ? payload.referenceCost : null);
    if (hasFutureDailyEntries || !referenceCost || !referenceCost.all || !referenceCost.currentMonth) {
      const scopedCostAll = payload.costEstimateBySource?.[source] || (source === 'all' ? payload.costEstimate : null);
      const scopedCostMonth = payload.costEstimateCurrentMonthBySource?.[source] || (source === 'all' ? payload.costEstimateCurrentMonth : null);
      const pureAllIn = totalCacheWriteTokens > 0 ? Math.max(0, totalInputTokens - totalCacheWriteTokens) : totalInputTokens;
      const pureMonthIn = currentMonthCacheWrite > 0 ? Math.max(0, currentMonthInput - currentMonthCacheWrite) : currentMonthInput;
      const calcRefAll = calculateReferenceModelCost({
        inputTokens: pureAllIn,
        cacheWriteTokens: totalCacheWriteTokens,
        outputTokens: totalOutputTokens,
        cacheTokens: totalCacheTokens,
        totalTokens: grandTotalTokens
      }, modelId, { pricingDate, mode: 'all', isAggregate: true });

      const calcRefMonth = calculateReferenceModelCost({
        inputTokens: pureMonthIn,
        cacheWriteTokens: currentMonthCacheWrite,
        outputTokens: currentMonthOutput,
        cacheTokens: currentMonthCache,
        totalTokens: monthTokens
      }, modelId, { pricingDate, mode: 'all', isAggregate: true });

      const calcRefHybrid = scopedCostAll
        ? calculateReferenceModelCost({
          inputTokens: pureAllIn,
          cacheWriteTokens: totalCacheWriteTokens,
          outputTokens: totalOutputTokens,
          cacheTokens: totalCacheTokens,
          totalTokens: grandTotalTokens
        }, modelId, {
          pricingDate,
          mode: 'unpriced_only',
          isAggregate: true,
          knownUsage: {
            byCategory: scopedCostAll.byCategory,
            failedByCategory: scopedCostAll.failedByCategory,
            costUSD: scopedCostAll.pricedCostUSD || 0
          }
        })
        : calcRefAll;

      const calcRefMonthHybrid = scopedCostMonth
        ? calculateReferenceModelCost({
          inputTokens: pureMonthIn,
          cacheWriteTokens: currentMonthCacheWrite,
          outputTokens: currentMonthOutput,
          cacheTokens: currentMonthCache,
          totalTokens: monthTokens
        }, modelId, {
          pricingDate,
          mode: 'unpriced_only',
          isAggregate: true,
          knownUsage: {
            byCategory: scopedCostMonth.byCategory,
            failedByCategory: scopedCostMonth.failedByCategory,
            costUSD: scopedCostMonth.pricedCostUSD || 0
          }
        })
        : calcRefMonth;

      referenceCost = {
        all: calcRefAll,
        currentMonth: calcRefMonth,
        hybrid: (!hasFutureDailyEntries && referenceCost?.hybrid) || calcRefHybrid,
        currentMonthHybrid: (!hasFutureDailyEntries && referenceCost?.currentMonthHybrid) || calcRefMonthHybrid
      };
    }

    const dailyModelMapBySource = payload.dailyModelMapBySource && typeof payload.dailyModelMapBySource === 'object'
      ? payload.dailyModelMapBySource
      : null;
    const dailyModelMap = dailyModelMapBySource
      ? (dailyModelMapBySource[source] || dailyModelMapBySource.all || {})
      : (payload.dailyModelMap || {});
    const dailyCostBySource = payload.dailyCostBySource && typeof payload.dailyCostBySource === 'object'
      ? payload.dailyCostBySource
      : null;
    const dailyCostMap = dailyCostBySource
      ? (dailyCostBySource[source] || dailyCostBySource.all || {})
      : (payload.dailyCostMap || null);

    return {
      schemaVersion: payload.schemaVersion || '0.8.8',
      version: payload.version || '0.8.8',
      updatedAt: payload.updatedAt || '',
      firstUseDate: summary.firstUseDate,
      currentPeriod: payload.currentPeriod || {
        key: currentMonthPrefix,
        periodType: 'calendar_month',
        label: currentMonthPrefix,
        isCurrentMonth: true
      },
      planStatus: payload.planStatus || null,
      rawPlanStatus: payload.rawPlanStatus || payload.planStatus || null,
      customPlanSettings: payload.customPlanSettings || null,
      costEstimate: (source !== 'all' && payload.costEstimateBySource?.[source]) ? payload.costEstimateBySource[source] : (payload.costEstimate || null),
      costEstimateCurrentMonth: (source !== 'all' && payload.costEstimateCurrentMonthBySource?.[source]) ? payload.costEstimateCurrentMonthBySource[source] : (payload.costEstimateCurrentMonth || null),
      costEstimateBySource: payload.costEstimateBySource || null,
      costEstimateCurrentMonthBySource: payload.costEstimateCurrentMonthBySource || null,
      referenceCost,
      referenceCostBySource: payload.referenceCostBySource || null,
      summary,
      cacheReadStatsBySource,
      dailyMap: normalizedMap,
      dailyMapBySource,
      dailyModelMap,
      dailyModelMapBySource,
      dailyCostMap,
      dailyCostBySource,
      dynamicModelAliases: payload.dynamicModelAliases || null,
      modelMetaByKey: payload.modelMetaByKey || null
    };
  }

  /**
   * 按周期统计级别映射热力图 5 档色阶 (0..4)
   * @param {number} value - 当前 Token 用量
   * @param {'day'|'week'|'month'} [kind='day'] - 统计周期
   * @param {number} [maxInWindow=0] - 本窗口最大值 (week/month 模式下用于相对分位计算)
   * @returns {number} 0..4 对应的档位索引
   *
   * 分位策略说明：
   * - day: 采用每日绝对阈值 (0, <3M, <15M, <60M, >=60M)，保障单日细粒度用量感知。
   * - week / month: 采用相对本窗口最大值分位 (0: 0, <=25%: 1, <=50%: 2, <=75%: 3, >75%: 4)，
   *   自适应对比不同周期用量，避免月/周用量套用日阈值造成全部打满峰值色阶。
   */
  function getLvlForRange(value, kind = 'day', maxInWindow = 0) {
    const v = Number(value) || 0;
    if (v <= 0) return 0;
    if (kind === 'day') {
      if (v < 3e6) return 1;
      if (v < 15e6) return 2;
      if (v < 60e6) return 3;
      return 4;
    }
    const max = Number(maxInWindow) || 0;
    if (max <= 0) return 1;
    const ratio = v / max;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.50) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  }

  /**
   * 计算 PDF v0.8.8 最终推荐的混合非线性响应 f(V, V_anchor) ∈ [0, 1]
   * 公式: f(V) = 0.35 * ((log10(max(c, 10)) - 1) / (log10(Va) - 1)) + 0.65 * (c / Va)^0.42
   * 其中 c = min(V, Va)
   */
  function computeMixedScaleResponse(value, anchor = 100e6) {
    const v = Number(value);
    const va = Number(anchor);
    if (!Number.isFinite(v) || v <= 0 || !Number.isFinite(va) || va <= 10) return 0;
    const c = Math.min(v, va);
    const denom = Math.log10(va) - 1;
    if (denom <= 0) return 0;
    const logTerm = Math.max(0, (Math.log10(Math.max(c, 10)) - 1) / denom);
    const powTerm = Math.pow(c / va, 0.42);
    const f = 0.35 * logTerm + 0.65 * powTerm;
    if (!Number.isFinite(f)) return 0;
    return Math.max(0, Math.min(1, f));
  }

  const YEARLY_BUBBLE_ANCHORS = [
    { anchor: 100e3, sizePx: 24 },
    { anchor: 1e6, sizePx: 32 },
    { anchor: 10e6, sizePx: 40 },
    { anchor: 100e6, sizePx: 49 },
    { anchor: 1e9, sizePx: 58 }
  ];

  const DAILY_BAR_ANCHORS = [
    { anchor: 100e3, ratio: 0.38 },
    { anchor: 1e6, ratio: 0.52 },
    { anchor: 10e6, ratio: 0.68 },
    { anchor: 100e6, ratio: 0.84 },
    { anchor: 500e6, ratio: 1.0 }
  ];

  const WEEKLY_BAR_ANCHORS = [
    { anchor: 400e3, ratio: 0.38 },
    { anchor: 4e6, ratio: 0.52 },
    { anchor: 40e6, ratio: 0.68 },
    { anchor: 400e6, ratio: 0.84 },
    { anchor: 2e9, ratio: 1.0 }
  ];

  /**
   * 跨档单调分锚点连续插值核心：
   * 保留 35% 对数 + 65% 幂律 (0.42 指数) 混合形态；每段均从上一个锚点尺寸平滑接起，
   * 不因窗口跨入更高包络而缩小自身或其它同值数据点，达到物理上限后封顶并标记 overflow。
   */
  function computePiecewiseAnchorScale(value, anchors, minPx, zeroPx = 0) {
    const v = Number(value);
    if (!Number.isFinite(v) || v <= 0) {
      return { size: zeroPx, response: 0, overflow: false };
    }
    const list = Array.isArray(anchors) && anchors.length ? anchors : [{ anchor: 1e9, size: 58 }];
    const topItem = list[list.length - 1];
    const topAnchor = topItem.anchor;
    const topSize = topItem.size;
    const overflow = v > topAnchor;
    const clamped = Math.min(v, topAnchor);

    let outSize = topSize;
    for (let i = 0; i < list.length; i++) {
      const curr = list[i];
      if (clamped <= curr.anchor) {
        const prevA = i === 0 ? 0 : list[i - 1].anchor;
        const prevY = i === 0 ? minPx : list[i - 1].size;
        let t = 0;
        if (i === 0) {
          const denom = Math.log10(curr.anchor) - 1;
          const lt = (clamped <= 10 || denom <= 0)
            ? 0
            : Math.max(0, (Math.log10(clamped) - 1) / denom);
          const pt = Math.pow(clamped / curr.anchor, 0.42);
          t = 0.35 * lt + 0.65 * pt;
        } else {
          const lt = (Math.log10(clamped) - Math.log10(prevA)) / (Math.log10(curr.anchor) - Math.log10(prevA));
          const pPrev = Math.pow(prevA, 0.42);
          const pCurr = Math.pow(curr.anchor, 0.42);
          const pt = (Math.pow(clamped, 0.42) - pPrev) / (pCurr - pPrev);
          t = 0.35 * lt + 0.65 * pt;
        }
        t = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
        outSize = prevY + (curr.size - prevY) * t;
        break;
      }
    }
    const span = Math.max(1e-6, topSize - minPx);
    return {
      size: outSize,
      response: Math.max(0, Math.min(1, (outSize - minPx) / span)),
      overflow
    };
  }

  /**
   * 固定色彩插值响应 f ∈ [0, 1]（不随当前窗口最大包络变化而褪色或降档）
   */
  function computeColorScaleResponse(value, mode = 'heat') {
    const v = Number(value) || 0;
    if (v <= 0) return 0;
    if (mode === 'yearly') {
      const anchors = YEARLY_BUBBLE_ANCHORS.map((x) => ({ anchor: x.anchor, size: x.sizePx }));
      return computePiecewiseAnchorScale(v, anchors, 8.0, 5.0).response;
    }
    if (mode === 'weekly') {
      const anchors = WEEKLY_BAR_ANCHORS.map((x) => ({ anchor: x.anchor, size: x.ratio * 96 }));
      return computePiecewiseAnchorScale(v, anchors, 3.0, 0).response;
    }
    return computeMixedScaleResponse(v, 100e6);
  }

  /**
   * 按当前窗口最大值返回量级包络参数：
   * 包络决定参考圆、右侧刻度线与超量标识；图形尺寸与刻度线坐标均调用同一套连续分锚点映射。
   * mode: 'yearly' | 'dailyBar' | 'weekly' | 'heat'
   */
  function resolveScaleEnvelope(windowMax, mode = 'yearly') {
    const maxVal = Math.max(0, Number(windowMax) || 0);
    if (mode === 'heat') {
      return {
        mode: 'heat',
        tier: 'heat-100M',
        label: '100M',
        anchor: 100e6,
        dCap: 58,
        hCap: 1.0,
        overflow: maxVal > 100e6,
        overflowThreshold: 100e6,
        refTicks: [100e3, 1e6, 10e6, 100e6]
      };
    }

    if (mode === 'weekly') {
      if (maxVal <= 400e3) {
        return { mode: 'weekly', tier: '400K', label: '400K', anchor: 400e3, hCap: 0.38, overflow: false, overflowThreshold: 2e9, refTicks: [40e3, 400e3] };
      }
      if (maxVal <= 4e6) {
        return { mode: 'weekly', tier: '4M', label: '4M', anchor: 4e6, hCap: 0.52, overflow: false, overflowThreshold: 2e9, refTicks: [400e3, 4e6] };
      }
      if (maxVal <= 40e6) {
        return { mode: 'weekly', tier: '40M', label: '40M', anchor: 40e6, hCap: 0.68, overflow: false, overflowThreshold: 2e9, refTicks: [4e6, 40e6] };
      }
      if (maxVal <= 400e6) {
        return { mode: 'weekly', tier: '400M', label: '400M', anchor: 400e6, hCap: 0.84, overflow: false, overflowThreshold: 2e9, refTicks: [4e6, 40e6, 400e6] };
      }
      if (maxVal <= 2e9) {
        return { mode: 'weekly', tier: '2B', label: '2B', anchor: 2e9, hCap: 1.0, overflow: false, overflowThreshold: 2e9, refTicks: [4e6, 40e6, 400e6, 2e9] };
      }
      return { mode: 'weekly', tier: '2B+', label: '2B+', anchor: 2e9, hCap: 1.0, overflow: true, overflowThreshold: 2e9, refTicks: [4e6, 40e6, 400e6, 2e9] };
    }

    if (mode === 'dailyBar') {
      if (maxVal <= 100e3) {
        return { mode: 'dailyBar', tier: '100K', label: '100K', anchor: 100e3, hCap: 0.38, overflow: false, overflowThreshold: 500e6, refTicks: [10e3, 100e3] };
      }
      if (maxVal <= 1e6) {
        return { mode: 'dailyBar', tier: '1M', label: '1M', anchor: 1e6, hCap: 0.52, overflow: false, overflowThreshold: 500e6, refTicks: [10e3, 100e3, 1e6] };
      }
      if (maxVal <= 10e6) {
        return { mode: 'dailyBar', tier: '10M', label: '10M', anchor: 10e6, hCap: 0.68, overflow: false, overflowThreshold: 500e6, refTicks: [100e3, 1e6, 10e6] };
      }
      if (maxVal <= 100e6) {
        return { mode: 'dailyBar', tier: '100M', label: '100M', anchor: 100e6, hCap: 0.84, overflow: false, overflowThreshold: 500e6, refTicks: [1e6, 10e6, 100e6] };
      }
      if (maxVal <= 500e6) {
        return { mode: 'dailyBar', tier: '500M', label: '500M', anchor: 500e6, hCap: 1.0, overflow: false, overflowThreshold: 500e6, refTicks: [1e6, 10e6, 100e6, 500e6] };
      }
      return { mode: 'dailyBar', tier: '500M+', label: '500M+', anchor: 500e6, hCap: 1.0, overflow: true, overflowThreshold: 500e6, refTicks: [1e6, 10e6, 100e6, 500e6] };
    }

    // 默认 'yearly'
    if (maxVal <= 100e3) {
      return { mode: 'yearly', tier: '100K', label: '100K', anchor: 100e3, dCap: 24, hCap: 0.38, overflow: false, overflowThreshold: 1e9, refRings: [100e3] };
    }
    if (maxVal <= 1e6) {
      return { mode: 'yearly', tier: '1M', label: '1M', anchor: 1e6, dCap: 32, hCap: 0.52, overflow: false, overflowThreshold: 1e9, refRings: [100e3, 1e6] };
    }
    if (maxVal <= 10e6) {
      return { mode: 'yearly', tier: '10M', label: '10M', anchor: 10e6, dCap: 40, hCap: 0.68, overflow: false, overflowThreshold: 1e9, refRings: [1e6, 10e6] };
    }
    if (maxVal <= 100e6) {
      return { mode: 'yearly', tier: '100M', label: '100M', anchor: 100e6, dCap: 49, hCap: 0.84, overflow: false, overflowThreshold: 1e9, refRings: [1e6, 10e6, 100e6] };
    }
    if (maxVal <= 1e9) {
      return { mode: 'yearly', tier: '1B', label: '1B', anchor: 1e9, dCap: 58, hCap: 1.0, overflow: false, overflowThreshold: 1e9, refRings: [1e6, 10e6, 100e6, 1e9] };
    }
    return { mode: 'yearly', tier: '1B+', label: '1B+', anchor: 1e9, dCap: 58, hCap: 1.0, overflow: true, overflowThreshold: 1e9, refRings: [1e6, 10e6, 100e6, 1e9] };
  }

  /**
   * 映射今年月度气泡直径 (保留浮点精度，共用连续分锚点映射，跨包络不缩小)
   * V <= 0 返回 D = 5.0px (R = 2.5px)；V > 1B 封顶 D = 58.0px 并标记 overflow
   */
  function mapBubbleDiameter(value, _envelope) {
    const v = Number(value) || 0;
    if (v <= 0) {
      return { diameter: 5.0, radius: 2.5, response: 0, overflow: false };
    }
    const anchors = YEARLY_BUBBLE_ANCHORS.map((x) => ({ anchor: x.anchor, size: x.sizePx }));
    const res = computePiecewiseAnchorScale(v, anchors, 8.0, 5.0);
    return {
      diameter: res.size,
      radius: res.size / 2,
      response: res.response,
      overflow: res.overflow
    };
  }

  /**
   * 映射每日/每周柱状图总像素高度 (保留浮点精度，共用连续分锚点映射，跨包络不缩小)
   * linear 模式: V > 0 -> minPx + (chartHeightPx - minPx) * clamp(V / linearMax, 0, 1)
   */
  function mapBarHeightPx(value, envelope, chartHeightPx = 140, options = {}) {
    const v = Number(value) || 0;
    const heightPx = Math.max(1, Number(chartHeightPx) || 140);
    const minPx = Number.isFinite(Number(options.minPx)) ? Number(options.minPx) : 4.0;
    const mode = options.mode === 'linear' ? 'linear' : 'mixed';
    if (v <= 0) {
      return { height: 0, response: 0, overflow: false };
    }
    if (mode === 'linear') {
      const linearMax = Math.max(1, Number(options.linearMax) || (envelope && envelope.anchor) || v);
      const response = Math.max(0, Math.min(1, v / linearMax));
      return {
        height: minPx + (heightPx - minPx) * response,
        response,
        overflow: false
      };
    }
    const isWeekly = options.scaleKind === 'weekly'
      || (envelope && envelope.mode === 'weekly')
      || (envelope && /^(400K|4M|40M|400M|2B\+?)$/.test(String(envelope.tier || '')));
    const rawAnchors = isWeekly ? WEEKLY_BAR_ANCHORS : DAILY_BAR_ANCHORS;
    const anchors = rawAnchors.map((x) => ({
      anchor: x.anchor,
      size: Math.max(minPx, x.ratio * heightPx)
    }));
    const res = computePiecewiseAnchorScale(v, anchors, minPx, 0);
    return {
      height: res.size,
      response: res.response,
      overflow: res.overflow
    };
  }

  /**
   * 计算堆叠柱内部各非零分段高度：
   * 非零最小保底 minSegPx (默认 1.5px)，且严格保证 sum(heightPx) === totalHeightPx，
   * 原始占比 rawRatio 始终按真实数值 value / sum 计算。
   */
  function allocateStackedSegmentHeights(segments, totalHeightPx, minSegPx = 1.5) {
    const list = Array.isArray(segments) ? segments : [];
    const targetH = Math.max(0, Number(totalHeightPx) || 0);
    const rawSum = list.reduce((acc, item) => acc + Math.max(0, Number(item && item.value) || 0), 0);
    if (rawSum <= 0 || targetH <= 0) {
      return list.map((item) => ({ ...item, heightPx: 0, rawRatio: 0, floored: false }));
    }

    const activeIdx = [];
    for (let i = 0; i < list.length; i++) {
      if ((Number(list[i] && list[i].value) || 0) > 0) activeIdx.push(i);
    }
    const n = activeIdx.length;
    const heights = new Array(list.length).fill(0);
    const flooredFlags = new Array(list.length).fill(false);

    if (n === 1) {
      heights[activeIdx[0]] = targetH;
    } else if (n > 1) {
      const effFloor = Math.min(Math.max(0, Number(minSegPx) || 0), targetH / n);
      const locked = new Set();
      let remPx = targetH;
      let remValSum = rawSum;
      let changed = true;

      while (changed) {
        changed = false;
        if (remValSum <= 0) break;
        for (const idx of activeIdx) {
          if (locked.has(idx)) continue;
          const v = Math.max(0, Number(list[idx].value) || 0);
          const est = (v / remValSum) * remPx;
          if (est < effFloor) {
            locked.add(idx);
            heights[idx] = effFloor;
            flooredFlags[idx] = true;
            remPx -= effFloor;
            remValSum -= v;
            changed = true;
          }
        }
      }

      if (remValSum > 0 && remPx > 0) {
        for (const idx of activeIdx) {
          if (locked.has(idx)) continue;
          const v = Math.max(0, Number(list[idx].value) || 0);
          heights[idx] = (v / remValSum) * remPx;
        }
      } else {
        const unlocked = activeIdx.filter((idx) => !locked.has(idx));
        if (unlocked.length > 0) {
          const share = Math.max(0, remPx) / unlocked.length;
          for (const idx of unlocked) heights[idx] = share;
        }
      }

      // 将浮点舍入误差微调回最高柱段，确保 sum === targetH
      const sumH = heights.reduce((a, b) => a + b, 0);
      const diff = targetH - sumH;
      if (Math.abs(diff) > 1e-12) {
        let maxIdx = activeIdx[0];
        for (const idx of activeIdx) {
          if (heights[idx] > heights[maxIdx]) maxIdx = idx;
        }
        heights[maxIdx] = Math.max(0, heights[maxIdx] + diff);
      }
    }

    return list.map((item, idx) => {
      const v = Math.max(0, Number(item && item.value) || 0);
      return {
        ...item,
        heightPx: heights[idx],
        rawRatio: v > 0 ? v / rawSum : 0,
        floored: flooredFlags[idx]
      };
    });
  }

  function _hexToRgbNorm(hex) {
    const clean = String(hex || '').trim().replace(/^#/, '');
    let full = clean;
    if (clean.length === 3) {
      full = clean.split('').map((c) => c + c).join('');
    }
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
    const n = parseInt(full, 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
  }

  function _rgbNormToHsl({ r, g, b }) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return { h: h * 60, s, l };
  }

  function _hslToHex({ h, s, l }) {
    const hh = (((Number(h) || 0) % 360) + 360) % 360;
    const ss = Math.max(0, Math.min(1, Number(s) || 0));
    const ll = Math.max(0, Math.min(1, Number(l) || 0));
    const c = (1 - Math.abs(2 * ll - 1)) * ss;
    const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    const m = ll - c / 2;
    let r1 = 0, g1 = 0, b1 = 0;
    if (hh < 60) { r1 = c; g1 = x; }
    else if (hh < 120) { r1 = x; g1 = c; }
    else if (hh < 180) { g1 = c; b1 = x; }
    else if (hh < 240) { g1 = x; b1 = c; }
    else if (hh < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    const toByte = (v) => Math.max(0, Math.min(255, Math.round((v + m) * 255))).toString(16).padStart(2, '0');
    return `#${toByte(r1)}${toByte(g1)}${toByte(b1)}`;
  }

  /**
   * HSL 色彩空间两点短弧插值
   */
  function interpolateHslHex(hexA, hexB, t) {
    const rgbA = _hexToRgbNorm(hexA);
    const rgbB = _hexToRgbNorm(hexB);
    if (!rgbA) return String(hexB || '#9333ea');
    if (!rgbB) return String(hexA || '#2e1a47');
    const ratio = Math.max(0, Math.min(1, Number(t) || 0));
    const hslA = _rgbNormToHsl(rgbA);
    const hslB = _rgbNormToHsl(rgbB);
    let hA = hslA.h;
    let hB = hslB.h;
    if (hslA.s < 0.01) hA = hB;
    else if (hslB.s < 0.01) hB = hA;
    let dh = hB - hA;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
    return _hslToHex({
      h: hA + dh * ratio,
      s: hslA.s + (hslB.s - hslA.s) * ratio,
      l: hslA.l + (hslB.l - hslA.l) * ratio
    });
  }

  /**
   * 依据归一化响应 f ∈ [0, 1] 与连续色停靠点列表做连续 HSL 颜色映射
   */
  function interpolateScaleColorHsl(response, nonZeroStops) {
    const stops = Array.isArray(nonZeroStops) ? nonZeroStops.filter(Boolean) : [];
    if (stops.length === 0) return '#9333ea';
    if (stops.length === 1) return stops[0];
    const r = Math.max(0, Math.min(1, Number(response) || 0));
    const maxIdx = stops.length - 1;
    const pos = r * maxIdx;
    const idx = Math.min(maxIdx - 1, Math.floor(pos));
    const localT = pos - idx;
    return interpolateHslHex(stops[idx], stops[idx + 1], localT);
  }

  /**
   * 年图「峰值」高亮圈双门槛判定 (PDF 第 14、29 页):
   * 仅当当年至少有 2 个非零非未来月份，且最大非未来月用量 >= 10M 时才显示 Peak 圈
   */
  function shouldShowYearlyPeakBadge(nonFutureMonthTokens) {
    const arr = Array.isArray(nonFutureMonthTokens) ? nonFutureMonthTokens : [];
    let nonZeroCount = 0;
    let maxVal = 0;
    for (const raw of arr) {
      const v = Number(raw) || 0;
      if (v > 0) {
        nonZeroCount += 1;
        if (v > maxVal) maxVal = v;
      }
    }
    return nonZeroCount >= 2 && maxVal >= 10e6;
  }

  /**
   * 跨账号对数量级尺位置计算 ([10M, 100B])
   * status: 'zero' | 'below_min' | 'in_range' | 'above_max'
   */
  function computeLogRulerPosition(totalTokens) {
    const v = Math.max(0, Number(totalTokens) || 0);
    const ticks = [
      { value: 10e6, label: '10M', pct: 0 },
      { value: 100e6, label: '100M', pct: 25 },
      { value: 1e9, label: '1B', pct: 50 },
      { value: 10e9, label: '10B', pct: 75 },
      { value: 100e9, label: '100B', pct: 100 }
    ];
    if (v <= 0) {
      return { status: 'zero', pct: 0, value: 0, ticks };
    }
    if (v < 10e6) {
      return { status: 'below_min', pct: 0, value: v, ticks };
    }
    if (v > 100e9) {
      return { status: 'above_max', pct: 100, value: v, ticks };
    }
    const pct = Math.max(0, Math.min(100, ((Math.log10(v) - 7) / 4) * 100));
    return { status: 'in_range', pct, value: v, ticks };
  }

  function _parseYmdUtcMs(ymd) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
    if (!m) return NaN;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function _formatUtcMsYmd(ms) {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /**
   * 计算「累计总量」A+C 视图完整汇总：
   * - 精确区间天数、活跃天数、0 用量天数、每日占比与截止累计
   * - 超过 90 天按起点每 7 天分周组，详情含展开的日列表
   * - 前 3 名峰值与相邻高峰合并
   * - 至少 50% 用量的最短连续日期区间（并列取最早，不足 7 天或总量为 0 省略）
   */
  function computeCumulativeStripSummary(dailyMap, startYmd, endYmd) {
    const map = dailyMap || {};
    const startMs = _parseYmdUtcMs(startYmd);
    const endMs = _parseYmdUtcMs(endYmd);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
      return {
        startDate: startYmd || '',
        endDate: endYmd || '',
        totalDays: 0,
        activeDays: 0,
        zeroDays: 0,
        intervalTotal: 0,
        grouping: 'daily',
        dailyEntries: [],
        segments: [],
        topPeaks: [],
        mergedPeakSpans: [],
        peakDay: null,
        peakWeek: null,
        concentration: null,
        concentrationOmittedReason: 'empty',
        ruler: computeLogRulerPosition(0)
      };
    }

    const totalDays = Math.floor((endMs - startMs) / 86400000) + 1;
    const dailyEntries = [];
    let intervalTotal = 0;
    let activeDays = 0;

    for (let i = 0; i < totalDays; i++) {
      const dateStr = _formatUtcMsYmd(startMs + i * 86400000);
      const rec = map[dateStr];
      const tokens = Math.max(0, Number(rec && rec.total) || 0);
      const input = Math.max(0, Number(rec && rec.input) || 0);
      const cache = Math.max(0, Number(rec && rec.cache) || 0);
      const output = Math.max(0, Number(rec && rec.output) || 0);
      intervalTotal += tokens;
      if (tokens > 0) activeDays += 1;
      dailyEntries.push({
        idx: i,
        key: dateStr,
        date: dateStr,
        dayNumber: i + 1,
        tokens,
        input,
        cache,
        output,
        isZero: tokens === 0,
        cumulativeTokens: intervalTotal,
        sharePct: 0
      });
    }

    let peakDay = null;
    dailyEntries.forEach((d) => {
      d.sharePct = intervalTotal > 0 ? (d.tokens / intervalTotal) * 100 : 0;
      if (d.tokens > 0 && (!peakDay || d.tokens > peakDay.tokens)) {
        peakDay = { date: d.date, tokens: d.tokens, sharePct: d.sharePct, dayNumber: d.dayNumber };
      }
    });

    const zeroDays = totalDays - activeDays;
    const grouping = totalDays > 90 ? 'weekly' : 'daily';

    const rawItems = [];
    if (grouping === 'daily') {
      dailyEntries.forEach((d, idx) => {
        rawItems.push({
          idx,
          key: d.date,
          startDate: d.date,
          endDate: d.date,
          daysCount: 1,
          dayNumber: d.dayNumber,
          tokens: d.tokens,
          cumulativeTokens: d.cumulativeTokens,
          sharePct: d.sharePct,
          isZero: d.isZero,
          weekIdx: Math.floor(idx / 7),
          days: [d]
        });
      });
    } else {
      const weekCount = Math.ceil(totalDays / 7);
      for (let w = 0; w < weekCount; w++) {
        const slice = dailyEntries.slice(w * 7, Math.min((w + 1) * 7, totalDays));
        const weekTokens = slice.reduce((sum, x) => sum + x.tokens, 0);
        const lastDay = slice[slice.length - 1];
        const sharePct = intervalTotal > 0 ? (weekTokens / intervalTotal) * 100 : 0;
        rawItems.push({
          idx: w,
          key: slice[0].date,
          startDate: slice[0].date,
          endDate: lastDay.date,
          daysCount: slice.length,
          dayNumber: w + 1,
          tokens: weekTokens,
          cumulativeTokens: lastDay.cumulativeTokens,
          sharePct,
          isZero: weekTokens === 0,
          weekIdx: w,
          days: slice
        });
      }
    }

    let peakWeek = null;
    if (grouping === 'weekly') {
      rawItems.forEach((wItem) => {
        if (wItem.tokens > 0 && (!peakWeek || wItem.tokens > peakWeek.tokens)) {
          peakWeek = {
            startDate: wItem.startDate,
            endDate: wItem.endDate,
            tokens: wItem.tokens,
            sharePct: wItem.sharePct
          };
        }
      });
    }

    // 分配比例横带起止百分比 & 等距轴位置百分比
    const itemCount = rawItems.length;
    let accPct = 0;
    const segments = rawItems.map((item, idx) => {
      const equidistantPct = itemCount <= 1 ? 50 : ((idx + 0.5) / itemCount) * 100;
      const widthPct = intervalTotal > 0 && item.tokens > 0 ? (item.tokens / intervalTotal) * 100 : 0;
      const startPct = accPct;
      accPct += widthPct;
      const endPct = accPct;
      const centerPct = widthPct > 0 ? startPct + widthPct / 2 : equidistantPct;
      return {
        ...item,
        equidistantPct,
        stripWidthPct: widthPct,
        stripStartPct: startPct,
        stripEndPct: endPct,
        stripCenterPct: centerPct,
        isPeak: false,
        peakRank: 0
      };
    });

    // 选出前 3 名峰值并标记，按时间序合并相邻高峰
    const activeSorted = segments
      .filter((s) => s.tokens > 0)
      .slice()
      .sort((a, b) => (b.tokens - a.tokens) || (a.idx - b.idx));
    const topPeaks = activeSorted.slice(0, 3);
    topPeaks.forEach((p, rankIdx) => {
      segments[p.idx].isPeak = true;
      segments[p.idx].peakRank = rankIdx + 1;
    });

    const topChronological = topPeaks.slice().sort((a, b) => a.idx - b.idx);
    const mergedPeakSpans = [];
    for (const seg of topChronological) {
      const last = mergedPeakSpans[mergedPeakSpans.length - 1];
      if (last && seg.idx === last._lastIdx + 1) {
        last.endDate = seg.endDate;
        last.tokens += seg.tokens;
        last.sharePct = intervalTotal > 0 ? (last.tokens / intervalTotal) * 100 : 0;
        last.count += 1;
        last.isMerged = true;
        last.itemKeys.push(seg.key);
        last._lastIdx = seg.idx;
      } else {
        mergedPeakSpans.push({
          startDate: seg.startDate,
          endDate: seg.endDate,
          tokens: seg.tokens,
          sharePct: seg.sharePct,
          count: 1,
          isMerged: false,
          itemKeys: [seg.key],
          _lastIdx: seg.idx
        });
      }
    }
    mergedPeakSpans.forEach((sp) => delete sp._lastIdx);

    // 计算达到 >= 50% 区间总量的最短连续日期区间（并列取最早，不足 7 天省略）
    let concentration = null;
    let concentrationOmittedReason = null;
    if (intervalTotal <= 0) {
      concentrationOmittedReason = 'empty';
    } else if (totalDays < 7) {
      concentrationOmittedReason = 'insufficient_days';
    } else {
      const target = intervalTotal * 0.5;
      const eps = Math.max(1e-6, intervalTotal * 1e-12);
      let bestL = -1;
      let bestR = -1;
      let bestLen = Infinity;
      let bestSum = 0;
      let left = 0;
      let curSum = 0;

      for (let right = 0; right < dailyEntries.length; right++) {
        curSum += dailyEntries[right].tokens;
        while (left <= right && curSum + eps >= target) {
          const len = right - left + 1;
          if (len < bestLen) {
            bestLen = len;
            bestL = left;
            bestR = right;
            bestSum = curSum;
          }
          if (curSum - dailyEntries[left].tokens + eps >= target) {
            curSum -= dailyEntries[left].tokens;
            left += 1;
          } else {
            break;
          }
        }
      }

      if (bestL >= 0) {
        concentration = {
          startDate: dailyEntries[bestL].date,
          endDate: dailyEntries[bestR].date,
          daysCount: bestLen,
          tokens: bestSum,
          sharePct: (bestSum / intervalTotal) * 100
        };
      }
    }

    return {
      startDate: _formatUtcMsYmd(startMs),
      endDate: _formatUtcMsYmd(endMs),
      totalDays,
      activeDays,
      zeroDays,
      intervalTotal,
      grouping,
      dailyEntries,
      segments,
      topPeaks: topPeaks.map((p) => ({
        key: p.key,
        startDate: p.startDate,
        endDate: p.endDate,
        tokens: p.tokens,
        sharePct: p.sharePct,
        rank: p.peakRank
      })),
      mergedPeakSpans,
      peakDay,
      peakWeek,
      concentration,
      concentrationOmittedReason,
      ruler: computeLogRulerPosition(intervalTotal)
    };
  }

  const _dailyCostCache = new Map();

  function clearDailyCostCache() {
    _dailyCostCache.clear();
  }

  function getDailyModelCost(dayRecord, dateKey, modelKey = 'gemini-3.8-flash', options = {}) {
    if (!dayRecord || (!dayRecord.total && !dayRecord.input && !dayRecord.output && !dayRecord.cache && !dayRecord.cacheWrite)) {
      return { costUSD: 0, inputCost: 0, cacheWriteCost: 0, cacheCost: 0, outputCost: 0 };
    }
    const mode = options.mode || 'ref';
    const pricingDate = options.pricingDate
      ? String(options.pricingDate).slice(0, 10)
      : (/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || '')) ? String(dateKey).slice(0, 10) : getTodayLocalDateStr());
    const rawInp = Math.max(0, Number(dayRecord.input) || 0);
    const cw = Math.max(0, Number(dayRecord.cacheWrite) || 0);
    const cap = Math.max(0, Number(dayRecord.cache) || 0);
    const out = Math.max(0, Number(dayRecord.output) || 0);
    const rawTot = Math.max(0, Number(dayRecord.total) || 0);
    // accumulateDayBucket/accumulateModelDayBucket 将 input 记为 pureInput + cacheWrite；
    // 仅当调用方显式声明 inputIncludesCacheWrite === false 时才不扣减 cw，避免同日混有纯总量历史遗留数据时误判重复计费
    const inputExcludesCw = dayRecord.inputIncludesCacheWrite === false;
    const pureInp = (cw > 0 && !inputExcludesCw) ? Math.max(0, rawInp - cw) : rawInp;
    const cacheKey = `${dateKey}:${modelKey}:${mode}:${pricingDate}:${pureInp}:${cw}:${cap}:${out}:${rawTot}`;
    if (_dailyCostCache.has(cacheKey)) {
      return _dailyCostCache.get(cacheKey);
    }

    const calc = calculateReferenceModelCost({
      inputTokens: pureInp,
      cacheWriteTokens: cw,
      cacheTokens: cap,
      outputTokens: out,
      totalTokens: rawTot
    }, modelKey, {
      pricingDate,
      isAggregate: true,
      mode: mode === 'hybrid' ? 'unpriced_only' : undefined
    });

    const res = {
      costUSD: calc.totalCostUSD || 0,
      inputCost: calc.inputCostUSD ?? calc.breakdownCostUSD?.input ?? 0,
      cacheWriteCost: calc.cacheWriteCostUSD ?? 0,
      cacheCost: calc.cacheCostUSD ?? calc.breakdownCostUSD?.cache ?? 0,
      outputCost: calc.outputCostUSD ?? calc.breakdownCostUSD?.output ?? 0
    };
    _dailyCostCache.set(cacheKey, res);
    return res;
  }

  /**
   * 计算指定日期集合的聚合费用与指标
   * @param {Object} dailyMap - 每日记录映射
   * @param {string[]} dateKeys - 参与统计的日期键列表 (YYYY-MM-DD)
   * @param {string} [modelKey='gemini-3.8-flash'] - 参考模型标识
   * @param {Object} [options={}] - 配置参数 (mode, pricingDate, todayStr)
   */
  function calculateIntervalCost(dailyMap = {}, dateKeys = [], modelKey = 'gemini-3.8-flash', options = {}) {
    const todayStr = options.todayStr || getTodayLocalDateStr();
    let totalTokens = 0;
    let inputTokens = 0;
    let cacheTokens = 0;
    let outputTokens = 0;
    let totalCostUSD = 0;
    let pastDays = 0;
    let activeDays = 0;

    for (const key of dateKeys) {
      const isFuture = key > todayStr;
      if (!isFuture) {
        pastDays++;
      }
      const rec = dailyMap[key];
      if (rec && rec.total > 0) {
        activeDays++;
        totalTokens += rec.total;
        inputTokens += (rec.input || 0);
        cacheTokens += (rec.cache || 0);
        outputTokens += (rec.output || 0);

        const cost = getDailyModelCost(rec, key, modelKey, options);
        totalCostUSD += cost.costUSD;
      }
    }

    const safePastDays = Math.max(1, pastDays);
    const dailyAverageUSD = Number((totalCostUSD / safePastDays).toFixed(4));
    const activeDailyAverageUSD = activeDays > 0 ? Number((totalCostUSD / activeDays).toFixed(4)) : 0;

    return {
      totalTokens,
      inputTokens,
      cacheTokens,
      outputTokens,
      totalCostUSD: Number(totalCostUSD.toFixed(4)),
      pastDays,
      activeDays,
      dailyAverageUSD,
      activeDailyAverageUSD
    };
  }

  /**
   * 解析严格 v0.x.x(-prerelease) 格式的语义化版本
   * 防御性要求：只接受 ^v?0\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$，任何 v2.x 或其他前缀均返回 null
   */
  function parseSemver(tag) {
    if (!tag || typeof tag !== 'string') return null;
    const m = tag.trim().match(/^v?0\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/);
    if (!m) return null;
    const parsed = { major: 0, minor: parseInt(m[1], 10), patch: parseInt(m[2], 10) };
    if (m[3]) parsed.prerelease = m[3];
    return parsed;
  }

  /**
   * 对比 SemVer 预发布标识符序列
   */
  function comparePrereleaseIdentifiers(preA, preB) {
    if (!preA && !preB) return 0;
    if (!preA && preB) return 1;
    if (preA && !preB) return -1;
    const partsA = String(preA).split('.');
    const partsB = String(preB).split('.');
    const len = Math.max(partsA.length, partsB.length);
    for (let i = 0; i < len; i += 1) {
      if (i >= partsA.length) return -1;
      if (i >= partsB.length) return 1;
      const a = partsA[i];
      const b = partsB[i];
      if (a === b) continue;
      const aNum = /^\d+$/.test(a);
      const bNum = /^\d+$/.test(b);
      if (aNum && bNum) {
        const diff = parseInt(a, 10) - parseInt(b, 10);
        if (diff !== 0) return diff > 0 ? 1 : -1;
      } else if (aNum !== bNum) {
        return aNum ? -1 : 1;
      } else {
        return a > b ? 1 : -1;
      }
    }
    return 0;
  }

  /**
   * 语义化版本对比（支持预发布后缀：0.8.8 < 0.8.9-beta.1 < 0.8.9-beta.2 < 0.8.9）
   * @returns {number} 1 (vA > vB), -1 (vA < vB), 0 (相等或无法对比)
   */
  function compareVersions(vA, vB) {
    const a = parseSemver(vA);
    const b = parseSemver(vB);
    if (!a && !b) return 0;
    if (!a) return -1;
    if (!b) return 1;
    if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
    if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
    return comparePrereleaseIdentifiers(a.prerelease, b.prerelease);
  }

  /**
   * 过滤并筛选可用更新 Release
   * - 正式版用户默认（allowBetaUpdates !== true）不推送预发布版本
   * - 预发布用户（如 0.8.9-beta.1）可识别并升级到后续 beta 或正式版（如 0.8.9）
   */
  function filterReleases(releasesList, currentVersion = '0.8.8', options = {}) {
    if (!Array.isArray(releasesList)) return [];
    const allowBetaUpdates = options?.allowBetaUpdates === true;
    const currentParsed = parseSemver(currentVersion);
    const isCurrentBeta = Boolean(currentParsed && currentParsed.prerelease);
    const acceptPrerelease = allowBetaUpdates || isCurrentBeta;
    const valid = [];
    for (const rel of releasesList) {
      if (!rel || rel.draft) continue;
      const parsed = parseSemver(rel.tag_name);
      if (!parsed) continue; // 忽略非 v0.x 编号
      const isRelPrerelease = Boolean(rel.prerelease || parsed.prerelease);
      if (isRelPrerelease && !acceptPrerelease) continue;
      const verStr = parsed.prerelease
        ? `0.${parsed.minor}.${parsed.patch}-${parsed.prerelease}`
        : `0.${parsed.minor}.${parsed.patch}`;
      if (compareVersions(verStr, currentVersion) > 0) {
        valid.push({
          tagName: rel.tag_name,
          version: verStr,
          prerelease: isRelPrerelease,
          htmlUrl: rel.html_url,
          body: rel.body || '',
          publishedAt: rel.published_at || '',
          assets: Array.isArray(rel.assets) ? rel.assets : []
        });
      }
    }
    valid.sort((a, b) => compareVersions(b.version, a.version));
    return valid;
  }

  /**
   * 在 Release 资产中按当前平台与架构寻找对应 ZIP 及校验文件
   */
  function findReleaseAsset(assets, platform, arch) {
    if (!Array.isArray(assets)) return { packageAsset: null, checksumAsset: null, targetOs: 'windows', targetArch: 'amd64' };
    const p = String(platform || '').toLowerCase();
    const a = String(arch || '').toLowerCase();
    const targetOs = (p === 'win32' || p === 'windows') ? 'windows' : ((p === 'darwin' || p === 'macos') ? 'darwin' : 'linux');
    const targetArch = (a === 'x64' || a === 'amd64') ? 'amd64' : 'arm64';

    let checksumAsset = null;
    let packageAsset = null;

    for (const item of assets) {
      const name = item.name || '';
      if (name === 'checksums.txt') {
        checksumAsset = item;
      } else if (name.endsWith('.zip') && name.includes(`_${targetOs}_${targetArch}`)) {
        packageAsset = item;
      }
    }

    return { packageAsset, checksumAsset, targetOs, targetArch };
  }

  function normalizeModelLookupName(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/[\(（]\s*(?:extra\s*high|xhigh|low|medium|high|extra|minimal|max|thinking)\s*[\)）]/gi, ' ')
      .replace(/\b(low|medium|high|xhigh|extra\s*high)\b/gi, ' ')
      .replace(/[^a-z0-9.\u4e00-\u9fa5]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractModelsFromGroupDescription(desc) {
    if (!desc || typeof desc !== 'string') return [];
    const m = desc.match(/models\s+within\s+this\s+group\s*:\s*([^\n\r]+)/i);
    if (!m) return [];
    return m[1]
      .split(/[,，、;；]+/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  function inferGroupBucketLabel(windowStr, bucketId = '') {
    const w = String(windowStr || bucketId || '').toLowerCase();
    if (w.includes('5h') || w.includes('hour')) return { key: '5h', short: '5h', label: '5小时限额' };
    if (w.includes('weekly') || w.includes('7d') || w.includes('week')) return { key: 'weekly', short: '7d', label: '每周限额' };
    if (w.includes('daily') || w.includes('24h') || w.includes('day')) return { key: 'daily', short: '24h', label: '每日限额' };
    return { key: w || 'quota', short: '', label: '周期限额' };
  }

  const QUOTA_WINDOW_TIE_ORDER = {
    '5h': 0,
    '24h': 1,
    daily: 1,
    '7d': 2,
    weekly: 2
  };

  function resolveQuotaBucketWindowRank(bucket) {
    if (!bucket || typeof bucket !== 'object') return 99;
    const short = String(bucket.windowShort || '').trim().toLowerCase();
    const key = String(bucket.windowKey || '').trim().toLowerCase();
    const id = String(bucket.bucketId || '').trim().toLowerCase();
    for (const candidate of [short, key]) {
      if (candidate in QUOTA_WINDOW_TIE_ORDER) return QUOTA_WINDOW_TIE_ORDER[candidate];
    }
    if (id.includes('5h') || id.includes('5_hour')) return 0;
    if (id.includes('24h') || id.includes('day') || id.includes('daily')) return 1;
    if (id.includes('7d') || id.includes('week') || id.includes('weekly')) return 2;
    return 10;
  }

  function resolveQuotaWindowBucketPair(buckets = []) {
    const list = Array.isArray(buckets) ? buckets.filter(Boolean) : [];
    const findWindow = (targetKey, targetShort) => {
      const candidates = list.filter(b => {
        const wk = String(b.windowKey || '').trim().toLowerCase();
        const ws = String(b.windowShort || '').trim().toLowerCase();
        return wk === targetKey || ws === targetShort;
      });
      if (!candidates.length) return null;
      const priced = candidates.filter(b => b.remainingFraction !== null && b.remainingFraction !== undefined && Number.isFinite(Number(b.remainingFraction)));
      if (priced.length) {
        return priced.slice().sort((a, b) => Number(a.remainingFraction) - Number(b.remainingFraction))[0];
      }
      return candidates[0];
    };
    return {
      bucket5h: findWindow('5h', '5h'),
      bucket7d: findWindow('weekly', '7d')
    };
  }

  /**
   * 统一选择主限额窗口（被 buildModelQuotaSnapshot 与顶栏徽章渲染共用）：
   * 1) 支持 preferredMode: 'auto' (最紧缩优先) | '5h' | 'weekly' | 'both'；
   * 2) 相同剩余量按 5h -> 24h/daily -> 7d/weekly -> 其他 确定性排序；
   * 3) 返回 { primaryBucket, selectionReason } 供悬浮详情解释选择依据。
   */
  function selectPrimaryQuotaBucket(buckets = [], preferredMode = 'auto') {
    const list = Array.isArray(buckets) ? buckets.filter(Boolean) : [];
    if (!list.length) return { primaryBucket: null, selectionReason: 'none' };
    const mode = String(preferredMode || 'auto').trim().toLowerCase();
    if (mode === '5h' || mode === 'weekly') {
      const pair = resolveQuotaWindowBucketPair(list);
      const picked = mode === '5h' ? pair.bucket5h : pair.bucket7d;
      if (picked && picked.remainingFraction !== null && picked.remainingFraction !== undefined && Number.isFinite(Number(picked.remainingFraction))) {
        return {
          primaryBucket: picked,
          selectionReason: list.length === 1 ? 'single_window' : (mode === '5h' ? 'user_5h' : 'user_weekly')
        };
      }
    }
    const priced = list.filter(b => b.remainingFraction !== null && b.remainingFraction !== undefined && Number.isFinite(Number(b.remainingFraction)));
    if (!priced.length) {
      return { primaryBucket: list[0], selectionReason: list.length === 1 ? 'single_window' : 'unpriced_fallback' };
    }
    const sorted = priced.slice().sort((a, b) => {
      const diff = Number(a.remainingFraction) - Number(b.remainingFraction);
      if (Math.abs(diff) > 1e-6) return diff;
      const rankDiff = resolveQuotaBucketWindowRank(a) - resolveQuotaBucketWindowRank(b);
      if (rankDiff !== 0) return rankDiff;
      return String(a.bucketId || '').localeCompare(String(b.bucketId || ''));
    });
    const best = sorted[0];
    if (priced.length === 1) return { primaryBucket: best, selectionReason: 'single_window' };
    const second = sorted[1];
    const isTie = Math.abs(Number(best.remainingFraction) - Number(second.remainingFraction)) <= 1e-6;
    return {
      primaryBucket: best,
      selectionReason: isTie ? 'tie_window' : 'tighter_window'
    };
  }

  /**
   * 聚合账号下各共享额度池、产品档位与当前会话模型额度状态（纯函数）
   * 严格区分：available / low / exhausted / no_permission / stale / error / unknown
   * 绝不把网络错误判为耗尽，绝不把 Notice 标记判为权限不足，绝不伪造重置倒计时或强行推算剩余 Token。
   */
  function buildModelQuotaSnapshot(input = {}) {
    const nowMs = Number.isFinite(Number(input.nowMs)) ? Number(input.nowMs) : Date.now();
    const userStatusRoot = input.userStatusRes?.userStatus || input.userStatusRes || null;
    const rawConfigs = (Array.isArray(input.cascadeModelConfigs) && input.cascadeModelConfigs.length > 0)
      ? input.cascadeModelConfigs
      : (Array.isArray(userStatusRoot?.cascadeModelConfigData?.clientModelConfigs)
        ? userStatusRoot.cascadeModelConfigData.clientModelConfigs
        : []);
    const planStatus = input.planStatus || (userStatusRoot ? parseUserPlanStatus(input.userStatusRes) : null);

    const quotaSummaryRoot = input.quotaSummaryRes?.response || input.quotaSummaryRes || null;
    const rawGroups = Array.isArray(quotaSummaryRoot?.groups) ? quotaSummaryRoot.groups : [];

    const fetchMeta = input.fetchMeta && typeof input.fetchMeta === 'object' ? input.fetchMeta : {};
    const fetchedAtMs = Number.isFinite(Number(fetchMeta.fetchedAtMs)) ? Number(fetchMeta.fetchedAtMs) : null;
    const nextRefreshAtMs = Number.isFinite(Number(fetchMeta.nextRefreshAtMs)) ? Number(fetchMeta.nextRefreshAtMs) : null;
    const staleThresholdMs = Number.isFinite(Number(fetchMeta.staleThresholdMs)) ? Number(fetchMeta.staleThresholdMs) : 180000;
    const lastError = fetchMeta.error ? String(fetchMeta.error) : null;
    const errorKind = fetchMeta.errorKind || (lastError ? 'network' : null);

    // 1. 解析 RetrieveUserQuotaSummary 中的权威共享池组
    const parsedGroups = rawGroups.map((g, idx) => {
      const desc = typeof g.description === 'string' ? g.description.trim() : '';
      const explicitModelNames = Array.isArray(g.modelIds) && g.modelIds.length
        ? g.modelIds.map(String)
        : extractModelsFromGroupDescription(desc);
      const bucketList = Array.isArray(g.buckets) ? g.buckets : [];
      const buckets = bucketList.map((b, bIdx) => {
        const parsedFrac = parseQuotaFraction(b, { unavailable: Boolean(b && b.disabled), schemaKind: 'quota_summary_bucket' });
        const resetMeta = formatQuotaResetMeta(b.resetTime || b.reset_time || null, nowMs);
        const wMeta = inferGroupBucketLabel(b.window || '', b.bucketId || b.id || `bucket-${bIdx}`);
        return {
          bucketId: b.bucketId || b.id || `bucket-${bIdx}`,
          windowKey: wMeta.key,
          windowShort: wMeta.short,
          windowLabel: wMeta.label,
          remainingFraction: parsedFrac.fraction,
          percentText: formatQuotaPercentText(parsedFrac.fraction),
          isExhausted: parsedFrac.isExhausted,
          fractionSource: parsedFrac.source,
          hasResetTime: resetMeta.hasResetTime,
          resetTimeIso: resetMeta.resetTimeIso,
          resetAtMs: resetMeta.resetAtMs,
          resetTimeText: resetMeta.resetTimeText,
          countdownText: resetMeta.countdownText,
          isResetPassed: resetMeta.isResetPassed
        };
      });

      const title = String(g.displayName || g.name || g.groupId || `配额组 ${idx + 1}`).trim();
      let sharedKey = null;
      const joinedHints = [g.groupId, title, desc, ...explicitModelNames].filter(Boolean).join(' ').toLowerCase();
      if (joinedHints.includes('3p') || joinedHints.includes('claude') || joinedHints.includes('gpt-oss')) {
        sharedKey = 'shared_3p_pool';
      } else if (joinedHints.includes('helium') || joinedHints.includes('hydrogen') || joinedHints.includes('neon') || joinedHints.includes('flash') || joinedHints.includes('gemini models')) {
        sharedKey = 'shared_gemini_main';
      } else if (joinedHints.includes('argon')) {
        sharedKey = 'shared_gemini_argon';
      } else if (joinedHints.includes('carbon')) {
        sharedKey = 'shared_gemini_carbon';
      } else {
        sharedKey = `group_${g.groupId || normalizeModelLookupName(title) || idx}`;
      }

      return {
        groupId: g.groupId || `group-${idx}`,
        sharedKey,
        title,
        description: desc,
        explicitModelNames,
        normalizedExplicitNames: explicitModelNames.map(normalizeModelLookupName).filter(Boolean),
        buckets
      };
    });

    // 2. 将 clientModelConfigs 按产品折叠多挡位（如 Low/Medium/High/XHigh）
    const productMap = new Map();
    const fallbackGroupNames = {
      shared_gemini_main: 'Gemini Neon / Helium / Hydrogen / 3.8 Flash',
      shared_3p_pool: 'Claude Opus/Sonnet 5.5 / GPT-OSS 120B (第三方共享池)',
      shared_gemini_argon: 'Gemini 4 Argon / Orchestrator',
      shared_gemini_carbon: 'Gemini 4 Carbon'
    };
    const CORE_SHARED_POOLS = new Set(Object.keys(fallbackGroupNames));

    for (const cfg of rawConfigs) {
      if (!cfg || typeof cfg !== 'object') continue;
      if (cfg.isHistorical === true) continue;
      if (cfg.isInternal === true) continue;
      const rawMId = String(cfg.modelId || cfg.model || '').trim().toLowerCase();
      const rawMAlias = String(cfg.modelOrAlias?.model || '').trim().toLowerCase();
      if ((rawMId.startsWith('chat_') && /^chat_\d+$/.test(rawMId)) || (rawMAlias.startsWith('chat_') && /^chat_\d+$/.test(rawMAlias))) continue;
      if (rawMId.startsWith('tab_') || rawMAlias.startsWith('tab_')) continue;
      const isLegacyRetiredCfg = /^gemini-2\.5-/i.test(rawMId)
        || /^gemini-2\.5-/i.test(rawMAlias)
        || /^gemini\s*2\.5\b/i.test(String(cfg.label || ''));
      if (isLegacyRetiredCfg) continue;
      const gInfo = groupModelProduct(cfg);
      const avail = classifyModelQuotaAvailability(cfg, planStatus);
      const qi = cfg.quotaInfo || {};
      const parsedFrac = parseQuotaFraction(qi, { unavailable: avail.noPermission, schemaKind: 'codeium_quota_info' });
      const resetMeta = formatQuotaResetMeta(qi.resetTime || null, nowMs);
      const poolKey = getModelPoolKey(cfg);
      const defaultSharedKey = getSharedQuotaGroupKey(cfg);

      // 查找匹配的 quotaSummary group
      const cfgNorm = normalizeModelLookupName(gInfo.productLabel || cfg.label || cfg.modelId);
      const matchedSummaryGroup = parsedGroups.find(pg => {
        if (pg.normalizedExplicitNames.some(en => en && (cfgNorm === en || cfgNorm.includes(en) || en.includes(cfgNorm)))) {
          return true;
        }
        return pg.sharedKey === defaultSharedKey;
      }) || null;

      const resolvedSharedKey = matchedSummaryGroup ? matchedSummaryGroup.sharedKey : defaultSharedKey;
      const allowDynamicCfg = !isLegacyRetiredCfg && resolvedSharedKey !== 'unknown' && (parsedFrac.hasValue || resetMeta.hasResetTime);
      if (!CORE_SHARED_POOLS.has(resolvedSharedKey) && !matchedSummaryGroup && !allowDynamicCfg) continue;

      const pKey = `${resolvedSharedKey}::${gInfo.productKey}`;

      let prod = productMap.get(pKey);
      if (!prod) {
        prod = {
          productKey: gInfo.productKey,
          productLabel: gInfo.productLabel,
          vendor: gInfo.vendor,
          poolKey,
          sharedGroupKey: resolvedSharedKey,
          efforts: [],
          modelIds: [],
          aliases: [],
          rawConfigs: [],
          remainingFraction: null,
          isExhausted: false,
          noPermission: false,
          unavailabilityReason: null,
          noticeTitle: null,
          noticeText: null,
          hasResetTime: false,
          resetTimeIso: null,
          resetAtMs: null,
          resetTimeText: null,
          countdownText: null,
          isResetPassed: false
        };
        productMap.set(pKey, prod);
      }

      if (gInfo.effort && !prod.efforts.includes(gInfo.effort)) prod.efforts.push(gInfo.effort);
      const mId = String(cfg.modelId || cfg.model || '').trim();
      const aliasId = String(cfg.modelOrAlias?.model || '').trim();
      if (mId && !prod.modelIds.includes(mId)) prod.modelIds.push(mId);
      if (aliasId && !prod.aliases.includes(aliasId)) prod.aliases.push(aliasId);
      prod.rawConfigs.push(cfg);

      // 产品级权限状态：如果任意非推荐挡位没权限且全组都无可用挡位才算无权限；若新增可用挡位则解锁
      if (!avail.noPermission) {
        prod._hasAvailableMember = true;
      } else if (!prod.unavailabilityReason && avail.reason) {
        prod.unavailabilityReason = avail.reason;
      }
      if (avail.noticeText && !prod.noticeText) {
        prod.noticeTitle = avail.noticeTitle;
        prod.noticeText = avail.noticeText;
      }

      // 合并 config.quotaInfo
      if (parsedFrac.hasValue) {
        if (prod.remainingFraction === null || parsedFrac.fraction < prod.remainingFraction) {
          prod.remainingFraction = parsedFrac.fraction;
          prod.isExhausted = parsedFrac.isExhausted;
        }
      }
      if (resetMeta.hasResetTime) {
        if (!prod.hasResetTime || (prod.resetAtMs !== null && resetMeta.resetAtMs !== null && resetMeta.resetAtMs < prod.resetAtMs)) {
          prod.hasResetTime = true;
          prod.resetTimeIso = resetMeta.resetTimeIso;
          prod.resetAtMs = resetMeta.resetAtMs;
          prod.resetTimeText = resetMeta.resetTimeText;
          prod.countdownText = resetMeta.countdownText;
          prod.isResetPassed = resetMeta.isResetPassed;
        }
      }
    }

    for (const prod of productMap.values()) {
      prod.noPermission = !prod._hasAvailableMember;
      delete prod._hasAvailableMember;
      if (prod.noPermission) {
        // 无权限模型不将其缺失的 quota 标为耗尽
        prod.remainingFraction = null;
        prod.isExhausted = false;
      }
      prod.percentText = prod.noPermission ? '无权限' : formatQuotaPercentText(prod.remainingFraction);
    }

    // 3. 构建最终共享池卡片列表
    const poolMap = new Map();
    const ensurePool = (sKey, titleHint, summaryGroup = null) => {
      let pool = poolMap.get(sKey);
      if (!pool) {
        pool = {
          poolKey: sKey,
          title: summaryGroup?.title || fallbackGroupNames[sKey] || titleHint || sKey,
          description: summaryGroup?.description || '',
          sourceType: summaryGroup ? 'quota_summary_and_configs' : 'model_configs_only',
          buckets: summaryGroup ? summaryGroup.buckets.map(b => ({ ...b })) : [],
          models: [],
          status: 'unknown',
          statusLabel: '未知',
          primaryBucket: null,
          remainingFraction: null,
          percentText: '未知',
          isExhausted: false,
          noPermission: false,
          unavailabilityReason: null,
          hasResetTime: false,
          resetTimeIso: null,
          resetAtMs: null,
          resetTimeText: null,
          countdownText: null,
          isResetPassed: false
        };
        poolMap.set(sKey, pool);
      }
      return pool;
    };

    for (const pg of parsedGroups) {
      if (CORE_SHARED_POOLS.has(pg.sharedKey) || (Array.isArray(pg.buckets) && pg.buckets.length > 0)) {
        ensurePool(pg.sharedKey, pg.title, pg);
      }
    }

    for (const prod of productMap.values()) {
      const sKey = prod.sharedGroupKey;
      if (!sKey || sKey === 'unknown') continue;
      const summaryGroup = parsedGroups.find(pg => pg.sharedKey === sKey) || null;
      const pool = ensurePool(sKey, prod.productLabel, summaryGroup);
      pool.models.push({
        productKey: prod.productKey,
        productLabel: prod.productLabel,
        vendor: prod.vendor,
        efforts: prod.efforts,
        modelIds: prod.modelIds,
        aliases: prod.aliases,
        noPermission: prod.noPermission,
        unavailabilityReason: prod.unavailabilityReason,
        noticeTitle: prod.noticeTitle,
        noticeText: prod.noticeText,
        remainingFraction: prod.remainingFraction,
        percentText: prod.percentText,
        isExhausted: prod.isExhausted
      });
    }

    // 若 summary group 有 explicitModelNames 但还没对应 config 落入，补充可读模型名占位以便展示
    for (const pg of parsedGroups) {
      const pool = poolMap.get(pg.sharedKey);
      if (pool && pool.models.length === 0 && pg.explicitModelNames.length > 0) {
        for (const name of pg.explicitModelNames) {
          pool.models.push({
            productKey: `summary:${normalizeModelLookupName(name)}`,
            productLabel: name,
            vendor: detectModelVendor(name, name),
            efforts: [],
            modelIds: [],
            aliases: [],
            noPermission: false,
            unavailabilityReason: null,
            noticeTitle: null,
            noticeText: null,
            remainingFraction: null,
            percentText: '—',
            isExhausted: false
          });
        }
      }
    }

    // 为无 buckets 的 pool 从组内可用模型 config.quotaInfo 合成主窗口；并为有 buckets 的计算主限制
    for (const pool of poolMap.values()) {
      const allNoPerm = pool.models.length > 0 && pool.models.every(m => m.noPermission);
      if (allNoPerm) {
        pool.noPermission = true;
        pool.unavailabilityReason = pool.models.find(m => m.unavailabilityReason)?.unavailabilityReason || '当前账号套餐不支持该模型';
        pool.status = 'no_permission';
        pool.statusLabel = '权限不足';
        pool.percentText = '无权限';
        continue;
      }

      if (pool.buckets.length === 0) {
        // 仅由 clientModelConfigs 合成主导窗口
        const validFracs = [];
        let earliestReset = null;
        for (const prod of productMap.values()) {
          if (prod.sharedGroupKey !== pool.poolKey || prod.noPermission) continue;
          if (prod.remainingFraction !== null) validFracs.push(prod.remainingFraction);
          if (prod.hasResetTime && (!earliestReset || (prod.resetAtMs !== null && prod.resetAtMs < earliestReset.resetAtMs))) {
            earliestReset = prod;
          }
        }
        if (validFracs.length > 0 || earliestReset) {
          const minFrac = validFracs.length > 0 ? Math.min(...validFracs) : null;
          pool.buckets.push({
            bucketId: 'config-primary',
            windowKey: pool.poolKey === 'shared_gemini_argon' ? 'weekly' : 'quota',
            windowShort: pool.poolKey === 'shared_gemini_argon' ? '7d' : '',
            windowLabel: pool.poolKey === 'shared_gemini_argon' ? '每周限额' : '当前主限额',
            remainingFraction: minFrac,
            percentText: formatQuotaPercentText(minFrac),
            isExhausted: minFrac === 0,
            fractionSource: validFracs.length > 0 ? 'client_config' : 'missing',
            hasResetTime: Boolean(earliestReset?.hasResetTime),
            resetTimeIso: earliestReset?.resetTimeIso || null,
            resetAtMs: earliestReset?.resetAtMs || null,
            resetTimeText: earliestReset?.resetTimeText || null,
            countdownText: earliestReset?.countdownText || null,
            isResetPassed: Boolean(earliestReset?.isResetPassed)
          });
        }
      }

      // 从 buckets 中统一选出主窗口（更紧缩优先 + 5h/7d 确定性平局规则）
      const { primaryBucket: pb, selectionReason } = selectPrimaryQuotaBucket(pool.buckets);
      pool.selectionReason = selectionReason;
      if (pb && pb.remainingFraction !== null && pb.remainingFraction !== undefined) {
        pool.primaryBucket = pb;
        pool.remainingFraction = pb.remainingFraction;
        pool.percentText = pb.percentText;
        pool.isExhausted = pb.isExhausted;
        pool.hasResetTime = pb.hasResetTime;
        pool.resetTimeIso = pb.resetTimeIso;
        pool.resetAtMs = pb.resetAtMs;
        pool.resetTimeText = pb.resetTimeText;
        pool.countdownText = pb.countdownText;
        pool.isResetPassed = pb.isResetPassed;
        if (pb.isExhausted || pb.remainingFraction === 0) {
          pool.status = 'exhausted';
          pool.statusLabel = '额度耗尽';
        } else if (pb.remainingFraction <= 0.2) {
          pool.status = 'low';
          pool.statusLabel = '余量较低';
        } else {
          pool.status = 'available';
          pool.statusLabel = '正常可用';
        }
      } else if (pb) {
        pool.primaryBucket = pb;
        pool.hasResetTime = pb.hasResetTime;
        pool.resetTimeIso = pb.resetTimeIso;
        pool.resetAtMs = pb.resetAtMs;
        pool.resetTimeText = pb.resetTimeText;
        pool.countdownText = pb.countdownText;
        pool.isResetPassed = pb.isResetPassed;
        pool.status = 'unknown';
        pool.statusLabel = '未知';
        pool.percentText = '未知';
      }

      // 优化池标题：若池内模型名比 group description 更清晰则补充
      if (!summaryTitleLooksDescriptive(pool.title) && pool.models.length > 0) {
        pool.title = pool.models.map(m => m.productLabel).slice(0, 3).join(' / ');
      }
    }

    function summaryTitleLooksDescriptive(titleStr) {
      return typeof titleStr === 'string' && titleStr.trim().length > 0 && !titleStr.startsWith('group_') && !titleStr.startsWith('shared_');
    }

    const pools = Array.from(poolMap.values());

    // 4. 匹配当前会话模型与浏览查看池（浏览不修改 currentModel）
    const findMatchedForTarget = (targetInput) => {
      if (!targetInput || targetInput.isUnknownModel) return { pool: null, model: null };
      const targetCandidates = typeof targetInput === 'object'
        ? [targetInput.modelId, targetInput.modelOrAlias?.model, targetInput.label, targetInput.model]
          .filter(v => typeof v === 'string' && v.trim())
        : [String(targetInput)].filter(v => v.trim());
      const targetProductKey = typeof targetInput === 'object' && targetInput.productKey
        ? String(targetInput.productKey).trim()
        : '';
      if (targetCandidates.length === 0 && !targetProductKey) return { pool: null, model: null };
      const targetLowers = targetCandidates.map(v => v.trim().toLowerCase());
      const targetStripped = targetLowers.map(v => v.replace(/^model_/, ''));
      const targetNorms = [...new Set(targetCandidates.map(normalizeModelLookupName).filter(Boolean))];

      // 1. 最高优先级：精确 modelId / aliases（避免跨池名称模糊匹配抢占 M667/M668/M537 等独立实体）
      for (const pool of pools) {
        for (const m of pool.models) {
          const allIds = [...m.modelIds, ...m.aliases].map(x => x.toLowerCase());
          if (allIds.some(id => targetLowers.includes(id) || targetStripped.includes(id.replace(/^model_/, '')))) {
            return { pool, model: m };
          }
        }
      }
      // 2. 次优先级：精确 productKey
      if (targetProductKey) {
        for (const pool of pools) {
          for (const m of pool.models) {
            if (m.productKey && m.productKey === targetProductKey) {
              return { pool, model: m };
            }
          }
        }
      }
      // 3. 展示名与归一化产品名匹配
      for (const pool of pools) {
        for (const m of pool.models) {
          if (m.productLabel && targetLowers.includes(m.productLabel.toLowerCase())) {
            return { pool, model: m };
          }
          const mNorm = normalizeModelLookupName(m.productLabel);
          if (mNorm && targetNorms.includes(mNorm)) {
            return { pool, model: m };
          }
        }
      }
      const fallbackGroup = getSharedQuotaGroupKey(targetInput);
      const byGroup = pools.find(p => p.poolKey === fallbackGroup);
      if (byGroup) {
        return { pool: byGroup, model: byGroup.models[0] || null };
      }
      return { pool: null, model: null };
    };

    const currentMatch = findMatchedForTarget(input.currentModel);
    const browsePool = input.browsePoolKey
      ? (pools.find(p => p.poolKey === input.browsePoolKey) || currentMatch.pool || pools[0] || null)
      : (currentMatch.pool || pools[0] || null);

    // 5. 数据新鲜度与刷新状态机
    const hasAnyPoolData = pools.length > 0 && pools.some(p => p.remainingFraction !== null || p.noPermission);
    const anyResetPassed = pools.some(p => p.isResetPassed && p.remainingFraction === 0);
    const ageMs = fetchedAtMs !== null ? Math.max(0, nowMs - fetchedAtMs) : null;
    const isAgeExpired = ageMs !== null && ageMs > staleThresholdMs;

    let syncState = 'unknown';
    if (!hasAnyPoolData && lastError) {
      syncState = 'error';
    } else if (hasAnyPoolData && (lastError || isAgeExpired || anyResetPassed)) {
      syncState = 'stale';
    } else if (hasAnyPoolData) {
      syncState = 'fresh';
    } else {
      syncState = 'unknown';
    }

    for (const pool of pools) {
      const paceStatus = pool.noPermission
        ? 'no_permission'
        : (syncState === 'error' || syncState === 'stale' ? syncState : pool.status);
      for (const b of (pool.buckets || [])) {
        b.pace = evaluateQuotaPace(b, nowMs, { status: paceStatus });
      }
      if (pool.primaryBucket && !pool.primaryBucket.pace) {
        pool.primaryBucket.pace = evaluateQuotaPace(pool.primaryBucket, nowMs, { status: paceStatus });
      }
    }

    // 6. 顶栏与概览裁决（严禁仅凭网络错误显示耗尽；不只是颜色表达）
    let activeStatus = 'unknown';
    let activeStatusLabel = '未知';
    let badgeText = '未知';
    let badgeTag = '';
    let activeFraction = null;
    let activeResetMeta = formatQuotaResetMeta(null, nowMs);

    if (syncState === 'error') {
      activeStatus = 'error';
      activeStatusLabel = '刷新失败';
      badgeText = '失败';
      badgeTag = '重试';
    } else if (currentMatch.model?.noPermission || currentMatch.pool?.noPermission) {
      activeStatus = 'no_permission';
      activeStatusLabel = '权限不足';
      badgeText = '无权限';
      badgeTag = '';
    } else if (currentMatch.pool) {
      const p = currentMatch.pool;
      activeFraction = p.remainingFraction;
      activeResetMeta = {
        hasResetTime: p.hasResetTime,
        resetTimeIso: p.resetTimeIso,
        resetAtMs: p.resetAtMs,
        resetTimeText: p.resetTimeText,
        countdownText: p.countdownText,
        isResetPassed: p.isResetPassed
      };
      if (p.remainingFraction === null) {
        activeStatus = syncState === 'stale' ? 'stale' : 'unknown';
        activeStatusLabel = syncState === 'stale' ? '数据过期' : '未知';
        badgeText = syncState === 'stale' ? '过期' : '未知';
      } else if (p.isExhausted || p.remainingFraction === 0) {
        activeStatus = syncState === 'stale' ? 'stale' : 'exhausted';
        activeStatusLabel = syncState === 'stale' ? '数据过期（上次已耗尽）' : '额度耗尽';
        badgeText = '已耗尽';
        badgeTag = p.primaryBucket?.windowShort || '';
      } else {
        activeStatus = syncState === 'stale' ? 'stale' : (p.remainingFraction <= 0.2 ? 'low' : 'available');
        activeStatusLabel = syncState === 'stale' ? '数据过期' : (p.remainingFraction <= 0.2 ? '余量较低' : '正常可用');
        badgeText = p.percentText;
        badgeTag = syncState === 'stale' ? '过期' : (p.primaryBucket?.windowShort || '');
      }
    } else if (!input.currentModel?.isUnknownModel && syncState === 'stale') {
      activeStatus = 'stale';
      activeStatusLabel = '数据过期';
      badgeText = '过期';
    } else if (hasAnyPoolData && !input.currentModel) {
      // 未确定当前模型但已获取池数据：取所有可用池中最紧缩的一个或明确标注未识别当前模型
      activeStatus = 'unknown';
      activeStatusLabel = '未匹配当前模型';
      badgeText = '未知';
    }

    const rawSorts = input.clientModelSorts || userStatusRoot?.cascadeModelConfigData?.clientModelSorts || [];
    const clientModelSorts = sanitizeClientModelSorts(rawSorts);
    const defaultOverrideModelConfig = input.defaultOverrideModelConfig
      || userStatusRoot?.cascadeModelConfigData?.defaultOverrideModelConfig
      || null;
    const groupedModels = buildGroupedModelMenu({
      cascadeModelConfigs: rawConfigs,
      clientModelSorts,
      defaultOverrideModelConfig,
      planStatus,
      pools,
      nowMs
    });

    return {
      schemaVersion: 1,
      syncState,
      fetchedAtMs,
      nextRefreshAtMs,
      staleThresholdMs,
      lastError,
      errorKind,
      currentModel: currentMatch.model
        ? {
          productKey: currentMatch.model.productKey,
          productLabel: currentMatch.model.productLabel,
          poolKey: currentMatch.pool.poolKey,
          poolTitle: currentMatch.pool.title,
          noPermission: currentMatch.model.noPermission,
          unavailabilityReason: currentMatch.model.unavailabilityReason,
          noticeText: currentMatch.model.noticeText
        }
        : (input.currentModel ? { productLabel: String(input.currentModel?.label || input.currentModel), poolKey: null, poolTitle: null } : null),
      activeStatus,
      activeStatusLabel,
      badge: {
        text: badgeText,
        tag: badgeTag,
        fraction: activeFraction,
        status: activeStatus,
        statusLabel: activeStatusLabel
      },
      activeReset: activeResetMeta,
      browsePoolKey: browsePool?.poolKey || null,
      planTierName: planStatus?.tierName || planStatus?.planName || null,
      planTierKey: planStatus?.tierKey || null,
      planTierId: planStatus?.tierId || null,
      planTeamsTier: planStatus?.teamsTier || null,
      pools,
      clientModelSorts,
      groupedModels,
      basisNote: '仅依据宿主接口返回的剩余比例与重置时间展示，不凭空换算剩余 Token 数量。'
    };
  }

  const MENU_EFFORT_ORDER = ['Minimal', 'Low', 'Medium', 'High', 'Extra', 'XHigh', 'Extra High', 'Max'];

  function sortEffortsCanonical(list = []) {
    const uniq = [];
    const seen = new Set();
    for (const raw of list) {
      const norm = normalizeEffortValue(raw);
      if (!norm) continue;
      const key = norm.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      uniq.push(norm);
    }
    uniq.sort((a, b) => {
      const ia = MENU_EFFORT_ORDER.findIndex(x => x.toLowerCase() === a.toLowerCase());
      const ib = MENU_EFFORT_ORDER.findIndex(x => x.toLowerCase() === b.toLowerCase());
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b);
    });
    return uniq;
  }

  /**
   * 规范化宿主下发的 clientModelSorts 结构
   */
  function sanitizeClientModelSorts(rawSorts) {
    if (!Array.isArray(rawSorts)) return [];
    const out = [];
    for (const s of rawSorts) {
      if (!s || typeof s !== 'object') continue;
      const groups = Array.isArray(s.groups)
        ? s.groups.map(g => ({
          modelIds: Array.isArray(g?.modelIds) ? g.modelIds.map(x => String(x || '').trim()).filter(Boolean) : []
        })).filter(g => g.modelIds.length > 0)
        : [];
      out.push({
        name: typeof s.name === 'string' ? s.name.trim() : '',
        displayName: typeof s.displayName === 'string' ? s.displayName.trim() : '',
        groups
      });
    }
    return out;
  }

  /**
   * 判断配置项是否属于 Orchestrator 路由预设或角色配置
   */
  function isOrchestratorConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return false;
    const label = String(cfg.label || cfg.modelDisplayName || '').trim();
    const id = String(cfg.modelId || cfg.model || cfg.modelOrAlias?.model || '').trim();
    if (/^orchestrator\b/i.test(label) || /\borchestrator\b/i.test(id)) return true;
    if (cfg.orchestratorRole || cfg.plannerModel || cfg.executorModel) return true;
    return false;
  }

  /**
   * 将宿主 clientModelConfigs 与 clientModelSorts 去重聚合为「模型 × 独立思考档位 + 单一 Orchestrator 入口」菜单模型
   */
  function buildGroupedModelMenu(input = {}) {
    const rawConfigs = Array.isArray(input.cascadeModelConfigs) ? input.cascadeModelConfigs : [];
    const cleanSorts = sanitizeClientModelSorts(input.clientModelSorts);
    const planStatus = input.planStatus || null;
    const pools = Array.isArray(input.pools) ? input.pools : [];

    // 根据 clientModelSorts 建立宿主原始顺序权重映射（同一模型取最早出现的索引）
    const sortRankByIdOrLabel = new Map();
    let rankCounter = 0;
    for (const s of cleanSorts) {
      for (const grp of (s.groups || [])) {
        for (const mId of (grp.modelIds || [])) {
          const k = String(mId || '').trim().toLowerCase();
          if (k && !sortRankByIdOrLabel.has(k)) {
            sortRankByIdOrLabel.set(k, rankCounter++);
          }
        }
      }
    }

    const baseProductMap = new Map();
    const orchestratorConfigs = [];
    const plannerItems = [];
    const executorItems = [];
    const seenPlannerIds = new Set();
    const seenExecutorIds = new Set();

    let seqIdx = 0;
    for (const cfg of rawConfigs) {
      if (!cfg || typeof cfg !== 'object') continue;
      if (cfg.isHistorical === true || cfg.isInternal === true) continue;
      const rawMId = String(cfg.modelId || cfg.model || '').trim();
      const rawAlias = String(cfg.modelOrAlias?.model || '').trim();
      const lowMId = rawMId.toLowerCase();
      const lowAlias = rawAlias.toLowerCase();
      if ((lowMId.startsWith('chat_') && /^chat_\d+$/.test(lowMId)) || (lowAlias.startsWith('chat_') && /^chat_\d+$/.test(lowAlias))) continue;
      if (lowMId.startsWith('tab_') || lowAlias.startsWith('tab_')) continue;
      if (/^gemini-2\.5-/i.test(lowMId) || /^gemini-2\.5-/i.test(lowAlias) || /^gemini\s*2\.5\b/i.test(String(cfg.label || ''))) continue;

      const avail = classifyModelQuotaAvailability(cfg, planStatus);
      const qi = cfg.quotaInfo || {};
      const parsedFrac = parseQuotaFraction(qi, { unavailable: avail.noPermission, schemaKind: 'codeium_quota_info' });
      const label = String(cfg.label || cfg.modelDisplayName || rawMId || rawAlias || '').trim();
      const modelId = rawMId || rawAlias || label;

      if (isOrchestratorConfig(cfg)) {
        const subMatch = label.match(/^orchestrator\s*[（(]([^()（）]+)[)）]/i);
        const targetName = subMatch ? subMatch[1].trim() : label;
        const poolHit = pools.find(p => p.poolKey === getSharedQuotaGroupKey(cfg)) || null;
        const variantObj = {
          modelId,
          alias: rawAlias || null,
          label: label || modelId,
          targetLabel: targetName || label,
          unavailable: avail.unavailable,
          unavailabilityReason: avail.reason || null,
          noticeText: avail.noticeText || null,
          isRecommended: cfg.isRecommended === true,
          remainingFraction: avail.noPermission ? null : (parsedFrac.hasValue ? parsedFrac.fraction : (poolHit?.remainingFraction ?? null)),
          percentText: avail.noPermission ? '无权限' : (parsedFrac.hasValue ? formatQuotaPercentText(parsedFrac.fraction) : (poolHit?.percentText || '—')),
          plannerModel: cfg.plannerModel || null,
          executorModel: cfg.executorModel || null
        };
        orchestratorConfigs.push(variantObj);

        if (cfg.orchestratorRole === 'planner' && !seenPlannerIds.has(modelId.toLowerCase())) {
          seenPlannerIds.add(modelId.toLowerCase());
          plannerItems.push(variantObj);
        } else if (cfg.orchestratorRole === 'executor' && !seenExecutorIds.has(modelId.toLowerCase())) {
          seenExecutorIds.add(modelId.toLowerCase());
          executorItems.push(variantObj);
        }
        continue;
      }

      const gInfo = groupModelProduct(cfg);
      const pKey = gInfo.productKey;
      const sortRank = Math.min(
        sortRankByIdOrLabel.get(lowMId) ?? Infinity,
        sortRankByIdOrLabel.get(lowAlias) ?? Infinity,
        sortRankByIdOrLabel.get(label.toLowerCase()) ?? Infinity,
        sortRankByIdOrLabel.get(gInfo.productLabel.toLowerCase()) ?? Infinity
      );

      let entry = baseProductMap.get(pKey);
      if (!entry) {
        const matchedPoolFromSummary = pools.find(p => Array.isArray(p.models) && p.models.some(pm => pm.productKey === pKey || pm.productLabel === gInfo.productLabel)) || null;
        entry = {
          productKey: pKey,
          productLabel: gInfo.productLabel,
          vendor: gInfo.vendor,
          poolKey: matchedPoolFromSummary?.poolKey || getSharedQuotaGroupKey(cfg),
          variants: [],
          _seqIdx: seqIdx++,
          _sortRank: sortRank
        };
        baseProductMap.set(pKey, entry);
      } else if (sortRank < entry._sortRank) {
        entry._sortRank = sortRank;
      }

      const poolHit = pools.find(p => p.poolKey === entry.poolKey) || null;
      entry.variants.push({
        modelId,
        alias: rawAlias || null,
        label: label || gInfo.productLabel,
        effort: gInfo.effort || null,
        isRecommended: cfg.isRecommended === true,
        unavailable: avail.unavailable,
        unavailabilityReason: avail.reason || null,
        noticeText: avail.noticeText || null,
        supportsImages: typeof cfg.supportsImages === 'boolean' ? cfg.supportsImages : undefined,
        remainingFraction: avail.noPermission ? null : (parsedFrac.hasValue ? parsedFrac.fraction : (poolHit?.remainingFraction ?? null)),
        percentText: avail.noPermission ? '无权限' : (parsedFrac.hasValue ? formatQuotaPercentText(parsedFrac.fraction) : (poolHit?.percentText || '—'))
      });
    }

    const baseModels = Array.from(baseProductMap.values())
      .sort((a, b) => {
        const ra = Number.isFinite(a._sortRank) ? a._sortRank : Infinity;
        const rb = Number.isFinite(b._sortRank) ? b._sortRank : Infinity;
        if (ra !== rb) return ra - rb;
        return a._seqIdx - b._seqIdx;
      })
      .map(entry => {
        const availableVariants = entry.variants.filter(v => !v.unavailable);
        const allEffortsRaw = (availableVariants.length > 0 ? availableVariants : entry.variants)
          .map(v => v.effort)
          .filter(Boolean);
        const supportedEfforts = sortEffortsCanonical(allEffortsRaw);
        const isFixedEffort = supportedEfforts.length <= 1;
        const fixedEffortLabel = supportedEfforts.length === 1 ? supportedEfforts[0] : null;
        const defRes = resolveTargetVariantFromVariants(
          entry.variants,
          null,
          input.defaultOverrideModelConfig
        );
        const firstNotice = entry.variants.find(v => v.noticeText)?.noticeText || null;
        const firstUnavail = entry.variants.find(v => v.unavailabilityReason)?.unavailabilityReason || null;
        const anyFrac = availableVariants.find(v => typeof v.remainingFraction === 'number') || entry.variants[0] || null;
        return {
          productKey: entry.productKey,
          productLabel: entry.productLabel,
          vendor: entry.vendor,
          poolKey: entry.poolKey,
          supportedEfforts,
          isFixedEffort,
          fixedEffortLabel,
          defaultEffort: defRes?.effort || fixedEffortLabel || null,
          defaultModelId: defRes?.modelId || entry.variants[0]?.modelId || null,
          variants: entry.variants,
          unavailable: availableVariants.length === 0,
          unavailabilityReason: availableVariants.length === 0 ? (firstUnavail || '当前套餐无权访问该模型') : null,
          noticeText: firstNotice,
          remainingFraction: anyFrac?.remainingFraction ?? null,
          percentText: anyFrac?.percentText || (availableVariants.length === 0 ? '无权限' : '—')
        };
      });

    // 判断宿主是否支持独立 Planner / Executor 选择；默认只列出真实预设组合，不虚构支持独立调整档位
    const hasExplicitRoleSplit = (
      plannerItems.length > 0 && executorItems.length > 0
    ) || Boolean(input.orchestratorRolesSupported === true);

    const orchestrator = {
      hasOrchestrator: orchestratorConfigs.length > 0 || hasExplicitRoleSplit,
      supportsIndependentRoles: hasExplicitRoleSplit,
      supportsEffortSelection: false,
      planners: plannerItems,
      executors: executorItems,
      presets: orchestratorConfigs,
      allUnavailable: orchestratorConfigs.length > 0 && orchestratorConfigs.every(p => p.unavailable)
    };

    return {
      schemaVersion: 1,
      baseModels,
      orchestrator,
      clientModelSorts: cleanSorts,
      allConfigsCount: rawConfigs.length
    };
  }

  function resolveTargetVariantFromVariants(variants = [], desiredEffort = null, defaultOverrideModelConfig = null) {
    const avail = (variants || []).filter(v => v && !v.unavailable);
    if (!avail.length) return null;

    const normDesired = desiredEffort ? normalizeEffortValue(desiredEffort) : null;
    if (normDesired) {
      const exact = avail.find(v => v.effort && v.effort.toLowerCase() === normDesired.toLowerCase());
      if (exact) return exact;
      // 兼容 XHigh 与 Extra High 在跨系列间的平滑沿用
      if (normDesired === 'XHigh' || normDesired === 'Extra High') {
        const alt = avail.find(v => v.effort === 'Extra High' || v.effort === 'XHigh');
        if (alt) return alt;
      }
    }

    // 未能精确沿用：按宿主推荐/默认规则选取目标模型可用档位
    const overrideId = String(defaultOverrideModelConfig?.modelOrAlias?.model || defaultOverrideModelConfig?.modelId || '').trim().toLowerCase();
    if (overrideId) {
      const byOverride = avail.find(v =>
        String(v.modelId || '').toLowerCase() === overrideId
        || String(v.alias || '').toLowerCase() === overrideId
      );
      if (byOverride) return byOverride;
    }
    const recommended = avail.find(v => v.isRecommended === true);
    if (recommended) return recommended;

    const hostFallbackOrder = ['Medium', 'High', 'Low', 'Extra High', 'XHigh', 'Extra', 'Minimal', 'Max'];
    for (const candEffort of hostFallbackOrder) {
      const hit = avail.find(v => v.effort && v.effort.toLowerCase() === candEffort.toLowerCase());
      if (hit) return hit;
    }
    return avail[0];
  }

  /**
   * 依据宿主规则为目标基础模型解析最佳思考档位与真实变体，返回是否沿用/回退以及是否落入高耗能档位
   */
  function resolveTargetModelAndEffort(groupedMenu, targetProductKey, desiredEffort = null, opts = {}) {
    if (!groupedMenu || typeof groupedMenu !== 'object') {
      return { ok: false, reason: 'missing_menu' };
    }
    const baseModels = Array.isArray(groupedMenu.baseModels) ? groupedMenu.baseModels : [];
    const targetModel = baseModels.find(m => m.productKey === targetProductKey || m.productLabel === targetProductKey) || null;
    if (!targetModel) {
      // 检查是否匹配 Orchestrator 预设
      const orchPresets = groupedMenu.orchestrator?.presets || [];
      const orchHit = orchPresets.find(p => p.modelId === targetProductKey || p.label === targetProductKey || p.targetLabel === targetProductKey);
      if (orchHit) {
        if (orchHit.unavailable) {
          return { ok: false, reason: orchHit.unavailabilityReason || 'unavailable', unavailable: true };
        }
        return {
          ok: true,
          isOrchestrator: true,
          productKey: 'orchestrator',
          productLabel: orchHit.label,
          variant: orchHit,
          modelId: orchHit.modelId,
          effort: null,
          isFixedEffort: true,
          fallbackApplied: false,
          highFallbackWarning: false
        };
      }
      return { ok: false, reason: 'model_not_found' };
    }

    if (targetModel.unavailable) {
      return {
        ok: false,
        reason: targetModel.unavailabilityReason || '当前套餐无权访问该模型',
        unavailable: true,
        targetModel
      };
    }

    const normDesired = desiredEffort ? normalizeEffortValue(desiredEffort) : null;
    const chosen = resolveTargetVariantFromVariants(
      targetModel.variants,
      normDesired,
      opts.defaultOverrideModelConfig || null
    );
    if (!chosen) {
      return { ok: false, reason: 'no_available_variant', unavailable: true, targetModel };
    }

    const actualEffort = chosen.effort || null;
    const reusedCompat = Boolean(
      normDesired &&
      actualEffort &&
      (actualEffort.toLowerCase() === normDesired.toLowerCase()
        || ((normDesired === 'XHigh' || normDesired === 'Extra High') && (actualEffort === 'XHigh' || actualEffort === 'Extra High')))
    );
    const fallbackApplied = Boolean(normDesired && !reusedCompat);
    const highFallbackWarning = Boolean(
      fallbackApplied && actualEffort && /^(High|Extra High|XHigh|Extra|Max)$/i.test(actualEffort)
    );

    return {
      ok: true,
      isOrchestrator: false,
      productKey: targetModel.productKey,
      productLabel: targetModel.productLabel,
      variant: chosen,
      modelId: chosen.modelId,
      effort: actualEffort,
      supportedEfforts: targetModel.supportedEfforts || [],
      isFixedEffort: Boolean(targetModel.isFixedEffort),
      fallbackApplied,
      fallbackFrom: fallbackApplied ? normDesired : null,
      fallbackTo: fallbackApplied ? actualEffort : null,
      highFallbackWarning
    };
  }

  /**
   * 将简化选择器目标变体与宿主原生下拉行文本精确对齐，防止基础模型与 Orchestrator 混串
   */
  function matchHostMenuOptionText(candidateText, targetVariant, targetProductLabel = '') {
    const cleanCand = String(candidateText || '').replace(/\s+/g, ' ').trim();
    if (!cleanCand || !targetVariant) return false;
    const targetLabel = String(targetVariant.label || '').replace(/\s+/g, ' ').trim();
    const targetProd = String(targetProductLabel || '').replace(/\s+/g, ' ').trim();
    const targetEff = targetVariant.effort ? normalizeEffortValue(targetVariant.effort) : null;
    const isTargetOrch = /^orchestrator\b/i.test(targetLabel);
    const isCandOrch = /^orchestrator\b/i.test(cleanCand);
    if (isTargetOrch !== isCandOrch) return false;

    const stripDecor = (s) => s
      .replace(/\s+(?:new|beta|preview|recommended|unavailable)\b.*$/i, '')
      .replace(/[()（）]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    const candCore = stripDecor(cleanCand);
    const lblCore = stripDecor(targetLabel);
    if (lblCore && candCore === lblCore) return true;
    if (targetProd && targetEff) {
      const joinedCore = stripDecor(`${targetProd} ${targetEff}`);
      if (candCore === joinedCore) return true;
      if (targetEff === 'Extra High' && candCore === stripDecor(`${targetProd} XHigh`)) return true;
      if (targetEff === 'XHigh' && candCore === stripDecor(`${targetProd} Extra High`)) return true;
    } else if (targetProd && candCore === stripDecor(targetProd)) {
      return true;
    }
    return false;
  }

  /**
   * 严格校验外部链接是否属于官方白名单（官方仓库或作者署名主页）
   */
  function formatApproxTokensShort(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num < 0) return null;
    if (num >= 1000000000) return `${(num / 1000000000).toFixed(2)}B`;
    if (num >= 1000000) return `${(num / 1000000).toFixed(num >= 10000000 ? 1 : 2)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(num >= 100000 ? 0 : 1)}K`;
    return String(Math.round(num));
  }

  function inferQuotaWindowDurationMs(windowKey, bucketId = '') {
    const k = String(windowKey || bucketId || '').toLowerCase();
    if (!k) return null;
    if (k === '5h' || k.includes('5hour') || k.includes('5_hour')) return 5 * 3600000;
    if (k === 'weekly' || k === '7d' || k.includes('week')) return 7 * 86400000;
    if (k === 'daily' || k === '24h' || k.includes('day')) return 24 * 3600000;
    return null;
  }

  const QUOTA_PACE_TIERS = {
    1: { tier: 1, tierKey: 'surplus', colorGroup: 'green', colorDark: '#22C55E', colorLight: '#16A34A' },
    2: { tier: 2, tierKey: 'balanced', colorGroup: 'green', colorDark: '#34D399', colorLight: '#10B981' },
    3: { tier: 3, tierKey: 'fast', colorGroup: 'amber', colorDark: '#F59E0B', colorLight: '#D97706' },
    4: { tier: 4, tierKey: 'overburn', colorGroup: 'red', colorDark: '#EF4444', colorLight: '#DC2626' }
  };

  /**
   * 评估单个限额窗口（5h / weekly）的消耗节奏与 20 格分段显示参数
   */
  function evaluateQuotaPace(bucket, nowMs = Date.now(), options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    if (!bucket || typeof bucket !== 'object') {
      return { available: false, reason: 'invalid_bucket' };
    }
    const status = String(opts.status ?? bucket.status ?? '').trim().toLowerCase();
    if (status === 'no_permission' || status === 'error' || status === 'unknown' || status === 'stale') {
      return { available: false, reason: status };
    }

    const rawFrac = bucket.remainingFraction;
    if (rawFrac === null || rawFrac === undefined || !Number.isFinite(Number(rawFrac))) {
      return { available: false, reason: 'missing_fraction' };
    }

    const windowKey = String(bucket.windowKey || '').trim().toLowerCase();
    const windowShort = String(bucket.windowShort || '').trim().toLowerCase();
    let windowDurationMs = null;
    if (windowKey === '5h' || windowShort === '5h') {
      windowDurationMs = 5 * 3600 * 1000;
    } else if (windowKey === 'weekly' || windowShort === '7d') {
      windowDurationMs = 7 * 24 * 3600 * 1000;
    }
    if (!windowDurationMs) {
      return { available: false, reason: 'unknown_window' };
    }

    const curNow = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    let resetAtMs = null;
    if (bucket.resetAtMs !== null && bucket.resetAtMs !== undefined && Number.isFinite(Number(bucket.resetAtMs))) {
      resetAtMs = Number(bucket.resetAtMs);
    } else if (typeof (bucket.resetTimeIso || bucket.resetTime || bucket.reset_time) === 'string') {
      const parsed = Date.parse(String(bucket.resetTimeIso || bucket.resetTime || bucket.reset_time));
      if (Number.isFinite(parsed)) resetAtMs = parsed;
    }

    if (!resetAtMs || bucket.hasResetTime === false) {
      return { available: false, reason: 'missing_reset_time' };
    }
    if (bucket.isResetPassed === true || resetAtMs <= curNow) {
      return { available: false, reason: 'reset_passed' };
    }

    const PACE_EPS = 1e-9;
    const quotaRemaining = Math.max(0, Math.min(1, Number(rawFrac)));
    const remainingTimeMs = Math.max(0, resetAtMs - curNow);
    const timeRemaining = Math.max(0, Math.min(1, remainingTimeMs / windowDurationMs));
    const delta = Math.max(-1, Math.min(1, quotaRemaining - timeRemaining));

    const totalBlocks = 20;
    const rawUnits = quotaRemaining * totalBlocks;
    const fullBlocks = Math.min(totalBlocks, Math.floor(rawUnits + PACE_EPS));
    const partialRaw = fullBlocks >= totalBlocks ? 0 : Math.max(0, rawUnits - fullBlocks);
    const partialBlockFrac = partialRaw < PACE_EPS ? 0 : Number(partialRaw.toFixed(6));
    const hasMinVisibleBlock = quotaRemaining > 0 && fullBlocks === 0 && partialBlockFrac > 0;
    const partialVisualOpacity = hasMinVisibleBlock && partialBlockFrac < 0.25 ? 0.25 : partialBlockFrac;

    const isExhausted = quotaRemaining === 0 || bucket.isExhausted === true;
    let tier = 1;
    if (isExhausted || delta < -0.40 - PACE_EPS || (quotaRemaining < 0.25 - PACE_EPS && delta < -0.20 - PACE_EPS)) {
      tier = 4;
    } else if (delta < -0.05 - PACE_EPS) {
      tier = 3;
    } else if (delta < 0.10 - PACE_EPS) {
      tier = 2;
    } else {
      tier = 1;
    }
    const tierMeta = QUOTA_PACE_TIERS[tier];

    const quotaPct = Number((quotaRemaining * 100).toFixed(1));
    const timePct = Math.round(timeRemaining * 100);
    const rawDeltaPct = delta * 100;
    const deltaPct = Math.abs(rawDeltaPct) < 0.05 ? 0 : Math.round(rawDeltaPct);
    const hasGap = delta < -1e-4;
    const gapLeftPct = Number((quotaRemaining * 100).toFixed(2));
    const gapWidthPct = hasGap ? Number(((timeRemaining - quotaRemaining) * 100).toFixed(2)) : 0;

    const elapsedFrac = 1 - timeRemaining;
    const usedFrac = 1 - quotaRemaining;
    let estRunoutMs = null;
    if (!isExhausted && elapsedFrac >= 0.05 && usedFrac > 0 && quotaRemaining > 0) {
      const projected = Math.round((quotaRemaining / usedFrac) * elapsedFrac * windowDurationMs);
      if (Number.isFinite(projected) && projected > 0 && projected < remainingTimeMs) {
        estRunoutMs = projected;
      }
    }

    return {
      available: true,
      windowDurationMs,
      remainingTimeMs,
      quotaRemaining,
      timeRemaining,
      delta,
      quotaPct,
      timePct,
      deltaPct,
      totalBlocks,
      fullBlocks,
      partialBlockFrac,
      hasMinVisibleBlock,
      partialVisualOpacity,
      tier: tierMeta.tier,
      tierKey: tierMeta.tierKey,
      colorGroup: tierMeta.colorGroup,
      colorDark: tierMeta.colorDark,
      colorLight: tierMeta.colorLight,
      hasGap,
      gapLeftPct,
      gapWidthPct,
      isExhausted,
      estRunoutMs
    };
  }

  const QUOTA_CAL_TTL_MS = {
    '5h': 7 * 86400000,
    weekly: 21 * 86400000,
    daily: 14 * 86400000,
    default: 14 * 86400000
  };

  function computeBucketTokenEstimate(pool, bucket, options = {}) {
    const nowMs = Number.isFinite(Number(options.nowMs)) ? Number(options.nowMs) : Date.now();
    const prev = options.calibrationEntry && typeof options.calibrationEntry === 'object'
      ? { ...options.calibrationEntry }
      : null;
    const events = Array.isArray(options.usageEvents) ? options.usageEvents : [];
    const rawCoverageStart = options.historyCoverageStartMs;
    const historyCoverageStartMs = (rawCoverageStart !== null && rawCoverageStart !== undefined && Number.isFinite(Number(rawCoverageStart)) && Number(rawCoverageStart) > 0)
      ? Number(rawCoverageStart)
      : null;
    const frac = (bucket && typeof bucket.remainingFraction === 'number' && Number.isFinite(bucket.remainingFraction))
      ? Math.max(0, Math.min(1, bucket.remainingFraction))
      : null;

    if (pool?.noPermission) {
      return {
        estRemainingTokens: null,
        estRemainingShort: null,
        estTotalTokens: null,
        estTotalShort: null,
        estSource: 'unavailable',
        estBasis: 'no_permission',
        isReliable: false,
        isStaleCalibration: false,
        invalidationReason: 'no_permission',
        hasFullCycleCoverage: false,
        mixedPoolModels: false,
        poolModelsUsed: [],
        tokenAccountingBasis: 'raw_input_cache_output',
        cycleInputTokens: 0,
        cycleCacheTokens: 0,
        cycleOutputTokens: 0,
        sampleCount: Number(prev?.sampleCount) || 0,
        cycleTokensUsed: 0,
        externalDivergence: false,
        nextCalibrationEntry: prev
      };
    }

    const accountScopeKey = options.accountScopeKey ? String(options.accountScopeKey).trim() : null;
    const poolModelKeys = new Set();
    const poolExactIds = new Set();
    if (Array.isArray(pool?.models)) {
      for (const m of pool.models) {
        const rawIds = [...(m.modelIds || []), ...(m.aliases || [])];
        for (const rawId of rawIds) {
          const clean = String(rawId || '').trim().toLowerCase();
          if (clean) {
            poolExactIds.add(clean);
            poolExactIds.add(clean.replace(/^model_/, ''));
          }
        }
        // Orchestrator (Argon) 在新版服务端中划入 Gemini Models 共享池，仅用精确 modelIds/aliases 匹配，避免反吞 Gemini 4 Argon (M417) 独立池用量
        const isCrossPoolArgon = m.productKey === 'product:google:orchestrator-argon' && pool.poolKey !== 'shared_gemini_argon';
        if (!isCrossPoolArgon) {
          for (const rawId of [...rawIds, m.productLabel]) {
            const pk = getModelPoolKey(rawId);
            if (pk && pk !== 'unknown') poolModelKeys.add(pk);
          }
        }
      }
    }
    const poolSharedKey = pool?.poolKey || null;
    const windowMs = inferQuotaWindowDurationMs(bucket?.windowKey, bucket?.bucketId);
    const maxCalAgeMs = QUOTA_CAL_TTL_MS[bucket?.windowKey] || QUOTA_CAL_TTL_MS.default;
    const resetAtMs = (bucket?.hasResetTime && Number.isFinite(Number(bucket.resetAtMs))) ? Number(bucket.resetAtMs) : null;
    const prevResetMs = prev?.lastResetAtMs != null && Number.isFinite(Number(prev.lastResetAtMs))
      ? Number(prev.lastResetAtMs)
      : (prev?.lastResetTimeIso ? new Date(prev.lastResetTimeIso).getTime() : NaN);

    const resetShiftedForward = resetAtMs !== null && Number.isFinite(prevResetMs) && (resetAtMs - prevResetMs) > 600000;
    const jumpedUp = Boolean(prev && typeof prev.lastFraction === 'number' && frac !== null && (frac - prev.lastFraction) >= 0.04);
    const isNewCycle = Boolean(resetShiftedForward || jumpedUp);
    let resetObservedAt = Number(prev?.lastResetObservedAt) || 0;
    if (isNewCycle) {
      resetObservedAt = nowMs;
    }

    // 仅在存在重置时间且处于当前合理窗口内时推算理论周期起点；注意它本身不能证明本地覆盖全周期
    let cycleStartMs = null;
    if (resetAtMs !== null && windowMs !== null && !bucket?.isResetPassed && (resetAtMs - nowMs) <= windowMs + 300000) {
      cycleStartMs = resetAtMs - windowMs;
    }

    // 周期起点覆盖证明：要么本周期在本机监控期间发生过重置/满额基线观察，要么采集器明确给出了不晚于周期起点的历史记录时间
    const prevObservedFullSameCycle = Boolean(
      !isNewCycle &&
      prev?.observedCycleFromStart === true &&
      (resetAtMs === null || prev?.fullStartCycleResetMs === resetAtMs)
    );
    const currentObservedFull = Boolean(
      cycleStartMs !== null &&
      frac !== null &&
      ((isNewCycle && resetAtMs !== null) || (!prev && frac >= 0.98) || (prevObservedFullSameCycle))
    );
    const observedCycleFromStart = prevObservedFullSameCycle || currentObservedFull;
    const fullStartCycleResetMs = observedCycleFromStart ? (resetAtMs ?? prev?.fullStartCycleResetMs ?? null) : null;
    const withinHistoryRetention = cycleStartMs !== null && (nowMs - cycleStartMs) <= (8 * 86400000 + 300000);
    const hasCollectorCoverage = Boolean(
      cycleStartMs !== null &&
      withinHistoryRetention &&
      historyCoverageStartMs !== null &&
      historyCoverageStartMs <= cycleStartMs + 300000
    );
    const hasFullCycleCoverage = Boolean(cycleStartMs !== null && (observedCycleFromStart || hasCollectorCoverage));

    const effectiveStartMs = cycleStartMs !== null
      ? Math.max(cycleStartMs, resetObservedAt ? resetObservedAt - 60000 : 0)
      : (resetObservedAt ? resetObservedAt - 60000 : (windowMs !== null ? nowMs - windowMs : null));

    let cycleTokensUsed = 0;
    let cycleInputTokens = 0;
    let cycleCacheTokens = 0;
    let cycleOutputTokens = 0;
    const poolModelsSet = new Set();
    if (effectiveStartMs !== null) {
      for (const ev of events) {
        if (!ev || typeof ev !== 'object') continue;
        if (ev.accountScopeKey && accountScopeKey && accountScopeKey !== 'anonymous' && String(ev.accountScopeKey).trim() !== accountScopeKey) {
          continue;
        }
        const evExactId = String(ev.modelExactId || ev.modelId || '').trim().toLowerCase();
        const evExactStripped = evExactId.replace(/^model_/, '');
        const matchesExact = Boolean(evExactId && (poolExactIds.has(evExactId) || poolExactIds.has(evExactStripped)));
        const evShared = ev.sharedGroupKey || (ev.poolKey ? getSharedQuotaGroupKey(ev.poolKey) : null);
        const matchesPool = matchesExact || (poolSharedKey && evShared === poolSharedKey) || (ev.poolKey && poolModelKeys.has(ev.poolKey));
        if (!matchesPool) continue;
        const ts = Number(ev.ts ?? ev.timestamp);
        const inp = Math.max(0, Number(ev.inputTokens || 0));
        const cache = Math.max(0, Number(ev.cacheTokens ?? ev.cacheReadTokens ?? 0));
        const outp = Math.max(0, Number(ev.outputTokens || 0));
        const tok = Number(ev.totalTokens ?? ev.tok ?? (inp + cache + outp));
        if (!Number.isFinite(ts) || !Number.isFinite(tok) || tok <= 0) continue;
        if (ts >= effectiveStartMs && ts <= nowMs + 60000) {
          cycleTokensUsed += tok;
          cycleInputTokens += inp;
          cycleCacheTokens += cache;
          cycleOutputTokens += outp;
          if (ev.poolKey && ev.poolKey !== 'unknown') poolModelsSet.add(String(ev.poolKey));
        }
      }
    }
    const mixedPoolModels = poolModelsSet.size > 1;
    const poolModelsUsed = Array.from(poolModelsSet);

    // 校验历史校准合法性与有效期（缺失 calibratedAt 视作旧版未知时效缓存并过期失效）
    const rawPriorTotal = (prev && Number.isFinite(Number(prev.calibratedTotalTokens)) && Number(prev.calibratedTotalTokens) >= 15000 && Number(prev.calibratedTotalTokens) <= 1e11)
      ? Number(prev.calibratedTotalTokens)
      : null;
    const rawCalAt = (prev && Number.isFinite(Number(prev.calibratedAt)) && Number(prev.calibratedAt) > 0)
      ? Number(prev.calibratedAt)
      : (prev && Number.isFinite(Number(prev.updatedAt)) && rawPriorTotal !== null && prev.schemaVersion >= 2 ? Number(prev.updatedAt) : null);
    const isCalibrationExpired = rawPriorTotal !== null && (rawCalAt === null || (nowMs - rawCalAt) > maxCalAgeMs);

    let calibratedTotal = (!isCalibrationExpired && rawPriorTotal !== null) ? rawPriorTotal : null;
    let calibratedAt = calibratedTotal !== null ? rawCalAt : null;
    let calibratedResetAtMs = calibratedTotal !== null ? (prev?.calibratedResetAtMs ?? null) : null;
    let sampleCount = calibratedTotal !== null ? (Number(prev?.sampleCount) || 0) : 0;
    let calSource = calibratedTotal !== null ? (prev?.source || null) : null;

    // 独立的先验历史基线：仅当先验校准是在另一个周期或通过增量/完整历史建立且未过期、未被污染时，才可用于异常降级参考
    const priorIndependentTotal = (calibratedTotal !== null && !prev?.externalDivergenceInCycle && calSource !== 'cycle')
      ? calibratedTotal
      : null;

    let externalDivergence = false;
    let divergenceInCycle = isNewCycle ? false : Boolean(prev?.externalDivergenceInCycle);
    let invalidationReason = isNewCycle ? null : (prev?.cycleInvalidationReason || null);
    let calibratedThisStep = false;

    if (frac === null) {
      return {
        estRemainingTokens: null,
        estRemainingShort: null,
        estTotalTokens: calibratedTotal ? Math.round(calibratedTotal) : null,
        estTotalShort: calibratedTotal ? formatApproxTokensShort(calibratedTotal) : null,
        estSource: 'unknown',
        estBasis: 'fraction_missing',
        isReliable: false,
        isStaleCalibration: Boolean(calibratedTotal),
        invalidationReason: 'fraction_missing',
        hasFullCycleCoverage,
        mixedPoolModels,
        poolModelsUsed,
        tokenAccountingBasis: 'raw_input_cache_output',
        cycleInputTokens: Math.round(cycleInputTokens),
        cycleCacheTokens: Math.round(cycleCacheTokens),
        cycleOutputTokens: Math.round(cycleOutputTokens),
        sampleCount,
        cycleTokensUsed: Math.round(cycleTokensUsed),
        externalDivergence: divergenceInCycle,
        nextCalibrationEntry: prev
      };
    }

    const historyLoaded = options.historyLoaded !== false;
    const prevAnchorTokensNum = (prev && typeof prev.anchorCycleTokens === 'number') ? prev.anchorCycleTokens : null;
    const isLegacyAccountingReset = Boolean(
      !isNewCycle &&
      historyLoaded &&
      prev &&
      prev.usageAccountingRev !== 2 &&
      (prev.externalDivergenceInCycle === true || (prevAnchorTokensNum !== null && prevAnchorTokensNum > 0 && cycleTokensUsed < prevAnchorTokensNum))
    );
    if (isLegacyAccountingReset) {
      divergenceInCycle = false;
      invalidationReason = null;
      if (calSource === 'cycle' || (prevAnchorTokensNum !== null && prevAnchorTokensNum > 0 && cycleTokensUsed < prevAnchorTokensNum)) {
        calibratedTotal = null;
        calibratedAt = null;
        calibratedResetAtMs = null;
        sampleCount = 0;
        calSource = null;
      }
    }

    let anchorFraction = (prev && typeof prev.anchorFraction === 'number' && !isNewCycle && !isLegacyAccountingReset)
      ? prev.anchorFraction
      : frac;
    let anchorCycleTokens = (prev && typeof prev.anchorCycleTokens === 'number' && !isNewCycle && !isLegacyAccountingReset)
      ? prev.anchorCycleTokens
      : cycleTokensUsed;

    // 同一周期内若余量微幅上浮（小于重置阈值），刷新高水位锚点
    if (frac > anchorFraction && (frac - anchorFraction) < 0.04 && !resetShiftedForward) {
      anchorFraction = frac;
      anchorCycleTokens = cycleTokensUsed;
    }

    // 当先前因轮询竞态（配额先降、本地历史滞后未到）误判 external_divergence 时，
    // 若未发生新一轮额外降幅且随后本地增量追平并吻合，自动自愈解除本周期锁定
    if (
      !isNewCycle &&
      historyLoaded &&
      divergenceInCycle &&
      invalidationReason === 'external_divergence' &&
      prev &&
      typeof prev.lastFraction === 'number' &&
      frac >= prev.lastFraction - 0.005 &&
      (anchorFraction - frac) >= 0.02 &&
      (cycleTokensUsed - anchorCycleTokens) >= 2000
    ) {
      const recoverTotal = (cycleTokensUsed - anchorCycleTokens) / (anchorFraction - frac);
      if (Number.isFinite(recoverTotal) && recoverTotal >= 15000 && recoverTotal <= 1e11 && (calibratedTotal === null || recoverTotal >= calibratedTotal * 0.25)) {
        divergenceInCycle = false;
        invalidationReason = null;
      }
    }

    const deltaF = anchorFraction - frac;
    const deltaTok = cycleTokensUsed - anchorCycleTokens;

    if (!divergenceInCycle) {
      // 方法 A（优先）：同周期相邻有效采样差值校准。要求余量降幅 >= 2% 且本机增耗 >= 2,000 Tokens
      if (deltaF >= 0.02 && deltaTok >= 2000) {
        const sampleTotal = deltaTok / deltaF;
        const outOfBounds = !Number.isFinite(sampleTotal) || sampleTotal < 15000 || sampleTotal > 1e11;
        const tooLowVsPrior = calibratedTotal !== null && sampleTotal < calibratedTotal * 0.25;
        const extremeHighNoise = calibratedTotal !== null && sampleTotal > calibratedTotal * 12;
        if (!outOfBounds && !tooLowVsPrior && !extremeHighNoise) {
          if (calibratedTotal !== null && sampleCount >= 1) {
            const clamped = Math.max(calibratedTotal * 0.35, Math.min(calibratedTotal * 3, sampleTotal));
            calibratedTotal = sampleCount >= 2 ? (calibratedTotal * 0.6 + clamped * 0.4) : (calibratedTotal * 0.4 + clamped * 0.6);
          } else {
            calibratedTotal = sampleTotal;
          }
          sampleCount += 1;
          calSource = 'delta';
          calibratedAt = nowMs;
          calibratedResetAtMs = resetAtMs;
          calibratedThisStep = true;
          invalidationReason = null;
          anchorFraction = frac;
          anchorCycleTokens = cycleTokensUsed;
        } else if (extremeHighNoise) {
          // 缓存命中率或轻权重模型导致的单次高倍率波动，仅跳过本次样本更新并推进锚点，不误判为他端漏采
          anchorFraction = frac;
          anchorCycleTokens = cycleTokensUsed;
        } else {
          externalDivergence = true;
          divergenceInCycle = true;
          invalidationReason = tooLowVsPrior ? 'external_divergence' : 'delta_out_of_bounds';
        }
      } else if ((deltaF >= 0.03 && deltaTok < 500) || (deltaF >= 0.15 && deltaTok < 2000)) {
        // 同周期可观测窗口内额度明显下降 (>=3% 且几乎零本地消耗，或 >=15% 且增量不足 2,000) -> 外部/他端消耗或漏采
        externalDivergence = true;
        divergenceInCycle = true;
        invalidationReason = 'external_divergence';
      }

      // 方法 B（次选）：必须同时具备周期起点覆盖证明 + 本机足量消耗 (>=3,000) + 无异常偏移，绝不单凭 resetAt - windowMs 强行反推
      const usedFrac = 1 - frac;
      if (usedFrac >= 0.03 && !externalDivergence && !divergenceInCycle) {
        if (hasFullCycleCoverage) {
          if (cycleTokensUsed >= 3000) {
            const cycleTotal = cycleTokensUsed / usedFrac;
            const outOfBounds = !Number.isFinite(cycleTotal) || cycleTotal < 15000 || cycleTotal > 1e11 || (usedFrac >= 0.1 && cycleTotal < 15000);
            const tooLowCycleVsPrior = calibratedTotal !== null && cycleTotal < calibratedTotal * 0.25;
            if (!outOfBounds && !tooLowCycleVsPrior) {
              if (calibratedTotal === null || calSource !== 'delta') {
                calibratedTotal = cycleTotal;
                calSource = 'cycle';
                calibratedAt = nowMs;
                calibratedResetAtMs = resetAtMs;
                calibratedThisStep = true;
                sampleCount = Math.max(sampleCount, 1);
              }
              invalidationReason = null;
            } else {
              externalDivergence = true;
              divergenceInCycle = true;
              invalidationReason = tooLowCycleVsPrior ? 'external_divergence' : 'cycle_out_of_bounds';
            }
          } else if ((usedFrac >= 0.05 && cycleTokensUsed < 500) || (usedFrac >= 0.15 && cycleTokensUsed < 2000)) {
            externalDivergence = true;
            divergenceInCycle = true;
            invalidationReason = 'external_divergence';
          }
        } else if (usedFrac >= 0.15 && cycleTokensUsed < 500) {
          // 首次或缺失周期起点覆盖时若周期已消耗 >= 15% 但本地几乎零消耗：本轮标识为缺样本/他端消耗拦截，
          // 但仅在已存在前置对比且确认同区段发生外耗时才锁死后续增量法 A（防止首次半周期接入后永久阻塞增量校准）
          externalDivergence = true;
          invalidationReason = 'external_divergence';
        }
      }
    } else {
      externalDivergence = true;
    }

    // 状态判定严格互斥：耗尽 -> 外部消耗/异常降级 -> 校准过期 -> 正常本周期/历史参考 -> 等待或覆盖不足
    const isCurrentCycleCalibrated = Boolean(
      calibratedTotal !== null &&
      !divergenceInCycle &&
      (calibratedThisStep || (calibratedResetAtMs !== null && resetAtMs !== null && calibratedResetAtMs === resetAtMs))
    );
    const hasAnyInvalidation = Boolean(externalDivergence || divergenceInCycle);

    let estRemainingTokens = null;
    let estTotalTokensOut = calibratedTotal !== null ? Math.round(calibratedTotal) : null;
    let estSource = 'uncalibrated';
    let estBasis = 'waiting_samples';
    let isReliable = false;
    let isStaleCalibration = false;
    let finalReason = invalidationReason;

    if (frac === 0) {
      estRemainingTokens = 0;
      estSource = 'exhausted';
      estBasis = 'exhausted';
      isReliable = true;
      finalReason = null;
    } else if (hasAnyInvalidation) {
      // 检测到外部消耗或异常失真：绝不按正常有效校准展示；无独立有效历史基线时强制置空，存在时降级标为不可靠参考
      if (priorIndependentTotal !== null && !isCalibrationExpired) {
        estRemainingTokens = Math.max(0, Math.round(priorIndependentTotal * frac));
        estTotalTokensOut = Math.round(priorIndependentTotal);
        estSource = 'unreliable_cached';
        estBasis = 'stale_with_divergence';
        isReliable = false;
        isStaleCalibration = true;
        finalReason = finalReason || 'external_divergence';
      } else {
        estRemainingTokens = null;
        estTotalTokensOut = null;
        estSource = 'incomplete';
        estBasis = 'incomplete_samples';
        isReliable = false;
        isStaleCalibration = false;
        finalReason = finalReason || 'external_divergence';
      }
    } else if (isCalibrationExpired && calibratedTotal === null) {
      estRemainingTokens = null;
      estTotalTokensOut = null;
      estSource = 'expired';
      estBasis = 'calibration_expired';
      isReliable = false;
      isStaleCalibration = true;
      finalReason = 'calibration_expired';
    } else if (calibratedTotal !== null) {
      estRemainingTokens = Math.max(0, Math.round(calibratedTotal * frac));
      if (isCurrentCycleCalibrated && calSource === 'delta') {
        estSource = 'delta';
        estBasis = 'delta_calibrated';
        isReliable = true;
        finalReason = null;
        invalidationReason = null;
      } else if (isCurrentCycleCalibrated && calSource === 'cycle' && hasFullCycleCoverage) {
        estSource = 'cycle';
        estBasis = 'cycle_estimated';
        isReliable = true;
        finalReason = null;
        invalidationReason = null;
      } else {
        // 跨周期沿用未过期的历史校准且当期暂无新样本：保留数值但标记为非实时可靠的历史参考
        estSource = 'cached';
        estBasis = 'cached_calibration';
        isReliable = false;
        isStaleCalibration = true;
        finalReason = 'cross_cycle_unverified';
      }
    } else {
      estRemainingTokens = null;
      estSource = 'uncalibrated';
      estBasis = (!hasFullCycleCoverage && (1 - frac) >= 0.03) ? 'coverage_incomplete' : 'waiting_samples';
      isReliable = false;
    }

    const nextCalibrationEntry = {
      schemaVersion: 2,
      usageAccountingRev: 2,
      calibratedTotalTokens: calibratedTotal !== null ? Math.round(calibratedTotal) : null,
      calibratedAt: calibratedAt ?? null,
      calibratedResetAtMs: calibratedResetAtMs ?? null,
      sampleCount,
      source: calSource,
      lastFraction: frac,
      lastResetAtMs: resetAtMs,
      lastResetTimeIso: bucket?.resetTimeIso || null,
      lastResetObservedAt: resetObservedAt || null,
      observedCycleFromStart,
      fullStartCycleResetMs,
      externalDivergenceInCycle: divergenceInCycle,
      cycleInvalidationReason: invalidationReason,
      anchorFraction,
      anchorCycleTokens: Math.round(anchorCycleTokens),
      updatedAt: nowMs
    };

    return {
      estRemainingTokens,
      estRemainingShort: estRemainingTokens !== null ? formatApproxTokensShort(estRemainingTokens) : null,
      estTotalTokens: estTotalTokensOut,
      estTotalShort: estTotalTokensOut !== null ? formatApproxTokensShort(estTotalTokensOut) : null,
      estSource,
      estBasis,
      isReliable,
      isStaleCalibration,
      invalidationReason: finalReason || null,
      hasFullCycleCoverage,
      mixedPoolModels,
      poolModelsUsed,
      tokenAccountingBasis: 'raw_input_cache_output',
      cycleInputTokens: Math.round(cycleInputTokens),
      cycleCacheTokens: Math.round(cycleCacheTokens),
      cycleOutputTokens: Math.round(cycleOutputTokens),
      sampleCount,
      cycleTokensUsed: Math.round(cycleTokensUsed),
      externalDivergence: hasAnyInvalidation,
      nextCalibrationEntry
    };
  }

  function applyQuotaTokenEstimates(snapshot, options = {}) {
    if (!snapshot || !Array.isArray(snapshot.pools)) {
      return { snapshot, nextCalibrationMap: { ...(options.calibrationMap || {}) } };
    }
    const scopeKey = options.accountScopeKey || snapshot.accountScopeKey || 'anonymous';
    const prevMap = (options.calibrationMap && typeof options.calibrationMap === 'object') ? options.calibrationMap : {};
    const nextCalibrationMap = { ...prevMap };
    const nowMs = Number.isFinite(Number(options.nowMs)) ? Number(options.nowMs) : (snapshot.fetchedAtMs || Date.now());
    const usageEvents = Array.isArray(options.usageEvents) ? options.usageEvents : [];
    const historyCoverageStartMs = options.historyCoverageStartMs ?? null;

    const nextPools = snapshot.pools.map(pool => {
      if (!pool || !Array.isArray(pool.buckets)) return pool;
      const nextBuckets = pool.buckets.map(bucket => {
        const entryKey = `${scopeKey}::${pool.poolKey}::${bucket.windowKey || bucket.bucketId || 'primary'}`;
        const est = computeBucketTokenEstimate(pool, bucket, {
          nowMs,
          accountScopeKey: scopeKey,
          usageEvents,
          historyCoverageStartMs,
          historyLoaded: options.historyLoaded,
          calibrationEntry: prevMap[entryKey] || null
        });
        if (est.nextCalibrationEntry) {
          nextCalibrationMap[entryKey] = est.nextCalibrationEntry;
        }
        return {
          ...bucket,
          tokenEstimate: {
            estRemainingTokens: est.estRemainingTokens,
            estRemainingShort: est.estRemainingShort,
            estTotalTokens: est.estTotalTokens,
            estTotalShort: est.estTotalShort,
            estSource: est.estSource,
            estBasis: est.estBasis,
            isReliable: est.isReliable,
            isStaleCalibration: est.isStaleCalibration,
            invalidationReason: est.invalidationReason,
            hasFullCycleCoverage: est.hasFullCycleCoverage,
            mixedPoolModels: est.mixedPoolModels,
            poolModelsUsed: est.poolModelsUsed,
            tokenAccountingBasis: est.tokenAccountingBasis,
            cycleInputTokens: est.cycleInputTokens,
            cycleCacheTokens: est.cycleCacheTokens,
            cycleOutputTokens: est.cycleOutputTokens,
            sampleCount: est.sampleCount,
            cycleTokensUsed: est.cycleTokensUsed,
            externalDivergence: est.externalDivergence
          }
        };
      });
      const nextPrimaryBucket = pool.primaryBucket
        ? (nextBuckets.find(b => b.bucketId === pool.primaryBucket.bucketId) || nextBuckets[0] || pool.primaryBucket)
        : (nextBuckets[0] || null);
      return {
        ...pool,
        buckets: nextBuckets,
        primaryBucket: nextPrimaryBucket,
        tokenEstimate: nextPrimaryBucket?.tokenEstimate || null
      };
    });

    return {
      snapshot: {
        ...snapshot,
        pools: nextPools
      },
      nextCalibrationMap
    };
  }

  function isValidExternalUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    try {
      const u = new URL(rawUrl);
      if (u.protocol !== 'https:') return false;
      if (u.hostname === 'github.com') {
        const pathname = u.pathname.replace(/\/+$/, '');
        const repoPrefix = '/elviscjn-cjn/antigravity-context-viewer';
        return pathname === repoPrefix || pathname.startsWith(repoPrefix + '/');
      }
      if (u.hostname === 'linux.do') {
        const pathname = u.pathname.replace(/\/+$/, '');
        return (
          pathname === '/t/topic/3117832' ||
          pathname === '/t/3117832' ||
          pathname.startsWith('/t/topic/3117832/') ||
          pathname === '/u/23375/summary' ||
          pathname === '/u/23375'
        );
      }
      if (u.hostname === 'agy-rehydrate.pages.dev') {
        const pathname = u.pathname.replace(/\/+$/, '');
        return pathname === '';
      }
      return false;
    } catch {
      return false;
    }
  }

  const UNATTRIBUTED_MODEL_KEY = '__unattributed__';
  const MODEL_PRODUCT_DISPLAY_NAMES = {
    'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
    'gemini-4-argon': 'Gemini 4 Argon',
    'gemini-4-carbon': 'Gemini 4 Carbon',
    'orchestrator': 'Orchestrator',
    'gemini-3.8-flash': 'Gemini 3.8 Flash',
    'gemini-3.1-pro-preview': 'Gemini 3.1 Pro',
    'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite',
    'gemini-2.5-pro': 'Gemini 2.5 Pro',
    'claude-opus-5-5': 'Claude Opus 5.5',
    'claude-sonnet-5-5': 'Claude Sonnet 5.5',
    'gpt-oss-120b': 'GPT-OSS 120B'
  };
  const MODEL_FIXED_COLORS_DARK = {
    'gemini-4-hydrogen': '#a78bfa',
    'gemini-4-argon': '#6366f1',
    'gemini-3.8-flash': '#38bdf8',
    'gemini-4-carbon': '#e879f9',
    'orchestrator': '#f472b6',
    'claude-opus-5-5': '#f59e0b',
    'claude-sonnet-5-5': '#fbbf24',
    'gpt-oss-120b': '#10b981',
    'gemini-3.1-pro-preview': '#818cf8',
    'gemini-3.5-flash-lite': '#2dd4bf',
    'gemini-2.5-pro': '#8b5cf6',
    [UNATTRIBUTED_MODEL_KEY]: 'rgba(161, 161, 170, 0.28)'
  };
  const MODEL_FIXED_COLORS_LIGHT = {
    'gemini-4-hydrogen': '#7c3aed',
    'gemini-4-argon': '#4f46e5',
    'gemini-3.8-flash': '#0284c7',
    'gemini-4-carbon': '#c026d3',
    'orchestrator': '#db2777',
    'claude-opus-5-5': '#d97706',
    'claude-sonnet-5-5': '#b45309',
    'gpt-oss-120b': '#059669',
    'gemini-3.1-pro-preview': '#4338ca',
    'gemini-3.5-flash-lite': '#0d9488',
    'gemini-2.5-pro': '#6d28d9',
    [UNATTRIBUTED_MODEL_KEY]: 'rgba(113, 113, 122, 0.24)'
  };
  const MODEL_FALLBACK_PALETTE_DARK = ['#a78bfa', '#38bdf8', '#6366f1', '#2dd4bf', '#f59e0b', '#e879f9', '#10b981', '#f472b6'];
  const MODEL_FALLBACK_PALETTE_LIGHT = ['#7c3aed', '#0284c7', '#4f46e5', '#0d9488', '#d97706', '#c026d3', '#059669', '#db2777'];
  function isOpaqueModelToken(raw) {
    const s = String(raw || '').trim();
    if (!s) return true;
    if (/^(?:model_placeholder_|placeholder[-_]|model_)/i.test(s)) return true;
    return !/[A-Z\s()]/.test(s);
  }

  function lookupModelDisplayLabel(call, cascadeModelConfigs = [], availableModelDetails = null) {
    const rawCandidates = [
      call?.modelExactId,
      call?.modelOrAlias?.model,
      call?.modelId,
      call?.chatModel?.modelId,
      call?.modelRaw,
      call?.model
    ].filter(v => typeof v === 'string' && v.trim());

    const candKeySet = new Set();
    for (const rc of rawCandidates) {
      for (const k of buildLookupKeysForModel(rc)) candKeySet.add(k);
    }
    if (candKeySet.size === 0) return '';

    if (Array.isArray(cascadeModelConfigs)) {
      for (const cfg of cascadeModelConfigs) {
        if (!cfg || typeof cfg !== 'object') continue;
        const lbl = String(cfg.label || cfg.displayName || '').trim();
        if (!lbl || isOpaqueModelToken(lbl)) continue;
        const cfgKeys = [
          ...buildLookupKeysForModel(cfg.modelId),
          ...buildLookupKeysForModel(cfg.modelOrAlias?.model),
          ...buildLookupKeysForModel(cfg.model)
        ];
        if (cfgKeys.some(k => candKeySet.has(k))) return lbl;
      }
    }

    if (availableModelDetails && typeof availableModelDetails === 'object') {
      for (const ck of candKeySet) {
        const direct = availableModelDetails[ck];
        const directName = String(direct?.displayName || direct?.label || '').trim();
        if (directName && !isOpaqueModelToken(directName)) return directName;
      }
      for (const [aKey, detail] of Object.entries(availableModelDetails)) {
        if (!detail || typeof detail !== 'object') continue;
        const dName = String(detail.displayName || detail.label || '').trim();
        if (!dName || isOpaqueModelToken(dName)) continue;
        const dKeys = [
          ...buildLookupKeysForModel(aKey),
          ...buildLookupKeysForModel(detail.modelId),
          ...buildLookupKeysForModel(detail.normalizedId)
        ];
        if (dKeys.some(k => candKeySet.has(k))) return dName;
      }
    }

    for (const ck of candKeySet) {
      if (DYNAMIC_MODEL_ALIAS_LABELS[ck]?.label) return DYNAMIC_MODEL_ALIAS_LABELS[ck].label;
      if (MODEL_USAGE_ID_FALLBACK_LABELS[ck]) return MODEL_USAGE_ID_FALLBACK_LABELS[ck];
    }
    return '';
  }

  const UNKNOWN_MODEL_SENTINEL_RE = /^(?:unknown|未知|未知模型|none|null|undefined|unattributed|__unattributed__)$/i;

  function resolveModelUsageBucket(call, cascadeModelConfigs = [], availableModelDetails = null) {
    if (!call || typeof call !== 'object') {
      return { modelKey: UNATTRIBUTED_MODEL_KEY, modelLabel: null, variantKey: UNATTRIBUTED_MODEL_KEY, variantLabel: null, isAttributed: false };
    }
    const rawStr = String(call.model || call.modelLabel || call.modelExactId || call.modelId || '').trim();
    if (!rawStr || UNKNOWN_MODEL_SENTINEL_RE.test(rawStr)) {
      return { modelKey: UNATTRIBUTED_MODEL_KEY, modelLabel: null, variantKey: UNATTRIBUTED_MODEL_KEY, variantLabel: null, isAttributed: false };
    }
    const resolvedStable = resolveStableModelId(call, cascadeModelConfigs);
    const dynamicOrFallbackLabel = lookupModelDisplayLabel(
      { ...call, modelExactId: call.modelExactId || resolvedStable },
      cascadeModelConfigs,
      availableModelDetails
    );
    const explicitHumanLabel = (call.modelLabel && !isOpaqueModelToken(call.modelLabel) && !UNKNOWN_MODEL_SENTINEL_RE.test(call.modelLabel))
      ? String(call.modelLabel).trim()
      : (call.chatModel?.modelDisplayName && !isOpaqueModelToken(call.chatModel.modelDisplayName) && !UNKNOWN_MODEL_SENTINEL_RE.test(call.chatModel.modelDisplayName))
        ? String(call.chatModel.modelDisplayName).trim()
        : '';
    const effectiveLabel = dynamicOrFallbackLabel || explicitHumanLabel || (!isOpaqueModelToken(rawStr) ? rawStr : '');
    const probeText = `${effectiveLabel} ${rawStr} ${resolvedStable || ''}`.trim();
    const probeLower = probeText.toLowerCase();

    // Orchestrator 与 Worker 子模型专用归属：
    // - gemini-flash-worker-agy / M669 / Gemini 4 Hydrogen (Orchestrator) 归入 Gemini 4 Hydrogen，档位标为 (Orchestrator)
    // - Orchestrator (Carbon / Argon / Neon) 归入独立 Orchestrator 模型家族，按档位展开 Carbon / Argon / Neon
    if (probeLower.includes('helium') && probeLower.includes('orchestrator')) {
      return {
        modelKey: 'gemini-helium',
        modelLabel: 'Gemini Helium',
        variantKey: 'gemini-helium:orchestrator',
        variantLabel: 'Gemini Helium (Orchestrator)',
        isAttributed: true
      };
    }

    if (
      probeLower.includes('worker-agy') ||
      /\bm669\b/.test(probeLower) ||
      (probeLower.includes('hydrogen') && probeLower.includes('orchestrator'))
    ) {
      return {
        modelKey: 'gemini-4-hydrogen',
        modelLabel: 'Gemini 4 Hydrogen',
        variantKey: 'gemini-4-hydrogen:orchestrator',
        variantLabel: 'Gemini 4 Hydrogen (Orchestrator)',
        isAttributed: true
      };
    }

    if (
      probeLower.includes('orchestrator') ||
      /\b(?:model_placeholder_|placeholder[-_])?m(?:667|668|681|537)\b/.test(probeLower)
    ) {
      let tier = null;
      let tierLabel = null;
      const lblLower = effectiveLabel.toLowerCase();
      if (lblLower.includes('carbon') || probeLower.includes('carbon') || /\b(?:model_placeholder_|placeholder[-_])?m(?:667|670)\b/.test(probeLower)) {
        tier = 'carbon';
        tierLabel = 'Orchestrator (Carbon)';
      } else if (lblLower.includes('argon') || probeLower.includes('argon') || /\b(?:model_placeholder_|placeholder[-_])?m(?:668|681)\b/.test(probeLower)) {
        tier = 'argon';
        tierLabel = 'Orchestrator (Argon)';
      } else if (lblLower.includes('neon') || probeLower.includes('neon') || /\b(?:model_placeholder_|placeholder[-_])?m537\b/.test(probeLower)) {
        tier = 'neon';
        tierLabel = 'Orchestrator (Neon)';
      } else {
        const mParen = String(effectiveLabel || '').match(/orchestrator\s*\(\s*([A-Za-z][A-Za-z0-9.-]{1,24})\s*\)/i)
          || probeLower.match(/gemini-pro-orchestrator-([a-z][a-z0-9.-]{1,24})/);
        if (mParen && mParen[1]) {
          tier = mParen[1].toLowerCase();
          tierLabel = `Orchestrator (${mParen[1].charAt(0).toUpperCase()}${mParen[1].slice(1)})`;
        }
      }
      return {
        modelKey: 'orchestrator',
        modelLabel: 'Orchestrator',
        variantKey: tier ? `orchestrator:${tier}` : 'orchestrator',
        variantLabel: tierLabel || 'Orchestrator',
        isAttributed: true
      };
    }

    let modelKey = (effectiveLabel ? normalizeModelId(effectiveLabel) : null) || normalizeModelId(rawStr) || normalizeModelId(probeText);
    if (!modelKey && probeLower.includes('gpt-oss')) {
      modelKey = 'gpt-oss-120b';
    }
    const isUnmappedPlaceholderRaw = /^(?:model_placeholder_|placeholder[-_])/i.test(rawStr) && !effectiveLabel && !modelKey;
    if (isUnmappedPlaceholderRaw) {
      return {
        modelKey: UNATTRIBUTED_MODEL_KEY,
        modelLabel: null,
        variantKey: UNATTRIBUTED_MODEL_KEY,
        variantLabel: null,
        isAttributed: false,
        rawPlaceholderId: rawStr
      };
    }
    const prod = groupModelProduct({
      modelId: resolvedStable || call.modelExactId || call.modelId || rawStr,
      label: effectiveLabel,
      effort: call.effort
    });
    if (!modelKey) {
      const slug = String(prod.productLabel || effectiveLabel || resolvedStable || rawStr)
        .toLowerCase()
        .replace(/^model_/, '')
        .replace(/[^a-z0-9.\u4e00-\u9fa5]+/g, '-')
        .replace(/^-+|-+$/g, '');
      modelKey = slug || UNATTRIBUTED_MODEL_KEY;
    }
    if (modelKey === UNATTRIBUTED_MODEL_KEY) {
      return { modelKey: UNATTRIBUTED_MODEL_KEY, modelLabel: null, variantKey: UNATTRIBUTED_MODEL_KEY, variantLabel: null, isAttributed: false };
    }
    const modelLabel = MODEL_PRODUCT_DISPLAY_NAMES[modelKey] || prod.productLabel || modelKey;
    let effort = prod.effort || null;
    if (!effort) {
      const effProbe = `${effectiveLabel} ${rawStr} ${resolvedStable || ''}`;
      const mEff = effProbe.match(/[:\-_\s(（](x[-_]?high|extra[-_]?high|low|medium|high|minimal|max)[)）]?(?=$|\s)/i);
      if (mEff) effort = formatEffortLabel(mEff[1]);
    }
    const variantKey = effort ? `${modelKey}:${effort.toLowerCase().replace(/\s+/g, '')}` : modelKey;
    const variantLabel = effort ? `${modelLabel} (${effort})` : modelLabel;
    return {
      modelKey,
      modelLabel,
      variantKey,
      variantLabel,
      isAttributed: true
    };
  }

  function shiftIsoDateDays(dateStr, deltaDays) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return '';
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseHexRgb(hexStr) {
    const clean = String(hexStr || '').trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    const n = parseInt(clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function shiftHexShade(hexStr, amount) {
    const rgb = parseHexRgb(hexStr);
    if (!rgb) return hexStr;
    const amt = Math.max(-0.6, Math.min(0.6, Number(amount) || 0));
    const mix = (ch) => amt >= 0
      ? Math.round(ch + (255 - ch) * amt)
      : Math.round(ch * (1 + amt));
    const to2 = v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
    return `#${to2(mix(rgb.r))}${to2(mix(rgb.g))}${to2(mix(rgb.b))}`;
  }

  function resolveBaseModelColor(baseKey, rankIdx = 0, options = {}) {
    const isLight = options.theme === 'light';
    const fixedTable = isLight ? MODEL_FIXED_COLORS_LIGHT : MODEL_FIXED_COLORS_DARK;
    const palette = isLight ? MODEL_FALLBACK_PALETTE_LIGHT : MODEL_FALLBACK_PALETTE_DARK;
    const accentHex = parseHexRgb(options.accentColor) ? String(options.accentColor).trim() : null;

    if (baseKey === 'gemini-4-hydrogen' && accentHex) {
      return accentHex;
    }
    if (fixedTable[baseKey]) return fixedTable[baseKey];
    if (baseKey.startsWith('claude-')) {
      return baseKey.includes('sonnet') ? fixedTable['claude-sonnet-5-5'] : fixedTable['claude-opus-5-5'];
    }
    if (baseKey.includes('gpt')) return fixedTable['gpt-oss-120b'];
    if (baseKey.includes('flash')) return fixedTable['gemini-3.8-flash'];
    if (baseKey.includes('argon')) return fixedTable['gemini-4-argon'];
    if (baseKey.includes('carbon')) return fixedTable['gemini-4-carbon'];
    if (baseKey.includes('orchestrator')) return fixedTable['orchestrator'];
    if (baseKey.includes('helium')) return isLight ? '#0284c7' : '#38bdf8';
    if (baseKey.includes('hydrogen')) return accentHex || fixedTable['gemini-4-hydrogen'];
    let hash = 0;
    for (let i = 0; i < baseKey.length; i++) {
      hash = (hash * 31 + baseKey.charCodeAt(i)) >>> 0;
    }
    return palette[(rankIdx + hash) % palette.length];
  }

  function getModelChartColor(key, rankIdx = 0, options = {}) {
    const isLight = options.theme === 'light';
    const fixedTable = isLight ? MODEL_FIXED_COLORS_LIGHT : MODEL_FIXED_COLORS_DARK;
    if (key === UNATTRIBUTED_MODEL_KEY) return fixedTable[UNATTRIBUTED_MODEL_KEY];

    const parts = String(key || '').split(':');
    const baseKey = parts[0] || String(key || '');
    const effortPart = (parts[1] || '').toLowerCase();
    const baseColor = resolveBaseModelColor(baseKey, rankIdx, options);

    if (!effortPart) return baseColor;
    // 同模型家族内按档位或特殊角色（如 Orchestrator）做同色系明度阶梯区分
    const shadeOffsetByEffort = isLight
      ? { xhigh: -0.24, extrahigh: -0.24, max: -0.24, orchestrator: -0.14, carbon: -0.14, high: -0.05, medium: 0.16, argon: 0.16, low: 0.34, minimal: 0.42 }
      : { xhigh: -0.22, extrahigh: -0.22, max: -0.22, orchestrator: -0.12, carbon: -0.14, high: -0.04, medium: 0.18, argon: 0.16, low: 0.34, minimal: 0.42 };
    const offset = shadeOffsetByEffort[effortPart];
    return offset !== undefined ? shiftHexShade(baseColor, offset) : baseColor;
  }

  /**
   * 按指定天窗 (7d/30d) 与分组粒度汇总按日按模型 Token 分布与图例占比
   */
  function summarizeModelUsageWindow(dailyModelMap = {}, options = {}) {
    const periodDays = Number(options.periodDays) === 30 ? 30 : 7;
    const endDate = /^\d{4}-\d{2}-\d{2}$/.test(String(options.endDate || ''))
      ? String(options.endDate)
      : formatLocalDateKeyCompat(new Date());
    const startDate = shiftIsoDateDays(endDate, -(periodDays - 1));
    const groupBy = options.groupBy === 'variant' ? 'variant' : 'model';
    const metric = options.metric === 'noCache' ? 'noCache' : 'total';
    const hideUnattributed = Boolean(options.hideUnattributed);
    const metaMap = (options.modelMetaByKey && typeof options.modelMetaByKey === 'object') ? options.modelMetaByKey : {};

    const resolveMetricVal = (rec) => {
      if (!rec) return 0;
      const inp = Number(rec.input) || 0;
      const out = Number(rec.output) || 0;
      const cac = Number(rec.cache) || 0;
      const tot = Number(rec.total) || (inp + out + cac);
      return metric === 'noCache' ? Math.max(0, inp + out) : Math.max(0, tot);
    };

    const windowTotalsByGroup = new Map();
    const dayBucketsList = [];
    let unattributedTokens = 0;
    let windowTotalTokens = 0;
    let windowTotalSteps = 0;

    for (let i = 0; i < periodDays; i++) {
      const dStr = shiftIsoDateDays(startDate, i);
      const dayRaw = (dailyModelMap && dailyModelMap[dStr] && typeof dailyModelMap[dStr] === 'object') ? dailyModelMap[dStr] : {};
      const dayGrouped = new Map();
      let dayTotal = 0;

      for (const [rawKey, rec] of Object.entries(dayRaw)) {
        if (!rec || typeof rec !== 'object') continue;
        const val = resolveMetricVal(rec);
        const inp = Number(rec.input) || 0;
        const out = Number(rec.output) || 0;
        const cac = Number(rec.cache) || 0;
        const steps = Number(rec.steps) || 0;
        if (val <= 0 && steps <= 0) continue;

        const isUnattr = rawKey === UNATTRIBUTED_MODEL_KEY;
        if (isUnattr) unattributedTokens += val;
        if (isUnattr && hideUnattributed) continue;

        const meta = metaMap[rawKey] || null;
        let gKey = rawKey;
        let gLabel = rawKey;
        if (isUnattr) {
          gKey = UNATTRIBUTED_MODEL_KEY;
          gLabel = options.unattributedLabel || '未标明模型';
        } else if (groupBy === 'model') {
          gKey = meta?.modelKey || rawKey.split(':')[0] || rawKey;
          gLabel = meta?.modelLabel || MODEL_PRODUCT_DISPLAY_NAMES[gKey] || gKey;
        } else {
          gKey = rawKey;
          gLabel = meta?.variantLabel || meta?.modelLabel || rawKey;
        }

        const prevDay = dayGrouped.get(gKey) || { key: gKey, label: gLabel, tokens: 0, input: 0, output: 0, cache: 0, steps: 0 };
        prevDay.tokens += val;
        prevDay.input += inp;
        prevDay.output += out;
        prevDay.cache += cac;
        prevDay.steps += steps;
        dayGrouped.set(gKey, prevDay);
        dayTotal += val;

        const prevWin = windowTotalsByGroup.get(gKey) || { key: gKey, label: gLabel, tokens: 0, input: 0, output: 0, cache: 0, steps: 0 };
        prevWin.tokens += val;
        prevWin.input += inp;
        prevWin.output += out;
        prevWin.cache += cac;
        prevWin.steps += steps;
        windowTotalsByGroup.set(gKey, prevWin);
        windowTotalTokens += val;
        windowTotalSteps += steps;
      }

      dayBucketsList.push({ date: dStr, total: dayTotal, grouped: dayGrouped });
    }

    // 排序：已标明模型按窗口总用量降序，未标明模型固定置底
    const sortedWin = Array.from(windowTotalsByGroup.values()).sort((a, b) => {
      if (a.key === UNATTRIBUTED_MODEL_KEY && b.key !== UNATTRIBUTED_MODEL_KEY) return 1;
      if (b.key === UNATTRIBUTED_MODEL_KEY && a.key !== UNATTRIBUTED_MODEL_KEY) return -1;
      return b.tokens - a.tokens || a.label.localeCompare(b.label);
    });

    const colorByKey = new Map();
    const orderByKey = new Map();
    const usedColors = new Set();
    const themeOpt = options.theme === 'light' ? 'light' : 'dark';
    const fallbackPalette = themeOpt === 'light' ? MODEL_FALLBACK_PALETTE_LIGHT : MODEL_FALLBACK_PALETTE_DARK;
    const colorOpts = { theme: themeOpt, accentColor: options.accentColor || null };
    sortedWin.forEach((item, idx) => {
      orderByKey.set(item.key, idx);
      let color = getModelChartColor(item.key, idx, colorOpts);
      if (item.key !== UNATTRIBUTED_MODEL_KEY && usedColors.has(color)) {
        const isVariant = item.key.includes(':');
        if (isVariant) {
          color = shiftHexShade(color, themeOpt === 'light' ? 0.12 : -0.12);
        }
        if (usedColors.has(color)) {
          const alt = fallbackPalette.find(c => !usedColors.has(c));
          if (alt) color = alt;
        }
      }
      usedColors.add(color);
      colorByKey.set(item.key, color);
    });

    const formatPctLabel = (pct) => {
      if (pct <= 0) return '0%';
      if (pct < 0.1) return '<0.1%';
      const rounded = Math.round(pct * 10) / 10;
      return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
    };

    const legend = sortedWin.map(item => {
      const pct = windowTotalTokens > 0 ? (item.tokens / windowTotalTokens) * 100 : 0;
      const cacheStats = computeCacheReadStats({
        inputTokens: item.input,
        cacheReadTokens: item.cache,
        outputTokens: item.output,
        hasInputCacheFields: (item.input > 0 || item.cache > 0 || item.output > 0)
      });
      return {
        ...item,
        color: colorByKey.get(item.key) || '#71717a',
        pct,
        pctLabel: formatPctLabel(pct),
        cacheReadPct: cacheStats.cacheReadPct,
        cacheStatus: cacheStats.cacheStatus
      };
    });

    let maxDayTotal = 0;
    const days = dayBucketsList.map(d => {
      if (d.total > maxDayTotal) maxDayTotal = d.total;
      const segs = Array.from(d.grouped.values())
        .filter(s => s.tokens > 0)
        .sort((a, b) => (orderByKey.get(a.key) ?? 999) - (orderByKey.get(b.key) ?? 999))
        .map(s => {
          const segCache = computeCacheReadStats({
            inputTokens: s.input,
            cacheReadTokens: s.cache,
            outputTokens: s.output,
            hasInputCacheFields: (s.input > 0 || s.cache > 0 || s.output > 0)
          });
          return {
            ...s,
            color: colorByKey.get(s.key) || '#71717a',
            pct: d.total > 0 ? (s.tokens / d.total) * 100 : 0,
            cacheReadPct: segCache.cacheReadPct
          };
        });
      return {
        date: d.date,
        total: d.total,
        segments: segs
      };
    });

    return {
      periodDays,
      startDate,
      endDate,
      groupBy,
      metric,
      hideUnattributed,
      days,
      legend,
      maxDayTotal,
      windowTotalTokens,
      windowTotalSteps,
      hasUnattributed: unattributedTokens > 0,
      unattributedTokens
    };
  }

  function formatLocalDateKeyCompat(d) {
    const dt = d instanceof Date ? d : new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  /**
   * 规范化单次调用或汇总对象的输入、缓存读取与输出 Token。
   * 已通过本地 transcript.jsonl、chatModel.usage 与 pricing_ledger 实测验证：
   * Antigravity 默认将 inputTokens/input_tokens 记为非缓存新增输入，cacheReadTokens/cache_read_tokens 记为缓存读取，
   * 二者为互斥分项，规范总输入 = uncachedInput + cacheRead。
   * 仅当显式标记 inputIncludesCache === true 时才从中扣除 cacheRead，避免重复计数。
   */
  function normalizeCallInputCacheTokens(rec) {
    if (!rec || typeof rec !== 'object') {
      return {
        hasInputCacheFields: false,
        uncachedInput: null,
        cacheRead: null,
        totalInput: null,
        output: null,
        totalTokens: null
      };
    }

    const rawInp = rec.inputTokens ?? rec.input_tokens ?? rec.input;
    const rawCacheWrite = rec.cacheWrite ?? rec.cacheWriteTokens ?? rec.cacheCreationInputTokens ?? rec.cacheWriteInputTokens;
    const rawCap = rec.cacheReadTokens ?? rec.cacheTokens ?? rec.cache_read_tokens ?? rec.cached ?? rec.cache;
    const rawOut = rec.outputTokens ?? rec.output_tokens ?? rec.output;
    const explicitMissing = rec.hasInputCacheFields === false;

    const hasCacheWrite = !explicitMissing && rec.uncachedInput == null && rawCacheWrite !== undefined && rawCacheWrite !== null && Number.isFinite(Number(rawCacheWrite)) && Number(rawCacheWrite) > 0;
    const hasInp = !explicitMissing && ((rawInp !== undefined && rawInp !== null && Number.isFinite(Number(rawInp))) || hasCacheWrite);
    const hasCap = !explicitMissing && rawCap !== undefined && rawCap !== null && Number.isFinite(Number(rawCap));
    const hasOut = rawOut !== undefined && rawOut !== null && Number.isFinite(Number(rawOut));

    // 当记录完全没有任何输入或缓存字段时，绝不将缺失伪造为 0
    if (!hasInp && !hasCap) {
      const rawTot = rec.totalTokens ?? rec.total;
      const totVal = rawTot !== undefined && rawTot !== null && Number.isFinite(Number(rawTot)) ? Math.max(0, Number(rawTot)) : null;
      return {
        hasInputCacheFields: false,
        uncachedInput: null,
        cacheRead: null,
        totalInput: null,
        output: hasOut ? Math.max(0, Number(rawOut)) : null,
        totalTokens: totVal
      };
    }

    // Proto3 JSON 序列化会省略 0 值字段：当至少一个输入/缓存字段存在时，另一被省略字段按 0 处理
    const rawInpNum = (rawInp !== undefined && rawInp !== null && Number.isFinite(Number(rawInp))) ? Math.max(0, Number(rawInp)) : 0;
    const cacheWriteVal = hasCacheWrite ? Math.max(0, Number(rawCacheWrite)) : 0;
    const inpVal = rawInpNum + cacheWriteVal;
    const capVal = hasCap ? Math.max(0, Number(rawCap)) : 0;
    const outVal = hasOut ? Math.max(0, Number(rawOut)) : 0;

    let uncachedInput;
    let totalInput;
    if (rec.inputIncludesCache === true) {
      totalInput = Math.max(inpVal, capVal);
      uncachedInput = Math.max(0, totalInput - capVal);
    } else {
      uncachedInput = inpVal;
      totalInput = inpVal + capVal;
    }

    const rawTot = rec.totalTokens ?? rec.total;
    const computedTot = totalInput + outVal;
    const totalTokens = rawTot !== undefined && rawTot !== null && Number.isFinite(Number(rawTot)) && Number(rawTot) > 0
      ? Math.max(Number(rawTot), computedTot)
      : computedTot;

    return {
      hasInputCacheFields: true,
      rawInput: rawInpNum,
      cacheWrite: cacheWriteVal,
      uncachedInput,
      cacheRead: capVal,
      totalInput,
      output: hasOut ? outVal : null,
      totalTokens
    };
  }

  /**
   * 计算单条调用或桶记录的缓存读取占比。
   * 缺失字段与分母为 0 时 cacheReadRatio / cacheReadPct 均返回 null，不伪造 0%。
   */
  function computeCacheReadStats(rec) {
    const norm = normalizeCallInputCacheTokens(rec);
    if (!norm.hasInputCacheFields || norm.totalInput === null || norm.cacheRead === null) {
      return {
        ...norm,
        cacheReadRatio: null,
        cacheReadPct: null,
        cacheStatus: 'missing'
      };
    }
    if (norm.totalInput <= 0) {
      return {
        ...norm,
        cacheReadRatio: null,
        cacheReadPct: null,
        cacheStatus: 'zero_input'
      };
    }
    const ratio = Math.max(0, Math.min(1, norm.cacheRead / norm.totalInput));
    const pct = Number((ratio * 100).toFixed(1));
    return {
      ...norm,
      cacheReadRatio: ratio,
      cacheReadPct: pct,
      cacheStatus: norm.cacheRead > 0 ? 'hit' : 'zero_cache'
    };
  }

  /**
   * 按可靠分母总量加权汇总缓存读取占比与请求缓存命中占比。
   * - cacheReadPct：sum(cacheRead) / sum(totalInput)，绝不直接平均每条百分比。
   * - requestHitPct：命中缓存请求数 / 可评估请求数（仅当分母 > 0 时有效）。
   */
  function summarizeCacheReadStats(records = []) {
    const list = Array.isArray(records) ? records : [];
    let totalUncachedInput = 0;
    let totalCacheRead = 0;
    let totalInput = 0;
    let totalOutput = 0;
    let evaluatedRequestCount = 0;
    let cacheHitRequestCount = 0;
    let missingCount = 0;
    let zeroInputCount = 0;

    for (const r of list) {
      const st = computeCacheReadStats(r);
      if (st.output !== null) totalOutput += st.output;
      if (st.cacheStatus === 'missing') {
        missingCount++;
        continue;
      }
      if (st.cacheStatus === 'zero_input') {
        zeroInputCount++;
        continue;
      }
      evaluatedRequestCount++;
      totalUncachedInput += st.uncachedInput;
      totalCacheRead += st.cacheRead;
      totalInput += st.totalInput;
      if (st.cacheStatus === 'hit') {
        cacheHitRequestCount++;
      }
    }

    const cacheReadRatio = totalInput > 0 ? Math.max(0, Math.min(1, totalCacheRead / totalInput)) : null;
    const cacheReadPct = cacheReadRatio !== null ? Number((cacheReadRatio * 100).toFixed(1)) : null;
    const requestHitRatio = evaluatedRequestCount > 0 ? cacheHitRequestCount / evaluatedRequestCount : null;
    const requestHitPct = requestHitRatio !== null ? Number((requestHitRatio * 100).toFixed(1)) : null;
    const cacheStatus = totalInput > 0
      ? (totalCacheRead > 0 ? 'hit' : 'zero_cache')
      : (missingCount > 0 && zeroInputCount === 0 ? 'missing' : (zeroInputCount > 0 ? 'zero_input' : 'missing'));

    return {
      totalUncachedInput,
      totalCacheRead,
      totalInput,
      totalOutput,
      cacheReadRatio,
      cacheReadPct,
      cacheStatus,
      evaluatedRequestCount,
      cacheHitRequestCount,
      requestHitRatio,
      requestHitPct,
      missingCount,
      zeroInputCount
    };
  }

  /**
   * 按日汇总 Map 计算缓存读取占比（复用同一加权口径，历史无细分记录不计入分母）
   * @param {Object} dailyMap
   * @param {string} [datePrefix=''] - 日期前缀过滤（如 '2026-11'）
   */
  function summarizeDailyMapCacheStats(dailyMap = {}, datePrefix = '', maxDateStr = '') {
    if (!dailyMap || typeof dailyMap !== 'object') {
      return summarizeCacheReadStats([]);
    }
    const items = [];
    for (const [k, rec] of Object.entries(dailyMap)) {
      if (datePrefix && !String(k).startsWith(datePrefix)) continue;
      if (maxDateStr && String(k) > maxDateStr) continue;
      if (!rec || typeof rec !== 'object') continue;
      const inp = Number(rec.input || 0);
      const cap = Number(rec.cache || 0);
      const out = Number(rec.output || 0);
      const tot = Number(rec.total || 0);
      const hasSplit = inp > 0 || cap > 0 || (tot > 0 && inp + cap + out === tot);
      items.push(hasSplit
        ? { inputTokens: inp, cacheReadTokens: cap, outputTokens: out, totalTokens: tot, hasInputCacheFields: true }
        : { totalTokens: tot, hasInputCacheFields: false }
      );
    }
    return summarizeCacheReadStats(items);
  }

  /**
   * 统一计算单次请求、单轮汇总或整段会话的缓存命中率（分母不含输出）.
   * 若记录为纯估算且缺少可靠输入字段，或总输入分母 <= 0，返回 hitPct: null 与 hitText: '—'.
   * @param {Object|Array<Object>} records
   * @param {Object} [options]
   */
  function computeCacheHitSummary(records, options = {}) {
    const list = Array.isArray(records) ? records : (records && typeof records === 'object' ? [records] : []);
    const includeEstimated = options && options.includeEstimated === true;
    let uncachedInput = 0;
    let cacheRead = 0;
    let totalInput = 0;
    let output = 0;
    let validCount = 0;

    for (const r of list) {
      if (!r || typeof r !== 'object') continue;
      if (!includeEstimated && r.isEstimated === true && r.hasInputCacheFields !== true) continue;
      let recForNorm = r;
      if (
        r.inputTokens == null && r.input_tokens == null && r.input == null &&
        r.totalInputTokens != null && Number.isFinite(Number(r.totalInputTokens))
      ) {
        recForNorm = { ...r, inputTokens: Number(r.totalInputTokens), inputIncludesCache: true };
      }
      const norm = normalizeCallInputCacheTokens(recForNorm);
      if (norm.output !== null) output += norm.output;
      if (!norm.hasInputCacheFields || norm.totalInput === null || norm.cacheRead === null) continue;
      validCount++;
      uncachedInput += norm.uncachedInput;
      cacheRead += norm.cacheRead;
      totalInput += norm.totalInput;
    }

    const hasConfirmedUsage = validCount > 0 && totalInput > 0;
    const hitRatio = hasConfirmedUsage ? Math.max(0, Math.min(1, cacheRead / totalInput)) : null;
    const hitPct = hitRatio !== null ? Math.round(hitRatio * 100) : null;
    const hitText = hitPct !== null ? `${hitPct}%` : '—';
    const grandTotal = totalInput + output;

    return {
      hasConfirmedUsage,
      hasRealUsageData: hasConfirmedUsage || output > 0,
      validCount,
      uncachedInput,
      cacheRead,
      totalInput,
      output,
      grandTotal,
      hitRatio,
      hitPct,
      cacheHitPct: hitPct,
      hitText
    };
  }

  /**
   * 规范化单条会话调用记录（供最新调用卡片、轮次时间线与缓存统计统一复用）。
   */
  function normalizeSessionCallRecord(raw, options = {}) {
    if (!raw || typeof raw !== 'object') return null;
    const cascadeConfigs = Array.isArray(options.cascadeModelConfigs) ? options.cascadeModelConfigs : [];
    const callId = String(raw.callId || extractCallId(raw, raw.cascadeId || options.cascadeId || null, raw.stepIndex ?? null) || '').trim();
    if (!callId) return null;

    const availableModels = options.availableModels || options.userStatus?.availableModels || null;
    const phInfo = resolvePlaceholderModelInfo(raw, cascadeConfigs, availableModels);
    const reqModelMeta = resolveRequestedModelDisplay(raw.requestedModel || raw.requestedModelRaw || raw.chatModel?.requestedModel || null, cascadeConfigs, availableModels);
    const bucket = resolveModelUsageBucket(raw, cascadeConfigs);
    const modelExactId = raw.modelExactId || resolveStableModelId(raw, cascadeConfigs) || null;
    const rawCandidateLabel = raw.modelLabel
      || phInfo.displayName
      || bucket.modelLabel
      || (raw.model && !/^model_/i.test(String(raw.model)) ? String(raw.model) : null)
      || (phInfo.isPlaceholder && !phInfo.isMapped ? null : modelExactId);
    const effortCandidate = raw.effort || phInfo.effort || (bucket.variantKey && bucket.variantKey.includes(':') ? bucket.variantKey.split(':')[1] : null);
    const splitDisp = splitModelDisplayAndEffort(rawCandidateLabel, effortCandidate);
    const modelLabel = (phInfo.isPlaceholder && !phInfo.isMapped)
      ? null
      : (splitDisp.baseLabel || bucket.modelLabel || modelExactId || null);
    const effort = splitDisp.effort ? formatEffortLabel(splitDisp.effort) : null;
    const cacheStats = computeCacheReadStats(raw);
    const cwSplit = extractCacheWriteSplitTokens(raw);
    const effectiveCacheWrite = cacheStats.cacheWrite > 0 ? cacheStats.cacheWrite : cwSplit.cacheWrite;

    const rawError = formatErrorValueToText(raw.error);
    const errorClassification = raw.errorClassification || (rawError
      ? classifyRequestError(rawError, {
        currentModel: modelLabel || raw.model || '',
        cascadeModelConfigs: cascadeConfigs,
        userStatus: options.userStatus || null
      })
      : null);

    const rawStatusLower = String(raw.status || '').trim().toLowerCase();
    const normStatus = rawStatusLower === 'streaming'
      ? 'streaming'
      : (rawStatusLower === 'canceled' || rawStatusLower === 'cancelled' || rawStatusLower === 'aborted'
        ? 'canceled'
        : (rawStatusLower === 'failed' ? 'failed' : 'final'));
    let outcomeStatus = raw.outcomeStatus || (normStatus === 'streaming' ? 'streaming' : (normStatus === 'canceled' ? 'canceled' : (normStatus === 'failed' ? 'failed' : 'success')));
    if (rawError && (!raw.outcomeStatus || raw.outcomeStatus === 'success')) {
      const k = errorClassification?.kind || 'failed';
      outcomeStatus = k === 'context_overflow'
        ? 'exceeded'
        : (k === 'network_or_unknown'
          ? (errorClassification?.subKind === 'network' ? 'network' : (errorClassification?.subKind === 'service_unavailable' ? 'service_unavailable' : 'failed'))
          : (k === 'network_error' ? 'network' : (k === 'unknown' || k === 'none' ? 'failed' : k)));
    }

    const ttftSec = raw.ttftSec !== undefined && raw.ttftSec !== null && Number.isFinite(Number(raw.ttftSec))
      ? Number(Number(raw.ttftSec).toFixed(4))
      : null;
    const streamingSec = raw.streamingSec !== undefined && raw.streamingSec !== null && Number.isFinite(Number(raw.streamingSec))
      ? Number(Number(raw.streamingSec).toFixed(4))
      : null;
    let durationSec = raw.durationSec !== undefined && raw.durationSec !== null && Number.isFinite(Number(raw.durationSec))
      ? Number(Number(raw.durationSec).toFixed(4))
      : null;
    if (durationSec === null && (ttftSec !== null || streamingSec !== null)) {
      durationSec = Number(((ttftSec || 0) + (streamingSec || 0)).toFixed(4));
    }
    const outNum = cacheStats.output ?? 0;
    let tps = raw.tps !== undefined && raw.tps !== null && Number.isFinite(Number(raw.tps)) && Number(raw.tps) > 0
      ? Number(Number(raw.tps).toFixed(1))
      : null;
    if (tps === null && outNum > 0 && durationSec !== null && durationSec > 0) {
      tps = Number((outNum / durationSec).toFixed(1));
    }
    let streamingTps = raw.streamingTps !== undefined && raw.streamingTps !== null && Number.isFinite(Number(raw.streamingTps)) && Number(raw.streamingTps) > 0
      ? Number(Number(raw.streamingTps).toFixed(1))
      : null;
    if (streamingTps === null && outNum > 0 && streamingSec !== null && streamingSec > 0) {
      streamingTps = Number((outNum / streamingSec).toFixed(1));
    }

    let ts = Number(raw.timestamp);
    if (!Number.isFinite(ts) || ts <= 0) {
      ts = raw.created_at ? Date.parse(raw.created_at) : NaN;
    }
    if (!Number.isFinite(ts) || ts <= 0) ts = null;

    const rawStep = raw.stepIndex ?? raw.step_index;
    const stepIndex = rawStep !== undefined && rawStep !== null && rawStep !== '' && Number.isInteger(Number(rawStep)) && Number(rawStep) >= 0
      ? Number(rawStep)
      : null;

    const rawThink = raw.thinkingTokens ?? raw.thinking_output_tokens ?? raw.chatModel?.usage?.thinkingOutputTokens;
    const thinkingTokensRaw = rawThink !== undefined && rawThink !== null && Number.isFinite(Number(rawThink))
      ? Math.max(0, Number(rawThink))
      : null;
    const thinkingTokens = (thinkingTokensRaw !== null && outNum > 0)
      ? Math.min(outNum, thinkingTokensRaw)
      : thinkingTokensRaw;

    const agentRole = raw.agentRole === 'subagent' || Boolean(raw.parentCascadeId)
      ? 'subagent'
      : (raw.agentRole === 'unknown' ? 'unknown' : 'main');
    const hasSessionEvidence = Boolean(raw.cascadeId || options.cascadeId || raw.parentCascadeId);
    const attributionConfidence = raw.attributionConfidence || (
      agentRole === 'subagent'
        ? (raw.parentStepIndex != null ? 'verified_tool_output' : (raw.parentCascadeId ? 'verified_db_meta' : 'unidentified'))
        : ((agentRole === 'unknown' || !hasSessionEvidence) ? 'unidentified' : 'main')
    );

    const streamingTpsRounded = streamingTps;
    const expScore = raw.status === 'streaming'
      ? { available: false, score: null, grade: null, ruleVersion: ELV91_SCORE_RULE_VERSION }
      : calculateExperienceScore({
        outputTokens: cacheStats.output,
        totalInputTokens: cacheStats.totalInput,
        inputTokens: cacheStats.uncachedInput,
        ttftSec,
        streamingSec,
        totalDurationSec: durationSec,
        streamSpeed: streamingTpsRounded
      });
    const stabInfo = computeStreamStability({
      chunkCount: raw.chunkCount != null ? Number(raw.chunkCount) : (Array.isArray(raw.chunkTimestamps) ? raw.chunkTimestamps.length : null),
      chunkIntervalsMs: Array.isArray(raw.chunkIntervalsMs) ? raw.chunkIntervalsMs : null,
      intervalCv: raw.intervalCv,
      streamingSec
    });
    const ttftRatioPct = (ttftSec !== null && durationSec !== null && durationSec > 0)
      ? Number(Math.min(100, Math.max(0, (ttftSec / durationSec) * 100)).toFixed(1))
      : null;

    return {
      callId,
      ...(raw.responseId ? { responseId: String(raw.responseId).trim() } : {}),
      ...(raw.mergedFallbackKey ? { mergedFallbackKey: raw.mergedFallbackKey } : {}),
      ...(raw.generatorRowIndex != null && Number.isInteger(Number(raw.generatorRowIndex)) && Number(raw.generatorRowIndex) >= 0 ? { generatorRowIndex: Number(raw.generatorRowIndex) } : {}),
      cascadeId: raw.cascadeId || options.cascadeId || null,
      parentCascadeId: raw.parentCascadeId || null,
      rootCascadeId: raw.rootCascadeId || null,
      parentStepIndex: raw.parentStepIndex !== undefined && raw.parentStepIndex !== null ? Number(raw.parentStepIndex) : null,
      agentRole,
      ...(raw.turnAttribution ? { turnAttribution: raw.turnAttribution } : {}),
      subagentType: raw.subagentType || null,
      subagentRole: raw.subagentRole || null,
      attributionConfidence,
      source: raw.source || 'desktop',
      stepIndex,
      ...(Array.isArray(raw.stepIndices) && raw.stepIndices.length > 1 ? { stepIndices: raw.stepIndices } : {}),
      ...(reqModelMeta.text ? { requestedModel: reqModelMeta.text } : {}),
      ...((reqModelMeta.rawId || raw.requestedModelRaw) ? { requestedModelRaw: reqModelMeta.rawId || raw.requestedModelRaw } : {}),
      model: raw.model || modelLabel || phInfo.rawPlaceholderId || modelExactId || '',
      modelKey: raw.modelKey || (bucket.isAttributed ? bucket.modelKey : null),
      rawModelId: raw.rawModelId || phInfo.rawId || null,
      rawPlaceholderId: raw.rawPlaceholderId || phInfo.rawPlaceholderId || null,
      stableModelId: raw.stableModelId || phInfo.stableModelId || null,
      isPlaceholderOnly: Boolean(raw.isPlaceholderOnly ?? (phInfo.isPlaceholder && !phInfo.isMapped)),
      isRoutedModelVerified: Boolean(raw.isRoutedModelVerified ?? phInfo.isRoutedModelVerified),
      modelMappingSource: raw.modelMappingSource || phInfo.mappingSource,
      modelExactId,
      modelLabel,
      effort,
      inputTokens: cacheStats.hasInputCacheFields ? (cacheStats.rawInput ?? cacheStats.uncachedInput) : cacheStats.uncachedInput,
      ...(effectiveCacheWrite > 0 ? { cacheWriteTokens: effectiveCacheWrite, cacheCreationInputTokens: effectiveCacheWrite } : {}),
      ...(cwSplit.cacheWrite1h > 0 ? { cacheWrite1hTokens: cwSplit.cacheWrite1h, cacheWrite5mTokens: cwSplit.cacheWrite5m } : {}),
      ...(cacheStats.hasInputCacheFields ? { uncachedInputTokens: cacheStats.uncachedInput } : {}),
      cacheReadTokens: cacheStats.cacheRead,
      totalInputTokens: cacheStats.totalInput,
      outputTokens: cacheStats.output,
      thinkingTokens,
      totalTokens: cacheStats.totalTokens,
      hasInputCacheFields: cacheStats.hasInputCacheFields,
      cacheReadRatio: cacheStats.cacheReadRatio,
      cacheReadPct: cacheStats.cacheReadPct,
      cacheStatus: cacheStats.cacheStatus,
      ttftSec,
      streamingSec,
      durationSec,
      ttftRatioPct,
      tps,
      streamingTps,
      streamSpeed: streamingTps,
      chunkCount: stabInfo.chunks,
      chunkIntervalsMs: Array.isArray(raw.chunkIntervalsMs) ? raw.chunkIntervalsMs : null,
      intervalCv: stabInfo.intervalCv,
      isStableStream: stabInfo.isStable,
      scoreRuleVersion: expScore.ruleVersion || ELV91_SCORE_RULE_VERSION,
      eScore: raw.eScore !== undefined ? raw.eScore : expScore.score,
      eGrade: raw.eGrade !== undefined ? raw.eGrade : expScore.grade,
      status: normStatus,
      outcomeStatus,
      explicitSuccess: raw.explicitSuccess ?? (raw.outcomeStatus === 'success'),
      sourceRevision: raw.sourceRevision ?? raw.revision ?? raw.metadataRevision ?? null,
      ...(rawError ? { error: rawError, errorClassification } : {}),
      isEstimated: Boolean(raw.isEstimated),
      date: raw.date || (ts ? formatLocalDateKeyCompat(new Date(ts)) : null),
      dateIsProvisional: Boolean(raw.dateIsProvisional),
      created_at: raw.created_at || null,
      timestamp: ts
    };
  }

  /**
   * 清洗对话轮次标题预览中的 XML/系统包装标签（如 <USER_REQUEST>、<ADDITIONAL_METADATA>），
   * 仅作用于前端展示预览，不改动任何底层原始记录。
   */
  function sanitizeTurnPreviewText(rawText, maxLen = 120) {
    if (rawText == null) return '';
    let text = String(rawText);
    // 兼容 HTML 转义形式并移除成对及截断残留的系统元信息块
    text = text.replace(/&lt;\s*(\/?)\s*(USER_REQUEST|ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|EPHEMERAL_MESSAGE|SYSTEM_INSTRUCTION)\b[^&]*&gt;/gi, '<$1$2>');
    text = text.replace(/<\s*(ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|EPHEMERAL_MESSAGE|SYSTEM_INSTRUCTION)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ');
    text = text.replace(/<\s*(ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|EPHEMERAL_MESSAGE|SYSTEM_INSTRUCTION)\b[^>]*>[\s\S]*$/gi, ' ');
    text = text.replace(/<\s*\/?\s*(USER_REQUEST|ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|EPHEMERAL_MESSAGE|SYSTEM_INSTRUCTION)\b[^>]*>/gi, ' ');
    text = text.replace(/\s+/g, ' ').trim();
    const limit = Number.isFinite(Number(maxLen)) && Number(maxLen) > 0 ? Math.floor(Number(maxLen)) : 120;
    return text.slice(0, limit);
  }

  /**
   * 按用户轮次（Turn）将当前会话主代理调用与可验证的子代理调用分组汇总。
   * 绝不凭时间接近猜测父子归属：未关联到父步骤的子代理调用放入独立 unlinkedSubagentCalls 列表。
   */
  function groupSessionCallsByTurns(turnMarkers = [], calls = [], options = {}) {
    const cascadeId = options.cascadeId || null;
    const cascadeConfigs = Array.isArray(options.cascadeModelConfigs) ? options.cascadeModelConfigs : [];
    const availableModels = options.availableModels || options.userStatus?.availableModels || null;

    const isFallbackOrTranscriptId = (id) => {
      const s = String(id || '').trim();
      return !s || s.startsWith('bot-') || /#\d+(?:@\d+)?(?:#dup\d+)?$/.test(s);
    };
    const getModelSpecRank = (c) => {
      if (!c) return 0;
      const m = String(c.model || '').trim();
      const lbl = String(c.modelLabel || '').trim();
      const ex = String(c.modelExactId || '').trim();
      if ((!m || UNKNOWN_MODEL_SENTINEL_RE.test(m)) && !lbl && !ex) return 0;
      let rank = 1;
      if (lbl && !isOpaqueModelToken(lbl) && !UNKNOWN_MODEL_SENTINEL_RE.test(lbl)) rank += 4;
      if (m && !/^model_/i.test(m) && !/^gemini-pro-orchestrator$/i.test(m) && !UNKNOWN_MODEL_SENTINEL_RE.test(m)) rank += 2;
      if (ex && !/^gemini-pro-orchestrator$/i.test(ex) && !/^model_placeholder_/i.test(ex)) rank += 1;
      if (c.isRoutedModelVerified) rank += 2;
      if (c.effort) rank += 1;
      return rank;
    };
    const hasSameTokenTriplet = (a, b) => {
      const aHas = (a.totalTokens ?? 0) > 0 || (a.inputTokens ?? 0) > 0 || (a.cacheReadTokens ?? 0) > 0 || (a.outputTokens ?? 0) > 0;
      const bHas = (b.totalTokens ?? 0) > 0 || (b.inputTokens ?? 0) > 0 || (b.cacheReadTokens ?? 0) > 0 || (b.outputTokens ?? 0) > 0;
      if (!aHas || !bHas || (a.cacheWriteTokens || 0) !== (b.cacheWriteTokens || 0) || (a.cacheWrite1hTokens || 0) !== (b.cacheWrite1hTokens || 0)) return false;
      if (a.hasInputCacheFields && b.hasInputCacheFields) {
        return (a.inputTokens || 0) === (b.inputTokens || 0)
          && (a.cacheReadTokens || 0) === (b.cacheReadTokens || 0)
          && (a.outputTokens || 0) === (b.outputTokens || 0);
      }
      return (a.totalTokens || 0) === (b.totalTokens || 0) && (a.outputTokens || 0) === (b.outputTokens || 0);
    };
    const areSessionModelsRoughlyCompat = (a, b) => {
      const ba = resolveModelUsageBucket(a, cascadeConfigs, availableModels);
      const bb = resolveModelUsageBucket(b, cascadeConfigs, availableModels);
      if (!ba.isAttributed || !bb.isAttributed) return true;
      if (ba.modelKey === bb.modelKey) return true;
      const aOrch = ba.modelKey === 'orchestrator' || String(a.modelExactId || a.model || '').toLowerCase().includes('orchestrator');
      const bOrch = bb.modelKey === 'orchestrator' || String(b.modelExactId || b.model || '').toLowerCase().includes('orchestrator');
      return aOrch && bOrch;
    };
    const legacyFinalObjects = new WeakSet();
    const parseRevNum = (val) => {
      if (val === undefined || val === null || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : null;
    };
    const mergeSessionCallsLossless = (prev, next, forceCanonicalCallId = null) => {
      const prevTot = prev.totalTokens ?? -1;
      const nextTot = next.totalTokens ?? -1;
      const prevRev = parseRevNum(prev.sourceRevision);
      const nextRev = parseRevNum(next.sourceRevision);
      const hasExplicitRevPair = prevRev !== null && nextRev !== null;
      const useNextUsage = hasExplicitRevPair
        ? (nextRev > prevRev || (nextRev === prevRev && (
          (prev.status === 'streaming' && next.status === 'final')
          || nextTot > prevTot
          || (nextTot === prevTot && !prev.hasInputCacheFields && Boolean(next.hasInputCacheFields))
        )))
        : ((prev.status === 'streaming' && next.status === 'final')
          || nextTot > prevTot
          || (nextTot === prevTot && !prev.hasInputCacheFields && Boolean(next.hasInputCacheFields)));
      const terminal = [next, prev].filter(c => c.status !== 'streaming');
      const success = terminal.find(c => !isFailedOrCanceledCall(c));
      const failure = terminal.find(isFailedOrCanceledCall);
      let decision = null;
      if (terminal.length === 1) decision = terminal[0];
      else if (success && failure) {
        const fRev = parseRevNum(failure.sourceRevision);
        const sRev = parseRevNum(success.sourceRevision);
        if (fRev !== null && sRev !== null) {
          decision = fRev > sRev ? failure : (fRev < sRev ? success : (success.explicitSuccess ? success : failure));
        } else if (fRev !== null && sRev === null) {
          decision = failure;
        } else if (fRev === null && sRev !== null) {
          decision = success;
        } else if (success.explicitSuccess) {
          decision = success;
        } else if (legacyFinalObjects.has(success)) {
          decision = failure;
        } else {
          decision = failure === next ? failure : success;
        }
      }
      const usageSrc = decision || (useNextUsage ? next : prev);
      const prevModelRank = getModelSpecRank(prev);
      const nextModelRank = getModelSpecRank(next);
      const modelSrc = nextModelRank > prevModelRank ? next : prev;
      const altModelSrc = modelSrc === next ? prev : next;

      // 时间戳保护：非 provisional 的真实 transcript/created_at 优先，绝不被 provisional 浏览时间戳覆盖
      let timeSrc = prev;
      if (!prev.timestamp && next.timestamp) timeSrc = next;
      else if (prev.dateIsProvisional && !next.dateIsProvisional && next.timestamp) timeSrc = next;
      else if (prev.dateIsProvisional === next.dateIsProvisional && next.timestamp && !prev.timestamp) timeSrc = next;

      // callId 选择：优先保留真实 RPC ID，次选非 @occ 的稳定 ID
      let chosenCallId = forceCanonicalCallId;
      if (!chosenCallId) {
        const prevFb = isFallbackOrTranscriptId(prev.callId);
        const nextFb = isFallbackOrTranscriptId(next.callId);
        if (!nextFb && prevFb) chosenCallId = next.callId;
        else if (!prevFb && nextFb) chosenCallId = prev.callId;
        else chosenCallId = prev.callId;
      }

      const ttftSec = next.ttftSec ?? prev.ttftSec ?? null;
      const streamingSec = next.streamingSec ?? prev.streamingSec ?? null;
      const durationSec = next.durationSec ?? prev.durationSec
        ?? ((ttftSec !== null || streamingSec !== null) ? Number(((ttftSec || 0) + (streamingSec || 0)).toFixed(2)) : null);
      const outNum = usageSrc.outputTokens ?? 0;
      const tps = next.tps ?? prev.tps ?? (outNum > 0 && durationSec > 0 ? Number((outNum / durationSec).toFixed(1)) : null);
      const streamingTps = next.streamingTps ?? prev.streamingTps
        ?? (outNum > 0 && streamingSec !== null && streamingSec > 0.05 ? Number((outNum / streamingSec).toFixed(1)) : null);

      const mergedConf = (next.parentStepIndex != null && next.attributionConfidence && next.attributionConfidence !== 'unidentified')
        ? next.attributionConfidence
        : (prev.parentStepIndex != null && prev.attributionConfidence && prev.attributionConfidence !== 'unidentified')
          ? prev.attributionConfidence
          : (next.attributionConfidence !== 'unidentified' ? next.attributionConfidence : prev.attributionConfidence);

      const merged = {
        ...prev,
        ...usageSrc,
        callId: chosenCallId,
        cascadeId: prev.cascadeId || next.cascadeId || cascadeId || null,
        stepIndex: prev.stepIndex ?? next.stepIndex ?? null,
        source: (!prev.source || prev.source === 'desktop') ? (next.source || prev.source || 'desktop') : prev.source,
        agentRole: (prev.agentRole === 'subagent' || next.agentRole === 'subagent') ? 'subagent' : (prev.agentRole || next.agentRole || 'main'),
        model: modelSrc.model || altModelSrc.model || '',
        modelKey: modelSrc.modelKey || altModelSrc.modelKey || null,
        rawModelId: modelSrc.rawModelId || altModelSrc.rawModelId || null,
        rawPlaceholderId: modelSrc.rawPlaceholderId || altModelSrc.rawPlaceholderId || null,
        stableModelId: modelSrc.stableModelId || altModelSrc.stableModelId || null,
        isPlaceholderOnly: Boolean(modelSrc.modelLabel ? false : (modelSrc.isPlaceholderOnly && altModelSrc.isPlaceholderOnly)),
        isRoutedModelVerified: Boolean(modelSrc.isRoutedModelVerified || altModelSrc.isRoutedModelVerified),
        modelMappingSource: modelSrc.modelMappingSource || altModelSrc.modelMappingSource || null,
        modelExactId: modelSrc.modelExactId || altModelSrc.modelExactId || null,
        modelLabel: modelSrc.modelLabel || altModelSrc.modelLabel || null,
        effort: modelSrc.effort || altModelSrc.effort || null,
        ttftSec,
        streamingSec,
        durationSec,
        tps,
        streamingTps,
        streamSpeed: streamingTps,
        date: timeSrc.date || prev.date || next.date || null,
        dateIsProvisional: Boolean(timeSrc.dateIsProvisional),
        created_at: timeSrc.created_at || prev.created_at || next.created_at || null,
        timestamp: timeSrc.timestamp ?? prev.timestamp ?? next.timestamp ?? null,
        parentCascadeId: next.parentCascadeId || prev.parentCascadeId || null,
        parentStepIndex: next.parentStepIndex ?? prev.parentStepIndex ?? null,
        subagentType: next.subagentType || prev.subagentType || null,
        subagentRole: next.subagentRole || prev.subagentRole || null,
        attributionConfidence: mergedConf || 'main',
        status: usageSrc.status || 'final'
      };
      if (!isFailedOrCanceledCall(usageSrc) && usageSrc.status === 'final') {
        delete merged.error;
        delete merged.errorClassification;
        delete merged.failedCostUSD;
      }
      // Normalized usage owns all cache fields, including absence after a final update.
      for (const key of ['cacheWriteTokens', 'cacheCreationInputTokens', 'cacheWrite1hTokens', 'cacheWrite5mTokens']) {
        if (usageSrc[key] == null) delete merged[key];
      }
      const alias = prev.mergedFallbackKey || next.mergedFallbackKey;
      if (alias) merged.mergedFallbackKey = alias;
      const respId = prev.responseId || next.responseId;
      if (respId) merged.responseId = respId;
      if (legacyFinalObjects.has(usageSrc)) legacyFinalObjects.add(merged);
      return merged;
    };

    // 1. 归一化全部调用并用两级无损去重器消除跨源重复（同时绝不吞并同 step 的不同真实重试调用）
    const dedupMap = new Map();
    const retries = new Map();
    const numbered = new Map();
    const rawRowsByKey = new Map();
    for (const c of (Array.isArray(calls) ? calls : [])) {
      if (!c || !c.callId) continue;
      if (/#\d+(?:@\d+)?$/.test(c.callId)) {
        const baseKey = c.callId.replace(/@\d+$/, '');
        const normRow = normalizeSessionCallRecord(c, { cascadeId });
        if (normRow) {
          if (cascadeId && String(normRow.cascadeId).toLowerCase() === String(cascadeId).toLowerCase()) normRow.agentRole = 'main';
          const rowScope = `${String(normRow.cascadeId || cascadeId || '').toLowerCase()}|${normRow.agentRole || 'main'}|${normRow.source || 'desktop'}|`;
          const rowKey = rowScope + c.callId;
          if (!rawRowsByKey.has(rowKey)) rawRowsByKey.set(rowKey, normRow);
          if (/#\d+@\d+$/.test(c.callId)) {
            const numKey = rowScope + baseKey;
            if (!numbered.has(numKey)) numbered.set(numKey, []);
            numbered.get(numKey).push(normRow);
          }
        }
      }
    }
    const rawCallList = Array.isArray(calls) ? calls : [];
    const normalizedInput = [];
    for (const raw of rawCallList) {
      const norm = normalizeSessionCallRecord(raw, { cascadeId, cascadeModelConfigs: cascadeConfigs, userStatus: options.userStatus, availableModels });
      if (!norm) continue;
      // A child opened as the active conversation owns its calls in this view.
      if (cascadeId && String(norm.cascadeId).toLowerCase() === String(cascadeId).toLowerCase()) norm.agentRole = 'main';
      if (!raw.outcomeStatus && norm.status === 'final' && !norm.error && norm.sourceRevision == null) {
        legacyFinalObjects.add(norm);
      }
      normalizedInput.push(norm);
    }
    // Re-align drifted mergedFallbackKey when numbered occurrences arrive later (D1.3).
    const claimedFallbackKeys = new Set();
    const rawRowScopeFor = (norm) => `${String(norm.cascadeId || cascadeId || '').toLowerCase()}|${norm.agentRole || 'main'}|${norm.source || 'desktop'}|`;
    const matchesRawRow = (norm, c) => {
      if (!c) return false;
      if (norm.generatorRowIndex != null && c.generatorRowIndex != null && norm.generatorRowIndex !== c.generatorRowIndex) return false;
      if ((c.source || 'desktop') !== (norm.source || 'desktop')) return false;
      if (norm.timestamp && !norm.dateIsProvisional) {
        return !c.dateIsProvisional
          && (Number(c.timestamp) || Date.parse(c.created_at)) === norm.timestamp
          && hasSameTokenTriplet(norm, c) && areSessionModelsRoughlyCompat(norm, c);
      }
      return hasSameTokenTriplet(norm, c) && areSessionModelsRoughlyCompat(norm, c);
    };
    for (const norm of normalizedInput) {
      if (!isFallbackOrTranscriptId(norm.callId) && norm.mergedFallbackKey) {
        const sp = rawRowScopeFor(norm);
        const curRow = rawRowsByKey.get(sp + norm.mergedFallbackKey);
        if (!curRow || matchesRawRow(norm, curRow)) {
          claimedFallbackKeys.add(sp + norm.mergedFallbackKey);
        }
      }
    }
    const hasDistinctGeneratorRow = (a, b) => a?.generatorRowIndex != null && b?.generatorRowIndex != null && a.generatorRowIndex !== b.generatorRowIndex;
    for (const norm of normalizedInput) {
      if (isFallbackOrTranscriptId(norm.callId) || !norm.mergedFallbackKey || !norm.timestamp || norm.dateIsProvisional) continue;
      const baseKey = norm.mergedFallbackKey.replace(/@\d+$/, '');
      const scopePrefix = `${String(norm.cascadeId || cascadeId || '').toLowerCase()}|${norm.agentRole || 'main'}|${norm.source || 'desktop'}|`;
      const numKey = scopePrefix + baseKey;
      if (!numbered.has(numKey)) continue;
      const curRow = rawRowsByKey.get(scopePrefix + norm.mergedFallbackKey);
      const matchesRow = c => !hasDistinctGeneratorRow(norm, c) && !c.dateIsProvisional && (c.source || 'desktop') === (norm.source || 'desktop')
        && (Number(c.timestamp) || Date.parse(c.created_at)) === norm.timestamp
        && hasSameTokenTriplet(norm, c) && areSessionModelsRoughlyCompat(norm, c);
      if (curRow && matchesRow(curRow)) continue;
      const cands = [rawRowsByKey.get(scopePrefix + baseKey), ...(numbered.get(numKey) || [])]
        .filter((c, idx, arr) => c && arr.indexOf(c) === idx && matchesRow(c) && !claimedFallbackKeys.has(scopePrefix + c.callId));
      if (cands.length === 1) {
        claimedFallbackKeys.delete(scopePrefix + norm.mergedFallbackKey);
        norm.mergedFallbackKey = cands[0].callId;
        claimedFallbackKeys.add(scopePrefix + norm.mergedFallbackKey);
      }
    }
    for (const norm of normalizedInput) {
      // A live snapshot without an occurrence suffix can mirror a numbered log entry.
      const normNumKey = `${String(norm.cascadeId || cascadeId || '').toLowerCase()}|${norm.agentRole || 'main'}|${norm.source || 'desktop'}|${norm.callId}`;
      if (norm.timestamp && !norm.dateIsProvisional && numbered.has(normNumKey)) {
        const matches = numbered.get(normNumKey).filter(c => !hasDistinctGeneratorRow(norm, c) && !c.dateIsProvisional &&
          (c.source || 'desktop') === (norm.source || 'desktop') &&
          (Number(c.timestamp) || Date.parse(c.created_at)) === norm.timestamp && hasSameTokenTriplet(norm, c));
        if (matches.length === 1) norm.callId = matches[0].callId;
      }
      const scopeBaseKey = `${String(norm.cascadeId || cascadeId || '').toLowerCase()}|${norm.agentRole || 'main'}|${norm.source || 'desktop'}|${norm.callId}`;
      const keys = retries.get(scopeBaseKey) || [];
      const key = keys.find(k => {
        const prev = dedupMap.get(k);
        if (!isFallbackOrTranscriptId(norm.callId)) return true;
        if (hasDistinctGeneratorRow(prev, norm)) return false;
        if (prev.status !== 'final' || norm.status !== 'final'
            || !prev.totalTokens || !norm.totalTokens) return true;
        const pRev = parseRevNum(prev.sourceRevision);
        const nRev = parseRevNum(norm.sourceRevision);
        if (pRev !== null && nRev !== null && pRev !== nRev) return true;
        const sameInput = ['inputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cacheWrite1hTokens']
          .every(field => (prev[field] || 0) === (norm[field] || 0));
        const sameOutput = (prev.outputTokens || 0) === (norm.outputTokens || 0);
        return sameInput && sameOutput && (!prev.timestamp || !norm.timestamp || prev.dateIsProvisional || norm.dateIsProvisional
          || Math.floor(prev.timestamp / 1000) === Math.floor(norm.timestamp / 1000));
      });
      if (key) {
        const prev = dedupMap.get(key);
        dedupMap.set(key, mergeSessionCallsLossless(prev, norm, prev.callId));
      } else {
        const suffix = keys.length ? '#dup' + (keys.length + 1) : '';
        keys.push(scopeBaseKey + suffix);
        retries.set(scopeBaseKey, keys);
        const entry = { ...norm, callId: norm.callId + suffix };
        if (legacyFinalObjects.has(norm)) legacyFinalObjects.add(entry);
        dedupMap.set(scopeBaseKey + suffix, entry);
      }
    }

    // 第 2 级：按 (cascadeId, agentRole, stepIndex) 消除同次调用在不同 ID 格式 (RPC ID vs bot-* vs cid#step) 间的重复
    const level1Calls = Array.from(dedupMap.values());
    const byStepBucket = new Map();
    const noStepCalls = [];
    const isCrossIdTimestampCompatible = (a, b) => {
      if (a.dateIsProvisional || b.dateIsProvisional || !a.timestamp || !b.timestamp) return true;
      const maxDurMs = Math.max(180000, ((Math.max(a.durationSec || 0, b.durationSec || 0)) + 60) * 1000);
      return Math.abs(a.timestamp - b.timestamp) <= maxDurMs;
    };
    // Only an explicit response spanning these exact steps or sharing responseId can link a different-step fallback.
    const scope = c => String(c.cascadeId || cascadeId || '').toLowerCase() + '|' + (c.agentRole || 'main') + '|' + (c.source || 'desktop') + '|';
    const isNonFailedEmptyOrStream = x => x.status === 'streaming' || (!x.totalTokens && !isFailedOrCanceledCall(x));
    const multiStep = new Map();
    const realByResponseId = new Map();
    const fallbackAnchorsByResponseId = new Map();
    for (const c of level1Calls) {
      if (isFallbackOrTranscriptId(c.callId)) {
        if (c.stepIndex != null && c.responseId && !isFallbackOrTranscriptId(c.responseId)) {
          const fKey = scope(c) + c.responseId;
          let fList = fallbackAnchorsByResponseId.get(fKey);
          if (!fList) { fList = []; fallbackAnchorsByResponseId.set(fKey, fList); }
          fList.push(c);
        }
        continue;
      }
      const idKeys = new Set([c.callId]);
      if (c.responseId && !isFallbackOrTranscriptId(c.responseId)) idKeys.add(c.responseId);
      for (const idK of idKeys) {
        const rKey = scope(c) + idK;
        let rList = realByResponseId.get(rKey);
        if (!rList) { rList = []; realByResponseId.set(rKey, rList); }
        rList.push(c);
      }
      if (!c.stepIndices) continue;
      for (const step of c.stepIndices) {
        const key = scope(c) + step;
        let list = multiStep.get(key);
        if (!list) { list = []; multiStep.set(key, list); }
        list.push(c);
      }
    }
    const findLinkedRealByResponseId = (c) => {
      if (!c.responseId || isFallbackOrTranscriptId(c.responseId)) return null;
      const respCands = (realByResponseId.get(scope(c) + c.responseId) || []).filter(r => {
        const cRev = parseRevNum(c.sourceRevision);
        const rRev = parseRevNum(r.sourceRevision);
        const hasDistinctRev = cRev !== null && rRev !== null && cRev !== rRev;
        return r.stepIndex != null
          && areSessionModelsRoughlyCompat(c, r)
          && isCrossIdTimestampCompatible(c, r)
          && (hasDistinctRev || hasSameTokenTriplet(c, r) || isNonFailedEmptyOrStream(c) || isNonFailedEmptyOrStream(r));
      });
      if (respCands.length === 1) return respCands[0];
      if (respCands.length > 1) {
        const exact = respCands.filter(r => hasSameTokenTriplet(c, r));
        if (exact.length === 1) return exact[0];
      }
      return null;
    };
    const fallbackHostStep = new Map();
    for (const [fKey, fList] of fallbackAnchorsByResponseId.entries()) {
      const unlinked = realByResponseId.has(fKey)
        ? fList.filter(c => !findLinkedRealByResponseId(c))
        : fList;
      if (unlinked.length < 2) continue;
      unlinked.sort((a, b) => (a.stepIndex ?? Number.MAX_SAFE_INTEGER) - (b.stepIndex ?? Number.MAX_SAFE_INTEGER) || String(a.callId).localeCompare(String(b.callId)));
      for (let idx = 1; idx < unlinked.length; idx++) {
        const c = unlinked[idx];
        const cRev = parseRevNum(c.sourceRevision);
        for (let prevIdx = 0; prevIdx < idx; prevIdx++) {
          const anchor = unlinked[prevIdx];
          if (anchor.stepIndex == null) continue;
          const aRev = parseRevNum(anchor.sourceRevision);
          const hasDistinctRev = cRev !== null && aRev !== null && cRev !== aRev;
          if (areSessionModelsRoughlyCompat(c, anchor)
              && isCrossIdTimestampCompatible(c, anchor)
              && (hasDistinctRev || hasSameTokenTriplet(c, anchor) || isNonFailedEmptyOrStream(c) || isNonFailedEmptyOrStream(anchor))) {
            fallbackHostStep.set(c, fallbackHostStep.get(anchor) ?? anchor.stepIndex);
            break;
          }
        }
      }
    }
    for (const c of level1Calls) {
      if (c.stepIndex === null || c.stepIndex === undefined) {
        noStepCalls.push(c);
        continue;
      }
      let groupStep = c.stepIndex;
      if (isFallbackOrTranscriptId(c.callId)) {
        let linkedReal = null;
        if (c.responseId && !isFallbackOrTranscriptId(c.responseId)) {
          linkedReal = findLinkedRealByResponseId(c);
          if (!linkedReal && fallbackHostStep.has(c)) {
            groupStep = fallbackHostStep.get(c);
          }
        }
        if (!linkedReal) {
          const stepCands = (multiStep.get(scope(c) + c.stepIndex) || []).filter(r =>
            (!r.mergedFallbackKey || r.mergedFallbackKey === c.callId)
            && hasSameTokenTriplet(c, r)
            && areSessionModelsRoughlyCompat(c, r)
            && isCrossIdTimestampCompatible(c, r)
          );
          const pinned = stepCands.filter(r => r.mergedFallbackKey === c.callId);
          if (pinned.length === 1) {
            linkedReal = pinned[0];
          } else if (stepCands.length === 1) {
            linkedReal = stepCands[0];
          } else if (stepCands.length > 1) {
            const dated = (!c.dateIsProvisional && c.timestamp)
              ? stepCands.filter(r => !r.dateIsProvisional && r.timestamp === c.timestamp)
              : [];
            if (dated.length === 1) {
              linkedReal = dated[0];
            } else if (new Set(stepCands.map(r => r.stepIndex)).size === 1) {
              linkedReal = stepCands[0];
            }
          }
        }
        if (linkedReal && linkedReal.stepIndex != null) groupStep = linkedReal.stepIndex;
      }
      const bKey = scope(c) + groupStep;
      let list = byStepBucket.get(bKey);
      if (!list) { list = []; byStepBucket.set(bKey, list); }
      list.push(c);
    }

    const allCalls = [...noStepCalls];
    for (const bucketCalls of byStepBucket.values()) {
      if (bucketCalls.length === 1) {
        allCalls.push(bucketCalls[0]);
        continue;
      }
      // 优先让真实 RPC ID 作为主宿主接收 fallback / bot-* 记录的属性
      bucketCalls.sort((a, b) => {
        const fa = isFallbackOrTranscriptId(a.callId) ? 1 : 0;
        const fb = isFallbackOrTranscriptId(b.callId) ? 1 : 0;
        if (fa !== fb) return fa - fb;
        const pa = a.dateIsProvisional ? 1 : 0;
        const pb = b.dateIsProvisional ? 1 : 0;
        if (pa !== pb) return pa - pb;
        const sa = a.stepIndex ?? Number.MAX_SAFE_INTEGER;
        const sb = b.stepIndex ?? Number.MAX_SAFE_INTEGER;
        if (sa !== sb) return sa - sb;
        return String(a.callId).localeCompare(String(b.callId));
      });
      const active = [...bucketCalls];
      const removed = new Array(active.length).fill(false);

      // Pair each response with at most one step occurrence and one legacy bot mirror.
      const paired = new Set();
      for (let i = 0; i < active.length; i++) {
        if (removed[i]) continue;
        // Apply exact responseId matches sequentially so a streaming host upgraded by one final cannot absorb a later mismatched final.
        let hasExactNonBot = false;
        let hasExactBot = false;
        for (let j = i + 1; j < active.length; j++) {
          const cur = active[i];
          const b = active[j];
          if (removed[j] || !isFallbackOrTranscriptId(b.callId)
              || !isCrossIdTimestampCompatible(cur, b) || !areSessionModelsRoughlyCompat(cur, b)) continue;
          const exactRespMatch = Boolean(b.responseId && !isFallbackOrTranscriptId(b.responseId) && (
            (!isFallbackOrTranscriptId(cur.callId) && (cur.callId === b.responseId || cur.responseId === b.responseId))
            || (isFallbackOrTranscriptId(cur.callId) && cur.responseId === b.responseId)
          ));
          if (!exactRespMatch) continue;
          const aRev = parseRevNum(cur.sourceRevision);
          const bRev = parseRevNum(b.sourceRevision);
          const hasDistinctRev = aRev !== null && bRev !== null && aRev !== bRev;
          const isStreamOrEmpty = isNonFailedEmptyOrStream(cur) || isNonFailedEmptyOrStream(b);
          if (!hasSameTokenTriplet(cur, b) && !(hasDistinctRev || isStreamOrEmpty)) continue;
          const bot = b.callId.startsWith('bot-');
          const bothNonBotResp = exactRespMatch && !bot && !cur.callId.startsWith('bot-');
          if (!bothNonBotResp && isFallbackOrTranscriptId(cur.callId) && cur.callId.startsWith('bot-') === bot) continue;
          const sameStepMatch = cur.stepIndex == null || b.stepIndex == null || cur.stepIndex === b.stepIndex;
          if (bot) hasExactBot = true;
          else if (sameStepMatch) hasExactNonBot = true;
          active[i] = mergeSessionCallsLossless(cur, b);
          if (!isFallbackOrTranscriptId(active[i].callId) && !bot && sameStepMatch && !active[i].mergedFallbackKey) {
            active[i].mergedFallbackKey = b.callId;
          }
          removed[j] = true;
          paired.add(i);
        }
        const candidates = new Map();
        const a = active[i];
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          if (removed[j] || !isFallbackOrTranscriptId(b.callId) || hasDistinctGeneratorRow(a, b)
              || !isCrossIdTimestampCompatible(a, b) || !areSessionModelsRoughlyCompat(a, b)) continue;
          if (!hasSameTokenTriplet(a, b)) continue;
          const bot = b.callId.startsWith('bot-');
          if ((bot && hasExactBot) || (!bot && hasExactNonBot)) continue;
          if (isFallbackOrTranscriptId(a.callId) && a.callId.startsWith('bot-') === bot) continue;
          if (!bot && a.mergedFallbackKey && a.mergedFallbackKey !== b.callId) continue;
          const gap = a.timestamp && b.timestamp ? Math.abs(a.timestamp - b.timestamp) : Infinity;
          const best = candidates.get(bot);
          if (!best || gap < best.gap || (gap === best.gap && b.callId < active[best.j].callId)) {
            candidates.set(bot, { j, gap });
          }
        }
        for (const cand of candidates.values()) {
          const j = cand.j;
          if (removed[j]) continue;
          active[i] = mergeSessionCallsLossless(active[i], active[j]);
          if (!isFallbackOrTranscriptId(active[i].callId) && !active[j].callId.startsWith('bot-') && !active[i].mergedFallbackKey) {
            active[i].mergedFallbackKey = active[j].callId;
          }
          removed[j] = true;
          paired.add(i);
        }
      }

      // Match a growing stream only when both sides have a unique compatible partner.
      const remaining = active.filter((_, i) => !removed[i]);
      const real = remaining.filter(c => !isFallbackOrTranscriptId(c.callId));
      const snapshots = remaining.filter(c => isFallbackOrTranscriptId(c.callId) && isNonFailedEmptyOrStream(c));
      const compatible = (r, f) => {
        if (hasDistinctGeneratorRow(r, f)) return false;
        if (r.mergedFallbackKey && r.mergedFallbackKey !== f.callId) return false;
        if (r.status !== 'final' || isFailedOrCanceledCall(r) || !areSessionModelsRoughlyCompat(f, r) || (f.totalTokens || 0) > (r.totalTokens || 0)) return false;
        if (r.timestamp && f.timestamp && Math.abs(r.timestamp - f.timestamp) > 15000) return false;
        if (remaining.length === 2) return true;
        return r.timestamp && f.timestamp && !r.dateIsProvisional && !f.dateIsProvisional && f.status === 'streaming'
          && ['inputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cacheWrite1hTokens']
            .every(k => (r[k] || 0) === (f[k] || 0));
      };
      for (const f of snapshots) {
        const matches = real.filter(r => compatible(r, f));
        if (matches.length !== 1 || snapshots.filter(s => compatible(matches[0], s)).length !== 1) continue;
        const r = matches[0], i = active.indexOf(r);
        if (paired.has(i)) continue;
        active[i] = mergeSessionCallsLossless(f, r, r.callId);
        active[i].mergedFallbackKey = f.callId;
        removed[active.indexOf(f)] = true;
      }

      for (let i = 0; i < active.length; i++) {
        if (!removed[i]) allCalls.push(active[i]);
      }
    }

    allCalls.sort((a, b) => {
      const tsA = a.timestamp || 0;
      const tsB = b.timestamp || 0;
      if (tsA !== tsB) return tsA - tsB;
      const sa = a.stepIndex ?? Number.MAX_SAFE_INTEGER;
      const sb = b.stepIndex ?? Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return String(a.callId || '').localeCompare(String(b.callId || ''));
    });

    // 1.2 为每条去重后的请求确定权威模型归属，确保 Orchestrator、Worker 与未知模型清晰分桶且与总量 100% 恒等
    const modelAccMap = new Map();
    let totalCallsAll = 0;
    let totalMainAll = 0;
    let totalSubAll = 0;
    let totalWriteAll = 0;
    let totalInpAll = 0;
    let totalCapAll = 0;
    let totalOutAll = 0;
    let totalTokAll = 0;
    const mainOnlyTotals = { callCount: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0, totalTokens: 0 };
    const subOnlyTotals = { callCount: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0, totalTokens: 0 };

    for (const c of allCalls) {
      const mBucket = resolveModelUsageBucket(c, cascadeConfigs, availableModels);
      const rawPidCand = String(c.rawPlaceholderId || '').trim();
      const rawModelCand = String(c.modelExactId || c.model || '').trim();
      const isPlaceholderUnmapped = !mBucket.isAttributed && Boolean(
        mBucket.rawPlaceholderId || rawPidCand || /^(?:model_placeholder_|placeholder[-_])/i.test(rawModelCand)
      );
      const isUnknown = !mBucket.isAttributed || mBucket.modelKey === UNATTRIBUTED_MODEL_KEY;

      let attrKey = mBucket.modelKey || UNATTRIBUTED_MODEL_KEY;
      let attrLabel = mBucket.modelLabel || null;
      let attrVarKey = mBucket.variantKey || attrKey;
      let attrVarLabel = mBucket.variantLabel || attrLabel;
      let isOrchestrator = false;
      let rawUnknownId = null;

      if (isPlaceholderUnmapped) {
        rawUnknownId = mBucket.rawPlaceholderId || rawPidCand || rawModelCand;
        const pidSlug = rawUnknownId.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'placeholder';
        attrKey = `unknown:${pidSlug}`;
        attrLabel = `未知模型 (${rawUnknownId})`;
        attrVarKey = attrKey;
        attrVarLabel = attrLabel;
      } else if (isUnknown) {
        attrKey = UNATTRIBUTED_MODEL_KEY;
        attrLabel = '未知模型';
        attrVarKey = UNATTRIBUTED_MODEL_KEY;
        attrVarLabel = '未知模型';
      } else if (mBucket.modelKey === 'orchestrator') {
        isOrchestrator = true;
        attrKey = mBucket.variantKey || 'orchestrator';
        attrLabel = mBucket.variantLabel || 'Orchestrator';
        attrVarKey = attrKey;
        attrVarLabel = attrLabel;
      } else {
        isOrchestrator = Boolean(mBucket.variantKey && mBucket.variantKey.endsWith(':orchestrator'));
        attrLabel = mBucket.modelLabel || c.modelLabel || mBucket.modelKey;
        attrVarLabel = mBucket.variantLabel || attrLabel;
      }

      c.attributedModelKey = attrKey;
      c.attributedModelLabel = attrLabel;
      c.attributedVariantKey = attrVarKey;
      c.attributedVariantLabel = attrVarLabel;
      c.isModelUnknown = isUnknown;
      c.isOrchestrator = isOrchestrator;
      if (!c.modelKey && mBucket.isAttributed) {
        c.modelKey = mBucket.modelKey;
      }

      const inp = Number(c.inputTokens || 0);
      const cw = Number(c.cacheWriteTokens || 0);
      const cap = Number(c.cacheReadTokens || 0);
      const outp = Number(c.outputTokens || 0);
      const tot = Number(c.totalTokens ?? (inp + cw + cap + outp));
      const isSub = c.agentRole === 'subagent';

      totalCallsAll++;
      totalInpAll += inp;
      totalWriteAll += cw;
      totalCapAll += cap;
      totalOutAll += outp;
      totalTokAll += tot;
      if (isSub) {
        totalSubAll++;
        subOnlyTotals.callCount++;
        subOnlyTotals.inputTokens += inp;
        subOnlyTotals.cacheWriteTokens += cw;
        subOnlyTotals.cacheReadTokens += cap;
        subOnlyTotals.outputTokens += outp;
        subOnlyTotals.totalTokens += tot;
      } else {
        totalMainAll++;
        mainOnlyTotals.callCount++;
        mainOnlyTotals.inputTokens += inp;
        mainOnlyTotals.cacheWriteTokens += cw;
        mainOnlyTotals.cacheReadTokens += cap;
        mainOnlyTotals.outputTokens += outp;
        mainOnlyTotals.totalTokens += tot;
      }

      let acc = modelAccMap.get(attrKey);
      if (!acc) {
        acc = {
          modelKey: attrKey,
          modelLabel: attrLabel,
          isOrchestrator,
          isUnknown,
          rawModelId: rawUnknownId,
          callCount: 0,
          mainCallCount: 0,
          subagentCallCount: 0,
          inputTokens: 0,
          cacheWriteTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          variantsMap: new Map()
        };
        modelAccMap.set(attrKey, acc);
      }
      acc.callCount++;
      if (isSub) acc.subagentCallCount++;
      else acc.mainCallCount++;
      acc.inputTokens += inp;
      acc.cacheWriteTokens += cw;
      acc.cacheReadTokens += cap;
      acc.outputTokens += outp;
      acc.totalTokens += tot;

      let vAcc = acc.variantsMap.get(attrVarKey);
      if (!vAcc) {
        vAcc = {
          variantKey: attrVarKey,
          variantLabel: attrVarLabel,
          callCount: 0,
          inputTokens: 0,
          cacheWriteTokens: 0,
          cacheReadTokens: 0,
          outputTokens: 0,
          totalTokens: 0
        };
        acc.variantsMap.set(attrVarKey, vAcc);
      }
      vAcc.callCount++;
      vAcc.inputTokens += inp;
      vAcc.cacheWriteTokens += cw;
      vAcc.cacheReadTokens += cap;
      vAcc.outputTokens += outp;
      vAcc.totalTokens += tot;
    }

    const modelBreakdown = Array.from(modelAccMap.values())
      .map(m => ({
        modelKey: m.modelKey,
        modelLabel: m.modelLabel,
        isOrchestrator: m.isOrchestrator,
        isUnknown: m.isUnknown,
        ...(m.rawModelId ? { rawModelId: m.rawModelId } : {}),
        callCount: m.callCount,
        mainCallCount: m.mainCallCount,
        subagentCallCount: m.subagentCallCount,
        inputTokens: m.inputTokens,
        cacheWriteTokens: m.cacheWriteTokens,
        cacheReadTokens: m.cacheReadTokens,
        outputTokens: m.outputTokens,
        totalTokens: m.totalTokens,
        pct: totalTokAll > 0 ? Number(((m.totalTokens / totalTokAll) * 100).toFixed(1)) : 0,
        variants: Array.from(m.variantsMap.values()).sort((a, b) => (b.totalTokens - a.totalTokens) || (b.callCount - a.callCount))
      }))
      .sort((a, b) => {
        if (a.isUnknown !== b.isUnknown) return a.isUnknown ? 1 : -1;
        if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens;
        if (b.callCount !== a.callCount) return b.callCount - a.callCount;
        return String(a.modelKey).localeCompare(String(b.modelKey));
      });

    // 1.5. 按主会话步序计算逐步上下文增量 (deltaFromPrevStep) 与最大单步跃升
    let prevMainCtxTok = null;
    let initialContextTokens = null;
    let latestContextTokens = null;
    let maxJumpCall = null;
    let maxJumpDeltaTokens = null;
    for (const c of allCalls) {
      if (c.agentRole === 'subagent') {
        c.contextWindowTokens = c.hasInputCacheFields ? ((c.inputTokens || 0) + (c.cacheWriteTokens || 0) + (c.cacheReadTokens || 0)) : null;
        c.deltaFromPrevStep = null;
        continue;
      }
      const ctxTok = c.hasInputCacheFields ? ((c.inputTokens || 0) + (c.cacheWriteTokens || 0) + (c.cacheReadTokens || 0)) : null;
      c.contextWindowTokens = ctxTok;
      if (ctxTok !== null) {
        if (initialContextTokens === null) initialContextTokens = ctxTok;
        latestContextTokens = ctxTok;
        if (prevMainCtxTok !== null) {
          const delta = ctxTok - prevMainCtxTok;
          c.deltaFromPrevStep = delta;
          if (delta > 0 && (maxJumpDeltaTokens === null || delta > maxJumpDeltaTokens)) {
            maxJumpDeltaTokens = delta;
            maxJumpCall = c;
          }
        } else {
          c.deltaFromPrevStep = null;
        }
        prevMainCtxTok = ctxTok;
      } else {
        c.deltaFromPrevStep = null;
      }
    }
    if (maxJumpCall) maxJumpCall.isMaxContextJump = true;

    // 2. 构建规范化用户轮次边界（按 stepIndex 升序）
    const sortedTurns = (Array.isArray(turnMarkers) ? turnMarkers : [])
      .filter(t => t && (Number.isInteger(Number(t.stepIndex)) || t.timestamp || t.created_at))
      .map((t, idx) => {
        const stepIdx = Number.isInteger(Number(t.stepIndex)) ? Number(t.stepIndex) : null;
        const ts = Number(t.timestamp) || (t.created_at ? Date.parse(t.created_at) : NaN);
        return {
          turnIndex: idx + 1,
          stepIndex: stepIdx,
          timestamp: Number.isFinite(ts) && ts > 0 ? ts : null,
          created_at: t.created_at || null,
          source: t.source || 'USER_EXPLICIT',
          preview: t.preview ? sanitizeTurnPreviewText(t.preview, 120) : ''
        };
      })
      .sort((a, b) => {
        if (a.stepIndex !== null && b.stepIndex !== null && a.stepIndex !== b.stepIndex) {
          return a.stepIndex - b.stepIndex;
        }
        return (a.timestamp || 0) - (b.timestamp || 0);
      })
      .map((t, idx) => ({ ...t, turnIndex: idx + 1 }));

    const buckets = sortedTurns.map(t => ({
      ...t,
      calls: [],
      isImplicitInitial: false
    }));
    const preTurnCalls = [];
    const unlinkedSubagentCalls = [];

    const findTurnByStep = (stepIdx) => {
      if (stepIdx === null || stepIdx === undefined || !buckets.length) return -1;
      let matchedIdx = -1;
      for (let i = 0; i < buckets.length; i++) {
        if (buckets[i].stepIndex !== null && buckets[i].stepIndex <= stepIdx) {
          matchedIdx = i;
        }
      }
      return matchedIdx;
    };

    const findTurnByTimestamp = (ts) => {
      if (!ts || !buckets.length) return -1;
      let matchedIdx = -1;
      for (let i = 0; i < buckets.length; i++) {
        if (buckets[i].timestamp && buckets[i].timestamp <= ts + 2000) {
          matchedIdx = i;
        }
      }
      return matchedIdx;
    };

    for (const c of allCalls) {
      if (c.agentRole === 'subagent') {
        if (c.parentStepIndex !== null && c.parentStepIndex !== undefined) {
          const tIdx = findTurnByStep(c.parentStepIndex);
          if (tIdx >= 0) {
            buckets[tIdx].calls.push(c);
            continue;
          }
        }
        unlinkedSubagentCalls.push(c);
        continue;
      }

      // 主代理调用：严格优先按 stepIndex 定位轮次
      let targetIdx = -1;
      if (c.stepIndex !== null && (!cascadeId || !c.cascadeId || String(c.cascadeId).toLowerCase() === String(cascadeId).toLowerCase())) {
        targetIdx = findTurnByStep(c.stepIndex);
      } else if (c.timestamp && !c.dateIsProvisional) {
        targetIdx = findTurnByTimestamp(c.timestamp);
      }
      if (targetIdx >= 0) {
        buckets[targetIdx].calls.push(c);
      } else {
        preTurnCalls.push(c);
      }
    }

    const finalizeTurnBucket = (b) => {
      const cacheSummary = summarizeCacheReadStats(b.calls);
      let mainCallCount = 0;
      let subagentCallCount = 0;
      let errorCount = 0;
      let totalTokens = 0;
      let hasTotalTokens = false;
      let latestTimestamp = b.timestamp || null;
      let lastContextTokens = null;
      let peakContextTokens = null;
      for (const c of b.calls) {
        if (c.agentRole === 'subagent') subagentCallCount++;
        else {
          mainCallCount++;
          if (c.contextWindowTokens !== null && c.contextWindowTokens !== undefined) {
            lastContextTokens = c.contextWindowTokens;
            if (peakContextTokens === null || c.contextWindowTokens > peakContextTokens) {
              peakContextTokens = c.contextWindowTokens;
            }
          }
        }
        if (c.outcomeStatus && c.outcomeStatus !== 'success' && c.outcomeStatus !== 'streaming') {
          errorCount++;
        }
        if (c.totalTokens !== null && c.totalTokens !== undefined) {
          totalTokens += c.totalTokens;
          hasTotalTokens = true;
        }
        if (c.timestamp && (!latestTimestamp || c.timestamp > latestTimestamp)) {
          latestTimestamp = c.timestamp;
        }
      }
      return {
        turnIndex: b.turnIndex,
        stepIndex: b.stepIndex,
        timestamp: b.timestamp,
        created_at: b.created_at,
        latestTimestamp,
        preview: b.preview || '',
        isImplicitInitial: Boolean(b.isImplicitInitial),
        callCount: b.calls.length,
        mainCallCount,
        subagentCallCount,
        errorCount,
        inputTokens: cacheSummary.evaluatedRequestCount > 0 ? cacheSummary.totalUncachedInput : null,
        cacheReadTokens: cacheSummary.evaluatedRequestCount > 0 ? cacheSummary.totalCacheRead : null,
        totalInputTokens: cacheSummary.evaluatedRequestCount > 0 ? cacheSummary.totalInput : null,
        outputTokens: b.calls.some(c => c.outputTokens !== null) ? cacheSummary.totalOutput : null,
        totalTokens: hasTotalTokens ? totalTokens : null,
        lastContextTokens,
        peakContextTokens,
        deltaFromPrevTurn: null,
        cacheReadRatio: cacheSummary.cacheReadRatio,
        cacheReadPct: cacheSummary.cacheReadPct,
        cacheStatus: cacheSummary.cacheStatus,
        calls: b.calls
      };
    };

    const resultTurns = [];
    if (preTurnCalls.length > 0) {
      resultTurns.push(finalizeTurnBucket({
        turnIndex: 0,
        stepIndex: 0,
        timestamp: preTurnCalls[0]?.timestamp || null,
        created_at: preTurnCalls[0]?.created_at || null,
        preview: '',
        isImplicitInitial: true,
        calls: preTurnCalls
      }));
    }
    for (const b of buckets) {
      resultTurns.push(finalizeTurnBucket(b));
    }

    // 计算逐轮上下文净变化 deltaFromPrevTurn
    let prevTurnCtxTok = null;
    for (const t of resultTurns) {
      if (t.lastContextTokens !== null && t.lastContextTokens !== undefined) {
        if (prevTurnCtxTok !== null) {
          t.deltaFromPrevTurn = t.lastContextTokens - prevTurnCtxTok;
        }
        prevTurnCtxTok = t.lastContextTokens;
      }
    }

    const contextDeltaSummary = {
      initialContextTokens,
      latestContextTokens,
      netDeltaTokens: (initialContextTokens !== null && latestContextTokens !== null)
        ? (latestContextTokens - initialContextTokens)
        : null,
      maxJumpCallId: maxJumpCall ? maxJumpCall.callId : null,
      maxJumpStepIndex: maxJumpCall ? (maxJumpCall.stepIndex ?? null) : null,
      maxJumpDeltaTokens: maxJumpDeltaTokens !== null ? maxJumpDeltaTokens : null
    };

    // 汇总会话耗时各阶段 (TTFT 等待 / 流式输出 / 工具执行估算)
    let totalTtftSec = 0;
    let ttftCount = 0;
    let totalStreamingSec = 0;
    let streamingCount = 0;
    let totalCallDurationSec = 0;
    let durationCount = 0;
    for (const c of allCalls) {
      if (c.ttftSec !== null && c.ttftSec !== undefined && Number.isFinite(Number(c.ttftSec)) && Number(c.ttftSec) >= 0) {
        totalTtftSec += Number(c.ttftSec);
        ttftCount++;
      }
      if (c.streamingSec !== null && c.streamingSec !== undefined && Number.isFinite(Number(c.streamingSec)) && Number(c.streamingSec) >= 0) {
        totalStreamingSec += Number(c.streamingSec);
        streamingCount++;
      }
      if (c.durationSec !== null && c.durationSec !== undefined && Number.isFinite(Number(c.durationSec)) && Number(c.durationSec) >= 0) {
        totalCallDurationSec += Number(c.durationSec);
        durationCount++;
      }
    }
    let totalToolExecSec = 0;
    let toolExecCount = 0;
    let toolExecEstimated = false;
    const explicitToolEvents = Array.isArray(options.toolExecEvents) ? options.toolExecEvents : [];
    for (const te of explicitToolEvents) {
      toolExecCount++;
      if (te && te.durationSec != null && Number.isFinite(Number(te.durationSec)) && Number(te.durationSec) > 0) {
        totalToolExecSec += Number(te.durationSec);
      }
    }
    if (totalToolExecSec <= 0) {
      // 无显式工具耗时时，仅在同一轮连续主会话调用间隙估算 (0.05s ~ 180s)
      for (const t of resultTurns) {
        const turnMainCalls = (t.calls || []).filter(c => c.agentRole !== 'subagent' && c.timestamp);
        for (let ci = 1; ci < turnMainCalls.length; ci++) {
          const prevC = turnMainCalls[ci - 1];
          const curC = turnMainCalls[ci];
          const wallGapSec = (curC.timestamp - prevC.timestamp) / 1000;
          const curCallDur = curC.durationSec ?? ((curC.ttftSec || 0) + (curC.streamingSec || 0));
          const toolGap = wallGapSec - curCallDur;
          if (toolGap >= 0.05 && toolGap <= 180) {
            totalToolExecSec += toolGap;
            toolExecEstimated = true;
          }
        }
      }
    }
    const activeWallSec = Number((totalTtftSec + totalStreamingSec + totalToolExecSec).toFixed(2));
    const callIntervals = [];
    let missingDurationCount = 0;
    for (const c of allCalls) {
      const ts = Number(c.timestamp);
      const dur = Number(c.durationSec ?? ((Number(c.ttftSec) || 0) + (Number(c.streamingSec) || 0)));
      if (!Number.isFinite(dur) || dur <= 0) {
        missingDurationCount++;
      } else if (Number.isFinite(ts) && ts > 0) {
        const endMs = ts;
        const startMs = Math.max(0, ts - Math.round(dur * 1000));
        if (endMs > startMs) callIntervals.push([startMs, endMs]);
      }
    }
    const mergedCallWallSec = callIntervals.length ? Number(mergeTimeIntervals(callIntervals).toFixed(2)) : 0;
    const wallClockActiveSec = mergedCallWallSec > 0
      ? Number(Math.max(mergedCallWallSec, activeWallSec > totalCallDurationSec ? (mergedCallWallSec + totalToolExecSec) : mergedCallWallSec).toFixed(2))
      : activeWallSec;
    const cumulativeTaskSec = Number((totalCallDurationSec > 0 ? (totalCallDurationSec + totalToolExecSec) : activeWallSec).toFixed(2));
    const timingSummary = {
      totalTtftSec: Number(totalTtftSec.toFixed(2)),
      ttftCount,
      totalStreamingSec: Number(totalStreamingSec.toFixed(2)),
      streamingCount,
      totalCallDurationSec: Number(totalCallDurationSec.toFixed(2)),
      durationCount,
      totalToolExecSec: Number(totalToolExecSec.toFixed(2)),
      toolExecCount,
      toolExecEstimated,
      activeWallSec,
      wallClockActiveSec,
      cumulativeTaskSec,
      concurrencySavedSec: Number(Math.max(0, cumulativeTaskSec - wallClockActiveSec).toFixed(2)),
      hasConcurrentCalls: cumulativeTaskSec > wallClockActiveSec + 0.05 && subagentsListCountHint(allCalls),
      hasIndependentThinkingTimestamps: false,
      sampleCount: allCalls.length,
      isShortSample: allCalls.length < 3,
      missingDurationCount,
      ttftPct: activeWallSec > 0 ? Math.round((totalTtftSec / activeWallSec) * 1000) / 10 : 0,
      streamingPct: activeWallSec > 0 ? Math.round((totalStreamingSec / activeWallSec) * 1000) / 10 : 0,
      toolExecPct: activeWallSec > 0 ? Math.round((totalToolExecSec / activeWallSec) * 1000) / 10 : 0
    };
    function subagentsListCountHint(list) {
      return Array.isArray(list) && list.some(x => x && x.agentRole === 'subagent');
    }

    // 汇总主子 Agent 家族 · 按去重后的 allCalls 计算，主代理与子代理严格分离、绝不重复计入
    const sessionBudgetHint = Number(options.budgetTokens) > 0 ? Number(options.budgetTokens) : null;
    const initAgentStats = (meta = {}) => ({
      ...meta,
      callCount: 0,
      stepIndices: new Set(),
      inputTokens: 0,
      cacheWriteTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      streamingSec: 0,
      totalDurationSec: 0,
      costUSD: 0,
      latestContextTokens: 0,
      latestTimestamp: 0,
      hasError: false,
      hasRunning: false,
      modelsSet: new Set(),
      modelStatsMap: new Map()
    });
    const finalizeAgentStats = (acc) => {
      const inp = Number(acc.inputTokens || 0) + acc.cacheWriteTokens;
      const cap = Number(acc.cacheReadTokens || 0);
      const outp = Number(acc.outputTokens || 0);
      const tok = Math.max(1, inp + cap + outp);
      const ctxUsed = Number(acc.latestContextTokens || 0);
      const ctxPct = (sessionBudgetHint && ctxUsed > 0) ? Math.min(100, Number(((ctxUsed / sessionBudgetHint) * 100).toFixed(1))) : null;
      return {
        ...acc,
        modelLabel: Array.from(acc.modelsSet)[0] || '',
        models: Array.from(acc.modelsSet),
        modelBreakdown: Array.from(acc.modelStatsMap.values()).map(m => ({
          ...m,
          streamingSec: Number(m.streamingSec.toFixed(2))
        })),
        streamingSec: Number(acc.streamingSec.toFixed(2)),
        durationSec: Number(acc.totalDurationSec.toFixed(2)),
        costUSD: Number(acc.costUSD.toFixed(4)),
        stepCount: acc.stepIndices.size || acc.callCount,
        contextUsedTokens: ctxUsed,
        contextBudgetTokens: sessionBudgetHint,
        contextPct: ctxPct,
        status: acc.hasRunning ? 'running' : (acc.hasError ? 'failed' : 'completed'),
        compositionRatios: {
          inputPct: Math.round((inp / tok) * 1000) / 10,
          cachePct: Math.round((cap / tok) * 1000) / 10,
          outputPct: Math.round((outp / tok) * 1000) / 10
        },
        stepIndices: undefined,
        modelsSet: undefined,
        modelStatsMap: undefined
      };
    };
    const mainAcc = initAgentStats({ role: 'main', agentId: cascadeId || 'main' });
    const subAccMap = new Map();
    let unlinkedTotalTokens = 0;
    const unlinkedSet = new Set(unlinkedSubagentCalls);
    for (const c of allCalls) {
      const mName = c.attributedModelLabel || c.modelLabel || c.modelExactId || c.modelRaw || (c.isModelUnknown ? '未知模型' : '');
      const addInto = (acc) => {
        acc.callCount++;
        if (c.stepIndex != null) acc.stepIndices.add(Number(c.stepIndex));
        acc.inputTokens += Number(c.inputTokens || 0);
        acc.cacheWriteTokens += Number(c.cacheWriteTokens || 0);
        acc.cacheReadTokens += Number(c.cacheReadTokens || 0);
        acc.outputTokens += Number(c.outputTokens || 0);
        acc.totalTokens += Number(c.totalTokens || 0);
        acc.streamingSec += Number(c.streamingSec || 0);
        const dur = Number(c.durationSec ?? ((Number(c.ttftSec) || 0) + (Number(c.streamingSec) || 0)));
        if (Number.isFinite(dur) && dur > 0) acc.totalDurationSec += dur;
        if (!isFailedOrCanceledCall(c)) {
          const priced = calculateRequestApiCost(c);
          if (priced?.isPriced) acc.costUSD += Number(priced.costUSD || 0);
        }
        const tsNum = Number(c.timestamp || 0);
        const ctxTok = Number(c.contextWindowTokens ?? ((Number(c.inputTokens) || 0) + (Number(c.cacheReadTokens) || 0)));
        if (ctxTok > 0 && tsNum >= acc.latestTimestamp) {
          acc.latestTimestamp = tsNum;
          acc.latestContextTokens = ctxTok;
        } else if (ctxTok > 0 && acc.latestContextTokens === 0) {
          acc.latestContextTokens = ctxTok;
        }
        if (c.status === 'streaming') acc.hasRunning = true;
        if (c.error || c.outcomeStatus === 'failed') acc.hasError = true;
        if (mName) {
          acc.modelsSet.add(mName);
          let ms = acc.modelStatsMap.get(mName);
          if (!ms) {
            ms = { modelLabel: mName, callCount: 0, inputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 0, totalTokens: 0, streamingSec: 0 };
            acc.modelStatsMap.set(mName, ms);
          }
          ms.callCount++;
          ms.inputTokens += Number(c.inputTokens || 0);
          ms.cacheWriteTokens += Number(c.cacheWriteTokens || 0);
          ms.cacheReadTokens += Number(c.cacheReadTokens || 0);
          ms.outputTokens += Number(c.outputTokens || 0);
          ms.totalTokens += Number(c.totalTokens || 0);
          ms.streamingSec += Number(c.streamingSec || 0);
        }
      };
      if (c.agentRole !== 'subagent') {
        addInto(mainAcc);
      } else if (unlinkedSet.has(c)) {
        unlinkedTotalTokens += Number(c.totalTokens || 0);
      } else {
        const subKey = String(c.cascadeId || `${c.subagentType || 'sub'}:${c.subagentRole || ''}:${c.parentStepIndex ?? 'na'}`);
        let sAcc = subAccMap.get(subKey);
        if (!sAcc) {
          sAcc = initAgentStats({
            childCid: c.cascadeId || subKey,
            role: c.subagentRole || '',
            type: c.subagentType || '',
            parentStepIndex: c.parentStepIndex ?? null,
            confidence: c.attributionConfidence || 'unknown'
          });
          subAccMap.set(subKey, sAcc);
        }
        addInto(sAcc);
      }
    }
    const subagentsList = Array.from(subAccMap.values()).map(finalizeAgentStats);
    const mainAgentFinal = finalizeAgentStats(mainAcc);
    const fleetCombinedTotalTokens = allCalls.reduce((sum, c) => sum + Number(c.totalTokens || 0), 0);
    const subagentsSum = subagentsList.reduce((sum, s) => sum + s.totalTokens, 0);

    // 按步骤与时间合并主子协作时间线，直观还原代理派生与交接节点
    const rawTaskEvents = Array.isArray(options.taskEvents) ? options.taskEvents : [];
    const collabEvents = [];
    const interactionReceipts = [];
    const rawReceipts = Array.isArray(options.subagentReceipts) ? options.subagentReceipts : [];
    for (const c of allCalls) {
      const isSub = c.agentRole === 'subagent';
      const subName = isSub ? (c.subagentRole || c.subagentType || 'subagent') : 'main';
      collabEvents.push({
        stepIndex: c.stepIndex ?? null,
        timestamp: c.timestamp ?? null,
        kind: isSub ? 'subagent_call' : 'main_call',
        role: subName,
        agentId: isSub ? (c.cascadeId || subName) : (cascadeId || 'main'),
        modelLabel: c.modelLabel || c.modelExactId || c.modelRaw || '',
        subagentType: c.subagentType || '',
        parentStepIndex: c.parentStepIndex ?? null,
        callId: c.callId || null,
        totalTokens: Number(c.totalTokens || 0),
        durationSec: c.durationSec ?? null,
        status: c.status === 'streaming' ? 'running' : ((c.error || c.outcomeStatus === 'failed') ? 'failed' : 'completed'),
        detail: isSub
          ? `子代理${c.subagentType ? ` ${c.subagentType}` : ''} 响应 · ${Number(c.totalTokens || 0)} tok`
          : `主代理调用 · ${Number(c.totalTokens || 0)} tok`
      });
    }
    for (const te of rawTaskEvents) {
      if (!te || typeof te !== 'object') continue;
      collabEvents.push({
        stepIndex: te.stepIndex ?? null,
        timestamp: te.timestamp ?? null,
        kind: 'task_event',
        role: te.role || te.toolName || 'task',
        agentId: te.role || te.subagentType || 'task',
        modelLabel: '',
        subagentType: te.subagentType || '',
        parentStepIndex: null,
        callId: null,
        totalTokens: 0,
        durationSec: te.durationSec ?? null,
        status: te.status || 'completed',
        detail: te.summary || `${te.toolName || 'task'}${te.action ? ` · ${te.action}` : ''}`
      });
      interactionReceipts.push({
        id: te.id || `rcpt-task-${interactionReceipts.length}`,
        stepIndex: te.stepIndex ?? null,
        timestamp: te.timestamp ?? null,
        fromAgent: 'main',
        toAgent: te.role || te.subagentType || te.toolName || 'subagent',
        kind: te.toolName || 'task',
        status: te.status || 'completed',
        summary: te.summary || `${te.toolName || 'task'} ${te.action || ''}`.trim(),
        detail: te.promptDetail || te.summary || ''
      });
    }
    for (const rr of rawReceipts) {
      if (!rr || typeof rr !== 'object') continue;
      interactionReceipts.push({
        id: rr.id || `rcpt-${interactionReceipts.length}`,
        stepIndex: rr.stepIndex ?? null,
        timestamp: rr.timestamp ?? null,
        fromAgent: rr.fromAgent || 'subagent',
        toAgent: rr.toAgent || 'main',
        kind: rr.kind || 'receipt',
        status: rr.status || 'completed',
        summary: rr.summary || '',
        detail: rr.detail || rr.summary || ''
      });
    }
    collabEvents.sort((a, b) => {
      const sa = Number.isInteger(a.stepIndex) ? a.stepIndex : Number.MAX_SAFE_INTEGER;
      const sb = Number.isInteger(b.stepIndex) ? b.stepIndex : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return Number(a.timestamp || 0) - Number(b.timestamp || 0);
    });
    interactionReceipts.sort((a, b) => {
      const sa = Number.isInteger(a.stepIndex) ? a.stepIndex : Number.MAX_SAFE_INTEGER;
      const sb = Number.isInteger(b.stepIndex) ? b.stepIndex : Number.MAX_SAFE_INTEGER;
      if (sa !== sb) return sa - sb;
      return Number(a.timestamp || 0) - Number(b.timestamp || 0);
    });

    const delegatedTasks = rawTaskEvents.map(te => ({
      id: te.id || `dt-${te.stepIndex ?? 'na'}`,
      role: te.role || '',
      type: te.subagentType || te.toolName || 'task',
      summary: te.summary || '',
      status: te.status === 'failed' ? 'failed' : (te.status === 'running' ? 'in_progress' : 'completed'),
      stepIndex: te.stepIndex ?? null,
      turnNumber: te.turnNumber ?? null,
      durationSec: te.durationSec ?? null
    }));
    for (const sub of subagentsList) {
      const alreadyHas = delegatedTasks.some(d => d.stepIndex != null && sub.parentStepIndex != null && Math.abs(d.stepIndex - sub.parentStepIndex) <= 1);
      if (!alreadyHas) {
        delegatedTasks.push({
          id: `dt-sub-${sub.childCid || delegatedTasks.length}`,
          role: sub.role || sub.type || 'subagent',
          type: sub.type || 'subagent',
          summary: `${sub.role || sub.type || '子代理'} · ${sub.callCount} 次调用 · ${sub.totalTokens} tok`,
          status: sub.status === 'running' ? 'in_progress' : (sub.status === 'failed' ? 'failed' : 'completed'),
          stepIndex: sub.parentStepIndex ?? null,
          turnNumber: null,
          durationSec: sub.durationSec ?? null,
          childCid: sub.childCid || null
        });
      }
    }

    const agentFleetSummary = {
      mainAgent: mainAgentFinal,
      subagents: subagentsList,
      unlinkedCount: unlinkedSubagentCalls.length,
      unlinkedTotalTokens,
      mainOnlyTotalTokens: mainAgentFinal.totalTokens,
      fleetCombinedTotalTokens,
      dedupVerified: (mainAgentFinal.totalTokens + subagentsSum + unlinkedTotalTokens) === fleetCombinedTotalTokens,
      collaborationTimeline: collabEvents.slice(0, 120),
      taskEvents: rawTaskEvents.slice(0, 80),
      delegatedTasks: delegatedTasks.slice(0, 100),
      interactionReceipts: interactionReceipts.slice(0, 150),
      hasTaskDependencyDag: false
    };

    let modelBreakdownSumTokens = 0;
    let modelBreakdownSumCalls = 0;
    let modelBreakdownSumWrite = 0;
    let modelBreakdownSumInput = 0;
    let modelBreakdownSumCache = 0;
    let modelBreakdownSumOutput = 0;
    for (const m of modelBreakdown) {
      modelBreakdownSumTokens += m.totalTokens;
      modelBreakdownSumCalls += m.callCount;
      modelBreakdownSumWrite += m.cacheWriteTokens;
      modelBreakdownSumInput += m.inputTokens;
      modelBreakdownSumCache += m.cacheReadTokens;
      modelBreakdownSumOutput += m.outputTokens;
    }
    const placedCalls = [
      ...resultTurns.flatMap(t => t.calls || []),
      ...unlinkedSubagentCalls
    ];
    let placedCallsSumTokens = 0;
    for (const c of placedCalls) {
      placedCallsSumTokens += Number(c.totalTokens ?? ((c.inputTokens || 0) + (c.cacheWriteTokens || 0) + (c.cacheReadTokens || 0) + (c.outputTokens || 0)));
    }
    const sessionTokenTotals = {
      callCount: totalCallsAll,
      mainCallCount: totalMainAll,
      subagentCallCount: totalSubAll,
      inputTokens: totalInpAll,
      cacheWriteTokens: totalWriteAll,
      cacheReadTokens: totalCapAll,
      outputTokens: totalOutAll,
      totalTokens: totalTokAll,
      mainOnly: mainOnlyTotals,
      subagentsOnly: subOnlyTotals,
      modelBreakdownSumTokens,
      modelBreakdownSumCalls,
      placedCallsCount: placedCalls.length,
      placedCallsSumTokens,
      isConsistent: (
        modelBreakdownSumTokens === totalTokAll &&
        modelBreakdownSumCalls === totalCallsAll &&
        modelBreakdownSumInput === totalInpAll &&
        modelBreakdownSumWrite === totalWriteAll &&
        totalInpAll + totalWriteAll + totalCapAll + totalOutAll === totalTokAll &&
        modelBreakdownSumCache === totalCapAll &&
        modelBreakdownSumOutput === totalOutAll &&
        placedCalls.length === totalCallsAll &&
        placedCallsSumTokens === totalTokAll
      )
    };

    const overallCacheSummary = summarizeCacheReadStats(allCalls);
    return {
      cascadeId,
      turns: resultTurns,
      unlinkedSubagentCalls,
      totalCalls: allCalls.length,
      mainCallsCount: totalMainAll,
      subagentCallsCount: totalSubAll,
      modelBreakdown,
      sessionTokenTotals,
      cacheSummary: overallCacheSummary,
      contextDeltaSummary,
      timingSummary,
      agentFleetSummary,
      latestCall: allCalls.length ? allCalls[allCalls.length - 1] : null
    };
  }

  /**
   * ELV-98: 基于规范化会话时间线构建上下文总量 / 增量 Δ 趋势序列，明确区分服务端真实用量与本地估算口径
   */
  function buildContextTrendSeries(timeline, options = {}) {
    const mode = options.mode === 'delta' ? 'delta' : 'total';
    const granularity = options.granularity === 'turn' ? 'turn' : 'step';
    const compressAll = Boolean(options.compressAll);
    const contextEvents = Array.isArray(options.contextChangeEvents) ? options.contextChangeEvents : [];
    const rawMax = Number(options.maxPoints);
    const maxPoints = Number.isFinite(rawMax) && rawMax > 0 ? Math.max(4, Math.min(200, Math.round(rawMax))) : 48;
    const turns = Array.isArray(timeline)
      ? timeline
      : (Array.isArray(timeline?.turns) ? timeline.turns : []);

    const rawPoints = [];
    if (granularity === 'turn') {
      let prevCtx = null;
      for (const t of turns) {
        if (!t || typeof t !== 'object') continue;
        const calls = Array.isArray(t.calls) ? t.calls : [];
        const validCalls = calls.filter(c => {
          if (!c || typeof c !== 'object') return false;
          if (c.contextWindowTokens != null) return true;
          const inp = Number(c.inputTokens) || 0;
          const cap = Number(c.cacheReadTokens) || 0;
          return c.hasInputCacheFields !== false && (c.inputTokens != null || c.cacheReadTokens != null || inp > 0 || cap > 0);
        });
        const lastCall = validCalls.length ? validCalls[validCalls.length - 1] : null;
        if (!lastCall && t.lastContextTokens == null) continue;
        const freshInput = lastCall ? Math.max(0, Number(lastCall.inputTokens) || 0) : Math.max(0, Number(t.lastContextTokens) || 0);
        const cacheRead = lastCall ? Math.max(0, Number(lastCall.cacheReadTokens) || 0) : 0;
        const totalCtx = t.lastContextTokens != null
          ? Math.max(0, Number(t.lastContextTokens) || 0)
          : (lastCall.contextWindowTokens != null ? Math.max(0, Number(lastCall.contextWindowTokens) || 0) : (freshInput + cacheRead));
        const hasTurnDelta = t.deltaFromPrevTurn !== undefined && t.deltaFromPrevTurn !== null && Number.isFinite(Number(t.deltaFromPrevTurn));
        const delta = hasTurnDelta ? Number(t.deltaFromPrevTurn) : (prevCtx !== null ? totalCtx - prevCtx : null);
        prevCtx = totalCtx;
        const isEst = Boolean(!lastCall || lastCall.usageEstimated === true || lastCall.hasInputCacheFields === false);
        const durSum = validCalls.reduce((s, c) => s + (Number(c.durationSec ?? ((Number(c.ttftSec) || 0) + (Number(c.streamingSec) || 0))) || 0), 0);
        rawPoints.push({
          origIndex: rawPoints.length,
          turnIndex: t.turnIndex ?? null,
          stepIndex: lastCall?.stepIndex ?? t.stepIndex ?? null,
          callId: lastCall?.callId ? String(lastCall.callId) : '',
          label: t.turnIndex != null ? `T${t.turnIndex}` : `#${rawPoints.length + 1}`,
          modelLabel: (lastCall?.attributedModelLabel || lastCall?.modelLabel || lastCall?.modelExactId || '') || '',
          agentRole: lastCall?.agentRole || 'main',
          timestamp: lastCall?.timestamp ?? t.timestamp ?? null,
          freshInputTokens: freshInput,
          cacheReadTokens: cacheRead,
          outputTokens: Number(t.outputTokens) || 0,
          totalContextTokens: totalCtx,
          deltaTokens: delta,
          durationSec: durSum > 0 ? Number(durSum.toFixed(2)) : (lastCall?.durationSec ?? null),
          ttftSec: lastCall?.ttftSec ?? null,
          streamingSec: lastCall?.streamingSec ?? null,
          eventFlags: [],
          callCount: calls.length,
          isMaxJump: false,
          isEstimated: isEst,
          sourceBasis: isEst ? 'local_estimate' : 'server_usage'
        });
      }
    } else {
      let prevCtx = null;
      for (const t of turns) {
        if (!t || typeof t !== 'object') continue;
        const calls = Array.isArray(t.calls) ? t.calls : [];
        for (const c of calls) {
          if (!c || typeof c !== 'object') continue;
          const freshInput = Math.max(0, Number(c.inputTokens) || 0);
          const cacheRead = Math.max(0, Number(c.cacheReadTokens) || 0);
          const hasIC = c.hasInputCacheFields !== false && (c.inputTokens != null || c.cacheReadTokens != null || c.contextWindowTokens != null);
          if (c.contextWindowTokens == null && !hasIC && freshInput === 0 && cacheRead === 0) continue;
          const totalCtx = c.contextWindowTokens != null
            ? Math.max(0, Number(c.contextWindowTokens) || 0)
            : (freshInput + cacheRead);
          const hasStepDelta = c.deltaFromPrevStep !== undefined && c.deltaFromPrevStep !== null && Number.isFinite(Number(c.deltaFromPrevStep));
          const delta = hasStepDelta ? Number(c.deltaFromPrevStep) : (prevCtx !== null ? totalCtx - prevCtx : null);
          prevCtx = totalCtx;
          const isEst = Boolean(c.usageEstimated === true || c.hasInputCacheFields === false);
          const cDur = c.durationSec ?? ((c.ttftSec != null || c.streamingSec != null) ? Number(((Number(c.ttftSec) || 0) + (Number(c.streamingSec) || 0)).toFixed(2)) : null);
          rawPoints.push({
            origIndex: rawPoints.length,
            turnIndex: t.turnIndex ?? null,
            stepIndex: c.stepIndex ?? null,
            callId: c.callId ? String(c.callId) : '',
            label: c.stepIndex != null ? `S${c.stepIndex}` : `#${rawPoints.length + 1}`,
            modelLabel: (c.attributedModelLabel || c.modelLabel || c.modelExactId || '') || '',
            agentRole: c.agentRole || 'main',
            timestamp: c.timestamp ?? null,
            freshInputTokens: freshInput,
            cacheReadTokens: cacheRead,
            outputTokens: Number(c.outputTokens) || 0,
            totalContextTokens: totalCtx,
            deltaTokens: delta,
            durationSec: cDur,
            ttftSec: c.ttftSec ?? null,
            streamingSec: c.streamingSec ?? null,
            eventFlags: [],
            callCount: 1,
            isMaxJump: Boolean(c.isMaxContextJump),
            isEstimated: isEst,
            sourceBasis: isEst ? 'local_estimate' : 'server_usage'
          });
        }
      }
    }

    if (contextEvents.length && rawPoints.length) {
      for (const ev of contextEvents) {
        if (!ev || !ev.type) continue;
        let targetPt = null;
        if (ev.callId) targetPt = rawPoints.find(p => p.callId && p.callId === ev.callId);
        if (!targetPt && ev.stepIndex != null && Number(ev.stepIndex) >= 0) {
          targetPt = rawPoints.find(p => p.stepIndex === Number(ev.stepIndex))
            || rawPoints.find(p => p.stepIndex != null && p.stepIndex >= Number(ev.stepIndex))
            || rawPoints[rawPoints.length - 1];
        }
        if (!targetPt && ev.turnIndex != null) {
          targetPt = rawPoints.find(p => p.turnIndex === Number(ev.turnIndex));
        }
        if (targetPt && !targetPt.eventFlags.includes(ev.type)) {
          targetPt.eventFlags.push(ev.type);
        }
      }
    }

    const fallbackEst = Number(options.fallbackEstimateTokens);
    if (rawPoints.length === 0 && Number.isFinite(fallbackEst) && fallbackEst > 0) {
      const estRounded = Math.round(fallbackEst);
      rawPoints.push({
        origIndex: 0,
        turnIndex: null,
        stepIndex: null,
        callId: '',
        label: 'Est',
        modelLabel: options.fallbackModelLabel ? String(options.fallbackModelLabel) : '',
        agentRole: 'main',
        timestamp: null,
        freshInputTokens: estRounded,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalContextTokens: estRounded,
        deltaTokens: null,
        durationSec: null,
        ttftSec: null,
        streamingSec: null,
        eventFlags: [],
        callCount: 0,
        isMaxJump: false,
        isEstimated: true,
        sourceBasis: 'local_estimate'
      });
    }

    const totalPoints = rawPoints.length;
    let sliced = rawPoints;
    let truncatedCount = 0;
    if (totalPoints > maxPoints) {
      if (compressAll) {
        // 全会话全景压缩带：均匀保留首点、末点、事件标旗点及各桶极值点，呈现完整脉络与压缩谷底
        const keptIdx = new Set([0, totalPoints - 1]);
        const bucketCount = Math.max(4, maxPoints - 2);
        const step = (totalPoints - 2) / bucketCount;
        for (let b = 0; b < bucketCount; b++) {
          const bStart = 1 + Math.floor(b * step);
          const bEnd = Math.min(totalPoints - 2, Math.floor((b + 1) * step));
          if (bStart > bEnd) continue;
          let bestIdx = bStart;
          for (let i = bStart; i <= bEnd; i++) {
            const p = rawPoints[i];
            if ((p.eventFlags && p.eventFlags.length) || p.isMaxJump || p.totalContextTokens > rawPoints[bestIdx].totalContextTokens) {
              bestIdx = i;
              if (p.eventFlags && p.eventFlags.length) break;
            }
          }
          keptIdx.add(bestIdx);
        }
        sliced = Array.from(keptIdx).sort((a, b) => a - b).map(i => rawPoints[i]);
        truncatedCount = 0;
      } else {
        truncatedCount = totalPoints - maxPoints;
        sliced = rawPoints.slice(totalPoints - maxPoints);
      }
    }
    const points = sliced.map((p, idx) => ({ ...p, index: idx }));

    let maxTotalTokens = 0;
    let maxAbsDeltaTokens = 0;
    let maxJumpIdx = -1;
    let maxJumpVal = 0;
    let serverCount = 0;
    let estCount = 0;
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      if (pt.totalContextTokens > maxTotalTokens) maxTotalTokens = pt.totalContextTokens;
      if (pt.deltaTokens != null && Number.isFinite(pt.deltaTokens)) {
        const absD = Math.abs(pt.deltaTokens);
        if (absD > maxAbsDeltaTokens) maxAbsDeltaTokens = absD;
        if (pt.deltaTokens > maxJumpVal) {
          maxJumpVal = pt.deltaTokens;
          maxJumpIdx = i;
        }
      }
      if (pt.isEstimated) estCount++;
      else serverCount++;
    }
    const existingJumpIdx = points.findIndex(p => p.isMaxJump);
    const finalJumpIdx = existingJumpIdx >= 0 ? existingJumpIdx : maxJumpIdx;
    for (let i = 0; i < points.length; i++) {
      points[i].isMaxJump = (i === finalJumpIdx && points[i].deltaTokens != null && points[i].deltaTokens > 0);
    }

    let basis = 'empty';
    if (points.length > 0) {
      basis = (serverCount > 0 && estCount > 0) ? 'mixed' : (estCount > 0 ? 'local_estimate' : 'server_usage');
    }
    const latestContextTokens = points.length ? points[points.length - 1].totalContextTokens : null;
    const netDeltaTokens = points.length >= 2
      ? (points[points.length - 1].totalContextTokens - points[0].totalContextTokens)
      : (timeline?.contextDeltaSummary?.netDeltaTokens ?? null);

    return {
      ok: true,
      mode,
      granularity,
      basis,
      basisReason: points.length === 0 ? 'no_data' : basis,
      points,
      totalPoints,
      truncatedCount,
      maxTotalTokens,
      maxAbsDeltaTokens,
      maxJumpIndex: finalJumpIdx,
      latestContextTokens,
      netDeltaTokens
    };
  }

  /**
   * 评估桌面会话实时运行状态：
   * - 兼容既有 4 态 state (idle / running / slow / error)
   * - 细分阶段 phase：waiting_first_token / streaming / tool_running / waiting_approval / suspected_stall（以及 idle / compacting / retrying / reconnecting / error）
   * - 疑似卡死守卫：等待首 Token >= 90s 或流空闲 >= 60s 仅给出温和提示与脱敏诊断建议，绝不自动重试、不强杀、不切模型 (autoAction: 'none')
   */
  function evaluateSessionRuntimeStatus(input = {}, langArg = null) {
    const src = (input && typeof input === 'object') ? input : {};
    const lang = langArg || src.lang || 'zh-CN';
    const isEn = lang === 'en';
    const isTw = lang === 'zh-TW';
    const pick = (zh, tw, en) => (isEn ? en : (isTw ? tw : zh));

    const isOffline = Boolean(src.isOffline);
    const isUserCanceled = Boolean(src.isUserCanceled);
    const lastError = src.lastError ? String(src.lastError).trim() : '';
    const disconnectedSec = Math.max(0, Number(src.disconnectedSec || 0) || 0);
    const isCompacting = Boolean(src.isCompacting);
    const compactCrossModel = Boolean(src.compactCrossModel);
    const retryAttempt = Math.max(0, Number(src.retryAttempt || 0) || 0);
    const retryCountdownSec = Math.max(0, Number(src.retryCountdownSec || 0) || 0);

    const turnTiming = (src.turnTiming && typeof src.turnTiming === 'object') ? src.turnTiming : null;
    const cascadeStatus = typeof src.cascadeStatus === 'string' ? src.cascadeStatus.trim() : '';
    const explicitPhase = typeof src.phase === 'string' ? src.phase.trim().toLowerCase() : '';

    const rawFirstTokenWait = src.firstTokenWaitSec ?? src.waitingFirstTokenSec ?? src.waitSec ?? turnTiming?.inFlightTtftSec;
    const firstTokenWaitSec = (rawFirstTokenWait !== undefined && rawFirstTokenWait !== null && Number.isFinite(Number(rawFirstTokenWait)))
      ? Math.max(0, Number(rawFirstTokenWait))
      : 0;
    const rawStreamIdle = src.streamIdleSec;
    const streamIdleSec = (rawStreamIdle !== undefined && rawStreamIdle !== null && Number.isFinite(Number(rawStreamIdle)))
      ? Math.max(0, Number(rawStreamIdle))
      : null;
    const rawStreamElapsed = src.streamElapsedSec ?? src.streamingSec;
    const streamElapsedSec = (rawStreamElapsed !== undefined && rawStreamElapsed !== null && Number.isFinite(Number(rawStreamElapsed)))
      ? Math.max(0, Number(rawStreamElapsed))
      : null;
    const rawToolElapsed = src.toolElapsedSec ?? turnTiming?.activeToolElapsedSec;
    const toolElapsedSec = (rawToolElapsed !== undefined && rawToolElapsed !== null && Number.isFinite(Number(rawToolElapsed)))
      ? Math.max(0, Number(rawToolElapsed))
      : null;
    const rawApprovalWait = src.approvalWaitSec ?? turnTiming?.approvalWaitSec;
    const approvalWaitSec = (rawApprovalWait !== undefined && rawApprovalWait !== null && Number.isFinite(Number(rawApprovalWait)))
      ? Math.max(0, Number(rawApprovalWait))
      : null;

    const firstTokenStallSec = (Number.isFinite(Number(src.firstTokenStallThresholdSec)) && Number(src.firstTokenStallThresholdSec) > 0)
      ? Number(src.firstTokenStallThresholdSec)
      : RUNTIME_STALL_THRESHOLDS.firstTokenSec;
    const streamIdleStallSec = (Number.isFinite(Number(src.streamIdleStallThresholdSec)) && Number(src.streamIdleStallThresholdSec) > 0)
      ? Number(src.streamIdleStallThresholdSec)
      : RUNTIME_STALL_THRESHOLDS.streamIdleSec;

    const isWaitingApproval = Boolean(
      src.isWaitingApproval
      || src.waitingApproval
      || explicitPhase === 'waiting_approval'
      || turnTiming?.isWaitingApproval
      || /WAITING_FOR_USER|WAITING_APPROVAL|AWAITING_APPROVAL|PENDING_APPROVAL/i.test(cascadeStatus)
    );
    const isToolRunning = Boolean(
      src.isToolRunning
      || src.toolRunning
      || explicitPhase === 'tool_running'
      || (turnTiming && turnTiming.activeToolStartMs != null && turnTiming.isRunning)
    );
    const isStreaming = Boolean(
      src.isStreaming
      || src.hasFirstToken
      || explicitPhase === 'streaming'
    );
    const isWaitingFirstToken = Boolean(
      src.isWaitingFirstToken
      || explicitPhase === 'waiting_first_token'
      || (!isStreaming && !isToolRunning && !isWaitingApproval && (Boolean(src.isGenerating) || Boolean(turnTiming?.isRunning && turnTiming?.inFlightTtftSec != null)))
    );

    const rawToolName = String(src.activeToolName || src.toolName || turnTiming?.activeToolName || '').trim();
    const cleanToolName = rawToolName
      ? rawToolName.replace(/[^\w.:/-]/g, '').slice(0, 40)
      : '';

    const makeResult = (fields) => ({
      state: 'idle',
      phase: 'idle',
      reasonCode: 'ready',
      label: pick('就绪', '就緒', 'Ready'),
      shortLabel: pick('就绪', '就緒', 'Ready'),
      detail: pick('当前会话就绪，等待下一次请求.', '目前工作階段就緒，等待下一次請求.', 'Session ready for the next request.'),
      suggestion: null,
      isSuspectedStall: false,
      stallReason: null,
      elapsedSec: null,
      firstTokenWaitSec: null,
      streamIdleSec: null,
      toolElapsedSec: null,
      retryAfterSec: null,
      nextRetryAt: null,
      nextRetryText: null,
      autoAction: 'none',
      errorClassification: null,
      ...fields
    });

    if (isOffline) {
      return makeResult({
        state: 'error',
        phase: 'error',
        reasonCode: 'offline',
        label: pick('网络离线', '網路離線', 'Offline'),
        shortLabel: pick('离线', '離線', 'Offline'),
        detail: pick('当前网络离线，请求无法触达模型服务端.', '目前網路離線，請求無法連到模型伺服器.', 'Network is offline; requests cannot reach the model service.')
      });
    }
    if (lastError && !isUserCanceled) {
      const ec = (src.errorClassification && typeof src.errorClassification === 'object' && src.errorClassification.kind && src.errorClassification.kind !== 'none')
        ? src.errorClassification
        : classifyRequestError(lastError, {
          currentModel: src.currentModel || src.model || '',
          cascadeModelConfigs: src.cascadeModelConfigs || [],
          userStatus: src.userStatus || null,
          quotaSnapshot: src.quotaSnapshot || null,
          remainingFraction: src.remainingFraction,
          resetTime: src.resetTime,
          retryAfterSec: src.retryAfterSec,
          retryAfter: src.retryAfter,
          httpStatus: src.httpStatus,
          statusCode: src.statusCode,
          headers: src.headers,
          nowMs: src.nowMs
        });
      return makeResult({
        state: 'error',
        phase: 'error',
        reasonCode: ec?.kind && ec.kind !== 'none' ? ec.kind : 'request_error',
        label: ec?.title || pick('请求异常', '請求異常', 'Request Error'),
        shortLabel: ec?.badgeText || pick('异常', '異常', 'Error'),
        detail: ec?.detail || sanitizeErrorDiagnostic(lastError, 120),
        suggestion: ec?.suggestion || null,
        retryAfterSec: ec?.retryAfterSec ?? null,
        nextRetryAt: ec?.nextRetryAt || null,
        nextRetryText: ec?.nextRetryText || null,
        errorClassification: ec || null
      });
    }
    if (disconnectedSec >= 12) {
      const sec = Math.round(disconnectedSec);
      return makeResult({
        state: 'error',
        phase: 'error',
        reasonCode: 'disconnected',
        label: pick('连接断开', '連線中斷', 'Disconnected'),
        shortLabel: pick('断连', '斷線', 'Offline'),
        detail: pick(`与宿主连接已中断 ${sec}s，等待恢复.`, `與宿主連線已中斷 ${sec}s，等待恢復.`, `Host connection lost for ${sec}s; waiting to recover.`),
        elapsedSec: sec
      });
    }
    if (isCompacting && compactCrossModel) {
      return makeResult({
        state: 'slow',
        phase: 'compacting',
        reasonCode: 'compact_kv_recompute',
        label: pick('跨模型压缩重算缓存', '跨模型壓縮重算快取', 'Cross-Model Compact'),
        shortLabel: pick('跨模型压缩', '跨模型壓縮', 'Compact'),
        detail: pick('正在使用不同模型家族执行上下文压缩，将触发 KV 缓存重算，首轮等待可能偏长.', '正在使用不同模型家族執行 Context 壓縮，將觸發 KV 快取重算，首輪等待可能較長.', 'Compacting with a different model family; KV cache recomputation may add latency.')
      });
    }
    if (retryCountdownSec > 0 || retryAttempt > 0) {
      const retryNote = retryCountdownSec > 0
        ? pick(`第 ${Math.max(1, retryAttempt)} 次重试，约 ${Math.round(retryCountdownSec)}s 后重发.`, `第 ${Math.max(1, retryAttempt)} 次重試，約 ${Math.round(retryCountdownSec)}s 後重送.`, `Retry #${Math.max(1, retryAttempt)} in ~${Math.round(retryCountdownSec)}s.`)
        : pick(`正在执行第 ${retryAttempt} 次自动重试.`, `正在執行第 ${retryAttempt} 次自動重試.`, `Running retry #${retryAttempt}.`);
      return makeResult({
        state: 'slow',
        phase: 'retrying',
        reasonCode: 'retrying',
        label: pick('自动重试中', '自動重試中', 'Retrying'),
        shortLabel: pick('重试中', '重試中', 'Retry'),
        detail: retryNote,
        retryAfterSec: retryCountdownSec > 0 ? Math.round(retryCountdownSec) : null
      });
    }
    if (disconnectedSec >= 3) {
      const sec = Math.round(disconnectedSec);
      return makeResult({
        state: 'slow',
        phase: 'reconnecting',
        reasonCode: 'reconnecting',
        label: pick('连接抖动', '連線抖動', 'Reconnecting'),
        shortLabel: pick('重连中', '重連中', 'Reconn.'),
        detail: pick(`宿主通信已等待 ${sec}s，正在重试连接.`, `宿主通訊已等待 ${sec}s，正在重試連線.`, `Host communication delayed for ${sec}s; reconnecting.`),
        elapsedSec: sec
      });
    }
    // 等待用户审批确认：绝不误判为疑似卡死
    if (isWaitingApproval) {
      const apSec = approvalWaitSec !== null ? Math.round(approvalWaitSec) : null;
      return makeResult({
        state: 'running',
        phase: 'waiting_approval',
        reasonCode: 'waiting_approval',
        label: pick('等待审批', '等待審批', 'Awaiting Approval'),
        shortLabel: pick('等待审批', '等待審批', 'Approval'),
        detail: apSec && apSec > 0
          ? pick(`当前操作正在等待你的审批确认（已等待 ${apSec}s），不计为卡死。`, `目前操作正在等待你的審批確認（已等待 ${apSec}s），不計為卡死。`, `Waiting for your approval (${apSec}s elapsed); not treated as a stall.`)
          : pick('当前操作正在等待你的审批确认。', '目前操作正在等待你的審批確認。', 'Waiting for your approval to continue.'),
        elapsedSec: apSec
      });
    }
    // 工具执行阶段
    if (isToolRunning) {
      const tSec = toolElapsedSec !== null ? Math.round(toolElapsedSec) : null;
      const toolPart = cleanToolName ? (isEn ? ` (${cleanToolName})` : `（${cleanToolName}）`) : '';
      return makeResult({
        state: 'running',
        phase: 'tool_running',
        reasonCode: 'tool_running',
        label: pick('工具执行中', '工具執行中', 'Running Tool'),
        shortLabel: pick('工具执行中', '工具執行中', 'Tool'),
        detail: tSec && tSec > 0
          ? pick(`工具执行中${toolPart}，已运行 ${tSec}s。`, `工具執行中${toolPart}，已執行 ${tSec}s。`, `Tool running${toolPart} (${tSec}s elapsed).`)
          : pick(`工具执行中${toolPart}，等待结果返回。`, `工具執行中${toolPart}，等待結果返回。`, `Tool running${toolPart}; awaiting output.`),
        elapsedSec: tSec,
        toolElapsedSec: tSec
      });
    }
    // 流式生成阶段：流空闲 >= 60s 进入温和 suspected_stall（绝不自动重试/强杀/切模型）
    if (isStreaming) {
      const idleSec = streamIdleSec !== null ? Math.round(streamIdleSec) : 0;
      const elapsed = streamElapsedSec !== null ? Math.round(streamElapsedSec) : null;
      if (streamIdleSec !== null && streamIdleSec >= streamIdleStallSec) {
        return makeResult({
          state: 'slow',
          phase: 'suspected_stall',
          reasonCode: 'suspected_stall_stream_idle',
          label: pick(`疑似卡死（流空闲 ${idleSec}s）`, `疑似卡死（串流閒置 ${idleSec}s）`, `Suspected Stall (Idle ${idleSec}s)`),
          shortLabel: pick('疑似卡死', '疑似卡死', 'Stall?'),
          detail: pick(
            `流式输出已空闲 ${idleSec}s 未见新增量，疑似上游流停滞。仅温和提示，不会自动重试、强杀或切换模型。`,
            `串流輸出已閒置 ${idleSec}s 未見新增量，疑似上游串流停滯。僅溫和提示，不會自動重試、強殺或切換模型。`,
            `Stream has been idle for ${idleSec}s with no new output. Passive alert only; no auto-retry, kill, or model switch.`
          ),
          suggestion: pick(
            '脱敏诊断建议：可先观察界面是否仍在长思考；若持续无增量，建议由你手动停止后重试或拆小单轮任务。',
            '脫敏診斷建議：可先觀察介面是否仍在長思考；若持續無增量，建議由你手動停止後重試或拆小單輪任務。',
            'Diagnostic hint: check if reasoning is still active; if unchanged, stop manually and retry or narrow the prompt.'
          ),
          isSuspectedStall: true,
          stallReason: 'stream_idle',
          elapsedSec: idleSec,
          streamIdleSec: idleSec
        });
      }
      return makeResult({
        state: 'running',
        phase: 'streaming',
        reasonCode: 'streaming',
        label: pick('流式生成中', '串流生成中', 'Streaming'),
        shortLabel: pick('流式生成中', '串流生成中', 'Streaming'),
        detail: elapsed && elapsed > 0
          ? pick(`流式生成中，已持续 ${elapsed}s。`, `串流生成中，已持續 ${elapsed}s。`, `Streaming response (${elapsed}s elapsed).`)
          : pick('正在流式接收模型输出。', '正在串流接收模型輸出。', 'Streaming model response.'),
        elapsedSec: elapsed,
        streamIdleSec: streamIdleSec !== null ? idleSec : null
      });
    }
    if (isCompacting) {
      return makeResult({
        state: 'running',
        phase: 'compacting',
        reasonCode: 'compacting',
        label: pick('压缩上下文中', '壓縮 Context 中', 'Compacting'),
        shortLabel: pick('压缩中', '壓縮中', 'Compacting'),
        detail: pick('正在整理并压缩历史对话上下文.', '正在整理並壓縮歷史對話 Context.', 'Compacting conversation history.')
      });
    }
    // 等待首 Token 阶段：>= 90s 进入温和 suspected_stall；60..89s 标为 slow；<60s 标为 running
    if (isWaitingFirstToken) {
      const waitRounded = Math.round(firstTokenWaitSec);
      if (firstTokenWaitSec >= firstTokenStallSec) {
        return makeResult({
          state: 'slow',
          phase: 'suspected_stall',
          reasonCode: 'suspected_stall_first_token',
          label: pick(`疑似卡死（已等待首字 ${waitRounded}s）`, `疑似卡死（已等待首字 ${waitRounded}s）`, `Suspected Stall (TTFT ${waitRounded}s)`),
          shortLabel: pick('疑似卡死', '疑似卡死', 'Stall?'),
          detail: pick(
            `已等待首字 ${waitRounded}s 仍未收到首个 Token，疑似上游排队过久或首响应停滞。仅温和提示，不会自动重试、强杀或切换模型。`,
            `已等待首字 ${waitRounded}s 仍未收到首個 Token，疑似上游排隊過久或首回應停滯。僅溫和提示，不會自動重試、強殺或切換模型。`,
            `Waiting ${waitRounded}s for the first token; upstream queue or stall suspected. Passive alert only; no auto-retry, kill, or model switch.`
          ),
          suggestion: pick(
            '脱敏诊断建议：长上下文预填充或上游拥堵可能导致首字偏慢；如久无进展，可由你手动停止并精简上下文后重试。',
            '脫敏診斷建議：長 Context 預填充或上游壅塞可能導致首字偏慢；如久無進展，可由你手動停止並精簡 Context 後重試。',
            'Diagnostic hint: long-context prefill or upstream queuing may delay the first token; stop manually to retry or trim context if needed.'
          ),
          isSuspectedStall: true,
          stallReason: 'first_token_timeout',
          elapsedSec: waitRounded,
          firstTokenWaitSec: waitRounded
        });
      }
      if (firstTokenWaitSec >= 60) {
        return makeResult({
          state: 'slow',
          phase: 'waiting_first_token',
          reasonCode: 'slow_wait',
          label: pick(`已等待首字 ${waitRounded}s`, `已等待首字 ${waitRounded}s`, `Waiting First Token ${waitRounded}s`),
          shortLabel: pick(`首字 ${waitRounded}s`, `首字 ${waitRounded}s`, `TTFT ${waitRounded}s`),
          detail: pick(`已等待首字 ${waitRounded}s，尚未收到流式增量或服务端正在排队.`, `已等待首字 ${waitRounded}s，尚未收到串流增量或伺服器端正在排隊.`, `Waiting ${waitRounded}s for first token; upstream may be queued.`),
          elapsedSec: waitRounded,
          firstTokenWaitSec: waitRounded
        });
      }
      return makeResult({
        state: 'running',
        phase: 'waiting_first_token',
        reasonCode: 'waiting_first_token',
        label: waitRounded > 0
          ? pick(`已等待首字 ${waitRounded}s`, `已等待首字 ${waitRounded}s`, `Waiting First Token ${waitRounded}s`)
          : pick('等待首字', '等待首字', 'Waiting First Token'),
        shortLabel: waitRounded > 0
          ? pick(`首字 ${waitRounded}s`, `首字 ${waitRounded}s`, `TTFT ${waitRounded}s`)
          : pick('等待首字', '等待首字', 'TTFT'),
        detail: waitRounded > 0
          ? pick(`已等待首字 ${waitRounded}s，正在等待模型返回首个 Token.`, `已等待首字 ${waitRounded}s，正在等待模型返回首個 Token.`, `Waiting ${waitRounded}s for the first token.`)
          : pick('正在等待模型返回首个 Token.', '正在等待模型返回首個 Token.', 'Waiting for the first token.'),
        elapsedSec: waitRounded,
        firstTokenWaitSec: waitRounded
      });
    }
    return makeResult({});
  }

  /**
   * 拆分当前上下文 4 段构成（新增未命中 / 写缓存 / 读缓存 / 剩余）及 75% / 90% 阈值级别
   * @param {Object} usage 用量对象 { inputTokens, freshInputTokens, cacheCreationInputTokens, cacheReadTokens, cacheTokens, outputTokens, actual }
   * @param {number} limitTokens 预算上限
   */
  function computeContextSegments(usage = {}, limitTokens = 0) {
    const cap = Number.isFinite(Number(limitTokens)) && Number(limitTokens) > 0 ? Number(limitTokens) : 0;
    const rawCacheWrite = usage?.cacheCreationInputTokens ?? usage?.cache_creation_input_tokens ?? null;
    const hasCacheWrite = rawCacheWrite !== null && rawCacheWrite !== undefined && Number.isFinite(Number(rawCacheWrite));
    const cacheWriteTokens = hasCacheWrite ? Math.max(0, Number(rawCacheWrite)) : 0;
    const cacheReadTokens = Math.max(0, Number(usage?.cacheReadTokens ?? usage?.cacheTokens ?? usage?.cache_read_tokens ?? 0) || 0);
    const freshInputTokens = Math.max(0, Number(usage?.freshInputTokens ?? usage?.inputTokens ?? usage?.input_tokens ?? 0) || 0);
    const outputTokens = Math.max(0, Number(usage?.outputTokens ?? usage?.output_tokens ?? 0) || 0);

    const sumFromSplit = freshInputTokens + cacheWriteTokens + cacheReadTokens + outputTokens;
    const explicitUsed = Number(usage?.actual ?? usage?.usedTokens ?? 0);
    const usedTokens = sumFromSplit > 0 ? sumFromSplit : (Number.isFinite(explicitUsed) && explicitUsed > 0 ? explicitUsed : 0);
    // 当缺少 split 字段仅有 total actual 时，把 actual 归入新增段以便分段条可用，同时标 hasSplit=false
    const hasSplit = sumFromSplit > 0;
    const effectiveFresh = hasSplit ? (freshInputTokens + outputTokens) : usedTokens;
    const remainingTokens = cap > 0 ? Math.max(0, cap - usedTokens) : 0;
    const denom = cap > 0 ? cap : (usedTokens > 0 ? usedTokens : 0);
    const toPct = (v) => denom > 0 ? Math.min(100, Math.max(0, Number(((v / denom) * 100).toFixed(1)))) : 0;
    const usedPct = cap > 0 ? Math.min(999, Number(((usedTokens / cap) * 100).toFixed(1))) : 0;
    const thresholdLevel = usedPct >= 90 ? 'critical' : (usedPct >= 75 ? 'warning' : 'normal');

    return {
      freshInputTokens: effectiveFresh,
      rawInputTokens: freshInputTokens,
      cacheWriteTokens,
      cacheReadTokens,
      outputTokens,
      hasSplit,
      hasCacheWrite,
      usedTokens,
      limitTokens: cap,
      remainingTokens,
      freshPct: toPct(effectiveFresh),
      cacheWritePct: toPct(cacheWriteTokens),
      cacheReadPct: toPct(cacheReadTokens),
      remainingPct: cap > 0 ? Math.max(0, Number((100 - Math.min(100, usedPct)).toFixed(1))) : 0,
      usedPct,
      thresholdLevel
    };
  }

  // =========================================================================
  // ELV-91: 生成体验面板（纯流式速度 7 档 / TTFT 7 档 / 总耗时 7 档 / E 指数 6 档 / 三阶段）
  // 最高采用依据：ELV-91 维护者指定终极版与 Gemini 11 页会话最终决策（左闭右开区间）
  // =========================================================================

  const ELV91_SCORE_RULE_VERSION = 'elv91-v1';

  /**
   * 格式化人性化耗时（<60s 用秒；>=60s 进位分秒；>=3600s 进位时分）
   * 示例：138.65s -> 2 分 19 秒；4200s -> 1 小时 10 分；3599.6s -> 1 小时 0 分。
   */
  function formatHumanDuration(sec, lang = 'zh-CN') {
    if (sec === null || sec === undefined || sec === '') return '—';
    const n = Number(sec);
    if (!Number.isFinite(n) || n < 0) return '—';
    const isEn = lang === 'en';
    const isTw = lang === 'zh-TW';
    if (n >= 3600) {
      const totalMin = Math.round(n / 60);
      const hrs = Math.floor(totalMin / 60);
      const mins = totalMin % 60;
      return isEn ? `${hrs}h ${mins}m` : (isTw ? `${hrs} 小時 ${mins} 分` : `${hrs} 小时 ${mins} 分`);
    }
    if (n >= 59.95) {
      const roundedSec = Math.round(n);
      if (roundedSec >= 3600) {
        const totalMin = Math.round(roundedSec / 60);
        const hrs = Math.floor(totalMin / 60);
        const mins = totalMin % 60;
        return isEn ? `${hrs}h ${mins}m` : (isTw ? `${hrs} 小時 ${mins} 分` : `${hrs} 小时 ${mins} 分`);
      }
      const mins = Math.floor(roundedSec / 60);
      const remSec = roundedSec % 60;
      return isEn ? `${mins}m ${remSec}s` : `${mins} 分 ${remSec} 秒`;
    }
    const fixedStr = n >= 10 ? n.toFixed(1) : n.toFixed(2);
    const trimmed = fixedStr.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
    return `${trimmed}s`;
  }

  function pickI18nText(obj, lang) {
    if (!obj || typeof obj !== 'object') return String(obj || '');
    if (lang === 'en') return obj.en ?? obj['zh-CN'] ?? '';
    if (lang === 'zh-TW') return obj['zh-TW'] ?? obj['zh-CN'] ?? '';
    return obj['zh-CN'] ?? '';
  }

  const ELV91_STREAM_SPEED_TIERS = [
    {
      id: 'stalled',
      maxExclusive: 1,
      color: '#DC2626',
      severity: 'critical',
      glyph: '✕',
      title: { 'zh-CN': '彻底停滞', 'zh-TW': '徹底停滯', en: 'Stalled' },
      comment: {
        'zh-CN': '按帧播放. 每秒连 1 个字都憋不出来. 别耽误干活了. 这边建议先去隔壁开个 Claude、Codex 或豆包救救急吧.',
        'zh-TW': '逐幀播放. 每秒連 1 個字都憋不出來. 別耽誤工作了. 這邊建議先去隔壁開個 Claude、Codex 或豆包應急吧.',
        en: 'Frame-by-frame crawl (< 1 tok/s). Consider switching to Claude, Codex, or Doubao if urgent.'
      }
    },
    {
      id: 'crawling',
      maxExclusive: 10,
      color: '#EF4444',
      severity: 'danger',
      glyph: '!',
      title: { 'zh-CN': '濒临卡死', 'zh-TW': '瀕臨卡死', en: 'Near-Stall' },
      comment: {
        'zh-CN': '慢得批爆. 基本处于不可用状态. 一个字往外蹦看得人血压飙升.',
        'zh-TW': '慢得要命. 基本處於不可用狀態. 一個字往外蹦看得人血壓飆升.',
        en: 'Painfully slow trickle; virtually unusable for interactive reading.'
      }
    },
    {
      id: 'slow',
      maxExclusive: 30,
      color: '#F59E0B',
      severity: 'warn',
      glyph: '⚡',
      title: { 'zh-CN': '慢于阅读', 'zh-TW': '慢於閱讀', en: 'Below Reading Pace' },
      comment: {
        'zh-CN': '挤牙膏中. 勉强能看但确实磨叽. 急性子可能有点难熬.',
        'zh-TW': '擠牙膏中. 勉強能看但確實磨蹭. 急性子可能有點難熬.',
        en: 'Squeezing out tokens slower than reading pace; long answers will test patience.'
      }
    },
    {
      id: 'smooth',
      maxExclusive: 80,
      color: '#10B981',
      severity: 'good',
      glyph: '⚡',
      title: { 'zh-CN': '流畅跟读', 'zh-TW': '流暢跟讀', en: 'Smooth Pace' },
      comment: {
        'zh-CN': '丝滑够用. 刚好跑赢你的眼睛. 属于比较舒服的节奏.',
        'zh-TW': '絲滑夠用. 剛好跑贏你的眼睛. 屬於比較舒服的節奏.',
        en: 'Silky and comfortable; easily keeps ahead of reading speed.'
      }
    },
    {
      id: 'fast',
      maxExclusive: 180,
      color: '#3B82F6',
      severity: 'fast',
      glyph: '⚡',
      title: { 'zh-CN': '高速输出', 'zh-TW': '高速輸出', en: 'High Throughput' },
      comment: {
        'zh-CN': '火力全开. 字数蹭蹭往上涨. 几乎不用干等.',
        'zh-TW': '火力全開. 字數飛快往上漲. 幾乎不用乾等.',
        en: 'Full throttle; output flies in with minimal waiting.'
      }
    },
    {
      id: 'rapid',
      maxExclusive: 300,
      color: '#06B6D4',
      severity: 'rapid',
      glyph: '⚡',
      title: { 'zh-CN': '疾速刷屏', 'zh-TW': '疾速刷屏', en: 'Blazing Stream' },
      comment: {
        'zh-CN': '手速冒烟. 屏幕直接刷出残影. 眼睛快跟不上了.',
        'zh-TW': '手速冒煙. 螢幕直接刷出殘影. 眼睛快跟不上了.',
        en: 'Screen-blurring token speed; faster than visual tracking.'
      }
    },
    {
      id: 'burst',
      maxExclusive: Infinity,
      color: '#8B5CF6',
      severity: 'epic',
      glyph: '⚡',
      title: { 'zh-CN': '瞬时爆发', 'zh-TW': '瞬時爆發', en: 'Instant Burst' },
      comment: {
        'zh-CN': '光速交卷. 刚回车就写完了. 甚至没看清过程.',
        'zh-TW': '光速交卷. 剛按完 Enter 就寫完了. 甚至沒看清過程.',
        en: 'Burst throughput (>= 300 tok/s); streaming finishes almost instantaneously.'
      }
    }
  ];

  const ELV91_TTFT_TIERS = [
    {
      id: 'instant',
      maxExclusive: 1,
      color: '#10B981',
      severity: 'good',
      glyph: '⚡',
      title: { 'zh-CN': '秒回响应', 'zh-TW': '秒回回應', en: 'Instant First Token' },
      comment: {
        'zh-CN': '几乎零延迟. 回车刚按下去就开始往外蹦字了.',
        'zh-TW': '幾乎零延遲. 剛送出就開始往外蹦字了.',
        en: 'Near-zero startup latency; tokens begin immediately.'
      }
    },
    {
      id: 'normal',
      maxExclusive: 10,
      color: '#10B981',
      severity: 'good',
      glyph: '⏳',
      title: { 'zh-CN': '正常等待', 'zh-TW': '正常等待', en: 'Normal Wait' },
      comment: {
        'zh-CN': '属于常规反应时间. 稍微喘口气就来了.',
        'zh-TW': '屬於常規反應時間. 稍微喘口氣就來了.',
        en: 'Standard startup latency; brief breath before output begins.'
      }
    },
    {
      id: 'thinking',
      maxExclusive: 30,
      color: '#F59E0B',
      severity: 'warn',
      glyph: '⏳',
      title: { 'zh-CN': '思考较久', 'zh-TW': '思考較久', en: 'Extended Thinking' },
      comment: {
        'zh-CN': '正在酝酿情绪. 遇到长上下文或深度思考时挺常见的.',
        'zh-TW': '正在醞釀情緒. 遇到長上下文或深度思考時挺常見的.',
        en: 'Warming up; common with long context prefill or deep reasoning.'
      }
    },
    {
      id: 'sluggish',
      maxExclusive: 60,
      color: '#F59E0B',
      severity: 'warn',
      glyph: '!',
      title: { 'zh-CN': '明显迟缓', 'zh-TW': '明顯遲緩', en: 'Noticeably Slow' },
      comment: {
        'zh-CN': '半分钟过去了还没动静. 手指已经开始忍不住想点取消了.',
        'zh-TW': '半分鐘過去了還沒動靜. 手指已經開始忍不住想點取消了.',
        en: 'Over 30 seconds without output; finger hovering over Cancel.'
      }
    },
    {
      id: 'agonizing',
      maxExclusive: 300,
      color: '#EF4444',
      severity: 'danger',
      glyph: '!',
      title: { 'zh-CN': '漫长煎熬', 'zh-TW': '漫長煎熬', en: 'Minute-Scale Wait' },
      comment: {
        'zh-CN': '等待时间正式跨入分钟级. 等得花都谢了. 别干盯着屏幕看了.',
        'zh-TW': '等待時間正式跨入分鐘級. 等得花都謝了. 別乾盯著螢幕看了.',
        en: 'Waiting has crossed into minutes; stop staring at the cursor.'
      }
    },
    {
      id: 'extreme',
      maxExclusive: 600,
      color: '#DC2626',
      severity: 'critical',
      glyph: '✕',
      title: { 'zh-CN': '极度漫长', 'zh-TW': '極度漫長', en: 'Extreme Wait' },
      comment: {
        'zh-CN': '已经等了 {elapsed}. 进度条仿佛静止. 活还得干. 这边建议先去隔壁开个 Claude、Codex 或豆包救救急吧.',
        'zh-TW': '已經等了 {elapsed}. 進度條彷彿靜止. 工作還得進行. 這邊建議先去隔壁開個 Claude、Codex 或豆包應急吧.',
        en: 'Waited {elapsed} with a frozen progress bar; consider switching to Claude, Codex, or Doubao if work cannot wait.'
      }
    },
    {
      id: 'century',
      maxExclusive: Infinity,
      color: '#DC2626',
      severity: 'critical',
      glyph: '✕',
      title: { 'zh-CN': '世纪等待', 'zh-TW': '世紀等待', en: 'Over 10 Minutes' },
      comment: {
        'zh-CN': '突破十分钟大关. 已经分不清是在推理还是在挂机. 别耽误干活了. 赶紧去用 Claude、Codex 或豆包吧.',
        'zh-TW': '突破十分鐘大關. 已經分不清是在推理還是在掛機. 別耽誤工作了. 趕緊去用 Claude、Codex 或豆包吧.',
        en: 'Over 10 minutes without a first token; unclear if reasoning or idling. Consider using Claude, Codex, or Doubao.'
      }
    }
  ];

  const ELV91_DURATION_TIERS = [
    {
      id: 'flash',
      maxExclusive: 5,
      color: '#10B981',
      severity: 'good',
      title: { 'zh-CN': '瞬时完成', 'zh-TW': '瞬時完成', en: 'Instant Finish' },
      comment: {
        'zh-CN': '刚眨眼就搞定了. 适合轻量化问答或小片段补全.',
        'zh-TW': '剛眨眼就搞定了. 適合輕量化問答或小片段補全.',
        en: 'Finished in a blink; well-suited for quick Q&A or short edits.'
      }
    },
    {
      id: 'routine',
      maxExclusive: 30,
      color: '#10B981',
      severity: 'good',
      title: { 'zh-CN': '常规耗时', 'zh-TW': '常規耗時', en: 'Routine Turn' },
      comment: {
        'zh-CN': '喝口水的功夫. 日常写段代码或改个 Bug 的正常节奏.',
        'zh-TW': '喝口水的工夫. 日常寫段程式碼或修個 Bug 的正常節奏.',
        en: 'Time for a sip of water; normal cadence for daily coding or bug fixes.'
      }
    },
    {
      id: 'deep',
      maxExclusive: 120,
      color: '#3B82F6',
      severity: 'fast',
      title: { 'zh-CN': '深度处理', 'zh-TW': '深度處理', en: 'Deep Work' },
      comment: {
        'zh-CN': '开始动真格了. 通常是在做长文输出或复杂逻辑推理.',
        'zh-TW': '開始動真格了. 通常是在做長文輸出或複雜邏輯推理.',
        en: 'Substantial turn duration; typical of long outputs or multi-step reasoning.'
      }
    },
    {
      id: 'long_run',
      maxExclusive: 600,
      color: '#F59E0B',
      severity: 'warn',
      title: { 'zh-CN': '长程运行', 'zh-TW': '長程運行', en: 'Long Run' },
      comment: {
        'zh-CN': '进入长线作战. 如果是大体量任务还算合理. 要是简单输出就有点磨叽了.',
        'zh-TW': '進入長線作戰. 如果是大體量任務還算合理. 要是簡單輸出就有點磨蹭了.',
        en: 'Multi-minute turn; reasonable for heavy tasks, sluggish if output was tiny.'
      }
    },
    {
      id: 'heavy',
      maxExclusive: 1800,
      color: '#F59E0B',
      severity: 'warn',
      title: { 'zh-CN': '重度攻坚', 'zh-TW': '重度攻堅', en: 'Heavy Grind' },
      comment: {
        'zh-CN': '跑了十几分钟大工程. 希望最终产出对得起这度电和耐心.',
        'zh-TW': '跑了十幾分鐘大工程. 希望最終產出對得起這度電和耐心.',
        en: '10–30 minute marathon; hopefully the result justifies the patience.'
      }
    },
    {
      id: 'marathon',
      maxExclusive: 3600,
      color: '#EF4444',
      severity: 'danger',
      title: { 'zh-CN': '超长耐久', 'zh-TW': '超長耐久', en: 'Ultra-Long' },
      comment: {
        'zh-CN': '半小时起步的持久战. 这已经不是在聊天. 是在跑批处理任务了.',
        'zh-TW': '半小時起步的持久戰. 這已經不是在聊天. 是在跑批次處理任務了.',
        en: 'Over 30 minutes; feels more like a batch pipeline than chat.'
      }
    },
    {
      id: 'overtime',
      maxExclusive: Infinity,
      color: '#DC2626',
      severity: 'critical',
      title: { 'zh-CN': '跨时鏖战', 'zh-TW': '跨時鏖戰', en: 'Over an Hour' },
      comment: {
        'zh-CN': '干了一个多小时. 建议结合真实进度与产出检查是否出现无意义空转.',
        'zh-TW': '跑了一個多小時. 建議結合真實進度與產出檢查是否出現無意義空轉.',
        en: 'Exceeded 60 minutes; worth checking actual progress vs idle stalls.'
      }
    }
  ];

  const ELV91_EFFICIENCY_GRADES = [
    {
      grade: 'S',
      glyph: '★',
      minInclusive: 90,
      color: '#8B5CF6',
      severity: 'epic',
      title: { 'zh-CN': 'S 级 · 帕累托最优', 'zh-TW': 'S 級 · 柏拉圖最優', en: 'Grade S · Optimal' },
      comment: {
        'zh-CN': '响应、吞吐、体量全线拉满. 几乎零摩擦的高效生产力状态.',
        'zh-TW': '回應、吞吐、體量全線拉滿. 幾乎零摩擦的高效生產力狀態.',
        en: 'Top response speed, throughput, and scale efficiency with minimal friction.'
      }
    },
    {
      grade: 'A',
      glyph: '⚡',
      minInclusive: 75,
      color: '#3B82F6',
      severity: 'fast',
      title: { 'zh-CN': 'A 级 · 高效稳健', 'zh-TW': 'A 級 · 高效穩健', en: 'Grade A · High Efficiency' },
      comment: {
        'zh-CN': '发挥非常扎实. 时间和算力都花在了刀刃上. 干活很顺手.',
        'zh-TW': '發揮非常紮實. 時間和算力都花在了刀刃上. 做事很順手.',
        en: 'Solid responsiveness and throughput; compute well spent.'
      }
    },
    {
      grade: 'B',
      glyph: '●',
      minInclusive: 60,
      color: '#10B981',
      severity: 'good',
      title: { 'zh-CN': 'B 级 · 均衡达标', 'zh-TW': 'B 級 · 均衡達標', en: 'Grade B · Balanced' },
      comment: {
        'zh-CN': '整体表现中规中矩. 如果任务本身很重. 这个耗时完全在情理之中.',
        'zh-TW': '整體表現中規中矩. 如果任務本身很重. 這個耗時完全在情理之中.',
        en: 'Balanced overall; reasonable turnaround given task size.'
      }
    },
    {
      grade: 'C',
      glyph: '▲',
      minInclusive: 40,
      color: '#F59E0B',
      severity: 'warn',
      title: { 'zh-CN': 'C 级 · 边际递减', 'zh-TW': 'C 級 · 邊際遞減', en: 'Grade C · Mediocre' },
      comment: {
        'zh-CN': '效率开始打折了. 要么是任务确实吃重. 要么是前期思考等待磨蹭了半天.',
        'zh-TW': '效率開始打折了. 要麼是任務確實吃重. 要麼是前期思考等待磨蹭了半天.',
        en: 'Noticeable friction from either heavy workload or long initial waiting.'
      }
    },
    {
      grade: 'D',
      glyph: '!',
      minInclusive: 20,
      color: '#EF4444',
      severity: 'danger',
      title: { 'zh-CN': 'D 级 · 低效失衡', 'zh-TW': 'D 級 · 低效失衡', en: 'Grade D · Inefficient' },
      comment: {
        'zh-CN': '投入产出比偏低. 明显感觉在空转等进度. 体感已经开始烦躁了.',
        'zh-TW': '投入產出比偏低. 明顯感覺在空轉等進度. 體感已經開始煩躁了.',
        en: 'Low efficiency relative to wait time; frustrating idle ratio.'
      }
    },
    {
      grade: 'F',
      glyph: '✕',
      minInclusive: 0,
      color: '#DC2626',
      severity: 'critical',
      title: { 'zh-CN': 'F 级 · 效能崩盘', 'zh-TW': 'F 級 · 效能崩盤', en: 'Grade F · Collapsed' },
      comment: {
        'zh-CN': '极其抽象的表现——活没干多少. 时间全耗在干等上了. 这边建议直接打开 Claude、Codex 或豆包救救急吧.',
        'zh-TW': '極其抽象的表現——事沒幹多少. 時間全耗在乾等上了. 這邊建議直接打開 Claude、Codex 或豆包應急吧.',
        en: 'Severe wait-to-output imbalance; consider using Claude, Codex, or Doubao if stalled.'
      }
    }
  ];

  function pickLeftClosedTier(tiers, value, lang = 'zh-CN') {
    const v = Number(value);
    if (!Number.isFinite(v) || v < 0) return null;
    for (const tier of tiers) {
      if (v < tier.maxExclusive) {
        return {
          id: tier.id,
          color: tier.color,
          severity: tier.severity,
          glyph: tier.glyph || '⚡',
          title: pickI18nText(tier.title, lang),
          comment: pickI18nText(tier.comment, lang)
        };
      }
    }
    const last = tiers[tiers.length - 1];
    return {
      id: last.id,
      color: last.color,
      severity: last.severity,
      glyph: last.glyph || '⚡',
      title: pickI18nText(last.title, lang),
      comment: pickI18nText(last.comment, lang)
    };
  }

  function classifyStreamSpeedTier(streamSpeed, lang = 'zh-CN') {
    return pickLeftClosedTier(ELV91_STREAM_SPEED_TIERS, streamSpeed, lang);
  }

  function classifyTtftTier(ttftSec, lang = 'zh-CN') {
    return pickLeftClosedTier(ELV91_TTFT_TIERS, ttftSec, lang);
  }

  function classifyDurationTier(durationSec, lang = 'zh-CN') {
    return pickLeftClosedTier(ELV91_DURATION_TIERS, durationSec, lang);
  }

  function classifyEfficiencyGrade(score, lang = 'zh-CN') {
    const s = Number(score);
    if (!Number.isFinite(s) || s < 0) return null;
    for (const g of ELV91_EFFICIENCY_GRADES) {
      if (s >= g.minInclusive) {
        return {
          grade: g.grade,
          color: g.color,
          severity: g.severity,
          glyph: g.glyph || '⚡',
          title: pickI18nText(g.title, lang),
          comment: pickI18nText(g.comment, lang)
        };
      }
    }
    const last = ELV91_EFFICIENCY_GRADES[ELV91_EFFICIENCY_GRADES.length - 1];
    return {
      grade: last.grade,
      color: last.color,
      severity: last.severity,
      glyph: last.glyph || '✕',
      title: pickI18nText(last.title, lang),
      comment: pickI18nText(last.comment, lang)
    };
  }

  /**
   * 评估流式输出稳定性（必须同时满足采样点数 >= 15、纯流式耗时 > 2.0s 且真实间隔 CV <= 0.65）。
   * 若缺少实际间隔波动数据，严禁凭直觉或流式均速给出平稳勾选。
   */
  function computeStreamStability(input = {}) {
    if (input && (input.isSyntheticPoll === true || input.sampleSource === 'poll' || input.sampleSource === 'synthetic')) {
      const streamingSec = Number(input.streamingSec);
      return {
        isStable: false,
        chunks: 0,
        streamingSec: Number.isFinite(streamingSec) ? streamingSec : null,
        intervalCv: null,
        reason: 'synthetic_poll_unsupported'
      };
    }
    const chunks = Number(input.chunkCount ?? input.chunks ?? 0);
    const streamingSec = Number(input.streamingSec);
    let intervalCv = (input.intervalCv !== undefined && input.intervalCv !== null && Number.isFinite(Number(input.intervalCv)) && Number(input.intervalCv) >= 0)
      ? Number(input.intervalCv)
      : null;

    if (intervalCv === null && Array.isArray(input.chunkIntervalsMs)) {
      const valid = input.chunkIntervalsMs.map(Number).filter(v => Number.isFinite(v) && v >= 0);
      if (valid.length >= 14) {
        const mean = valid.reduce((s, v) => s + v, 0) / valid.length;
        if (mean > 0) {
          const variance = valid.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / valid.length;
          intervalCv = Math.sqrt(variance) / mean;
        } else {
          intervalCv = 0;
        }
      }
    }

    if (!Number.isFinite(streamingSec) || streamingSec <= 2.0) {
      return {
        isStable: false,
        chunks: Number.isFinite(chunks) ? chunks : 0,
        streamingSec: Number.isFinite(streamingSec) ? streamingSec : null,
        intervalCv: intervalCv !== null ? Number(intervalCv.toFixed(3)) : null,
        reason: 'short_stream'
      };
    }
    if (!Number.isFinite(chunks) || chunks < 15) {
      return {
        isStable: false,
        chunks: Number.isFinite(chunks) ? chunks : 0,
        streamingSec,
        intervalCv: intervalCv !== null ? Number(intervalCv.toFixed(3)) : null,
        reason: 'insufficient_chunks'
      };
    }
    if (intervalCv === null) {
      return {
        isStable: false,
        chunks,
        streamingSec,
        intervalCv: null,
        reason: 'missing_interval_evidence'
      };
    }
    const isStable = intervalCv <= 0.65;
    return {
      isStable,
      chunks,
      streamingSec,
      intervalCv: Number(intervalCv.toFixed(3)),
      reason: isStable ? 'stable' : 'high_variance'
    };
  }

  /**
   * 计算 ELV-91 综合体验指数 E ∈ [0, 100]（Weber-Fechner + Hill Log-Logistic + Cobb-Douglas）。
   * 若缺少必需指标或满足极端小样本门槛（outputTokens < 15 && totalDurationSec < 2），不强行补造分数。
   */
  function calculateExperienceScore(input = {}, lang = 'zh-CN') {
    const outRaw = input.outputTokens;
    const outputTokens = (outRaw !== undefined && outRaw !== null && Number.isFinite(Number(outRaw))) ? Number(outRaw) : null;
    const inRaw = input.totalInputTokens ?? input.inputTokens;
    const inputTokens = (inRaw !== undefined && inRaw !== null && Number.isFinite(Number(inRaw)) && Number(inRaw) > 0) ? Number(inRaw) : null;
    const ttftRaw = input.ttftSec ?? input.ttft;
    const ttftSec = (ttftRaw !== undefined && ttftRaw !== null && Number.isFinite(Number(ttftRaw)) && Number(ttftRaw) >= 0) ? Number(ttftRaw) : null;
    const durRaw = input.totalDurationSec ?? input.durationSec ?? input.duration;
    const totalDurationSec = (durRaw !== undefined && durRaw !== null && Number.isFinite(Number(durRaw)) && Number(durRaw) > 0) ? Number(durRaw) : null;

    let streamSpeed = (input.streamSpeed !== undefined && input.streamSpeed !== null && Number.isFinite(Number(input.streamSpeed)) && Number(input.streamSpeed) > 0)
      ? Number(input.streamSpeed)
      : ((input.streamingTps !== undefined && input.streamingTps !== null && Number.isFinite(Number(input.streamingTps)) && Number(input.streamingTps) > 0)
        ? Number(input.streamingTps)
        : null);

    const streamSecRaw = input.streamingSec;
    let streamingSec = (streamSecRaw !== undefined && streamSecRaw !== null && Number.isFinite(Number(streamSecRaw)) && Number(streamSecRaw) > 0)
      ? Number(streamSecRaw)
      : ((totalDurationSec !== null && ttftSec !== null && totalDurationSec > ttftSec + 0.01) ? Number((totalDurationSec - ttftSec).toFixed(4)) : null);

    if (streamSpeed === null && outputTokens !== null && outputTokens > 0 && streamingSec !== null && streamingSec >= 0.05) {
      streamSpeed = outputTokens / streamingSec;
    }

    if ((outputTokens !== null && outputTokens < 15) || (streamingSec !== null && streamingSec < 0.5)) {
      return {
        available: false,
        skippedReason: 'insufficient_sample',
        score: null,
        grade: null,
        tier: null,
        ruleVersion: ELV91_SCORE_RULE_VERSION
      };
    }

    if (outputTokens === null || ttftSec === null || totalDurationSec === null || streamSpeed === null || !Number.isFinite(streamSpeed) || streamSpeed <= 0) {
      return {
        available: false,
        skippedReason: 'missing_metrics',
        score: null,
        grade: null,
        tier: null,
        ruleVersion: ELV91_SCORE_RULE_VERSION
      };
    }

    const N_work = inputTokens !== null
      ? Math.max(1, outputTokens + 0.15 * inputTokens)
      : Math.max(1, outputTokens);
    const C = Math.log10(1 + N_work);
    const gamma = 1 + 0.50 * Math.max(0, C - 2.3);
    const S_resp = 1 / (1 + Math.pow(ttftSec / (8 * gamma), 1.5));
    const S_speed = 1 / (1 + Math.pow(35 / Math.max(streamSpeed, 0.1), 1.4));
    const T_base = 5.0 + N_work / 25.0;
    const S_dur = 1 / (1 + Math.pow(totalDurationSec / (T_base * gamma), 1.2));
    const w1 = Math.min(0.40, Math.max(0.15, 0.40 - 0.10 * Math.max(0, C - 2.3)));
    const w2 = 0.35;
    const w3 = 1 - w1 - w2;
    const score = Math.round(100 * Math.pow(S_resp, w1) * Math.pow(S_speed, w2) * Math.pow(S_dur, w3) * 10) / 10;
    const clampedScore = Math.max(0, Math.min(100, score));
    const tier = classifyEfficiencyGrade(clampedScore, lang);

    return {
      available: true,
      skippedReason: null,
      score: clampedScore,
      grade: tier.grade,
      tier,
      ruleVersion: ELV91_SCORE_RULE_VERSION,
      basis: {
        N_work: Number(N_work.toFixed(1)),
        usedInputWeight: inputTokens !== null,
        C: Number(C.toFixed(4)),
        gamma: Number(gamma.toFixed(4)),
        S_resp: Number(S_resp.toFixed(4)),
        S_speed: Number(S_speed.toFixed(4)),
        T_base: Number(T_base.toFixed(2)),
        S_dur: Number(S_dur.toFixed(4)),
        w1: Number(w1.toFixed(4)),
        w2,
        w3: Number(w3.toFixed(4))
      }
    };
  }

  /**
   * ELV-91 三阶段生成体验综合判定器。
   * 覆盖：等待首字(waiting) / 流式生成中(streaming) / 已完成(final) / 异常(canceled, failed, exceeded, network, idle)。
   * 严格执行：左闭右开区间、TTFT > 30s 木桶优先警示、样本不足与缺失兜底、真实间隔方差平稳判定、防错因/重连承诺。
   */
  function evaluateGenerationExperience(rawInput = {}, lang = 'zh-CN') {
    const isEn = lang === 'en';
    const isTw = lang === 'zh-TW';
    const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
    const outcome = String(input.outcomeStatus || input.status || '').toLowerCase();

    const rawElapsed = input.elapsedSec ?? input.waitingSec;
    const elapsedSec = (rawElapsed !== undefined && rawElapsed !== null && Number.isFinite(Number(rawElapsed)) && Number(rawElapsed) >= 0) ? Number(rawElapsed) : null;
    const rawTtft = input.ttftSec ?? input.ttft;
    const ttftSec = (rawTtft !== undefined && rawTtft !== null && Number.isFinite(Number(rawTtft)) && Number(rawTtft) >= 0) ? Number(rawTtft) : null;
    const rawDur = input.totalDurationSec ?? input.durationSec ?? input.duration;
    const totalDurationSec = (rawDur !== undefined && rawDur !== null && Number.isFinite(Number(rawDur)) && Number(rawDur) > 0) ? Number(rawDur) : null;
    const rawOut = input.outputTokens;
    const outputTokens = (rawOut !== undefined && rawOut !== null && Number.isFinite(Number(rawOut)) && Number(rawOut) >= 0) ? Number(rawOut) : null;

    let streamingSec = (input.streamingSec !== undefined && input.streamingSec !== null && Number.isFinite(Number(input.streamingSec)) && Number(input.streamingSec) >= 0)
      ? Number(input.streamingSec)
      : ((totalDurationSec !== null && ttftSec !== null && totalDurationSec > ttftSec) ? Number((totalDurationSec - ttftSec).toFixed(4)) : null);

    let streamSpeed = (input.streamSpeed !== undefined && input.streamSpeed !== null && Number.isFinite(Number(input.streamSpeed)) && Number(input.streamSpeed) > 0)
      ? Number(Number(input.streamSpeed).toFixed(1))
      : ((input.streamingTps !== undefined && input.streamingTps !== null && Number.isFinite(Number(input.streamingTps)) && Number(input.streamingTps) > 0)
        ? Number(Number(input.streamingTps).toFixed(1))
        : null);
    if (streamSpeed === null && outputTokens !== null && outputTokens > 0 && streamingSec !== null && streamingSec > 0) {
      streamSpeed = Number((outputTokens / streamingSec).toFixed(1));
    }

    const overallTps = (input.overallTps !== undefined && input.overallTps !== null && Number.isFinite(Number(input.overallTps)) && Number(input.overallTps) > 0)
      ? Number(Number(input.overallTps).toFixed(1))
      : ((outputTokens !== null && outputTokens > 0 && totalDurationSec !== null && totalDurationSec > 0) ? Number((outputTokens / totalDurationSec).toFixed(1)) : null);

    const ttftRatioPct = (ttftSec !== null && totalDurationSec !== null && totalDurationSec > 0)
      ? Number((Math.min(100, Math.max(0, (ttftSec / totalDurationSec) * 100))).toFixed(1))
      : null;

    const ttftFormatted = ttftSec !== null ? formatHumanDuration(ttftSec, lang) : '—';
    const durationFormatted = totalDurationSec !== null ? formatHumanDuration(totalDurationSec, lang) : '—';
    const elapsedFormatted = elapsedSec !== null ? formatHumanDuration(elapsedSec, lang) : '—';

    let phase = input.phase || '';
    if (!phase) {
      if (outcome === 'remote_unavailable' || (input.isRemote === true && ttftSec === null && totalDurationSec === null && streamSpeed === null && !(outputTokens > 0))) phase = 'remote_unavailable';
      else if (outcome === 'queued') phase = 'queued';
      else if (outcome === 'canceled') phase = 'canceled';
      else if (['failed', 'exceeded', 'network', 'network_or_unknown', 'upstream_stall_timeout', 'quota_exhausted', 'rate_limited', 'rate_limited_temp', 'auth_error', 'service_unavailable'].includes(outcome) || input.error) phase = 'failed';
      else if (outcome === 'waiting' || (elapsedSec !== null && ttftSec === null && !outputTokens)) phase = 'waiting';
      else if (outcome === 'streaming') phase = 'streaming';
      else if (ttftSec !== null || totalDurationSec !== null || streamSpeed !== null || (outputTokens !== null && outputTokens > 0)) phase = 'final';
      else phase = 'idle';
    }

    // 队列等待态：前序生成尚未结束，不计入 TTFT 首字等待时钟
    if (phase === 'queued') {
      return {
        phase: 'queued',
        scoreRuleVersion: ELV91_SCORE_RULE_VERSION,
        badge: {
          text: isEn ? 'Queued' : (isTw ? '排隊中' : '排队中'),
          color: '#9CA3AF',
          severity: 'neutral',
          glyph: '⏳'
        },
        shortTitle: isEn ? 'Queued' : (isTw ? '排隊中' : '排队中'),
        comment: isEn
          ? 'Message queued behind active turn; TTFT clock will start only after dispatch.'
          : (isTw ? '訊息排隊等待前序生成結束，尚未計入首字延遲.' : '消息排队等待前序生成结束，尚未计入首字延迟.'),
        subLabel: isEn ? 'Queued before dispatch' : (isTw ? '排隊等待調度' : '排队等待调度'),
        elapsedFormatted: '—',
        ttftFormatted: '—',
        durationFormatted: '—',
        ttftRatioPct: null,
        streamSpeed: null,
        overallTps: null,
        ttftTier: null,
        speedTier: null,
        durationTier: null,
        stability: computeStreamStability({}),
        efficiency: { available: false, skippedReason: 'queued', score: null, grade: null, tier: null, ruleVersion: ELV91_SCORE_RULE_VERSION }
      };
    }

    // 远程/云端对话且本地无轨迹数据（Issue #56）
    if (phase === 'remote_unavailable') {
      return {
        phase: 'remote_unavailable',
        scoreRuleVersion: ELV91_SCORE_RULE_VERSION,
        badge: {
          text: isEn ? 'Remote' : (isTw ? '遠端對話' : '远程对话'),
          color: '#9CA3AF',
          severity: 'neutral',
          glyph: '☁'
        },
        shortTitle: isEn ? 'Remote Session' : (isTw ? '遠端對話無法測速' : '远程对话无法测速'),
        comment: isEn
          ? 'Remote/cloud conversation; no local trace is written, so latency and throughput cannot be measured.'
          : (isTw ? '目前為遠端/雲端對話，本機無寫入紀錄，無法取得耗時與輸出速度資料.' : '当前为远程/云端对话，本地无写入记录，无法获取耗时与输出速度数据.'),
        subLabel: isEn ? 'No local metrics available' : (isTw ? '本機無計量依據' : '本地无计量依据'),
        elapsedFormatted: '—',
        ttftFormatted: '—',
        durationFormatted: '—',
        ttftRatioPct: null,
        streamSpeed: null,
        overallTps: null,
        ttftTier: null,
        speedTier: null,
        durationTier: null,
        stability: computeStreamStability({}),
        efficiency: { available: false, skippedReason: 'remote_unavailable', score: null, grade: null, tier: null, ruleVersion: ELV91_SCORE_RULE_VERSION }
      };
    }

    // 异常 / 取消 / 空闲状态处理（绝不制造评分或速率）
    if (phase === 'idle') {
      return {
        phase: 'idle',
        scoreRuleVersion: ELV91_SCORE_RULE_VERSION,
        badge: {
          text: isEn ? 'Standby' : (isTw ? '待生成' : '待生成'),
          color: '#9CA3AF',
          severity: 'neutral',
          glyph: '⚡'
        },
        shortTitle: isEn ? 'Standby' : '待生成',
        comment: isEn
          ? 'Waiting for model output to evaluate first-token wait and streaming throughput.'
          : (isTw ? '等待首次模型輸出產生首字延遲與純流式速度評估.' : '等待首次模型输出产生首字延迟与纯流式速度评估.'),
        subLabel: isEn ? 'No data yet' : (isTw ? '暫無即時生成資料' : '暂无本次生成数据'),
        elapsedFormatted: '—',
        ttftFormatted: '—',
        durationFormatted: '—',
        ttftRatioPct: null,
        streamSpeed: null,
        overallTps: null,
        ttftTier: null,
        speedTier: null,
        durationTier: null,
        stability: computeStreamStability({}),
        efficiency: { available: false, skippedReason: 'idle', score: null, grade: null, tier: null, ruleVersion: ELV91_SCORE_RULE_VERSION }
      };
    }

    if (phase === 'canceled' || phase === 'failed') {
      const isCanc = phase === 'canceled';
      const baseColor = isCanc ? '#9CA3AF' : '#EF4444';
      const titleTxt = isCanc
        ? (isEn ? 'Interrupted' : (isTw ? '已中斷' : '已中断'))
        : (isEn ? 'Request Failed' : (isTw ? '請求失敗' : '请求失败'));
      const reasonTxt = input.error ? String(input.error).slice(0, 120) : '';
      return {
        phase,
        scoreRuleVersion: ELV91_SCORE_RULE_VERSION,
        badge: { text: titleTxt, color: baseColor, severity: isCanc ? 'neutral' : 'danger', glyph: isCanc ? '⏸' : '✕' },
        shortTitle: titleTxt,
        comment: isCanc
          ? (isEn ? 'The request was canceled before normal completion; efficiency score is omitted.' : (isTw ? '本次請求未正常完成即中斷. 略過綜合評分.' : '本次请求未正常完成即中断. 跳过综合效率评分.'))
          : (reasonTxt || (isEn ? 'Request failed; throughput and efficiency score are omitted.' : (isTw ? '本次請求異常結束. 略過速度與綜合評分.' : '本次请求异常结束. 跳过速度与综合评分.'))),
        subLabel: ttftSec !== null
          ? (isEn ? `TTFT ${ttftFormatted} · Score omitted` : (isTw ? `首字 ${ttftFormatted} · 略過評分` : `首字 ${ttftFormatted} · 跳过综合评分`))
          : (isEn ? 'Score omitted' : (isTw ? '略過綜合評分' : '跳过综合评分')),
        elapsedFormatted,
        ttftFormatted,
        durationFormatted,
        ttftRatioPct,
        streamSpeed,
        overallTps,
        ttftTier: ttftSec !== null ? classifyTtftTier(ttftSec, lang) : null,
        speedTier: null,
        durationTier: totalDurationSec !== null ? classifyDurationTier(totalDurationSec, lang) : null,
        stability: computeStreamStability({}),
        efficiency: { available: false, skippedReason: phase, score: null, grade: null, tier: null, ruleVersion: ELV91_SCORE_RULE_VERSION }
      };
    }

    // 阶段 1：仍在等待首字 (waiting)
    if (phase === 'waiting') {
      const waitSec = elapsedSec ?? 0;
      const waitFmt = formatHumanDuration(waitSec, lang);
      const tTier = classifyTtftTier(waitSec, lang);
      let color = '#9CA3AF';
      let severity = 'neutral';
      let glyph = '⏳';
      let shortTitle = isEn ? 'Awaiting First Token' : '等待首字';
      let comment = isEn
        ? `Waiting for response (${waitSec.toFixed(1)}s elapsed); rate evaluation paused.`
        : (isTw ? `正在等待回應. 已等待 ${waitSec.toFixed(1)}s. 尚未收到首個字元. 暫不評估速率.` : `正在等待响应. 已等待 ${waitSec.toFixed(1)}s. 尚未收到首个字符. 暂不评估速率.`);
      if (waitSec >= 10 && tTier) {
        color = tTier.color;
        severity = tTier.severity;
        glyph = tTier.glyph;
        shortTitle = tTier.title;
        const tplComment = tTier.comment.replace('{elapsed}', waitFmt);
        const suffix = isEn ? ` (${waitFmt} elapsed).` : (isTw ? ` 已累計等待 ${waitFmt}.` : ` 已累计等待 ${waitFmt}.`);
        comment = `${tplComment}${suffix}`;
      }
      return {
        phase: 'waiting',
        scoreRuleVersion: ELV91_SCORE_RULE_VERSION,
        badge: { text: shortTitle, color, severity, glyph },
        shortTitle,
        comment,
        subLabel: isEn ? 'First token pending · Timing' : (isTw ? '首字未達 · 計時中' : '首字未达 · 计时中'),
        elapsedFormatted: waitFmt,
        ttftFormatted: waitFmt,
        durationFormatted: '—',
        ttftRatioPct: null,
        streamSpeed: null,
        overallTps: null,
        ttftTier: tTier,
        speedTier: null,
        durationTier: null,
        stability: computeStreamStability({}),
        efficiency: { available: false, skippedReason: 'waiting', score: null, grade: null, tier: null, ruleVersion: ELV91_SCORE_RULE_VERSION }
      };
    }

    // 已拿到首字之后（streaming 或 final）先算核心组件
    const ttftTier = ttftSec !== null ? classifyTtftTier(ttftSec, lang) : null;
    const speedTier = streamSpeed !== null ? classifyStreamSpeedTier(streamSpeed, lang) : null;
    const durationTier = totalDurationSec !== null ? classifyDurationTier(totalDurationSec, lang) : null;
    const stability = computeStreamStability({
      chunkCount: input.chunkCount ?? input.chunks,
      chunkIntervalsMs: input.chunkIntervalsMs,
      intervalCv: input.intervalCv,
      streamingSec,
      sampleSource: input.sampleSource,
      isSyntheticPoll: input.isSyntheticPoll
    });
    const efficiency = phase === 'final'
      ? calculateExperienceScore({
        outputTokens,
        inputTokens: input.totalInputTokens ?? input.inputTokens,
        ttftSec,
        streamingSec,
        totalDurationSec,
        streamSpeed
      }, lang)
      : { available: false, skippedReason: 'streaming', score: null, grade: null, tier: null, ruleVersion: ELV91_SCORE_RULE_VERSION };

    // 按规则 2 / 3 / 4 判断实时速度与首字等待展示评价
    const isLongTtft = ttftSec !== null && ttftSec > 30;
    const lowStreamTokens = outputTokens !== null && outputTokens < 15;
    const shortStreamTime = streamingSec !== null && streamingSec < 0.5;
    const hasMissingSpeed = streamSpeed === null;
    const isShortStreamOnly = !lowStreamTokens && shortStreamTime;
    const isSampleSparse = lowStreamTokens || shortStreamTime;
    const isReliableSpeed = !(isSampleSparse || hasMissingSpeed);
    const shortWindowEstimateSpeed = (isSampleSparse && streamSpeed !== null) ? streamSpeed : null;

    let evalColor = '#9CA3AF';
    let evalSeverity = 'neutral';
    let evalGlyph = '⚡';
    let evalTitle = '';
    let evalComment = '';
    let subLabel = '';

    const ratioSuffix = ttftRatioPct !== null
      ? (isEn ? ` (${ttftRatioPct}% of turn)` : (isTw ? `佔總耗時 ${ttftRatioPct}%` : `占用了 ${ttftRatioPct}% 的时间`))
      : '';
    const stableSuffix = stability.isStable
      ? (isEn ? ' · Steady output' : (isTw ? ' · 輸出平穩' : ' · 输出平稳'))
      : '';

    if (isLongTtft) {
      // 规则 2：首字 > 30s 木桶优先警示规则（若流式样本过短或无有效速率，不把短窗口突发换算当作后续极快）
      evalColor = ttftTier.color;
      evalSeverity = ttftTier.severity;
      evalGlyph = ttftTier.glyph;
      const baseWaitComment = ttftTier.comment.replace('{elapsed}', ttftFormatted);
      if (hasMissingSpeed || isSampleSparse) {
        evalTitle = ttftTier.title;
        if (isShortStreamOnly && shortWindowEstimateSpeed !== null) {
          evalComment = isEn
            ? `${baseWaitComment} First token took ${ttftFormatted}${ratioSuffix ? ` (${ratioSuffix})` : ''}; streaming window too short (${streamingSec.toFixed(2)}s across ${outputTokens} tokens), short-window speed omitted.`
            : (isTw ? `${baseWaitComment} 首字苦等 ${ttftFormatted}${ratioSuffix ? `（${ratioSuffix}）` : ''}. 流式持續時間過短（僅 ${streamingSec.toFixed(2)}s，共輸出 ${outputTokens} tokens），不作高速評級.` : `${baseWaitComment} 首字苦等 ${ttftFormatted}${ratioSuffix ? `（${ratioSuffix}）` : ''}. 流式持续时间过短（仅 ${streamingSec.toFixed(2)}s，共输出 ${outputTokens} tokens），不作高速评级.`);
          subLabel = isEn
            ? `TTFT ${ttftFormatted} · Short stream (${streamingSec.toFixed(2)}s)`
            : (isTw ? `首字 ${ttftFormatted} · 短時窗樣本 (${streamingSec.toFixed(2)}s)` : `首字 ${ttftFormatted} · 短窗口样本 (${streamingSec.toFixed(2)}s)`);
        } else {
          evalComment = isEn
            ? `${baseWaitComment} First token took ${ttftFormatted}${ratioSuffix ? ` (${ratioSuffix})` : ''}; streaming throughput unavailable.`
            : (isTw ? `${baseWaitComment} 首字苦等 ${ttftFormatted}${ratioSuffix ? `（${ratioSuffix}）` : ''}. 暫無有效後續流速資料.` : `${baseWaitComment} 首字苦等 ${ttftFormatted}${ratioSuffix ? `（${ratioSuffix}）` : ''}. 暂无有效后续流速数据.`);
          subLabel = isEn
            ? `TTFT ${ttftFormatted} · Rate unavailable`
            : (isTw ? `首字 ${ttftFormatted} · 暫無有效流速` : `首字 ${ttftFormatted} · 暂无有效流速`);
        }
      } else if (streamSpeed >= 30) {
        const fastPhrase = streamSpeed >= 80
          ? (isEn ? 'Fast Stream' : (isTw ? '後續極快' : '后续极快'))
          : (isEn ? 'Steady Stream' : (isTw ? '後續流暢' : '后续流畅'));
        evalTitle = `${ttftTier.title} · ${fastPhrase}`;
        evalComment = isEn
          ? `${baseWaitComment} Though streaming reached ${streamSpeed} tok/s, waiting ${ttftFormatted} took ${ttftRatioPct != null ? ttftRatioPct + '%' : 'most'} of total time.`
          : (isTw ? `${baseWaitComment} 雖然開始吐字後速率達 ${streamSpeed} tok/s. 但首字苦等 ${ttftFormatted}${ratioSuffix ? ` ${ratioSuffix}` : ''}.` : `${baseWaitComment} 虽然开始吐字后速率达 ${streamSpeed} tok/s. 但首字苦等 ${ttftFormatted}${ratioSuffix ? ` ${ratioSuffix}` : ''}.`);
        subLabel = (isEn ? `TTFT ${ttftFormatted} · Stream ${streamSpeed} tok/s` : `首字 ${ttftFormatted} · 流式 ${streamSpeed} tok/s`) + stableSuffix;
      } else {
        const worseTitle = streamSpeed < 1 && speedTier ? speedTier.title : `${ttftTier.title} · ${isEn ? 'Slow Stream' : (isTw ? '後續也慢' : '后续也慢')}`;
        evalTitle = worseTitle;
        evalComment = isEn
          ? `${baseWaitComment} Subsequent streaming also crawled at ${streamSpeed} tok/s.`
          : (isTw ? `${baseWaitComment} 開始吐字後速率也僅有 ${streamSpeed} tok/s.` : `${baseWaitComment} 开始吐字后速率也仅有 ${streamSpeed} tok/s.`);
        subLabel = (isEn ? `TTFT ${ttftFormatted} · Stream ${streamSpeed} tok/s` : `首字 ${ttftFormatted} · 流式 ${streamSpeed} tok/s`) + stableSuffix;
      }
    } else if (isSampleSparse || hasMissingSpeed) {
      // 规则 3：样本/数据不足兜底（严格区分“仅输出字少”与“流式持续时间过短”）
      evalColor = '#9CA3AF';
      evalSeverity = 'neutral';
      evalGlyph = '⏳';
      evalTitle = isShortStreamOnly
        ? (isEn ? 'Short Stream Sample' : (isTw ? '流式時長過短' : '流式时长过短'))
        : (isEn ? 'Insufficient Sample' : (isTw ? '樣本過少' : '样本过少'));
      if (hasMissingSpeed) {
        evalComment = isEn
          ? `TTFT was ${ttftFormatted}; missing effective streaming window or token count to compute throughput.`
          : (isTw ? `本次首字耗時 ${ttftFormatted}. 缺少有效流式階段耗時或輸出量. 暫不計算流式速率.` : `本次首字耗时 ${ttftFormatted}. 缺少有效流式阶段耗时或输出量. 暂不计算流式速率.`);
      } else if (isShortStreamOnly) {
        evalComment = isEn
          ? `Streaming duration too short (${streamingSec.toFixed(2)}s across ${outputTokens} tokens); short-window speed is omitted from main display.`
          : (isTw ? `流式持續時間過短（僅 ${streamingSec.toFixed(2)}s，共輸出 ${outputTokens} tokens），短視窗速率易偏高，不作為主指標展示.` : `流式持续时间过短（仅 ${streamingSec.toFixed(2)}s，共输出 ${outputTokens} tokens），短窗口速率易偏高，不作为主指标展示.`);
      } else if (lowStreamTokens && !shortStreamTime) {
        evalComment = isEn
          ? `Too few output tokens (only ${outputTokens} tokens); speed metric is not representative.`
          : (isTw ? `字太少測不準. 本次僅輸出 ${outputTokens} tokens. 速率指標不具備參考價值.` : `字太少测不出. 本次仅输出 ${outputTokens} tokens. 速率指标不具备参考价值.`);
      } else {
        evalComment = isEn
          ? `Insufficient sample (only ${outputTokens} tokens & short ${streamingSec.toFixed(2)}s window); speed metric is not representative.`
          : (isTw ? `樣本過少測不準. 本次僅輸出 ${outputTokens} tokens 且流式耗時極短 (${streamingSec.toFixed(2)}s). 速率指標不具備參考價值.` : `样本不足测不出. 本次仅输出 ${outputTokens} tokens 且流式耗时极短 (${streamingSec.toFixed(2)}s). 速率指标不具备参考价值.`);
      }
      subLabel = ttftSec !== null
        ? (isEn ? `TTFT ${ttftFormatted} · Stability skipped` : (isTw ? `首字 ${ttftFormatted} · 略過穩定性評估` : `首字 ${ttftFormatted} · 跳过稳定性评估`))
        : (isEn ? 'Stability skipped' : (isTw ? '略過穩定性評估' : '跳过稳定性评估'));
    } else {
      // 规则 4：常规组合（TTFT <= 30s 且样本充足）
      evalColor = speedTier.color;
      evalSeverity = speedTier.severity;
      evalGlyph = speedTier.glyph;
      evalTitle = speedTier.title;
      const ttftExtra = (ttftSec !== null && ttftSec >= 10)
        ? (isEn ? ` (First token waited ${ttftFormatted}.)` : (isTw ? ` (首字等待了 ${ttftFormatted}.)` : ` (首字等待了 ${ttftFormatted}.)`))
        : '';
      evalComment = `${speedTier.comment}${ttftExtra}`;
      const ttftPart = ttftSec !== null ? `${isEn ? 'TTFT' : '首字'} ${ttftFormatted} · ` : '';
      subLabel = `${ttftPart}${isEn ? 'Stream' : '流式'} ${streamSpeed} tok/s${stableSuffix}`;
    }

    // 阶段 3 完成态主徽章：若 E 有效显示 E 分与等级；样本过少或缺失时显式兜底；流式进行中显示实时流速主档位
    let mainBadgeText = evalTitle;
    let mainBadgeColor = evalColor;
    let mainBadgeSeverity = evalSeverity;
    let mainBadgeGlyph = evalGlyph;
    let finalHeadline = evalTitle;
    let finalComment = evalComment;

    if (phase === 'final') {
      if (efficiency.available && efficiency.tier) {
        mainBadgeText = `${efficiency.score} ${isEn ? 'pts' : '分'} · ${efficiency.grade}`;
        mainBadgeColor = efficiency.tier.color;
        mainBadgeSeverity = efficiency.tier.severity;
        mainBadgeGlyph = efficiency.tier.glyph;
        finalHeadline = `${efficiency.score} ${isEn ? 'pts' : '分'} · ${efficiency.tier.title}`;
        finalComment = isLongTtft ? evalComment : efficiency.tier.comment;
      } else if (efficiency.skippedReason === 'insufficient_sample') {
        mainBadgeText = isShortStreamOnly
          ? (isEn ? 'Short Stream · No Score' : (isTw ? '時長過短 · 略過評分' : '流式过短 · 跳过综合评分'))
          : (isEn ? 'Sparse · No Score' : (isTw ? '樣本過少 · 略過評分' : '样本过少 · 跳过综合评分'));
        mainBadgeColor = isLongTtft ? evalColor : '#9CA3AF';
        mainBadgeSeverity = isLongTtft ? evalSeverity : 'neutral';
        mainBadgeGlyph = isLongTtft ? evalGlyph : '⏳';
        finalHeadline = mainBadgeText;
      } else {
        mainBadgeText = evalTitle;
      }
    }

    return {
      phase,
      scoreRuleVersion: ELV91_SCORE_RULE_VERSION,
      badge: {
        text: mainBadgeText,
        color: mainBadgeColor,
        severity: mainBadgeSeverity,
        glyph: mainBadgeGlyph
      },
      shortTitle: finalHeadline,
      speedShortTitle: evalTitle,
      speedColor: evalColor,
      comment: finalComment,
      speedComment: evalComment,
      subLabel,
      elapsedFormatted,
      ttftFormatted,
      durationFormatted,
      ttftRatioPct,
      streamSpeed,
      overallTps,
      outputTokens,
      isSampleSparse,
      lowStreamTokens,
      shortStreamTime,
      isReliableSpeed,
      shortWindowEstimateSpeed,
      ttftTier,
      speedTier,
      durationTier,
      stability,
      efficiency
    };
  }

  /**
   * 规范化语义版本号用于严格相等判定
   * @param {string|null|undefined} rawVer
   * @returns {string}
   */
  function normalizeStrictVersion(rawVer) {
    return String(rawVer || '').trim().replace(/^v/i, '').toLowerCase();
  }

  /**
   * 计算更新流程的严格阶段状态，确保仅在已下载、待重启与新版已生效三态间精确流转
   * @param {Object} input
   * @returns {Object}
   */
  function computeStrictUpdateState(input = {}) {
    const src = input && typeof input === 'object' ? input : {};
    const hasBridge = src.hasBridge !== false;
    const rendererVersion = String(src.rendererVersion || '').trim();
    const observedBackendVersion = String(src.backendVersion || src.liveHostVersion || src.ipcBackendVersion || '').trim();
    const normRenderer = normalizeStrictVersion(rendererVersion);
    const normBackend = normalizeStrictVersion(observedBackendVersion);
    const applyRes = src.applyResult && typeof src.applyResult === 'object' ? src.applyResult : null;
    const checkRes = src.checkResult && typeof src.checkResult === 'object' ? src.checkResult : null;
    const targetRaw = src.targetVersion || applyRes?.targetVersion || applyRes?.version || applyRes?.stagedVersion || checkRes?.latestVersion || null;
    const targetVersion = targetRaw ? String(targetRaw).trim() : null;
    const normTarget = normalizeStrictVersion(targetVersion);
    const actionPhase = String(src.actionPhase || 'idle').trim();
    const backendMismatch = Boolean(
      src.backendVersionMismatch ||
      (normRenderer && normBackend && normRenderer !== normBackend)
    );
    const pendingRestart = Boolean(src.pendingUpdateRestart);
    const lastError = src.lastError || (applyRes?.ok === false ? applyRes.error : null) || (checkRes?.ok === false ? checkRes.error : null) || null;

    let stage = 'idle';
    if (!hasBridge) {
      stage = 'unavailable';
    } else if (actionPhase === 'checking') {
      stage = 'checking';
    } else if (actionPhase === 'downloading' || actionPhase === 'applying') {
      stage = 'downloading';
    } else if (actionPhase === 'error' || (applyRes && applyRes.ok === false) || (checkRes && checkRes.ok === false)) {
      stage = 'error';
    } else if (applyRes && applyRes.ok === true) {
      const isLiveStagedOnly = Boolean(
        (applyRes.liveStaged === true || applyRes.diskInstalled === false || applyRes.mode === 'live') &&
        !applyRes.liveInjected
      );
      if (isLiveStagedOnly) {
        stage = 'downloaded';
      } else {
        const appliedTarget = normTarget || normalizeStrictVersion(applyRes.version || applyRes.installedVersion);
        const rendererAligned = Boolean(appliedTarget && normRenderer && normRenderer === appliedTarget);
        const backendAligned = Boolean(
          (appliedTarget && normBackend && normBackend === appliedTarget && !backendMismatch) ||
          (applyRes.liveInjected && applyRes.backendHotReloaded && rendererAligned && !backendMismatch)
        );
        stage = (rendererAligned && backendAligned && !pendingRestart) ? 'active' : 'pending_restart';
      }
    } else if (normTarget && src.updateActivatedTarget) {
      const targetAligned = Boolean(normRenderer === normTarget && normBackend === normTarget && !backendMismatch && !pendingRestart);
      if (checkRes?.livePendingReload && !targetAligned) {
        stage = 'downloaded';
      } else {
        stage = targetAligned ? 'active' : 'pending_restart';
      }
    } else if (checkRes && checkRes.ok === true) {
      if (checkRes.hasUpdate && checkRes.latestVersion) {
        stage = 'available';
      } else if (checkRes.livePendingReload) {
        stage = 'downloaded';
      } else if (checkRes.diskPendingRestart || pendingRestart) {
        stage = 'pending_restart';
      } else {
        stage = 'latest';
      }
    } else if (pendingRestart) {
      stage = 'pending_restart';
    }

    return {
      stage,
      hasBridge,
      rendererVersion: rendererVersion || null,
      backendVersion: observedBackendVersion || null,
      backendSource: src.backendSource || null,
      backendMismatch,
      pendingRestart,
      targetVersion,
      downloaded: stage === 'downloaded' || Boolean(applyRes?.ok && (applyRes.downloaded || applyRes.liveStaged || applyRes.diskInstalled)),
      activeConfirmed: stage === 'active',
      error: lastError ? String(lastError) : null
    };
  }

  const api = {
    summarize,
    ERROR_CLASSIFICATION_KINDS,
    RUNTIME_STALL_THRESHOLDS,
    sanitizeErrorDiagnostic,
    classifyRequestError,
    resolveModelQuota,
    getModelPoolKey,
    getSharedQuotaGroupKey,
    normalizeModelLookupName,
    parseQuotaFraction,
    formatQuotaPercentText,
    formatQuotaResetMeta,
    classifyModelQuotaAvailability,
    isDecorativeBadgeTagTitle,
    selectPrimaryQuotaBucket,
    resolveQuotaWindowBucketPair,
    buildModelQuotaSnapshot,
    sanitizeClientModelSorts,
    isOrchestratorConfig,
    buildGroupedModelMenu,
    resolveTargetModelAndEffort,
    matchHostMenuOptionText,
    splitModelDisplayAndEffort,
    resolvePlaceholderModelInfo,
    formatApproxTokensShort,
    inferQuotaWindowDurationMs,
    QUOTA_PACE_TIERS,
    evaluateQuotaPace,
    QUOTA_CAL_TTL_MS,
    computeBucketTokenEstimate,
    applyQuotaTokenEstimates,
    formatResetTimeZh,
    measure,
    add,
    empty,
    analyzeSteps,
    buildSessionCompositionBreakdown,
    sanitizeCommandPreview,
    sanitizeCompositionPreview,
    extractCommandProgram,
    extractGeneratorMaxStep,
    isCheckpointNewerThanGenerator,
    buildPostCompactSummary,
    detectContextChangeEvents,
    buildExecutionTrace,
    parseDurationSec,
    parseTimestampMs,
    mergeTimeIntervals,
    formatCompactDurationSec,
    summarizeTurnTiming,
    GEMINI_PRICING_TABLE,
    setDynamicPricingCatalog,
    setCustomPricingCatalog,
    getDynamicPricingCatalog,
    parseModelsDevPricingCatalog,
    parseLiteLlmPricingCatalog,
    mergePricingCatalogs,
    getEffectivePricingRules,

    SUBSCRIPTION_ACQUISITION_PRESETS,
    SUBSCRIPTION_TIER_SPECS,
    SUBSCRIPTION_TIER_REGION_PRICES,
    SUBSCRIPTION_REGIONS_PRESET,
    resolvePlanSpecKey,
    getPlanTierSpec,
    getRegionPlanReferencePrice,
    findRegionPreset,
    convertToCNY,
    convertCurrency,
    CURRENCY_SYMBOLS,
    normalizeModelId,
    resolveStableModelId,
    resolveRequestedModelDisplay,
    UNATTRIBUTED_MODEL_KEY,
    lookupModelDisplayLabel,
    resolveModelUsageBucket,
    getModelChartColor,
    summarizeModelUsageWindow,
    normalizeCallInputCacheTokens,
    computeCacheReadStats,
    summarizeCacheReadStats,
    summarizeDailyMapCacheStats,
    computeCacheHitSummary,
    normalizeSessionCallRecord,
    sanitizeTurnPreviewText,
    groupSessionCallsByTurns,
    buildContextTrendSeries,
    evaluateSessionRuntimeStatus,
    computeContextSegments,
    ELV91_SCORE_RULE_VERSION,
    formatHumanDuration,
    classifyStreamSpeedTier,
    classifyTtftTier,
    classifyDurationTier,
    classifyEfficiencyGrade,
    computeStreamStability,
    calculateExperienceScore,
    evaluateGenerationExperience,
    EFFORT_WHITELIST,
    formatEffortLabel,
    detectModelVendor,
    groupModelProduct,
    formatTokensK,
    isValidSpeedSample,
    resolveRequestRowSpeed,
    summarizeSessionSpeed,
    computeMedian,
    summarizeSpeedByModel,
    parseSpeedDateRange,
    MAX_SPEED_SAMPLES_PER_MODEL,
    calculateRequestApiCost,
    extractCacheWriteSplitTokens,
    hasMeaningfulErrorValue,
    formatErrorValueToText,
    isFailedOrCanceledCall,
    summarizeSessionRequestCosts,
    summarizeSessionHybridCost,
    summarizeApiCost,
    calculateReferenceModelCost,
    registerDynamicModelAliases,
    loadDynamicModelAliases,
    getDynamicModelAliases,
    resetDynamicModelAliases,
    inferModelPeerFallback,
    resolveAutoRouteRoles,
    resolveEffectivePlanStatus,
    parseUserPlanStatus,
    extractCallId,
    parseGeneratorCall,
    extractModelString,
    normalizeTokenHistoryPayload,
    getLvlForRange,
    computeMixedScaleResponse,
    computePiecewiseAnchorScale,
    computeColorScaleResponse,
    resolveScaleEnvelope,
    mapBubbleDiameter,
    mapBarHeightPx,
    allocateStackedSegmentHeights,
    interpolateHslHex,
    interpolateScaleColorHsl,
    shouldShowYearlyPeakBadge,
    computeLogRulerPosition,
    computeCumulativeStripSummary,
    getDailyModelCost,
    calculateIntervalCost,
    clearDailyCostCache,
    parseSemver,
    compareVersions,
    filterReleases,
    findReleaseAsset,
    isValidExternalUrl,
    normalizeStrictVersion,
    computeStrictUpdateState
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.__AGContextMeterCore = api;
})(globalThis);
