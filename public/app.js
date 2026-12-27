import {planOrder,advanceMarch,sceneProgress,sceneSeconds} from './world/march.js';
import {createSoundscape} from './world/sound.js';
import React, { useEffect, useMemo, useRef, useState } from './vendor/react/esm-index-production.js';
import { createRoot } from './vendor/react-dom/esm-client-production.js';

import {
  attack,
  beginFactionTurn,
  canDrawStratagem,
  canUseAction,
  drawStratagem,
  legalTargets,
  transfer,
} from './game/actions.js';
import { runAiRoundUntilPlayer } from './game/ai-round.js';
import { createActionPlayback, mapViewState } from './game/playback.js';
import { createLiteScenario } from './game/scenario.js';
import { lighting } from './world/weather.js';
import { StrategyMap, ViewChoice } from './map-canvas.js';
import { WorldMap } from './world/map.js';
import { campaign, forecast, officer, terrainOf, UNIT_SIZE } from './game/campaign.js';

const h = React.createElement;
const STRATAGEM_FLIP_MS = 1250;
const STRATAGEM_HOLD_MS = 850;

const FACTIONS = {
  wei: { name: '曹魏', short: '魏', capital: '许昌', color: '#4f7cad', trait: '北方纵深，路线四通八达' },
  shu: { name: '蜀汉', short: '蜀', capital: '成都', color: '#b94f47', trait: '西南相护，适合稳步推进' },
  wu: { name: '孙吴', short: '吴', capital: '建业', color: '#438365', trait: '东南连营，善于侧翼增援' },
};

const MAP_SIZES = [
  { count: 12, name: '十二城', detail: '每国 4 城 · 标准对局' },
  { count: 18, name: '十八城', detail: '每国 6 城 · 前线更长' },
  { count: 24, name: '二十四城', detail: '每国 8 城 · 战区完整' },
];

const OPENING_SCENARIOS = [
  { id: 'underdog', name: '以少胜多', detail: '弱势开局：玩家首都 4、普通城 2' },
  { id: 'fair', name: '公平局面', detail: '均势开局：三方每座城市都是 4 兵' },
  { id: 'advantaged', name: '以多胜少', detail: '优势开局：玩家首都 6、普通城 4' },
];

const OPPONENT_LEVELS = [
  { id: 'normal', name: '普通对手', detail: '使用原始确定性策略。' },
  { id: 'expert', name: '专家对手', detail: '使用离线训练得到的 V1 策略。' },
];

const ERROR_COPY = {
  CITY_NOT_FOUND: '没有找到这座城市。',
  GAME_OVER: '本局已经结束。',
  NO_ACTIONS_REMAINING: '本回合没有这类行动次数。',
  STRATAGEM_UNAVAILABLE: '当前不能抽锦囊。',
  CITY_NOT_OWNED: '只能从当前势力控制的城市出发。',
  CITY_NOT_ADJACENT: '两座城市之间没有直接路线。',
  INVALID_TROOP_COUNT: '请输入整数兵力。',
  MUST_LEAVE_ONE_TROOP: '出发城市至少要保留 1 兵。',
  TARGET_NOT_FRIENDLY: '调兵目标必须属于同一势力。',
  TARGET_NOT_ENEMY: '进攻目标必须是敌方城市。',
};

function capitalId(faction) {
  return faction === 'wei' ? 'xuchang' : faction === 'shu' ? 'chengdu' : 'jianye';
}

function factionTotals(state, faction) {
  const cities = Object.values(state.cities).filter((city) => city.owner === faction);
  return { cities: cities.length, troops: cities.reduce((sum, city) => sum + city.troops, 0) };
}

