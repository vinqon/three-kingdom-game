# Design QA

## 全局地图与 3D 切换复查

- 初次进入战局默认显示地图。看[进攻中的兵力](./artifacts/map-mode/map-mode/1440-attack.jpg)、[攻占后的变化](./artifacts/map-mode/map-mode/1440-captured.jpg)、[守住后的结果](./artifacts/map-mode/map-mode/1440-held.jpg)和[手机调兵](./artifacts/map-mode/map-mode/390-transfer.jpg)。
- [浏览器记录](./artifacts/map-mode/map-mode/results.json)覆盖 1440 × 900、390 × 844、844 × 390、320 × 568、568 × 320、768 × 1024。用 Chrome 新建浏览器会话，验证地图预览、出兵、到达、确认后的数字、标签可点和三种结果。在桌面和竖屏检查暂停切换、电脑行动与跨视图回放。另检查刷新后的偏好和禁用三维时的地图回退。
- 实测发现短路线上的行军数字会碰到城名，已将上下两城的名字排在行军线外，密集区域单独安放变化数字。小横屏原本超出顶部的重开按钮也已缩小。自动测试按三档地图的 156 个有向行军组合核对标签范围及遮挡，检查出发城只扣一次兵、目标城抵达时更新。
- [三维镜头回归](./artifacts/map-mode/navigation/navigation.json)保留原来的平移、Ctrl 拖动转向、缩放上限、跟随和回放功能。本轮使用桌面浏览器模拟不同屏幕，未测实体手机，未进行完整 V1 发布验收。

## 2026 年 12 月 13 日 · 远景、步态和自由视角复查

[本地实机观战页](./artifacts/landscape-review/index.html)收录了三段有声战斗、[正常和半速的同机位对照](./artifacts/landscape-review/speed.mp4)、[镜头操作实录](./artifacts/landscape-review/camera.mp4)、十组实机画面对照和二十四城图册。录像和检查资料放在游戏资源目录之外。

### 镜头、控制和人数

- [开场](./artifacts/landscape-review/opening/final-1920-dusk.jpg)把贴近镜头的两名守军移回仪仗队。开场仍有 300 名驻军。巡城和街巷以街市为主体，走动的居民在镜头前留出空地。自由观察和行动镜头的最近距离为 8 个地图单位。[汉中出城调整前](./artifacts/landscape-review/compare/hanzhong-before.jpg)有树冠遮挡，改为沿着主街上方取景后，[跟随画面](./artifacts/landscape-review/compare/hanzhong-after.jpg)可看清队列。
- [同一次鼠标拖动的镜头记录](./artifacts/landscape-review/timing/camera.json)中，正常拖动只改变位置，按住 Ctrl 只改变朝向和俯仰，松开 Ctrl 后继续平移。滚轮拉近到距离 8 停止。按 H 或点击「沉浸」可以隐藏界面。演示录像额外标出鼠标、按键和缩放停止位置。
- [六种窗口尺寸检查](./artifacts/landscape-review/free-view/results.json)包含 568 × 320 小横屏和 768 × 1024 平板视口。每次都检查 24 个城名的矩形是否相交，并核对标签中心能否点到对应城市。只调整网页标签，不移动城池或重算道路。[四种触控模拟](./artifacts/landscape-review/gestures/results.json)覆盖单指平移、双指开合、转动、俯仰、中断后再次拖动和点击退出。以上使用桌面 Chrome 模拟，未在实体手机上测量。
- [七种视口的观战检查](./artifacts/landscape-review/landscape/results.json)检查临时收起下令面板、退出后恢复、暂停时切换城市、三种光景及画面静止。暂停时，间隔 270 毫秒对画布缩小至 200 × 112 后采样比较，三种光景分别保持一致。[电脑回合检查](./artifacts/landscape-review/opponent-controls/results.json)在五种视口暂停、跟随并跳过电脑演出，确认玩家回到第二轮，可再次结束回合。
- [行动镜头记录](./artifacts/landscape-review/orders/checks.json)包含 12 城的 48 种、18 城的 64 种、24 城的 82 种调兵或交战场景。每种检查五个时间点，共 970 帧。[操作流程](./artifacts/landscape-review/flow/playback.log)另外覆盖回放不重复结算、电脑行动和调兵。[三维启动失败时的回退](./artifacts/landscape-review/flow/fallback.log)也通过了检查。

### 行军和换脚

- 同机位的两次过桥分别测得每秒 0.26444 和 0.13217 个地图单位，半速约为正常的 49.98%。[原始记录](./artifacts/landscape-review/pace.json)包含游戏时刻、镜头位置和位移。两侧视频按实际采集时长并排播放。
- [脚底位置抽样](./artifacts/landscape-review/timing/foot-study.json)取 16 名角色、左右脚各一轮、每轮 120 个位置，在半速、正常、两倍、五倍四档计算。换脚时的平均前移量由 8.46 厘米降至约 0.47 厘米。以鞋底距地面不足 0.01 厘米作为接触判定。这个数字针对平直路段的关节计算，不能代表转弯、坡面和交战时的全部动作。
- [五倍速连续跟随](./artifacts/landscape-review/continuous/flow.json)耗时约 91.4 秒，模拟时间约 449.54 秒，记录 5255 帧。出城、行军、过桥、交战、队尾入城和换旗按顺序完成，未按运镜剪辑跳过路段。最后进入襄阳的 200 人对应战报中的 2 兵。

