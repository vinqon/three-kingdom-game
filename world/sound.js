// All voices and ambience are produced locally. Action cues follow the
// same playhead as the camera; there is no independently running movie.
const TAU = 2 * Math.PI;
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function soundMix({ distance, weather, phase, paused, elapsed, inTown, visible, onBridge = false }) {
  const near = 1 / (1 + distance * 0.056);
  const battle = phase === '交战',
    travel = ['过桥', '行军', '列阵', '出城', '入城', '接管城池', '守军归城'].includes(phase);
  const audible = visible && !paused;
  return {
    level: audible ? 0.72 : 0,
    rain: weather === 'storm' ? 0.145 * (0.57 + 0.43 * near) : 0,
    current: onBridge ? 0.053 + 0.179 * near : 0,
    wind: 0.033 + 0.058 * (1 - near) + (weather === 'storm' ? 0.052 : 0),
    town: inTown && !phase ? 0.066 * (0.15 + 0.85 * near) : 0,
    tread: phase ? (battle ? 0.119 : travel ? 0.139 : 0.048) * (0.35 + 0.65 * near) : 0,
    crowd: battle ? 0.193 : travel ? 0.072 : phase ? 0.04 : 0,
    reverb: 0.136 + 0.29 * (1 - near),
    timing: Math.floor(Math.max(0, elapsed) * 4),
    beat: Math.floor(Math.max(0, elapsed) * 2),
    battle,
    near,
  };
}

