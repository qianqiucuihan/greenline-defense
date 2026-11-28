// 轻量事件总线
(function (root) {
  'use strict';
  var GL = root.GL;

  function EventBus() { this.map = {}; }

  EventBus.prototype.on = function (name, fn) {
    (this.map[name] || (this.map[name] = [])).push(fn);
    return this;
  };

  EventBus.prototype.off = function (name, fn) {
    var list = this.map[name];
    if (!list) return this;
    var i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
    return this;
  };

  EventBus.prototype.emit = function (name, payload) {
    var list = this.map[name];
    if (!list) return;
    for (var i = 0; i < list.length; i++) list[i](payload);
  };

  GL.EventBus = EventBus;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