### 实机影片和负载

| 光景 | 录像 | 画面帧数 | 本机平均每秒帧数 |
| --- | --- | ---: | ---: |
| 夕照 | [有声录像](./artifacts/landscape-review/xiangyang-dusk.mp4) | 1090 | [59.5](./artifacts/landscape-review/timing/dusk.json) |
| 烟雨 | [有声录像](./artifacts/landscape-review/xiangyang-storm.mp4) | 1090 | [59.8](./artifacts/landscape-review/timing/storm.json) |
| 月夜 | [有声录像](./artifacts/landscape-review/xiangyang-moon.mp4) | 1088 | [59.8](./artifacts/landscape-review/timing/moon.json) |

三段录像直接采集游戏画面和声音，分别约 36 秒，分辨率 1920 × 1080，输出每秒 30 帧。每段均检查完整解码、音轨电平及逐秒缩略图。自动运镜保留了镜头切换。实机性能在 Apple M6 的 Chrome 上另开 1440 × 900 窗口测量，主要画面为沉浸模式，统计包括开始和退出时的界面过渡。录像本身的帧数与游戏运行速度分开记录。所有光景的战斗采样中，近景人物模型数量的峰值均为 0。

重新采集时单独运行浏览器。[烟雨版](./artifacts/landscape-review/timing/capture-storm.json)中，超过 80 毫秒的相邻画面间隔由 9 次降至 0 次。月夜版三次采集分别有 3、12 和 4 次超过 80 毫秒，保留第一次。[月夜采集记录](./artifacts/landscape-review/timing/capture-moon.json)列出了各次的帧数和最长画面间隔。录制过程与上表的游戏运行速度分开统计。

[实机页面核对记录](./artifacts/landscape-review/review.json)覆盖 1440 × 900、390 × 844、844 × 390 和 320 × 568。桌面检查了所有光景、八个章节、十组截图与 72 张城市图。另用本地文件直接打开实机页面，并核对影片元数据和图册图片。可用 `node scripts/serve-review.mjs 4287` 启动只在本机监听的查看服务，再用 `node scripts/verify-review.mjs http://127.0.0.1:4287/` 复查。

构建成功，[128 项自动测试](./artifacts/landscape-review/flow/tests.log)全部通过。镜头、动作、录像和画面采样数据见[本轮检查汇总](./artifacts/landscape-review/inspection.json)。实机画面使用实时模型、程序化环境和部分简化的人群表现。未逐帧人工检查每条路线和每个自由视角，也未进行完整 V1 发布验收。建筑和地貌为美术创作，不能由这些结果推断为史实复原或真人电影画质。

## 2026 年 12 月 13 日 · 全队运镜、步速和鼠标

[夕照战斗实录](./artifacts/arrival-review/xiangyang-dusk.mp4)和[烟雨战斗实录](./artifacts/arrival-review/xiangyang-storm.mp4)均为 1920 × 1080、有声、每秒 30 帧，录得 1089 帧，约 36.3 秒。直接录制浏览器画布和游戏合成的声音，检查了完整解码和逐秒取样。默认运镜依次交代城门、队列、过桥、列阵、交锋、入城、收队和换旗，取消人物脸部特写。开局页已移除人物近观入口。

### 步幅和时间

- [固定机位对照录像](./artifacts/arrival-review/speed.mp4)上下两段从同一座桥的同一个位置开始，分别在游戏中设为 1 倍和 0.5 倍。两次均记录约 9.76 秒，截取前 9.5 秒并排版。未在后期改变速度。队首分别走了约 2.579 和 1.290 个地图单位。[位移与相机记录](./artifacts/arrival-review/pace.json)对应正常速度每秒约 0.264、半速约 0.132 个单位。
- 重新校准脚底接触和转弯耗时。同名城市在不同地图上的坐标可能不同，离线动作数据按两端坐标区分。相邻关系与道路没有修改。按双向通行范围调整部分城外建筑，补上门槛前过渡坡。队尾经过后合门，守住时守军先转身，只有占领时换旗。超过城内街道容量的大队伍会转入城外营区，属于简化表现。
- 在实际对局切到「跟随」，设为 5 倍速从出城连续看到换旗，未使用下一幕或跳过。记录 5486 次浏览器画面更新，历时约 91.4 秒，行动时间约 449.54 秒。最大单次时钟推进约 0.084 秒，队尾结束时计入 200 人，结算仅一次。[完整记录](./artifacts/arrival-review/continuous/flow.json)。这条路线的 1 倍连续播放约 7 分 30 秒。默认运镜通过切换机位省略重复路段。
- [烟雨战性能取样](./artifacts/arrival-review/timing/storm.json)在这台电脑的 Chrome 开启声音，1440 × 900 视口共记录 2209 次画面回调，平均每秒约 59.7 次。各阶段最近一档的面部模型数峰值均为 0。该数据不是显示器实际帧率或实体手机性能。