export function createSoundscape() {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Context) throw Error('浏览器不支持声音');
  const ctx = new Context();
  const master = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  master.gain.value = 0;
  limiter.threshold.value = -15;
  limiter.knee.value = 12;
  limiter.ratio.value = 5;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.28;
  master.connect(limiter).connect(ctx.destination);
  const space = ctx.createConvolver(),
    room = ctx.createGain(),
    bus = ctx.createGain();
  bus.connect(master);
  bus.connect(space).connect(room).connect(master);
  const noise = random(4663);
  function buffer(duration, fill, stereo = false) {
    const b = ctx.createBuffer(stereo ? 2 : 1, Math.ceil(duration * ctx.sampleRate), ctx.sampleRate);
    for (let channel = 0; channel < b.numberOfChannels; channel++) {
      const samples = b.getChannelData(channel);
      fill(samples, ctx.sampleRate, channel);
    }
    return b;
  }
  space.buffer = buffer(
    1.74,
    (v, s) => {
      let low = 0;
      for (let i = 0; i < v.length; i++) {
        const t = i / s;
        low += 0.39 * (noise() * 2 - 1 - low);
        v[i] = t < 0.024 ? 0 : low * Math.exp(-4.17 * t);
      }
    },
    true,
  );
  const beds = {};
  function ambience(key, kind, frequency, width, seconds) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = buffer(
      seconds,
      (v, s, channel) => {
        let low = 0,
          mid = 0;
        for (let i = 0; i < v.length; i++) {
          const a = noise() * 2 - 1,
            x = i / v.length;
          low += 0.013 * (a - low);
          mid += 0.09 * (a - mid);
          const flutter = 0.68 + 0.17 * Math.cos(x * TAU * 3 + channel) + 0.15 * Math.sin(x * TAU * 7);
          v[i] =
            (key === 'current'
              ? (mid * 1.24 + a * 0.062 + low * 1.27) *
                (0.86 + 0.14 * Math.sin(x * TAU * 12 + Math.sin(x * TAU * 7)))
              : key === 'rain'
                ? a * 0.32 + mid * 0.71
                : key === 'crowd'
                  ? mid * 1.85 + low
                  : low * 3.54 + mid * 0.5) * flutter;
        }
      },
      true,
    );
    source.loop = true;
    filter.type = kind;
    filter.frequency.value = frequency;
    filter.Q.value = width;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(bus);
    source.start();
    beds[key] = { gain: gain.gain, filter };
  }
  ambience('wind', 'lowpass', 620, 0.4, 4.9);
  ambience('rain', 'highpass', 750, 0.22, 3.9);
  ambience('town', 'bandpass', 840, 0.84, 3.75);
  ambience('crowd', 'bandpass', 580, 0.77, 4.5);
  ambience('tread', 'lowpass', 215, 0.7, 2.7);

  function strike(base, duration, body, decay) {
    return buffer(duration, (v, s) => {
      let lo = 0;
      for (let i = 0; i < v.length; i++) {
        const t = i / s;
        lo += (noise() * 2 - 1 - lo) * 0.36;
        const angle = TAU * base * (t + 0.012 * (1 - Math.exp(-42 * t)));
        const tone = Math.sin(angle) + 0.32 * Math.sin(angle * 1.58) + 0.13 * Math.sin(angle * 2.09);
        v[i] = Math.min(t * 600, 1) * (body * tone * Math.exp(-decay * t) + lo * 0.66 * Math.exp(-t * 32));
      }
    });
  }
  const drum = strike(64, 1.6, 0.77, 4.2),
    tom = strike(102, 0.74, 0.56, 7),
    foot = strike(141, 0.17, 0.25, 30);
  const grit = buffer(0.26, (v, s) => {
    let m = 0;
    for (let i = 0; i < v.length; i++) {
      m += 0.32 * (noise() * 2 - 1 - m);
      v[i] = m * Math.sin((Math.PI * i) / v.length) ** 0.6 * Math.exp((-i / s) * 10.3);
    }
  });
  // Damped string with a short noisy pick transient and two coupled modes.
  const strings = new Map();
  function string(hz) {
    if (strings.has(hz)) return strings.get(hz);
    const b = buffer(3.25, (v, s) => {
      const period = Math.round(s / hz);
      const delay = Float32Array.from({ length: period }, () => noise() - 0.5);
      let prev = 0,
        edge = 0;
      for (let i = 0; i < v.length; i++) {
        const j = i % period,
          t = i / s,
          now = delay[j];
        delay[j] = 0.993 * (now * 0.57 + prev * 0.43);
        prev = now;
        edge += 0.24 * (now - edge);
        const wobble = 0.017 * Math.sin(29 * t) + 0.18 * (1 - Math.exp(-19 * t));
        const phi = t * TAU * hz + wobble;
        v[i] =
          (edge * 0.72 +
            Math.sin(phi) * 0.52 +
            0.28 * Math.sin(phi * 2.004) * Math.exp(-2 * t) +
            0.13 * Math.sin(phi * 3.03) * Math.exp(-4 * t)) *
          Math.min(t * 174, 1) *
          Math.exp(-1.52 * t);
      }
    });
    strings.set(hz, b);
    return b;
  }
  const bell = buffer(3.8, (v, s) => {
    for (let i = 0; i < v.length; i++) {
      const t = i / s;
      let sample = 0;
      for (const [pitch, amp, decay] of [
        [327, 0.58, 1.45],
        [332, 0.18, 1.66],
        [653, 0.33, 1.61],
        [914, 0.25, 2.71],
        [1752, 0.11, 4.1],
      ])
        sample += amp * Math.exp(-t * decay) * Math.sin(TAU * t * pitch);
      v[i] = sample * Math.min(1, t * 111);
    }
  });
  // A bowed fifth and a breath-driven lead. Slightly detuned harmonics
  // and independent envelopes keep the slow notes moving between cuts.
  const bow = buffer(
    5.6,
    (v, s, ch) => {
      const hz = 146.832 * (ch ? 0.9981 : 1.0018);
      for (let j = 0; j < v.length; j++) {
        const t = j / s,
          a = TAU * hz * t + 0.037 * Math.sin(t * 29.47);
        const swell = (1 - Math.exp(-t * 2.6)) * Math.exp(-t * 0.44) * Math.min(1, (5.6 - t) * 2);
        v[j] =
          swell *
          (0.43 * Math.sin(a) +
            0.28 * Math.sin(a * 0.501) +
            0.18 * Math.sin(a * 1.499 + 0.1) +
            0.12 * Math.sin(a * 2.003) +
            0.064 * Math.sin(a * 3.01) +
            0.03 * Math.sin(a * 4.99));
      }
    },
    true,
  );
  const pipe = buffer(2.17, (v, s) => {
    let breath = 0;
    for (let j = 0; j < v.length; j++) {
      const t = j / s;
      breath += 0.12 * (noise() * 2 - 1 - breath);
      const a = TAU * 440 * t + 0.24 * Math.sin(31 * t) * Math.min(1, t * 2) + 0.36 * Math.exp(-t * 30);
      const env = (1 - Math.exp(-t * 11)) * Math.exp(-t * 0.77) * Math.min(1, (2.17 - t) * 1.32);
      v[j] = env * (0.46 * Math.sin(a) + 0.104 * Math.sin(2 * a) + 0.04 * Math.sin(3 * a) + 0.043 * breath);
    }
  });
  ambience('current', 'bandpass', 995, 0.47, 3.45);
  const planks = buffer(0.26, (v, s) => {
    for (let i = 0; i < v.length; i++) {
      const t = i / s;
      v[i] =
        (0.44 * Math.sin(t * TAU * 216) + 0.24 * Math.sin(t * TAU * 336) + 0.13 * Math.sin(t * TAU * 473)) *
          Math.exp(-23 * t) +
        (noise() - 0.5) * Math.exp(-133 * t);
    }
  });
  const voices = new Set();
  function play(b, volume, rate = 1, pan = 0, delay = 0) {
    const src = ctx.createBufferSource(),
      g = ctx.createGain(),
      stereo = ctx.createStereoPanner?.();
    src.buffer = b;
    src.playbackRate.value = rate;
    g.gain.value = volume;
    src.connect(g);
    if (stereo) {
      stereo.pan.value = pan;
      g.connect(stereo).connect(bus);
    } else g.connect(bus);
    src.onended = () => {
      src.disconnect();
      g.disconnect();
      stereo?.disconnect();
      voices.delete(src);
    };
    voices.add(src);
    src.start(ctx.currentTime + delay);
  }
  function stopCues() {
    for (const v of voices) v.stop();
    voices.clear();
  }
  function smooth(param, value, seconds = 0.16) {
    param.setTargetAtTime(value, ctx.currentTime, seconds);
  }
  const score = [
    146.83, 220, 293.66, 329.63, 440, 392, 329.63, 293.66, 246.94, 220, 146.83, 196, 220, 293.66, 220, 196,
  ];
  let command = null,
    phase = '',
    beat = -1,
    tick = -1,
    last = -1,
    quiet = false,
    closed = false;
  function silence() {
    if (closed) return;
    smooth(master.gain, 0, 0.025);
    stopCues();
    command = null;
    phase = '';
    last = -1;
    beat = tick = -1;
  }
  function frame(input) {
    if (closed) return;
    const mix = soundMix(input),
      paused = !mix.level;
    if (quiet !== paused) {
      quiet = paused;
      smooth(master.gain, mix.level, 0.028);
      if (paused) stopCues();
    }
    if (paused) return;
    if (input.command !== command) {
      stopCues();
      command = input.command;
      phase = '';
      beat = tick = -1;
      last = -1;
    }
    if (
      mix.timing !== tick ||
      last < 0 ||
      input.weather !== beds.rain.mode ||
      Math.abs(input.distance - last) > 3
    ) {
      smooth(master.gain, mix.level, 0.047);
      for (const [key, bed] of Object.entries(beds)) smooth(bed.gain, mix[key], 0.21);
      beds.rain.mode = input.weather;
      smooth(room.gain, mix.reverb);
      smooth(beds.crowd.filter.frequency, 385 + mix.near * 664);
      last = input.distance;
    }
    if (phase !== input.phase) {
      phase = input.phase;
      if (phase === '出城') {
        play(drum, 0.42, 0.77);
        play(bell, 0.096, 0.5, -0.18, 0.04);
      }
      if (phase === '易帜') {
        play(string(196), 0.118, 1, -0.16);
        play(string(293.66), 0.14, 1, 0.07, 0.28);
      }
      if (phase === '交战') {
        play(drum, 0.43, 1.1);
        play(bell, 0.145, 1.48, 0.32, 0.06);
      }
      if (phase === '攻占' || phase === '守住' || phase === '抵达') {
        play(bell, 0.18, phase === '守住' ? 0.67 : 1);
        play(string(146.83), 0.24, 1, -0.15, 0.15);
      }
    }
    if (tick === mix.timing) return;
    tick = mix.timing;
    const side = 0.56 * Math.sin(tick * 2.338);
    if (command && input.elapsed > 0 && input.progress < 1) {
      const steps = random(221 + tick * 7651);
      const layers = mix.battle ? 5 : 3;
      for (let j = 0; j < layers; j++) {
        const at = ((j + steps() * 0.84) * 0.235) / layers;
        const pan = (steps() - 0.5) * 1.47;
        play(foot, mix.tread * (0.32 + steps() * 0.45), 0.56 + steps() * 0.41, pan, at);
        if (input.onBridge) play(planks, mix.tread * 0.62, 0.84 + 0.21 * steps(), pan, at + 0.011);
        else if (steps() > 0.46)
          play(grit, mix.tread * (0.18 + steps() * 0.3), 0.59 + steps() * 0.49, pan, at + 0.037);
      }
      if (mix.battle && tick % 3 !== 0)
        play(bell, 0.027 + (tick % 3) * 0.009, 2.29 + 0.65 * Math.sin(tick * 3.1), -side, 0.06);
    } else if (input.inTown && tick % 7 === 1) play(foot, 0.087, 1.4, side);
    if (input.weather === 'storm' && tick % 5 === 0) play(grit, 0.06, 2.4, -side);
    if (beat === mix.beat) return;
    beat = mix.beat;
    if (command && input.progress < 1) {
      const strong = beat % 4 === 0;
      if (beat % 6 === 0) play(bow, 0.265, [1, 0.75, 1, 1.12246, 0.75, 1][Math.floor(beat / 6) % 6], 0.09);
      if (beat % 6 === 2) play(bow, 0.132, 1.5, -0.29);
      if (beat % 3 === 0 || beat % 8 === 5)
        play(string(score[(Math.floor(beat / 2) + 1) % 16]), 0.177, 1, side);
      if ([1, 4, 7, 12, 15, 28, 31, 34].includes(beat))
        play(
          pipe,
          0.127,
          [1, 0.8909, 0.74915, 0.6674, 0.8909, 1.12246, 1, 0.6674][
            [1, 4, 7, 12, 15, 28, 31, 34].indexOf(beat)
          ],
          0.25,
        );

      if (strong || mix.battle || beat % 4 === 2)
        play(strong ? drum : tom, strong ? 0.31 : 0.16, strong ? 0.98 : 1.11, side * 0.32);
      if (mix.battle && beat % 4 === 3) play(tom, 0.11, 0.83, -0.23, 0.205);
      if (beat % 4 === 1) play(string(score[(beat * 3) % score.length]), 0.116, 0.5, -side);
    } else if (!command) {
      if (beat % 4 === 0 || beat % 16 === 7)
        play(
          string(score[(Math.floor(beat / 4) + (input.weather === 'moon' ? 4 : 0)) % 16]),
          0.18,
          beat % 8 === 0 ? 0.5 : 1,
          side * 0.55,
        );
      if (beat % 24 === 4) play(bell, 0.057, 1.5, -0.36);
      if (beat % 8 === 0) play(bow, 0.154, beat % 16 === 0 ? 1 : 0.75, -0.2);
      if (beat % 7 === 3) play(pipe, 0.103, score[(beat + 2) % 16] / 440, 0.36);
    }
  }
  const visibility = () => {
    if (document.hidden) {
      silence();
      quiet = true;
    }
  };
  document.addEventListener('visibilitychange', visibility);
  return {
    resume: () => ctx.resume(),
    frame,
    silence,
    close() {
      if (closed) return;
      silence();
      closed = true;
      document.removeEventListener('visibilitychange', visibility);
      setTimeout(() => ctx.close().catch(() => {}), 100);
    },
  };
}
