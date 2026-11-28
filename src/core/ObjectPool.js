// 对象池：敌人 / 投射物 / 特效复用，避免战斗中频繁创建销毁
(function (root) {
  'use strict';
  var GL = root.GL;

  function ObjectPool(factory, reset, preload) {
    this.factory = factory;
    this.reset = reset;
    this.pool = [];
    for (var i = 0; i < (preload || 0); i++) this.pool.push(factory());
  }

  ObjectPool.prototype.get = function () {
    return this.pool.length ? this.pool.pop() : this.factory();
  };

  ObjectPool.prototype.put = function (obj) {
    if (this.reset) this.reset(obj);
    if (this.pool.length < 200) this.pool.push(obj);
  };

  ObjectPool.prototype.size = function () { return this.pool.length; };

  GL.ObjectPool = ObjectPool;
})(typeof window !== 'undefined' ? window : (typeof GameGlobal !== 'undefined' ? GameGlobal : this));
