import { movementPose, walkClock, PATROL_SPEED, WALK_CLOCK } from './cadence.js';
import { gateFloor } from './threshold.js';
import { strideAt } from './stride.js';
import { PACE, planOrder, sceneSeconds } from './march.js';
import { gateFrame, passage, cityTurn } from './arrival.js';
import { footfall, contactPatches } from './footfall.js';
import { lineShift } from './spacing.js';
import { wardrobe, styles, castUniforms, uniformSlot } from './wardrobe.js';
import { groundRise } from './crossings.js';
import { watchPosition, pavingHeight } from './forecourt.js';
import { fieldStandards } from './pennants.js';
import { company, blockingAt, exchangeAt, marchDepth } from './ensemble.js';
import { billet, streetLife, reserveStreet } from './streets.js';
import { procession } from './weather.js';
import { gaitAt, groundStance, plantMarch } from './gait.js';
import { costume, costumeMaterial, costumeDepth, loadPortrait, profileAtlas } from './costume.js';
import * as T from '../vendor/three/three.module.min.js';
import { clamp, mix } from './land.js';
import { colors, plans } from './cities.js';
import { UNIT_SIZE } from '../game/campaign.js';

const dyes = [
  0x847363, 0x9f8565, 0x988974, 0x9a4830, 0x496975, 0x53513c, 0xb17e4b, 0xebe2be, 0x52666c, 0x753b29,
  0x4e6151,
];
const step = (a, b, t) => clamp((t - a) / (b - a));
// Shared frame for the leader, foot soldiers and camera. The route graph
// and its fixed endpoints are untouched. At a gate, head down its street.
export function columnFrame(a, b, length, routeAngle, along, contact = 0) {
  const departing = along < length * 0.5;
  const town = departing ? a : b;
  const offset = departing ? along : along - length;
  const { angle: gate, extent } = gateFrame(plans[town.id], routeAngle);
  // When the ranks open out, use one heading on both sides of the
  // contact line. Only the march through the gate needs the turn.
  // Overflow on the far side of a city stays on its own avenue, not
  // the bearing of the road on the other side of town.
  const bend = step(Math.max(20, extent + 1), 32, departing ? offset : -offset);
  const blend = bend + (1 - bend) * contact;
  const angle = mix(gate, routeAngle, blend);
  const ux = Math.sin(angle),
    uz = Math.cos(angle);
  return {
    angle,
    ux,
    uz,
    offset,
    extent,
    x: town.position.x + ux * offset,
    z: town.position.y + uz * offset,
  };
}

export function marchOffset(id, clock, contact = 0) {
  // Neighbours in a file share a slow wave. Individual variation is
  // bounded so that a rank can never overtake the one in front of it.
  const file = id % 14,
    row = Math.floor(id / 14);
  const sway = 0.089 * Math.sin(file * 11.27) + 0.115 * Math.sin(Math.floor(file / 3) * 4.6 + row * 0.21);
  return 0.021 * Math.sin(id * 34.315) + (1 - contact) * (sway + 0.029 * Math.sin(id * 3.17));
}