function delay(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function SoundToggle({sound}) {
  const label=sound.failure?'声音不可用':sound.instance?'关闭声音':'开启声音';
  return h('button',{type:'button',className:'sound-toggle','aria-label':label,title:label,
    'data-testid':'sound-toggle','aria-pressed':Boolean(sound.instance),onClick:sound.toggle},
    h('svg',{width:19,height:19,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,
      strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
      h('path',{d:'M3 9H7L12 5V19L7 15H3Z'}),
      h('path',{d:sound.instance?'M15.7 8.6Q19.1 12 15.7 15.4 M18.5 5.7Q24.8 12 18.5 18.3':'M16 9L22 15M22 9L16 15'})),
    h('span',null,label));
}

function Welcome({ onStart, onDemo, weather, setWeather,sound }) {
  const state = useMemo(() => campaign(createLiteScenario('shu')), []);
  return h(
    'main',
    { className: 'welcome-screen' },
    h(WorldMap, { state, intro:true, sound:sound.instance, weather, setWeather, reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches }),
    h('div', { className: 'welcome-veil' }),
    h(SoundToggle,{sound}),
    h('nav',{className:'weather-choice','aria-label':'选择光景'},...Object.entries(lighting).map(([id,preset])=>h('button',{
      key:id, type:'button', 'aria-pressed':weather===id, 'data-testid':'sky-'+id,
      onClick:()=>setWeather(id),
    },preset.label))),
    h(
      'section',
      { className: 'welcome-card' },
      h('p', { className: 'eyebrow' }, '魏　·　蜀　·　吴'),
      h('h1', null, '三国',h('span',null,'山河')),
      h('p', { className: 'welcome-lead' }, '据城而守，合兵而进。夺取两座敌都，一统山河。'),
      h('div', {className:'title-actions'},
        h('button', { className: 'primary-button start-button', 'data-testid': 'start-game', onClick: onStart }, '开局设置'),
        h('button', { className: 'secondary-button start-button', 'data-testid':'demo', onClick:onDemo }, '襄阳之战')),
      h('p',{className:'title-rules'},'每回合 2 次行动　·　自动增兵　·　每兵 100 人'),
    ),
  );
}

function FactionSelect({ onConfirm, onBack }) {
  const [selected, setSelected] = useState('wei');
  const [selectedSize, setSelectedSize] = useState(12);
  const [selectedOpening, setSelectedOpening] = useState('fair');
  const [selectedOpponent, setSelectedOpponent] = useState('normal');
  const mapSize = MAP_SIZES.find((size) => size.count === selectedSize);
  const opening = OPENING_SCENARIOS.find((item) => item.id === selectedOpening);
  const opponent = OPPONENT_LEVELS.find((item) => item.id === selectedOpponent);
  return h(
    'main',
    { className: 'faction-screen' },
    h(
      'section',
      { className: 'faction-select-card' },
      h('p', { className: 'eyebrow' }, '开局设置'),
      h('h1', null, '选择战局与势力'),
      h('p', { className: 'screen-intro' }, `${mapSize.name} · ${opening.name} · ${opponent.name}。局面决定开局兵力，对手决定电脑策略。`),
      h('div', { className: 'section-title' }, '势力'),
      h(
        'div',
        { className: 'faction-grid' },
        ...Object.entries(FACTIONS).map(([id, faction]) =>
          h(
            'button',
            {
              key: id,
              className: `faction-card faction-${id}${selected === id ? ' selected' : ''}`,
              'data-testid': `faction-${id}`,
              onClick: () => setSelected(id),
            },
            h('span', { className: 'faction-seal' }, faction.short),
            h('strong', null, faction.name),
            h('small', null, `首都 · ${faction.capital}`),
            h('p', null, faction.trait),
          ),
        ),
      ),
      h(
        'section',
        { className: 'setup-section' },
        h('div', { className: 'section-title' }, '城市规模'),
        h(
          'div',
          { className: 'map-size-grid setup-option-grid', role: 'group', 'aria-label': '选择开局城市规模' },
          ...MAP_SIZES.map((size) =>
            h(
              'button',
              {
                key: size.count,
                className: `map-size-button${selectedSize === size.count ? ' selected' : ''}`,
                'data-testid': `map-size-${size.count}`,
                onClick: () => setSelectedSize(size.count),
              },
              h('strong', null, size.name),
              h('small', null, size.detail),
            ),
          ),
        ),
      ),
      h(
        'section',
        { className: 'setup-section' },
        h('div', { className: 'section-title' }, '局面'),
        h(
          'div',
          { className: 'difficulty-grid setup-option-grid', role: 'group', 'aria-label': '选择开局局面' },
          ...OPENING_SCENARIOS.map((opening) =>
            h(
              'button',
              {
                key: opening.id,
                className: `difficulty-button${selectedOpening === opening.id ? ' selected' : ''}`,
                'data-testid': `opening-${opening.id}`,
                onClick: () => setSelectedOpening(opening.id),
              },
              h('strong', null, opening.name),
              h('small', null, opening.detail),
            ),
          ),
        ),
      ),
      h(
        'section',
        { className: 'setup-section' },
        h('div', { className: 'section-title' }, '对手'),
        h(
          'div',
          { className: 'difficulty-grid setup-option-grid', role: 'group', 'aria-label': '选择电脑对手' },
          ...OPPONENT_LEVELS.map((opponent) =>
            h(
              'button',
              {
                key: opponent.id,
                className: `difficulty-button${selectedOpponent === opponent.id ? ' selected' : ''}`,
                'data-testid': `opponent-${opponent.id}`,
                onClick: () => setSelectedOpponent(opponent.id),
              },
              h('strong', null, opponent.name),
              h('small', null, opponent.detail),
            ),
          ),
        ),
      ),
      h(
        'div',
        { className: 'screen-actions' },
        h('button', { className: 'secondary-button', onClick: onBack }, '返回'),
        h('button', {
          className: 'primary-button',
          'data-testid': 'confirm-faction',
          onClick: () => onConfirm(selected, selectedSize, selectedOpening, selectedOpponent),
        }, `以${FACTIONS[selected].name}开局`),
      ),
    ),
  );
}

function ActionPreview({ state, command, mode, onConfirm, onCancel }) {
  const origin = state.cities[command.originCityId];
  const target = state.cities[command.targetCityId];
  const battle = forecast(origin, target, command.troops);
  const wins = battle.wins;
  const resultTroops = mode === 'transfer' ? target.troops + command.troops : battle.remaining;

  return h(
    'section',
    { className: `action-preview ${mode}`, 'data-testid': 'battle-preview' },
    h('div', { className: 'preview-route' }, h('strong', null, origin.name), h('span', null, '→'), h('strong', null, target.name)),
    mode === 'transfer'
      ? h('p', null, `调动 ${command.troops} 兵后，${target.name}将有 ${resultTroops} 兵。`)
      : h(
          React.Fragment,
          null,
          h('div', { className: 'battle-equation' },
            h('span', null, h('small', null, '攻方战力'), h('b', null, battle.offense)),
            h('i', null, '对'),
            h('span', null, h('small', null, '守方战力'), h('b', null, battle.defense)),
          ),
          h('div', {className:'battle-details'},
            h('p',null,officer(origin),'　',command.troops*UNIT_SIZE,' 人'),
            h('p',null,`兵力 ${command.troops} + 士气 ${origin.garrison.morale} + 克制 ${battle.match===1?2:0}`),
            h('p',null,officer(target),'　',target.troops*UNIT_SIZE,' 人'),
            h('p',null,`兵力 ${target.troops} + 士气 ${target.garrison.morale} + 克制 ${battle.match===2?2:0} + 城防 ${target.garrison.wall} + ${battle.terrain} ${battle.terrainBonus}`)),
          h('p', { className: wins ? 'prediction-win' : 'prediction-hold' },
            wins ? `可以占领，目标留下 ${resultTroops} 兵。` : `进攻失败，守军留下 ${resultTroops} 兵。`,
          ),
        ),
    h(
      'div',
      { className: 'preview-actions' },
      h('button', { className: 'secondary-button', 'data-testid': 'cancel-action', onClick: onCancel }, '取消'),
      h('button', { className: mode === 'attack' ? 'danger-button' : 'primary-button', 'data-testid': 'confirm-action', onClick: onConfirm }, mode === 'attack' ? '确认进攻' : '确认调兵'),
    ),
  );
}

function GameApp({ initialFaction, cityCount, opening, aiLevel, onExit, demo, weather,setWeather,sound }) {
  const [game, setGame] = useState(() => campaign(beginFactionTurn(createLiteScenario(initialFaction, cityCount, opening)), demo));
  const [selectedCityId, setSelectedCityId] = useState(demo?'jiangling':capitalId(initialFaction));
  const [mode, setMode] = useState(demo?'attack':null);
  const [targetCityId, setTargetCityId] = useState(demo?'xiangyang':null);
  const [troops, setTroops] = useState(demo?6:1);
  const [notice, setNotice] = useState('你的城市已经完成本回合自动增兵。');
  const [stratagem, setStratagem] = useState(null);
  const [stratagemPlayback, setStratagemPlayback] = useState(null);
  const [busy, setBusy] = useState(false);
  const [playback, setPlayback] = useState(null);
  const [reinforcingFaction, setReinforcingFaction] = useState(null);
  const [reinforcingCityIds, setReinforcingCityIds] = useState([]);
  const skipPlaybackRef = useRef(false);
  const clock = useRef({ speed:1 });
  const [view, setView] = useState(() => {
    try { return localStorage.getItem('sanguo.display') === '3d' ? '3d' : 'map'; }
    catch { return 'map'; }
  });
  const viewRef = useRef(view);
  const [lastAction, setLastAction] = useState(null);
  function changeView(next) {
    if (viewRef.current === next) return;
    viewRef.current = next;
    clock.current.director = true;
    clock.current.next = false;
    setView(next);
    try { localStorage.setItem('sanguo.display', next); } catch { /* Private browsing can disallow storage. */ }
  }
  function onUnavailable() {
    changeView('map');
    setNotice('这台设备暂时无法显示 3D，已切回地图。');
  }
  const [replay, setReplay] = useState(null);
  const [reviewing, setReviewing] = useState(false);
  const reducedMotionRef = useRef(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  const commandScrollRef = useRef(null);
  const mapRegionRef = useRef(null);

  const selectedCity = game.cities[selectedCityId];
  const sceneState = reviewing && playback ? (playback.phase === 'resolve' ? replay.result.state : replay.before) : game;
  const mapState = useMemo(() => mapViewState(sceneState, playback), [sceneState, playback]);
  const visibleTroops = view === 'map' ? mapState.cities[selectedCityId]?.troops : selectedCity?.troops - (!reviewing && playback?.phase === 'move' &&
    playback.command.originCityId === selectedCityId ? playback.command.troops : 0);
  const legalTargetCities = useMemo(
    () => mode && selectedCityId ? legalTargets(game, selectedCityId, mode) : [],
    [game, selectedCityId, mode],
  );
  const legalTargetIds = legalTargetCities.map((city) => city.id);
  const targetCity = targetCityId ? game.cities[targetCityId] : null;
  const maxTroops = Math.max(1, (selectedCity?.troops ?? 2) - 1);
  const command = targetCity
    ? { originCityId: selectedCityId, targetCityId, troops: Math.min(troops, maxTroops) }
    : null;

  useEffect(() => {
    if (!command) return;
    const frame = requestAnimationFrame(() => {
      const scroller = commandScrollRef.current;
      const preview = scroller?.querySelector('[data-testid="battle-preview"]');
      if (!scroller || !preview) return;
      const targetTop = preview.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom + scroller.scrollTop + 12;
      scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [command?.targetCityId, command?.troops]);

  function clearCommand(keepOrigin = true) {
    setMode(null);
    setTargetCityId(null);
    setTroops(1);
    if (!keepOrigin) setSelectedCityId(capitalId(game.playerFaction));
  }

  function showError(error) {
    setNotice(ERROR_COPY[error?.code ?? error?.message] ?? '这一步无法执行，请重新选择。');
  }

  function cancelCommand() {
    if (!mode || busy) return;
    clearCommand(true);
    setNotice('已取消当前命令。');
  }

  function selectCity(cityId) {
    if (busy) return;
    if (mode) {
      if (legalTargetIds.includes(cityId)) {
        setTargetCityId(cityId);
      } else {
        cancelCommand();
      }
      return;
    }
    setLastAction(null);
    commandScrollRef.current?.scrollTo({ top:0 });
    setSelectedCityId(cityId);
    clearCommand(true);
    const city = game.cities[cityId];
    setNotice(city.owner === game.playerFaction ? `已选择${city.name}。` : `${city.name}由${FACTIONS[city.owner].name}控制。`);
  }

  function chooseMode(nextMode) {
    setLastAction(null);
    setMode(nextMode);
    setTargetCityId(null);
    setTroops(Math.max(1, maxTroops));
    setNotice(nextMode === 'transfer' ? '请选择高亮的己方邻城。' : '请选择高亮的敌方邻城。');
  }

  async function waitForPlayback(milliseconds, allowSkip) {
    let remaining = milliseconds;
    while (remaining > 0 && !(allowSkip && skipPlaybackRef.current)) {
      const slice = Math.min(50, remaining);
      await delay(slice);
      remaining -= slice;
    }
  }

  async function playAction(before, result, actionMode, actionCommand, actor) {
    const review = actor === 'review';
    const motion = !reducedMotionRef.current || review;
    const event = createActionPlayback(before, result.state, actionMode, actionCommand);
    const plan=planOrder(before,event);
    const mapMs=actor==='ai'?1300:1650;
    const timer = clock.current = {elapsed:0, cursor:0,progress:0,paused:false,skip:false,next:false,director:true,speed:clock.current.speed};
    const skip = () => timer.skip || (actor === 'ai' && skipPlaybackRef.current);
    if (!review && actionMode === 'attack') setReplay({before,result,actionMode,actionCommand});
    if (!skip()) {
      setPlayback({...event,plan,phase:'move',moveDurationMs:mapMs});
      await new Promise(resolve => {
        let previous = performance.now();
        function advance(now) {
          const map = viewRef.current === 'map';
          const dt = timer.paused ? 0 : Math.max(0,Math.min(100,now-previous)) * (map ? 1 : timer.speed);
          previous=now;
          timer.elapsed+=dt;
          if (!motion) {
            timer.progress=Math.min(1,timer.elapsed/300);
          } else if (map) {
            // Keep the same action clock across switches. Map travel is
            // brief even if the 3D camera was following a full march.
            timer.progress=Math.min(1,timer.progress+dt/mapMs);
            timer.cursor=sceneSeconds(plan,timer.progress);
          } else if(dt>0||timer.next) {
            timer.cursor=advanceMarch(plan,timer.cursor,dt*.001,timer.director,timer.next);
            timer.progress=sceneProgress(plan,timer.cursor);
            timer.next=false;
          }
          if (skip() || timer.progress >= 1) resolve();
          else requestAnimationFrame(advance);
        }
        requestAnimationFrame(advance);
      });
    }
    const resolved={...event,plan,phase:'resolve'};
    if (!review) {
      setGame(result.state);
      setLastAction(resolved);
    }
    if (!skip()) {
      setPlayback(resolved);
      const hold = viewRef.current==='map' ? (actor==='ai'?975:1200) : (actionMode==='attack'?1450:750);
      await waitForPlayback(motion ? hold : 350, actor==='ai');
    }
    if (!review) setNotice(result.message);
    setPlayback(null);
  }

  async function reviewBattle() {
    if (!replay || busy) return;
    setBusy(true);
    setReviewing(true);
    try {
      await playAction(replay.before,replay.result,replay.actionMode,replay.actionCommand,'review');
    } finally {
      setReviewing(false);
      setPlayback(null);
      setBusy(false);
    }
  }

  async function confirmAction() {
    if (!command || busy) return;
    const actionMode = mode;
    const actionCommand = { ...command };
    commandScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    setBusy(true);
    clearCommand(true);
    setStratagem(null);
    try {
      const result = actionMode === 'attack' ? attack(game, actionCommand) : transfer(game, actionCommand);
      await playAction(game, result, actionMode, actionCommand, 'player');
      setSelectedCityId(actionCommand.targetCityId);
      if (result.state.status === 'playing' && !canUseAction(result.state, 'attack')) {
        await playOpponentTurns(result.state);
      }
    } catch (error) {
      showError(error);
    } finally {
      setPlayback(null);
      setBusy(false);
    }
  }

  async function playStratagem(before, result, actor) {
    setLastAction(null);
    const faction = before.turnFaction;
    const effect = { faction, card: result.card, detail: result.detail };
    const allowSkip = actor === 'ai';
    const reducedMotion = reducedMotionRef.current;
    const wait = (normal, reduced) => waitForPlayback(reducedMotion ? reduced : normal, allowSkip);
    const deltas = Object.fromEntries(Object.values(result.state.cities)
      .map((city) => [city.id, city.troops - before.cities[city.id].troops])
      .filter(([, change]) => change !== 0));

    if (!(allowSkip && skipPlaybackRef.current)) {
      const region = mapRegionRef.current;
      if (region && region.getBoundingClientRect().bottom < 170) {
        region.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      setStratagemPlayback({ ...effect, phase: 'sealed', flipDurationMs: STRATAGEM_FLIP_MS });
      await wait(550, 160);
      if (!(allowSkip && skipPlaybackRef.current)) {
        setStratagemPlayback({ ...effect, phase: 'reveal', flipDurationMs: STRATAGEM_FLIP_MS });
        await wait(STRATAGEM_FLIP_MS + STRATAGEM_HOLD_MS, 260);
      }
    }

    setGame(result.state);
    if (!(allowSkip && skipPlaybackRef.current)) {
      setStratagem(effect);
      setStratagemPlayback({ ...effect, phase: 'impact', deltas });
      await wait(1100, 330);
    }
    setStratagemPlayback(null);
    setStratagem(null);
  }

  async function drawPlayerStratagem() {
    if (!canDraw) return;
    setBusy(true);
    clearCommand(true);
    try {
      const result = drawStratagem(game, selectedCityId);
      await playStratagem(game, result, 'player');
      if (result.state.stratagemAttackAvailable) {
        setNotice('可用锦囊额外进攻 1 次。');
      } else {
        await playOpponentTurns(result.state);
      }
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function endPlayerTurn() {
    if (busy || game.status !== 'playing') return;
    setBusy(true);
    try {
      await playOpponentTurns(game);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  function skipOpponentPlayback() {
    skipPlaybackRef.current = true;
    setNotice('正在跳过电脑演出…');
  }

  async function playOpponentTurns(start) {
    setLastAction(null);
    skipPlaybackRef.current = false;
    clearCommand(false);
    setStratagem(null);
    setNotice('电脑势力正在行动…');
    try {
      const next = await runAiRoundUntilPlayer(start, async (event) => {
        if (event.type === 'turn-start') {
          setStratagem(null);
          setGame(event.state);
          setReinforcingFaction(event.faction);
          setReinforcingCityIds(event.reinforcedCityIds);
          const count = event.reinforcedCityIds.length;
          setNotice(count > 0
            ? `${FACTIONS[event.faction].name}回合开始，${count}座城市自动增兵。`
            : `${FACTIONS[event.faction].name}回合开始，城市兵力已达自动上限。`);
          await waitForPlayback(reducedMotionRef.current ? 150 : 700, true);
          setReinforcingFaction(null);
          setReinforcingCityIds([]);
          return;
        }
        if (event.type === 'stratagem') {
          await playStratagem(event.beforeState, event, 'ai');
          return;
        }
        setStratagem(null);
        setSelectedCityId(event.decision.targetCityId);
        await playAction(
          event.beforeState,
          { state: event.state, message: event.message },
          event.decision.mode,
          event.decision,
          'ai',
        );
      }, aiLevel);
      setGame(next);
      setStratagem(null);
      const home = Object.values(next.cities).find((city) => city.capitalOf === next.playerFaction && city.owner === next.playerFaction)
        ?? Object.values(next.cities).find((city) => city.owner === next.playerFaction);
      if (home) setSelectedCityId(home.id);
      setNotice(next.status === 'playing' ? `第 ${next.round} 轮开始，你的城市已经自动增兵。` : '战局已经分出胜负。');
    } finally {
      setPlayback(null);
      setReinforcingFaction(null);
      setReinforcingCityIds([]);
      skipPlaybackRef.current = false;
    }
  }

  const playerTurn = !busy
    && game.status === 'playing'
    && game.turnFaction === game.playerFaction;
  const canDraw = playerTurn && canDrawStratagem(game);
  const canAct = playerTurn
    && canUseAction(game, 'attack')
    && selectedCity?.owner === game.playerFaction
    && selectedCity.troops > 1;
  const transferCount = selectedCity ? legalTargets(game, selectedCity.id, 'transfer').length : 0;
  const attackCount = selectedCity ? legalTargets(game, selectedCity.id, 'attack').length : 0;
  const mapSize = MAP_SIZES.find((size) => size.count === cityCount);

  return h(
    'main',
    { className: 'game-screen', 'data-display': view },
    h(
      'header',
      { className: 'topbar' },
      h('div', { className: 'brand-lockup' }, h('strong', null, `三国 · ${mapSize.name}`), h('small', null, '攻取两座敌国首都')), 
      h('div', { className: 'turn-info' },
        h('span', null, h('small', null, '轮次'), h('b', null, game.round)),
        h('span', null, h('small', null, '当前'), h('b', null, FACTIONS[game.turnFaction].name)),
        h('span', null, h('small', null, '行动'), h('b', null, game.stratagemAttackAvailable ? '锦囊 +1' : game.actionsRemaining)),
      ),
      h(ViewChoice,{ view, onChange:changeView }),
      h(SoundToggle,{sound}),
      h('button', { className: 'top-restart', 'data-testid': 'restart-game', disabled: busy, onClick: onExit }, '重新开始'),
    ),
    h(
      'section',
      { className: 'score-strip' },
      ...Object.entries(FACTIONS).map(([id, faction]) => {
        const total = factionTotals(view==='map' ? mapState : game, id);
        return h('div', { key: id, className: `score-item faction-${id}${game.playerFaction === id ? ' player-score' : ''}` },
          h('i', null, faction.short),
          h('span', null, h('strong', null, faction.name), h('small', null, `${total.cities} 城 · ${total.troops} 兵`)),
        );
      }),
    ),
    h(
      'section',
      { className: 'map-region', ref: mapRegionRef },
      h(view==='map' ? StrategyMap : WorldMap, {
        state: view==='map' ? mapState : sceneState,
        onUnavailable,
        lastAction: !busy && !mode ? lastAction : null,
        pendingOrder: command && !busy ? {mode,command} : null,
        clock,weather,setWeather,sound:sound.instance, reducedMotion: reducedMotionRef.current && !reviewing,
        selectedCityId,
        legalTargetIds,
        lockToLegalTargets: Boolean(mode),
        activeRoute: targetCityId ? [selectedCityId, targetCityId] : null,
        cityCount,
        playback,
        stratagemPlayback,
        reinforcingFaction,
        reinforcingCityIds,
        interactionLocked: busy,
        onSelectCity: selectCity,
        onCancelCommand: cancelCommand,
        onSkipOpponent: busy && game.turnFaction !== game.playerFaction ? skipOpponentPlayback : null,
      }),
    ),
    h(
      'aside',
      { className: 'command-panel' },
      h('div', { className: 'command-scroll', ref: commandScrollRef },
        h('div', { className: 'panel-city-heading' },
          h('div', null,
            h('small', null, selectedCity?.capitalOf ? `${FACTIONS[selectedCity.capitalOf].name}原始首都` : `${FACTIONS[selectedCity?.owner].name}城市`),
            h('h2', null, selectedCity?.name ?? '选择城市'),
          ),
          selectedCity && h('span', { className: `owner-token faction-${selectedCity.owner}` }, FACTIONS[selectedCity.owner].short),
        ),
        selectedCity && h('div', { className: 'troop-panel' }, h('span', null, '当前兵力'), h('b', null, visibleTroops), h('small', null, visibleTroops*UNIT_SIZE+' 人 · 每兵 100 人')),
        selectedCity && h('div',{className:'officer'},
          h('strong',null,officer(selectedCity)),
          h('span',null,`${terrainOf(selectedCity.id)} · 城防 ${selectedCity.garrison.wall} · 士气 ${selectedCity.garrison.morale}`)),
        h('div', { className: 'action-badge' }, game.stratagemAttackAvailable
          ? '锦囊额外进攻 1 次'
          : `本回合还可行动 ${game.actionsRemaining} 次`),
        canAct
          ? h(
              React.Fragment,
              null,
              h('div', { className: 'mode-grid' },
                h('button', {
                  className: `mode-button${mode === 'transfer' ? ' active' : ''}`,
                  'data-testid': 'mode-transfer',
                  disabled: !canUseAction(game, 'transfer') || transferCount === 0,
                  onClick: () => chooseMode('transfer'),
                }, h('strong', null, '调兵'), h('small', null, `${transferCount} 个邻城可选`)),
                h('button', {
                  className: `mode-button attack${mode === 'attack' ? ' active' : ''}`,
                  'data-testid': 'mode-attack',
                  disabled: attackCount === 0,
                  onClick: () => chooseMode('attack'),
                }, h('strong', null, '进攻'), h('small', null, `${attackCount} 个敌城可选`)),
              ),
              mode && h('div', { className: 'target-list' },
                h('small', null, mode === 'transfer' ? '选择己方邻城' : '选择敌方邻城'),
                h('div', null, ...legalTargetCities.map((city) => h('button', {
                  key: city.id,
                  className: targetCityId === city.id ? 'selected' : '',
                  onClick: () => setTargetCityId(city.id),
                }, `${city.name} · ${city.troops}兵`))),
              ),
              targetCity && h('label', { className: 'troop-input' },
                h('span', null, mode === 'transfer' ? '调动兵力' : '进攻兵力'),
                h('input', {
                  type: 'range',
                  min: 1,
                  max: maxTroops,
                  value: Math.min(troops, maxTroops),
                  'data-testid': 'troop-stepper',
                  onChange: (event) => setTroops(Number(event.target.value)),
                }),
                h('b', null, Math.min(troops, maxTroops)),
              ),
              command && h(ActionPreview, { state: game, command, mode, onConfirm: confirmAction, onCancel: () => clearCommand(true) }),
            )
          : h('p', { className: 'panel-hint' },
              busy ? (reviewing ? '正在回看上一战。' : game.turnFaction === game.playerFaction ? '正在播放你的行动。' : '电脑正在行动，请留意地图。') : selectedCity?.owner !== game.playerFaction ? '敌方城市仅供查看，请选择自己的城市。' : !canUseAction(game, 'attack') ? '本回合行动已用完。' : '这座城市只有 1 兵，无法出发。',
            ),
        h('div', { className: 'notice-box', role: 'status', 'aria-live': 'polite' }, notice),
        replay && !busy && h('button',{className:'replay-button',onClick:reviewBattle,'data-testid':'replay'},'回看上一战'),
        h('details',{className:'rules-help'},h('summary',null,'战力怎么算？'),
          h('p',null,'每兵 100 人。战力相同，守方获胜。胜方剩下战力差对应的兵力，至少 1 兵，最多保留原有兵力。'),
          h('p',null,'坚守克骁勇，谋略克坚守，骁勇克谋略，克制方加 2。山地和水乡防守加 1。每战城防减 1，最低为 0。胜方出战城士气加 1，最高为 2，败方出战城士气清零。')),
        h('section', { className: 'war-log', 'aria-label': '近期战报', 'aria-live': 'polite', 'aria-atomic': 'false' },
          h('div', { className: 'section-title' }, '近期战报'),
          ...(game.log.length
            ? game.log.slice(-5).reverse().map((entry) => h('p', { key: entry.id, className: `log-${entry.faction}` }, entry.message))
            : [h('p', { key: 'empty' }, `${mapSize.name}列阵，战局即将开始。`)]),
        ),
      ),
      h('div', { className: 'command-footer' },
        h('div', { className: 'stratagem-feedback', role: 'status', 'aria-live': 'polite' },
          stratagem && h('p', { className: 'stratagem-result', 'data-testid': 'stratagem-result' },
            h('strong', null, `${FACTIONS[stratagem.faction].short} · ${stratagem.card.title}`),
            '　', stratagem.detail,
          ),
        ),
        busy && game.turnFaction !== game.playerFaction
          ? h('button', {
              className: 'end-turn-button skip-playback-button',
              'data-testid': playback && view==='3d' ? undefined : 'skip-playback',
              onClick: skipOpponentPlayback,
            }, '跳过演出')
          : h('div', { className: 'command-footer-actions' },
            h('button', {
              className: 'stratagem-button',
              'data-testid': 'draw-stratagem',
              disabled: !canDraw,
              'aria-describedby': !busy && !game.stratagemUsed?.[game.playerFaction] ? 'stratagem-hint' : undefined,
              onClick: drawPlayerStratagem,
            }, game.stratagemUsed?.[game.playerFaction] ? '锦囊已用' : '抽锦囊'),
            h('button', {
              className: 'end-turn-button',
              'data-testid': 'end-turn',
              disabled: busy || game.status !== 'playing',
              onClick: endPlayerTurn,
            }, busy ? '行动演出中…' : '结束回合'),
          ),
        !busy && !game.stratagemUsed?.[game.playerFaction] && h('p', { id: 'stratagem-hint', className: 'stratagem-hint' },
          canDraw ? '抽取后结束本回合的常规行动。' : '须有剩余行动，且少于 3 城或总兵力少于 10。',
        ),
      ),
    ),
    game.status !== 'playing' && !playback && h(
      'div',
      { className: 'result-overlay', 'data-testid': game.status === 'victory' ? 'victory-screen' : 'defeat-screen' },
      h('section', { className: 'result-card' },
        h('span', { className: `result-seal ${game.status}` }, game.status === 'victory' ? '胜' : '败'),
        h('p', { className: 'eyebrow' }, game.status === 'victory' ? '天下归一' : '山河易主'),
        h('h1', null, game.status === 'victory' ? `${FACTIONS[game.playerFaction].name}夺取两都` : `${FACTIONS[game.winner]?.name ?? '敌军'}赢得战局`),
        h('p', null, game.status === 'victory' ? '两座敌国原始首都已经同时在你掌控之中。' : '重新调整前线兵力，再试一次。'),
        h('button', { className: 'primary-button', onClick: onExit }, '再开一局'),
      ),
    ),
  );
}

export function App() {
  const [audio,setAudio]=useState(null);
  const [failure,setFailure]=useState(false);
  useEffect(()=>()=>audio?.close(),[audio]);
  const sound={instance:audio,failure, toggle:()=>{
    if(audio){setAudio(null);return;}
    try {
      const next=createSoundscape();
      setAudio(next);setFailure(false);
      next.resume().catch(()=>{next.close();setAudio(active=>active===next?null:active);setFailure(true);});
    }catch{setFailure(true);}
  }};
  const [weather,setWeather]=useState('dusk');
  const [screen, setScreen] = useState('welcome');
  const [faction, setFaction] = useState('wei');
  const [cityCount, setCityCount] = useState(12);
  const [opening, setOpening] = useState('fair');
  const [aiLevel, setAiLevel] = useState('normal');
  const [demo,setDemo]=useState(false);
  if (screen === 'welcome') return h(Welcome, {
    weather,setWeather,sound,
    onStart: () => {setDemo(false);setScreen('faction');},
    onDemo: () => {setDemo(true);setFaction('shu');setCityCount(12);setOpening('fair');setAiLevel('normal');setScreen('game');}
  });
  if (screen === 'faction') return h(FactionSelect, {
    onBack: () => setScreen('welcome'),
    onConfirm: (selected, selectedCityCount, selectedOpening, selectedOpponent) => {
      setFaction(selected);
      setCityCount(selectedCityCount);
      setOpening(selectedOpening);
      setAiLevel(selectedOpponent);
      setScreen('game');
    },
  });
  return h(GameApp, { key: `${faction}-${cityCount}-${opening}-${aiLevel}`, initialFaction: faction, cityCount, opening, aiLevel, demo, weather,setWeather,sound,onExit: () => setScreen('welcome') });
}

if (typeof document !== 'undefined') {
  createRoot(document.getElementById('root')).render(h(App));
}
