/**
 * Pour and fizz, synthesised with the Web Audio API so there is no file to ship.
 * Off until the visitor turns it on. The audio context is only ever made inside a real gesture.
 */
const KEY = "sm-sound";
const listeners = new Set<() => void>();
let on = false;
let ready = false;
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function unlock() {
  if (!on || (navigator.userActivation && !navigator.userActivation.isActive)) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
}

function init() {
  if (ready || typeof window === "undefined") return;
  ready = true;
  try {
    on = localStorage.getItem(KEY) === "on";
  } catch {}
  for (const name of ["click", "keydown", "pointerup"]) window.addEventListener(name, unlock, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (on) void ctx.resume();
  });
}

export function subscribeSound(listener: () => void) {
  init();
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const soundOn = () => (init(), on);

export function setSound(next: boolean) {
  init();
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {}
  listeners.forEach((listener) => listener());
  if (next) {
    unlock();
    fizz(0.7);
  } else void ctx?.suspend();
}

/** Runs once the context can be heard; does nothing without one. */
function play(make: (c: AudioContext, at: number) => void) {
  if (!on || !ctx || document.hidden) return;
  const c = ctx;
  if (c.state === "running") make(c, c.currentTime);
  else if (!navigator.userActivation || navigator.userActivation.isActive) void c.resume().then(() => make(c, c.currentTime));
}

function hiss(c: AudioContext, at: number, length: number, from: number, to: number, peak: number) {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = c.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.8;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.12, length / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(band).connect(gain).connect(c.destination);
  source.start(at);
  source.stop(at + length + 0.02);
}

function blips(c: AudioContext, at: number, length: number, count: number) {
  for (let i = 0; i < count; i++) {
    const start = at + Math.random() * length;
    const tone = 420 + Math.random() * 900;
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(tone, start);
    osc.frequency.exponentialRampToValueAtTime(tone * 2.1, start + 0.05);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.012 + Math.random() * 0.016, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.06);
    osc.connect(gain).connect(c.destination);
    osc.start(start);
    osc.stop(start + 0.08);
  }
}

export function fizz(strength = 1) {
  play((c, at) => {
    hiss(c, at, 0.55, 5200, 7600, 0.028 * strength);
    blips(c, at, 0.4, Math.round(9 * strength));
  });
}

export function pour(seconds: number) {
  if (seconds < 0.2) return;
  play((c, at) => {
    hiss(c, at, seconds, 700, 1900, 0.075);
    hiss(c, at + seconds * 0.5, seconds * 0.5 + 0.35, 4800, 7000, 0.022);
    blips(c, at, seconds, Math.round(seconds * 16));
  });
}
