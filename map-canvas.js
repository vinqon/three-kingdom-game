import React from './vendor/react/esm-index-production.js';

const h = React.createElement;

const FACTION_MARKS = { wei: '魏', shu: '蜀', wu: '吴' };

function routePairs(state) {
  return Object.values(state.cities).flatMap((city) =>
    city.adjacentCityIds
      .filter((targetId) => city.id < targetId)
      .map((targetId) => [city, state.cities[targetId]]),
  );
}

function sameRoute(activeRoute, leftId, rightId) {
  if (!activeRoute?.length) return false;
  return (
    (activeRoute[0] === leftId && activeRoute[1] === rightId) ||
    (activeRoute[0] === rightId && activeRoute[1] === leftId)
  );
}

const viewIcons = {
  map: 'M2.5 5 9 2.8 15 5l6.5-2.2V19L15 21.2 9 19l-6.5 2.2ZM9 3v16m6-14v16',
  '3d': 'M12 2 21 7v10l-9 5-9-5V7ZM3 7l9 5 9-5m-9 5v10',
};

export function ViewChoice({ view, onChange }) {
  return h(
    'div',
    { className: 'view-choice', role: 'group', 'aria-label': '战局视图' },
    ...Object.entries(viewIcons).map(([key, d]) =>
      h(
        'button',
        {
          key,
          type: 'button',
          'aria-pressed': view === key,
          'data-testid': 'display-' + key,
          title: key === 'map' ? '在全图上查看行动和兵力变化' : '在三维战场观看行动',
          onClick: () => onChange(key),
        },
        h(
          'svg',
          {
            width: 17,
            height: 17,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 1.7,
            strokeLinejoin: 'round',
            'aria-hidden': true,
          },
          h('path', { d }),
        ),
        key === 'map' ? '地图' : '3D',
      ),
    ),
  );
}

function direction() {
  return h(
    'svg',
    {
      className: 'dispatch-arrow',
      viewBox: '0 0 60 8',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.6,
      'aria-hidden': true,
    },
    h('path', { d: 'M1 4H57M51 1L58 4L51 7' }),
  );
}
function strength(mark, name, from, to, side, previous = mark) {
  return h(
    'div',
    { className: 'dispatch-end ' + side, 'data-testid': 'map-' + side },
    h('span', { className: 'army-seal faction-' + mark }, FACTION_MARKS[mark]),
    h('strong', null, name),
    h(
      'div',
      { className: 'strength-change' },
      to != null && h('s', null, previous !== mark ? FACTION_MARKS[previous] : '', from),
      to != null && h('i', { 'aria-hidden': true }),
      h('b', null, to ?? from),
      h('small', null, '兵'),
    ),
  );
}
function Dispatch({ order, playing, clock }) {
  const [paused, setPaused] = React.useState(!!clock?.current.paused);
  const done = order.phase === 'resolve';
  const move = order.phase === 'move';
  const outcome = order.outcome === 'captured' ? '攻占' : order.outcome === 'held' ? '守住' : '增援完成';
  const label = order.mode === 'attack' ? '进攻' : '调兵';
  const turn = order.faction;
  const owner = done ? order.afterTargetOwner : order.beforeTargetOwner;
  const read = done
    ? `${order.originName}从${order.beforeOriginTroops}兵变为${order.afterOriginTroops}兵，${order.targetName}从${order.beforeTargetTroops}兵变为${order.afterTargetTroops}兵，${outcome}，归${FACTION_MARKS[owner]}军。`
    : move
      ? `${order.originName}剩${order.afterOriginTroops}兵。`
      : '待确认。';
  return h(
    'div',
    {
      className: `action-banner dispatch ${order.mode} phase-${order.phase}`,
      'data-testid': playing ? 'action-banner' : done ? 'map-last-action' : 'map-preview',
      'data-phase': order.phase,
      'data-mode': order.mode,
    },
    h(
      'span',
      { className: 'map-announcement', role: 'status', 'aria-live': 'polite', 'aria-atomic': true },
      `${FACTION_MARKS[turn]}军从${order.originName}出动${order.command.troops}兵${label}${order.targetName}。${read}`,
    ),
    strength(
      turn,
      order.originName,
      order.beforeOriginTroops,
      move || done ? order.afterOriginTroops : null,
      'origin',
    ),
    h(
      'div',
      { className: 'dispatch-command' },
      h('span', null, label, ' ', order.command.troops, ' 兵'),
      direction(),
      h('em', null, done ? outcome : move ? (paused ? '已暂停' : '行军中') : '待确认'),
    ),
    strength(
      owner,
      order.targetName,
      order.beforeTargetTroops,
      done ? order.afterTargetTroops : null,
      'target',
      order.beforeTargetOwner,
    ),
    move &&
      h(
        'button',
        {
          type: 'button',
          className: 'map-pause',
          'data-testid': 'view-pause',
          'aria-label': paused ? '继续行动' : '暂停行动',
          title: paused ? '继续' : '暂停',
          onClick: () => {
            clock.current.paused = !paused;
            setPaused(!paused);
          },
        },
        h(
          'svg',
          { viewBox: '0 0 20 20', fill: 'currentColor', width: 16, height: 16, 'aria-hidden': true },
          h('path', { d: paused ? 'M5 2L18 10 5 18Z' : 'M4 3H8V17H4ZM12 3H16V17H12Z' }),
        ),
      ),
  );
}