### 控制和战果

- [四种视口操作测试](./artifacts/arrival-review/controls/navigation.json)覆盖 1440 × 900、390 × 844、844 × 390、320 × 640。普通拖动保持水平和俯仰角，按住 Ctrl 改变角度而不平移，重复放大受距离下限约束。另从[城名标签](./artifacts/arrival-review/labels.json)起拖并在同一次拖动中按下和释放 Ctrl，未误选城市。随后单击选城正常。
- [行动取样数据](./artifacts/arrival-review/paths/checks.json)覆盖三档地图 194 种调兵、攻占和守住组合，每种五帧，共 970 帧。检查取景距离、入城人数和结果。在自动机位附近按树冠高度调整俯仰，手动接管时不做这种调整。另检查了暂停、侧看、跟随、回看、跳过、电脑行动、调兵、开局、街巷、巡城和三维不可用时的平面回退。声音测试开始时曾在首帧之前读取到零，改为等待场景和音频都有输出后，[四种视口复测](./artifacts/arrival-review/check-sound/audio-checks.json)均通过。
- 构建与 115 项测试通过。上述为自动测试和桌面浏览器抽样。未做实体手机测量，不能据此断言所有视角、兵力和画质都已达到最终电影级效果。

## 2026 年 12 月 13 日 · 二十四城主院、民居和巡城

[打开二十四城实机对照页](./artifacts/town-review/index.html)。已在 Chrome 逐一载入 24 城的地标、全城、街巷和改建前全城共 96 张图，验证左右切换、三段影片播放、定位到地标段和手机宽度。旧图使用修改前的三维模块与固定城市机位，新图由对局界面的按钮进入后截取画布。

### 城市变化

- 24 座城各有一组主院设计，城门分六种形式。主院外增加 444 个城内民居地块和 152 个城外地块，数量按 24 城板面统计。地块数量与战局人口无关。查看[洛阳重檐正殿](./artifacts/town-review/views/landmark-luoyang.jpg)、[许昌连阙府](./artifacts/town-review/views/landmark-xuchang.jpg)、[成都锦苑](./artifacts/town-review/views/landmark-chengdu.jpg)和[建业江上重阁](./artifacts/town-review/views/landmark-jianye.jpg)。
- 修正初版地标机位切掉屋脊、灯串挡住南市牌匾、柴桑后院靠近港池等问题。检查进出城队列时调整了宛城、襄阳、成都、建业、柴桑和长沙的外院或民居。城池坐标与原始道路保持不变。自动测试对三档地图 156 个方向取样，检查新增城外地块和后院是否与行军转弯相交。
- 月夜主院使用与建筑位置对应的灯光，庭院水面和树冠有动态效果。近看仍能辨认共用的建筑构件、市场摊位和树叶纹理。城市布局经过艺术化处理，没有逐城按遗址复原。

### 真实浏览器复查

- 1440 × 810 完成 24 城的观城、地标、全屏、街巷和切回操作。390 × 844、844 × 390、320 × 640 各检查了成都、邺城、建业、洛阳、宛城和柴桑。检查按钮命中、当前城名、地标名称、退出巡城和面板状态。[操作记录](./artifacts/town-review/results.json)、[竖屏实机控件](./artifacts/town-review/controls/390-site.jpg)、[24 城竖屏主院取样](./artifacts/town-review/portrait.jpg)。手机为 Chrome 模拟视口。
- [成都夕照](./artifacts/town-review/chengdu-dusk.mp4)、[建业月夜](./artifacts/town-review/jianye-moon.mp4)和[洛阳烟雨](./artifacts/town-review/luoyang-storm.mp4)均从完整的 30 秒巡城中录取约 29.63 秒。每段为 1920 × 1080、每秒 30 帧、889 帧的有声画布录像。已完整解码，按秒检查城门、长街、商铺、地标和全城。三次均等待游戏正常返回，确认对应指令面板内容未改变。
- 构建通过，110 项自动测试通过。另复查了[18 组开局画面](./artifacts/town-review/opening/checks.json)、示范战、暂停、变速、回放、跳过、调兵、电脑行动、24 城标签、18 城键盘选城及平面回退。四种视口复查巡城接管、点击和 Esc 返回。
- [1440 × 900 烟雨战采样](./artifacts/town-review/timing/storm.json)共记录 1128 次浏览器更新回调，整场平均每秒 58.9 次，交锋 59.1 次。这是本机一次采样，不能代表实际输出帧率或实体手机表现。上述检查不构成完整第一版或最终电影级画质验收。

## 2026 年 12 月 13 日 · 人物近观、装束与队列

[战斗录像与新旧画面对照](./artifacts/wardrobe-review/index.html)可在本地浏览器打开。切换版本或光景时保留播放位置。底部对照图使用同一条行动路线和相同进度，近景的拍摄角度和距离随版本调整。三种光景的新旧录像均已在 Chrome 验证切换与定位。

### 人物近观

