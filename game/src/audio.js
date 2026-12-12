// Synthesised sound: every cue is an oscillator through a gain envelope,
// so the game ships no audio files and loads nothing over the network.
// Audio starts only after a gesture, as browsers require.

export function createAudio() {
  return { ctx: null, muted: false };
}

function ensure(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    return audio.ctx;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    return audio.ctx;
  } catch {
    return null;
  }
}

function tone(audio, freq, seconds, type, gainValue, when = 0, slideTo = null) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}

export function playStep(audio) {
  tone(audio, 190, 0.07, 'triangle', 0.05);
}

export function playEmber(audio) {
  tone(audio, 660, 0.18, 'sine', 0.12);
  tone(audio, 990, 0.28, 'sine', 0.1, 0.08);
}

export function playGateOpen(audio) {
  tone(audio, 392, 0.25, 'triangle', 0.1);
  tone(audio, 523, 0.25, 'triangle', 0.1, 0.1);
  tone(audio, 784, 0.5, 'sine', 0.12, 0.2);
}

export function playThorn(audio) {
  tone(audio, 140, 0.16, 'sawtooth', 0.09, 0, 70);
}

export function playWisp(audio) {
  tone(audio, 880, 0.35, 'sine', 0.1, 0, 220);
  tone(audio, 440, 0.3, 'triangle', 0.07, 0.05, 110);
}

export function playFlare(audio) {
  tone(audio, 300, 0.4, 'sine', 0.08, 0, 1200);
}

export function playDash(audio) {
  tone(audio, 320, 0.12, 'triangle', 0.07, 0, 640);
}

export function playClear(audio) {
  tone(audio, 523, 0.2, 'triangle', 0.1);
  tone(audio, 659, 0.2, 'triangle', 0.1, 0.12);
  tone(audio, 784, 0.4, 'sine', 0.12, 0.24);
}

export function playWin(audio) {
  const notes = [523, 659, 784, 1047, 1319];
  notes.forEach((n, i) => tone(audio, n, 0.45, 'sine', 0.11, i * 0.13));
}

export function playOver(audio) {
  tone(audio, 220, 0.8, 'sine', 0.1, 0, 55);
}

export function playClick(audio) {
  tone(audio, 520, 0.05, 'square', 0.03);
}

export function playStart(audio) {
  tone(audio, 262, 0.2, 'triangle', 0.09);
  tone(audio, 392, 0.3, 'triangle', 0.09, 0.1);
}