// Appearance comes from the order, never frame time. Rerunning a replay
// must yield the same people even if another faction now owns the city.
export function castSeed(origin, target, faction, round) {
  let h = 2166136261;
  for (const c of [origin, target, faction, String(round)].join('/'))
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return 1 + ((h >>> 0) % 1999);
}
export function formations(state, p, t) {
  if (!p) return null;
  const a = state.cities[p.command.originCityId],
    b = state.cities[p.command.targetCityId];
  const plan = p.plan ?? planOrder(state, p);
  const {
    length,
    angle: routeAngle,
    attack,
    departure,
    spans,
    crossing,
    meet,
    threshold,
    roadEnd: duration,
  } = plan;
  const wins = p.outcome === 'captured';
  const travelTime = sceneSeconds(plan, t);
  const combat = attack ? step(0.55, 0.86, t) : 0;
  const entry = passage(plan, travelTime, PACE);
  const arrival = entry.u;
  const defenderStart = plan.march - (plan.homeward.finish - plan.gate.extent + 3.24) / PACE;
  const forwardArc = plan.first + Math.min(plan.march, travelTime) * PACE;
  const backArc =
    plan.gate.extent - 3.24 + PACE * clamp(travelTime - defenderStart, 0, plan.march - defenderStart);
  const front = entry.arriving ? entry.head : strideAt(plan.outbound, forwardArc).radius;
  const back = entry.arriving
    ? entry.head
    : attack
      ? length - strideAt(plan.homeward, backArc).radius
      : length;
  const company = p.command.troops * UNIT_SIZE,
    defenders = p.beforeTargetTroops * UNIT_SIZE;
  const remaining = p.afterTargetTroops * UNIT_SIZE;
  const count = Math.round(mix(company, wins ? remaining : 0, combat));
  const guard = Math.round(mix(defenders, wins ? 0 : remaining, combat));
  // Both ranks share a continuous contact line. The camera tracks the same
  // moving point even when casualties shift the fight towards the gate.
  const contact = attack ? step(plan.march - 22, plan.march, travelTime) * (1 - entry.regroup) : 0;
  const push =
    (entry.arriving ? 0 : wins ? 1 : -1) * contact * Math.min(1, Math.abs(count - guard) / 300) * combat * 2;
  const v = (attack && !wins && arrival > 0 ? back : front) + push;
  const streetBlend = entry.arriving ? entry.gait.blend : v >= length * 0.5 ? 1 : 0;
  const leader = columnFrame(a, b, length, routeAngle, v, streetBlend);
  const cols = Math.min(64, Math.max(6, Math.ceil(Math.sqrt(Math.min(company, defenders) * 1.7))));
  return {
    a,
    b,
    ux: leader.ux,
    uz: leader.uz,
    routeAngle,
    entry,
    departure,
    plan,
    travelTime,
    defenderStart,
    forwardArc,
    backArc,
    streetBlend,
    seconds: plan.march / plan.roadEnd,
    spans,
    crossing,
    attackerSeed: castSeed(a.id, b.id, p.faction, state.round),
    defenderSeed: castSeed(b.id, a.id, p.beforeTargetOwner, state.round) + 3000,
    length,
    front: front + push,
    back: back + push,
    cols,
    contact,
    attack,
    combat,
    arrival,
    count,
    guard,
    x: leader.x,
    z: leader.z,
    angle: leader.angle,
    phase:
      t < duration && groundRise(spans, front - 1) > 0.01
        ? '过桥'
        : travelTime < 5.8
          ? '出城'
          : !attack
            ? t < plan.split
              ? '行军'
              : '入城'
            : travelTime < plan.march - 18
              ? '行军'
              : t < 0.55
                ? '列阵'
                : t < 0.86
                  ? '交战'
                  : wins
                    ? entry.banner > 0
                      ? '易帜'
                      : '接管城池'
                    : '守军归城',
  };
}

// Apply the clock to each row individually. On a bend, the rear of a
// column is still on the straight street when its head has turned.
export function walkPose(f, defend, offsetAlong) {
  if (f.entry.arriving) {
    const { radius, blend, turn } = strideAt(f.plan.inbound, f.entry.arc - offsetAlong);
    const moving = step(0, 1, f.entry.regroup);
    return {
      along: mix(f.plan.start + offsetAlong, f.length - radius, moving),
      blend: mix(1, blend, moving),
      turn: turn * moving,
    };
  }
  if (f.travelTime >= f.plan.march) {
    return { along: (defend ? f.back : f.front) + offsetAlong, blend: 1, turn: 0 };
  }
  if (defend) {
    const { radius, blend, turn } = strideAt(f.plan.homeward, f.backArc - offsetAlong);
    return {
      along: mix(f.length - radius, f.back + offsetAlong, f.contact),
      blend: mix(blend, 1, f.contact),
      turn: turn * (1 - f.contact),
    };
  }
  const { radius, turn } = strideAt(f.plan.outbound, f.forwardArc + offsetAlong);
  return { along: radius, blend: radius > f.length * 0.5 ? 1 : 0, turn };
}