- [开局入口](./artifacts/wardrobe-review/studio/1440-start.jpg)、[披风领队](./artifacts/wardrobe-review/studio/1440-bust.jpg)、[面部近观](./artifacts/wardrobe-review/studio/1440-face.jpg)、[束发军士](./artifacts/wardrobe-review/studio/390-wrapped.jpg)、[布袍军士](./artifacts/wardrobe-review/studio/1440-coat.jpg)、[甲衣军士](./artifacts/wardrobe-review/studio/1440-guard.jpg)。人物近观是单独的实时三维页面，使用游戏里的近景人物，室内场景和灯光与实际战场不同。
- 1440 × 900、1024 × 768、390 × 844、844 × 390 和 320 × 568 检查所有可见按钮和链接的点击区域，分别切换四套造型、三种服色、三个观察距离。验证旋转、环看、暂停、继续、键盘缩放、复位，以及返回开局并进入示范战。[浏览器检查记录](./artifacts/wardrobe-review/studio/results.json)没有页面或资源加载错误。另在桌面验证了滚轮，在三种手机视口通过 Chrome 模拟双指缩放并复位。[手势检查记录](./artifacts/wardrobe-review/studio/gestures.json)给出镜头距离变化。尚未用实体手机测试。

### 队列和战斗

- [夕照](./artifacts/wardrobe-review/xiangyang-dusk.mp4)、[烟雨](./artifacts/wardrobe-review/xiangyang-storm.mp4)、[月夜](./artifacts/wardrobe-review/xiangyang-moon.mp4)各为 1920 × 1080、556 帧、约 18.53 秒，每秒 30 帧，声音来自游戏本身。已完整解码并按秒抽查，另看了[行军全景](./artifacts/wardrobe-review/dusk-march.jpg)、[领队近景](./artifacts/wardrobe-review/dusk-portrait.jpg)和[烟雨交锋](./artifacts/wardrobe-review/storm-fight.jpg)。三次均核对攻占襄阳后留下 2 兵。
- [12 城](./artifacts/wardrobe-review/routes/12.jpg)、[18 城](./artifacts/wardrobe-review/routes/18.jpg)各 12 个跨势力方向，[24 城](./artifacts/wardrobe-review/routes/24.jpg)为 14 个。浏览器加载实际场景模块，每个方向看四个时刻，共 152 帧。[人员计数](./artifacts/wardrobe-review/routes/casts.json)包含当前加载的附近驻军，和当时的攻守方人数分列。拍摄时先确认四类装束合计等于加载的军士数，行军中有两名领队。领队属于原有队伍。
- 修复了阵型变宽时按原编号直接插值导致多条轨迹相交的问题。分别使用出城和归队位置分配，在 400、600、2000 和 3500 人样本中，以 25 个进度检查局部站位。测试检查同队角色中心间距，不代表所有接触姿势都无穿插。另检查年龄与表情索引、发须附着点、四套造型的三档精度和重心变化后的脚底高度。
- [烟雨战单次采样](./artifacts/wardrobe-review/timing/storm.json)在 1440 × 900 的本机 Chrome 中进行，开启声音后记录到 1139 次画面更新回调，整场平均每秒 59.5 次，交锋约 60 次。不是显示器或手机的实测输出帧率。
- 构建成功，106 项测试通过。桌面和手机视口另复查了[过桥暂停与镜头接管](./artifacts/wardrobe-review/controls/results.json)、[声音开关和回放](./artifacts/wardrobe-review/sound/audio-checks.json)、电脑行动、调兵、24 城标签和巡城。另检查 18 城键盘操作与平面回退。

角色仍有共用的基础面部、体型及动作，密集交锋时部分服饰和肢体可能相交。场景、服饰和城池采用艺术设计。此轮未验收最终电影级写实效果或完整第一版。

## 2026 年 12 月 13 日 · 河桥与水岸实机复查

[打开本地录像对照页](./artifacts/river-review/index.html)。可选夕照、烟雨、月夜，点击「过桥」从约第 7 秒开始播放。切换版本会保留播放位置，两次录制的开始时刻有轻微差别。对照页在本地 Chrome 中验证了三种光景下新旧版本的切换、保留时间和竖屏宽度。

### 画面和声音

[夕照](./artifacts/river-review/xiangyang-dusk.mp4)、[烟雨](./artifacts/river-review/xiangyang-storm.mp4)和[月夜](./artifacts/river-review/xiangyang-moon.mp4)均为 1920 × 1080 的有声浏览器录屏，每段 556 帧，每秒 30 帧，画面时长约 18.53 秒。三段已完整解码并逐秒抽查，另试听了夕照过桥至交战段。录屏使用实际游戏画布和游戏合成的双声道声音，编码时统一为每秒 30 帧。镜头取自游戏运镜，未插入外部画面。

