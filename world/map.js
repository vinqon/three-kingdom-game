import { sites } from './sites.js';
import { lighting } from './weather.js';
import React, { useLayoutEffect, useRef, useState } from '../vendor/react/esm-index-production.js';
import { createWorld } from './scene.js';
import { StrategyMap } from '../map-canvas.js';
import { seals } from './cities.js';
import { UNIT_SIZE } from '../game/campaign.js';

const h = React.createElement;
export function WorldMap(props) {
  const {
    intro,
    state,
    selectedCityId,
    legalTargetIds = [],
    playback,
    clock,
    stratagemPlayback: card,
    reinforcingCityIds = [],
    reinforcingFaction,
    interactionLocked,
  } = props;
  const canvas = useRef(),
    world = useRef();
  const [failed, fail] = useState(false);
  const [tour, touring] = useState(false);
  const leaveView = () => {
    if (tour) {
      world.current?.command('leave-tour');
      touring(false);
    }
    immerse(false);
  };
  const { weather, setWeather } = props;
  const [paused, pause] = useState(Boolean(playback && clock?.current.paused)),
    [speed, rate] = useState(clock?.current.speed ?? 1),
    [expanded, expand] = useState(false),
    [immersive, immerse] = useState(false);
  useLayoutEffect(() => {
    if (failed) return;
    try {
      world.current = createWorld(canvas.current, props, intro);
    } catch (error) {
      console.error('无法初始化三维场景', error);
      fail(true);
    }
    return () => {
      world.current?.dispose();
      world.current = null;
    };
  }, [failed]);
  useLayoutEffect(() => {
    world.current?.update({ ...props, onTourEnd: leaveView });
  });
  useLayoutEffect(() => {
    pause(Boolean(playback && clock?.current.paused));
  }, [playback?.command]);
  useLayoutEffect(() => {
    const escape = (e) => {
      if (e.key === 'Escape') {
        leaveView();
        expand(false);
      }
      if (e.key.toLowerCase() === 'h' && tour && !e.repeat && !e.metaKey && !e.altKey && !e.ctrlKey) {
        leaveView();
        return;
      }
      if (
        e.key.toLowerCase() === 'h' &&
        (playback || (!interactionLocked && !props.lockToLegalTargets)) &&
        !e.target.closest?.('input, textarea, select, [contenteditable="true"]') &&
        !intro &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.repeat
      )
        immerse((v) => !v);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [playback, intro, tour, interactionLocked, props.lockToLegalTargets]);
  useLayoutEffect(() => {
    if (!playback) immerse(false);
  }, [!!playback]);
  useLayoutEffect(() => {
    if (failed && !intro) props.onUnavailable?.();
  }, [failed, intro]);
  if (failed)
    return intro
      ? null
      : h(
          React.Fragment,
          null,
          h('div', { className: 'map-warning' }, '设备未能启动三维画面，已切换到平面地图。'),
          h(StrategyMap, props),
        );
  const tool = (id, text, fn) =>
    h(
      'button',
      {
        key: id,
        type: 'button',
        'data-testid': 'view-' + id,
        title: {
          city: playback ? '查看' + playback.originName : '查看整座城池',
          street: playback ? '查看' + playback.targetName : '查看城内街巷',
          in: '拉近镜头',
          out: '拉远镜头',
          speed: '切换播放速度，支持半速、正常、两倍和五倍',
          film: '隐藏界面，点击画面或按 H 返回',
          director: '自动运镜，略过重复路段',
          follow: '按步速全程跟随',
          close: '从侧面看全队，连续行军',
          next: '前往下一幕，保留暂停状态',
        }[id],
        onClick: fn || (() => world.current.command(id)),
      },
      text,
    );
  const action = playback?.command;
  return h(
    'div',
    {
      className: intro
        ? 'world-intro'
        : 'world-map' + (expanded || immersive ? ' expanded' : '') + (immersive ? ' immersive' : ''),
      role: intro ? undefined : 'region',
      'data-testid': intro ? undefined : 'game-map',
      'aria-label': intro ? undefined : '三维山河地图',
    },
    h('canvas', {
      ref: canvas,
      tabIndex: intro ? -1 : 0,
      'aria-label': '三维战场',
      onClick: immersive
        ? () => {
            if (world.current?.isTap()) leaveView();
          }
        : undefined,
      onWebGLContextLost: () => fail(true),
    }),
    !intro &&
      h(
        React.Fragment,
        null,
        immersive && h('button', { className: 'back-from-film', onClick: leaveView }, '点击画面返回 · H'),
        selectedCityId &&
          !playback &&
          !interactionLocked &&
          !props.lockToLegalTargets &&
          h(
            'button',
            {
              className: 'town-focus',
              type: 'button',
              'data-testid': 'view-landmark',
              onClick: () =>
                world.current.command(
                  canvas.current.parentElement.dataset.view === 'landmark' ? 'city' : 'landmark',
                ),
            },
            h('span', null, state.cities[selectedCityId].name + ' · ' + sites[selectedCityId].name),
            h('b', { className: 'see-site' }, '看地标　›'),
            h('b', { className: 'see-city' }, '看全城　›'),
          ),
        tour &&
          selectedCityId &&
          h(
            'div',
            { className: 'tour-caption', 'data-testid': 'tour-landmark' },
            h('small', null, state.cities[selectedCityId].name),
            h('strong', null, sites[selectedCityId].name),
          ),
        ...Object.values(state.cities).map((c) => {
          const legal = legalTargetIds.includes(c.id);
          const disabled = interactionLocked || (props.lockToLegalTargets && !legal);
          const change =
            card?.phase === 'impact' ? card.deltas?.[c.id] : reinforcingCityIds.includes(c.id) ? 1 : 0;
          const amount =
            c.troops - (action?.originCityId === c.id && playback.phase !== 'resolve' ? action.troops : 0);
          return h(
            'button',
            {
              key: c.id,
              className:
                'world-city faction-' +
                c.owner +
                (selectedCityId === c.id ? ' chosen' : '') +
                (legal ? ' legal' : ''),
              'data-city': c.id,
              'data-testid': 'city-' + c.id,
              'aria-label': seals[c.owner] + '国' + c.name + '，' + amount * UNIT_SIZE + ' 人',
              disabled,
              tabIndex: disabled ? -1 : 0,
              onClick: () => props.onSelectCity(c.id),
              onDoubleClick: () => world.current.focusCity(c.id),
            },
            h('i', null, seals[c.owner]),
            h('strong', null, c.name),
            h('span', null, amount),
            change ? h('b', null, (change > 0 ? '+' : '') + change) : null,
          );
        }),
        h(
          'div',
          { className: 'camera-tools' },
          tool('overview', '全图'),
          tool('city', playback ? '出发城' : '观城'),
          tool('street', playback ? '目标城' : '街巷'),
          !interactionLocked &&
            !props.lockToLegalTargets &&
            tool('tour', '巡城', () => {
              world.current.command('tour');
              touring(true);
              immerse(true);
            }),
          tool('labels', '城标'),
          h(
            'button',
            {
              type: 'button',
              'data-testid': 'view-weather',
              title: '切换夕照、烟雨或月夜',
              'aria-label': '切换光景，当前' + lighting[weather].label,
              onClick: () => setWeather(weather === 'dusk' ? 'storm' : weather === 'storm' ? 'moon' : 'dusk'),
            },
            lighting[weather].label,
          ),
          tool('in', '＋'),
          tool('out', '−'),
          !playback &&
            !interactionLocked &&
            !props.lockToLegalTargets &&
            tool('film', '沉浸', () => immerse(true)),
          tool('expand', expanded ? '收起' : '全屏', () => expand(!expanded)),
        ),
        !playback &&
          h(
            'div',
            { className: 'camera-guide' },
            '拖动平移 · Ctrl + 拖动转向 · 滚轮缩放 · W A S D 移动 · Q E 升降 · H 隐藏界面',
          ),
        playback &&
          h(
            'section',
            { className: 'battle-film', 'data-testid': 'action-banner' },
            h(
              'div',
              { className: 'film-title', role: 'status', 'aria-live': 'polite' },
              h(
                'strong',
                null,
                playback.originName + (playback.mode === 'attack' ? ' 攻 ' : ' 援 ') + playback.targetName,
              ),
              h('span', { 'data-battle-status': '' }),
            ),
            h(
              'div',
              { className: 'continuous-hint' },
              '全程还需 ',
              h('span', { 'data-remaining': '' }),
              h('span', { className: 'return-hint' }, ' · 选运镜可略过赶路'),
            ),
            props.onSkipOpponent &&
              h(
                'button',
                {
                  type: 'button',
                  className: 'skip-opponents',
                  'data-testid': 'skip-playback',
                  onClick: props.onSkipOpponent,
                },
                '跳过电脑演出',
              ),
            h('div', { className: 'film-progress' }, h('i', { 'data-progress': '' })),
            h(
              'div',
              { className: 'film-buttons' },
              tool('director', '运镜'),
              tool('follow', '跟随'),
              tool('close', '侧看'),
              tool('next', '下一幕', () => {
                world.current.command('next');
                clock.current.next = true;
              }),
              tool('pause', paused ? '继续' : '暂停', () => {
                clock.current.paused = !paused;
                pause(!paused);
              }),
              tool('speed', speed + '×', () => {
                const next = speed === 1 ? 2 : speed === 2 ? 5 : speed === 5 ? 0.5 : 1;
                clock.current.speed = next;
                rate(next);
              }),
              tool('film', '沉浸', () => immerse(true)),
              tool('skip', '跳过', () => {
                clock.current.skip = true;
              }),
            ),
          ),
        !playback &&
          reinforcingFaction &&
          h(
            'div',
            { className: 'world-news', role: 'status', 'data-testid': 'reinforcement-banner' },
            seals[reinforcingFaction] + '军 · ' + reinforcingCityIds.length + ' 城自动增兵',
          ),
        card &&
          card.phase !== 'impact' &&
          h(
            'div',
            { className: 'map-stratagem ' + card.phase, 'data-testid': 'map-stratagem', role: 'status' },
            h(
              'div',
              { className: 'stratagem-card' },
              h('div', { className: 'stratagem-card-face stratagem-card-back' }, '囊'),
              h(
                'div',
                { className: 'stratagem-card-face stratagem-card-front' },
                h('img', { src: './assets/stratagem-' + card.card.id + '.webp', alt: card.card.title }),
                h('strong', null, card.card.title),
              ),
            ),
            h(
              'span',
              { className: 'stratagem-announcement' },
              card.phase === 'reveal' ? card.card.title : '锦囊待启',
            ),
          ),
      ),
  );
}
