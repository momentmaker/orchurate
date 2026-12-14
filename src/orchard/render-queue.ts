export function createRenderQueue(
  raf: (cb: (now: number) => void) => number,
  caf: (id: number) => void,
  signal: AbortSignal,
  frame: (now: number) => void,
): () => void {
  let queued: number | null = null;
  signal.addEventListener('abort', () => {
    if (queued !== null) caf(queued);
    queued = null;
  });
  return () => {
    if (queued !== null || signal.aborted) return;
    queued = raf((now) => {
      queued = null;
      if (!signal.aborted) frame(now);
    });
  };
}
