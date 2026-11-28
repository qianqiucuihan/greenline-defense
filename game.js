// 绿野防线 · 微信/抖音小游戏入口
// 两个平台的小游戏环境都提供 GameGlobal 与 createCanvas，业务代码共用 src/ 下的模块。
require('./src/core/Global.js');
require('./src/platform/PlatformAdapter.js');
require('./src/core/EventBus.js');
require('./src/core/ObjectPool.js');
require('./src/core/SaveManager.js');
require('./src/core/AudioManager.js');
require('./src/core/AdService.js');
require('./src/config/Config.js');
require('./src/game/PathController.js');
require('./src/game/LevelDesign.js');
require('./src/game/SpriteCache.js');
require('./src/game/ArtRenderer.js');
require('./src/game/Entities.js');
require('./src/game/EvolutionSystem.js');
require('./src/game/WaveManager.js');
require('./src/game/InfiniteMode.js');
require('./src/game/MetaSystems.js');
require('./src/game/BattleScene.js');
require('./src/ui/UI.js');
require('./src/main.js');

GL.Main.start();
