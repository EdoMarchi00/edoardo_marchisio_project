'use client';

import { useEffect, useRef, useState } from 'react';

const ease = (part: number) => (part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2);
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs `step` with a share from 0 to 1 over `length` ms. Gives back the way to stop it. */
function travel(length: number, step: (part: number) => void): () => void {
  let begin: number | null = null;
  let frame = requestAnimationFrame(function draw(time) {
    begin ??= time;
    const part = length ? Math.min(1, (time - begin) / length) : 1;
    step(ease(part));
    if (part < 1) frame = requestAnimationFrame(draw);
  });
  return () => cancelAnimationFrame(frame);
}

const WHOLE_EVENING = 18_000;
interface Evening { target: number | null; instant: boolean; playing: boolean; from: number; to: number; onEnd: () => void }

/** The time on screen. It passes through the evening to reach the chosen time, and runs on its own while playing. */
export function useEvening({ target, instant, playing, from, to, onEnd }: Evening): number | null {
  const [now, setNow] = useState<number | null>(target === null ? null : from);
  const at = useRef<number>(from);

  useEffect(() => {
    if (target === null || playing) return;
    // Another night starts from its own beginning, never by running through the days between.
    const start = at.current < from || at.current > to ? from : at.current;
    const length = instant || still() || start === target ? 0 : Math.min(3200, 700 + Math.abs(target - start) / 3600e3 * 900);
    return travel(length, (part) => {
      at.current = part === 1 ? target : start + (target - start) * part;
      setNow(at.current);
    });
  }, [target, instant, playing, from, to]);

  useEffect(() => {
    if (!playing) return;
    if (at.current >= to - 60_000 || at.current < from) at.current = from;
    let last: number | null = null;
    let frame = requestAnimationFrame(function draw(time) {
      at.current = Math.min(to, at.current + (time - (last ?? time)) * (to - from) / WHOLE_EVENING);
      last = time;
      setNow(at.current);
      if (at.current < to) frame = requestAnimationFrame(draw);
      else onEnd();
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, from, to, onEnd]);

  return target === null ? null : now === null || now < from || now > to ? from : now;
}

/** The direction on screen. It turns the short way round, as a head does. */
export function useTurn(target: number): number {
  const [facing, setFacing] = useState(target);
  const at = useRef(target);
  useEffect(() => {
    const start = at.current;
    const turn = (target - start + 540) % 360 - 180;
    if (!turn) return;
    return travel(still() ? 0 : 500 + Math.abs(turn) * 6, (part) => {
      at.current = part === 1 ? target : (start + turn * part + 360) % 360;
      setFacing(at.current);
    });
  }, [target]);
  return facing;
}
