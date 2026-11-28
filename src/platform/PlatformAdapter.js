// 平台适配层：浏览器 / 微信小游戏 / 抖音小游戏统一接口
(function (root) {
  'use strict';
  var GL = root.GL;

  function detect() {
    // 预览面板/浏览器里即使注入了 wx/tt 全局，也不应误判为小游戏环境
    if (typeof document !== 'undefined' && document.getElementById && document.getElementById('game')) return 'browser';
    if (typeof wx !== 'undefined' && wx.createCanvas) return 'wechat';
    if (typeof tt !== 'undefined' && tt.createCanvas) return 'douyin';
    return 'browser';
  }

  var type = detect();
  var api = type === 'wechat' ? (typeof wx !== 'undefined' ? wx : null)
          : type === 'douyin' ? (typeof tt !== 'undefined' ? tt : null)
          : null;

  var canvas = null;
  if (type === 'browser') {
    canvas = document.getElementById('game');
  } else {
    canvas = api.createCanvas();
  }

  var Platform = {
    type: type,
    canvas: canvas,
    ctx: canvas.getContext('2d'),

    getStorage: function (key) {
      try {
        if (type === 'browser') return localStorage.getItem(key);
        return api.getStorageSync(key) || null;
      } catch (e) { return null; }
    },

    setStorage: function (key, value) {
      try {
        if (type === 'browser') localStorage.setItem(key, value);
        else api.setStorageSync(key, value);
      } catch (e) { /* 存储不可用时静默降级 */ }
    },

    vibrate: function () {
      try {
        if (api && api.vibrateShort) api.vibrateShort({ type: 'light' });
        else if (navigator.vibrate) navigator.vibrate(15);
      } catch (e) { /* 忽略 */ }
    },

    // 激励视频：广告位 ID 来自配置，浏览器/未接入时模拟成功
    showRewardedAd: function (slotKey, onDone) {
      // 兼容旧调用：只传回调时默认用双倍奖励位
      if (typeof slotKey === 'function') { onDone = slotKey; slotKey = 'rewardedDouble'; }
      var cfg = GL.Config.ADS;
      if (!cfg.enabled) { onDone(false); return; }
      var unitId = (cfg.unitIds && cfg.unitIds[slotKey]) || 'adunit-placeholder';
      if (type === 'browser' || !api || !api.createRewardedVideoAd) {
        setTimeout(function () { onDone(true); }, 300);
        return;
      }
      var ad = api.createRewardedVideoAd({ adUnitId: unitId });
      ad.show().catch(function () { return ad.load().then(function () { return ad.show(); }); });
      var handler = function (res) {
        ad.offClose(handler);
        onDone(!!(res && res.isEnded));
      };
      ad.onClose(handler);
    },

    // 插屏：仅在关卡返回地图时调用，频次由 AdService 控制
    showInterstitial: function () {
      var cfg = GL.Config.ADS;
      if (!cfg.enabled || type === 'browser' || !api || !api.createInterstitialAd) return;
      var ad = api.createInterstitialAd({ adUnitId: cfg.unitIds.interstitial });
      ad.show().catch(function () { return ad.load().then(function () { return ad.show(); }).catch(noop); });
    },

    showBanner: function () {
      var cfg = GL.Config.ADS;
      if (!cfg.enabled || type === 'browser' || !api || !api.createBannerAd) return;
      if (this.bannerAd) return;
      var sys = api.getSystemInfoSync ? api.getSystemInfoSync() : { windowWidth: 375, windowHeight: 667 };
      this.bannerAd = api.createBannerAd({
        adUnitId: cfg.unitIds.banner,
        style: { left: 0, top: sys.windowHeight - 100, width: sys.windowWidth }
      });
      this.bannerAd.show().catch(noop);
    },

    hideBanner: function () {
      if (this.bannerAd) { this.bannerAd.hide(); this.bannerAd.destroy(); this.bannerAd = null; }
    },

    // 统一输入：浏览器用 pointer/touch，小游戏用 wx/tt 的 touch 事件
    bindInput: function (handlers) {
      function pos(e) {
        var p = e.touches && e.touches[0] ? e.touches[0] : e;
        var rect = canvas.getBoundingClientRect
          ? canvas.getBoundingClientRect()
          : { left: 0, top: 0, width: canvas.width, height: canvas.height };
        var w = rect.width || canvas.width;
        var h = rect.height || canvas.height;
        var cx = p.clientX !== undefined ? p.clientX : (p.pageX || 0);
        var cy = p.clientY !== undefined ? p.clientY : (p.pageY || 0);
        return {
          x: (cx - rect.left) * (GL.DESIGN.width / w),
          y: (cy - rect.top) * (GL.DESIGN.height / h)
        };
      }
      if (type === 'browser') {
        // 同一点击浏览器可能先后派发 pointerdown / mousedown / touchstart，做 120ms 去重
        var lastTap = 0;
        function dispatch(e) {
          var now = Date.now();
          if (now - lastTap < 120) return;
          lastTap = now;
          var p = pos(e);
          handlers.down(p.x, p.y);
        }
        // 同时绑定三种事件，兼容不支持 Pointer Events 的预览容器
        canvas.addEventListener('pointerdown', dispatch);
        canvas.addEventListener('mousedown', dispatch);
        canvas.addEventListener('touchstart', function (e) { dispatch(e); }, { passive: true });
        canvas.addEventListener('mousemove', function (e) { var p = pos(e); handlers.move(p.x, p.y); });
        canvas.addEventListener('mouseup', function (e) { var p = pos(e); handlers.up(p.x, p.y); });
      } else {
        api.onTouchStart(function (e) { var p = pos(e); handlers.down(p.x, p.y); });
        api.onTouchMove(function (e) { var p = pos(e); handlers.move(p.x, p.y); });
        api.onTouchEnd(function (e) { var p = pos(e); handlers.up(p.x, p.y); });
      }
    },

    report: function (name, params) {
      if (GL.Analytics) GL.Analytics.record(name, params);
    }
  };

  GL.Platform = Platform;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