- [水面低机位](./artifacts/river-review/dusk-river.jpg)、[桥面队伍](./artifacts/river-review/dusk-crest.jpg)、[烟雨水面](./artifacts/river-review/storm-river.jpg)、[月夜桥灯](./artifacts/river-review/moon-crest.jpg)。桥面与人物共用高度曲线。桥下有倒影、桥墩周边水纹和船只。浅水颜色读取地形高度，远处山体与河床连接处限制了陡坡。桥灯和水纹采用近似绘制，未模拟完整的流体与光照。
- 三档地图共有 24 个不同桥位。12 城和 18 城各 11 座，24 城 14 座。测试中发现合肥至庐江只在 24 城的寿春水道上需要桥，已按场景修正。为防近景树干遮挡，桥心附近给侧向镜头留出空间。没有调整城池坐标、路线连接或战斗规则。
- 浏览器直接加载三维模块，在[12 城](./artifacts/river-review/routes/12.jpg)、[18 城](./artifacts/river-review/routes/18.jpg)、[24 城](./artifacts/river-review/routes/24.jpg)分别抽查 16、20、28 个有向命令，共 133 帧。[取样顺序](./artifacts/river-review/routes/routes.json)包含调兵和进攻。61 个方向有水面跟拍，另 3 个方向在出城阶段就经过桥梁，使用原有全景。这些取样不能证明任意角度和人数下都不会发生遮挡。

### 操作和性能

- 构建完成，102 项测试通过。新增检查覆盖固定桥位、双向高度、队列连续性、桥上镜头位置、岸边取样、船只位置及声音。脚本入口见验收文档。
- 1440 × 900、390 × 844、844 × 390 和 320 × 640 下，在过桥时暂停。两个不同时间的缩小画布相同，拖动后画布变化，进度保持不变。切换近看、运镜、继续、跳过、回放后，战报没有增加，襄阳剩 2 兵。[操作记录](./artifacts/river-review/controls/results.json)、[自由观察](./artifacts/river-review/controls/1440-orbit.jpg)、[竖屏近看](./artifacts/river-review/controls/390-deck.jpg)。
- 另检查了 24 城标签、电脑行动、调兵、18 城键盘操作和三维不可用时的平面回退。四种视口检查巡城接管和退出。复查 [18 组开局](./artifacts/river-review/opening/checks.json)及[四种视口声音](./artifacts/river-review/sound/audio-checks.json)。手机使用 Chrome 模拟的屏幕尺寸，未在实体手机上测量性能。
- [开启声音的烟雨战](./artifacts/river-review/timing/storm.json)独立运行一次，浏览器记录 1139 次画面更新回调，平均每秒 59.6 次。过桥期间记录 186 次回调，平均每秒 60 次。这是本机采样，不能代表实际显示帧率或其他设备表现。

人员装束、建筑部件和船型仍有复用。远距离行军压缩了时间，密集交锋偶有穿插。此处记录的是河桥与水岸的阶段复查，完整第一版与最终电影级画质尚未验收。

## 2026 年 12 月 12 日 · 襄阳开场、人物表情与有声战斗

[开局实机对照页](./artifacts/gate-review/index.html)可在本地浏览器直接打开。拖动滑块对比本次调整前后的桌面和竖屏画面，切换夕照、烟雨、月夜后可观看对应战斗。前后两次均截图自浏览器，画面中的旗帜与镜头会随时间轻微移动。

### 城门与人物

- [宽屏夕照](./artifacts/gate-review/final-1920-dusk.jpg)、[竖屏烟雨](./artifacts/gate-review/final-390-storm.jpg)、[小屏月夜](./artifacts/gate-review/final-320-moon.jpg)。修正 1600 宽度下标题末字换行、短竖屏小标题遮挡城名和草叶穿过石板的问题。增加屋脊、檐铃、门板、铜饰和门前倒影。开场从驻军分出 62 人站在门前，仍合计 300 人，另有 32 名市民。仪仗、广场及近处补光仅用于开场。
- 在 Chrome 中检查 1600 × 1000、1920 × 1080、390 × 844、844 × 390、320 × 640、320 × 568，每种尺寸分别切换三种光景。检查标题行高、横向边界、按钮中心能否点击、人物数和浏览器错误。[18 组结果](./artifacts/gate-review/checks.json)可用安装 playwright-core 后的 `node scripts/verify-opening.mjs http://127.0.0.1:4286/` 复查。
- 眼睛按脸型对准眼窝，眉毛、胡须贴合皮肤。调整了内衬与领巾，增加眨眼、呼吸和交锋反应。不同命令使用不同的出镜人员，同一场回放使用相同的选择。可查看[行军特写](./artifacts/acting-review/dusk-portrait.jpg)、[烟雨交锋](./artifacts/acting-review/storm-contact.jpg)和[月夜换旗](./artifacts/acting-review/moon-end.jpg)。

### 战斗与声音

