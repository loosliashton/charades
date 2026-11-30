export type SoundEffect = 'low' | 'high' | 'correct' | 'skip' | 'roundFinish';

interface ToneOptions {
  frequency: number;
  endFrequency?: number;
  type?: OscillatorType;
  startOffset?: number;
  duration: number;
  attack?: number;
  sustainUntil?: number;
  peakGain?: number;
  destination?: AudioNode;
}

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx = window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioContext || audioContext.state === 'closed') {
    audioContext = new AudioCtx();
  }

  if (audioContext.state === 'suspended') {
    audioContext.resume().catch((e) => console.warn('Error resuming audio context:', e));
  }

  return audioContext;
}

function playTone(ctx: AudioContext, options: ToneOptions) {
  const {
    frequency,
    endFrequency,
    type = 'sine',
    startOffset = 0,
    duration,
    attack = 0.008,
    sustainUntil,
    peakGain = 0.25,
    destination = ctx.destination,
  } = options;

  const startTime = ctx.currentTime + startOffset;
  const endTime = startTime + duration;
  const attackEnd = Math.min(startTime + attack, endTime - 0.001);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  if (endFrequency !== undefined && endFrequency > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFrequency, endTime);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, attackEnd);
  if (sustainUntil !== undefined && sustainUntil > attack) {
    const holdTime = Math.min(startTime + sustainUntil, endTime - 0.001);
    gain.gain.setValueAtTime(peakGain, holdTime);
  }
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(gain);
  gain.connect(destination);

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };

  osc.start(startTime);
  osc.stop(endTime + 0.01);
}

function playLow(ctx: AudioContext) {
  playTone(ctx, {
    frequency: 440,
    type: 'sine',
    duration: 0.14,
    attack: 0.005,
    peakGain: 0.28,
  });
}

function playHigh(ctx: AudioContext) {
  playTone(ctx, {
    frequency: 880,
    type: 'sine',
    duration: 0.3,
    attack: 0.005,
    sustainUntil: 0.1,
    peakGain: 0.32,
  });
}

function playCorrect(ctx: AudioContext) {
  playTone(ctx, {
    frequency: 523.25,
    type: 'sine',
    duration: 0.14,
    attack: 0.006,
    peakGain: 0.26,
  });
  playTone(ctx, {
    frequency: 783.99,
    type: 'sine',
    startOffset: 0.065,
    duration: 0.24,
    attack: 0.006,
    peakGain: 0.28,
  });
  playTone(ctx, {
    frequency: 783.99,
    type: 'triangle',
    startOffset: 0.065,
    duration: 0.2,
    attack: 0.006,
    peakGain: 0.08,
  });
}

function playSkip(ctx: AudioContext) {
  playTone(ctx, {
    frequency: 330,
    endFrequency: 200,
    type: 'triangle',
    duration: 0.17,
    attack: 0.008,
    peakGain: 0.24,
  });
}

function playRoundFinish(ctx: AudioContext) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1000, ctx.currentTime);
  filter.connect(ctx.destination);

  const duration = 0.65;
  const common = {
    duration,
    attack: 0.01,
    sustainUntil: 0.5,
    destination: filter,
  };

  playTone(ctx, { ...common, frequency: 160, type: 'sawtooth', peakGain: 0.14 });
  playTone(ctx, { ...common, frequency: 166, type: 'sawtooth', peakGain: 0.14 });
  playTone(ctx, { ...common, frequency: 320, type: 'triangle', peakGain: 0.08 });

  setTimeout(
    () => {
      filter.disconnect();
    },
    (duration + 0.1) * 1000,
  );
}

const SOUND_PLAYERS: Record<SoundEffect, (ctx: AudioContext) => void> = {
  low: playLow,
  high: playHigh,
  correct: playCorrect,
  skip: playSkip,
  roundFinish: playRoundFinish,
};

export function playSound(effect: SoundEffect): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    SOUND_PLAYERS[effect](ctx);
  } catch (e) {
    console.warn('Error playing sound:', e);
  }
}
