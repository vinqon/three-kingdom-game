# 三国山河 V1 历史数据与素材记录

## 1. 时间切片

本项目以公元 229 年为剧本时间。曹魏、蜀汉、孙吴的首都分别采用洛阳、成都、建业。城市归属用于构建简化策略局面，不表示当年每一个郡县边界的测绘级复原。

## 2. 地理数据方法

- 历史地名与治所研究框架参考 [China Historical GIS](https://chgis.fas.harvard.edu/pages/intro/) 和 [Harvard Center for Geographic Analysis 的 CHGIS 说明](https://gis.harvard.edu/china-historical-gis)。CHGIS 覆盖公元前 221 年至公元 1911 年的历史行政单位与聚落，可用于按时间查询历史地名。
- 城市在前端数据中保留经纬度、现代位置参照和渲染坐标。经纬度用于确定城市之间的相对方位，不直接宣称为古城遗址中心点的精确坐标。
- 黄河、长江和陆地轮廓在画布中单独绘制，主要用于帮助玩家识别中国东中部地理结构。
- 18 座城市是策略节点，不等同于 18 个完整历史行政区。相邻路线综合距离、山河通道和玩法连通性进行简化。

## 3. 可信度与游戏化调整

| 内容 | 可信度 | V1 处理 |
| --- | --- | --- |
| 洛阳、成都、建业三国都城 | A | 直接作为三方胜负目标 |
| 18 座城市的大致位置 | A/B | 以现代位置参照映射到统一经纬度画布 |
| 三国连续控制边界 | B/C | 以城市势力色晕近似表达，不绘制绝对国界线 |
| 城市间行军路线 | C | 为保证地图连通和游戏节奏进行明显简化 |
| 地形与河流 | B/C | 只影响视觉，不参与战斗计算 |

## 4. 视觉素材

- `public/assets/three-kingdoms-terrain.png` 由 OpenAI 图像生成工具为本项目生成。
- 生成目标为高视角、低多边形与手绘结合的中国山河地形，不含文字、人物、城市标记和第三方游戏素材。
- 前端使用经纬度陆地轮廓对图片进行裁切，并在画布上叠加河流、路线、汉代风格城楼和动态旗帜；原始图片不单独承担历史版图准确性。
- React 19 运行文件来自本机已安装的 Cursor 应用分发包，保留 React 的 MIT 许可要求；正式发布前应在发行包中附带相应许可证。

## 5. 商业发布前事项

V1 当前历史数据适合原型和内部测试。商业发布前应使用具有明确再发布许可的地形、水系和海岸线数据重新校准，并由历史顾问复核 229 年城市归属、古今地名对应和争议区域表述。CHGIS 可作为研究线索，但不得在未确认许可范围时直接重新分发其完整数据集。

## 6. 锦囊插画

「天降援军」「火烧连营」「绝地反击」的插画使用 OpenAI 图像生成工具为本项目原创生成。三张插画都采用水墨、矿物色和织锦质感，分别描绘月下援军与青色锦囊、营地余烬与红色锦囊、黎明城门与靛色锦囊。画面为游戏演出，并非历史事件复原。

当前牌面采用原生 2:3 竖版构图，游戏素材保留 1024 × 1536 像素。生成时要求锦囊主体和刺绣清晰，底部留出牌名区域。

## 7. 2026 年 12 月三维战局样板

本次浏览器战局沿用源码里的 12、18、24 城布局及许昌、成都、建业三个胜负目标。上文 18 城、经纬度和洛阳的说明属于早期方案。本次地形由程序生成，河道、山脉、襄阳城外木桥、城门布局、建筑比例、人物分配、行军时间和战斗过程都经过游戏化处理。襄阳之战是可重复的示范局，不对应特定历史战役。军队用百人编制，画面人数不能用来推断历史人口或真实战损。名将仅代表当前阵营的指挥风格，允许同名效果同时出现在多城。

城墙、门楼、宫殿、房屋、粮仓、旗帜、服饰、人物和动画由本项目代码生成。三维引擎使用 Three.js 0.180.0，公开文件中附带 [许可文本](../public/vendor/three/LICENSE)。

以下材质来自 Poly Haven，依据其 [CC0 素材许可](https://polyhaven.com/license) 下载并压缩为本地 WebP 文件。网页不在运行时请求素材服务。

- [Castle Brick 01](https://polyhaven.com/a/castle_brick_01)、[Grey Roof Tiles](https://polyhaven.com/a/grey_roof_tiles)、[Rough Wood](https://polyhaven.com/a/rough_wood) 和 [Cobblestone Floor 01](https://polyhaven.com/a/cobblestone_floor_01) 用于建筑和铺地。
- [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) 的颜色和表面凹凸材质用于地形，[Grass Path 3](https://polyhaven.com/a/grass_path_3) 用于道路。
- [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) 的枝叶和 [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) 的草丛使用颜色和透明度贴图，树冠和草地在游戏里生成。
- [Qwantani Sunset Pure Sky](https://polyhaven.com/a/qwantani_sunset_puresky) 的全景天空压缩到 4096 × 2048，供远景采样。

上述实拍材质用于表现表面质感，不能作为三国建筑、服饰或植被的历史依据。

## 8. 实时近景资产与镜头

新增的士兵近景头部使用 [MakeHuman 基础网格](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/3dobjs) 及其 [体型数据](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/macrodetails)，使用 asian-male-young、asian-male-old 与 universal-male-young-maxmuscle-averageweight 三套参数。面部纹理取自 [系统资产包](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 的 middleage_asian_male，保留脸部所在的纹理区域。使用范围依据 [MakeHuman 资产许可第 C 节](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md#c-the-license-for-the-bundled-assets)，以上数据按 CC0 发布。人物为合成角色，外形与时代归属属于美术创作。

复现时将 base.obj、上面三个同名的 .target 文件及系统包中的 middleage_lightskinned_male_diffuse2.png 放入单独目录，图片文件在该目录内命名为 skin.png。从项目目录运行 `python3 scripts/portrait.py <目录>`，需要 cwebp。中景索引由 `node scripts/portrait-lod.mjs` 生成，该可选步骤需在开发环境安装 meshoptimizer 1.3.0。两级面部数据已随网页离线提供，正常构建与启动均无需下载工具或模型。角色的体态、服饰几何、颜色分区、关节动作和面部差异由项目生成。

本次还为上一节的旧石砖、瓦片和木材加入同来源的表面凹凸数据。河面倒影采用与 Three.js Reflector 一致的镜像相机和斜截面方法，许可随本地引擎保存。录屏来自浏览器实时渲染的画布，画面不包含网页控制按钮，无后期插入的战场镜头。

## 9. 人物步态、脸型和新环境

人物行走与奔跑采用卡内基梅隆大学图形实验室的公开动作数据，使用范围见[数据库使用说明](https://mocap.cs.cmu.edu/faqs.php)。原始文件为 [02.asf](https://mocap.cs.cmu.edu/subjects/02/02.asf)、[02_01.amc](https://mocap.cs.cmu.edu/subjects/02/02_01.amc) 和 [02_03.amc](https://mocap.cs.cmu.edu/subjects/02/02_03.amc)。数据集由美国国家科学基金会 EIA-0196217 项目资助。将三个文件放在同一目录后运行 `node scripts/bake-motion.mjs <目录>` 可生成离线步态曲线。程序将骨架上的动作转换到当前角色，重采样并对齐循环接缝，再按靴底高度调整重心。行进的速度为镜头叙事做了压缩。交锋、接替和衣摆动作仍由游戏生成。

人物面部继续使用第 8 节记录的 [MakeHuman 公共资产](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)。加入 young_asian_male 和 old_asian_male 两种皮肤的面部区域，以及 [基础变形数据](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets) 中头型、下颌、颧骨、眼袋、鼻部、嘴角等局部变化。重做面部数据时需要将这两张颜色图在输入目录中分别命名为 young.png、old.png，原有中年颜色图仍为 skin.png。所需的 .target 文件名由 `scripts/portrait.py` 的 styles 列出，其中 cheek 和 eye 使用 l-、r- 两份。近景、中景使用相同的原始顶点编号和脸型参数。

新增树叶透明度与颜色来自 [Tree Small 02](https://polyhaven.com/a/tree_small_02)，山岩表面的石材来自 [Japanese Stone Wall](https://polyhaven.com/a/japanese_stone_wall)，均使用 [Poly Haven CC0 授权](https://polyhaven.com/license)。城外水岸、稻田、园林、码头、小船、云雾、雨丝、随军灯笼、屋舍分区和山城轮廓由程序生成。地形、城廓、天空和衣饰为三国题材的艺术设计，未按遗址测绘数据逐城复原。

## 10. 街巷生活与衣料细节

新增的市民使用第 8、9 节的角色头部和步态。衣摆、束发、斗笠、背篓、摊位、布棚、灯笼、陶罐、果篮、双扇城门由程序建模。行人与商贩独立于驻军，不参与战力或人口计算。市集招牌通过本地字体生成，店铺、服饰与灯市是艺术化的三国题材场景，不主张复原某一时期具体城市的商业街。

衣料、皮革和旧金属表面分别使用 [Rough Linen](https://polyhaven.com/a/rough_linen)、[Brown Leather](https://polyhaven.com/a/brown_leather) 和 [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) 的颜色和凹凸信息，均依据 [Poly Haven CC0 素材许可](https://polyhaven.com/license) 存入项目并压缩为 512 像素的本地纹理。纹理仅用于模拟纤维、划痕和磨损。人物的近景、中景和阴影共用姿态计算。

## 11. 动态表情、出镜人物和现场声音

近景表情采用 [MakeHuman 自带的面部变形数据](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/expression/units/asian)，沿用第 8 节的 CC0 授权。闭眼、眯眼、眉头移动、鼻翼变化、开口、抿唇和嘴角上扬使用了 14 份局部数据，每份源文件均有 CC0 标注。重建时将 `scripts/portrait.py` 的 expressions 列表对应的 .target 文件放进原有输入目录，星号需替换为 left 和 right 两份。输出的 `expressions.bin` 与原有近景、中景面部顶点使用同一套索引。士兵与市民为合成角色，表情没有参考具体在世人物。

旗帜使用本地字体绘制阵营字样，布料细节沿用第 10 节亚麻材质。行军、交锋、风声、雨声、城内环境与配乐由项目的 `public/world/sound.js` 使用浏览器声音接口现场合成，无外部歌曲、影片音轨、人声采样或联网音频。录屏直接接收游戏画布和游戏合成的双声道信号，没有录制麦克风或其他应用的声音。

## 12. 开场城门与城外地面

开场襄阳的屋脊、檐铃、城门木板和铜饰由程序建模。守军和行军旗沿用战局中的人物和布料，开场站位为游戏设计。城前石板使用已有的石路、木纹和山岩凹凸纹理生成磨损和积水，使用第 8 节的镜像相机计算倒影。城外小石、草叶及云层变化由程序生成。没有新增外部素材。开场布景、城楼比例和仪仗排列未按考古资料复原。

## 13. 河桥、滩岸和船只

三档地图复用 24 个固定桥位。桥面、桥墩、斜撑、栏杆、灯柱、岸石、柳枝、篷船、帆船和水纹由程序生成，沿用项目已记录的旧木、墙石、树叶和麻布纹理。桥梁数量、跨度、式样以及船只停泊的位置依据游戏地图和镜头设计，不对应历史桥址，也没有逐处依据遗址复建。船只只参与画面表现。流水和过桥脚步由浏览器合成，未使用实录音频、外部曲目或其他游戏素材。

## 14. 四套军士装束和人物近观

甲衣、束发、布袍和披风四种造型由项目按不同的截面、布片、缝边和饰扣建模。披风起伏、冠饰、额带、发髻、发尾和胡须均在三维场景内绘制。胡须从第 8 至 11 节所列的 MakeHuman 面部网格取附着点，复用原有年龄和表情数据。人物近观使用同一套模型、布料、材质和步态，另设立柱、格窗和灯笼的独立布光场景。地面水花和尘粒由游戏时钟驱动。

这些装束是三国题材的原创美术设计，不代表某一年的军服制度。披风领队没有以真实历史人物、演员或第三方游戏形象为原型，也不对应额外的武将能力。没有新增外部素材。

## 15. 主院、南市与城外街坊

二十四组建筑平面和取景位置均为本项目创作。许昌连阙府、成都锦苑、建业江上重阁等名称是帮助玩家认城的游戏设定。楼阁高度、连廊、台基、南市位置、街区和花木不代表出土资料或史籍记载的原貌。未引入外部地图、扫描模型或其他游戏的建筑。

八角攒尖屋面、双坡屋顶、立柱、格窗、栏杆、灯座、牌楼、庭院水池、桥和民居由代码实时建模。木、石、屋瓦、树叶、布料沿用前述已有授权素材。牌匾使用浏览器的本地中文字体。录像直接采集三维画布和游戏自身的声音。画布录制不含网页按钮和巡城字幕。

## 16. 队伍视角与城门过渡

场景中人物仍沿用前述动作数据。行军步速和支撑脚校准是游戏表现的取值，未依据史料复原某一支军队的行军速度。弯道时间表由项目的固定位置和城门朝向离线计算。城门前的坡面、侧门饰件、降旗和升旗均为代码绘制。没有引入外部动作、影片或录音。行军速度对照由同一地点、同一固定机位的两次浏览器录制上下拼接，并标注播放倍速。

## 17. 山地、林木、村田、石兽和光景

山体、远景延伸、海边起伏、农田、田埂、草丛、枝叶与落地影子是为本项目编写的程序化场景。它们使用预先设定的随机序列，复用上文已有的树叶、岩土、木材、织物、砖石、瓦面和天空素材。云的体积、月面斑纹、山谷中的雾、雨点水纹、湿石倒影、行灯附近的光及足下扬尘由本地程序计算。本轮没有新增外部图片、录音、视频或三维模型。

城门前的石兽由原创几何造型生成，门前基座、仪仗位置、双面旗章、灯架高度和市集构图均为美术设计。石兽、河流、地形、城门比例和主院名称没有逐项考古依据，不能据此推断特定年份的城防形制、地理位置或人物原貌。角色使用前文记录的动作素材并按游戏比例重新调整落脚、关节角度与步频。

本轮的三段战斗实录以网页中的三维画布和游戏自身音轨为来源，保留运镜自带的切换。步速对照在同一固定机位录制两次，左侧正常速度，右侧半速，制成左右并排的无声短片。图片对照使用开发前后的浏览器实机截图，部分机位有调整。图册和录像仅用于查看效果，游戏运行不会加载这些文件。

自由镜头的操作演示由浏览器实机画面录成，额外叠加了鼠标轨迹、按键状态和操作提示，便于核对拖动方式。画面里的移动来自游戏本身。演示没有使用外部片段或声音。

## 18. 《三国山河·兵临襄阳》一分钟实机宣传片

宣传片使用本项目的二十四城场景、人物、天气、城门和战斗演出。江陵出兵 600 人，襄阳守军 400 人。拍摄时单独编排摄像机运动和时间取样，省略部分路程，后期添加宽银幕调色、阵营题字、光晕与片名。镜头中的雨夜和夕照为叙事安排，不代表游戏内有昼夜推演规则。全片没有采用其他游戏的画面或影视片段。

- 配乐为本片原创编排。乐器采样来自 [Versilian Studios Chamber Orchestra Community Edition](https://versilian-studios.com/vsco-community/)，录制者 Sam Gossner 和 Simon Dalzell，采样剪辑 Elan Hickler / Soundemote。使用[官方样本库](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)的弦乐、铜管、木管、竖琴及打击乐采样，许可为 CC0 1.0。环境音取自本项目襄阳之战的录音，另行合成雷声、门轴声、脚步、衣料和转场声。
- 片名与阵营大字使用 [Ma Shan Zheng 马善政毛笔楷书](https://github.com/google/fonts/tree/main/ofl/mashanzheng)，按 SIL Open Font License 1.1 授权。小字使用本机宋体。视频只含绘制后的文字，不附带字体或原始乐器采样。
- 成片使用每秒 24 帧、48 千赫立体声。高清版为 1920 × 1080，轻量版为 1280 × 544。两个文件均保存在实机观战资料中的 trailer 目录，游戏运行无需加载影片。
