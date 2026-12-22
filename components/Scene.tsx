'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as Astronomy from 'astronomy-engine';
import { across, clock, drawSky, getObject, placeOf, type Plan } from '@/lib/sky/engine';
import { ACROSS, directionName, EDGES, MAX_ROOF, ROOF_NAMES, TOP, WIDTH, type View } from '@/lib/sky/view';

const percent = (share: number) => `${(share * 100).toFixed(2)}%`;
const down = (altitude: number) => percent(1 - altitude / TOP);
export const tint = (colour: number) => (colour > 1.2 ? 'warm' : colour > 0.7 ? 'cream' : colour < 0 ? 'blue' : undefined);

interface Props { view: View; plan: Plan; time: number | null; onTime: (time: number) => void; onRoofs: (roofs: number[]) => void }

// Everything is placed in percentages, so the server draws the same sky the browser shows at any width.
export function Scene({ view, plan, time, onTime, onRoofs }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const { city, facing } = view;
  // The stars depend on the place, the direction and the time, never on the roofs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sky = useMemo(() => (time ? drawSky(view, time) : null), [city, facing, time]);
  const marks = useMemo(() => {
    if (!time) return [];
    const placed: { x: number; y: number }[] = [];
    return plan.stops.flatMap((stop) => {
      const object = getObject(stop.id)!;
      const [azimuth, altitude] = placeOf(object, city, new Date(time));
      const x = across(view, azimuth);
      if (x < 0.01 || x > 0.99 || altitude < 3 || altitude > TOP - 1) return [];
      let y = altitude;
      // Two labels close together: the later one steps down.
      while (placed.some((other) => Math.abs(other.x - x) < 0.16 && Math.abs(other.y - y) < 2.6)) y -= 2.6;
      placed.push({ x, y });
      return [{ stop, x, altitude, y, radius: object.kind === 'moon' ? 15 : Math.min(26, 8 + (object.size ?? 0) / 14) }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, city, facing, time]);
  // On a phone the scene is wider than the screen: start where the planned objects are.
  const middle = marks.length ? (Math.min(...marks.map(({ x }) => x)) + Math.max(...marks.map(({ x }) => x)) + 0.12) / 2 : 0.5;
  const firstMiddle = useRef(middle);
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollLeft = firstMiddle.current * box.scrollWidth - box.clientWidth / 2;
  }, []);
  const at = time ? clock(new Date(time), city.tz) : null;
  const phase = time ? Astronomy.MoonPhase(new Date(time)) : 0;

  return (
    <section className="scene" aria-labelledby="scene-title">
      <div className="scene-title">
        <h1 id="scene-title">Your gap of sky{at ? ` at ${at}` : ''}</h1>
        {time ? (
          <label>
            <span className="hidden">Time shown in the sky</span>
            <input type="range" min={plan.fromAt} max={plan.toAt} step={300_000} value={time} aria-valuetext={at ?? ''} onChange={(event) => onTime(Number(event.target.value))} />
          </label>
        ) : <p>It does not get dark in these hours. Pick a later start or another night.</p>}
      </div>
      <div className="scroller" ref={scroller}>
        <div className="view" id="roofs">
          <svg aria-hidden="true">
            <defs>
              <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="sky-1" /><stop offset=".5" className="sky-2" /><stop offset=".82" className="sky-3" /><stop offset="1" className="sky-4" />
              </linearGradient>
            </defs>
            <rect width="100%" height="100%" fill="url(#dusk)" />
            <g className="lines">{sky?.lines.map(([x1, y1, x2, y2], index) => <line key={index} x1={percent(x1)} y1={down(y1)} x2={percent(x2)} y2={down(y2)} />)}</g>
            <g className="stars">{sky?.stars.map(([x, y, magnitude, colour], index) => <circle key={index} className={tint(colour)} cx={percent(x)} cy={down(y)} r={Math.max(0.7, 3.6 - magnitude * 0.62).toFixed(2)} />)}</g>
            {marks.map(({ stop, x, altitude, y, radius }) => (
              <g key={stop.id}>
                {stop.kind === 'moon'
                  ? <svg x={percent(x)} y={down(altitude)} overflow="visible"><circle r={radius} className="moon-dark" /><path d={moonPath(phase, radius, city.lat)} className="moon" /></svg>
                  : <circle cx={percent(x)} cy={down(altitude)} r={radius} className="ring" />}
                <text x={percent(x)} y={down(y)} dx={x > 0.78 ? -radius - 8 : radius + 8} dy="5" textAnchor={x > 0.78 ? 'end' : 'start'}>{stop.name} <tspan>{stop.time}</tspan></text>
              </g>
            ))}
          </svg>
          {ROOF_NAMES.map((name, index) => (
            <Roof key={name} index={index} name={name} height={view.roofs[index]} onHeight={(height) => onRoofs(view.roofs.map((roof, other) => (other === index ? height : roof)))} />
          ))}
          <div className="compass" aria-hidden="true">{[-45, 0, 45].map((turn) => <span key={turn} style={{ left: percent(turn / WIDTH + 0.5) }}>{directionName(facing + turn)}</span>)}</div>
        </div>
      </div>
      <p className="hidden">{at ? `At ${at}, in the gap: ${marks.filter(({ x, altitude }) => altitude > view.roofs[Math.max(0, EDGES.findLastIndex((edge) => edge <= x))]).map(({ stop }) => stop.name).join(', ') || 'none of the planned objects'}.` : ''}</p>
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

function Roof({ index, name, height, onHeight }: { index: number; name: string; height: number; onHeight: (height: number) => void }) {
  const block = useRef<HTMLDivElement>(null);
  const set = (value: number) => onHeight(Math.min(MAX_ROOF, Math.max(0, Math.round(value))));
  const label = name[0].toUpperCase() + name.slice(1);
  const steps: Record<string, number> = { ArrowUp: height + 1, ArrowRight: height + 1, ArrowDown: height - 1, ArrowLeft: height - 1, PageUp: height + 5, PageDown: height - 5, Home: 0, End: MAX_ROOF };
  return (
    <div ref={block} className={`roof roof-${index}`} style={{ left: percent(EDGES[index]), width: percent(EDGES[index + 1] - EDGES[index]), height: percent(height / TOP) }}>
      <div className="handle" role="slider" tabIndex={0} aria-label={`${label}, height`} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={MAX_ROOF} aria-valuenow={height} aria-valuetext={`${height} degrees`}
        onKeyDown={(event) => { if (event.key in steps) { event.preventDefault(); set(steps[event.key]); } }}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.focus({ preventScroll: true }); }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const sky = block.current!.parentElement!.getBoundingClientRect();
          set((1 - (event.clientY - sky.top) / sky.height) * TOP);
        }} />
      <p className="roof-label" aria-hidden="true">{label}, {height}° high{index === ACROSS && <span>Drag to change</span>}</p>
    </div>
  );
}
