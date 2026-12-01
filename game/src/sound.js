// sound.js — every sound in Tideborn Isle is synthesized with Web Audio at
// the moment it is needed: no audio files, no samples. A tiny envelope
// machine plays short shaped tones and noise bursts per event name.

let ctx = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freqA, freqB, dur, type, gain, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain, freq, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

const VOICES = {
  chop:    () => { noise(0.09, 0.5, 700); tone(160, 70, 0.08, 'triangle', 0.25); },
  chip:    () => { noise(0.06, 0.4, 1800); tone(320, 180, 0.05, 'square', 0.12); },
  pick:    () => { tone(620, 900, 0.09, 'sine', 0.22); },
  pickup:  () => { tone(880, 1320, 0.07, 'sine', 0.15, 0.02); },
  splash:  () => { noise(0.28, 0.35, 500); tone(300, 90, 0.2, 'sine', 0.12); },
  swing:   () => { noise(0.08, 0.2, 2400); },
  hit:     () => { noise(0.07, 0.45, 900); tone(140, 60, 0.09, 'triangle', 0.3); },
  kill:    () => { tone(240, 40, 0.22, 'sawtooth', 0.2); noise(0.15, 0.3, 400); },
  bitten:  () => { tone(200, 90, 0.16, 'square', 0.22); },
  craft:   () => { tone(520, 780, 0.1, 'triangle', 0.25); tone(780, 1040, 0.1, 'triangle', 0.2, 0.09); },
  build:   () => { noise(0.12, 0.4, 600); tone(392, 392, 0.1, 'triangle', 0.2, 0.05); tone(523, 523, 0.14, 'triangle', 0.2, 0.16); },
  eat:     () => { tone(300, 210, 0.09, 'sine', 0.25); tone(340, 240, 0.09, 'sine', 0.22, 0.11); },
  dawn:    () => { tone(523, 523, 0.12, 'sine', 0.18); tone(659, 659, 0.12, 'sine', 0.18, 0.12); tone(784, 784, 0.2, 'sine', 0.18, 0.24); },
  nightfall: () => { tone(392, 196, 0.5, 'sine', 0.16); },
  died:    () => { tone(330, 55, 0.9, 'triangle', 0.3); },
  won:     () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.22, i * 0.13)); },
};

export function playSound(name) {
  const voice = VOICES[name];
  if (voice) {
    try { voice(); } catch { /* audio is decoration; never break the game */ }
  }
}

// Browsers only allow audio after a gesture; boot calls this on first input.
export function unlockAudio() {
  audio();
}
