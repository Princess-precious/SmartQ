'use client';

import { useEffect, useRef, useState } from 'react';

let audio: AudioContext | undefined;

/** Browsers only allow sound after a tap, so alerts are switched on by one. */
export function unlockSound(): boolean {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    return true;
  } catch {
    return false;
  }
}

export function chime() {
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime;
  [880, 1175].forEach((freq, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start + i * 0.22);
    gain.gain.exponentialRampToValueAtTime(0.25, start + i * 0.22 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.22 + 0.5);
    osc.connect(gain).connect(audio!.destination);
    osc.start(start + i * 0.22);
    osc.stop(start + i * 0.22 + 0.55);
  });
}

export function vibrate(pattern: number[]) {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}

/** Keeps the screen on while `active`, re-acquiring after the tab returns. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let cancelled = false;
    const acquire = async () => {
      try {
        const next = await navigator.wakeLock.request('screen');
        if (cancelled) void next.release();
        else lock = next;
      } catch {
        /* Denied or unsupported: the alert still works, the screen may dim. */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, [active]);
}

/** Alternates the tab title so a backgrounded tab is noticed. */
export function useTitleFlash(message: string | undefined) {
  useEffect(() => {
    if (!message) return;
    const original = document.title;
    let on = false;
    const timer = setInterval(() => {
      on = !on;
      document.title = on ? message : original;
    }, 1000);
    return () => {
      clearInterval(timer);
      document.title = original;
    };
  }, [message]);
}

/** Whether the student switched alerts on in this browser. */
export function useAlertsPreference() {
  const [enabled, setEnabled] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    setEnabled(localStorage.getItem('smartq.alerts') === 'on');
  }, []);
  const set = (on: boolean) => {
    if (on) unlockSound();
    localStorage.setItem('smartq.alerts', on ? 'on' : 'off');
    setEnabled(on);
  };
  return [enabled, set] as const;
}
