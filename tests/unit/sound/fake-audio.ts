export interface FakeParam {
  value: number;
  targets: Array<{ value: number; at: number }>;
  setValueAtTime(value: number, at: number): void;
  setTargetAtTime(value: number, at: number, constant: number): void;
  exponentialRampToValueAtTime(value: number, at: number): void;
}

const param = (): FakeParam => {
  const p: FakeParam = {
    value: 0,
    targets: [],
    setValueAtTime: () => undefined,
    setTargetAtTime: (value, at) => {
      p.targets.push({ value, at });
    },
    exponentialRampToValueAtTime: () => undefined,
  };
  return p;
};

const node = <T extends object>(extra: T): T & { connect<U>(to: U): U; disconnect(): void } => ({
  ...extra,
  connect: <U>(to: U): U => to,
  disconnect: () => undefined,
});

export interface FakeAudio {
  currentTime: number;
  state: string;
  sampleRate: number;
  destination: object;
  starts: number[];
  gains: FakeParam[];
  sources: Array<{ loop: boolean }>;
  createGain(): { gain: FakeParam };
  createStereoPanner(): { pan: FakeParam };
  createOscillator(): { type: string; frequency: FakeParam; start(at: number): void; stop(at: number): void };
  createBiquadFilter(): { type: string; frequency: FakeParam; Q: FakeParam };
  createBufferSource(): { buffer: unknown; loop: boolean; start(): void };
  createBuffer(): { getChannelData(): Float32Array };
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
}

export function createFakeAudio(): FakeAudio {
  const audio: FakeAudio = {
    currentTime: 0,
    state: 'suspended',
    sampleRate: 8,
    destination: {},
    starts: [],
    gains: [],
    sources: [],
    createGain: () => {
      const gain = param();
      audio.gains.push(gain);
      return node({ gain });
    },
    createStereoPanner: () => node({ pan: param() }),
    createOscillator: () => node({ type: 'sine', frequency: param(), start: (at: number) => void audio.starts.push(at), stop: () => undefined }),
    createBiquadFilter: () => node({ type: 'lowpass', frequency: param(), Q: param() }),
    createBufferSource: () => {
      const source = node({ buffer: null, loop: false, start: () => undefined });
      audio.sources.push(source);
      return source;
    },
    createBuffer: () => ({ getChannelData: () => new Float32Array(16) }),
    resume: async () => {
      audio.state = 'running';
    },
    suspend: async () => {
      audio.state = 'suspended';
    },
    close: async () => {
      audio.state = 'closed';
    },
  };
  return audio;
}

export interface FakeTimers {
  active(ms: number): number;
  run(ms: number): void;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
}

export function createFakeTimers(): FakeTimers {
  const intervals = new Map<number, { fn: () => void; ms: number }>();
  let next = 1;
  return {
    active: (ms) => [...intervals.values()].filter((i) => i.ms === ms).length,
    run: (ms) => [...intervals.values()].filter((i) => i.ms === ms).forEach((i) => i.fn()),
    setInterval: (fn, ms) => {
      intervals.set(next, { fn, ms });
      return next++;
    },
    clearInterval: (id) => void intervals.delete(id),
  };
}
