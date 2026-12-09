/* PWA 安装提示 —— 轻量横幅（非阻塞），基于 beforeinstallprompt。
 *
 * 行为口径：
 * - 在脚本加载时立即注册 beforeinstallprompt 监听（该事件只触发一次，
 *   错过即丢失），捕获后 preventDefault，改由本横幅邀请用户安装。
 * - 每会话只展示一次：展示时即在 sessionStorage 写标记；关闭或选择
 *   安装后同会话不再重现。sessionStorage 随会话结束自动失效。
 * - 已安装时绝不展示：display-mode: standalone 或 navigator.standalone。
 * - 文案只作安装邀请，绝不声称应用已安装。
 * - 纯展示模块：不碰实验数据、不写存档、不改任何实验 ID。
 *
 * 单测 test/pwa-install-prompt.test.js 用 vm 沙箱加载本文件，
 * 以注入的假 window/document 覆盖门控逻辑与会话去重。
 */
(function (global) {
  'use strict';

  var SESSION_KEY = 'physchem-pwa-install-prompt-shown';
  var BANNER_ID = 'physchem-install-prompt';
  var STYLE_ID = 'physchem-install-prompt-style';

  var CSS_TEXT =
    '.physchem-install-prompt{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));' +
    'z-index:9000;display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;' +
    'padding:12px 14px;border:1px solid #c8d6e0;border-radius:12px;' +
    'background:#ffffff;color:#14202b;box-shadow:0 8px 24px rgba(0,0,0,.18);font-size:15px;line-height:1.5}' +
    '.physchem-install-prompt p{flex:1 1 220px;margin:0}' +
    '.physchem-install-prompt__actions{display:flex;gap:8px;flex:0 0 auto}' +
    '.physchem-install-prompt button{min-height:44px;min-width:44px;padding:10px 16px;border-radius:9px;' +
    'border:1px solid #15384c;font-size:15px;font-weight:700;cursor:pointer}' +
    '.physchem-install-prompt__install{background:#15384c;color:#ffffff}' +
    '.physchem-install-prompt__dismiss{background:#ffffff;color:#14202b}' +
    '.physchem-install-prompt button:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}' +
    '@media (prefers-reduced-motion: reduce){.physchem-install-prompt{transition:none}}';

  // 已安装判定：独立窗口模式（Android Chrome / 桌面 PWA）或 iOS
  // navigator.standalone。任一成立即视为已安装，横幅永不出现。
  function isInstalled(env) {
    try {
      if (env.navigator && env.navigator.standalone) return true;
      if (env.matchMedia && env.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (err) {
      return false;
    }
    return false;
  }

  function alreadyShownThisSession(env) {
    try {
      return Boolean(env.sessionStorage) &&
        env.sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function markShownThisSession(env) {
    try {
      if (env.sessionStorage) env.sessionStorage.setItem(SESSION_KEY, '1');
    } catch (err) {
      /* 存储不可用时退化为内存标记（同页内仍只展示一次） */
    }
  }

  // 门控：仅当已捕获到安装事件、未安装、本会话未展示过时才展示。
  function shouldShow(env, hasDeferredPrompt) {
    return Boolean(hasDeferredPrompt) && !isInstalled(env) && !alreadyShownThisSession(env);
  }

  function ensureStyle(doc) {
    if (!doc || doc.getElementById(STYLE_ID)) return;
    var style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS_TEXT;
    var head = doc.head || doc.getElementsByTagName('head')[0];
    if (head) head.appendChild(style);
  }

  function buildBanner(doc, onInstall, onDismiss) {
    var banner = doc.createElement('div');
    banner.id = BANNER_ID;
    banner.className = 'physchem-install-prompt';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', '安装 PhysChem Lab 提示');

    var text = doc.createElement('p');
    text.textContent = '把 PhysChem Lab 安装到手机主屏幕，离线也能打开实验。';
    banner.appendChild(text);

    var actions = doc.createElement('div');
    actions.className = 'physchem-install-prompt__actions';

    var installButton = doc.createElement('button');
    installButton.type = 'button';
    installButton.className = 'physchem-install-prompt__install';
    installButton.textContent = '安装到手机';
    installButton.addEventListener('click', onInstall);
    actions.appendChild(installButton);

    var dismissButton = doc.createElement('button');
    dismissButton.type = 'button';
    dismissButton.className = 'physchem-install-prompt__dismiss';
    dismissButton.setAttribute('aria-label', '关闭安装提示');
    dismissButton.textContent = '暂不安装';
    dismissButton.addEventListener('click', onDismiss);
    actions.appendChild(dismissButton);

    banner.appendChild(actions);
    return banner;
  }

  // 控制器：持有捕获到的安装事件，负责一次展示与后续清理。
  // env 默认为浏览器全局（window/document），测试可注入假环境。
  function createController(env) {
    env = env || global;
    var doc = env.document;
    var deferredPrompt = null;
    var banner = null;
    var shownThisPage = false;

    function removeBanner() {
      if (banner && typeof banner.remove === 'function') banner.remove();
      banner = null;
    }

    function dismiss() {
      markShownThisSession(env);
      removeBanner();
    }

    function install() {
      markShownThisSession(env);
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      removeBanner();
      if (promptEvent && typeof promptEvent.prompt === 'function') {
        try {
          var outcome = promptEvent.prompt();
          if (outcome && typeof outcome.then === 'function') {
            outcome.catch(function () {});
          }
        } catch (err) {
          /* 系统安装弹窗被拒不影响页面 */
        }
      }
    }

    function maybeShow() {
      if (shownThisPage || banner) return false;
      if (!shouldShow(env, deferredPrompt !== null)) return false;
      if (!doc || !doc.body) return false;
      ensureStyle(doc);
      banner = buildBanner(doc, install, dismiss);
      doc.body.appendChild(banner);
      shownThisPage = true;
      markShownThisSession(env);
      return true;
    }

    function onBeforeInstallPrompt(event) {
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      deferredPrompt = event;
      maybeShow();
    }

    function onAppInstalled() {
      deferredPrompt = null;
      removeBanner();
    }

    function start() {
      if (env.addEventListener) {
        env.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
        env.addEventListener('appinstalled', onAppInstalled);
      }
    }

    return {
      start: start,
      maybeShow: maybeShow,
      dismiss: dismiss,
      install: install,
      onBeforeInstallPrompt: onBeforeInstallPrompt,
      onAppInstalled: onAppInstalled,
      get deferredPrompt() { return deferredPrompt; },
      get banner() { return banner; }
    };
  }

  var api = {
    SESSION_KEY: SESSION_KEY,
    BANNER_ID: BANNER_ID,
    isInstalled: isInstalled,
    alreadyShownThisSession: alreadyShownThisSession,
    shouldShow: shouldShow,
    createController: createController
  };

  global.PHYS_PWA_INSTALL_PROMPT = api;

  // 浏览器自动启动：在脚本求值时立即注册监听，不等 load 事件，
  // 避免 beforeinstallprompt 只触发一次却被错过。
  if (global.document && global.addEventListener) {
    createController(global).start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
