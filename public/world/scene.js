import { placeBadges } from './badges.js';
import { sunlight } from './sun.js';
import { marchDepth } from './ensemble.js';
import { sightLines } from './sight.js';
import {
  MIN_EYE,
  MAX_PITCH,
  MIN_PITCH,
  constrainDistance,
  mapDrag,
  rotates,
  terrainPick,
  wheelStep,
  nearPlane,
} from './navigation.js';
import { entryShot, departureShot } from './arrival.js';
import { landmarkView } from './sites.js';
import { groundRise, bridgeShot } from './crossings.js';
import { verge } from './verge.js';
import { forecourt, openingShot } from './forecourt.js';
import { streetCamera, townTour, TOUR_SECONDS } from './streets.js';
import { createWeather } from './weather.js';
import { airField, highSky, valleyAir } from './air.js';
import { cinemaLens } from './lens.js';
import { surfaces } from './materials.js';
import * as T from '../vendor/three/three.module.min.js';
import { landscape, clamp, mix } from './land.js';
import { cityscape, plans } from './cities.js';
import { army, formations } from './army.js';

export function createWorld(canvas, initial, intro = false) {
  const cities = Object.values(initial.state.cities);
  const low = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.2 : 1.65));
  renderer.shadowMap.enabled = !low || !intro;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.06, 4600);
  const clearance = (scene.userData.sight = sightLines());
  scene.background = new T.Color(0xe1dfc7);
  scene.fog = new T.FogExp2(0x9a9fa4, 0.0022);

  const lens = cinemaLens(renderer, low);
  const air = airField();
  const uniforms = {
    blue: { value: 0 },
    rain: { value: 0 },
    air: { value: air },
    breeze: { value: 0 },
    lightVector: { value: new T.Vector3(0.062, 0.231, -1).normalize() },
  };
  const finishes = surfaces(uniforms);
  uniforms.skyMap = { value: finishes.load('qwantani_sunset_puresky') };
  const sky = highSky(scene, uniforms, low);
  valleyAir(scene, cities, plans, uniforms, low);
  const sun = new T.DirectionalLight(0xffd09b, 3.32);
  sun.castShadow = !low;
  sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
  const frameSun = sunlight(sun, uniforms.lightVector.value, low, intro);
  sun.shadow.bias = -0.00032;
  sun.shadow.normalBias = 0.025;
  Object.assign(sun.shadow.camera, { left: -53, right: 53, bottom: -53, top: 53, near: 1, far: 340 });
  sun.shadow.camera.updateProjectionMatrix();
  const hemi = new T.HemisphereLight(0xd2e1fc, 0xb08a69, 1.16);
  scene.add(sun, sun.target, hemi);

  // Broad sky bounce keeps the shaded side of faces and eaves readable.
  const fill = new T.DirectionalLight(0xdbe6ff, 0.74);
  fill.position.set(-39, 29, 58);
  scene.add(fill);
  const bounce = new T.DirectionalLight(0xffe8d6, 0);
  scene.add(bounce, bounce.target);
  const weather = createWeather(scene, uniforms, low, cities, plans, sun, hemi, fill);
  const land = landscape(scene, cities, low, finishes, uniforms, plans, intro);
  const court = intro
    ? forecourt(scene, initial.state.cities.xiangyang, plans.xiangyang[5], finishes, uniforms, land.mirror)
    : null;
  const updateVerge = intro ? null : verge(scene, uniforms, low);
  const updateCity = cityscape(scene, cities, low, finishes, uniforms);
  const troops = army(scene, low, uniforms, finishes, intro),
    birds = soaringBirds(scene);
  const ring = new T.Mesh(
    new T.RingGeometry(26, 26.72, 80),
    new T.MeshBasicMaterial({ color: 0xffd271, side: T.DoubleSide, transparent: true, opacity: 0.89 }),
  );
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  let props = initial,
    w = 0,
    h = 0,
    raf,
    last = performance.now(),
    time = 0,
    lastPlay = null,
    follow = false,
    hide = false;
  const focus = new T.Vector3(500, 0, 360),
    eye = new T.Vector3(),
    project = new T.Vector3();
  let yaw = 0,
    pitch = 1.12,
    dist = 1050,
    mode = 'overview',
    auto = true;
  const region = canvas.parentElement;
  const labels = new Map([...region.querySelectorAll('[data-city]')].map((n) => [n.dataset.city, n]));
  let status,
    bar,
    eta,
    wheel = null;
  function overview() {
    wheel = null;
    mode = 'overview';
    follow = false;
    auto = true;
    focus.set(505, 0, 365);
    yaw = 0;
    pitch = 1.18;
    dist = Math.max(870, 1210 / camera.aspect);
  }
  function focusCity(id, street = false) {
    wheel = null;
    mode = 'city';
    follow = false;
    auto = false;
    const {
      position: { x, y },
    } = props.state.cities[id];
    if (street) {
      const shot = streetCamera(props.state.cities[id], plans[id]);
      focus.set(shot.x, shot.y, shot.z);
      yaw = shot.yaw;
      pitch = shot.pitch;
      dist = shot.distance;
    } else {
      focus.set(x, 2, y);
      yaw = plans[id][5] + 0.52;
      pitch = 0.61;
      dist = camera.aspect < 0.9 ? 87 : 64;
    }
  }
  let savedView = null,
    tourTime = 0;
  function command(id) {
    wheel = null;
    if (id === 'next' && !follow && props.playback) command('follow');
    if (id === 'tour') {
      savedView = { at: focus.clone(), yaw, pitch, dist, mode, auto };
      tourTime = 0;
      mode = 'tour';
      follow = auto = false;
    }
    if (id === 'leave-tour' && savedView) {
      if (mode === 'tour') {
        focus.copy(savedView.at);
        ({ yaw, pitch, dist, mode, auto } = savedView);
        if (auto) overview();
        else if (mode === 'landmark') command('landmark');
      }
      savedView = null;
      delete canvas.dataset.shot;
    }
    if (id === 'landmark' && props.selectedCityId) {
      const c = props.state.cities[props.selectedCityId];
      const shot = landmarkView(c, plans[c.id], camera.aspect);
      focus.set(shot.x, shot.y, shot.z);
      mode = 'landmark';
      follow = auto = false;
      yaw = shot.yaw;
      pitch = shot.pitch;
      dist = shot.distance;
    }
    if (props.playback && ['overview', 'city', 'street', 'landmark'].includes(id))
      props.clock.current.director = false;
    if (id === 'overview') overview();
    if (id === 'city' || id === 'street') {
      const action = props.playback?.command;
      const city = action
        ? id === 'city'
          ? action.originCityId
          : action.targetCityId
        : props.selectedCityId;
      if (city) focusCity(city, !action && id === 'street');
    }
    if (id === 'follow' || id === 'close' || id === 'director') {
      follow = true;
      mode = id;
      props.clock.current.director = id === 'director';
      auto = false;
    }
    if (id === 'labels') {
      hide = !hide;
      region.classList.toggle('labels-off', hide);
    }
    if (id === 'in' || id === 'out') zoom(id === 'in' ? 0.65 : 1.5);
  }
  function resize() {
    wheel = null;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (auto) overview();
    else if (mode === 'landmark') command('landmark');
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const pointers = new Map(),
    keys = new Set(),
    listeners = [];
  function on(el, event, cb, opts) {
    el.addEventListener(event, cb, opts);
    listeners.push(() => el.removeEventListener(event, cb, opts));
  }
  function manual() {
    wheel = null;
    if (savedView) canvas.dataset.shot = '自由';
    if (props.playback) props.clock.current.director = false;
    mode = 'free';
    follow = false;
    auto = false;
  }
  function pan(dx, dz) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    focus.x = clamp(focus.x + dx * c + dz * s, -115, 1115);
    focus.z = clamp(focus.z + dz * c - dx * s, -105, 850);
  }
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const cursor = new T.Vector2(),
    firstHit = new T.Vector3(),
    lastHit = new T.Vector3();
  function groundPoint(x, y, out, planeHeight = focus.y) {
    const rect = canvas.getBoundingClientRect();
    cursor.set((2 * (x - rect.left)) / w - 1, 1 - (2 * (y - rect.top)) / h);
    ray.setFromCamera(cursor, camera);
    ground.constant = -planeHeight;
    if (ray.ray.direction.y > -0.16) return false;
    return !!ray.ray.intersectPlane(ground, out) && out.distanceTo(camera.position) < dist * 2.7;
  }
  function pickGround(x, y) {
    if (!groundPoint(x, y, firstHit)) return null;
    const at = terrainPick(ray.ray.origin, ray.ray.direction, land.height, dist * 2.7);
    return at === null ? firstHit : ray.ray.at(at, firstHit);
  }
  function slide(dx, dz) {
    focus.x = clamp(focus.x + dx, -115, 1115);
    focus.z = clamp(focus.z + dz, -105, 850);
  }
  function zoom(factor, x, y) {
    const next = constrainDistance(dist * factor, camera.aspect);
    if (x !== undefined && groundPoint(x, y, firstHit)) {
      const amount = 1 - next / dist;
      slide((firstHit.x - focus.x) * amount, (firstHit.z - focus.z) * amount);
    }
    manual();
    dist = next;
  }
  let dragged = 0,
    suppressClick = false;
  const isMap = (e) => e.target === canvas || !!e.target.closest?.('[data-city]');
  on(region, 'contextmenu', (e) => {
    if (isMap(e)) e.preventDefault();
  });
  on(
    region,
    'wheel',
    (e) => {
      if (!isMap(e) || intro) return;
      e.preventDefault();
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      if (!pixels || !Number.isFinite(pixels)) return;
      const factor = Math.exp(clamp(pixels, -168, 168) * 0.00228);
      const target = constrainDistance((wheel?.target ?? dist) * factor, camera.aspect);
      const anchor = pickGround(e.clientX, e.clientY)?.clone();
      manual();
      wheel = { target, anchor };
    },
    { passive: false },
  );
  on(region, 'pointerdown', (e) => {
    if (!isMap(e) || intro) return;
    wheel = null;
    const label = e.target.closest?.('[data-city]');
    if (!label) canvas.focus({ preventScroll: true });
    (label || canvas).setPointerCapture(e.pointerId);
    if (!pointers.size) {
      dragged = 0;
      suppressClick = false;
    }
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      plane: pickGround(e.clientX, e.clientY)?.y ?? focus.y,
      startX: e.clientX,
      startY: e.clientY,
      label,
      modified: e.ctrlKey || e.button !== 0,
    });
    if (pointers.size > 1) for (const pointer of pointers.values()) pointer.modified = true;
  });
  on(region, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    dragged = Math.max(dragged, Math.hypot(e.clientX - p.startX, e.clientY - p.startY));
    if (dragged <= 3) return;
    manual();
    suppressClick = true;
    const q = [...pointers.values()].find((v) => v !== p);
    if (q) {
      const a = p.x - q.x,
        b = p.y - q.y;
      zoom(Math.hypot(a, b) / Math.max(1, Math.hypot(a + dx, b + dy)), (p.x + q.x) * 0.5, (p.y + q.y) * 0.5);
      yaw += Math.atan2(a * dy - b * dx, a * (a + dx) + b * (b + dy));
      pitch = clamp(pitch + dy * 0.004, MIN_PITCH, MAX_PITCH);
    } else if (rotates(e, keys.has('control'))) {
      p.modified = true;
      yaw -= dx * 0.005;
      pitch = clamp(pitch + dy * 0.005, MIN_PITCH, MAX_PITCH);
    } else if (
      groundPoint(p.x, p.y, firstHit, p.plane) &&
      groundPoint(e.clientX, e.clientY, lastHit, p.plane)
    ) {
      slide(firstHit.x - lastHit.x, firstHit.z - lastHit.z);
    } else pan(...mapDrag(dx, dy, h, dist, pitch));
    p.x = e.clientX;
    p.y = e.clientY;
  });
  on(region, 'lostpointercapture', (e) => pointers.delete(e.pointerId));
  on(region, 'pointercancel', (e) => pointers.delete(e.pointerId));
  on(
    region,
    'click',
    (e) => {
      if (isMap(e) && e.detail && suppressClick) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  on(region, 'pointerup', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    suppressClick ||= p.modified || dragged > 3;
    if (
      suppressClick ||
      p.label ||
      props.interactionLocked ||
      intro ||
      savedView ||
      region.classList.contains('immersive')
    )
      return;
    const rect = canvas.getBoundingClientRect();
    cursor.set((2 * (e.clientX - rect.left)) / w - 1, 1 - (2 * (e.clientY - rect.top)) / h);
    ray.setFromCamera(cursor, camera);
    ground.constant = 0;
    const point = ray.ray.intersectPlane(ground, firstHit);
    const city = point && cities.find((c) => Math.hypot(c.position.x - point.x, c.position.y - point.z) < 25);
    if (city) props.onSelectCity(city.id);
    else if (props.lockToLegalTargets) props.onCancelCommand?.();
  });
  on(window, 'keydown', (e) => {
    if (e.key === 'Control' && !intro) {
      keys.add('control');
      region.classList.add('orbit-ready');
    }
    if (intro || e.altKey || e.metaKey || e.ctrlKey || e.target.matches('input,textarea,select')) return;
    const k = e.key.toLowerCase();
    if (k === 'home') {
      command('overview');
      e.preventDefault();
    }
    if (['w', 's', 'a', 'd', 'q', 'e'].includes(k)) {
      manual();
      keys.add(k);
    }
  });
  on(window, 'keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    if (e.key === 'Control') region.classList.remove('orbit-ready');
  });
  on(window, 'blur', () => {
    keys.clear();
    pointers.clear();
    region.classList.remove('orbit-ready');
    wheel = null;
  });
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (!w || !h || document.hidden) return;
    const dt = Math.min(0.1, (now - last) * 0.001);
    last = now;
    const { state, playback: p, selectedCityId: id, clock, activeRoute, legalTargetIds = [] } = props;
    const t = p ? (p.phase === 'resolve' ? 1 : clock.current.progress) : 0;
    if ((!p || !clock.current.paused) && (!props.reducedMotion || mode === 'tour')) time += dt;
    if (p && p.command !== lastPlay) {
      if (savedView) props.onTourEnd?.();
      wheel = null;
      lastPlay = p.command;
      follow = !props.reducedMotion;
      mode = follow ? 'director' : mode;
      auto = false;
    }
    if (!p && lastPlay) {
      lastPlay = null;
      if (follow) overview();
    }
    const f = formations(state, p, t);
    if (intro) {
      const c = state.cities.xiangyang;
      const shot = openingShot(camera.aspect, time);
      const r = plans.xiangyang[5];
      pitch = shot.pitch;
      dist = shot.distance;
      yaw = r + shot.angle;
      focus.set(
        c.position.x + shot.x * Math.cos(r) + shot.z * Math.sin(r) - dist * Math.sin(yaw) * Math.cos(pitch),
        shot.height - dist * Math.sin(pitch),
        c.position.y - shot.x * Math.sin(r) + shot.z * Math.cos(r) - dist * Math.cos(yaw) * Math.cos(pitch),
      );
    } else if (mode === 'tour' && id) {
      tourTime += dt;
      const shot = townTour(state.cities[id], plans[id], tourTime, camera.aspect);
      focus.set(shot.x, shot.y, shot.z);
      yaw = shot.yaw;
      pitch = shot.pitch;
      dist = shot.distance;
      canvas.dataset.shot = shot.name;
      if (tourTime >= TOUR_SECONDS) props.onTourEnd?.();
    } else if (follow && f) {
      const shot = trackingShot(f, t, mode, camera.aspect);
      focus.set(
        f.x + f.ux * shot.forward + f.uz * shot.side,
        shot.y,
        f.z + f.uz * shot.forward - f.ux * shot.side,
      );
      yaw = f.angle + shot.turn;
      dist = shot.distance;
      pitch = clearance.elevation(
        focus,
        yaw,
        dist,
        shot.pitch,
        f.travelTime > 5.8 && !f.entry.arriving
          ? Math.min(8.2, 1.28 + 0.52 * marchDepth(Math.max(0, f.count - 1)))
          : 0.56,
      );
    }
    if (wheel && mode === 'free') {
      const { target, anchor } = wheel;
      const next = props.reducedMotion ? target : wheelStep(dist, target, dt);
      if (anchor) {
        const amount = 1 - next / dist;
        slide((anchor.x - focus.x) * amount, (anchor.z - focus.z) * amount);
        focus.y = clamp(focus.y + (anchor.y - focus.y) * amount, 0, 950);
      }
      dist = next;
      if (dist === target) wheel = null;
    }
    if (keys.size > Number(keys.has('control')) && !intro) {
      const step = Math.max(3, dist * 0.67) * dt;
      pan(axis('d', 'a') * step, axis('s', 'w') * step);
      focus.y = clamp(focus.y + axis('e', 'q') * step, 0, 950);
    }
    if (!intro && mode !== 'tour' && mode !== 'city') dist = constrainDistance(dist, camera.aspect);
    eye.set(
      focus.x + dist * Math.sin(yaw) * Math.cos(pitch),
      focus.y + dist * Math.sin(pitch),
      focus.z + dist * Math.cos(yaw) * Math.cos(pitch),
    );
    const groundHeight = Math.max(0, land.height(eye.x, eye.z));
    eye.y = Math.max(
      eye.y,
      groundHeight + (intro ? 0.32 : mode === 'tour' || mode === 'city' ? 0.64 : MIN_EYE),
    );
    canvas.dataset.camera = [focus.x, focus.y, focus.z, yaw, pitch, dist, eye.y]
      .map((v) => v.toFixed(4))
      .join(',');
    camera.position.copy(eye);
    // At the terrain clearance limit keep rotating the lens even though
    // its body cannot descend. Avoid the dead band below the horizon.
    if (mode === 'free' && !intro) {
      camera.lookAt(focus.x, eye.y - dist * Math.sin(pitch), focus.z);
    } else camera.lookAt(focus);
    camera.near = nearPlane(dist, eye.y - groundHeight);
    camera.far = Math.max(4000, dist * 1.93 + 1550);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    uniforms.breeze.value =
      props.reducedMotion && mode !== 'tour' ? 0 : p ? clock.current.elapsed * 0.001 : time;
    sky.position.copy(eye);
    weather(props.weather ?? 'dusk', uniforms.breeze.value, dist, focus, yaw, props.reducedMotion);
    const byCourt = mode === 'landmark' || (mode === 'tour' && canvas.dataset.shot === '地标');
    const closeWeight = byCourt ? 0.58 : 1 - T.MathUtils.smoothstep(dist, 0.25, 1.95);
    bounce.color.setHex(0xffe8d6);
    bounce.intensity = closeWeight * (0.66 - 0.15 * uniforms.blue.value);
    bounce.position.copy(eye);
    bounce.position.x += Math.cos(yaw) * dist * 0.59;
    bounce.position.z -= Math.sin(yaw) * dist * 0.59;
    bounce.position.y += dist * 0.25;
    bounce.target.position.copy(focus);
    frameSun(focus, dist);
    land.detail(focus, dist);
    updateVerge?.(f, dist);
    updateCity(state, p, uniforms.breeze.value, t, eye, f);
    birds(focus, uniforms.breeze.value, dist);
    const n = troops.update(state, p, f, t, uniforms.breeze.value, focus, dist, eye);
    if (f) {
      canvas.dataset.arrived = String(scene.userData.arrived);
      canvas.dataset.distanceAlong = String(f.front);
      canvas.dataset.leader = JSON.stringify([f.x, f.z]);
      canvas.dataset.stage = f.phase;
      canvas.dataset.speed = String(clock.current.speed || 1);
      canvas.dataset.playhead = String(f.travelTime);
      canvas.dataset.continuous = String(!clock.current.director);
    } else if (canvas.dataset.stage) {
      for (const key of ['arrived', 'distanceAlong', 'leader', 'stage', 'speed', 'playhead', 'continuous'])
        delete canvas.dataset[key];
    }
    const phase = f
      ? t === 1
        ? p.outcome === 'captured'
          ? '攻占'
          : p.outcome === 'held'
            ? '守住'
            : '抵达'
        : f.phase
      : '';
    props.sound?.frame({
      command: p?.command ?? null,
      progress: t,
      phase,
      distance: dist,
      paused: !!p && clock.current.paused,
      weather: props.weather,
      elapsed: p ? clock.current.elapsed * 0.001 : time,
      inTown: scene.userData.citizenCount > 0,
      onBridge: phase === '过桥' && Math.hypot(focus.x - f.x, focus.z - f.z) < 27,
      visible: !document.hidden,
    });
    canvas.dataset.ground = String(scene.userData.groundClumps);
    canvas.dataset.footfalls = String(scene.userData.steps ?? 0);
    canvas.dataset.instances = String(n);
    canvas.dataset.residents = String(scene.userData.citizenCount);
    canvas.dataset.portraits = String(scene.userData.portraitCount);
    canvas.dataset.uniforms = scene.userData.uniformCounts.join(',');
    ring.visible = dist > 82 && !p && !intro;
    if (id) ring.position.set(state.cities[id].position.x, 0.42, state.cities[id].position.y);
    for (const { a, b, road, line } of land.roads) {
      const relevant = activeRoute || (p && [p.command.originCityId, p.command.targetCityId]);
      const active = relevant?.includes(a.id) && relevant.includes(b.id);
      const legal =
        (a.id === id && legalTargetIds.includes(b.id)) || (b.id === id && legalTargetIds.includes(a.id));
      road.material.color.setHex((active || legal) && dist > 75 ? 0xffcc53 : 0xb79662);
      line.visible = dist > 135;
      line.material.color.setHex(active || legal ? 0xfff884 : 0xffe2aa);
    }
    if (!intro) {
      const placed = [];
      for (const [key, el] of labels) {
        const c = state.cities[key];
        project.set(c.position.x, dist > 210 ? 12 : 10, c.position.y).project(camera);
        const visible =
          project.z < 1 &&
          project.z > -1 &&
          Math.abs(project.x) < 1.05 &&
          Math.abs(project.y) < 1.04 &&
          dist > 38 &&
          (dist > 164 ||
            pitch > 0.41 ||
            Math.hypot(c.position.x - focus.x, c.position.y - focus.z) < dist * 1.18) &&
          (!p || dist > 150);
        el.hidden = !visible;
        if (visible) placed.push({ el, x: (1 + project.x) * w * 0.5, y: (1 - project.y) * h * 0.5 });
      }
      if (!hide && !region.classList.contains('immersive')) placeBadges(region, placed, w, h);
      if (f && status) {
        const arrived = f.entry.arriving;
        const visible = arrived ? f.plan.survivors : f.count;
        const passed = scene.userData.arrived;
        const info =
          arrived && t < 1 && passed < visible ? '已入城 ' + passed + '/' + visible + ' 人' : visible + ' 人';
        const message = phase + '  ·  ' + info + (f.attack && !arrived ? ' / 守军 ' + f.guard + ' 人' : '');
        if (status.textContent !== message) status.textContent = message;
        if (eta && clock.current.director === false) {
          const left = Math.ceil(Math.max(0, f.plan.end - f.travelTime) / (clock.current.speed || 1));
          const text = left >= 60 ? Math.floor(left / 60) + ' 分 ' + (left % 60) + ' 秒' : left + ' 秒';
          if (eta.textContent !== text) eta.textContent = text;
        }
        bar.style.transform = 'scaleX(' + t + ')';
      }
    }
    const view = mode === 'tour' ? canvas.dataset.shot : mode;
    if (region.dataset.view !== view) region.dataset.view = view;
    const lensStop = intro ? 1.65 : dist < 12 ? 2.5 : dist < 76 ? 1.4 : 0;
    const subject = intro ? dist - 2 : dist;
    land.reflection(renderer, camera, dist, uniforms.breeze.value, court);
    lens.draw(
      scene,
      camera,
      dist,
      lensStop,
      subject,
      time,
      uniforms.blue.value,
      uniforms.rain.value,
      sun,
      uniforms,
    );
  }
  raf = requestAnimationFrame(tick);
  return {
    update(next) {
      const change = next.selectedCityId !== props.selectedCityId;
      props = next;
      if (change && mode === 'landmark' && props.selectedCityId && !props.playback) command('landmark');
      status = region.querySelector('[data-battle-status]');
      bar = region.querySelector('[data-progress]');
      eta = region.querySelector('[data-remaining]');
    },
    command,
    isTap: () => !suppressClick && dragged <= 3,
    focusCity,
    dispose() {
      props.sound?.silence();
      cancelAnimationFrame(raf);
      observer.disconnect();
      listeners.forEach((fn) => fn());
      troops.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      finishes.dispose();
      sun.shadow.dispose();
      land.dispose();
      air.dispose();
      lens.dispose();
      renderer.dispose();
    },
  };
}

