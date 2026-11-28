// 合成音效：Web Audio 实时生成，零外部音频资源，适配小游戏（无 AudioContext 时静默降级）
(function (root) {
  'use strict';
  var GL = root.GL;

  var ctx = null;
  var enabled = true;

  function ensure() {
    if (!enabled) return null;
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  function tone(freq, duration, type, volume, slideTo) {
    var ac = ensure();
    if (!ac) return;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, ac.currentTime + duration);
      gain.gain.setValueAtTime((volume || 0.12), ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + duration + 0.02);
    } catch (e) { /* 音频不可用时静默 */ }
  }

  // 轻量 BGM：4 音符循环琶音，音量很低，避免儿童听觉疲劳
  var bgmTimer = null;
  var bgmStep = 0;
  var BGM_NOTES = [261.6, 329.6, 392.0, 329.6];

  var AudioManager = {
    setEnabled: function (v) { enabled = !!v; },
    isEnabled: function () { return enabled; },

    startBgm: function () {
      if (bgmTimer || typeof setInterval === 'undefined') return;
      bgmTimer = setInterval(function () {
        if (!GL.SaveManager || !GL.SaveManager.data.settings.bgm) return;
        tone(BGM_NOTES[bgmStep % BGM_NOTES.length], 0.22, 'sine', 0.025);
        bgmStep++;
      }, 420);
    },

    stopBgm: function () {
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    },

    play: function (name) {
      if (!GL.SaveManager || !GL.SaveManager.data.settings.sfx) return;
      switch (name) {
        case 'click':    tone(660, 0.08, 'sine', 0.08); break;
        case 'build':    tone(420, 0.14, 'triangle', 0.12, 620); break;
        case 'shoot':    tone(780, 0.06, 'square', 0.04, 640); break;
        case 'hit':      tone(180, 0.07, 'sawtooth', 0.06); break;
        case 'kill':     tone(520, 0.16, 'sine', 0.10, 180); break;
        case 'coin':     tone(880, 0.10, 'sine', 0.09, 1320); break;
        case 'evolve':   tone(440, 0.35, 'triangle', 0.14, 1320); break;
        case 'ultimate': tone(330, 0.60, 'sawtooth', 0.16, 1760); break;
        case 'skill':    tone(240, 0.30, 'square', 0.10, 960); break;
        case 'win':
          tone(523, 0.18, 'sine', 0.12);
          setTimeout(function () { tone(659, 0.18, 'sine', 0.12); }, 160);
          setTimeout(function () { tone(784, 0.35, 'sine', 0.13); }, 320);
          break;
        case 'lose':     tone(300, 0.50, 'triangle', 0.12, 110); break;
        case 'wave':     tone(392, 0.20, 'sine', 0.09, 588); break;
        case 'achieve':
          tone(784, 0.12, 'sine', 0.10);
          setTimeout(function () { tone(1046, 0.28, 'sine', 0.11); }, 120);
          break;
        default: break;
      }
    }
  };

  GL.Audio = AudioManager;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
