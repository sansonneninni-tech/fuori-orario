let ctx, master, echo, noise, radio, pan;
export function audio(on) {
  if (!ctx && on) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
    echo = ctx.createConvolver();
    let impulse = ctx.createBuffer(2, ctx.sampleRate * 1.35, ctx.sampleRate);
    for (let channel of [0, 1]) {
      let ar = impulse.getChannelData(channel);
      for (let i = 0; i < ar.length; i++)
        ar[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ar.length, 3);
    }
    echo.buffer = impulse;
    let wet = ctx.createGain();
    wet.gain.value = 0.28;
    echo.connect(wet).connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    let ar = noise.getChannelData(0);
    for (let i = 0; i < ar.length; i++) ar[i] = Math.random() * 2 - 1;
    for (let f of [49.94, 50.2, 100, 148.8, 201]) {
      let o = ctx.createOscillator(),
        v = ctx.createGain();
      o.frequency.value = f;
      v.gain.value = f < 51 ? 0.033 : 0.009;
      o.connect(v).connect(master);
      o.start();
    }
    function hiss(freq, vol) {
      let b = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        v = ctx.createGain();
      b.buffer = noise;
      b.loop = true;
      filter.frequency.value = freq;
      v.gain.value = vol;
      b.connect(filter).connect(v);
      b.start();
      return v;
    }
    hiss(342, 0.145).connect(master);
    radio = hiss(2400, 0);
    pan = ctx.createStereoPanner();
    radio.connect(pan).connect(master);
  }
  if (ctx) on ? ctx.resume() : ctx.suspend();
}
function sound(freq, dur, volume, delay = 0, p = 0, filter = 0) {
  if (!ctx) return;
  let now = ctx.currentTime + delay,
    src = freq ? ctx.createOscillator() : ctx.createBufferSource(),
    v = ctx.createGain(),
    st = ctx.createStereoPanner();
  st.pan.value = p;
  if (freq) {
    src.frequency.value = freq;
    src.connect(v);
  } else {
    src.buffer = noise;
    let low = ctx.createBiquadFilter();
    low.frequency.value = filter;
    src.connect(low).connect(v);
  }
  v.gain.setValueAtTime(0.0001, now);
  v.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.014, dur / 4));
  v.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  v.connect(st);
  st.connect(master);
  st.connect(echo);
  src.start(now);
  src.stop(now + dur + 0.01);
}
export function step(s) {
  sound(0, 0.29, 0.26, 0, s * 0.14, 374);
  sound(72, 0.145, 0.081);
  sound(0, 0.16, 0.046, 0.09, s * 0.18, 1700);
}
export function click() {
  sound(0, 0.07, 0.51, 0, 0, 6000);
  sound(0, 0.106, 0.57, 0.086, 0, 3200);
  sound(143, 0.143, 0.24, 0.082);
  sound(0, 0.5, 0.13, 0.27, 0, 1100);
}
export function memory(n) {
  for (let [i, f] of [146.8, 220, 293.3, 311.13].entries())
    sound(f / (n == 3 ? 2 : 1), 3.7, 0.068, i * 0.29, i * 0.4 - 0.6);
}
let next = 0;
export function spatial(t, stage, p, d) {
  if (!ctx) return;
  let a = 1 / (1 + 0.24 * d);
  radio.gain.setTargetAtTime(
    stage == 1 ? 0.162 * a : 0.001,
    ctx.currentTime,
    0.12,
  );
  pan.pan.setTargetAtTime(p, ctx.currentTime, 0.08);
  if (t < next) return;
  next = t + (stage === 2 ? 3.7 : 5.4);
  if (stage === 2) {
    for (let i = 0; i < 12; i++) {
      let start = i * 0.062 + (i > 5 ? 0.22 : 0);
      sound(917, 0.147, 0.21 * a, start, p);
      sound(1253, 0.113, 0.11 * a, start, p);
    }
  } else if (stage === 3) {
    for (let i = 0; i < 3; i++) {
      sound(87, 0.35, 0.32 * a, i * 0.34, p);
      sound(0, 0.16, 0.61 * a, i * 0.34, p, 547);
    }
  } else sound(0, 1.3, 0.15, 0.2, -p, 275);
}