- [夕照](./artifacts/acting-review/xiangyang-dusk.mp4) 18.50 秒、[烟雨](./artifacts/acting-review/xiangyang-storm.mp4) 18.53 秒、[月夜](./artifacts/acting-review/xiangyang-moon.mp4) 18.47 秒。三段都从浏览器游戏画布和合成声音直接录制。分辨率 1920 × 1080，每秒 30 帧，音频采样率 48 千赫。三段分别为 555、556、554 帧，已完整解码并按秒抽查。试听了合成音乐和雨中交锋。每次都核对了攻占襄阳后剩 2 兵。
- 默认静音。主动开启后，首页和战局均可控制声音。在 1440 × 900、390 × 844、844 × 390、320 × 640 上检查暂停后输出为零，继续与回放有信号，关闭后释放声音资源，回放不重复结算。[声音检查](./artifacts/acting-review/audio-checks.json)可用 `node scripts/verify-sound.mjs http://127.0.0.1:4286/` 复查。
- 在本机 Chrome 独立测试一次开启声音的烟雨战，记录到 1140 次画面更新回调，平均每秒 59.6 次，出城阶段 56.3 次，交战阶段 60 次。[采样结果](./artifacts/acting-review/timing/storm.json)为浏览器回调间隔，不能证明每一帧都已显示，也不能代表实体手机性能。
- 用浏览器加载游戏三维模块，12、18、24 城中分别选取 12、12、14 个开局跨势力方向，各在行军特写与交锋取一帧。[76 个取样和路线次序](./artifacts/acting-review/routes/)按文件中出现的进攻方向排列。独立的大部队战局使用 2,000 人出征、1,200 人守城、100 人留守。核对出发时场内共 3,300 名士兵，并检查了[留守者让出主街](./artifacts/acting-review/muster/start-022.jpg)、[桥前队列](./artifacts/acting-review/muster/bridge-022.jpg)和[接战](./artifacts/acting-review/muster/fight-022.jpg)。3,500 人的间距另由自动测试验证。

### 范围和局限

构建完成，98 项测试通过。桌面及手机横竖屏模拟视口复查了进攻、暂停、调速、回放、跳过、电脑行动、调兵和 24 城标签。18 城复查键盘选城、自由镜头和三维不可用时的平面回退。另在四种尺寸复查巡城及街巷。近看仍可辨认出共用的服饰和建筑构件，密集交锋时个别角色及衣物会穿插，远距离行军压缩了时间。尚未在实体手机测量性能，也没有逐城按遗址考证还原。以上记录不构成最终电影级写实效果或完整第一版验收结论。

## 2026 年 12 月 12 日 · 巡城、街市和行军镜头

### 新版浏览器录像

[月夜襄阳](./artifacts/street-review/xiangyang-moon.mp4) 23.60 秒、[烟雨成都](./artifacts/street-review/chengdu-storm.mp4) 23.63 秒和[江陵出兵攻襄阳](./artifacts/street-review/battle.mp4) 15.83 秒。三段均为 1920 × 1080、每秒 30 帧的无声实机录屏，分别有 708、709 和 475 帧，已完整解码并按秒检查。两段巡城从城门经过街巷、商铺，最后俯瞰全城。两次正常播放结束后均验证指令面板内容未改变。

### 检查结果

- [街巷调整前](./artifacts/street-review/before.jpg)和[调整后](./artifacts/street-review/final-streets.jpg)采用同样的城池顺序。修正了原先寿春、广陵、广汉和吴郡等机位被屋顶或门楼挡住的问题。各城现在从当地街道坐标取景。已用浏览器逐个选择 24 城并核对名字和人物加载。
- 构建成功，90 项自动测试通过。新增检查覆盖城内镜头、驻军点位、市民与部队计数分离、暂停姿态、街口转向和临港地形。调整了合肥、寿春、襄阳、柴桑的水岸。没有改变城市连接或战局结算。
- 使用本地 Chrome 和三维渲染模块，分别对 12 城的 36、18 城的 52 和 24 城的 68 个有向行军组合渲染指定时间点。156 个方向各取行军近景和途中全景，38 个开局跨势力方向另取交锋和结尾，共 388 个采样画面。[镜头对照与路线次序](./artifacts/street-review/route-review/)中的 march、pass、fight、end 对应上述四个时刻，战斗图只包含跨势力方向。没有发现原先的整屏墙面或空地问题。少数机位仍可见画面边缘的树冠。只检查了四个时刻，不代表所有视角或所有兵力都不会穿插。
- 桌面 1440 × 900、浏览器模拟 390 × 844、844 × 390 和 320 × 640 检查街巷、巡城、接管、点击退出、Esc 返回以及 9 个控件的可点区域。另在前三个视口复查进攻、暂停、变速、沉浸、回放、跳过、电脑行动及调兵。18 城复查键盘选择和无三维图形支持时的平面地图。复查入口为安装 playwright-core 后运行 `node scripts/verify-streets.mjs http://127.0.0.1:4286/`。
- 襄阳示例录像中三维场景加载了 400 名驻军和 32 名市民。渲染器统计的是镜头附近加载的模型总数，可能包含邻城，不能直接当作单城兵数。游戏面板和规则仍只读单城兵力。还未做实体手机性能测试，近看个别人物仍存在衣物穿插、动作相近和摆位快速变化，街巷使用共用的摊位组件。这不是完整 V1 或电影级最终验收结论。


## 2026 年 12 月 12 日 · 步态、三种光景和二十四城

### 实机画面

