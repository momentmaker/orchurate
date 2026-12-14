import type { OverviewProject } from '../lib/types';
import { atmosphereFor } from '../orchard/atmosphere';
import { birdsPerMinute, createLeafLimiter, cricketsOn, MASTER_GAIN, noteFrequency, rustleFrequency, sapDegree, sapGain } from './score';
import { voiceFor, type VoiceLevel } from './voice';
import { createVoicePlayer, type VoicePlayer } from './voices';

export interface SoundEngine {
  start(): Promise<void>;
  stop(): void;
  isRunning(): boolean;
}

interface SapDetail {
  paths: string[];
  size: number;
  language: string | null;
}

const AMBIENCE_MS = 1000;
const AIR_MS = 250;
const MIX_MS = 250;
const MAX_AIR_GAIN = 0.12;

export function createSoundEngine(win: Window = window, opts: { projects?: OverviewProject[]; now?: () => Date; mix?: () => VoiceLevel[] } = {}): SoundEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let air: GainNode | null = null;
  let voices: VoicePlayer | null = null;
  let noise: AudioBuffer | null = null;
  const timers: number[] = [];
  let mixTimer: number | null = null;
  const listeners: Array<[string, EventListener]> = [];
  const leaves = createLeafLimiter();
  let lastScroll = win.scrollY;

  const listen = (name: string, fn: EventListener): void => {
    win.addEventListener(name, fn);
    listeners.push([name, fn]);
  };

  const tone = (freq: number, duration: number, gain: number, type: OscillatorType = 'sine', sweepTo?: number): void => {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  };

  const noiseBurst = (center: number, duration: number, gain: number): void => {
    if (!ctx || !master || !noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + duration);
  };

  const startBed = (c: AudioContext, out: GainNode): void => {
    const hum = c.createGain();
    hum.gain.value = 0.06;
    const lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 400;
    for (const freq of [55, 55.4]) {
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(lowpass);
      osc.start();
    }
    lowpass.connect(hum).connect(out);

    const loop = c.createBufferSource();
    loop.buffer = noise;
    loop.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 800;
    band.Q.value = 0.7;
    air = c.createGain();
    air.gain.value = 0;
    loop.connect(band).connect(air).connect(out);
    loop.start();
  };

  const syncMixPolling = (): void => {
    if (mixTimer !== null) win.clearInterval(mixTimer);
    mixTimer = null;
    const mix = opts.mix;
    if (!ctx || !mix || win.document.hidden) return;
    mixTimer = win.setInterval(() => win.dispatchEvent(new CustomEvent('orchard:voices', { detail: { levels: mix() } })), MIX_MS);
  };

  const onVisibility = (): void => {
    if (!ctx) return;
    syncMixPolling();
    (win.document.hidden ? ctx.suspend() : ctx.resume()).catch((err: unknown) => console.warn('orchurate: could not change audio state', err));
  };

  return {
    async start(): Promise<void> {
      if (ctx) {
        await ctx.resume();
        return;
      }
      ctx = new (win as Window & typeof globalThis).AudioContext();
      lastScroll = win.scrollY;
      master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      startBed(ctx, master);
      voices = createVoicePlayer(ctx, master, (opts.projects ?? []).map((p) => voiceFor(p, (opts.now ?? (() => new Date()))())), win);

      timers.push(
        win.setInterval(() => {
          const atm = atmosphereFor(new Date());
          if (Math.random() < birdsPerMinute(atm.phase) / 60) tone(2200 + Math.random() * 800, 0.12, 0.08, 'sine', 3400 + Math.random() * 600);
          if (cricketsOn(atm.phase, atm.season)) noiseBurst(4500, 0.05, 0.015);
        }, AMBIENCE_MS),
        win.setInterval(() => {
          if (!ctx || !air) return;
          const speed = (Math.abs(win.scrollY - lastScroll) * 1000) / AIR_MS;
          lastScroll = win.scrollY;
          air.gain.setTargetAtTime(Math.min(MAX_AIR_GAIN, speed / 4000), ctx.currentTime, 0.3);
        }, AIR_MS),
      );

      listen('orchard:sap', (e) => {
        const d = (e as CustomEvent<SapDetail>).detail;
        tone(noteFrequency(sapDegree(d.paths, d.language)), 1.2, sapGain(d.size) * 0.25, 'triangle');
      });
      listen('orchard:leaf', () => {
        if (leaves.allow(win.performance.now())) noiseBurst(6000, 0.03, 0.01);
      });
      listen('orchard:hover', (e) => {
        const id = (e as CustomEvent<{ id: string | null }>).detail.id;
        if (id) noiseBurst(rustleFrequency(id), 0.4, 0.03);
      });
      listen('orchard:anomaly', () => {
        tone(1046.5, 1.5, 0.12);
        tone(1568, 1.8, 0.08);
      });
      listen('orchard:voices', (e) => {
        voices?.setMix((e as CustomEvent<{ levels: VoiceLevel[] }>).detail.levels);
      });
      listen('orchard:sprout', (e) => {
        voices?.sprout((e as CustomEvent<{ index: number }>).detail.index);
      });
      win.document.addEventListener('visibilitychange', onVisibility);
      syncMixPolling();
      await ctx.resume();
    },
    stop(): void {
      timers.splice(0).forEach((id) => win.clearInterval(id));
      listeners.splice(0).forEach(([name, fn]) => win.removeEventListener(name, fn));
      win.document.removeEventListener('visibilitychange', onVisibility);
      voices?.stop();
      voices = null;
      ctx?.close().catch((err: unknown) => console.warn('orchurate: could not close the audio context', err));
      ctx = null;
      syncMixPolling();
      master = null;
      air = null;
      noise = null;
    },
    isRunning: () => ctx?.state === 'running',
  };
}
