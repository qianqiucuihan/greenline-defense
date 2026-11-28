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

    // ---------- 核心自定义：图片加载 / 选图 / 裁剪 / 文字输入 ----------
    // 统一把图片读成可绘制的 Image 对象（浏览器用 Image，小游戏用 wx.createImage）
    loadImage: function (src, onLoad) {
      if (!src) return false;
      try {
        if (type === 'browser') {
          if (typeof Image === 'undefined') return false;
          var img = new Image();
          img.onload = function () { onLoad(img); };
          img.onerror = function () { /* 加载失败保持默认形象 */ };
          img.src = src;
          return true;
        }
        if (api && api.createImage) {
          var im = api.createImage();
          im.onload = function () { onLoad(im); };
          im.onerror = function () { /* 同上 */ };
          im.src = src;
          return true;
        }
      } catch (e) { /* 降级为默认形象 */ }
      return false;
    },

    canPickImage: function () {
      if (type === 'browser') return typeof document !== 'undefined' && !!document.createElement;
      return !!(api && (api.chooseMedia || api.chooseImage));
    },

    // 选一张手机相册/本机图片，返回原始地址（dataURL 或本地临时路径）
    pickImage: function (cb) {
      if (type === 'browser') {
        if (typeof document === 'undefined' || !document.createElement) { cb(null); return; }
        var input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.style.display = 'none';
        input.onchange = function () {
          var file = input.files && input.files[0];
          if (!file || typeof FileReader === 'undefined') { cb(null); return; }
          var reader = new FileReader();
          reader.onload = function () { cb(reader.result); };
          reader.onerror = function () { cb(null); };
          reader.readAsDataURL(file);
        };
        if (document.body && document.body.appendChild) document.body.appendChild(input);
        input.click();
        return;
      }
      if (!api) { cb(null); return; }
      var done = function (res) {
        var p = null;
        if (res && res.tempFiles && res.tempFiles[0]) p = res.tempFiles[0].tempFilePath || res.tempFiles[0].path;
        if (!p && res && res.tempFilePaths) p = res.tempFilePaths[0];
        cb(p || null);
      };
      var fail = function () { cb(null); };
      if (api.chooseMedia) api.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['compressed'], success: done, fail: fail });
      else api.chooseImage({ count: 1, sizeType: ['compressed'], success: done, fail: fail });
    },

    // 居中裁成正方形并缩到 256px，导出 dataURL（体积约 20-40KB，可安全存本机）
    makeAvatar: function (src, cb) {
      var size = (GL.Config.CORE && GL.Config.CORE.photoSize) || 256;
      this.loadImage(src, function (img) {
        var c = null;
        try {
          if (type === 'browser' && typeof document !== 'undefined' && document.createElement) c = document.createElement('canvas');
          else if (api && api.createCanvas) c = api.createCanvas();
        } catch (e) { c = null; }
        if (!c || !c.getContext) { cb(src); return; }
        c.width = size;
        c.height = size;
        var cc = c.getContext('2d');
        var w = img.width || size;
        var h = img.height || size;
        var s = Math.min(w, h);
        try {
          cc.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
        } catch (e) { cb(src); return; }
        var out = src;
        try { if (c.toDataURL) out = c.toDataURL('image/jpeg', 0.82); } catch (e) { out = src; }
        cb(out);
      });
    },

    // 文字输入：浏览器用 prompt，小游戏用带 editable 的 showModal
    promptText: function (defaultValue, cb) {
      if (type === 'browser' && typeof window !== 'undefined' && window.prompt) {
        var v = window.prompt('给你的核心起个名字（最多 6 个字）', defaultValue || '');
        cb(v === null ? null : v);
        return true;
      }
      if (api && api.showModal) {
        api.showModal({
          title: '核心命名',
          editable: true,
          placeholderText: '最多 6 个字',
          content: defaultValue || '',
          success: function (res) { cb(res && res.confirm ? (res.content || '') : null); },
          fail: function () { cb(null); }
        });
        return true;
      }
      return false;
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