- [夕照](./artifacts/cinema-review/xiangyang-dusk.mp4)、[烟雨](./artifacts/cinema-review/xiangyang-storm.mp4)、[月夜](./artifacts/cinema-review/xiangyang-moon.mp4) 各录制了一次江陵攻襄阳。浏览器直接录制三维画布并转码，均为 1920 × 1080 的无声录像，每秒 30 帧。夕照和烟雨各 477 帧，月夜 476 帧。三段均完整解码，逐秒检查了出城、过桥、城下交锋、入城和换旗。
- [二十四城对照](./artifacts/cinema-review/cities.jpg) 按照同一战局的城池顺序拍摄，统一视角、裁切并补充名称。复测了全部 24 个选城按钮，并核对了名称。山地、河港、城楼、院落和农田做了区分，各城仍共用部分墙体与房屋构件。
- [烟雨行军](./artifacts/cinema-review/storm-march.jpg)、[月夜城门](./artifacts/cinema-review/moon-capture.jpg)、[夕照桥岸](./artifacts/cinema-review/dusk-bridge.jpg) 可供单帧检查。

### 检查范围

- 构建成功，87 项自动测试通过。新增检查覆盖行走、奔跑循环，靴底接地估算，六套脸型在近景和中景的顶点映射，24 组街区和三档地图的港口基础范围。这些检查不代表人物或建筑已经达到写实标准。
- 本机 Chrome 在 1440 × 900、390 × 844、844 × 390 下复测了进攻、暂停、运镜、沉浸、近看、变速、回放、跳过、电脑行动与调兵。24 城初始城标均能显示，未测到重叠。18 城另查键盘选城、镜头操作和禁用三维图形后的平面模式。320 × 640 额外核对了光景传递、15 个控件的中心点命中、暂停切换光景及跳过结算。横竖屏为浏览器模拟。
- 单独测了三次正常速度完整行动，均记录了 986 次逐帧回调，其中 983 次在 1440 × 900 画布上，3 次为打开沉浸模式前的 1070 × 785。平均每秒 59.7 次，最近一档面部模型最多启用 82 个。原始记录为[夕照](./artifacts/cinema-review/timing/dusk.json)、[烟雨](./artifacts/cinema-review/timing/storm.json)、[月夜](./artifacts/cinema-review/timing/moon.json)。回调频率只反映本机该次测试，不能用于推断不同设备或长时间运行的表现。

### 仍需改进

交战由程序驱动，近距离仍能看到衣甲交叠、个别人物动作重复和队伍快速补位。城际大距离行军压缩了时间。尚未证明每条路线的每种镜头都不会受地形或屋檐遮挡。三种光景是可选择的美术设置，不影响战力。电影级真实感、实体手机性能和完整规划版本均未验收完成。


## 2026 年 12 月 12 日 · 实时镜头与近景复测

[浏览器实机录像](./artifacts/film-review/xiangyang.mp4) 为 1920 × 1080、每秒 30 帧的无声录屏，时长 15.93 秒，共 478 帧。录屏直接取自三维画布。已经用解码器读完整段，并逐秒检查缩略图。可查看[开场原版](./artifacts/film-review/before-intro.jpg)、[开场新版](./artifacts/film-review/final-1440-intro.jpg)、[近景行军](./artifacts/film-review/march.jpg)、[桥上队伍](./artifacts/film-review/bridge.jpg)、[两军接触](./artifacts/film-review/contact.jpg)、[接管城池](./artifacts/film-review/capture.jpg)。

- 构建成功，83 项自动测试通过。新测试覆盖近中远三种人物模型的数据有效性、前排补位的可重复性、12/18/24 城全部相邻方向的镜头数值、双方交锋间距及襄阳门楼的结尾构图。数值测试不能证明所有方向都没有穿模。
- 在本机 Chrome 的 1440 × 900、390 × 844 和 844 × 390 视口复测。三个视口的 14 个观战与镜头按钮均在可见区域。暂停、沉浸、点击退出、H 键或 Esc 退出、镜头切换、倍速、回放、攻占及结算、电脑回合、重新开局和调兵已通过。24 城初始全景没有重叠城标。另查了 18 城键盘选城、自由相机和禁用三维图形后的平面模式。手机视口为模拟，未做实体手机性能结论。
- [完整战斗采样](./artifacts/film-review/chrome-timing.json) 使用本机 Chrome 的逐帧回调计时。一个正常速度的完整示范局行动共记录 987 次回调，其中 984 次在 1440 × 900 画布上，进入沉浸前 3 次为 1070 × 785。平均每秒 59.8 次，行军最多有 84 名近景士兵同时启用高精度头部。仅反映本机这一场的回调频率，不等于所有机器的屏幕实际显示帧率。
- 可通过安装了 playwright-core 的开发环境运行 `node scripts/verify-film.mjs http://127.0.0.1:4286/` 复查近景加载、14 个控制按钮、沉浸与结算。其余交互检查单独执行。
- 画质目标仍在进行中。近景使用同一基础面部的变化，动作由程序生成，衣料与人物仍可能相互穿插，城池共用部分建筑。没有把本次实测计为电影级画质验收或完整版本验收。

## 三国山河三维样板检查，2026 年 12 月 12 日

本次检查使用本机 Google Chrome 和实际三维渲染，截图保存在 [三维样板检查目录](./artifacts/3d-review/)。下文早期版本的受阻记录保留作历史参考。本次没有执行完整规划版本的全部验收。

