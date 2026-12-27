import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { describe, it } from 'node:test';

const appSource = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const mapSource = await readFile(new URL('../public/map-canvas.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const styles = await readFile(new URL('../public/styles.css', import.meta.url), 'utf8');
const heuristicPolicySource = await readFile(new URL('../public/game/heuristic-policy.js', import.meta.url), 'utf8');

describe('lightweight browser game contract', () => {
  it('exposes the complete lightweight interaction path', () => {
    const appTestIds = [
      'start-game',
      'confirm-faction',
      'mode-transfer',
      'mode-attack',
      'troop-stepper',
      'battle-preview',
      'confirm-action',
      'cancel-action',
      'end-turn',
      'restart-game',
      'victory-screen',
      'defeat-screen',
    ];
    for (const testId of appTestIds) {
      assert.match(appSource, new RegExp(`['"]${testId}['"]`), testId);
    }
    assert.match(appSource, /`faction-\$\{id\}`/);
    assert.match(appSource, /count:\s*12/);
    assert.match(appSource, /count:\s*18/);
    assert.match(appSource, /count:\s*24/);
    assert.match(appSource, /`map-size-\$\{size\.count\}`/);
    assert.match(appSource, /id:\s*['"]advantaged['"]/);
    assert.match(appSource, /id:\s*['"]fair['"]/);
    assert.match(appSource, /id:\s*['"]underdog['"]/);
    assert.match(appSource, /id:\s*['"]normal['"]/);
    assert.match(appSource, /id:\s*['"]expert['"]/);
    assert.match(appSource, /`opening-\$\{opening\.id\}`/);
    assert.match(appSource, /`opponent-\$\{opponent\.id\}`/);
    assert.match(appSource, /createLiteScenario\(initialFaction,\s*cityCount,\s*opening\)/);
    assert.match(appSource, /runAiRoundUntilPlayer\(start,[\s\S]*aiLevel/);
    assert.match(appSource, /wei:|shu:|wu:/);
    assert.match(mapSource, /['"]game-map['"]/);
    assert.match(mapSource, /`city-\$\{city\.id\}`/);
  });

  it('retains the accessible SVG fallback for unavailable WebGL', () => {
    assert.match(mapSource, /h\(\s*['"]svg['"]/);
    assert.match(mapSource, /h\(\s*['"]line['"]/);
    assert.match(mapSource, /adjacentCityIds/);
    assert.match(mapSource, /position\.x/);
    assert.match(mapSource, /position\.y/);
    assert.match(mapSource, /viewBox/);
    assert.doesNotMatch(mapSource, /geoPoint|longitude|latitude|getContext\(['"]2d/);
    assert.match(mapSource, /role: ['"]region['"]/);
    assert.match(mapSource, /className: ['"]city-hit-area['"]/);
  });

  it('plays AI actions one at a time and announces battle log updates', () => {
    assert.match(appSource, /runAiRoundUntilPlayer/);
    assert.match(appSource, /await delay/);
    assert.match(appSource, /className: ['"]war-log['"].*'aria-live': ['"]polite['"]/s);
  });

  it('renders readable map playback from canonical city coordinates', () => {
    assert.match(mapSource, /playback\.command\.originCityId/);
    assert.match(mapSource, /playback\.command\.targetCityId/);
    assert.match(mapSource, /className: ['"]moving-troop['"]/);
    assert.match(mapSource, /className: `action-banner/);
    assert.match(mapSource, /className: ['"]city-delta/);
    assert.match(mapSource, /origin\.position\.x/);
    assert.match(mapSource, /target\.position\.x/);
  });

  it('includes readable outcomes and reduced-motion presentation', () => {
    assert.match(mapSource, /攻占|守住|增援完成/);
    assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(styles, /\.moving-troop/);
    assert.match(styles, /\.action-banner/);
    assert.match(styles, /\.reinforcement-node/);
  });

  it('stages player and AI actions and supports skipping AI waits', () => {
    assert.match(appSource, /createActionPlayback/);
    assert.match(appSource, /async function playAction/);
    assert.match(appSource, /setPlayback/);
    assert.match(appSource, /skipPlaybackRef\.current/);
    assert.match(appSource, /['"]skip-playback['"]/);
    assert.match(appSource, /reinforcingFaction/);
  });

  it('keeps travel timing, terminal results, reinforcement, and action colors readable', () => {
    assert.match(mapSource, /--travel-duration/);
    assert.match(styles, /animation-duration:\s*var\(--travel-duration/);
    assert.match(mapSource, /reinforcement-banner/);
    assert.match(mapSource, /城市自动增兵/);
    assert.match(styles, /\.playback-attack \.active-route/);
    assert.match(styles, /\.playback-transfer \.active-route/);
    assert.match(appSource, /game\.status !== 'playing' && !playback/);
  });

  it('marks city controls unavailable while an action is playing', () => {
    assert.match(appSource, /interactionLocked: busy/);
    assert.match(mapSource, /interactionLocked/);
    assert.match(mapSource, /tabIndex: isDisabled \? -1 : 0/);
  });

  it('cancels a pending command from invalid map clicks', () => {
    assert.match(appSource, /onCancelCommand/);
    assert.match(mapSource, /onCancelCommand/);
    assert.match(mapSource, /event\.stopPropagation/);
    assert.match(mapSource, /lockToLegalTargets && !interactionLocked/);
  });

  it('keeps setup screens compact without internal scrolling', () => {
    assert.match(styles, /\.faction-screen[^{]*{[^}]*overflow-y:\s*auto/s);
    assert.match(styles, /-webkit-overflow-scrolling:\s*touch/);
    assert.match(styles, /@media \(min-width:\s*621px\) and \(max-width:\s*1180px\)/);
    assert.doesNotMatch(styles, /\.faction-select-card[^{]*{[^}]*overflow-y:\s*auto/s);
    assert.doesNotMatch(styles, /\.screen-actions[^{]*{[^}]*position:\s*sticky/s);
    assert.doesNotMatch(styles, /@media \(min-width:\s*621px\) and \(max-width:\s*1180px\)[\s\S]*?\.faction-screen[^{]*{[^}]*align-items:\s*start/s);
    assert.match(styles, /\.faction-select-card[^{]*{[^}]*width:\s*min\(860px,\s*90vw\)/s);
    assert.match(styles, /@media \(max-width:\s*620px\)[\s\S]*?\.faction-grid[^{]*{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
    assert.match(styles, /@media \(max-width:\s*620px\)[\s\S]*?\.map-size-grid,\s*\.difficulty-grid[^{]*{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
    assert.match(styles, /@media \(max-height:\s*520px\)/);
  });

  it('keeps command actions out of the end-turn footer', () => {
    assert.match(appSource, /className: ['"]command-scroll['"]/);
    assert.match(appSource, /className: ['"]command-footer['"]/);
    assert.match(appSource, /commandScrollRef/);
    assert.match(appSource, /scrollTo/);
    assert.match(styles, /\.command-scroll/);
    assert.match(styles, /\.command-footer/);
    assert.doesNotMatch(styles, /\.end-turn-button\s*{[^}]*position:\s*absolute/s);
  });

  it('renders the draw control beside end turn and ships all three card illustrations', async () => {
    const footer = appSource.slice(appSource.indexOf("className: 'command-footer'"));
    assert.match(footer, /['"]draw-stratagem['"][\s\S]*?['"]end-turn['"]/);
    assert.match(footer, /['"]stratagem-result['"]/);
    assert.match(mapSource, /['"]map-stratagem['"]/);
    assert.match(mapSource, /stratagem-impact-layer/);
    assert.doesNotMatch(footer, /stratagem-\$\{/);
    for (const card of ['reinforcements', 'fire', 'last-stand']) {
      assert.ok((await stat(new URL(`../public/assets/stratagem-${card}.webp`, import.meta.url))).size > 1000);
    }
  });

  it('declares installable app icons for saved desktop apps', async () => {
    assert.match(html, /rel="manifest"/);
    assert.match(html, /apple-touch-icon/);
    const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
    assert.equal(manifest.display, 'standalone');
    assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.type === 'image/png'));
    assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.type === 'image/png'));
    for (const iconFile of [
      '../public/assets/app-icon-192.png',
      '../public/assets/app-icon-512.png',
      '../public/assets/apple-touch-icon.png',
    ]) {
      assert.ok((await stat(new URL(iconFile, import.meta.url))).size > 1000, iconFile);
    }
  });

  it('explains the campaign rules before orders are committed', () => {
    assert.match(appSource, /自动增兵/);
    assert.match(appSource, /每回合 2 次行动/);
    assert.match(appSource, /调兵/);
    assert.match(appSource, /进攻/);
    for (const term of ['城防','克制','士气','100 人','forecast(origin, target']) assert.ok(appSource.includes(term));
    assert.doesNotMatch(appSource, /兵力相减定胜负|粮草|修城|征兵/);
  });

  it('publishes the campaign and its shared rules', async () => {
    const modules = (await readdir(new URL('../public/game/', import.meta.url))).sort();
    assert.deepEqual(modules, [
      'actions.js',
      'ai-round.js',
      'ai.js',
      'campaign.js',
      'heuristic-policy.js',
      'playback.js',
      'policies.js',
      'scenario.js',
      'types.js',
    ]);
  });

  it('keeps advanced training policies out of the browser runtime', () => {
    assert.doesNotMatch(heuristicPolicySource, /createV2Policy/);
    assert.doesNotMatch(heuristicPolicySource, /capitalCaptureSetupAction/);
    assert.doesNotMatch(heuristicPolicySource, /suppressStrongestEnemyAction/);
  });

  it('is self-contained, mobile ready, and importable after build', async () => {
    assert.match(html, /width=device-width/);
    assert.doesNotMatch(html, /https?:\/\//);
    assert.doesNotMatch(appSource, /https?:\/\//);
    assert.doesNotMatch(mapSource, /https?:\/\//);
    const module = await import('../public/app.js');
    assert.equal(typeof module.App, 'function');
  });

  it('loads local three-dimensional rendering, labels and playback controls', async () => {
    const layer = await readFile(new URL('../public/world/map.js', import.meta.url), 'utf8');
    const renderer = await readFile(new URL('../public/world/scene.js', import.meta.url), 'utf8');
    assert.match(appSource,/h\(WorldMap/);
    assert.match(renderer,/new T.WebGLRenderer/);
    for (const name of ['game-map','city-','pause','speed','skip','follow','close','overview','interactionLocked']) assert.ok(layer.includes(name),name);
    assert.doesNotMatch(renderer,/https?:\/\//);
  });

  it('keeps the entire offline public payload below 15 MB', async () => {
    const root = new URL('../public/',import.meta.url);
    let total = 0;
    for (const file of await readdir(root,{recursive:true})) {
      const entry = await stat(new URL(file, root));
      if (entry.isFile()) total += entry.size;
    }
    assert.ok(total < 15 * 1024 * 1024, `${total} bytes`);
  });
});

describe('switchable map and 3D presentation', () => {
  it('offers a persistent map choice with one active renderer',()=>{
    assert.match(appSource,/view\s*===\s*'map'\s*\?\s*StrategyMap\s*:\s*WorldMap/);
    assert.match(appSource,/localStorage\.setItem\('sanguo.display'/);
    assert.match(mapSource,/aria-pressed/);
    assert.match(mapSource,/from\.originalOwner !== to\.originalOwner/);
  });
  it('fits both endpoint labels and their troop changes in every map size',async()=>{
    const {namePlacement}=await import('../public/map-canvas.js');
    const {createLiteScenario}=await import('../public/game/scenario.js');
    let checked=0;
    for (const n of [12,18,24]){
      const byId=createLiteScenario('wei',n).cities;
      const cities=Object.values(byId);
      for(const a of cities)for(const to of a.adjacentCityIds){
        const b=byId[to], labels=[];
        for(const c of cities){
          const other=c===a?b:c===b?a:null;
          const box=namePlacement(c,other,n,other?'−12':null);
          const {x,y}=c.position;
          labels.push({id:c.id,x:x+box.offset,y:y+box.labelY+17,w:box.labelWidth/2,h:17});
          if(box.aside)labels.push({id:c.id,x:x+box.deltaX,y:y+box.deltaY,w:27,h:16});
        }
        for(const [i,tag] of labels.entries()){
          const msg=n+' cities '+a.id+' to '+b.id+' '+tag.id;
          assert.ok(tag.x-tag.w>=32 && tag.x+tag.w<=1000 && tag.y-tag.h>=0 && tag.y+tag.h<=716,msg);
          for(const prev of labels.slice(0,i)){
            assert.ok(Math.abs(tag.x-prev.x)>=tag.w+prev.w||Math.abs(tag.y-prev.y)>=tag.h+prev.h,msg+' overlaps '+prev.id);
          }
          for(const c of cities){
            const dx=Math.max(0,Math.abs(tag.x-c.position.x)-tag.w);
            const dy=Math.max(0,Math.abs(tag.y-c.position.y)-tag.h);
            assert.ok(Math.hypot(dx,dy)>=27,msg+' covers '+c.id);
          }
        }
        checked++;
      }
    }
    assert.equal(checked,156);
  });
});
