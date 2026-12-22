'use client';

import { useEffect, useRef, useState } from 'react';
import { addDays } from '@/lib/sky/engine';
import { DIRECTIONS, duration, DURATIONS, INSTRUMENTS, LIGHTS, type City, type Instrument, type Light, type View } from '@/lib/sky/view';

const STARTS = ['dusk', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00', '05:00'];

export function Controls({ view, today, red, onRed, onChange }: { view: View; today: string; red: boolean; onRed: (red: boolean) => void; onChange: (patch: Partial<View>) => void }) {
  useEffect(() => {
    document.documentElement.toggleAttribute('data-red', red);
  }, [red]);
  const starts = STARTS.includes(view.start) ? STARTS : [view.start, ...STARTS];
  const lengths = DURATIONS.includes(view.minutes) ? DURATIONS : [...DURATIONS, view.minutes].sort((a, b) => a - b);

  return (
    <header className="ceiling">
      {/* A plain link on purpose: it goes back to the example with a clean page. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="name" href="/">Between Roofs</a>
      <form className="controls" aria-label="Your view" onSubmit={(event) => event.preventDefault()}>
        <CityPicker city={view.city} onPick={(city) => onChange({ city })} />
        <label>Night
          <input type="date" value={view.date} min={addDays(today, -365)} max={addDays(today, 365)} required
            onChange={(event) => { if (event.target.value && event.target.validity.valid) onChange({ date: event.target.value }); }} />
        </label>
        <label>From
          <select value={view.start} onChange={(event) => onChange({ start: event.target.value })}>
            {starts.map((start) => <option key={start} value={start}>{start === 'dusk' ? 'Dusk' : start}</option>)}
          </select>
        </label>
        <label>For
          <select value={view.minutes} onChange={(event) => onChange({ minutes: Number(event.target.value) })}>
            {lengths.map((minutes) => <option key={minutes} value={minutes}>{duration(minutes)}</option>)}
          </select>
        </label>
        <label>Facing
          <select value={view.facing} onChange={(event) => onChange({ facing: Number(event.target.value) })}>
            {DIRECTIONS.every(([degrees]) => degrees !== view.facing) && <option value={view.facing}>{view.facing}°</option>}
            {DIRECTIONS.map(([degrees, name]) => <option key={degrees} value={degrees}>{name}</option>)}
          </select>
        </label>
        <label className="wide">With
          <select value={view.instrument} onChange={(event) => onChange({ instrument: event.target.value as Instrument })}>
            {Object.entries(INSTRUMENTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
        <label>Lights
          <select value={view.light} onChange={(event) => onChange({ light: event.target.value as Light })}>
            {Object.entries(LIGHTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      </form>
      <button type="button" className="line" aria-pressed={red} onClick={() => onRed(!red)}>{red ? 'Normal screen' : 'Red screen'}</button>
    </header>
  );
}

function CityPicker({ city, onPick }: { city: City; onPick: (city: City) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<City[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/cities?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        setFound(await response.json());
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const results = query.trim().length < 2 ? null : found;
  const pick = (next: City) => { onPick(next); dialog.current?.close(); };
  return (
    <>
      <span className="field">City
        <button type="button" className="value" aria-haspopup="dialog" aria-label={`City: ${city.name}. Change`} onClick={() => { setQuery(''); setFound(null); dialog.current?.showModal(); }}>{city.name}</button>
      </span>
      <dialog ref={dialog} className="cities" aria-labelledby="city-title" onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div>
          <h2 id="city-title">Your city</h2>
          <label>City or nearest larger one
            <input autoFocus type="text" maxLength={60} autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (results?.[0]) pick(results[0]); } }} />
          </label>
          <p role="status">{failed ? 'The city list did not load. Check your connection and type again.' : results ? (results.length ? `${results.length} ${results.length === 1 ? 'city' : 'cities'}` : 'No city of 50,000 people or more has this name.') : 'The city is enough. The site never asks for an address.'}</p>
          <ul>{results?.map((item) => <li key={item.id}><button type="button" onClick={() => pick(item)}>{item.name} <span>{item.country}</span></button></li>)}</ul>
          <button type="button" className="line" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
