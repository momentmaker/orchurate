import { noteFrequency } from './score';
import { euclid, type Voice, type VoiceLevel } from './voice';

export interface VoicePlayer {
  setMix(levels: VoiceLevel[]): void;
  sprout(index: number): void;
  stop(): void;
}

const VOICE_GAIN = 0.16;
const LOOKAHEAD = 0.2;
const TICK_MS = 50;
const FADE = 0.5;

interface Lane {
  voice: Voice;
  pattern: boolean[];
  gain: GainNode;
  panner: StereoPannerNode;
  level: number;
  step: number;
  note: number;
  nextTime: number;
}

export function createVoicePlayer(ctx: AudioContext, out: AudioNode, voices: Voice[]): VoicePlayer {
  const lanes: Lane[] = voices.map((voice) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner();
    gain.connect(panner).connect(out);
    return { voice, pattern: euclid(voice.pulses, voice.steps, voice.rotation), gain, panner, level: 0, step: 0, note: 0, nextTime: ctx.currentTime };
  });

  const play = (lane: Lane, degree: number, at: number, level = 1): void => {
    const { timbre, register } = lane.voice;
    const freq = noteFrequency(degree + register * 5);
    const osc = ctx.createOscillator();
    osc.type = timbre.wave;
    osc.frequency.setValueAtTime(freq, at);
    if (timbre.fmDepth > 0) {
      const mod = ctx.createOscillator();
      const depth = ctx.createGain();
      mod.frequency.setValueAtTime(freq * timbre.fmRatio, at);
      depth.gain.setValueAtTime(freq * timbre.fmDepth, at);
      mod.connect(depth).connect(osc.frequency);
      mod.start(at);
      mod.stop(at + timbre.attack + timbre.decay + 0.05);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(timbre.cutoff, at);
    filter.Q.setValueAtTime(timbre.q, at);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + timbre.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + timbre.attack + timbre.decay);
    osc.connect(filter).connect(env).connect(lane.gain);
    osc.start(at);
    osc.stop(at + timbre.attack + timbre.decay + 0.05);
  };

  const tick = (): void => {
    const horizon = ctx.currentTime + LOOKAHEAD;
    for (const lane of lanes) {
      if (lane.level <= 0.001) {
        lane.nextTime = Math.max(lane.nextTime, ctx.currentTime);
        continue;
      }
      while (lane.nextTime < horizon) {
        if (lane.pattern[lane.step]) {
          play(lane, lane.voice.degrees[lane.note % lane.voice.degrees.length], lane.nextTime);
          lane.note += 1;
        }
        lane.step = (lane.step + 1) % lane.voice.steps;
        lane.nextTime += lane.voice.stepSeconds;
      }
    }
  };
  const timer = window.setInterval(tick, TICK_MS);

  return {
    setMix(levels: VoiceLevel[]): void {
      const t = ctx.currentTime;
      lanes.forEach((lane, index) => {
        const found = levels.find((l) => l.index === index);
        lane.level = found ? found.level : 0;
        lane.gain.gain.setTargetAtTime(lane.level * VOICE_GAIN, t, FADE);
        if (found) lane.panner.pan.setTargetAtTime(found.pan, t, 0.3);
      });
    },
    sprout(index: number): void {
      const lane = lanes[index];
      if (!lane) return;
      const t = ctx.currentTime;
      lane.gain.gain.setTargetAtTime(Math.max(lane.level, 0.6) * VOICE_GAIN, t, 0.05);
      lane.voice.degrees.forEach((degree, k) => play(lane, degree, t + k * 0.15, 0.8));
      lane.gain.gain.setTargetAtTime(lane.level * VOICE_GAIN, t + lane.voice.degrees.length * 0.15 + 1, FADE);
    },
    stop(): void {
      window.clearInterval(timer);
      for (const lane of lanes) {
        lane.gain.disconnect();
        lane.panner.disconnect();
      }
    },
  };
}