function soaringBirds(scene) {
  const wing = new T.BufferGeometry();
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0, 0.64, 0.07, 0.17, 0.38, 0, -0.05, 0, 0, 0, 0.38, 0, -0.05, 0, 0, -0.17],
      3,
    ),
  );
  const flock = new T.InstancedMesh(
    wing,
    new T.MeshBasicMaterial({ color: 0x292a27, side: T.DoubleSide }),
    22,
  );
  const obj = new T.Object3D();
  flock.frustumCulled = false;
  scene.add(flock);
  return (focus, time, dist) => {
    flock.visible = dist < 140;
    for (let i = 0; i < 11; i++) {
      const angle = time * 0.049 + i * 0.043;
      obj.position.set(
        442 + 54 * Math.sin(angle) + (i % 4) * 4.2,
        16 + Math.sin(i * 12) * 1.38 + Math.cos(2 * angle) * 2,
        294 + Math.cos(i * 7) * 5.5,
      );
      for (let j = 0; j < 2; j++) {
        obj.rotation.set(
          0.14,
          Math.PI * 0.66 + j * Math.PI,
          0.16 + 0.49 * Math.sin(time * 4 + i * 9) * Math.sin(time * 0.81 + i),
        );
        obj.scale.set(1, 1, j === 1 ? -1 : 1);
        obj.updateMatrix();
        flock.setMatrixAt(i * 2 + j, obj.matrix);
      }
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}

// Distances are in map units; angles and offsets are relative to the column.
// The director uses a high establishing shot, a tracking pass, a side-on
// view of contact and a wide arrival. Manual orbit cancels tracking instantly.
export function trackingShot(f, t, mode, aspect) {
  const portrait = aspect < 0.86;
  const directed = mode === 'director';
  const leaving = directed && departureShot(f, t, portrait);
  if (leaving) return leaving;
  const shot = directed && bridgeShot(f, t, portrait);
  if (shot) return shot;
  const arrival = directed && entryShot(f, portrait);
  if (arrival) return arrival;
  const battle = f.attack && t >= 0.54 && t < 0.86;
  const flank = (f.cols - 1) * 0.305 * 0.5;
  if (battle && (mode === 'close' || directed)) {
    const slide = clamp((t - 0.54) / 0.32);
    const wide = portrait ? 28.4 * Math.max(1, 0.465 / aspect) : 11.8;
    return {
      side: flank * (portrait ? 0.09 : 0.28),
      forward: portrait ? -0.61 : 0.15,
      y: 0.56,
      turn: portrait ? 2.49 - 0.41 * slide : Math.PI * 0.5 + 0.344 - 0.58 * slide,
      pitch: (portrait ? 0.71 : 0.38) + (portrait ? 0.05 : 0.15) * Math.sin(slide * Math.PI),
      distance: wide + flank * 0.71,
    };
  }
  const halfDepth = Math.min(10.4, marchDepth(Math.max(0, f.count - 1)) * 0.5);
  const narrow = Math.max(1, 0.475 / aspect);
  if (mode === 'close' || mode === 'follow') {
    const returning = f.entry.returning && f.entry.arriving;
    const depth = returning ? Math.min(10.4, marchDepth(Math.max(0, f.guard - 1)) * 0.5) : halfDepth;
    // Keep the lens over the open avenue when leaving through a gate.
    // Ease back to the usual flank once the rear ranks clear the wall.
    const road = T.MathUtils.smoothstep(f.front - f.departure.extent - depth, 3.8, 17.6);
    const gate = f.entry.arriving ? 0 : 1 - road;
    const sideAngle = portrait ? 0.208 : 0.49;
    return {
      side: 0,
      forward: returning ? depth : -depth,
      y: 0.53 + groundRise(f.spans, f.front),
      turn: mode === 'close' ? 1.27 : Math.PI - mix(sideAngle, 0.077, gate),
      pitch: mix(portrait ? 0.556 : 0.47, mode === 'close' ? 1.073 : 0.868, gate),
      distance: portrait
        ? (mode === 'close' ? Math.max(20, 5.76 * depth + 4) : Math.max(19, 13.4 + 1.77 * depth)) * narrow
        : Math.max(14, depth * 1.64 + 3),
    };
  }
  const ratio = clamp(f.travelTime / f.plan.march);
  const first = f.plan.clips.find((c) => c.name === '沿途');
  if (first && f.travelTime >= first.from && f.travelTime <= first.to) {
    const slide = (f.travelTime - first.from) / (first.to - first.from);
    return {
      forward: -halfDepth * (portrait ? 1 : 0.86),
      side: 0,
      y: 0.735,
      turn: portrait ? Math.PI - 0.228 - 0.065 * slide : 1.77 + 0.099 * slide,
      pitch: portrait ? 0.545 : 0.49,
      distance: portrait
        ? Math.max(19, 14.52 + halfDepth * 1.82) * narrow
        : Math.max(15, halfDepth * 1.67 + 4),
    };
  }
  if ((t < 0.54 && ratio < 0.93) || (!f.attack && !f.entry.arriving)) {
    return {
      forward: -4.7,
      side: 0,
      y: 0.8,
      turn: 2.31 - 0.54 * ratio,
      pitch: 0.64,
      distance: portrait ? 29 : 19,
    };
  }
  return {
    forward: -0.21,
    side: 0,
    y: 1.13,
    turn: Math.PI + 0.76,
    pitch: 0.68,
    distance: portrait ? 38 : 26,
  };
}