// Local offsets before the street and bridge transforms. The very same
// mapping can be sampled at any progress without advancing a simulation.
export function actorOffset(actor, cols, contact, clock, defend, melee) {
  const direction = defend ? 1 : -1;
  const { id: i, file: column, depth: row, depart, marchSlot } = actor;
  const acting = exchangeAt(clock, column, defend, row, melee ? 1 - depart : 0);
  const marchingRank = marchDepth(marchSlot);
  const lateral = mix(((marchSlot % 14) - 6.5) * 0.278, (column - (cols - 1) / 2) * 0.305, contact);
  const rank =
    mix(marchingRank, row * 0.333, contact) +
    acting.recoil * 0.073 +
    acting.brace * 0.028 -
    acting.advance * 0.046;
  // Small clusters retain a leader's pace. Neighbouring files have
  // different depths instead of occupying one rigid rectangle.
  const jitter =
    (marchOffset(marchSlot, clock, contact) +
      contact * (marchOffset(i, clock, 1) - marchOffset(marchSlot, clock, 1))) *
    (1 - 0.98 * Math.sin(Math.PI * contact));

  const ripple = contact * contact * lineShift(column, clock);
  const along = direction * rank + jitter + ripple;
  const fighting = melee ? 1 : 0;
  const sway = fighting * (Math.sin(clock * 2.7 + i) * 0.023 + Math.cos(i * 7) * 0.016);
  const sideways = lateral + sway + (1 - contact) * 0.038 * Math.sin(32.3 * marchSlot);
  return { along, lateral, sideways, jitter, sway, acting };
}

