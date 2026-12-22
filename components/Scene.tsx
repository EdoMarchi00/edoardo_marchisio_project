'use client';

import { memo, useEffect, useMemo, useRef } from 'react';
import * as Astronomy from 'astronomy-engine';
import { across, clock, duskOf, getObject, placeOf, type Plan } from '@/lib/sky/engine';
import { directionName, EDGES, MAX_ROOF, ROOF_NAMES, TOP, WIDTH, type View } from '@/lib/sky/view';
import { Sky } from './Sky';
import { useEvening, useTurn } from './useMotion';

const percent = (share: number) => `${(share * 100).toFixed(2)}%`;
const down = (altitude: number) => percent(1 - altitude / TOP);
const NO_PATH: [number, number][] = [];

interface Props {
  view: View; plan: Plan; time: number | null; instant: boolean; playing: boolean; red: boolean; pointed: string | null; measured: number | null; raising: number[];
  onTime: (time: number, instant?: boolean) => void; onPlay: (playing: boolean) => void; onRoof: (index: number, by: number) => void; onLive: (ids: string) => void;
}

// Positions are shares of the scene, so everything holds at any width.
export function Scene({ view, plan, time, instant, playing, red, pointed, measured, raising, onTime, onPlay, onRoof, onLive }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const { city } = view;
  const { fromAt, toAt, stops } = plan;
  const end = useRef(() => {});
  useEffect(() => { end.current = () => { onTime(toAt, true); }; }, [onTime, toAt]);
  const stop = useMemo(() => () => end.current(), []);
  const now = useEvening({ target: time, instant, playing, from: fromAt, to: toAt, onEnd: stop });
  const facing = useTurn(view.facing);
  const turned = useMemo(() => ({ ...view, facing }), [view, facing]);

  const live = now === null ? '' : stops.filter((item) => item.fromAt <= now && now <= item.untilAt).map(({ id }) => id).join(' ');
  useEffect(() => onLive(live), [live, onLive]);

  // Two labels close together: the later one steps down. Settled for the chosen time, so labels do not hop on the way.
  const steps = useMemo(() => {
    if (!time) return {};
    const placed: { x: number; y: number }[] = [];
    return Object.fromEntries(stops.map(({ id }) => {
      const [azimuth, altitude] = placeOf(getObject(id)!, city, new Date(time));
      const x = across(view, azimuth);
      let y = altitude;
      while (placed.some((other) => Math.abs(other.x - x) < 0.16 && Math.abs(other.y - y) < 2.8)) y -= 2.8;
      placed.push({ x, y });
      return [id, altitude - y];
    }));
  }, [stops, city, view, time]);

  const marks = now === null ? [] : stops.flatMap((item) => {
    const object = getObject(item.id)!;
    const [azimuth, altitude] = placeOf(object, city, new Date(now));
    const x = across(turned, azimuth);
    if (x < 0.01 || x > 0.99 || altitude < 1 || altitude > TOP - 1) return [];
    // The label goes to the side where no building covers it.
    const covered = (at: number) => at < 0 || at > 1 || altitude - 1 < view.roofs[EDGES.findLastIndex((edge) => edge <= at)];
    const left = x > 0.86 || (covered(x + 0.12) && !covered(x - 0.12));
    return [{ item, x, left, altitude, y: altitude - steps[item.id], radius: object.kind === 'moon' ? 15 : Math.min(26, 8 + (object.size ?? 0) / 14) }];
  });

  const path = useMemo((): [number, number][] => {
    const object = pointed && getObject(pointed);
    if (!object || !time) return NO_PATH;
    return Array.from({ length: 25 }, (_, index) => {
      const [azimuth, altitude] = placeOf(object, city, new Date(fromAt + (toAt - fromAt) * index / 24));
      return [across(view, azimuth), altitude];
    });
  }, [pointed, time, city, view, fromAt, toAt]);

  // On a phone the scene is wider than the screen: start where most of the planned objects will be.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !time) return;
    const places = stops.map(({ id }) => across(view, placeOf(getObject(id)!, city, new Date(time))[0])).filter((x) => x > 0 && x < 1).sort((a, b) => a - b);
    const middle = places.length ? places[Math.floor(places.length / 2)] + 0.06 : 0.5;
    box.scrollLeft = middle * box.scrollWidth - box.clientWidth / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  // On a phone, bring the building the chat is raising into sight.
  const first = raising[0];
  useEffect(() => {
    const box = scroller.current;
    if (!box || first === undefined) return;
    box.scrollTo({ left: (EDGES[first] + EDGES[raising[raising.length - 1] + 1]) / 2 * box.scrollWidth - box.clientWidth / 2, behavior: 'smooth' });
  }, [first, raising]);

  // Light and clock change in steps: the eye does not follow a finer one.
  const step = now === null ? null : Math.floor(now / 300_000) * 300_000;
  const at = step === null ? null : clock(new Date(Math.max(step, fromAt)), city.tz);
  const dusk = useMemo(() => (step === null ? 1 : duskOf(city, new Date(step))), [city, step]);
  const phase = useMemo(() => (step === null ? 0 : Astronomy.MoonPhase(new Date(step))), [step]);
  const hour = at ? Number(at.slice(0, 2)) + Number(at.slice(3)) / 60 : 18;

  const quarter = Math.floor(hour * 4) / 4;

  return (
    <section className="scene" aria-labelledby="scene-title">
      <div className="scene-title">
        <h1 id="scene-title">Your gap of sky{at && <> at <span className="clock">{at}</span></>}</h1>
        {now === null ? <p>It does not get dark in these hours. Pick a later start or another night.</p> : (
          <div className="evening">
            <button type="button" className="line play" onClick={() => { if (playing) onTime(now, true); else onPlay(true); }}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d={playing ? 'M1 0h3.5v12H1zM7.5 0H11v12H7.5z' : 'M1.5 0L12 6 1.5 12z'} fill="currentColor" /></svg>
              {playing ? 'Pause' : 'Play the evening'}
            </button>
            <label>
              <span className="hidden">Time shown in the sky</span>
              <input type="range" min={fromAt} max={toAt} step={300_000} value={now} aria-valuetext={at ?? ''} onChange={(event) => onTime(Number(event.target.value), true)} />
            </label>
          </div>
        )}
        <p className="hint">Raise the buildings until they match what you see.</p>
      </div>
      <div className="scroller" ref={scroller}>
        <div className="view" id="roofs">
          <div className="horizon">
            <div className="dusk" style={{ opacity: dusk }} />
            <Sky view={view} facing={facing} now={now} path={path} red={red} />
            <svg className="marks" aria-hidden="true">
              {marks.map(({ item, x, left, altitude, y, radius }) => (
                <g key={item.id} className={item.id === pointed ? 'pointed' : undefined}>
                  {item.kind === 'moon'
                    ? <svg x={percent(x)} y={down(altitude)} overflow="visible"><circle r={radius} className="moon-dark" /><path d={moonPath(phase, radius, city.lat)} className="moon" /></svg>
                    : <circle cx={percent(x)} cy={down(altitude)} r={radius} className="ring" />}
                  <text x={percent(x)} y={down(y)} dx={left ? -radius - 8 : radius + 8} dy="5" textAnchor={left ? 'end' : 'start'}>{item.name} <tspan>{item.time}</tspan></text>
                </g>
              ))}
            </svg>
            {ROOF_NAMES.map((name, index) => <Building key={name} index={index} height={view.roofs[index]} hour={quarter} marked={raising.includes(index)} />)}
            {measured !== null && <div className="measure" aria-hidden="true" style={{ '--height': measured / TOP } as React.CSSProperties}><span>Measured: {measured}°</span></div>}
          </div>
          <div className="ground" aria-hidden="true">{[-45, 0, 45].map((turn) => <span key={turn} style={{ left: percent(turn / WIDTH + 0.5) }}>{directionName(view.facing + turn)}</span>)}</div>
          {ROOF_NAMES.map((name, index) => <Picker key={name} index={index} name={name} height={view.roofs[index]} onRoof={onRoof} />)}
        </div>
      </div>
    </section>
  );
}

