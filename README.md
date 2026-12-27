# 三国山河

**[开始游戏](https://vinqon.github.io/three-kingdom-game/)　·　[备用入口](https://sanguo-shanhe.vinqon.chatgpt.site/)　·　[观看 60 秒宣传片《兵临襄阳》](https://vinqon.github.io/three-kingdom-game/videos/trailer.mp4)**

一款可以在电脑和手机浏览器里直接玩的三国单机回合制策略游戏。选择曹魏、蜀汉或孙吴，在全图上调兵遣将，也可以跟着队伍走过河桥，看城楼换旗。无需安装或登录。

[![《兵临襄阳》实机片段，点击播放完整有声宣传片](docs/images/trailer.webp)](https://vinqon.github.io/three-kingdom-game/videos/trailer.mp4)

## 从江陵出兵，试打一场襄阳之战

在首页点 **襄阳之战**，就能接手一场已经布好兵的战局。江陵有 7 兵，襄阳有 4 兵。你可以按预设派出 6 兵，也可以先把出兵数调低，看看城防、地形和武将克制怎样影响胜负。

| 地图 · 看全局 | 3D · 跟随行军 |
| --- | --- |
| ![地图上显示江陵向襄阳进攻，出发城扣除 6 兵](docs/images/attack.jpg) | ![同一支蜀军在三维场景中列队过桥](docs/images/column.jpg) |
| 出发时江陵扣兵，抵达后襄阳更新守军和归属。 | 右上角切到 **3D**，选 **跟随** 看全程，选 **运镜** 略过重复路段。 |

两种视图共用同一场战斗。你可以在行军时暂停，切换视图后继续。战后点 **回看上一战**，不会再次扣兵或结算。

## 实机演示

同一场襄阳之战，分别在三种光景下录制。点击下方链接播放视频。

| 视频 | 时长 | 看点 |
| --- | ---: | --- |
| [兵临襄阳 · 宣传片](https://vinqon.github.io/three-kingdom-game/videos/trailer.mp4) | 60 秒 | 三方城池、出征、交锋与易帜 |
| [夕照](https://vinqon.github.io/three-kingdom-game/videos/xiangyang-dusk.mp4) · [烟雨](https://vinqon.github.io/three-kingdom-game/videos/xiangyang-storm.mp4) · [月夜](https://vinqon.github.io/three-kingdom-game/videos/xiangyang-moon.mp4) | 各约 36 秒 | 从江陵开门出兵到攻占襄阳，保留游戏原声 |
| [自由镜头操作](https://vinqon.github.io/three-kingdom-game/videos/camera.mp4) | 约 22 秒 | 在一次拖动中切换平移和旋转，再拉近看城内 |
| [行军步速对照](https://vinqon.github.io/three-kingdom-game/videos/march-speed.mp4) | 约 9 秒 | 固定在同一座桥旁，左侧正常速度，右侧半速 |

| 烟雨中的襄阳河桥 | 城门里的襄阳南市 |
| --- | --- |
| [![行军灯火倒映在雨中的河面上](docs/images/river.jpg)](https://vinqon.github.io/three-kingdom-game/videos/xiangyang-storm.mp4) | ![襄阳南市的牌楼、行人和两侧商铺](docs/images/market.jpg) |

## 开一局自己的天下

在 **开局设置** 里选势力、12 / 18 / 24 城、初始兵力和对手难度。**同时占领另外两方的首都即可获胜**。曹魏的首都是许昌，蜀汉是成都，孙吴是建业。

![二十四城全图，选中许昌后可在右侧下令调兵](docs/images/map.jpg)

- 每回合有 2 次常规行动。调兵只能前往相邻的己方城池，进攻只能选择相邻的敌城。出发城至少留 1 兵。
- 每兵代表 100 人。回合开始时，兵力低于 6 的普通城和低于 8 的首都自动增加 1 兵。
- 青绿色箭头表示调兵，橙红色箭头表示进攻。战力相同则守方获胜，下令前可以查看双方战力和预计结果。

### 3D 镜头操作

| 操作 | 电脑 | 手机或平板 |
| --- | --- | --- |
| 平移 | 鼠标拖动 | 单指拖动 |
| 环绕和俯仰 | 按住 `Ctrl` 拖动 | 双指旋转或同向上下拖动 |
| 缩放 | 滚轮 | 双指开合 |
| 隐藏界面 | 按 `H`，按 `Esc` 返回 | 点 **沉浸**，轻触画面返回 |

## 本地运行

使用 Node.js 24。在仓库根目录运行以下命令，打开 [本地游戏](http://127.0.0.1:4173/)。

```sh
npm run dev
```

开发服务器会先把 `src/game/` 中的规则编译到 `public/game/`。游戏使用本地资源，运行和单元测试都不需要另装前端依赖。

```sh
npm run build
npm test
```

[纯 2D 旧版](https://github.com/vinqon/three-kingdom-game/tree/only2d) · [历史设定与素材来源](docs/historical-sources.md) · [玩法与技术方案](three-kingdoms-v1-plan.md)
