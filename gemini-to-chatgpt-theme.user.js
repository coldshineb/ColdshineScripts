// ==UserScript==
// @name         Gemini -> ChatGPT 1:1 主题复刻
// @namespace    https://local.antigravity/gemini-chatgpt-theme
// @version      3.7.0
// @description  将 Google Gemini 网页版 (gemini.google.com) 1:1 复刻为 ChatGPT 2026 登录态风格（完整实测覆盖 Island 首页、历史对话、Agent/库/已安排/学生/笔记本子页面、强制深浅主题同步、编辑提问取消/更新、发送/停止、全部弹出菜单与二级子菜单、搜索对话框、思考步骤面板、提示气泡、自定义滚动条、代码块深浅高亮、表格、引用及侧栏收起态）
// @match        https://gemini.google.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  const STYLE_ID = 'cg-theme-replica-style';
  const WIDGET_ID = 'cg-theme-replica-switcher';
  const STORAGE_MODE_KEY = 'cg_theme_mode_v1';
  const STORAGE_WIDGET_KEY = 'cg_theme_widget_visible_v1';
  const VALID_MODES = ['auto', 'dark', 'light', 'original'];

  const MODE_LABELS = {
    auto: '自动',
    dark: '深色',
    light: '浅色',
    original: '原版',
  };

  function getStored(key, fallback) {
    try {
      if (typeof GM_getValue === 'function') {
        const val = GM_getValue(key, undefined);
        if (val !== undefined) return val;
      }
    } catch (_) {}
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw);
    } catch (_) {}
    return fallback;
  }

  function setStored(key, value) {
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, value);
      }
    } catch (_) {}
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  const CSS_TEXT = `
/* ============================================================================
 * 1. ChatGPT 2026 Design Tokens (Sampled directly from live logged-in chatgpt.com)
 * ============================================================================ */
html[data-cg-theme] {
  --cg-sidebar-width: 260px;
  --cg-sidebar-collapsed-width: 52px;
  --cg-header-height: 52px;
  --cg-chat-max-width: 768px;
  --cg-composer-radius: 26px;
  --cg-composer-min-height: 52px;
  --cg-nav-item-height: 35px;
  --cg-nav-item-radius: 8px;
  --cg-pill-radius: 9999px;
  --cg-menu-radius: 16px;
  --cg-code-radius: 16px;
  --cg-font-sans: -apple-system-body, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", Arial, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", sans-serif;
  --cg-font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;

  /* Override Gemini layout dimensions */
  --bard-sidenav-open-width: var(--cg-sidebar-width) !important;
  --bard-sidenav-closed-width: var(--cg-sidebar-collapsed-width) !important;
  --bard-chat-window-content-width-default: 768px !important;
  --bard-chat-window-max-width-default: 768px !important;
}

@media (min-width: 1440px) {
  html[data-cg-theme] {
    --cg-sidebar-width: 340px;
  }
}

html[dir="ltr"][data-cg-theme] {
  --bard-sidenav-open-closed-width-diff: calc(var(--cg-sidebar-width) - var(--cg-sidebar-collapsed-width)) !important;
}

html[dir="rtl"][data-cg-theme] {
  --bard-sidenav-open-closed-width-diff: calc(var(--cg-sidebar-collapsed-width) - var(--cg-sidebar-width)) !important;
}

/* Dark Theme (Exact live logged-in ChatGPT 2026 palette) */
html[data-cg-theme="dark"] {
  color-scheme: dark !important;

  --cg-bg-page: #000000;
  --cg-bg-sidebar: #000000;
  --cg-bg-composer: #1b1b1b;
  --cg-bg-elevated: #212121;
  --cg-bg-menu: #212121;
  --cg-bg-dialog: #212121;
  --cg-bg-hover: rgba(255, 255, 255, 0.08);
  --cg-bg-hover-solid: #303030;
  --cg-bg-active-nav: rgba(255, 255, 255, 0.1);
  --cg-bg-active: rgba(255, 255, 255, 0.14);
  --cg-bg-subtle-btn: rgba(65, 65, 65, 0.5);
  --cg-bg-subtle-btn-hover: rgba(65, 65, 65, 0.65);
  --cg-bg-subtle-btn-active: rgba(65, 65, 65, 0.8);
  --cg-bg-user-bubble: #173e76;
  --cg-fg-user-bubble: #f6fafe;
  --cg-bg-code: #171717;
  --cg-bg-code-header: #212121;
  --cg-bg-inline-code: rgba(33, 33, 33, 0.88);
  --cg-bg-table-head: transparent;
  --cg-bg-scrim: rgba(0, 0, 0, 0.65);

  --cg-fg-primary: #ededed;
  --cg-fg-nav: rgba(237, 237, 237, 0.82);
  --cg-fg-prose: #ececec;
  --cg-fg-secondary: #cdcdcd;
  --cg-fg-tertiary: #afafaf;
  --cg-fg-placeholder: #9b9b9b;
  --cg-fg-inverted: #0d0d0d;

  --cg-border-divider: rgba(237, 237, 237, 0.08);
  --cg-border-hairline: rgba(255, 255, 255, 0.12);
  --cg-border-subtle: rgba(255, 255, 255, 0.08);
  --cg-border-chip: rgba(255, 255, 255, 0.18);

  --cg-composer-border: 0px solid transparent;
  --cg-composer-shadow: inset 0 0 1px 0 rgba(255, 255, 255, 0.2);
  --cg-composer-shadow-focus: inset 0 0 1px 0 rgba(255, 255, 255, 0.34);
  --cg-menu-shadow: 0 8px 28px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.12);
  --cg-fab-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);

  --cg-voice-bg: #2c67c5;
  --cg-voice-hover: #3b78da;
  --cg-voice-fg: #ffffff;

  --cg-link-color: #6ea8fe;
  --cg-scrollbar-thumb: rgba(255, 255, 255, 0.22);
  --cg-scrollbar-thumb-hover: rgba(255, 255, 255, 0.36);
  --cg-logo-filter: grayscale(1) contrast(1.2) brightness(1.8);

  /* Syntax colors (dark) */
  --cg-code-text: #ececec;
  --cg-code-comment: #8e8ea0;
  --cg-code-string: #86efac;
  --cg-code-keyword: #c4b5fd;
  --cg-code-literal: #fdba74;
  --cg-code-class: #fde047;
  --cg-code-var: #fca5a5;
  --cg-code-attr: #93c5fd;
}

/* Light Theme (Crisp ChatGPT 2026 light counterpart) */
html[data-cg-theme="light"] {
  color-scheme: light !important;

  --cg-bg-page: #fcfcfc;
  --cg-bg-sidebar: #fcfcfc;
  --cg-bg-composer: #ffffff;
  --cg-bg-elevated: #ffffff;
  --cg-bg-menu: #ffffff;
  --cg-bg-dialog: #ffffff;
  --cg-bg-hover: rgba(0, 0, 0, 0.05);
  --cg-bg-hover-solid: #f3f3f3;
  --cg-bg-active-nav: rgba(0, 0, 0, 0.06);
  --cg-bg-active: rgba(0, 0, 0, 0.1);
  --cg-bg-subtle-btn: #f3f3f3;
  --cg-bg-subtle-btn-hover: #e8e8e8;
  --cg-bg-subtle-btn-active: #cdcdcd;
  --cg-bg-user-bubble: #e8f1fc;
  --cg-fg-user-bubble: #0d0d0d;
  --cg-bg-code: #f9f9f9;
  --cg-bg-code-header: #f3f3f3;
  --cg-bg-inline-code: #ececec;
  --cg-bg-table-head: transparent;
  --cg-bg-scrim: rgba(0, 0, 0, 0.35);

  --cg-fg-primary: #0d0d0d;
  --cg-fg-nav: rgba(13, 13, 13, 0.84);
  --cg-fg-prose: #0d0d0d;
  --cg-fg-secondary: #5d5d5d;
  --cg-fg-tertiary: #737373;
  --cg-fg-placeholder: #8f8f8f;
  --cg-fg-inverted: #ffffff;

  --cg-border-divider: rgba(0, 0, 0, 0.08);
  --cg-border-hairline: rgba(0, 0, 0, 0.1);
  --cg-border-subtle: rgba(0, 0, 0, 0.07);
  --cg-border-chip: rgba(0, 0, 0, 0.16);

  --cg-composer-border: 1px solid rgba(0, 0, 0, 0.08);
  --cg-composer-shadow: 0 0 0 1px rgba(0, 0, 0, 0.03), 0 2px 8px 0 rgba(0, 0, 0, 0.04), 0 4px 32px 0 rgba(0, 0, 0, 0.025);
  --cg-composer-shadow-focus: 0 0 0 1px rgba(0, 0, 0, 0.08), 0 4px 12px 0 rgba(0, 0, 0, 0.06);
  --cg-menu-shadow: 0 8px 28px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(0, 0, 0, 0.08);
  --cg-fab-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);

  --cg-voice-bg: #2c67c5;
  --cg-voice-hover: #2157ad;
  --cg-voice-fg: #ffffff;

  --cg-link-color: #2563eb;
  --cg-scrollbar-thumb: rgba(0, 0, 0, 0.22);
  --cg-scrollbar-thumb-hover: rgba(0, 0, 0, 0.36);
  --cg-logo-filter: grayscale(1) contrast(1.4) brightness(0.15);

  /* Syntax colors (light) */
  --cg-code-text: #1f2328;
  --cg-code-comment: #6e7781;
  --cg-code-string: #116329;
  --cg-code-keyword: #8250df;
  --cg-code-literal: #953800;
  --cg-code-class: #7a5200;
  --cg-code-var: #cf222e;
  --cg-code-attr: #0550ae;
}

/* ============================================================================
 * 2. Remap Gemini / Luminous / Material CSS Custom Properties
 * ============================================================================ */
html[data-cg-theme],
html[data-cg-theme] body,
html[data-cg-theme] .theme-host,
html[data-cg-theme] .dark-theme,
html[data-cg-theme] .light-theme,
html[data-cg-theme] .lm-component-theme,
html[data-cg-theme] .zero-state-theme,
html[data-cg-theme] .variable-context {
  /* --gem-sys-color--* */
  --gem-sys-color--surface: var(--cg-bg-page) !important;
  --gem-sys-color--surface-dim: var(--cg-bg-page) !important;
  --gem-sys-color--surface-bright: var(--cg-bg-elevated) !important;
  --gem-sys-color--surface-container-lowest: var(--cg-bg-page) !important;
  --gem-sys-color--surface-container-low: var(--cg-bg-page) !important;
  --gem-sys-color--surface-container: var(--cg-bg-sidebar) !important;
  --gem-sys-color--surface-container-high: var(--cg-bg-elevated) !important;
  --gem-sys-color--surface-container-highest: var(--cg-bg-hover-solid) !important;
  --gem-sys-color--surface-variant: var(--cg-bg-hover-solid) !important;
  --gem-sys-color--on-surface: var(--cg-fg-primary) !important;
  --gem-sys-color--on-surface-variant: var(--cg-fg-secondary) !important;
  --gem-sys-color--on-surface-low: var(--cg-fg-tertiary) !important;
  --gem-sys-color--primary: var(--cg-fg-primary) !important;
  --gem-sys-color--on-primary: var(--cg-fg-inverted) !important;
  --gem-sys-color--primary-container: var(--cg-bg-hover-solid) !important;
  --gem-sys-color--on-primary-container: var(--cg-fg-primary) !important;
  --gem-sys-color--outline: var(--cg-border-chip) !important;
  --gem-sys-color--outline-variant: var(--cg-border-hairline) !important;
  --gem-sys-color--outline-low: var(--cg-border-subtle) !important;

  /* --lumi-sys-color--* (Gemini 2026 lr26 / Island) */
  --lumi-sys-color--surface-background: var(--cg-bg-page) !important;
  --lumi-sys-color--surface: var(--cg-bg-page) !important;
  --lumi-sys-color--surface-dim: var(--cg-bg-composer) !important;
  --lumi-sys-color--surface-bright: var(--cg-bg-menu) !important;
  --lumi-sys-color--surface-accent: var(--cg-bg-hover-solid) !important;
  --lumi-sys-color--on-surface: var(--cg-fg-primary) !important;
  --lumi-sys-color--on-surface-variant: var(--cg-fg-tertiary) !important;
  --lumi-sys-color--on-surface-low: var(--cg-border-hairline) !important;
  --lumi-sys-color-acc-color--accent: var(--cg-fg-primary) !important;
  --lumi-sys-color-acc-color--accent-container: var(--cg-bg-hover-solid) !important;
  --lumi-sys-color-acc-color--accent-fixed: var(--cg-voice-bg) !important;
  --lumi-sys-color-states--hover-on-surface: var(--cg-bg-hover) !important;
  --lumi-sys-color-states--focus-on-surface: var(--cg-bg-hover) !important;
  --lumi-sys-color-states--pressed-on-surface: var(--cg-bg-active) !important;
  --lumi-sys-color--code-background: var(--cg-bg-code) !important;
  --lumi-sys-color--code-primary-text: var(--cg-code-text) !important;
  --lumi-sys-color--code-grey-text: var(--cg-code-comment) !important;
  --lumi-sys-color--code-green-text: var(--cg-code-string) !important;
  --lumi-sys-color--code-purple-text: var(--cg-code-keyword) !important;
  --lumi-sys-color--code-yellow-text: var(--cg-code-class) !important;
  --lumi-sys-color--code-red-text: var(--cg-code-var) !important;
  --lumi-sys-color--code-blue-text: var(--cg-code-attr) !important;
  --lumi-sys-color--code-turquoise-text: var(--cg-code-attr) !important;
  --lumi-sys-color--code-pink-text: var(--cg-code-keyword) !important;
  --lumi-sys-color--code-citron-text: var(--cg-code-literal) !important;

  /* --bard-color-* */
  --bard-color-surface-dim-tmp: var(--cg-bg-page) !important;
  --bard-color-synthetic--chat-window-surface: var(--cg-bg-page) !important;
  --bard-color-synthetic--chat-window-surface-container: var(--cg-bg-page) !important;
  --bard-color-synthetic--chat-window-surface-container-high: var(--cg-bg-elevated) !important;
  --bard-color-synthetic--chat-window-surface-container-highest: var(--cg-bg-hover-solid) !important;
  --bard-color-synthetic--mat-card-background: var(--cg-bg-elevated) !important;
  --bard-color-sidenav-background-desktop: var(--cg-bg-sidebar) !important;
  --bard-color-sidenav-background-mobile: var(--cg-bg-sidebar) !important;
  --bard-color-sidenav-mobile-controls: var(--cg-fg-secondary) !important;
  --bard-color-sidenav-scrim: var(--cg-bg-scrim) !important;
  --bard-color-sidenav-tile-background-aurora: var(--cg-bg-elevated) !important;
  --bard-color-sidenav-tile-text-aurora: var(--cg-fg-secondary) !important;
  --bard-color-custom-primary-container: var(--cg-bg-hover-solid) !important;
  --bard-color-on-tonal-container: var(--cg-fg-primary) !important;
  --bard-color-draft-chip-background: var(--cg-bg-elevated) !important;
  --bard-color-response-container-flipped-background: var(--cg-bg-elevated) !important;
  --bard-color-mode-switcher-container: var(--cg-bg-elevated) !important;
  --bard-color-mode-switcher-slider: var(--cg-bg-hover-solid) !important;
  --bard-color-footer-background: var(--cg-bg-page) !important;
  --bard-color-inverse-primary-background: var(--cg-fg-primary) !important;
  --bard-color-neutral-90: var(--cg-bg-hover-solid) !important;
  --bard-color-neutral-95: var(--cg-bg-elevated) !important;
  --bard-color-neutral-96: var(--cg-bg-page) !important;
  --bard-color-surface-3-opacity-11: var(--cg-bg-hover) !important;
  --bard-color-surface-5-opacity-14: var(--cg-bg-active) !important;
  --bard-color-surface-tint: transparent !important;
  --bard-color-sos-footer: var(--cg-fg-secondary) !important;
  --bard-color-code-comment: var(--cg-code-comment) !important;
  --bard-color-code-string: var(--cg-code-string) !important;
  --bard-color-code-quotes-and-meta: var(--cg-code-attr) !important;
  --bard-color-code-literal: var(--cg-code-literal) !important;
  --bard-color-code-class: var(--cg-code-class) !important;
  --bard-color-code-variables: var(--cg-code-var) !important;

  /* Angular Material system tokens */
  --mat-app-background-color: var(--cg-bg-page) !important;
  --mat-app-text-color: var(--cg-fg-primary) !important;
  --mat-sys-on-surface: var(--cg-fg-primary) !important;
  --mat-divider-color: var(--cg-border-hairline) !important;
  --mdc-theme-surface: var(--cg-bg-page) !important;
  --mdc-theme-on-surface: var(--cg-fg-primary) !important;
  --mat-menu-container-color: var(--cg-bg-menu) !important;
  --mat-menu-item-label-text-color: var(--cg-fg-primary) !important;
  --mat-menu-item-icon-color: var(--cg-fg-secondary) !important;
  --mat-menu-item-hover-state-layer-color: var(--cg-bg-hover) !important;
  --mat-list-list-item-label-text-color: var(--cg-fg-primary) !important;
  --mat-list-list-item-leading-icon-color: var(--cg-fg-primary) !important;
  --mat-list-list-item-hover-label-text-color: var(--cg-fg-primary) !important;
  --mat-list-list-item-hover-state-layer-color: var(--cg-bg-hover) !important;
  --mat-dialog-container-color: var(--cg-bg-dialog) !important;
  --mat-dialog-subhead-color: var(--cg-fg-primary) !important;
  --mat-dialog-supporting-text-color: var(--cg-fg-secondary) !important;
  --mat-ripple-color: rgba(128, 128, 128, 0.14) !important;
}

/* ============================================================================
 * 3. Base Shell, Canvas, Glow Removal & Safe Typography
 *    (CRITICAL: Never override font-family on generic <span> elements because
 *     Gemini Island renders Luminous/Google Symbols inside plain <span> tags!)
 * ============================================================================ */
html[data-cg-theme],
html[data-cg-theme] body {
  background: var(--cg-bg-page) !important;
  background-color: var(--cg-bg-page) !important;
  color: var(--cg-fg-primary) !important;
  font-family: var(--cg-font-sans) !important;
  -webkit-font-smoothing: antialiased !important;
  -moz-osx-font-smoothing: grayscale !important;
}

html[data-cg-theme] :is(
  chat-app, main.chat-app, bard-sidenav-container, bard-sidenav-content,
  declared-route-island-page, [data-test-id="chat-container"],
  [data-test-id="chat-split-layout"], [data-test-id="chat-split-transcript-column"],
  .content-wrapper, .main-content, .content-container,
  scheduled-tasks-tab, .autosuggest-scrim,
  chat-window, chat-window-content, .chat-container,
  .chat-history-scroll-container, #chat-history, infinite-scroller.chat-history,
  .zero-state-container, .modular-zero-state-container
) {
  background: var(--cg-bg-page) !important;
  background-color: var(--cg-bg-page) !important;
  background-image: none !important;
  color: var(--cg-fg-primary) !important;
}

/* Remove Gemini Island radial-gradient blue ambient glow (semantic, hash-free) */
html[data-cg-theme] [data-test-id="chat-container"] > div > div:first-child:not(:has(button, a, [role="textbox"], [data-test-id])) {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
  background: transparent !important;
  background-image: none !important;
}

/* Mobile / narrow header underlay must match active theme canvas cleanly without ghosting text */
html[data-cg-theme] [data-testid="chat-header-underlay"] {
  background: linear-gradient(to bottom, var(--cg-bg-page) 0%, var(--cg-bg-page) 64%, transparent 100%) !important;
  background-color: transparent !important;
  background-image: linear-gradient(to bottom, var(--cg-bg-page) 0%, var(--cg-bg-page) 64%, transparent 100%) !important;
  mask-image: none !important;
  -webkit-mask-image: none !important;
}

/* Mobile footer disclaimer directly below action bar inside model-response */
html[data-cg-theme] [data-test-id="model-response"] :is([data-testid="chat-response-action-bar"], [role="toolbar"]) + p {
  font-size: 11px !important;
  font-weight: 400 !important;
  line-height: 16px !important;
  color: var(--cg-fg-tertiary) !important;
  text-align: center !important;
}

/* Align collapsed mobile user-prompt fade cleanly to 3 full 24px lines (no half-cut text) */
html[data-cg-theme] [data-test-id="user-query"]:has(button[aria-label="展开"], button[aria-label*="Expand"]) [data-testid="user-prompt-content"] {
  max-height: 98px !important;
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 64px, transparent 92px) !important;
  mask-image: linear-gradient(to bottom, #000 0%, #000 64px, transparent 92px) !important;
}

/* Lift floating switcher above mobile composer so it never covers mic/send buttons */
@media (max-width: 799px) {
  #cg-theme-replica-switcher {
    right: 10px !important;
    bottom: 72px !important;
  }
}

/* Remove Gemini lr26 / classic ambient glows & bottom fades */
html[data-cg-theme] :is(
  .lm-glow, .lm-glow::before, .lm-glow::after,
  .diwali-stage-overlay, .aurora-background,
  .input-gradient, .input-gradient::before, .input-gradient::after,
  .overlay-input-gradient::before, .overlay-input-gradient::after,
  .chat-history.lm.overlay-input-gradient::after
) {
  background: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
  opacity: 0 !important;
  pointer-events: none !important;
}

/* Safe typography normalization: target semantic text containers, never icon spans */
html[data-cg-theme] :is(
  p, h1, h2, h3, h4, h5, h6, li, td, th, dt, dd, blockquote, label, input, textarea,
  [data-test-id="prompt-input"],
  [data-test-id="conversation-title"],
  [data-test-id="new-chat-button"],
  [data-test-id="desktop-get-app-button"],
  .gds-display-l, .gds-display-m, .gds-display-s,
  .gds-headline-l, .gds-headline-m, .gds-headline-s,
  .gds-title-l, .gds-title-l-emphasized,
  .gds-body-l, .gds-body-m, .gds-body-m-alt, .gds-body-s,
  .gds-emphasized-body-xl, .gds-emphasized-body-l, .gds-emphasized-body-m, .gds-emphasized-body-s
) {
  font-family: var(--cg-font-sans) !important;
}

/* KaTeX math fonts are preserved automatically because typography normalization
 * only targets outer semantic containers (never generic <span> or .katex).
 * Do NOT set font-family: unset on .katex — it inherits sans-serif and breaks math glyphs. */

html[data-cg-theme] :is(mat-icon, .mat-icon, [data-mat-icon-type="font"], [data-mat-icon-namespace="lumi-symbols"]) {
  font-family: "Luminous Symbols", "Google Symbols", "Material Symbols Outlined", "Material Icons" !important;
}

html[data-cg-theme] :is([data-mat-icon-namespace="google-symbols"], .google-symbols) {
  font-family: "Google Symbols", "Material Symbols Outlined", "Luminous Symbols" !important;
}

/* Kill Material ripple blobs for instant ChatGPT tint feedback */
html[data-cg-theme] :is(.mat-ripple, .mat-mdc-button-ripple, .mat-mdc-focus-indicator, .mdc-button__ripple, .mdc-icon-button__ripple) {
  display: none !important;
}

/* ============================================================================
 * 4. Left Sidebar (340px wide desktop / 260px desktop, #000 / #fcfcfc, 8px rows)
 * ============================================================================ */
html[data-cg-theme] :is(
  bard-sidenav, .bard-sidenav, [data-test-id="side-nav"],
  sidenav-island-host, side-navigation-content,
  .sidenav-with-history-container, .overflow-container, sidenav-mavatar-footer
) {
  background: var(--cg-bg-sidebar) !important;
  background-color: var(--cg-bg-sidebar) !important;
  background-image: none !important;
  color: var(--cg-fg-primary) !important;
}

@media (min-width: 800px) {
  html[data-cg-theme] chat-app.side-nav-open:not(.mobile) bard-sidenav:not(.collapsed) {
    width: var(--cg-sidebar-width) !important;
    min-width: var(--cg-sidebar-width) !important;
    max-width: var(--cg-sidebar-width) !important;
  }

  /* Ensure Gemini Island inner side-nav fills the widened 340px sidebar cleanly */
  html[data-cg-theme] chat-app.side-nav-open:not(.mobile) bard-sidenav:not(.collapsed) :is(
    sidenav-island-host,
    sidenav-island-host > div,
    sidenav-island-host > div > div,
    [data-test-id="side-nav"],
    [data-test-id="side-nav"] > div
  ) {
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
    color: var(--cg-fg-primary) !important;
  }

  /* Match ChatGPT's exact 1px vertical hairline on <main> left edge */
  html[data-cg-theme] chat-app:not(.mobile) bard-sidenav-content {
    border-left: 1px solid var(--cg-border-divider) !important;
    box-shadow: none !important;
  }
}

/* Sidebar top logo & monochrome wordmark */
html[data-cg-theme] :is(
  bard-sidenav a[aria-label="发起新对话"] .gemini-spark-icon,
  bard-sidenav a[aria-label*="New chat"] .gemini-spark-icon,
  bard-sidenav svg[class*="spark"],
  .sidenav-header-buttons svg,
  bard-logo svg, bard-logo img, .gemini-spark-header
) {
  filter: var(--cg-logo-filter) !important;
}

html[data-cg-theme] bard-sidenav a[aria-label="发起新对话"],
html[data-cg-theme] bard-sidenav a[aria-label*="New chat"],
html[data-cg-theme] :is(bard-logo .bard-text, [data-test-id="bard-text"], .enable-aurora) {
  background: none !important;
  background-image: none !important;
  -webkit-background-clip: initial !important;
  background-clip: initial !important;
  -webkit-text-fill-color: var(--cg-fg-primary) !important;
  color: var(--cg-fg-primary) !important;
  font-weight: 600 !important;
  letter-spacing: -0.02em !important;
}

/* Sidebar top icon buttons (Search + Collapse + Collapsed-rail Expand) — transparent circular ghost */
html[data-cg-theme] bard-sidenav :is(
  button[data-test-id="side-nav-close-button"],
  button[data-test-id="side-nav-open-button"],
  button[aria-label="搜索对话内容"],
  button[aria-label*="Search"],
  .close-sidenav-button button
),
html[data-cg-theme] :is([data-test-id="side-nav-menu-button"] button, side-nav-menu-button button) {
  width: 34px !important;
  height: 34px !important;
  min-width: 34px !important;
  min-height: 34px !important;
  padding: 0 !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  background-color: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: none !important;
  box-shadow: none !important;
  transition: background-color 120ms ease, color 120ms ease !important;
}

html[data-cg-theme] bard-sidenav :is(
  span:has(> button[data-test-id="side-nav-close-button"]),
  span:has(> button[data-test-id="side-nav-open-button"]),
  button[data-test-id="side-nav-close-button"] span,
  button[data-test-id="side-nav-open-button"] span
),
html[data-cg-theme] [data-test-id="side-nav"] div[style*="--x-height: 56px"] > span > span > span[aria-hidden="true"] {
  background: transparent !important;
  background-color: transparent !important;
  box-shadow: none !important;
  color: var(--cg-fg-tertiary) !important;
}

html[data-cg-theme] bard-sidenav :is(
  button[data-test-id="side-nav-close-button"],
  button[data-test-id="side-nav-open-button"],
  button[aria-label="搜索对话内容"],
  button[aria-label*="Search"],
  .close-sidenav-button button
):hover,
html[data-cg-theme] :is([data-test-id="side-nav-menu-button"] button, side-nav-menu-button button):hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] bard-sidenav :is(
  button[data-test-id="side-nav-close-button"],
  button[data-test-id="side-nav-open-button"]
):hover span {
  background: transparent !important;
  color: var(--cg-fg-primary) !important;
}

/* Gemini Island sidebar navigation & history rows (ChatGPT exact 8px radius, 35px height, 14px) */
html[data-cg-theme] [data-test-id="side-nav"] :is(
  a[href="/agent"],
  a[href="/app"],
  a[href="/library"],
  a[href="/scheduled"],
  a[href="/students"],
  a[href^="/app/"],
  a[href^="/notebook"],
  button[aria-label="更多导航选项"],
  [data-test-id="new-chat-button"]
) {
  min-height: var(--cg-nav-item-height) !important;
  height: var(--cg-nav-item-height) !important;
  border-radius: var(--cg-nav-item-radius) !important;
  color: var(--cg-fg-nav) !important;
  font-size: 14px !important;
  font-weight: 400 !important;
  line-height: 20px !important;
  letter-spacing: -0.005em !important;
  box-shadow: none !important;
  border: none !important;
  transition: background-color 100ms ease, color 100ms ease !important;
}

/* Active sidebar link across ALL Island routes (/app, /agent, /library, /scheduled, /students, /notebook) */
html[data-cg-theme] [data-test-id="side-nav"] a:is([aria-current="page"], [data-status="active"]),
html[data-cg-theme] [data-test-id="new-chat-button"]:is([aria-current="page"], [data-status="active"]) {
  background: var(--cg-bg-active-nav) !important;
  background-color: var(--cg-bg-active-nav) !important;
  color: var(--cg-fg-primary) !important;
  border-radius: var(--cg-nav-item-radius) !important;
}

html[data-cg-theme] [data-test-id="side-nav"] a:is([aria-current="page"], [data-status="active"]) * {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-test-id="side-nav"] :is(
  a[href="/agent"],
  a[href="/app"],
  a[href="/library"],
  a[href="/scheduled"],
  a[href="/students"],
  a[href^="/app/"],
  a[href^="/notebook"],
  button[aria-label="更多导航选项"]
):hover,
html[data-cg-theme] [data-test-id="conversation"]:hover a {
  background: var(--cg-bg-hover) !important;
  background-color: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
  border-radius: var(--cg-nav-item-radius) !important;
}

/* Conversation rows in sidebar — active row matches ChatGPT rgba(255,255,255,0.1) + 8px */
html[data-cg-theme] [data-test-id="conversation"] {
  border-radius: var(--cg-nav-item-radius) !important;
  background: transparent !important;
}

html[data-cg-theme] [data-test-id="conversation"] a,
html[data-cg-theme] [data-test-id="conversation-title"] {
  font-size: 14px !important;
  font-weight: 400 !important;
  line-height: 20px !important;
  color: var(--cg-fg-nav) !important;
}

html[data-cg-theme] [data-test-id="conversation"]:hover [data-test-id="conversation-title"] {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-test-id="conversation"] a:is([aria-current="page"], [data-status="active"]),
html[data-cg-theme] [data-test-id="conversation"][aria-current="page"] {
  background: var(--cg-bg-active-nav) !important;
  background-color: var(--cg-bg-active-nav) !important;
  color: var(--cg-fg-primary) !important;
  border-radius: var(--cg-nav-item-radius) !important;
}

html[data-cg-theme] [data-test-id="conversation"] a:is([aria-current="page"], [data-status="active"]) [data-test-id="conversation-title"] {
  color: var(--cg-fg-primary) !important;
}

/* Sidebar section headers ("Notebooks", "全部") */
html[data-cg-theme] [data-test-id="side-nav"] :is(
  button[aria-label*="展开/收起"],
  button[aria-label*="Expand"],
  button[aria-label*="Collapse"],
  .title-container, .section-header, .chat-history-header
),
html[data-cg-theme] [data-test-id="side-nav"] :is(
  button[aria-label*="展开/收起"],
  button[aria-label*="Expand"],
  button[aria-label*="Collapse"]
) * {
  color: var(--cg-fg-tertiary) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  background: transparent !important;
  border-radius: var(--cg-nav-item-radius) !important;
}

/* Sidebar bottom account link & tier subtitle ("Pro" / "Ultra") */
html[data-cg-theme] [data-test-id="side-nav"] a[href*="SignOutOptions"] {
  color: var(--cg-fg-primary) !important;
  border-radius: var(--cg-nav-item-radius) !important;
}

html[data-cg-theme] [data-test-id="side-nav"] a[href*="SignOutOptions"] div > div:last-child,
html[data-cg-theme] [data-test-id="side-nav"] a[href*="SignOutOptions"] div > div:last-child * {
  color: var(--cg-fg-tertiary) !important;
}

html[data-cg-theme] [data-test-id="side-nav"] button[aria-label="过滤"],
html[data-cg-theme] [data-test-id="side-nav"] button[aria-label="过滤"] * {
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
}

html[data-cg-theme] [data-test-id="side-nav"] button[aria-label="过滤"]:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-test-id="actions-menu-button"],
html[data-cg-theme] [data-test-id="settings-and-help-button"] {
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] [data-test-id="actions-menu-button"]:hover,
html[data-cg-theme] [data-test-id="settings-and-help-button"]:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Sidebar classic/lr26 nav items fallback */
html[data-cg-theme] bard-sidenav mat-nav-list.gds-sidenav-list,
html[data-cg-theme] bard-sidenav mat-action-list.desktop-controls {
  padding: 0 6px !important;
}

html[data-cg-theme] bard-sidenav :is(
  gem-nav-list-item > a, gem-nav-list-item > button,
  a.gem-nav-list-item, button.gem-nav-list-item,
  .side-nav-action-button, side-nav-action-button a, side-nav-action-button button
) {
  min-height: var(--cg-nav-item-height) !important;
  height: var(--cg-nav-item-height) !important;
  padding: 0 10px !important;
  margin: 1px 0 !important;
  border-radius: var(--cg-nav-item-radius) !important;
  background: transparent !important;
  color: var(--cg-fg-nav) !important;
  font-size: 14px !important;
  font-weight: 400 !important;
  line-height: 20px !important;
  box-shadow: none !important;
  border: none !important;
  transition: background-color 100ms ease !important;
}

html[data-cg-theme] bard-sidenav :is(
  gem-nav-list-item > a, gem-nav-list-item > button,
  a.gem-nav-list-item, button.gem-nav-list-item,
  .side-nav-action-button, side-nav-action-button a, side-nav-action-button button
):hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] bard-sidenav .leading-icon-container {
  width: 20px !important;
  height: 20px !important;
}

html[data-cg-theme] bard-sidenav .sidenav-with-history-container.expanded .leading-icon-container {
  margin-right: 8px !important;
}

/* Sidebar bottom footer (signed-out lr26 buttons) */
html[data-cg-theme] sidenav-mavatar-footer {
  border-top: 1px solid var(--cg-border-divider) !important;
  padding: 12px !important;
}

html[data-cg-theme] sidenav-mavatar-footer :is(.mavatar-sign-in-button button, .mavatar-get-app-button button) {
  min-height: 40px !important;
  height: 40px !important;
  border-radius: var(--cg-pill-radius) !important;
  font-size: 14px !important;
  font-weight: 500 !important;
  box-shadow: none !important;
  transition: background-color 120ms ease !important;
}

html[data-cg-theme] sidenav-mavatar-footer .mavatar-sign-in-button button {
  background: var(--cg-bg-subtle-btn) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid transparent !important;
}

html[data-cg-theme] sidenav-mavatar-footer .mavatar-sign-in-button button:hover {
  background: var(--cg-bg-subtle-btn-hover) !important;
}

html[data-cg-theme] sidenav-mavatar-footer .mavatar-sign-in-button button:active {
  background: var(--cg-bg-subtle-btn-active) !important;
}

html[data-cg-theme] sidenav-mavatar-footer .mavatar-get-app-button button {
  background: transparent !important;
  color: var(--cg-fg-secondary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
}

html[data-cg-theme] sidenav-mavatar-footer .mavatar-get-app-button button:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* ============================================================================
 * 5. Top Bar (Transparent, Quiet Monochrome Controls matching ChatGPT 2026)
 * ============================================================================ */
html[data-cg-theme] :is(top-bar-actions, .top-bar-actions) {
  min-height: var(--cg-header-height) !important;
  background: transparent !important;
  box-shadow: none !important;
  border: none !important;
}

/* Island top-right "下载应用" pill & temporary chat icon */
html[data-cg-theme] [data-test-id="desktop-get-app-button"] {
  height: 32px !important;
  min-height: 32px !important;
  padding: 0 12px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  background-color: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  box-shadow: none !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  transition: background-color 120ms ease, color 120ms ease !important;
}

html[data-cg-theme] [data-test-id="desktop-get-app-button"] * {
  color: inherit !important;
  background: transparent !important;
}

html[data-cg-theme] [data-test-id="desktop-get-app-button"]:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-test-id="temp-chat-button"] {
  width: 36px !important;
  height: 36px !important;
  min-width: 36px !important;
  min-height: 36px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: none !important;
  transition: background-color 120ms ease, color 120ms ease !important;
}

html[data-cg-theme] [data-test-id="temp-chat-button"]:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Island conversation view top-right controls (device / plan pill / menu) */
html[data-cg-theme] :is([data-test-id="remy-device-indicator"], [data-test-id="conversation-actions-menu-icon-button"]) {
  width: 36px !important;
  height: 36px !important;
  min-width: 36px !important;
  min-height: 36px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: none !important;
}

html[data-cg-theme] :is([data-test-id="remy-device-indicator"], [data-test-id="conversation-actions-menu-icon-button"]):hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-test-id="remy-plan-pill"] {
  height: 26px !important;
  min-height: 26px !important;
  padding: 0 10px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  font-size: 12px !important;
  font-weight: 500 !important;
}

html[data-cg-theme] [data-test-id="remy-plan-pill"]:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Signed-out lr26 primary & secondary pills */
html[data-cg-theme] top-bar-actions :is(.gem-button-type-accent button, button.mat-tonal-button.gds-upsell-button, a[data-test-id="sign-in-button"]) {
  min-height: 38px !important;
  height: 38px !important;
  padding: 0 14px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: var(--cg-fg-primary) !important;
  color: var(--cg-fg-inverted) !important;
  border: 0 !important;
  box-shadow: none !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  transition: opacity 120ms ease !important;
}

html[data-cg-theme] top-bar-actions .gem-button-type-accent button:hover {
  opacity: 0.88 !important;
}

html[data-cg-theme] top-bar-actions :is(.gem-button-type-tonal button, .gem-button-type-outlined button) {
  min-height: 38px !important;
  height: 38px !important;
  padding: 0 14px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: var(--cg-bg-elevated) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-chip) !important;
  box-shadow: none !important;
  font-size: 14px !important;
  font-weight: 600 !important;
}

/* Header model picker pill fallback */
html[data-cg-theme] .pill-ui-logo-container.in-header :is(.logo-pill-btn, button[data-test-id="bard-mode-menu-button"]) {
  height: 40px !important;
  padding: 0 12px !important;
  border-radius: 10px !important;
  background: transparent !important;
  color: var(--cg-fg-primary) !important;
  border: none !important;
  box-shadow: none !important;
  font-size: 18px !important;
  font-weight: 500 !important;
}

/* ============================================================================
 * 6. Zero-State Greeting (24px / 400 / 28.8px, exact ChatGPT logged-in spec)
 * ============================================================================ */
html[data-cg-theme] :is(
  [data-test-id="chat-container"] h1:not(.markdown h1):not([aria-label="Agent"]),
  [data-test-id="chat-split-transcript-column"] h1:not([aria-label="Agent"]),
  zero-state-takeover-greeting .greeting-headline,
  h1.greeting-headline,
  .hello-text,
  .modular-zero-state-container h1
) {
  font-size: 24px !important;
  font-weight: 400 !important;
  line-height: 28.8px !important;
  letter-spacing: normal !important;
  color: var(--cg-fg-primary) !important;
  -webkit-text-fill-color: var(--cg-fg-primary) !important;
  background: none !important;
  background-image: none !important;
  text-align: center !important;
  margin-bottom: 0 !important;
}

html[data-cg-theme] [data-test-id="chat-container"] div:has(> h1:not(.markdown h1)):not(:has([aria-label="Agent"])) {
  margin-bottom: -14px !important;
}

html[data-cg-theme] :is(.greeting-cta button, gem-button.greeting-cta button, .suggestions-container-zero-state li, .suggestion-card) {
  min-height: 40px !important;
  padding: 0 14px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: var(--cg-bg-composer) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-chip) !important;
  box-shadow: none !important;
  font-size: 14px !important;
  font-weight: 500 !important;
}

html[data-cg-theme] :is(.greeting-cta button:hover, .suggestions-container-zero-state li:hover, .suggestion-card:hover) {
  background: var(--cg-bg-hover-solid) !important;
}

/* Subtle Chat / Task segmented toggle below Island composer */
html[data-cg-theme] [data-test-id="chat-container"] :is(
  [role="tablist"][aria-label="对话模式"],
  div:has(> span + button + button):not(:has(form)):not(:has([data-test-id]))
) {
  background: transparent !important;
  border: none !important;
}

html[data-cg-theme] [data-test-id="chat-container"] :is(
  [role="tablist"][aria-label="对话模式"],
  div:has(> span + button + button):not(:has(form)):not(:has([data-test-id]))
) > span {
  background: var(--cg-bg-composer) !important;
  background-color: var(--cg-bg-composer) !important;
  box-shadow: var(--cg-composer-shadow) !important;
  border: var(--cg-composer-border) !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] [data-test-id="chat-container"] :is(
  [role="tablist"][aria-label="对话模式"],
  div:has(> span + button + button):not(:has(form)):not(:has([data-test-id]))
) > button {
  height: 32px !important;
  min-height: 32px !important;
  font-size: 13px !important;
  font-weight: 400 !important;
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
}

html[data-cg-theme] [data-test-id="chat-container"] :is(
  [role="tablist"][aria-label="对话模式"],
  div:has(> span + button + button):not(:has(form)):not(:has([data-test-id]))
) > button:is([aria-selected="true"], [aria-pressed="true"]) {
  color: var(--cg-fg-primary) !important;
  font-weight: 500 !important;
}

html[data-cg-theme] [data-test-id="chat-container"] :is(
  [role="tablist"][aria-label="对话模式"],
  div:has(> span + button + button):not(:has(form)):not(:has([data-test-id]))
) > button:hover {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] chat-spark-toggle button {
  min-height: 32px !important;
  padding: 0 12px !important;
  border-radius: var(--cg-pill-radius) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
  border: 1px solid transparent !important;
  box-shadow: none !important;
}

html[data-cg-theme] chat-spark-toggle button:is([aria-pressed="true"], [aria-selected="true"], .selected, .active) {
  background: var(--cg-bg-composer) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
}

/* ============================================================================
 * 7. Composer Pill (Exact 768x52, #1b1b1b dark / #fff light, 26px radius, inner rim)
 * ============================================================================ */
/* Widen Gemini Island's 660px ancestor cap to ChatGPT's exact 768px (never hijack Agent dock/shell) */
html[data-cg-theme] div:has(> div > div > div > form [data-test-id="prompt-input"]):not([data-testid="vega-shell"]):not(:has(> [data-testid="vega-composer"])) {
  max-width: var(--cg-chat-max-width) !important;
  width: 100% !important;
}

/* Solid bottom fade dock behind composer so scrolled chat never bleeds through */
html[data-cg-theme] [data-test-id="chat-container"] div:has(> div > div > div > div > form [data-test-id="prompt-input"]):not([data-testid="vega-shell"]) {
  background: linear-gradient(to bottom, transparent 0%, var(--cg-bg-page) 24%, var(--cg-bg-page) 100%) !important;
  padding-top: 24px !important;
}

/* Strip Gemini's hardcoded dark-theme ::before gradient mask on the bottom dock */
html[data-cg-theme] [data-test-id="chat-container"] div:has(> div > div > div > div > form [data-test-id="prompt-input"]):not([data-testid="vega-shell"])::before,
html[data-cg-theme] [data-test-id="chat-container"] div:has(> div > div > div > div > form [data-test-id="prompt-input"]):not([data-testid="vega-shell"])::after {
  background: none !important;
  background-image: none !important;
  content: none !important;
}

/* Island bottom disclaimer under composer (exact ChatGPT 11px muted style) */
html[data-cg-theme] [data-test-id="chat-container"] div:has(> div > div > div > div > form [data-test-id="prompt-input"]):not([data-testid="vega-shell"]) p:not([data-test-id="prompt-input"] p) {
  color: var(--cg-fg-tertiary) !important;
  font-size: 11px !important;
  line-height: 16px !important;
}

/* Attached device chip inside Island composer (e.g. "COLDSHINE x") */
html[data-cg-theme] :is(
  [data-test-id="device-picker-chip"],
  form:has([data-test-id="prompt-input"]) div:has(> button[aria-label="移除设备"]),
  form:has([data-test-id="prompt-input"]) div:has(> button[aria-label*="Remove device"])
) {
  height: 28px !important;
  min-height: 28px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-secondary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  font-size: 13px !important;
  font-weight: 400 !important;
}

html[data-cg-theme] :is(
  [data-test-id="device-picker-chip"] *,
  form:has([data-test-id="prompt-input"]) div:has(> button[aria-label="移除设备"]) *,
  form:has([data-test-id="prompt-input"]) div:has(> button[aria-label*="Remove device"]) *
) {
  color: var(--cg-fg-secondary) !important;
}

html[data-cg-theme] :is(
  [data-test-id="device-chip-close"],
  [data-test-id="device-chip-close"] *,
  button[aria-label="移除设备"],
  button[aria-label="移除设备"] *,
  button[aria-label*="Remove device"],
  button[aria-label*="Remove device"] *
) {
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
}

html[data-cg-theme] :is([data-test-id="device-chip-close"], button[aria-label="移除设备"], button[aria-label*="Remove device"]):hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] div:has(> form [data-test-id="prompt-input"]),
html[data-cg-theme] form:has([data-test-id="prompt-input"]) {
  max-width: var(--cg-chat-max-width) !important;
  width: 100% !important;
}

/* Island composer pill container */
html[data-cg-theme] form:has([data-test-id="prompt-input"]) > div {
  min-height: var(--cg-composer-min-height) !important;
  padding: 6px 8px 6px 8px !important;
  background: var(--cg-bg-composer) !important;
  background-color: var(--cg-bg-composer) !important;
  border: var(--cg-composer-border) !important;
  border-radius: var(--cg-composer-radius) !important;
  box-shadow: var(--cg-composer-shadow) !important;
  color: var(--cg-fg-primary) !important;
  transition: box-shadow 140ms ease, border-color 140ms ease !important;
}

html[data-cg-theme] form:has([data-test-id="prompt-input"]) > div:focus-within {
  box-shadow: var(--cg-composer-shadow-focus) !important;
}

/* Island prompt textbox & placeholder */
html[data-cg-theme] [data-test-id="prompt-input"] {
  font-size: 16px !important;
  font-weight: 400 !important;
  line-height: 24px !important;
  color: var(--cg-fg-primary) !important;
  caret-color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] form:has([data-test-id="prompt-input"]) [data-test-id="prompt-input"] ~ span,
html[data-cg-theme] form:has([data-test-id="prompt-input"]) div:has(> [data-test-id="prompt-input"]) > span:first-child,
html[data-cg-theme] form:has([data-test-id="prompt-input"]) div:has(> [data-test-id="prompt-input"]) > span:first-child * {
  font-size: 16px !important;
  font-weight: 400 !important;
  line-height: 24px !important;
  color: var(--cg-fg-placeholder) !important;
}

/* Island composer buttons (+ / mic / model picker) */
html[data-cg-theme] form:has([data-test-id="prompt-input"]) :is(
  button[aria-label*="打开输入菜单"],
  button[aria-label*="上传"],
  button[aria-label*="Upload"],
  button[aria-label="语音输入"],
  button[aria-label*="Dictate"]
) {
  width: 36px !important;
  height: 36px !important;
  min-width: 36px !important;
  min-height: 36px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: none !important;
  box-shadow: none !important;
  transition: background-color 120ms ease, color 120ms ease !important;
}

html[data-cg-theme] form:has([data-test-id="prompt-input"]) :is(
  button[aria-label*="打开输入菜单"],
  button[aria-label*="上传"],
  button[aria-label*="Upload"],
  button[aria-label="语音输入"],
  button[aria-label*="Dictate"]
):hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Model picker pill inside composer ("Neon v" -> matches live ChatGPT 2026 "Instant" borderless pill) */
html[data-cg-theme] [data-test-id="bard-mode-menu-button"] {
  height: 36px !important;
  min-height: 36px !important;
  padding: 0 12px 0 14px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: 1px solid transparent !important;
  box-shadow: none !important;
  font-size: 16px !important;
  font-weight: 400 !important;
  transition: background-color 120ms ease, color 120ms ease !important;
}

html[data-cg-theme] [data-test-id="bard-mode-menu-button"] * {
  color: inherit !important;
}

html[data-cg-theme] [data-test-id="bard-mode-menu-button"]:hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
  border-color: transparent !important;
}

/* Classic lr26 composer fallback */
html[data-cg-theme] :is(input-container, .input-area-container) {
  background: transparent !important;
  background-image: none !important;
}

html[data-cg-theme] :is(input-area-v2, .input-area-v2) {
  max-width: var(--cg-chat-max-width) !important;
  width: 100% !important;
  margin-inline: auto !important;
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
}

/* Use :where() so nested .input-area:has(.text-input-field) cleanly strips its outer box */
html[data-cg-theme] :where(
  input-area-v2 .input-area,
  .input-area-container .text-input-field,
  fieldset.input-area-fieldset .text-input-field.simplified-input-area
) {
  min-height: var(--cg-composer-min-height) !important;
  background: var(--cg-bg-composer) !important;
  border: var(--cg-composer-border) !important;
  border-radius: var(--cg-composer-radius) !important;
  box-shadow: var(--cg-composer-shadow) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] input-area-v2 .input-area:has(.text-input-field) {
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  padding: 0 !important;
}

html[data-cg-theme] input-area-v2 .text-input-field:focus-within {
  box-shadow: var(--cg-composer-shadow-focus) !important;
}

html[data-cg-theme] :is(fieldset.input-area-fieldset, rich-textarea, rich-textarea .ql-editor) {
  border: none !important;
  outline: none !important;
  background: transparent !important;
  box-shadow: none !important;
}

html[data-cg-theme] rich-textarea .ql-editor,
html[data-cg-theme] rich-textarea .ql-editor p {
  font-size: 16px !important;
  font-weight: 400 !important;
  line-height: 24px !important;
  color: var(--cg-fg-primary) !important;
  caret-color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] rich-textarea .ql-editor.ql-blank::before {
  color: var(--cg-fg-placeholder) !important;
  opacity: 1 !important;
  font-style: normal !important;
  font-size: 16px !important;
  line-height: 24px !important;
}

/* Send & Stop buttons: ChatGPT inverted solid circle (covers Island "发送消息" & classic "发送") */
html[data-cg-theme] :is(
  form:has([data-test-id="prompt-input"]) button[aria-label*="发送"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="Send"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="停止"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="Stop"],
  .send-button-container button.send-button,
  gem-icon-button.send-button button,
  button.send-button.submit,
  button[aria-label="发送"],
  button[aria-label="Send message"],
  button[aria-label*="停止"],
  button[aria-label*="Stop response"]
) {
  width: 36px !important;
  height: 36px !important;
  min-width: 36px !important;
  min-height: 36px !important;
  padding: 0 !important;
  border-radius: var(--cg-pill-radius) !important;
  background: var(--cg-fg-primary) !important;
  background-color: var(--cg-fg-primary) !important;
  color: var(--cg-fg-inverted) !important;
  border: none !important;
  box-shadow: none !important;
  transition: opacity 120ms ease !important;
}

html[data-cg-theme] :is(
  form:has([data-test-id="prompt-input"]) button[aria-label*="发送"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="Send"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="停止"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="Stop"],
  .send-button-container button.send-button,
  gem-icon-button.send-button button,
  button.send-button.submit,
  button[aria-label="发送"],
  button[aria-label="Send message"],
  button[aria-label*="停止"],
  button[aria-label*="Stop response"]
):hover {
  opacity: 0.85 !important;
}

html[data-cg-theme] :is(
  form:has([data-test-id="prompt-input"]) button[aria-label*="发送"] *,
  form:has([data-test-id="prompt-input"]) button[aria-label*="Send"] *,
  form:has([data-test-id="prompt-input"]) button[aria-label*="停止"] *,
  form:has([data-test-id="prompt-input"]) button[aria-label*="Stop"] *,
  .send-button-container button.send-button mat-icon,
  gem-icon-button.send-button button mat-icon,
  button.send-button.submit mat-icon,
  button[aria-label*="停止"] mat-icon,
  button[aria-label*="Stop response"] mat-icon
) {
  color: var(--cg-fg-inverted) !important;
}

html[data-cg-theme] :is(.send-button-container button.send-button[disabled], gem-icon-button.send-button button[disabled]) {
  background: var(--cg-bg-active) !important;
  color: var(--cg-fg-tertiary) !important;
  opacity: 0.6 !important;
}

/* Voice / Live button: ChatGPT exact #2c67c5 blue circle */
html[data-cg-theme] :is(
  form:has([data-test-id="prompt-input"]) button[aria-label*="Live"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="语音对话"],
  form:has([data-test-id="prompt-input"]) button[data-test-id*="live"],
  input-area-v2 button[aria-label*="Live"],
  input-area-v2 button[aria-label*="语音对话"],
  input-area-v2 button[data-test-id*="live"],
  .gemini-live-button button,
  .live-button button
) {
  width: 36px !important;
  height: 36px !important;
  min-width: 36px !important;
  min-height: 36px !important;
  border-radius: var(--cg-pill-radius) !important;
  background: var(--cg-voice-bg) !important;
  background-color: var(--cg-voice-bg) !important;
  color: var(--cg-voice-fg) !important;
  border: none !important;
  box-shadow: none !important;
}

html[data-cg-theme] :is(
  form:has([data-test-id="prompt-input"]) button[aria-label*="Live"],
  form:has([data-test-id="prompt-input"]) button[aria-label*="语音对话"],
  .gemini-live-button button,
  .live-button button
):hover {
  background: var(--cg-voice-hover) !important;
}

html[data-cg-theme] :is(.gemini-live-button button mat-icon, .live-button button mat-icon) {
  color: var(--cg-voice-fg) !important;
}

/* Footer disclaimer (11px) */
html[data-cg-theme] :is(hallucination-disclaimer, hallucination-disclaimer p, .capabilities-disclaimer, [data-test-id="signed-out-disclaimer"]) {
  font-size: 11px !important;
  font-weight: 400 !important;
  line-height: 16px !important;
  color: var(--cg-fg-tertiary) !important;
  text-align: center !important;
  background: transparent !important;
}

html[data-cg-theme] hallucination-disclaimer a {
  color: var(--cg-fg-tertiary) !important;
  text-decoration: underline !important;
  text-underline-offset: 2px !important;
}

/* ============================================================================
 * 8. Conversation Turns (Island data-test-id + classic lr26 tags)
 *    Matched 1:1 against live logged-in ChatGPT 2026 conversation metrics
 * ============================================================================ */
/* Widen Gemini Island's 708px turn column to ChatGPT's exact 768px */
html[data-cg-theme] article > div:has([data-test-id="model-response"], [data-test-id="user-query"]) {
  max-width: var(--cg-chat-max-width) !important;
  width: 100% !important;
}

html[data-cg-theme] [data-test-id="model-response"] {
  margin-inline: 0 !important;
  padding-inline: 0 !important;
  background: transparent !important;
}

html[data-cg-theme] .conversation-container {
  max-width: var(--cg-chat-max-width) !important;
  margin-inline: auto !important;
  background: transparent !important;
}

html[data-cg-theme] .conversation-container :is(user-query, model-response, dual-model-response, in-place-response-shell) {
  max-width: var(--cg-chat-max-width) !important;
  width: 100% !important;
  margin-inline: auto !important;
}

/* User message bubble (Exact live ChatGPT: 22px radius, 12px 16px 14px pad, #173e76 dark / #e8f1fc light)
 * Excludes edit-mode container (:has(textarea)) and /agent vega-user-bubble rows so action bars never turn blue! */
html[data-cg-theme] :is(
  [data-test-id="user-prompt-bubble"]:not(:has(textarea)),
  [data-test-id="user-query"] > div:not([data-testid="vega-user-bubble"]) > div:first-child:not(:has(textarea)),
  .user-query-bubble-with-background,
  user-query .query-content .user-query-bubble-container
) {
  background: var(--cg-bg-user-bubble) !important;
  background-color: var(--cg-bg-user-bubble) !important;
  color: var(--cg-fg-user-bubble) !important;
  border-radius: 22px !important;
  padding: 12px 16px 14px !important;
  border: none !important;
  box-shadow: none !important;
}

html[data-cg-theme] :is(
  [data-test-id="user-prompt-bubble"]:not(:has(textarea)) p,
  [data-test-id="user-query"] > div:not([data-testid="vega-user-bubble"]) > div:first-child:not(:has(textarea)) p,
  [data-test-id="user-prompt-content"],
  user-query .query-text,
  user-query .query-text-line
) {
  font-size: 16px !important;
  font-weight: 400 !important;
  line-height: 24px !important;
  color: var(--cg-fg-user-bubble) !important;
}

html[data-cg-theme] :is(
  [data-test-id="user-prompt-collapse-toggle"],
  [data-test-id="user-query"] > div:not([data-testid="vega-user-bubble"]) > div:first-child:not(:has(textarea)) button
) {
  background: var(--cg-bg-user-bubble) !important;
  box-shadow: 0 0 0 1px var(--cg-border-hairline) !important;
  color: var(--cg-fg-user-bubble) !important;
  border-radius: var(--cg-pill-radius) !important;
}

/* Edit-prompt mode box & Cancel / Update text buttons (Exact live ChatGPT 2026 style) */
html[data-cg-theme] [data-test-id="user-query"] > div > div:first-child:has(textarea),
html[data-cg-theme] [data-test-id="user-prompt-bubble"]:has(textarea) {
  background: var(--cg-bg-composer) !important;
  background-color: var(--cg-bg-composer) !important;
  color: var(--cg-fg-primary) !important;
  border: var(--cg-composer-border) !important;
  box-shadow: var(--cg-composer-shadow) !important;
  border-radius: 22px !important;
  padding: 12px 16px 14px !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) label {
  color: var(--cg-fg-tertiary) !important;
  font-size: 13px !important;
  font-weight: 500 !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) div:has(> div > textarea) {
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
}

html[data-cg-theme] [data-test-id="user-query"] textarea {
  color: var(--cg-fg-primary) !important;
  caret-color: var(--cg-fg-primary) !important;
  background: transparent !important;
  font-size: 16px !important;
  font-weight: 400 !important;
  line-height: 24px !important;
  padding: 8px 4px !important;
  border: none !important;
  outline: none !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) {
  gap: 8px !important;
  padding-inline: 0 !important;
  padding-top: 8px !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) button {
  width: auto !important;
  min-width: 60px !important;
  height: 36px !important;
  min-height: 36px !important;
  padding: 0 16px !important;
  border-radius: var(--cg-pill-radius) !important;
  font-size: 14px !important;
  font-weight: 500 !important;
  line-height: 20px !important;
  white-space: nowrap !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  transition: background-color 120ms ease, opacity 120ms ease !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) button span {
  font-size: 14px !important;
  font-weight: 500 !important;
  white-space: nowrap !important;
  color: inherit !important;
}

/* Cancel button (secondary outlined pill) */
html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) button:first-child {
  background: var(--cg-bg-page) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-chip) !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) button:first-child:hover {
  background: var(--cg-bg-hover) !important;
}

/* Update / Save button (inverted primary pill) */
html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) button:last-child {
  background: var(--cg-fg-primary) !important;
  color: var(--cg-fg-inverted) !important;
  border: 1px solid transparent !important;
}

html[data-cg-theme] [data-test-id="user-query"]:has(textarea) > div > div:nth-child(2) button:last-child:hover {
  opacity: 0.88 !important;
}

/* Non-editing user turn icon buttons ONLY (Copy / Edit) — NEVER match text buttons! */
html[data-cg-theme] [data-test-id="user-query"]:not(:has(textarea)) > div:not([data-testid="vega-user-bubble"]) > div:nth-child(2) {
  padding-inline: 0 4px !important;
}

html[data-cg-theme] :is(
  [data-test-id="user-turn-copy-button"],
  [data-test-id="user-turn-edit-button"],
  [data-test-id="user-query"] button[aria-label="复制提示"],
  [data-test-id="user-query"] button[aria-label="修改提示"],
  [data-test-id="user-query"] button[aria-label*="Copy prompt"],
  [data-test-id="user-query"] button[aria-label*="Edit prompt"],
  user-query button.edit-button,
  user-query button[aria-label*="修改"],
  user-query button[aria-label*="Edit"]
) {
  width: 32px !important;
  height: 32px !important;
  min-width: 32px !important;
  min-height: 32px !important;
  padding: 0 !important;
  border-radius: var(--cg-pill-radius) !important;
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
}

html[data-cg-theme] :is(
  [data-test-id="user-turn-copy-button"]:hover,
  [data-test-id="user-turn-edit-button"]:hover,
  [data-test-id="user-query"] button[aria-label="复制提示"]:hover,
  [data-test-id="user-query"] button[aria-label="修改提示"]:hover,
  [data-test-id="user-query"] button[aria-label*="Copy prompt"]:hover,
  [data-test-id="user-query"] button[aria-label*="Edit prompt"]:hover,
  user-query button.edit-button:hover,
  user-query button[aria-label*="修改"]:hover,
  user-query button[aria-label*="Edit"]:hover
) {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Assistant response prose (Exact live ChatGPT: 16px / 26px / #ededed) */
html[data-cg-theme] :is(model-response, response-container, .response-container, .presented-response-container, .response-container-content) {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], message-content, .model-response-text, .markdown, .markdown-main-panel) {
  color: var(--cg-fg-prose) !important;
  font-size: 16px !important;
  font-weight: 400 !important;
  line-height: 26px !important;
  letter-spacing: normal !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) :is(p, li) {
  color: var(--cg-fg-prose) !important;
  font-size: 16px !important;
  line-height: 26px !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) :is(h1, h2, h3, h4) {
  color: var(--cg-fg-primary) !important;
  font-weight: 600 !important;
  letter-spacing: -0.015em !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) h1 { font-size: 24px !important; line-height: 32px !important; }
html[data-cg-theme] :is([data-test-id="model-response"], .markdown) h2 { font-size: 20px !important; line-height: 28px !important; margin-top: 22px !important; margin-bottom: 8px !important; }
html[data-cg-theme] :is([data-test-id="model-response"], .markdown) h3 { font-size: 18px !important; line-height: 26px !important; margin-top: 18px !important; margin-bottom: 6px !important; }
html[data-cg-theme] :is([data-test-id="model-response"], .markdown) h4 { font-size: 16px !important; line-height: 24px !important; }

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) :is(strong, b) {
  color: var(--cg-fg-primary) !important;
  font-weight: 600 !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) :is(em, i) {
  font-style: italic !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) :is(a, [data-test-id="inline-prose-link"]) {
  color: var(--cg-link-color) !important;
  text-decoration: underline !important;
  text-decoration-style: solid !important;
  text-decoration-thickness: 1px !important;
  text-underline-offset: 2px !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) blockquote {
  border-left: 2px solid var(--cg-border-chip) !important;
  padding: 2px 0 2px 14px !important;
  margin: 12px 0 !important;
  font-size: 16px !important;
  font-style: normal !important;
  line-height: 26px !important;
  color: var(--cg-fg-secondary) !important;
  background: transparent !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) blockquote::before,
html[data-cg-theme] [data-test-id="model-response"] blockquote > div[aria-hidden="true"] {
  display: none !important;
  content: none !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) blockquote :not(em, i, em *, i *) {
  font-style: normal !important;
}

html[data-cg-theme] [data-test-id="model-response"] ul > li {
  list-style-type: disc !important;
}

/* Gemini Island renders ul bullets as hollow inline <svg><circle> inside a grid marker div */
html[data-cg-theme] [data-test-id="model-response"] ul > li > div[data-hide-from-message-actions] {
  justify-content: center !important;
}

html[data-cg-theme] [data-test-id="model-response"] ul > li > div[data-hide-from-message-actions] svg {
  width: 6px !important;
  height: 6px !important;
}

html[data-cg-theme] [data-test-id="model-response"] ul > li > div[data-hide-from-message-actions] svg circle {
  fill: currentColor !important;
  stroke: none !important;
  r: 4.5 !important;
}

html[data-cg-theme] :is([data-test-id="model-response"], .markdown) hr {
  border: none !important;
  border-top: 1px solid var(--cg-border-hairline) !important;
  margin: 24px 0 !important;
}

/* Thinking steps accordion (Island latest + historical + classic) */
html[data-cg-theme] :is(
  [data-test-id="spark-thinking-steps"],
  [data-test-id="spark-thinking-steps-header"],
  [data-test-id="spark-thinking-steps-header"] *,
  [data-test-id="model-response"] > div > div > button,
  [data-test-id="model-response"] > div > div > button *,
  model-thoughts,
  .thoughts-container,
  .thoughts-header-button
) {
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  font-size: 14px !important;
  line-height: 22px !important;
  font-weight: 400 !important;
  box-shadow: none !important;
}

html[data-cg-theme] :is(
  [data-test-id="spark-thinking-steps-header"]:hover,
  [data-test-id="spark-thinking-steps-header"]:hover *,
  [data-test-id="model-response"] > div > div > button:hover,
  [data-test-id="model-response"] > div > div > button:hover *
) {
  color: var(--cg-fg-secondary) !important;
}

html[data-cg-theme] .thoughts-content {
  border-left: 2px solid var(--cg-border-hairline) !important;
  color: var(--cg-fg-secondary) !important;
  padding-left: 14px !important;
  background: transparent !important;
}

/* Action bar under model responses (ChatGPT: 32x32, 9999px, #afafaf) */
html[data-cg-theme] :is([data-test-id="chat-response-action-bar"], message-actions, .response-footer, .buttons-container-v2) {
  background: transparent !important;
  gap: 0px !important;
}

html[data-cg-theme] :is(
  [data-test-id="chat-response-action-bar"] button,
  [data-test-id="response-thumbs-up-button"],
  [data-test-id="response-thumbs-down-button"],
  [data-test-id="response-copy-button"],
  [data-test-id="response-more-button"],
  [data-test-id="model-response"] button[aria-label="答得好"],
  [data-test-id="model-response"] button[aria-label="答得不好"],
  [data-test-id="model-response"] button[aria-label="重做"],
  [data-test-id="model-response"] button[aria-label="复制回答"],
  [data-test-id="model-response"] button[aria-label="显示更多选项"],
  [data-test-id="model-response"] button[aria-label*="Good response"],
  [data-test-id="model-response"] button[aria-label*="Bad response"],
  [data-test-id="model-response"] button[aria-label*="Redo"],
  [data-test-id="model-response"] button[aria-label*="Retry"],
  [data-test-id="model-response"] button[aria-label*="Copy response"],
  [data-test-id="model-response"] button[aria-label*="Show more options"],
  message-actions button,
  .response-footer button.mdc-icon-button,
  .buttons-container-v2 button.mdc-icon-button
) {
  width: 32px !important;
  height: 32px !important;
  min-width: 32px !important;
  min-height: 32px !important;
  padding: 0 !important;
  border-radius: var(--cg-pill-radius) !important;
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
  transition: background-color 120ms ease, color 120ms ease !important;
}

html[data-cg-theme] :is(
  [data-test-id="chat-response-action-bar"] button:hover,
  [data-test-id="model-response"] button[aria-label="答得好"]:hover,
  [data-test-id="model-response"] button[aria-label="答得不好"]:hover,
  [data-test-id="model-response"] button[aria-label="重做"]:hover,
  [data-test-id="model-response"] button[aria-label="复制回答"]:hover,
  [data-test-id="model-response"] button[aria-label="显示更多选项"]:hover,
  message-actions button:hover,
  .response-footer button.mdc-icon-button:hover,
  .buttons-container-v2 button.mdc-icon-button:hover
) {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Remove harsh default focus rings on icon buttons while keeping subtle keyboard focus */
html[data-cg-theme] :is(
  [data-test-id="chat-response-action-bar"] button,
  [data-test-id="model-response"] button[aria-label],
  [data-test-id="user-query"] button[aria-label],
  [data-test-id="side-nav"] button,
  aside button,
  form:has([data-test-id="prompt-input"]) button
):focus {
  outline: none !important;
}

html[data-cg-theme] :is(
  [data-test-id="chat-response-action-bar"] button,
  [data-test-id="model-response"] button[aria-label],
  [data-test-id="user-query"] button[aria-label],
  [data-test-id="side-nav"] button,
  aside button,
  form:has([data-test-id="prompt-input"]) button
):focus-visible {
  outline: 1px solid var(--cg-border-chip) !important;
  outline-offset: -1px !important;
}

html[data-cg-theme] :is(
  source-inline-chip button,
  .citation-pill,
  [data-test-id="model-response"] button[aria-label*="引用内容的来源详情"],
  [data-test-id="model-response"] button[aria-label*="source details"]
) {
  background: var(--cg-bg-hover-solid) !important;
  color: var(--cg-fg-secondary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: var(--cg-pill-radius) !important;
  font-size: 11px !important;
}

html[data-cg-theme] :is(
  [data-test-id="model-response"] button[aria-label*="引用内容的来源详情"] *,
  [data-test-id="model-response"] button[aria-label*="source details"] *
) {
  color: var(--cg-fg-secondary) !important;
}

/* ============================================================================
 * 8B. Agent / Vega Subpage (Full-width dock, clean bubbles, theme-matched fades)
 * ============================================================================ */
html[data-cg-theme] [data-testid="vega-shell"] {
  padding-top: 0 !important;
  background: var(--cg-bg-page) !important;
  background-color: var(--cg-bg-page) !important;
  background-image: none !important;
}

html[data-cg-theme] [data-testid="chat-top-edge-fade"] {
  background: var(--cg-bg-page) !important;
  background-color: var(--cg-bg-page) !important;
}

html[data-cg-theme] [data-testid="vega-shell"] div:has(> [data-testid="vega-composer"]) {
  left: 0 !important;
  right: 0 !important;
  width: 100% !important;
  max-width: none !important;
  margin-inline: auto !important;
  justify-content: center !important;
  align-items: center !important;
  background: linear-gradient(to bottom, transparent 0%, var(--cg-bg-page) 28%, var(--cg-bg-page) 100%) !important;
  background-image: linear-gradient(to bottom, transparent 0%, var(--cg-bg-page) 28%, var(--cg-bg-page) 100%) !important;
}

html[data-cg-theme] [data-testid="vega-composer"] {
  max-width: 708px !important;
  width: 100% !important;
  margin-inline: auto !important;
}

html[data-cg-theme] [data-testid="vega-user-bubble"] [data-testid="vega-bubble-action-row"] {
  background: transparent !important;
  background-color: transparent !important;
  padding: 0 !important;
  border-radius: 0 !important;
  border: none !important;
  box-shadow: none !important;
}

html[data-cg-theme] [data-testid="vega-user-bubble"] [data-testid="user-prompt-bubble"] {
  background: var(--cg-bg-user-bubble) !important;
  background-color: var(--cg-bg-user-bubble) !important;
  color: var(--cg-fg-user-bubble) !important;
  border-radius: 22px !important;
  padding: 10px 16px !important;
  border: none !important;
  box-shadow: none !important;
}

html[data-cg-theme] [data-testid="vega-user-bubble"] [data-testid="user-prompt-bubble"] * {
  color: var(--cg-fg-user-bubble) !important;
}

html[data-cg-theme] [data-testid="vega-shell"] :is([data-testid="vega-bubble-reply-trigger"], [data-testid="vega-bubble-overflow-trigger"]) {
  background: transparent !important;
  background-color: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: none !important;
  box-shadow: none !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] [data-testid="vega-shell"] :is([data-testid="vega-bubble-reply-trigger"], [data-testid="vega-bubble-overflow-trigger"]) * {
  color: inherit !important;
}

html[data-cg-theme] [data-testid="vega-shell"] :is([data-testid="vega-bubble-reply-trigger"], [data-testid="vega-bubble-overflow-trigger"]):hover {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-testid="vega-response-bubble"] {
  background: var(--cg-bg-composer) !important;
  background-color: var(--cg-bg-composer) !important;
  border: 1px solid var(--cg-border-subtle) !important;
  border-radius: 20px !important;
  box-shadow: none !important;
  color: var(--cg-fg-prose) !important;
}

html[data-cg-theme] [data-testid="vega-response-bubble"] :is(p, li) {
  color: var(--cg-fg-prose) !important;
}

html[data-cg-theme] [data-testid="vega-response-bubble"] :is(strong, b) {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-testid="vega-timestamp-divider"],
html[data-cg-theme] [data-testid="vega-timestamp-divider"] * {
  color: var(--cg-fg-tertiary) !important;
}

html[data-cg-theme] [data-testid="subagent-browser-viewport-card"] {
  background: var(--cg-bg-composer) !important;
  background-color: var(--cg-bg-composer) !important;
  border: 1px solid var(--cg-border-subtle) !important;
  border-radius: 20px !important;
  box-shadow: none !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-testid="subagent-browser-viewport-card"] [data-testid="subagent-browser-viewport-title"] {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-testid="subagent-browser-viewport-open"] {
  background: var(--cg-bg-subtle-btn) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  box-shadow: none !important;
}

html[data-cg-theme] [data-testid="subagent-browser-viewport-open"] * {
  color: inherit !important;
}

html[data-cg-theme] [data-testid="subagent-browser-viewport-open"]:hover {
  background: var(--cg-bg-subtle-btn-hover) !important;
}

/* ============================================================================
 * 8C. Students / Learn Subpage (Clean surfaces, button contrast, flush composer)
 * ============================================================================ */
html[data-cg-theme] learn-landing-page .carousel-scrim-right {
  background: linear-gradient(90deg, transparent 0%, var(--cg-bg-page) 100%) !important;
}

html[data-cg-theme] learn-landing-page .carousel-scrim-left {
  background: linear-gradient(270deg, transparent 0%, var(--cg-bg-page) 100%) !important;
}

html[data-cg-theme] learn-landing-page .carousel-nav-button {
  background: var(--cg-bg-elevated) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  box-shadow: var(--cg-fab-shadow) !important;
}

html[data-cg-theme] learn-landing-page .carousel-nav-button * {
  color: inherit !important;
}

html[data-cg-theme] learn-landing-page .empty-state-card {
  background: var(--cg-bg-composer) !important;
  background-color: var(--cg-bg-composer) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: 20px !important;
  box-shadow: none !important;
}

html[data-cg-theme] learn-landing-page .empty-state-card button {
  background: var(--cg-bg-subtle-btn) !important;
  background-color: var(--cg-bg-subtle-btn) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: var(--cg-pill-radius) !important;
  box-shadow: none !important;
}

html[data-cg-theme] learn-landing-page .empty-state-card button * {
  color: inherit !important;
}

html[data-cg-theme] learn-landing-page .empty-state-card button:hover {
  background: var(--cg-bg-subtle-btn-hover) !important;
}

html[data-cg-theme] learn-landing-page .learn-page-chat-window {
  background: linear-gradient(to bottom, transparent 0%, var(--cg-bg-page) 28px, var(--cg-bg-page) 100%) !important;
}

html[data-cg-theme] learn-landing-page .learn-page-chat-window :is(chat-window, input-container, input-area-v2) {
  max-width: 100% !important;
  width: 100% !important;
}

/* ============================================================================
 * 9. Code Blocks, Inline Code, Sleek Borderless Tables & Syntax Highlighting
 * ============================================================================ */
/* Gemini Island anonymous code block card (flush 768px, crisp 16px radius) */
html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > div > pre) {
  margin-inline: 0 !important;
  padding-top: 0 !important;
  max-width: 100% !important;
  width: 100% !important;
  background: var(--cg-bg-code) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: var(--cg-code-radius) !important;
  overflow: hidden !important;
  box-shadow: none !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > div > pre) > div:first-child {
  height: 40px !important;
  min-height: 40px !important;
  padding: 0 10px 0 16px !important;
  background: var(--cg-bg-code-header) !important;
  border-bottom: 1px solid var(--cg-border-subtle) !important;
  color: var(--cg-fg-secondary) !important;
  font-size: 12px !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > div > pre) > div:first-child :is(button, button *) {
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > div > pre) > div:first-child button {
  width: 30px !important;
  height: 30px !important;
  min-width: 30px !important;
  min-height: 30px !important;
  border-radius: 8px !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > div > pre) > div:first-child button:hover {
  background: var(--cg-bg-hover) !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > div > pre) > div:first-child button:hover * {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> div > div > pre) {
  border-radius: 0 !important;
}

html[data-cg-theme] [data-test-id="model-response"] div:has(> pre) {
  padding: 14px 16px !important;
  background: transparent !important;
  border-radius: 0 !important;
}

html[data-cg-theme="light"] [data-test-id="model-response"] pre {
  background: transparent !important;
  filter: invert(0.88) hue-rotate(180deg) saturate(1.15) !important;
}

html[data-cg-theme] :is(code-block, .code-block) {
  background: var(--cg-bg-code) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: var(--cg-code-radius) !important;
  overflow: hidden !important;
  box-shadow: none !important;
}

html[data-cg-theme] :is(.code-block-decoration, .code-block .header-formatted) {
  background: var(--cg-bg-code-header) !important;
  color: var(--cg-fg-secondary) !important;
  border-bottom: 1px solid var(--cg-border-subtle) !important;
  font-size: 12px !important;
  padding: 8px 14px !important;
}

html[data-cg-theme] :is([data-test-id="model-response"] pre, .markdown pre, .code-block pre, pre.formatted-code-block-internal-container) {
  background: transparent !important;
  color: var(--cg-code-text) !important;
  font-family: var(--cg-font-mono) !important;
  font-size: 13.5px !important;
  line-height: 1.6 !important;
  padding: 0 !important;
  margin: 0 !important;
  border: none !important;
  border-radius: 0 !important;
}

html[data-cg-theme] :is(code, pre code) {
  font-family: var(--cg-font-mono) !important;
}

/* Inline code (Exact ChatGPT: crisp bright #ededed, weight 500, 4px radius, subtle dark pill) */
html[data-cg-theme] :is(
  [data-test-id="model-response"] :not(pre) > code,
  [data-test-id="chat-container"] :not(pre) > code,
  .markdown :not(pre) > code,
  message-content :not(pre) > code
) {
  background: var(--cg-bg-inline-code) !important;
  background-color: var(--cg-bg-inline-code) !important;
  color: var(--cg-fg-primary) !important;
  border-radius: 4px !important;
  padding: 1px 4px !important;
  font-size: 0.875em !important;
  font-weight: 500 !important;
}

html[data-cg-theme] :is(.hljs-comment, .hljs-quote) { color: var(--cg-code-comment) !important; }
html[data-cg-theme] :is(.hljs-string, .hljs-regexp, .hljs-addition) { color: var(--cg-code-string) !important; }
html[data-cg-theme] :is(.hljs-keyword, .hljs-selector-tag, .hljs-built_in) { color: var(--cg-code-keyword) !important; }
html[data-cg-theme] :is(.hljs-number, .hljs-literal, .hljs-symbol) { color: var(--cg-code-literal) !important; }
html[data-cg-theme] :is(.hljs-title, .hljs-class .hljs-title) { color: var(--cg-code-class) !important; }
html[data-cg-theme] :is(.hljs-variable, .hljs-deletion) { color: var(--cg-code-var) !important; }
html[data-cg-theme] :is(.hljs-attr, .hljs-attribute, .hljs-name) { color: var(--cg-code-attr) !important; }

/* Sleek borderless ChatGPT tables (14px, compact 8px pad, hairline row dividers, flush 768px) */
html[data-cg-theme] [data-test-id="model-response"] div:has(> [role="group"][aria-label="数据表格"]),
html[data-cg-theme] [data-test-id="model-response"] div:has(> div > [role="group"][aria-label="数据表格"]) {
  margin-inline: 0 !important;
  max-width: 100% !important;
  width: 100% !important;
}

html[data-cg-theme] :is([data-test-id="chat-container"] table, .markdown table, .table-block-component table) {
  border-collapse: collapse !important;
  width: 100% !important;
  max-width: 100% !important;
  background: transparent !important;
  font-size: 14px !important;
  line-height: 20px !important;
}

html[data-cg-theme] :is([data-test-id="chat-container"] th, .markdown th, .table-block-component th) {
  background: var(--cg-bg-table-head) !important;
  color: var(--cg-fg-primary) !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  line-height: 20px !important;
  text-align: left !important;
  padding: 8px 12px 8px 0 !important;
  border-bottom: 1px solid var(--cg-border-hairline) !important;
}

html[data-cg-theme] :is([data-test-id="chat-container"] td, .markdown td, .table-block-component td) {
  color: var(--cg-fg-prose) !important;
  font-size: 14px !important;
  font-weight: 400 !important;
  line-height: 20px !important;
  padding: 8px 12px 8px 0 !important;
  border-bottom: 1px solid var(--cg-border-subtle) !important;
}

html[data-cg-theme] :is([data-test-id="chat-container"] tr:last-child td, .markdown tr:last-child td) {
  border-bottom: none !important;
}

/* Remove Gemini's duplicate empty 1px divider spans inside th/td */
html[data-cg-theme] [data-test-id="chat-container"] :is(th, td) > span:empty {
  display: none !important;
}

html[data-cg-theme] :is([role="group"][aria-label="数据表格"], .table-block-component, .table-content) {
  border: none !important;
  border-radius: 0 !important;
  background: transparent !important;
}

html[data-cg-theme] :is(
  [data-test-id="table-more-options-button"],
  [data-test-id="model-response"] button[aria-label="更多选项"],
  [data-test-id="model-response"] button[aria-label="More options"]
) {
  width: 30px !important;
  height: 30px !important;
  min-width: 30px !important;
  min-height: 30px !important;
  background: transparent !important;
  color: var(--cg-fg-tertiary) !important;
  border: none !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] :is(
  [data-test-id="table-more-options-button"]:hover,
  [data-test-id="model-response"] button[aria-label="更多选项"]:hover,
  [data-test-id="model-response"] button[aria-label="More options"]:hover
) {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* ============================================================================
 * 10. Menus, Popovers, Dialogs, Tooltips, Side Panels & Scrollbars
 * ============================================================================ */
html[data-cg-theme] :is(
  .mat-mdc-menu-panel,
  .gds-mode-switch-menu.mat-mdc-menu-panel,
  .glass-menu,
  .mat-mdc-card.lm-menu-theme,
  auto-suggest .suggestions-container,
  [role="menu"],
  [role="listbox"]
) {
  background: var(--cg-bg-menu) !important;
  background-color: var(--cg-bg-menu) !important;
  backdrop-filter: none !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: var(--cg-menu-radius) !important;
  box-shadow: var(--cg-menu-shadow) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] :is(.mat-mdc-menu-item, .bard-mode-list-button, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]) {
  border-radius: 10px !important;
  font-size: 14px !important;
  color: var(--cg-fg-primary) !important;
  transition: background-color 100ms ease !important;
}

html[data-cg-theme] :is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]) {
  padding: 7px 10px !important;
  min-height: 34px !important;
}

html[data-cg-theme] :is(.mat-mdc-menu-item, .bard-mode-list-button, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]):hover {
  background: var(--cg-bg-hover) !important;
}

html[data-cg-theme] :is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]):focus {
  outline: none !important;
}

html[data-cg-theme] :is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]):focus-visible {
  outline: 1px solid var(--cg-border-chip) !important;
  outline-offset: -1px !important;
  background: var(--cg-bg-hover) !important;
}

/* Menu group section headers ("账号", "偏好设置", "数据和隐私设置"), item subtitles & shortcut hints ("Ctrl+/") */
html[data-cg-theme] [role="menu"] [role="group"] > div[aria-hidden="true"] > span {
  color: var(--cg-fg-tertiary) !important;
  font-size: 12px !important;
  font-weight: 500 !important;
}

html[data-cg-theme] [role="menu"] :is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]) > div > div[style*="--x-minWidth"] > span:nth-child(2),
html[data-cg-theme] [data-test-id="keyboard-shortcuts-settings-menu-item"] > div > div:last-child > span {
  color: var(--cg-fg-tertiary) !important;
  font-size: 12px !important;
  line-height: 16px !important;
}

/* Menu checkbox toggle switch (e.g. "Open agent on start") */
html[data-cg-theme="dark"] [role="menu"] [role="menuitemcheckbox"] span[aria-hidden="true"][style*="--x-width: 32px"] {
  background: rgba(255, 255, 255, 0.2) !important;
  border-color: transparent !important;
}

html[data-cg-theme="light"] [role="menu"] [role="menuitemcheckbox"] span[aria-hidden="true"][style*="--x-width: 32px"] {
  background: rgba(0, 0, 0, 0.18) !important;
  border-color: transparent !important;
}

html[data-cg-theme] [role="menu"] [role="menuitemcheckbox"][aria-checked="true"] span[aria-hidden="true"][style*="--x-width: 32px"] {
  background: var(--cg-fg-primary) !important;
  border-color: transparent !important;
}

html[data-cg-theme="dark"] [role="menu"] [role="menuitemcheckbox"] span[style*="--x-width: 12px"] {
  background: #ededed !important;
  border-color: transparent !important;
}

html[data-cg-theme="dark"] [role="menu"] [role="menuitemcheckbox"][aria-checked="true"] span[style*="--x-width: 12px"] {
  background: #0d0d0d !important;
}

html[data-cg-theme="light"] [role="menu"] [role="menuitemcheckbox"] span[style*="--x-width: 12px"] {
  background: #ffffff !important;
  border-color: transparent !important;
}

/* Gemini Island thinking steps / detail <aside> drawer */
html[data-cg-theme] aside > div {
  background: var(--cg-bg-elevated) !important;
  background-color: var(--cg-bg-elevated) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: 16px !important;
  box-shadow: none !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] aside :is(h1, h2, h3, h4, [data-testid="thought-summary-step"] strong, [data-testid="thought-summary-step"] b) {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] aside [data-testid="thought-summary-step"] p {
  color: var(--cg-fg-secondary) !important;
  font-size: 14px !important;
  line-height: 22px !important;
}

html[data-cg-theme] aside span[aria-hidden="true"] {
  color: var(--cg-fg-tertiary) !important;
}

html[data-cg-theme] aside :is(button[aria-label="关闭面板"], button[aria-label*="Close"]) {
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] aside :is(button[aria-label="关闭面板"], button[aria-label*="Close"]):hover,
html[data-cg-theme] aside :is(button[aria-label="关闭面板"], button[aria-label*="Close"]):hover span {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

/* Global placeholder parity across dialogs, inputs, and prompt textareas */
html[data-cg-theme] :is(input, textarea)::placeholder {
  color: var(--cg-fg-placeholder) !important;
  opacity: 1 !important;
}

html[data-cg-theme] :is(
  .mat-mdc-dialog-surface,
  .mat-mdc-dialog-panel.lumi-dialog .mdc-dialog__surface,
  .mat-mdc-snack-bar-container .mdc-snackbar__surface,
  [role="dialog"]
) {
  background: var(--cg-bg-dialog) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  border-radius: 20px !important;
  box-shadow: var(--cg-menu-shadow) !important;
}

/* Gemini Island search dialog ("搜索对话内容" / "近期对话" / chat icons / timestamps) */
html[data-cg-theme] [role="dialog"] [role="search"] h2 {
  color: var(--cg-fg-tertiary) !important;
  font-size: 12px !important;
  font-weight: 500 !important;
}

html[data-cg-theme] [role="dialog"] a {
  border-radius: 10px !important;
  color: var(--cg-fg-primary) !important;
  transition: background-color 100ms ease !important;
}

html[data-cg-theme] [role="dialog"] a:hover {
  background: var(--cg-bg-hover) !important;
}

html[data-cg-theme] [role="dialog"] a > span,
html[data-cg-theme] [role="dialog"] a > span * {
  color: var(--cg-fg-tertiary) !important;
}

html[data-cg-theme] [role="dialog"] :is(button[aria-label="关闭"], button[aria-label*="Close"]) {
  color: var(--cg-fg-tertiary) !important;
  background: transparent !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] [role="dialog"] :is(button[aria-label="关闭"], button[aria-label*="Close"]):hover,
html[data-cg-theme] [role="dialog"] :is(button[aria-label="关闭"], button[aria-label*="Close"]):hover * {
  background: var(--cg-bg-hover) !important;
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] [role="dialog"] button:focus {
  outline: none !important;
}

html[data-cg-theme] [role="dialog"] button:focus-visible {
  outline: 1px solid var(--cg-border-chip) !important;
  outline-offset: -1px !important;
}

html[data-cg-theme] :is(.mat-mdc-tooltip-surface, [role="tooltip"]) {
  background: var(--cg-fg-primary) !important;
  color: var(--cg-fg-inverted) !important;
  border-radius: 8px !important;
  border: none !important;
  font-size: 12px !important;
  font-weight: 500 !important;
}

html[data-cg-theme] [role="tooltip"] * {
  color: var(--cg-fg-inverted) !important;
}

html[data-cg-theme] :is(
  [data-test-id="back-to-bottom-fab"],
  button.back-to-bottom-fab,
  button[aria-label="滚动至底部"],
  button[aria-label*="Scroll to bottom"]
) {
  background: var(--cg-bg-elevated) !important;
  color: var(--cg-fg-primary) !important;
  border: 1px solid var(--cg-border-hairline) !important;
  box-shadow: var(--cg-fab-shadow) !important;
  border-radius: var(--cg-pill-radius) !important;
}

html[data-cg-theme] :is(
  [data-test-id="back-to-bottom-fab"] *,
  button.back-to-bottom-fab *,
  button[aria-label="滚动至底部"] *,
  button[aria-label*="Scroll to bottom"] *
) {
  color: var(--cg-fg-primary) !important;
}

html[data-cg-theme] :is(
  [data-test-id="back-to-bottom-fab"]:hover,
  button.back-to-bottom-fab:hover,
  button[aria-label="滚动至底部"]:hover,
  button[aria-label*="Scroll to bottom"]:hover
) {
  background: var(--cg-bg-hover-solid) !important;
}

html[data-cg-theme] :is(immersive-panel, deep-research-immersive-panel, .canvas-container) {
  background: var(--cg-bg-page) !important;
  border-left: 1px solid var(--cg-border-divider) !important;
  color: var(--cg-fg-primary) !important;
}

/* Scrollbars (subtle ChatGPT desktop style: native + Base UI custom overlay thumb) */
html[data-cg-theme] ::-webkit-scrollbar {
  width: 10px !important;
  height: 8px !important;
}

html[data-cg-theme] ::-webkit-scrollbar-track {
  background: transparent !important;
}

html[data-cg-theme] ::-webkit-scrollbar-thumb {
  background-color: var(--cg-scrollbar-thumb) !important;
  background-clip: content-box !important;
  border: 2px solid transparent !important;
  border-radius: 9999px !important;
}

html[data-cg-theme] ::-webkit-scrollbar-thumb:hover {
  background-color: var(--cg-scrollbar-thumb-hover) !important;
}

html[data-cg-theme] [data-id$="-scrollbar"] > [data-orientation] {
  background: var(--cg-scrollbar-thumb) !important;
  background-color: var(--cg-scrollbar-thumb) !important;
  border-radius: 9999px !important;
}

html[data-cg-theme] [data-id$="-scrollbar"] > [data-orientation]:hover {
  background: var(--cg-scrollbar-thumb-hover) !important;
  background-color: var(--cg-scrollbar-thumb-hover) !important;
}

/* Suppress transitions during instant theme switches */
html[data-cg-switching] *,
html[data-cg-switching] *::before,
html[data-cg-switching] *::after {
  transition: none !important;
}
`;

  let currentMode = getStored(STORAGE_MODE_KEY, 'auto');
  if (!VALID_MODES.includes(currentMode)) currentMode = 'auto';

  let widgetVisible = getStored(STORAGE_WIDGET_KEY, true) !== false;
  let widgetOpen = false;
  let shadowRoot = null;
  let mediaQuery = null;
  let nativeGeminiTheme = null;
  let hasOverriddenBodyTheme = false;
  let isSyncingBodyTheme = false;

  function detectBodyClassTheme(el) {
    if (!el || !el.classList) return null;
    if (el.classList.contains('light-theme')) return 'light';
    if (el.classList.contains('dark-theme')) return 'dark';
    return null;
  }

  function detectGeminiTheme() {
    if (hasOverriddenBodyTheme && nativeGeminiTheme) return nativeGeminiTheme;
    const bodyTheme = detectBodyClassTheme(document.body);
    if (bodyTheme) return bodyTheme;
    const htmlTheme = detectBodyClassTheme(document.documentElement);
    if (htmlTheme) return htmlTheme;
    if (!mediaQuery && window.matchMedia) {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    }
    if (mediaQuery && typeof mediaQuery.matches === 'boolean') {
      return mediaQuery.matches ? 'dark' : 'light';
    }
    return 'dark';
  }

  function syncGeminiBodyTheme(effective) {
    const body = document.body;
    if (!body || !body.classList || isSyncingBodyTheme) return;

    const forcing = currentMode === 'light' || currentMode === 'dark';
    isSyncingBodyTheme = true;
    try {
      if (forcing && (effective === 'light' || effective === 'dark')) {
        if (!hasOverriddenBodyTheme) {
          nativeGeminiTheme = detectBodyClassTheme(body) || detectBodyClassTheme(document.documentElement);
          hasOverriddenBodyTheme = true;
        }
        const addCls = effective === 'light' ? 'light-theme' : 'dark-theme';
        const rmCls = effective === 'light' ? 'dark-theme' : 'light-theme';
        if (body.classList.contains(rmCls)) body.classList.remove(rmCls);
        if (!body.classList.contains(addCls)) body.classList.add(addCls);
      } else if (hasOverriddenBodyTheme) {
        if (nativeGeminiTheme === 'light') {
          body.classList.remove('dark-theme');
          body.classList.add('light-theme');
        } else if (nativeGeminiTheme === 'dark') {
          body.classList.remove('light-theme');
          body.classList.add('dark-theme');
        }
        hasOverriddenBodyTheme = false;
      }
    } finally {
      isSyncingBodyTheme = false;
    }
  }

  function resolveEffectiveTheme(mode) {
    if (mode === 'original') return null;
    if (mode === 'dark' || mode === 'light') return mode;
    return detectGeminiTheme();
  }

  function ensureStyleElement() {
    let styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
      styleEl.type = 'text/css';
      styleEl.textContent = CSS_TEXT;
      (document.head || document.documentElement).appendChild(styleEl);
    } else if (styleEl.textContent !== CSS_TEXT) {
      styleEl.textContent = CSS_TEXT;
    }
    return styleEl;
  }

  function applyTheme() {
    const styleEl = ensureStyleElement();
    const effective = resolveEffectiveTheme(currentMode);

    if (!effective) {
      document.documentElement.removeAttribute('data-cg-theme');
      styleEl.disabled = true;
      syncGeminiBodyTheme(null);
    } else {
      styleEl.disabled = false;
      const prev = document.documentElement.getAttribute('data-cg-theme');
      if (prev !== effective) {
        if (prev && typeof requestAnimationFrame === 'function') {
          document.documentElement.setAttribute('data-cg-switching', '1');
        }
        document.documentElement.setAttribute('data-cg-theme', effective);
        if (prev && typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              document.documentElement.removeAttribute('data-cg-switching');
            });
          });
        }
      }
      syncGeminiBodyTheme(effective);
    }

    updateWidgetUI();
  }

  function setMode(nextMode) {
    if (!VALID_MODES.includes(nextMode)) return;
    currentMode = nextMode;
    setStored(STORAGE_MODE_KEY, currentMode);
    applyTheme();
  }

  function cycleMode() {
    const idx = VALID_MODES.indexOf(currentMode);
    setMode(VALID_MODES[(idx + 1) % VALID_MODES.length]);
  }

  function toggleWidgetVisibility() {
    widgetVisible = !widgetVisible;
    setStored(STORAGE_WIDGET_KEY, widgetVisible);
    const host = document.getElementById(WIDGET_ID);
    if (host) {
      host.style.display = widgetVisible ? 'block' : 'none';
    } else if (widgetVisible) {
      mountWidget();
    }
  }

  function getWidgetPalette() {
    const effective = resolveEffectiveTheme(currentMode) || detectGeminiTheme();
    if (effective === 'light') {
      return {
        bg: 'rgba(255, 255, 255, 0.96)',
        border: 'rgba(0, 0, 0, 0.14)',
        fg: '#0d0d0d',
        muted: '#5d5d5d',
        hover: '#f3f3f3',
        activeBg: '#0d0d0d',
        activeFg: '#ffffff',
        shadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
      };
    }
    return {
      bg: 'rgba(27, 27, 27, 0.96)',
      border: 'rgba(255, 255, 255, 0.16)',
      fg: '#ededed',
      muted: '#afafaf',
      hover: '#303030',
      activeBg: '#ededed',
      activeFg: '#0d0d0d',
      shadow: '0 4px 16px rgba(0, 0, 0, 0.55)',
    };
  }

  function updateWidgetUI() {
    if (!shadowRoot) return;
    const p = getWidgetPalette();
    const cssVarEl = shadowRoot.querySelector('.cg-root');
    if (cssVarEl) {
      cssVarEl.style.setProperty('--w-bg', p.bg);
      cssVarEl.style.setProperty('--w-border', p.border);
      cssVarEl.style.setProperty('--w-fg', p.fg);
      cssVarEl.style.setProperty('--w-muted', p.muted);
      cssVarEl.style.setProperty('--w-hover', p.hover);
      cssVarEl.style.setProperty('--w-active-bg', p.activeBg);
      cssVarEl.style.setProperty('--w-active-fg', p.activeFg);
      cssVarEl.style.setProperty('--w-shadow', p.shadow);
    }
    const panel = shadowRoot.querySelector('.cg-panel');
    if (panel) panel.hidden = !widgetOpen;

    const trigger = shadowRoot.querySelector('.cg-trigger');
    if (trigger) {
      trigger.setAttribute('aria-expanded', String(widgetOpen));
      trigger.dataset.active = currentMode === 'original' ? 'false' : 'true';
    }

    shadowRoot.querySelectorAll('.cg-opt').forEach((btn) => {
      const selected = btn.dataset.mode === currentMode;
      btn.setAttribute('aria-pressed', String(selected));
      btn.classList.toggle('is-active', selected);
    });
  }

  function mountWidget() {
    if (!document.body) return;
    const existing = document.getElementById(WIDGET_ID);
    if (existing) {
      shadowRoot = existing.shadowRoot || shadowRoot;
      updateWidgetUI();
      return;
    }

    const host = document.createElement('div');
    host.id = WIDGET_ID;
    host.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483640;display:' + (widgetVisible ? 'block' : 'none') + ';';

    shadowRoot = host.attachShadow({ mode: 'open' });

    // Pure DOM construction for strict Trusted Types compliance on gemini.google.com
    const wStyle = document.createElement('style');
    wStyle.textContent = `
      .cg-root {
        position: relative;
        font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei UI", sans-serif;
        font-size: 12px;
        line-height: 1;
        user-select: none;
      }
      .cg-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 28px;
        padding: 0 10px;
        border-radius: 9999px;
        border: 1px solid var(--w-border);
        background: var(--w-bg);
        color: var(--w-fg);
        box-shadow: var(--w-shadow);
        cursor: pointer;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.02em;
        opacity: 0.55;
        transition: opacity 140ms ease, background-color 140ms ease;
      }
      .cg-trigger:hover,
      .cg-trigger[aria-expanded="true"] {
        opacity: 1;
        background: var(--w-hover);
      }
      .cg-trigger[data-active="false"] {
        color: var(--w-muted);
      }
      .cg-panel {
        position: absolute;
        right: 0;
        bottom: 34px;
        display: flex;
        gap: 4px;
        padding: 4px;
        border-radius: 9999px;
        border: 1px solid var(--w-border);
        background: var(--w-bg);
        box-shadow: var(--w-shadow);
        white-space: nowrap;
      }
      .cg-panel[hidden] {
        display: none;
      }
      .cg-opt {
        height: 26px;
        padding: 0 10px;
        border: none;
        border-radius: 9999px;
        background: transparent;
        color: var(--w-muted);
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        transition: background-color 120ms ease, color 120ms ease;
      }
      .cg-opt:hover {
        background: var(--w-hover);
        color: var(--w-fg);
      }
      .cg-opt.is-active {
        background: var(--w-active-bg);
        color: var(--w-active-fg);
        font-weight: 600;
      }
    `;

    const rootEl = document.createElement('div');
    rootEl.className = 'cg-root';

    const panelEl = document.createElement('div');
    panelEl.className = 'cg-panel';
    panelEl.hidden = true;

    VALID_MODES.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cg-opt';
      btn.dataset.mode = m;
      btn.textContent = MODE_LABELS[m];
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setMode(btn.dataset.mode);
        widgetOpen = false;
        updateWidgetUI();
      });
      panelEl.appendChild(btn);
    });

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cg-trigger';
    trigger.title = 'Alt+Shift+G';
    trigger.textContent = 'GPT';
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      widgetOpen = !widgetOpen;
      updateWidgetUI();
    });

    rootEl.appendChild(panelEl);
    rootEl.appendChild(trigger);
    shadowRoot.appendChild(wStyle);
    shadowRoot.appendChild(rootEl);

    document.addEventListener('click', () => {
      if (widgetOpen) {
        widgetOpen = false;
        updateWidgetUI();
      }
    });

    document.body.appendChild(host);
    updateWidgetUI();
  }

  function registerMenus() {
    if (typeof GM_registerMenuCommand !== 'function') return;
    GM_registerMenuCommand('主题：自动跟随 Gemini', () => setMode('auto'));
    GM_registerMenuCommand('主题：强制 ChatGPT 深色', () => setMode('dark'));
    GM_registerMenuCommand('主题：强制 ChatGPT 浅色', () => setMode('light'));
    GM_registerMenuCommand('主题：恢复 Gemini 原版', () => setMode('original'));
    GM_registerMenuCommand('显示 / 隐藏右下角切换按钮', toggleWidgetVisibility);
  }

  function startObservers() {
    const classObserver = new MutationObserver(() => {
      if (isSyncingBodyTheme) return;
      if (currentMode === 'auto') {
        applyTheme();
      } else if (currentMode === 'light' || currentMode === 'dark') {
        const bodyTheme = detectBodyClassTheme(document.body);
        if (bodyTheme && bodyTheme !== currentMode) {
          nativeGeminiTheme = bodyTheme;
          syncGeminiBodyTheme(currentMode);
        }
      }
    });

    classObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    if (document.body) {
      classObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
      });
    }

    if (window.matchMedia) {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const onMediaChange = () => {
        if (currentMode === 'auto') applyTheme();
      };
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', onMediaChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(onMediaChange);
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.shiftKey && e.code === 'KeyG') {
        e.preventDefault();
        cycleMode();
      }
    });
  }

  function init() {
    applyTheme();
    registerMenus();
    startObservers();
    mountWidget();
  }

  if (document.documentElement) {
    applyTheme();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
