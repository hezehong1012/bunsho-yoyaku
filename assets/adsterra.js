/* Adsterra 广告统一挂载 V1.0（代码取自后台 Get code，2026-12-23）
 * 所有参数集中在本文件顶部的 CONFIG，业务代码不散落广告脚本。
 *
 * 当前启用：
 *   - Popunder_1：官方代码写在 <head>（</head> 之前），用 document.write 按日本时间
 *     一天只加载一次，由官方脚本监听用户点击触发；建议同时在 Adsterra 后台客服聊天
 *     把服务端频控设为 1/24h 作双保险（官方默认 2 小时 4 次）。
 *   - NativeBanner_1：由本文件常驻挂载于结果区下方。
 *
 * 可选开关（默认关闭，避免与 Popunder 叠加弹窗）：
 *   - interstitial：SocialBar_1 代码，点「要約」出结果后按日本时间一天最多一次注入。
 *     如要用它替代 Popunder，先把 <head> 里的 Popunder 脚本移除，再把 enabled 改为 true。
 *
 * 红线：不要自动点击广告、不要把广告伪装成「要約する」按钮（违反 Adsterra 条款）。
 */
(function () {
  var CONFIG = {
    // 已内联写入 <head>（含一天一次频控），此处保持 false 防止同页重复注入
    popunder: {
      enabled: false,
      scriptUrl: 'https://abscloud.org/1/64f692b168b4995446375fe7303f97d0'
    },
    interstitial: {
      enabled: false,
      oncePerDay: true,
      scriptUrl: 'https://bauval.org/14/f95ee1c64765a649e2d2e3430bcba42f'
    },
    nativeBanner: {
      enabled: true,
      containerId: 'container-b048983d4a8e1e57a50a12b21420d38e',
      scriptUrl: 'https://bauval.org/21/b048983d4a8e1e57a50a12b21420d38e'
    },
    banner300x250: {
      enabled: false,
      containerId: '',
      scriptUrl: ''
    }
  };

  var DAY_KEY = 'adsterra_interstitial_date';

  function jstDateKey() {
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function canShowOncePerDay() {
    try {
      var today = jstDateKey();
      if (localStorage.getItem(DAY_KEY) === today) return false;
      localStorage.setItem(DAY_KEY, today);
      return true;
    } catch (e) {
      return true; // localStorage 不可用时放行，由官方频控兜底
    }
  }

  function injectScript(src, parent, fetchPriority) {
    if (!src) return;
    var s = document.createElement('script');
    s.async = true;
    s.setAttribute('data-cfasync', 'false');
    if (fetchPriority) s.setAttribute('fetchpriority', fetchPriority);
    s.src = src;
    (parent || document.body).appendChild(s);
  }

  function injectUnit(cfg, mountEl, fetchPriority) {
    if (!cfg || !cfg.enabled || !cfg.containerId || !cfg.scriptUrl || !mountEl) return;
    if (document.getElementById(cfg.containerId)) return; // 同一代码一页只注入一次
    var box = document.createElement('div');
    box.id = cfg.containerId;
    box.className = 'adsterra-slot';
    mountEl.appendChild(box);
    injectScript(cfg.scriptUrl, document.body, fetchPriority);
  }

  function ensureSlot(id, anchor) {
    var el = document.getElementById(id);
    if (el) return el;
    if (!anchor) return null;
    el = document.createElement('div');
    el.id = id;
    el.className = 'adsterra-slot';
    anchor.parentNode.insertBefore(el, anchor.nextSibling);
    return el;
  }

  // 页面加载时挂载常驻展示位（结果区下方，.actions / chainBar 之后）
  // 日文工具页结果容器为 #resultBox，英文工具页为 #outBox，两者取其一作为锚点
  function initBody() {
    var resultBox = document.getElementById('resultBox') || document.getElementById('outBox');
    if (!resultBox) return;
    var nativeSlot = CONFIG.nativeBanner.enabled ? ensureSlot('ad-slot-native', resultBox) : null;
    injectUnit(CONFIG.nativeBanner, nativeSlot, 'high');
    var bannerSlot = CONFIG.banner300x250.enabled ? ensureSlot('ad-slot-300x250', nativeSlot || resultBox) : null;
    injectUnit(CONFIG.banner300x250, bannerSlot);
  }

  // 「要約する」成功回调中调用：结果出现后一天弹一次
  function onResultReady() {
    var cfg = CONFIG.interstitial;
    if (!cfg || !cfg.enabled || !cfg.scriptUrl) return;
    if (cfg.oncePerDay && !canShowOncePerDay()) return;
    injectScript(cfg.scriptUrl, document.body);
  }

  function initHead() {
    var cfg = CONFIG.popunder;
    if (!cfg || !cfg.enabled || !cfg.scriptUrl) return;
    injectScript(cfg.scriptUrl, document.head);
  }

  initHead();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBody);
  } else {
    initBody();
  }

  window.AdsterraAds = { onResultReady: onResultReady, config: CONFIG };
})();