- 构建成功，79 项自动测试通过。检查覆盖三个规模的城池配置、百人编制、兵力与战力换算、平局、以少胜多、城防和士气变化、结算人数、电脑行动前后的一致性。
- 桌面 1440 × 900、触屏模拟 390 × 844 和 844 × 390 均通过襄阳进攻、暂停、全屏、镜头切换、变速、近看、回放、跳过、电脑回合、重开与调兵检查。三种视口全图均显示 24 个城标，检查时未发现城标之间相互覆盖，浏览器没有报告运行错误。
- 襄阳示范局从江陵 7 兵中出动 6 兵，襄阳有 4 兵。预览 8 对 6。战后江陵剩 1 兵、襄阳归蜀且剩 2 兵。点击回看并跳过后，战报和兵力均保持不变。
- 18 城另查键盘选城、旋转、滚轮缩放和移动。禁用三维图形支持后检查了原有平面地图及键盘选城。
- [开场](./artifacts/3d-review/qa-1440-title.jpg)、[行军](./artifacts/3d-review/crossing.jpg)、[城下](./artifacts/3d-review/qa-1440-battle.jpg)、[战斗近景](./artifacts/3d-review/qa-1440-combat.jpg)、[街巷](./artifacts/3d-review/qa-1440-street.jpg)、[手机竖屏](./artifacts/3d-review/qa-390-world.jpg)、[手机横屏](./artifacts/3d-review/qa-844-world.jpg)。
- 限制包括共享建筑构件、程序生成人物和动作，近景人物与电影级写实仍有差距。军队按战力结果演出，个体不独立计算伤亡。极端视角可能穿过屋顶、树冠或人物，超大部队列阵可能相互遮挡。未测实体手机帧率、持续运行发热与超大编制性能。


## 锦囊界面验收

后续版本在桌面、手机竖屏和横屏验证了地图上的短暂停顿、翻牌插画和城池兵力变化。侧栏在结算阶段短暂显示文字。常规行动耗尽后自动进入电脑回合，火烧连营可先执行一次额外进攻。横屏验证覆盖减少动态效果模式。

本地 Chrome 在 1280×850、390×844 和 844×390 三个视口通过锦囊交互检查。使用固定测试战局验证「抽锦囊」与「结束回合」并排、火烧连营当场更新兵力、插画载入、调兵锁定，以及额外进攻一次后行动结束。普通开局另验证锦囊按钮处于禁用状态。这项记录覆盖锦囊功能，下面保留初版全局视觉对照记录。

- Source visual truth: `.superpowers/brainstorm/99603-1784365241/content/web-layout.html`
- Implementation: `http://127.0.0.1:4173/`
- Intended desktop viewport: 1440 × 900
- Intended mobile viewport: 390 × 844
- State: welcome, faction selection, and initial Wei game state

## Full-view comparison evidence

Blocked. The Codex in-app Browser runtime failed during initialization with `Cannot redefine property: process`. The local preview server is healthy and returns HTTP 200, but the required browser-rendered implementation screenshot could not be captured. No visual fidelity claim is made from source inspection alone.

## Focused region comparison evidence

Blocked for the same reason. The most important focused region is the SVG strategy map: route endpoints, city disks, selected route highlighting, and small-screen scaling need screenshot evidence before a visual pass can be issued.

## Findings

- [P1] Browser-rendered visual evidence unavailable
  - Location: full application, especially the strategy map.
  - Evidence: the selected HTML mockup exists, the preview server returns HTTP 200, and automated source contracts pass; however, there is no browser screenshot of the implementation.
  - Impact: typography, spacing, route alignment, responsive overflow, and interaction polish cannot be visually certified.
  - Fix: restore the in-app Browser runtime, capture the implementation at 1440 × 900 and 390 × 844, and compare both captures with the selected mockup.

## Automated evidence available

- All 37 automated tests pass in the final verification run.
- The map contract confirms routes and city markers use the same SVG coordinate system.
- The scenario contract confirms 18 unique symmetric routes across 12 connected cities.
- The playback contracts confirm player/AI timing, phase order, action colors, terminal-overlay delay, reduced motion, precise reinforcement targets, and playback-time control locking.
- The AI round test confirms delayed and skipped observers produce identical complete-round state and battle logs.
- The UI contract confirms all primary controls exist and obsolete gameplay copy is absent.
- The local preview server returns `HTTP/1.1 200 OK`.

## Required fidelity surfaces

- Fonts and typography: blocked pending browser capture.
- Spacing and layout rhythm: blocked pending browser capture.
- Colors and visual tokens: blocked pending browser capture.
- Image quality and asset fidelity: blocked pending browser capture.
- Copy and content: automated source contract passed.

## Comparison history

- Initial pass: blocked before capture because the in-app Browser runtime could not initialize.
- Action-presentation pass: the same initialization error prevented desktop/mobile capture after implementation; automated and read-only code review fixes were completed without claiming screenshot fidelity.

## Implementation checklist

- Capture desktop initial game state.
- Capture mobile initial game state.
- Verify all 18 route endpoints land beneath their intended city disks.
- Verify legal-target and active-route highlights after choosing both action modes.
- Check console errors and complete one transfer, one attack, and one full AI cycle.

final result: blocked