/** The lit part of the Moon. `phase` runs from 0 (new) through 180 (full). Tilt is left out. */
function moonPath(phase: number, radius: number, latitude: number): string {
  const right = (phase < 180) === (latitude >= 0);
  const bulge = Math.cos(phase * Math.PI / 180) * radius;
  const inner = (bulge > 0) === right ? 0 : 1;
  return `M0,${-radius}A${radius},${radius} 0 0 ${right ? 1 : 0} 0,${radius}A${Math.abs(bulge).toFixed(2)},${radius} 0 0 ${inner} 0,${-radius}Z`;
}

const place = (index: number) => ({ left: percent(EDGES[index]), width: percent(EDGES[index + 1] - EDGES[index]) });
const KEYS: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5, Home: -MAX_ROOF, End: MAX_ROOF };

const Building = memo(function Building({ index, height, hour, marked }: { index: number; height: number; hour: number; marked: boolean }) {
  return <div className={marked ? 'roof marked' : 'roof'} style={{ ...place(index), '--height': height / TOP, '--turn': index } as React.CSSProperties}><Windows seed={index} hour={hour} /></div>;
});

// It stays at street level while the building grows behind it, so the arrow never leaves the pointer.
const Picker = memo(function Picker({ index, name, height, onRoof }: { index: number; name: string; height: number; onRoof: Props['onRoof'] }) {
  return (
    <div className="lot" style={place(index)}>
      <div className="picker">
        <Arrow label={`Raise the ${name}`} by={2} off={height >= MAX_ROOF} onStep={(by) => onRoof(index, by)} />
        <div role="spinbutton" tabIndex={0} aria-label={`${name[0].toUpperCase()}${name.slice(1)}, height`} aria-valuemin={0} aria-valuemax={MAX_ROOF} aria-valuenow={height} aria-valuetext={`${height} degrees`}
          onKeyDown={(event) => { if (event.key in KEYS) { event.preventDefault(); onRoof(index, KEYS[event.key]); } }}>{height}°</div>
        <Arrow label={`Lower the ${name}`} by={-2} off={height <= 0} onStep={(by) => onRoof(index, by)} />
      </div>
    </div>
  );
});