function useMarch(playback, clock, sound, weather, reducedMotion) {
  const unit = React.useRef(null);
  React.useLayoutEffect(() => {
    if (!playback && !sound) return;
    let frame = 0;
    function draw(now) {
      const timer = clock?.current;
      const phase = playback?.phase;
      const progress = phase === 'resolve' ? 1 : (timer?.progress ?? 0);
      const flight = Math.min(1, progress / 0.88);
      if (unit.current) {
        unit.current.style.animationDelay = -flight * playback.moveDurationMs + 'ms';
        unit.current.style.opacity = String(Math.min(1, flight * 12, (1 - flight) * 12));
      }
      if (sound) {
        const label =
          phase === 'resolve'
            ? playback.outcome === 'captured'
              ? '攻占'
              : playback.outcome === 'held'
                ? '守住'
                : '抵达'
            : playback
              ? flight < 0.16
                ? '出城'
                : flight >= 0.95 && playback.mode === 'attack'
                  ? '交战'
                  : '行军'
              : '';
        sound.frame({
          command: playback?.command,
          progress,
          phase: label,
          paused: !!playback && timer.paused,
          weather,
          distance: 60,
          elapsed: playback ? timer.elapsed * 0.001 : now * 0.001,
          inTown: false,
          visible: !document.hidden,
        });
      }
      if (sound || (phase === 'move' && !reducedMotion)) frame = requestAnimationFrame(draw);
    }
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [playback, clock, sound, weather, reducedMotion]);
  React.useLayoutEffect(() => () => sound?.silence(), [sound]);
  return unit;
}

// In the denser scenarios these cities have another town immediately
// below. Their labels sit above the disc when no order is selected.
const upperNames = new Set(['ye', 'hanzhong', 'zitong', 'wujun', 'hefei']);
const flankLabels = { chengdu: 'zitong', ba: 'hanzhong', jianye: 'wujun' };

export function namePlacement(city, other, size, delta) {
  const above = other ? other.position.y > city.position.y : size > 12 && upperNames.has(city.id);
  const aside = !!(delta && size === 24 && other && flankLabels[city.id] === other.id);
  const spread = delta && !aside ? 52 : 0;
  let offset = 0;
  if (spread && size === 18 && city.id === 'ba' && other?.id === 'hanzhong') offset = -5;
  if (spread && size === 24 && city.id === 'yongan' && other?.id === 'wuling') offset = 9;
  const labelY = above ? -71 : 31;
  const deltaX = aside ? (city.id === 'chengdu' ? 65 : -63) : offset + 34;
  const deltaY = aside ? (city.id === 'chengdu' ? -5 : 4) : labelY + 17;
  return { above, aside, spread, offset, labelY, labelWidth: 70 + spread, deltaX, deltaY };
}

function borderArtwork() {
  return h(
    'defs',
    null,
    ...['attack', 'transfer'].map((kind) =>
      h(
        'marker',
        {
          id: 'point-' + kind,
          key: kind,
          markerWidth: 24,
          markerHeight: 28,
          refX: 53,
          refY: 14,
          orient: 'auto',
          markerUnits: 'userSpaceOnUse',
          overflow: 'visible',
        },
        h('path', {
          d: 'M1 1L23 14 1 27 6 14Z',
          className: 'tip-' + kind,
          stroke: '#33251b',
          strokeWidth: 2,
          strokeLinejoin: 'round',
        }),
      ),
    ),
  );
}

export function StrategyMap({
  state,
  selectedCityId,
  legalTargetIds = [],
  lockToLegalTargets = false,
  activeRoute,
  cityCount,
  playback,
  pendingOrder,
  lastAction,
  clock,
  sound,
  weather,
  reducedMotion,
  stratagemPlayback,
  reinforcingFaction,
  reinforcingCityIds = [],
  interactionLocked = false,
  onSelectCity,
  onCancelCommand,
}) {
  const legal = new Set(legalTargetIds);
  const selected = selectedCityId ? state.cities[selectedCityId] : null;
  const roads = routePairs(state);
  const token = useMarch(playback, clock, sound, weather, reducedMotion);
  const origin = state.cities[playback?.command.originCityId ?? pendingOrder?.command.originCityId];
  const target = state.cities[playback?.command.targetCityId ?? pendingOrder?.command.targetCityId];
  const preview =
    pendingOrder && origin && target
      ? {
          ...pendingOrder,
          phase: 'preview',
          originName: origin.name,
          targetName: target.name,
          beforeOriginTroops: origin.troops,
          beforeTargetTroops: target.troops,
          faction: origin.owner,
          beforeTargetOwner: target.owner,
        }
      : null;
  const action = playback ?? preview;
  const receipt = action ?? lastAction;
  const playbackRoute = playback
    ? [playback.command.originCityId, playback.command.targetCityId]
    : activeRoute;
  const reinforcing = new Set(reinforcingCityIds);
  const stratagemImpact = stratagemPlayback?.phase === 'impact';
  const stratagemTitle = stratagemPlayback?.phase === 'reveal' ? stratagemPlayback.card.title : '锦囊待启';

  return h(
    'div',
    {
      className: [
        'map-frame strategy-frame',
        playback ? 'playback-active' : '',
        action ? `playback-${action.mode}` : '',
        reinforcingFaction ? 'reinforcement-active' : '',
      ]
        .filter(Boolean)
        .join(' '),
    },
    stratagemPlayback &&
      !stratagemImpact &&
      h(
        'div',
        {
          className: `map-stratagem ${stratagemPlayback.phase}`,
          role: 'status',
          'aria-live': 'polite',
          'data-testid': 'map-stratagem',
          'data-phase': stratagemPlayback.phase,
        },
        h(
          'div',
          {
            className: 'stratagem-card',
            'aria-hidden': 'true',
            style: { '--stratagem-flip-duration': `${stratagemPlayback.flipDurationMs}ms` },
          },
          h(
            'div',
            { className: 'stratagem-card-face stratagem-card-back' },
            h('span', { className: 'stratagem-seal' }, '囊'),
          ),
          h(
            'div',
            { className: 'stratagem-card-face stratagem-card-front' },
            h('img', {
              src: `./assets/stratagem-${stratagemPlayback.card.id}.webp`,
              alt: '',
            }),
            h('strong', null, stratagemPlayback.card.title),
          ),
        ),
        h(
          'span',
          { className: 'stratagem-announcement' },
          `${FACTION_MARKS[stratagemPlayback.faction]}军 · ${stratagemTitle}`,
        ),
      ),
    reinforcingFaction &&
      !playback &&
      h(
        'div',
        {
          className: 'action-banner reinforcement reinforcement-banner',
          role: 'status',
          'aria-live': 'polite',
          'data-testid': 'reinforcement-banner',
        },
        h('strong', null, `${FACTION_MARKS[reinforcingFaction]}军回合`),
        h(
          'span',
          null,
          reinforcingCityIds.length > 0
            ? `${reinforcingCityIds.length}座城市自动增兵 +1`
            : '城市均已达自动增兵上限',
        ),
        h('b', null, reinforcingCityIds.length > 0 ? '增兵完成' : '整军完毕'),
      ),
    receipt && h(Dispatch, { key: receipt.phase, order: receipt, clock, playing: !!playback }),
    h(
      'svg',
      {
        className: 'strategy-map',
        viewBox: '32 0 968 716',
        role: 'region',
        'aria-label': `三国${cityCount ?? Object.keys(state.cities).length}城战略地图`,
        'data-testid': 'game-map',
        onClick: () => {
          if (lockToLegalTargets && !interactionLocked) onCancelCommand?.();
        },
      },
      borderArtwork(),
      h(
        'g',
        { className: 'route-layer' },
        ...roads.map(([from, to]) => {
          const touchesSelection = selected && (from.id === selected.id || to.id === selected.id);
          const otherId = from.id === selected?.id ? to.id : from.id;
          const isLegal = touchesSelection && legal.has(otherId);
          const isActive = sameRoute(playbackRoute, from.id, to.id);
          return h('line', {
            key: `${from.id}-${to.id}`,
            x1: from.position.x,
            y1: from.position.y,
            x2: to.position.x,
            y2: to.position.y,
            className: `map-route${from.originalOwner !== to.originalOwner ? ' border-route' : ''}${isLegal ? ' legal-route' : ''}${isActive ? ' active-route' : ''}`,
            'data-route': `${from.id}-${to.id}`,
          });
        }),
      ),
      action &&
        origin &&
        target &&
        h(
          'g',
          { className: 'order-path', 'aria-hidden': true },
          ...['outline', 'direction'].map((style) =>
            h('line', {
              key: style,
              x1: origin.position.x,
              y1: origin.position.y,
              x2: target.position.x,
              y2: target.position.y,
              className: style,
              markerEnd: style === 'direction' ? 'url(#point-' + action.mode + ')' : undefined,
            }),
          ),
        ),
      playback?.phase === 'move' &&
        !reducedMotion &&
        origin &&
        target &&
        h(
          'g',
          {
            className: 'moving-troop',
            ref: token,
            style: {
              '--from-x': `${origin.position.x}px`,
              '--from-y': `${origin.position.y}px`,
              '--to-x': `${target.position.x}px`,
              '--to-y': `${target.position.y}px`,
              '--travel-duration': `${playback.moveDurationMs}ms`,
            },
            'aria-hidden': 'true',
          },
          h('circle', { r: 22 }),
          h('text', { x: 0, y: 8 }, playback.command.troops),
        ),
      h(
        'g',
        { className: 'city-layer' },
        ...Object.values(state.cities).map((city) => {
          const isSelected = city.id === selectedCityId;
          const isLegal = legal.has(city.id);
          const isDisabled = interactionLocked || (lockToLegalTargets && !isLegal);
          const isPlaybackOrigin = city.id === origin?.id;
          const isPlaybackTarget = city.id === target?.id;
          const isPlaybackDimmed = playback && !isPlaybackOrigin && !isPlaybackTarget;
          // Lift only the upper end's label, so a northbound unit does
          // not travel underneath the city name. Line endpoints stay fixed.
          const other = isPlaybackOrigin ? target : isPlaybackTarget ? origin : null;

          const loss = isPlaybackOrigin && playback;
          const result = isPlaybackTarget && playback?.phase === 'resolve';
          const change = result ? playback.afterTargetTroops - playback.beforeTargetTroops : 0;
          const delta = loss
            ? '−' + playback.command.troops
            : result
              ? playback.outcome === 'captured'
                ? '攻占'
                : playback.outcome === 'held'
                  ? change < 0
                    ? '−' + Math.abs(change)
                    : '守住'
                  : '+' + playback.command.troops
              : null;
          const { above, aside, spread, offset, labelY, labelWidth, deltaX, deltaY } = namePlacement(
            city,
            other,
            cityCount,
            delta,
          );
          const isReinforcing = reinforcing.has(city.id);
          const classes = [
            'city-node',
            `faction-${city.owner}`,
            city.capitalOf ? 'capital-node' : '',
            isSelected && !action ? 'selected-node' : '',
            isLegal && !action ? 'legal-node' : '',
            isPlaybackOrigin ? 'playback-origin' : '',
            isPlaybackTarget ? 'playback-target' : '',
            isPlaybackDimmed ? 'playback-dimmed' : '',
            isReinforcing ? 'reinforcement-node' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return h(
            'g',
            {
              key: city.id,
              className: classes,
              transform: `translate(${city.position.x} ${city.position.y})`,
              role: 'button',
              tabIndex: isDisabled ? -1 : 0,
              'aria-disabled': isDisabled ? 'true' : undefined,
              'data-testid': `city-${city.id}`,
              'data-city': city.id,
              'data-owner': city.owner,
              'data-troops': city.troops,
              'aria-label': `${city.name}，${FACTION_MARKS[city.owner]}，${city.troops}兵${city.capitalOf ? '，首都' : ''}`,
              onClick: (event) => {
                event.stopPropagation();
                if (!isDisabled) {
                  onSelectCity(city.id);
                } else if (lockToLegalTargets && !interactionLocked) {
                  onCancelCommand?.();
                }
              },
              onKeyDown: (event) => {
                if (!isDisabled && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  onSelectCity(city.id);
                }
              },
            },
            h('circle', { className: 'city-hit-area', r: 40 }),
            city.capitalOf && h('circle', { className: 'capital-ring', r: 34 }),
            isLegal && h('circle', { className: 'legal-ring', r: 35 }),
            (isSelected || isPlaybackOrigin || isPlaybackTarget) &&
              h('path', {
                className: 'selection-brackets',
                d: 'M-41 -15V-38H-20 M20 -38H41V-15 M41 15V29H27 M-27 29H-41V15',
              }),
            h('circle', { className: 'city-disc', r: 27 }),
            h('circle', { className: 'inner-ring', r: 23.5 }),
            h(
              'text',
              {
                className: 'troop-count',
                x: 0,
                y: 10,
                style: city.troops >= 100 ? { fontSize: 21 } : undefined,
              },
              city.troops,
            ),
            h('rect', {
              className: 'name-plate',
              x: offset - labelWidth / 2,
              y: labelY,
              width: labelWidth,
              height: 34,
              rx: 6,
            }),
            h('text', { className: 'city-label', x: offset - spread / 2, y: labelY + 26 }, city.name),
            h('circle', { className: 'faction-chip', cx: 23, cy: -20, r: 13 }),
            h('text', { className: 'faction-mark', x: 23, y: -13 }, FACTION_MARKS[city.owner]),
            aside &&
              h('rect', {
                className: 'delta-plate',
                x: deltaX - 27,
                y: deltaY - 16,
                width: 54,
                height: 32,
                rx: 6,
              }),
            delta &&
              h(
                'text',
                {
                  className: 'city-delta order-change' + (result ? ' target-delta' : ''),
                  x: deltaX,
                  y: deltaY + 8,
                  textLength: delta.length > 3 ? 48 : undefined,
                  lengthAdjust: 'spacingAndGlyphs',
                },
                delta,
              ),
            isReinforcing && h('text', { className: 'city-delta gain', x: 0, y: above ? 54 : -44 }, '+1'),
          );
        }),
      ),
      stratagemImpact &&
        h(
          'g',
          { className: 'stratagem-impact-layer', 'aria-hidden': 'true' },
          ...Object.entries(stratagemPlayback.deltas).map(([id, change]) => {
            const { x, y } = state.cities[id].position;
            const raised = cityCount > 12 && upperNames.has(id);
            return h(
              'g',
              {
                key: id,
                transform: `translate(${x} ${y})`,
                className: `stratagem-impact ${change > 0 ? 'gain' : 'loss'}`,
                'data-testid': `stratagem-impact-${id}`,
              },
              h('circle', { r: 38 }),
              h('text', { x: 0, y: raised ? 54 : -43 }, change > 0 ? `+${change}` : `−${Math.abs(change)}`),
            );
          }),
        ),
    ),
    !receipt &&
      !reinforcingFaction &&
      h(
        'div',
        { className: 'map-legend', 'aria-hidden': 'true' },
        h('span', null, h('i', { className: 'legend-dot faction-wei' }), '魏'),
        h('span', null, h('i', { className: 'legend-dot faction-shu' }), '蜀'),
        h('span', null, h('i', { className: 'legend-dot faction-wu' }), '吴'),
        h('span', null, h('i', { className: 'legend-capital' }), '首都'),
        h('span', null, '每兵 100 人'),
      ),
  );
}