export function army(scene, low, weather, surfaces, intro = false) {
  const lanterns = procession(scene, low, weather);
  const particles = footfall(scene, low, weather);
  const patches = contactPatches(scene, low);
  const clockUniform = { value: 0 };
  const loader = new T.TextureLoader();
  const skin = ['face', 'young', 'old'].map((key) => {
    const tex = loader.load('./assets/people/' + key + '.webp');
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  });
  const profiles = { value: null },
    headSize = { value: 0 };
  const cloth = costumeMaterial(clockUniform, ...skin, profiles, headSize, surfaces, weather);
  const depth = costumeDepth(cloth);
  const curves = new Float32Array(12);
  const channels = ['pose', 'strideL', 'strideR', 'weightShift', 'acting'];
  let order = null,
    rosters = [],
    outfits = [];
  const models = [costume(0), costume(1)];
  const battalions = [];
  const request = new AbortController();
  loadPortrait(request.signal)
    .then((data) => {
      if (request.signal.aborted) return;
      profiles.value = profileAtlas(data.shapeData);
      headSize.value = data.vertices.length / 8;
      const medium = costume(1, data);
      const close = costume(2, data);
      if (battalions[1]) {
        for (const channel of channels) medium.setAttribute(channel, models[1].attributes[channel]);
        battalions[1].geometry = medium;
      }
      models[1].dispose();
      models[1] = medium;
      models.push(close);
      for (const lod of [1, 2]) for (const role of [0, 1, 2]) models.push(costume(lod, data, role));
      for (const style of styles.slice(1))
        for (const lod of [0, 1, 2]) models.push(costume(lod, data, -1, style));
    })
    .catch((error) => {
      if (error.name !== 'AbortError') console.warn(error.message);
    });
  const shade = new T.PlaneGeometry(0.39, 0.37);
  shade.rotateX(-Math.PI / 2);
  const matte = new T.MeshBasicMaterial({
    color: 0x352c1d,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  });
  matte.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 foot;\n' +
      s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nfoot=uv;');
    s.fragmentShader =
      'varying vec2 foot;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.03,.5,length(foot-.5));',
      );
  };
  const obj = new T.Object3D(),
    col = new T.Color();
  const flags = fieldStandards(surfaces, clockUniform, weather);
  const pennants = flags.mesh;
  const poles = new T.InstancedMesh(
    new T.CylinderGeometry(0.012, 0.016, 1.48, 5),
    new T.MeshLambertMaterial({ color: 0x533223 }),
    120,
  );
  const dustMap = document.createElement('canvas');
  dustMap.width = dustMap.height = 64;
  const brush = dustMap.getContext('2d'),
    falloff = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, 'rgba(192,145,90,0.15)');
  falloff.addColorStop(1, 'rgba(255,238,196,0)');
  brush.fillStyle = falloff;
  brush.fillRect(0, 0, 64, 64);
  const dust = new T.InstancedMesh(
    new T.PlaneGeometry(1.6, 1.4),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(dustMap),
      transparent: true,
      side: T.DoubleSide,
      opacity: 0.34,
      depthWrite: false,
    }),
    100,
  );
  for (const m of [pennants, poles, dust]) {
    m.frustumCulled = false;
    scene.add(m);
  }
  let shadows;
  function allocate(n) {
    if (!shadows || shadows.instanceMatrix.count < n) {
      if (shadows) {
        scene.remove(shadows);
        shadows.dispose();
      }
      shadows = new T.InstancedMesh(shade, matte, Math.max(n, 1600));
      shadows.frustumCulled = false;
      scene.add(shadows);
    }
    for (const [level, geometry] of models.entries()) {
      let mesh = battalions[level];
      const soldier = geometry.userData.costume !== 'resident';
      const required = soldier ? n : 160;
      if (!mesh || mesh.instanceMatrix.count < required) {
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        const size = soldier ? Math.max(n, 1600) : required;
        mesh = new T.InstancedMesh(geometry, cloth, size);
        mesh.customDepthMaterial = depth;
        for (const channel of channels)
          geometry.setAttribute(
            channel,
            new T.InstancedBufferAttribute(new Float32Array(size * 4), 4).setUsage(T.DynamicDrawUsage),
          );
        mesh.frustumCulled = false;
        mesh.receiveShadow = true;
        mesh.castShadow = !low;
        scene.add(mesh);
        battalions[level] = mesh;
      }
      mesh.count = 0;
    }
  }
  let settled = null;
  function update(state, p, f, t, clock, camera, distance, eye) {
    const cities = Object.values(state.cities);
    // Do not replace the formation with a different garrison on the
    // resolution frame. Keep the last pose while the player watches it.
    if (p?.phase === 'resolve' && p.command === order) settled = { play: p, formation: f };
    if (!p && settled) {
      const { play, formation } = settled;
      const city = state.cities[play.command.targetCityId];
      if (
        distance < 75 &&
        city?.troops === play.afterTargetTroops &&
        city.owner === play.afterTargetOwner &&
        Math.hypot(city.position.x - camera.x, city.position.y - camera.z) < 44
      ) {
        p = play;
        f = formation;
        t = 1;
      } else settled = null;
    }
    if (p && p.command !== order) settled = null;
    const moving = !!p;
    const finished = p?.phase === 'resolve';
    let arrived = 0;
    if (moving && p.command !== order) {
      order = p.command;
      const home = p.command.troops * UNIT_SIZE,
        away = p.beforeTargetTroops * UNIT_SIZE;
      rosters = [
        company(
          home,
          !f.attack ? home : p.outcome === 'captured' ? p.afterTargetTroops * UNIT_SIZE : 0,
          f.cols,
          false,
          f.attack,
        ),
      ];
      if (f.attack)
        rosters.push(company(away, p.outcome === 'held' ? p.afterTargetTroops * UNIT_SIZE : 0, f.cols, true));
      outfits = castUniforms(rosters, f.attackerSeed, f.defenderSeed);
    }
    if (!p) {
      order = null;
      rosters = [];
      outfits = [];
    }
    const stationed = cities.filter(
      (c) =>
        Math.hypot(c.position.x - camera.x, c.position.y - camera.z) < (moving ? 58 : 85) &&
        (!moving || c.id !== f.b.id || !f.attack),
    );
    const reserve = (c) => {
      if (finished && c.id === f.b.id && !f.attack) return p.beforeTargetTroops * UNIT_SIZE;
      return (
        c.troops * UNIT_SIZE - (moving && !finished && c.id === f.a.id ? p.command.troops * UNIT_SIZE : 0)
      );
    };
    const total =
      stationed.reduce((v, c) => v + reserve(c), 0) + (moving ? f.count + (f.attack ? f.guard : 0) : 0);
    allocate(total + 160);
    clockUniform.value = clock;
    const walkTime = walkClock(clock);
    const marching = moving && (!f.attack || t < 0.54 || f.entry.arriving);
    const melee = moving && f.attack && t >= 0.54 && t < 0.86;
    // Keep off-axis performers available to the shadow and river passes,
    // but avoid shading thousands of invisible high-resolution faces.
    const forward = new T.Vector3().subVectors(camera, eye).normalize();
    let n = 0;
    function place(
      x,
      y,
      z,
      angle,
      owner,
      id,
      gait = 0,
      fight = 0,
      retreat = 0,
      acting = null,
      cut = null,
      time = walkTime,
    ) {
      const range2 = (eye.x - x) ** 2 + (eye.y - y - 0.36) ** 2 + (eye.z - z) ** 2;
      const axial = (x - eye.x) * forward.x + (y + 0.31 - eye.y) * forward.y + (z - eye.z) * forward.z;
      const fringe = axial + 0.48 < Math.sqrt(range2) * 0.53;
      const level =
        !fringe && range2 < (low ? 5.6 : 7.8) ? 2 : range2 < (fringe ? 9 : low ? 40 : 160) ? 1 : 0;
      const civilian = typeof owner === 'number';
      const bodies = civilian
        ? battalions[3 + owner + (level === 2 ? 3 : 0)]
        : (battalions[uniformSlot(cut ?? wardrobe(id), level)] ??
          battalions[Math.min(level, 2, battalions.length - 1)]);
      const k = bodies.count++;
      obj.position.set(x, y, z);
      obj.rotation.set(0, angle, 0);
      obj.updateMatrix();
      bodies.setMatrixAt(k, obj.matrix);
      shadows.setMatrixAt(n++, obj.matrix);
      const dye = civilian ? dyes[(id * 7 + owner) % dyes.length] : colors[owner];
      bodies.setColorAt(k, col.setHex(dye).multiplyScalar(civilian ? 1.5 : 0.82 + (id % 9) * 0.052));
      const attributes = bodies.geometry.attributes;
      if (acting) attributes.acting.setXYZW(k, acting.advance, acting.brace, acting.recoil, acting.turn);
      else attributes.acting.setXYZW(k, 0, 0, 0, 0);
      attributes.pose.setXYZW(k, id, retreat > 0 ? -retreat : gait, fight, (id * 1.618) % 6.28);
      gaitAt(time, id, gait * (1 - retreat), 0, curves);
      if ((acting && gait === 1 && fight === 0 && retreat === 0) || (!acting && gait > 0)) {
        plantMarch(curves, time, id, PACE / WALK_CLOCK);
      }
      if (fight > 0 && acting) groundStance(curves, id, fight, acting, clock);
      if (!fringe && range2 < 457 && retreat < 0.5) patches.add(x, y, z, angle, id, curves, range2);
      // Portrait tracking frames the entire column at 24 units. Thin
      // distant emitters by identity, with no frame-to-frame random pops.
      const dustStep = low ? (range2 > 285 ? 3 : 2) : range2 > 500 ? 2 : 1;
      if (moving && !civilian && !fringe && range2 < 930 && id % dustStep === 0 && retreat < 0.5 && y < 0.07)
        particles.add(x, y, z, angle, id, time, gait, fight, acting, curves);
      attributes.strideL.setXYZW(k, curves[0], curves[1], curves[2], curves[3]);
      attributes.strideR.setXYZW(k, curves[4], curves[5], curves[6], curves[7]);
      attributes.weightShift.setXYZW(k, curves[8], curves[9], curves[10], curves[11]);
    }
    let standards = 0,
      clouds = 0;
    function standard(x, base, z, heading, owner, id) {
      obj.rotation.set(0, heading, 0);
      obj.position.set(x, base + 0.74, z);
      obj.updateMatrix();
      poles.setMatrixAt(standards, obj.matrix);
      obj.position.set(x, base + 1.16, z);
      obj.rotation.y += 0.32 * Math.sin(clock * 3 + id);
      obj.updateMatrix();
      pennants.setMatrixAt(standards, obj.matrix);
      flags.set(standards++, owner, id);
    }
    for (const c of stationed) {
      const [w, d, , , , r] = plans[c.id],
        cos = Math.cos(r),
        sin = Math.sin(r);
      const count = reserve(c);
      const muster =
        moving && (c.id === f.a.id || c.id === f.b.id) ? reserveStreet(plans[c.id], f.routeAngle) : null;
      const residentSeed = castSeed(c.id, c.id, c.owner, 0);
      for (let i = 0; i < count; i++) {
        if (intro && c.id === 'xiangyang' && i >= count - 62) {
          const post = watchPosition(i - count + 62);
          const x = c.position.x + post.x * cos + post.z * sin;
          const z = c.position.y - post.x * sin + post.z * cos;
          place(x, pavingHeight, z, r + post.turn, c.owner, i + residentSeed);
          const offset = Math.sign(post.x) * 0.14;
          if (post.standard) standard(x + offset * cos, pavingHeight, z - offset * sin, r, c.owner, i);
          if (post.lamp) lanterns.put(x - offset * cos, pavingHeight, z + offset * sin, i, clock, eye, true);
          continue;
        }
        if (i < Math.min(36, Math.floor(count * 0.14))) {
          const side = i % 2 ? 1 : -1,
            wall = plans[c.id][3] === '关' ? 2.85 : c.capitalOf ? 2.52 : 2.1;
          const u = side * (4.55 + ((Math.floor(i / 2) * 0.61 + clock * PATROL_SPEED) % (w - 6.8))),
            v = d - 0.25;
          place(
            c.position.x + u * cos + v * sin,
            wall + 0.154,
            c.position.y - u * sin + v * cos,
            r + (side * Math.PI) / 2,
            c.owner,
            i + residentSeed,
            0.71,
            0,
            0,
            null,
            null,
            walkClock(clock, PATROL_SPEED),
          );
          continue;
        }
        const soldier = i - Math.min(36, Math.floor(count * 0.14));
        const [a, b, turn] = muster ? muster() : billet(plans[c.id], soldier);
        place(
          c.position.x + a * cos + b * sin,
          Math.abs(a) > w || Math.abs(b) > d ? 0.01 : 0.206,
          c.position.y - a * sin + b * cos,
          r + turn,
          c.owner,
          i + residentSeed,
        );
      }
    }

    if (moving) {
      const { contact, cols } = f;
      for (const defend of f.attack ? [false, true] : [false]) {
        const count = defend ? f.guard : f.count;

        const owner = defend ? p.beforeTargetOwner : p.faction;

        const cast = blockingAt(rosters[defend ? 1 : 0], f.combat, count);
        for (let slot = 0; slot < cast.length; slot++) {
          const { id: i, depth: row, depart, pace } = cast[slot];
          const {
            along: offsetAlong,
            lateral,
            sideways,
            jitter,
            sway,
            acting,
          } = actorOffset(cast[slot], cols, contact, clock, defend, melee);
          const { along, blend, turn } = walkPose(f, defend, offsetAlong);
          if (f.entry.arriving && along >= f.entry.threshold) arrived++;
          const frame = columnFrame(f.a, f.b, f.length, f.routeAngle, along, blend);
          const { ux, uz, angle, offset, extent } = frame;
          const roadZ = frame.z;
          const rise = groundRise(f.spans, along);
          const columnWidth = mix(10, 2.018, step(0, 0.012, rise));
          const spread = (cols - 1) * 0.305 * 0.5;
          const lane = sideways * Math.min(1, columnWidth / Math.max(1, mix(1.86, spread + 0.08, contact)));
          let x = frame.x + uz * lane,
            z = roadZ - ux * lane;
          const inside = f.entry.arriving ? cityTurn(f.plan, along, lane) : null;
          if (inside) {
            x = f.b.position.x + ux * inside.forward + uz * inside.across;
            z = f.b.position.y + uz * inside.forward - ux * inside.across;
          }
          if (inside?.overflow) {
            const plan = plans[f.b.id];
            const block = Math.floor((Math.min(plan[0], plan[1]) - 4.8) / 0.329);
            const [a, b] = billet(plan, 60 * block + cast[slot].marchSlot);
            x = f.b.position.x + a * Math.cos(plan[5]) + b * Math.sin(plan[5]);
            z = f.b.position.y - a * Math.sin(plan[5]) + b * Math.cos(plan[5]);
          }
          const floor = rise > 0 ? 0.041 + rise : Math.abs(lane) < 2.3 ? 0.041 : 0.005;
          const base = inside?.overflow ? 0.01 : inside ? 0.205 : gateFloor(Math.abs(offset) - extent, floor);
          const motion = movementPose(f, cast[slot], defend, clock);
          const heading =
            angle +
            (motion?.turn ?? 0) +
            turn +
            (inside?.heading ?? 0) +
            (defend ? Math.PI * (1 - f.entry.turn) : 0) +
            jitter * 0.13 +
            sway * 2;
          const pressure = melee ? (0.12 + 0.88 * clamp(1 - row * 0.47)) * (1 - depart) : 0;
          const gait = inside?.overflow
            ? 0
            : marching && (!defend || f.travelTime >= f.defenderStart)
              ? (motion?.amount ?? 1) * (1 - f.entry.rest)
              : melee
                ? 0.09 + pace * 0.59
                : 0;
          place(
            x,
            base,
            z,
            heading + acting.turn,
            owner,
            i + (defend ? f.defenderSeed : f.attackerSeed),
            gait,
            pressure,
            depart,
            acting,
            outfits[defend ? 1 : 0][i],
            motion?.clock ?? walkTime,
          );
          if ((i % 24 === 3 || i % 67 === 11) && (!melee || row >= 1))
            lanterns.put(x + 0.095 * uz, base, z - 0.095 * ux, i, clock, eye);
          if (i % 74 === 15 && standards < 120 && (distance > 7 || Math.abs(lateral) < 2.3))
            standard(x, base, z, heading, owner, i);
          if (!finished && i % 13 === 0 && clouds < 100 && base < 0.079 && gait > 0.12) {
            const age = (clock * 0.64 + i * 0.037) % 1;
            obj.position.set(x + age * 0.28, base + age * 0.26, z + age * 0.154);
            obj.rotation.y = i;
            obj.updateMatrix();
            dust.setMatrixAt(clouds++, obj.matrix);
          }
        }
      }
    }
    // Townsfolk share the captured gait and local clock, never the army count.
    const troopCount = n;
    scene.userData.arrived = moving ? arrived : 0;
    if (models.length >= 9 && distance < 88)
      for (const city of cities) {
        if (Math.hypot(eye.x - city.position.x, eye.z - city.position.y) > 84) continue;
        const active = moving && (city.id === f.a.id || city.id === f.b.id);
        for (const a of streetLife(city, plans[city.id], clock, active)) {
          place(
            a.x,
            a.ground,
            a.z,
            a.heading,
            a.kind,
            a.id,
            a.step,
            -0.01 - a.gesture,
            0,
            null,
            null,
            a.speed ? walkClock(clock, a.speed) : clock,
          );
        }
      }
    scene.userData.citizenCount = n - troopCount;
    lanterns.finish(clock, camera);
    particles.finish();
    patches.finish();
    pennants.count = poles.count = standards;
    dust.material.opacity = 0.229 * (1 - weather.rain.value * 0.94);
    dust.count = clouds;
    for (const m of [poles, pennants, dust]) {
      m.visible = !!m.count;
      m.instanceMatrix.needsUpdate = true;
    }
    flags.flush();
    for (const mesh of battalions) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const channel of channels) mesh.geometry.attributes[channel].needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    scene.userData.portraitCount = styles.reduce(
      (sum, _, style) => sum + (battalions[uniformSlot(style, 2)]?.count ?? 0),
      0,
    );
    scene.userData.uniformCounts = styles.map((_, style) =>
      [0, 1, 2].reduce((sum, lod) => sum + (battalions[uniformSlot(style, lod)]?.count ?? 0), 0),
    );
    shadows.count = n;
    shadows.instanceMatrix.needsUpdate = true;
    shadows.visible = n > 0;
    return troopCount;
  }
  return {
    update,
    dispose() {
      request.abort();
      lanterns.dispose();
      depth.dispose();
      profiles.value?.dispose();
      skin.forEach((tex) => tex.dispose());
      models.forEach((m) => m.dispose());
    },
  };
}
