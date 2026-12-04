import { useCallback, useEffect, useRef, useState } from 'react';

export type TimerPhase = 'idle' | 'ready' | 'running' | 'stopped';

export function useTimer(onStop?: (elapsedMs: number) => void) {
  const [phase, setPhase] = useState<TimerPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  const stopLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const tick = useCallback(() => {
    setElapsedMs(performance.now() - startTimeRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const start = useCallback(() => {
    stopLoop();
    startTimeRef.current = performance.now();
    setElapsedMs(0);
    setPhase('running');
    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop, tick]);

  const stop = useCallback(() => {
    stopLoop();
    const finalMs = Math.max(10, Math.round(performance.now() - startTimeRef.current));
    setElapsedMs(finalMs);
    setPhase('stopped');
    onStopRef.current?.(finalMs);
    return finalMs;
  }, [stopLoop]);

  const reset = useCallback(() => {
    stopLoop();
    setElapsedMs(0);
    setPhase('idle');
  }, [stopLoop]);

  const setReady = useCallback(() => {
    setPhase('ready');
  }, []);

  useEffect(() => stopLoop, [stopLoop]);

  return {
    phase,
    elapsedMs,
    start,
    stop,
    reset,
    setReady,
  };
}