/** One press is one step. Held down, it keeps going. */
function Arrow({ label, by, off, onStep }: { label: string; by: number; off: boolean; onStep: (by: number) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const latest = useRef(onStep);
  useEffect(() => { latest.current = onStep; }, [onStep]);
  const release = () => clearTimeout(timer.current);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    // The number between the arrows takes the keyboard, so these stay out of the tab order.
    <button type="button" tabIndex={-1} aria-label={label} disabled={off}
      onPointerDown={() => {
        held.current = false;
        const again = () => { held.current = true; latest.current(by); timer.current = setTimeout(again, 90); };
        timer.current = setTimeout(again, 380);
      }}
      onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onContextMenu={(event) => event.preventDefault()}
      onClick={() => { if (!held.current) onStep(by); held.current = false; }}>
      <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true"><path d={by > 0 ? 'M2 8l6-6 6 6' : 'M2 2l6 6 6-6'} fill="none" stroke="currentColor" strokeWidth="2.5" /></svg>
    </button>
  );
}

const chance = (seed: number) => { const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };
/** The neighbours: each window has its own hour to light up and to go dark. */
const Windows = memo(function Windows({ seed, hour }: { seed: number; hour: number }) {
  const evening = hour < 12 ? hour + 24 : hour;
  return (
    <div className="neighbours" aria-hidden="true">
      {Array.from({ length: 96 }, (_, index) => {
        const own = seed * 100 + index;
        const home = chance(own) < 0.5 && evening >= 16.5 + chance(own + 0.3) * 4 && evening < 20 + chance(own + 0.6) * 6;
        return <i key={index} className={home ? 'home' : undefined} />;
      })}
    </div>
  );
});
