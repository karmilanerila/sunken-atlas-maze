// audio.js — small synthesized sounds; no audio files, nothing to download.

let context = null;
let muted = false;

export function ensureAudio() {
  if (!context && typeof window !== "undefined" && window.AudioContext) {
    context = new window.AudioContext();
  }
  if (context && context.state === "suspended") context.resume();
  return context;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, seconds, type, gainValue, slideTo) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
  gain.gain.setValueAtTime(gainValue, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export const sounds = {
  step() { tone(190 + Math.random() * 40, 0.07, "sine", 0.03, 130); },
  bump() { tone(86, 0.12, "triangle", 0.09, 58); },
  seal() { tone(880, 0.16, "sine", 0.07); setTimeout(() => tone(1318, 0.22, "sine", 0.06), 90); },
  sonar() { tone(1240, 0.5, "sine", 0.05, 620); },
  chalk() { tone(520, 0.06, "square", 0.02, 380); },
  current() { tone(300, 0.28, "sine", 0.045, 540); },
  gate() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, "sine", 0.07), i * 130)); },
  drown() { tone(320, 0.9, "sine", 0.07, 70); },
};
