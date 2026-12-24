// The microphone and the loudspeaker: what somebody says, and when exactly they began, and sounds that are to be heard at an exact moment.
// Times here are those of the browser's own clock for sound, in seconds. What is said stays in the browser.
import { KEPT, STEPS, hark, hissOf, loudness, resample } from './echo.js';
import { clamp } from './math.js';

let ctx = null,
  playing = [];
/** Tells an iPhone what the sound is for. Otherwise it stays silent while the switch at its side says so, or comes out of the wrong end. */
const purpose = type => {
  if (navigator.audioSession) navigator.audioSession.type = type;
};
/** Browsers only let a page be heard after a press, so call this right when one comes. */
export function wake() {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext();
  return ctx.state === 'running' ? Promise.resolve() : ctx.resume();
}
export const awake = () => ctx?.state === 'running';
export const now = () => ctx?.currentTime ?? 0;
/** The moment on the clock of the page, in ms, that belongs to a time here. */
export const onTheClock = at => Date.now() + (at - now()) * 1000;
/** How much later than asked for something is heard. Over wireless headphones that can be a fifth of a second. */
export const late = () => clamp((ctx.outputLatency || 0) + (ctx.baseLatency || 0), 0, 0.5);

/** Play samples so that they are heard at a moment. If that has passed already, their beginning is missing, and the rest is in time. Returns when they are over. */
export function play(sound, rate, at, strong = 1, on = false) {
  const buffer = ctx.createBuffer(1, sound.length, rate),
    source = ctx.createBufferSource(),
    volume = ctx.createGain(),
    lag = late(),
    from = Math.max(ctx.currentTime, at - lag);
  buffer.copyToChannel(sound, 0);
  source.buffer = buffer;
  source.loop = on;
  volume.gain.value = strong;
  source.connect(volume).connect(ctx.destination);
  source.start(from, on ? 0 : from - (at - lag));
  const one = { source, volume };
  playing.push(one);
  source.onended = () => {
    volume.disconnect();
    playing = playing.filter(p => p !== one);
  };
  return at + sound.length / rate;
}
/** One tone, without a click at either end. */
export function beep(hertz, at, seconds, strong = 0.05) {
  const rate = 24000,
    n = Math.round(seconds * rate);
  return play(Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hertz * i) / rate) * Math.min(1, i / 60, (n - i) / 60)), rate, at, strong);
}
let hiss = null;
/** What a receiver sounds like when nobody speaks, from one moment to another. */
export function openChannel(from, until, strong) {
  hiss ??= hissOf(3, 1);
  play(hiss, 24000, from, 0, true);
  const { source, volume } = playing.at(-1),
    { gain } = volume,
    a = Math.max(ctx.currentTime, from);
  gain.setValueAtTime(0, a);
  gain.linearRampToValueAtTime(strong, a + 0.12);
  gain.setValueAtTime(strong, Math.max(a + 0.13, until));
  gain.linearRampToValueAtTime(0, Math.max(a + 0.13, until) + 0.5);
  source.stop(Math.max(a + 0.13, until) + 0.55);
}
/** Whatever is heard, or about to be, fades away. */
export function hush() {
  for (const { source, volume } of playing) {
    volume.gain.cancelScheduledValues(ctx.currentTime);
    volume.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    source.stop(ctx.currentTime + 0.15);
  }
  playing = [];
}
/** Nobody listens or speaks any more. */
export const rest = () => {
  if (ctx) hush();
  purpose('auto');
};
/** For the loudspeaker alone, once the microphone is off. */
export const speaker = () => purpose('playback');

/**
 * Open the microphone and wait for a voice of at most `most` seconds. `step(loud, at)` is told a hundred times a second how loud it is, `turn(phase)` when
 * a voice begins, and `over(said)` once it is done: { sound, at, step }, with KEPT samples a second and the moment and the step with which it began, or
 * null if there was none within `patience` seconds. What is heard before `from()` doesn't count. Throws what the browser says if there is no microphone, or no permission.
 */
export async function openEar({ most, patience, from, step, turn, over }) {
  purpose('play-and-record');
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('no way to a microphone', 'NotSupportedError');
  // The echo comes long after the voice, so nobody has to take it out again. Without that, phones play it louder, too.
  const [stream] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }), wake()]),
    close = () => stream.getTracks().forEach(t => t.stop());
  try {
    await ctx.audioWorklet.addModule(new URL('./ear.js', import.meta.url));
  } catch (error) {
    close();
    throw error;
  }
  const rate = ctx.sampleRate,
    mic = ctx.createMediaStreamSource(stream),
    ear = new AudioWorkletNode(ctx, 'ear', { channelCount: 1, channelCountMode: 'explicit' }),
    mute = ctx.createGain(),
    voice = hark(Math.round(most * STEPS)),
    behind = clamp(stream.getAudioTracks()[0].getSettings().latency ?? 0, 0, 0.2), // what the microphone hears comes this much later
    begin = from();
  mute.gain.value = 0; // some browsers only listen to what leads to the loudspeaker
  mic.connect(ear).connect(mute).connect(ctx.destination);

  const pieces = [];
  let start = null, // when the first sample that counts was heard
    heard = 0, // samples since then
    steps = 0,
    [x1, y1, sum, many] = [0, 0, 0, 0],
    open = true;
  /** Turns the microphone off, and hands over what was said. */
  const finish = () => {
    if (!open) return;
    open = false;
    ear.port.onmessage = null;
    for (const node of [mic, ear, mute]) node.disconnect();
    close();
    if (voice.phase !== 'over') return over(null);
    const all = new Float32Array(heard);
    let at = 0;
    for (const p of pieces) {
      all.set(p, at);
      at += p.length;
    }
    const [a, b] = [voice.began, voice.ended].map(s => Math.min(heard, Math.round((s / STEPS) * rate))),
      sound = resample(all.subarray(a, b), rate, KEPT),
      soft = Math.min(80, sound.length >> 2);
    for (let i = 0; i < soft; i++) {
      sound[i] *= i / soft;
      sound[sound.length - 1 - i] *= i / soft;
    }
    over({ sound, at: start + a / rate, step: voice.began });
  };
  ear.port.onmessage = ({ data: { at, sound } }) => {
    if (!open || at < begin) return;
    start ??= at - behind;
    pieces.push(sound);
    heard += sound.length;
    for (const x of sound) {
      y1 = x - x1 + 0.97 * y1; // without the rumble that microphones pick up
      x1 = x;
      sum += y1 * y1;
      if (++many < rate / STEPS) continue;
      const strong = Math.sqrt(sum / many),
        before = voice.phase;
      sum = many = 0;
      voice.hear(strong);
      step(loudness(strong), start + steps++ / STEPS);
      if (voice.phase !== before && voice.phase === 'voice') turn('voice');
      if (voice.phase === 'over') return finish();
    }
    if (voice.phase === 'quiet' && steps > patience * STEPS) finish();
  };
  return {
    /** That was all, says whoever spoke. */
    stop() {
      voice.stop();
      finish();
    },
    /** Never mind. */
    close() {
      if (!open) return;
      open = false;
      ear.port.onmessage = null;
      for (const node of [mic, ear, mute]) node.disconnect();
      close();
    },
  };
}
