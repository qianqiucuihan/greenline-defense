// 广告服务：频次控制（对应文档 5.1），防止诱导与频繁弹窗
(function (root) {
  'use strict';
  var GL = root.GL;

  var AdService = {
    state: { lastInterstitialAt: 0, interstitialToday: 0, day: '', dailyRewards: 0, doubleLevels: {} },

    load: function () {
      try {
        var raw = GL.Platform.getStorage('gl_ad_state');
        if (raw) {
          var p = JSON.parse(raw);
          for (var k in this.state) if (p[k] !== undefined) this.state[k] = p[k];
        }
      } catch (e) { /* 忽略 */ }
      this.rollDay();
    },

    save: function () {
      GL.Platform.setStorage('gl_ad_state', JSON.stringify(this.state));
    },

    today: function () {
      var d = new Date();
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    },

    rollDay: function () {
      var t = this.today();
      if (this.state.day !== t) {
        this.state.day = t;
        this.state.interstitialToday = 0;
        this.state.dailyRewards = 0;
        this.save();
      }
    },

    // 激励视频：带频控的统一入口
    showRewarded: function (slotKey, onDone) {
      var lim = GL.Config.ADS.limits;
      this.rollDay();
      if (slotKey === 'rewardedDaily' && this.state.dailyRewards >= lim.dailyPerDay) {
        onDone(false); return;
      }
      GL.Platform.showRewardedAd(slotKey, function (ok) {
        if (ok && slotKey === 'rewardedDaily') {
          AdService.state.dailyRewards++;
          AdService.save();
        }
        onDone(ok);
      });
    },

    isDoubleUsed: function (levelId) { return !!this.state.doubleLevels[levelId]; },
    markDoubleUsed: function (levelId) {
      this.state.doubleLevels[levelId] = true;
      this.save();
    },

    // 插屏：间隔 ≥ 5 分钟且每日 ≤ 2 次
    maybeShowInterstitial: function () {
      var lim = GL.Config.ADS.limits;
      this.rollDay();
      if (this.state.interstitialToday >= lim.interstitialPerDay) return false;
      var now = Date.now();
      if (now - this.state.lastInterstitialAt < lim.interstitialMinGapSec * 1000) return false;
      this.state.lastInterstitialAt = now;
      this.state.interstitialToday++;
      this.save();
      GL.Platform.showInterstitial();
      return true;
    }
  };

  GL.AdService = AdService;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
