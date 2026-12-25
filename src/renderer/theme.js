  // =========================================================================
  // 极简主题与热力图色阶模块 (theme.js — 替代 1,191 行自研拾色器 colors.js)
  // 仅保留跟随宿主 / 浅色 / 深色三态切换与热力图连续色阶插值
  // =========================================================================
  const THEME_STORAGE_KEY = 'ag_theme_mode';
  let currentThemeMode = (() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(THEME_STORAGE_KEY) : null;
      if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
    } catch { }
    return 'auto';
  })();
  let themeMode = currentThemeMode;

  const HEAT_SCALE_DARK = ['#27272a', '#3f1e6b', '#652ab7', '#9053f8', '#c084fc'];
  const HEAT_SCALE_LIGHT = ['#e4e4e7', '#e9d5ff', '#c084fc', '#9333ea', '#6b21a8'];

  function clampNum(n, min, max) {
    return Math.min(max, Math.max(min, Number(n) || 0));
  }

  function hexToRgb(hexStr) {
    const clean = String(hexStr || '').replace(/^#/, '').trim();
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16) || 0,
        g: parseInt(clean[1] + clean[1], 16) || 0,
        b: parseInt(clean[2] + clean[2], 16) || 0
      };
    }
    if (clean.length !== 6) return { r: 139, g: 92, b: 246 };
    return {
      r: parseInt(clean.slice(0, 2), 16) || 0,
      g: parseInt(clean.slice(2, 4), 16) || 0,
      b: parseInt(clean.slice(4, 6), 16) || 0
    };
  }

  function rgbToHex(r, g, b) {
    const to2 = v => clampNum(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return `#${to2(r)}${to2(g)}${to2(b)}`;
  }

  function interpolateHex(hexA, hexB, t) {
    const k = clampNum(t, 0, 1);
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return rgbToHex(
      a.r + (b.r - a.r) * k,
      a.g + (b.g - a.g) * k,
      a.b + (b.b - a.b) * k
    );
  }

  function parseRgbLuminance(colorStr) {
    const m = String(colorStr || '').match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (!m) return null;
    const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    if (![r, g, b].every(Number.isFinite)) return null;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function getSystemTheme() {
    try {
      const root = document?.documentElement;
      const body = document?.body;
      if (body?.classList?.contains?.('theme-light') || body?.classList?.contains?.('light') || root?.classList?.contains?.('light') || body?.classList?.contains?.('vscode-light')) return 'light';
      if (body?.classList?.contains?.('theme-dark') || body?.classList?.contains?.('dark') || root?.classList?.contains?.('dark') || body?.classList?.contains?.('vscode-dark')) return 'dark';
      if (root?.style?.colorScheme === 'light') return 'light';
      if (root?.style?.colorScheme === 'dark') return 'dark';
      const cls = `${root?.className || ''} ${body?.className || ''}`;
      if (/\b(vscode-light|light-theme)\b/i.test(cls) || root?.getAttribute?.('data-theme') === 'light') return 'light';
      if (/\b(vscode-dark|dark-theme|dark)\b/i.test(cls) || root?.getAttribute?.('data-theme') === 'dark') return 'dark';
      if (typeof getComputedStyle === 'function' && body) {
        const lum = parseRgbLuminance(getComputedStyle(body).backgroundColor);
        if (lum !== null) return lum > 0.55 ? 'light' : 'dark';
      }
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
    } catch { }
    return 'dark';
  }

  function resolveTheme() {
    if (currentThemeMode === 'light' || currentThemeMode === 'dark') return currentThemeMode;
    return getSystemTheme();
  }

  function getEffectiveHeatmapScale() {
    return resolveTheme() === 'light' ? HEAT_SCALE_LIGHT : HEAT_SCALE_DARK;
  }

  function getContinuousScaleStops() {
    const scale = getEffectiveHeatmapScale();
    if (resolveTheme() !== 'light') {
      return ['#2E1A47', '#6D28D9', '#9333EA', '#D8B4FE'];
    }
    return [scale[1], scale[2], scale[3], scale[4]].filter(Boolean);
  }

  function getContinuousHeatColor(value, modeOrAnchor = 'heat') {
    const v = Number(value) || 0;
    if (v <= 0) return null;
    const coreObj = globalThis.__AGContextMeterCore || {};
    let resp = 0;
    if (typeof modeOrAnchor === 'string') {
      resp = typeof coreObj.computeColorScaleResponse === 'function'
        ? coreObj.computeColorScaleResponse(v, modeOrAnchor)
        : (typeof coreObj.computeMixedScaleResponse === 'function' ? coreObj.computeMixedScaleResponse(v, 100e6) : 0.5);
    } else {
      const anchor = Number(modeOrAnchor) || 100e6;
      resp = typeof coreObj.computeMixedScaleResponse === 'function'
        ? coreObj.computeMixedScaleResponse(v, anchor)
        : Math.max(0, Math.min(1, Math.pow(Math.min(v, anchor) / anchor, 0.42)));
    }
    const stops = getContinuousScaleStops();
    if (typeof coreObj.interpolateScaleColorHsl === 'function') {
      return coreObj.interpolateScaleColorHsl(resp, stops);
    }
    const pos = clampNum(resp, 0, 1) * (stops.length - 1);
    const idx = Math.min(stops.length - 2, Math.floor(pos));
    return interpolateHex(stops[idx], stops[idx + 1], pos - idx);
  }

  function applyHeatmapPalette() {
    const scale = getEffectiveHeatmapScale();
    for (let i = 0; i < 5; i++) {
      host?.style?.setProperty?.(`--ag-heat-lvl-${i}`, scale[i]);
      const leg = el(`heat-leg-${i}`);
      if (leg && leg.style) {
        leg.style.background = scale[i];
        leg.style.backgroundColor = scale[i];
      }
    }
  }

  function syncHostAccentCssVar() {
    // 跟随宿主主题色，无需复杂 DOM 探针
  }

  function syncNativeOverlayTheme() {
    try {
      const api = typeof window !== 'undefined' ? window.contextMeterAPI : null;
      if (!api || typeof api.syncOverlay !== 'function') return;
      const eff = resolveTheme();
      void api.syncOverlay({
        color: eff === 'light' ? '#f8f9fb' : '#18181b',
        symbolColor: eff === 'light' ? '#18181b' : '#e4e4e7',
        height: 30
      });
    } catch { }
  }

  function syncThemeModeButtons() {
    const group = el('theme-mode-segmented');
    if (!group) return;
    for (const btn of Array.from(group.querySelectorAll?.('[data-theme-mode]') || [])) {
      const active = btn.getAttribute('data-theme-mode') === currentThemeMode;
      btn.classList?.toggle?.('active', active);
      btn.setAttribute?.('aria-pressed', String(active));
    }
  }

  function resolveHostBgHex(effTheme) {
    if (effTheme === 'light') return '#ffffff';
    try {
      if (typeof getComputedStyle === 'function' && document?.body) {
        const bg = getComputedStyle(document.body).backgroundColor || '';
        const m = bg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
        if (m) return rgbToHex(Number(m[1]), Number(m[2]), Number(m[3]));
      }
    } catch { }
    return '#181818';
  }

  function applyTheme() {
    themeMode = currentThemeMode;
    const eff = resolveTheme();
    host?.setAttribute?.('data-theme', eff);
    host?.setAttribute?.('data-theme-mode', currentThemeMode);
    host?.style?.setProperty?.('--ag-host-bg', resolveHostBgHex(eff));
    applyHeatmapPalette();
    syncThemeModeButtons();
    syncNativeOverlayTheme();
    try {
      if (typeof renderHeatmapGrid === 'function' && activeHeatView === 'daily' && el('h-grid-cols')) {
        renderHeatmapGrid(true);
      } else if (typeof renderHeatmapMonthly === 'function' && activeHeatView === 'monthly') {
        renderHeatmapMonthly();
      } else if (typeof renderHeatmapYearly === 'function' && activeHeatView === 'yearly') {
        renderHeatmapYearly();
      } else if (typeof renderHeatmapCumulative === 'function' && activeHeatView === 'cum') {
        renderHeatmapCumulative();
      }
      if (typeof renderModelUsageView === 'function' && typeof activeTokenView !== 'undefined' && activeTokenView === 'models') {
        renderModelUsageView();
      }
    } catch { }
  }

  function setThemeMode(mode, { persist = true } = {}) {
    const next = (mode === 'light' || mode === 'dark' || mode === 'auto') ? mode : 'auto';
    currentThemeMode = next;
    themeMode = next;
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_STORAGE_KEY, next); } catch { }
    applyTheme();
    if (persist && typeof saveSettingsPayloadBridge === 'function') {
      void saveSettingsPayloadBridge({ themeMode: next });
    }
  }

  function cycleTheme() {
    const order = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(currentThemeMode) + 1) % order.length];
    setThemeMode(next, { persist: true });
  }

  function restoreAppearancePreferences(prefs = {}) {
    if (prefs && typeof prefs.themeMode === 'string' && ['auto', 'light', 'dark'].includes(prefs.themeMode)) {
      currentThemeMode = prefs.themeMode;
      themeMode = prefs.themeMode;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_STORAGE_KEY, currentThemeMode); } catch { }
    }
    applyTheme();
  }

  function closeColorPicker() { /* no-op */ }
  function applyCustomColors() { applyHeatmapPalette(); }
  const customColors = {};
  const heatPreset = 'purple';
