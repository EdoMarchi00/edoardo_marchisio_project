// The astronomy. Runs in the browser while a roof moves, and on the server for the MCP tools.
// No model takes part: every time and height on the page comes from here.
import * as Astronomy from 'astronomy-engine';
import objectsJson from '@/data/objects.json';
import skyJson from '@/data/sky.json';
import { directionName, DIRECTIONS, EDGES, ROOF_NAMES, WIDTH, type City, type Instrument, type Light, type View } from './view';

type Look = [Light, string];
export interface SkyObject {
  id: string; name: string; aka?: string; kind: 'moon' | 'planet' | 'cluster' | 'globular' | 'nebula' | 'galaxy' | 'double' | 'star';
  interest: number; faint?: boolean; body?: string; ra?: number; dec?: number; mag?: number | null; size?: number | null; source: string;
  eye?: Look; bin?: Look; tel?: Look;
}
export const objects = objectsJson as unknown as SkyObject[];
const byId = new Map(objects.map((object) => [object.id, object]));
export const getObject = (id: string) => byId.get(id);

/** Finds an object by id, name or catalogue number, however the model writes it. */
export function findObject(text: string): SkyObject | undefined {
  const plain = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
  const wanted = plain(text).replace(/^the/, '').replace(/^messier/, 'm');
  if (!wanted) return undefined;
  const names = (object: SkyObject) => [object.id, object.name, ...(object.aka ?? '').split(/,| and /)].map(plain).filter(Boolean);
  return byId.get(text) ?? objects.find((object) => names(object).includes(wanted))
    ?? (wanted.length > 3 ? objects.find((object) => names(object).some((name) => name.startsWith(wanted) || (name.length > 4 && wanted.startsWith(name)))) : undefined);
}

const MINUTE = 60_000;
const STEP = 5;
const RAD = Math.PI / 180;
const DARKNESS: Record<Light, number> = { city: 0, suburb: 1, country: 2 };
/** The Sun this far under the horizon: bright stars are out. */
const DUSK = -6;
const LOWEST = 5;

// Time zones --------------------------------------------------------------------------------------
const formatters = new Map<string, Intl.DateTimeFormat>();
function parts(date: Date, tz: string) {
  let format = formatters.get(tz);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formatters.set(tz, format);
  }
  return Object.fromEntries(format.formatToParts(date).map((part) => [part.type, part.value]));
}
export function clock(date: Date, tz: string): string {
  const { hour, minute } = parts(date, tz);
  return `${hour}:${minute}`;
}
/** The instant a wall clock in `tz` shows this date and time. */
export function instant(day: string, time: string, tz: string): Date {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let guess = wanted;
  for (let round = 0; round < 2; round += 1) {
    const p = parts(new Date(guess), tz);
    guess += wanted - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  }
  return new Date(guess);
}
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400e3).toISOString().slice(0, 10);
}
const toStep = (time: number, round: (value: number) => number) => round(time / (STEP * MINUTE)) * STEP * MINUTE;

// Positions ---------------------------------------------------------------------------------------
const observerOf = (city: City) => new Astronomy.Observer(city.lat, city.lon, 0);
export type Place = [azimuth: number, altitude: number];

/** Turns fixed star positions into azimuth and altitude for one place and instant. */
function starPlacer(city: City, date: Date) {
  const { rot } = Astronomy.Rotation_EQJ_HOR(date, observerOf(city));
  return (ra: number, dec: number): Place => {
    const cos = Math.cos(dec * RAD);
    const v = [cos * Math.cos(ra * 15 * RAD), cos * Math.sin(ra * 15 * RAD), Math.sin(dec * RAD)];
    const [north, west, up] = [0, 1, 2].map((axis) => rot[0][axis] * v[0] + rot[1][axis] * v[1] + rot[2][axis] * v[2]);
    return [(Math.atan2(-west, north) / RAD + 360) % 360, Math.asin(up) / RAD];
  };
}
function bodyEquator(body: string, city: City, date: Date, ofDate: boolean) {
  return Astronomy.Equator(body as Astronomy.Body, date, observerOf(city), ofDate, true);
}
function bodyPlace(body: string, city: City, date: Date): Place {
  const { ra, dec } = bodyEquator(body, city, date, true);
  const horizon = Astronomy.Horizon(date, observerOf(city), ra, dec, 'normal');
  return [horizon.azimuth, horizon.altitude];
}
export function placeOf(object: SkyObject, city: City, date: Date): Place {
  return object.body ? bodyPlace(object.body, city, date) : starPlacer(city, date)(object.ra!, object.dec!);
}
/** Position among the stars, for drawing the field around a moving body. */
export function equatorOf(object: SkyObject, city: City, date: Date): [number, number] {
  if (!object.body) return [object.ra!, object.dec!];
  const { ra, dec } = bodyEquator(object.body, city, date, false);
  return [ra, dec];
}

// The gap -----------------------------------------------------------------------------------------
/** How much daylight is left: 1 while the Sun is 6° down, 0 once it is 18° down. */
export function duskOf(city: City, date: Date): number {
  const [, altitude] = bodyPlace(Astronomy.Body.Sun, city, date);
  return Math.min(1, Math.max(0, (altitude + 18) / 12));
}
/** How far across the view an azimuth falls: 0 is the left edge, 1 the right one, outside that is not in view. */
export function across(view: View, azimuth: number): number {
  return ((azimuth - view.facing + 540) % 360 - 180) / WIDTH + 0.5;
}
export function roofIndex(share: number): number {
  return Math.min(4, EDGES.findIndex((_, index) => share < EDGES[index + 1]) < 0 ? 4 : EDGES.findIndex((_, index) => share < EDGES[index + 1]));
}
type Block = 'horizon' | 'behind' | 'roof' | 'ceiling';
function blockedBy(view: View, [azimuth, altitude]: Place): Block | null {
  if (altitude < LOWEST) return 'horizon';
  const share = across(view, azimuth);
  if (share < 0 || share > 1) return 'behind';
  if (altitude <= view.roofs[roofIndex(share)]) return 'roof';
  return altitude >= view.ceiling ? 'ceiling' : null;
}

// The night ---------------------------------------------------------------------------------------
export interface Night { from: number; to: number; dusk: number; dawn: number; startsLate: boolean }
// Dusk and dawn take a search, and a press on a roof changes neither.
let dark: { key: string; hours: [from: number, to: number] | null } | null = null;
function darkHours({ city, date }: View): [from: number, to: number] | null {
  const key = [city.lat, city.lon, city.tz, date].join();
  if (dark?.key !== key) dark = { key, hours: searchDark(city, date) };
  return dark.hours;
}
function searchDark(city: City, date: string): [from: number, to: number] | null {
  const observer = observerOf(city);
  const noon = instant(date, '12:00', city.tz);
  const dusk = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, -1, noon, 1, DUSK)?.date.getTime();
  // At high latitudes in winter the Sun can stay under this line all day.
  const alwaysDark = dusk === undefined && bodyPlace('Sun', city, noon)[1] < DUSK;
  if (dusk === undefined && !alwaysDark) return null;
  const darkFrom = dusk ?? noon.getTime();
  const darkTo = Astronomy.SearchAltitude(Astronomy.Body.Sun, observer, 1, new Date(darkFrom + MINUTE), 1, DUSK)?.date.getTime() ?? noon.getTime() + 86400e3;
  return [darkFrom, darkTo];
}
/** When the plan runs. Null when it never gets dark in the hours asked for. */
export function nightOf(view: View): Night | null {
  const { city, date } = view;
  const hours = darkHours(view);
  if (!hours) return null;
  const [darkFrom, darkTo] = hours;
  const wanted = view.start === 'dusk' ? toStep(darkFrom, Math.ceil)
    : instant(Number(view.start.slice(0, 2)) < 12 ? addDays(date, 1) : date, view.start, city.tz).getTime();
  const from = Math.max(wanted, toStep(darkFrom, Math.ceil));
  const to = Math.min(wanted + view.minutes * MINUTE, toStep(darkTo, Math.floor));
  return to - from < 10 * MINUTE ? null : { from, to, dusk: darkFrom, dawn: darkTo, startsLate: from > wanted };
}

// Can this instrument show it from here -----------------------------------------------------------
const KEY: Record<Instrument, 'eye' | 'bin' | 'tel'> = { eye: 'eye', binoculars: 'bin', telescope: 'tel' };
export function lookOf(object: SkyObject, instrument: Instrument): Look | undefined {
  return object[KEY[instrument]] ?? object.eye;
}
type Weak = 'instrument' | 'light';
function tooWeak(object: SkyObject, view: View): Weak | null {
  const look = lookOf(object, view.instrument);
  if (!look) return 'instrument';
  return DARKNESS[view.light] < DARKNESS[look[0]] ? 'light' : null;
}
export const moonLit = (time: number) => Astronomy.Illumination(Astronomy.Body.Moon, new Date(time)).phase_fraction;

type Reason = Block | Weak | 'moon';
interface Sample { time: number; place: Place; reason: Reason | null }

// Moving a roof changes what hides an object, never where it is, so the last night's positions are kept.
let kept: { key: string; steps: { time: number; places: Map<string, Place>; moonUp: boolean }[] } | null = null;
function positions(view: View, start: number, end: number) {
  const key = [view.city.id, view.city.lat, view.city.lon, start, end].join();
  if (kept?.key === key) return kept.steps;
  const steps = [];
  for (let time = start; time <= end; time += STEP * MINUTE) {
    const date = new Date(time);
    const star = starPlacer(view.city, date);
    const places = new Map(objects.map((object) => [object.id, object.body ? bodyPlace(object.body, view.city, date) : star(object.ra!, object.dec!)]));
    steps.push({ time, places, moonUp: places.get('moon')![1] > 0 });
  }
  kept = { key, steps };
  return steps;
}

/** Follows every object through the night in steps of five minutes. */
function trackAll(view: View, night: Night, list: SkyObject[], step = STEP) {
  const start = Math.max(toStep(night.dusk, Math.ceil), night.from - 120 * MINUTE);
  const end = Math.min(night.dawn, night.to + 240 * MINUTE);
  const tracks = new Map<string, Sample[]>(list.map((object) => [object.id, []]));
  const weak = new Map(list.map((object) => [object.id, tooWeak(object, view)]));
  const brightMoon = moonLit(night.from) > 0.5;
  if (step === STEP) {
    for (const { time, places, moonUp } of positions(view, start, end)) {
      for (const object of list) {
        const place = places.get(object.id)!;
        const reason = blockedBy(view, place) ?? weak.get(object.id) ?? (brightMoon && moonUp && object.faint ? 'moon' : null);
        tracks.get(object.id)!.push({ time, place, reason });
      }
    }
    return tracks;
  }
  for (let time = start; time <= end; time += step * MINUTE) {
    const date = new Date(time);
    const star = starPlacer(view.city, date);
    const washed = brightMoon && bodyPlace('Moon', view.city, date)[1] > 0;
    for (const object of list) {
      const place = object.body ? bodyPlace(object.body, view.city, date) : star(object.ra!, object.dec!);
      const reason = blockedBy(view, place) ?? weak.get(object.id) ?? (washed && object.faint ? 'moon' : null);
      tracks.get(object.id)!.push({ time, place, reason });
    }
  }
  return tracks;
}

// The plan ----------------------------------------------------------------------------------------
export interface Stop {
  id: string; name: string; kind: SkyObject['kind']; time: string; at: number; azimuth: number; altitude: number;
  direction: string; height: string; look: string; where: string; from: string; until: string; fromAt: number; untilAt: number;
}
export interface Missing { id: string; name: string; reason: Reason | 'time'; why: string }
export interface Plan {
  dark: boolean; from: string; to: string; fromAt: number; toAt: number; startsLate: boolean;
  moon: { lit: number; up: boolean }; stops: Stop[]; also: { id: string; name: string; from: string; until: string }[]; missing: Missing[];
}

export const heightWords = (altitude: number) => (altitude < 20 ? 'low' : altitude < 38 ? 'a third of the way up' : altitude < 58 ? 'halfway up' : 'high up');

/** The stretch of clear view around a moment, and what ends it. */
function stretch(samples: Sample[], time: number) {
  const here = samples.findIndex((sample) => sample.time >= time);
  let first = here;
  let last = here;
  while (first > 0 && !samples[first - 1].reason) first -= 1;
  while (last < samples.length - 1 && !samples[last + 1].reason) last += 1;
  return { first, last, before: samples[first - 1], after: samples[last + 1] };
}

function hides(view: View, sample: Sample): string {
  const share = across(view, sample.place[0]);
  return ROOF_NAMES[roofIndex(Math.min(1, Math.max(0, share)))];
}

function whereWords(view: View, night: Night, samples: Sample[], time: number): string {
  const { last, first, before, after } = stretch(samples, time);
  const [azimuth, altitude] = samples.find((sample) => sample.time >= time)!.place;
  const place = `${directionName(azimuth)}, ${heightWords(altitude)}.`;
  const at = (index: number) => clock(new Date(samples[index].time), view.city.tz);
  if (after && samples[last].time < night.to + 60 * MINUTE) {
    if (after.reason === 'roof') return `${place} Goes behind the ${hides(view, after)} at ${at(last + 1)}.`;
    if (after.reason === 'ceiling') return `${place} Reaches the balcony above you at ${at(last + 1)}.`;
    if (after.reason === 'behind') return `${place} Leaves your view at ${at(last + 1)}.`;
    if (after.reason === 'horizon') return `${place} Too low after ${at(last)}.`;
    if (after.reason === 'moon') return `${place} The Moon rises at about ${at(last + 1)}.`;
  }
  if (before && samples[first].time > night.from) {
    if (before.reason === 'roof') return `${place} Clears the ${hides(view, before)} at ${at(first)}.`;
    if (before.reason === 'moon') return `${place} Better once the Moon is down, at ${at(first)}.`;
    return `${place} In your gap from ${at(first)}.`;
  }
  return place;
}

const value = (object: SkyObject, instrument: Instrument, altitude: number) => object.interest + altitude / 100
  - (instrument !== 'eye' && object.kind === 'star' ? 1.5 : 0);

export interface PlanOptions { max?: number; exclude?: string[] }
export function planNight(view: View, { max = 5, exclude = [] }: PlanOptions = {}): Plan {
  const night = nightOf(view);
  if (!night) {
    return { dark: false, from: '', to: '', fromAt: 0, toAt: 0, startsLate: false, moon: { lit: 0, up: false }, stops: [], also: [], missing: [] };
  }
  const { tz } = view.city;
  const say = (time: number) => clock(new Date(time), tz);
  const tracks = trackAll(view, night, objects);
  const inside = (sample: Sample) => sample.time >= night.from && sample.time <= night.to;

  const seen = objects.map((object) => {
    const samples = tracks.get(object.id)!;
    const clear = samples.filter((sample) => inside(sample) && !sample.reason);
    return { object, samples, clear, value: value(object, view.instrument, Math.max(0, ...clear.map((sample) => sample.place[1]))) };
  });
  const available = seen.filter((entry) => entry.clear.length >= 3).sort((a, b) => b.value - a.value);

  // Keep the mix varied: no more than two plain stars and two double stars.
  const count: Record<string, number> = {};
  const candidates = available.filter(({ object }) => {
    if (exclude.includes(object.id)) return false;
    count[object.kind] = (count[object.kind] ?? 0) + 1;
    return !['star', 'double'].includes(object.kind) || count[object.kind] <= 2;
  });

  // Give each object a slot it can be seen in. Taking the best objects first and moving earlier choices
  // to other slots when needed (augmenting paths) keeps the most valuable set that fits the evening.
  const minutes = (night.to - night.from) / MINUTE;
  let best: { times: number[]; owner: number[] } | null = null;
  for (let slots = Math.max(1, Math.min(max, Math.floor(minutes / 10))); slots >= 1; slots -= 1) {
    const times = Array.from({ length: slots }, (_, index) => toStep(night.from + (index * minutes * MINUTE) / slots, Math.round));
    const free = candidates.map(({ samples }) => times.map((time) => samples.filter((sample) => sample.time >= time && sample.time <= time + 10 * MINUTE).every((sample) => !sample.reason)));
    const owner: number[] = Array(slots).fill(-1);
    const place = (candidate: number, tried: Set<number>): boolean => times.some((_, slot) => {
      if (!free[candidate][slot] || tried.has(slot)) return false;
      tried.add(slot);
      if (owner[slot] >= 0 && !place(owner[slot], tried)) return false;
      owner[slot] = candidate;
      return true;
    });
    candidates.forEach((_, candidate) => place(candidate, new Set()));
    // Swap while that lifts objects out of the murk near the roofs. Above 40 degrees, higher is no better.
    const height = (candidate: number, slot: number) => (candidate < 0 ? 0 : candidates[candidate].samples.find((sample) => sample.time >= times[slot])!.place[1]);
    const clearness = (candidate: number, slot: number) => Math.min(40, height(candidate, slot));
    for (let round = 0; round < slots; round += 1) {
      for (let a = 0; a < slots; a += 1) for (let b = a + 1; b < slots; b += 1) {
        const [x, y] = [owner[a], owner[b]];
        if ((x < 0 || free[x][b]) && (y < 0 || free[y][a]) && clearness(x, b) + clearness(y, a) > clearness(x, a) + clearness(y, b) + 1) [owner[a], owner[b]] = [y, x];
      }
    }
    const filled = owner.filter((candidate) => candidate >= 0).length;
    if (!best || filled >= best.owner.filter((candidate) => candidate >= 0).length) best = { times, owner };
  }

  const stops: Stop[] = best!.times.flatMap((time, slot) => {
    const entry = candidates[best!.owner[slot]];
    if (!entry) return [];
    const { object, samples } = entry;
    const [azimuth, altitude] = samples.find((sample) => sample.time >= time)!.place;
    const { first, last } = stretch(samples, time);
    return [{
      id: object.id, name: object.name, kind: object.kind, time: say(time), at: time, azimuth: Math.round(azimuth), altitude: Math.round(altitude),
      direction: directionName(azimuth), height: heightWords(altitude), look: lookOf(object, view.instrument)![1],
      where: whereWords(view, night, samples, time), from: say(samples[first].time), until: say(samples[last].time),
      fromAt: samples[first].time, untilAt: samples[last].time,
    }];
  });
  const chosen = new Set(stops.map((stop) => stop.id));
  const missing = seen.filter(({ object, clear }) => clear.length < 3 && object.interest >= 4 && !(object.kind === 'star' && view.instrument !== 'eye'))
    .map(({ object, samples }) => explain(view, night, object, samples))
    .sort((a, b) => Number(a.reason === 'horizon') - Number(b.reason === 'horizon') || getObject(b.id)!.interest - getObject(a.id)!.interest);
  const moonNow = tracks.get('moon')!.filter(inside);
  return {
    dark: true, from: say(night.from), to: say(night.to), fromAt: night.from, toAt: night.to, startsLate: night.startsLate,
    moon: { lit: Math.round(moonLit(night.from) * 100), up: moonNow.some((sample) => sample.place[1] > 0) },
    stops,
    also: available.filter(({ object }) => !chosen.has(object.id)).map(({ object, clear }) => ({ id: object.id, name: object.name, from: say(clear[0].time), until: say(clear.at(-1)!.time) })),
    missing: missing.slice(0, 6),
  };
}

// Why not -----------------------------------------------------------------------------------------
function explain(view: View, night: Night, object: SkyObject, samples: Sample[]): Missing {
  const { tz } = view.city;
  const say = (time: number) => clock(new Date(time), tz);
  const now = samples.filter((sample) => sample.time >= night.from && sample.time <= night.to);
  const result = (reason: Missing['reason'], why: string): Missing => ({ id: object.id, name: object.name, reason, why });
  const weak = tooWeak(object, view);
  const later = samples.find((sample) => sample.time > night.to && !sample.reason);
  const earlier = samples.findLast((sample) => sample.time < night.from && !sample.reason);
  const counts = new Map<Reason, number>();
  for (const { reason } of now) if (reason) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  const main = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'horizon';
  // Behind the visitor, the middle of the evening is what to describe. Otherwise it is the highest moment.
  const blocked = now.filter((sample) => sample.reason === main);
  const middle = (main === 'behind' ? blocked[Math.floor(blocked.length / 2)] : blocked.sort((a, b) => b.place[1] - a.place[1])[0]) ?? now[0];
  const [azimuth, altitude] = middle.place;
  if (main === 'behind') {
    return result('behind', `${heightWords(altitude)[0].toUpperCase()}${heightWords(altitude).slice(1)} in the ${directionName(azimuth).toLowerCase()}, outside your view.`);
  }
  if (later && main !== 'moon') return result('time', `In your gap from ${say(later.time)}, after your plan ends.`);
  if (earlier && main !== 'moon') return result('time', `Left your gap at ${say(earlier.time)}, before your plan starts.`);
  if (main === 'roof') return result('roof', `Hidden by the ${hides(view, middle)}: it is ${Math.round(altitude)}° high, the roof ${view.roofs[roofIndex(across(view, azimuth))]}°.`);
  if (main === 'ceiling') return result('ceiling', `Too high: ${Math.round(altitude)}° up, above the balcony over you.`);
  if (weak === 'instrument') return result('instrument', `In your gap, but it needs ${object.bin ? 'binoculars' : 'a telescope'}${DARKNESS[(object.bin ?? object.tel!)[0]] > DARKNESS[view.light] ? ' and a darker sky' : ''}.`);
  if (weak === 'light') return result('light', `In your gap, but it needs a darker sky than the ${view.light === 'city' ? 'city' : 'suburbs'}.`);
  if (main === 'moon') return result('moon', 'In your gap, but too faint next to this Moon.');
  return result('horizon', 'Below the horizon or very low during your plan.');
}

export interface Check {
  id: string; name: string; visible: boolean; from?: string; until?: string; direction?: string; height?: string; reason?: string; why: string;
  /** The direction to face at that hour, when the object is up but outside the view. */
  faceInstead?: string; nextDate?: string;
}
export function checkObject(view: View, object: SkyObject): Check {
  const base = { id: object.id, name: object.name };
  const look = (day: View, step = STEP) => {
    const night = nightOf(day);
    if (!night) return null;
    const samples = trackAll(day, night, [object], step).get(object.id)!;
    return { night, samples, clear: samples.filter((sample) => sample.time >= night.from && sample.time <= night.to && !sample.reason) };
  };
  const tonight = look(view);
  let result: Check;
  if (tonight && tonight.clear.length >= 3) {
    const middle = tonight.clear.reduce((a, b) => (b.place[1] > a.place[1] ? b : a));
    return {
      ...base, visible: true, from: clock(new Date(tonight.clear[0].time), view.city.tz), until: clock(new Date(tonight.clear.at(-1)!.time), view.city.tz),
      direction: directionName(middle.place[0]), height: heightWords(middle.place[1]), why: `${lookOf(object, view.instrument)![1]} ${whereWords(view, tonight.night, tonight.samples, middle.time)}`,
    };
  }
  if (!tonight) {
    result = { ...base, visible: false, reason: 'daylight', why: 'It does not get dark during the hours of this plan.' };
  } else {
    const { reason, why } = explain(view, tonight.night, object, tonight.samples);
    result = { ...base, visible: false, reason, why };
    if (reason === 'behind') {
      // Try the eight directions with an ordinary skyline and keep the one that shows it longest.
      const during = tonight.samples.filter((sample) => sample.time >= tonight.night.from && sample.time <= tonight.night.to);
      const [facing, count] = DIRECTIONS.map(([degrees]) => {
        const turned = { ...view, facing: degrees, roofs: [15, 15, 15, 15, 15] };
        return [degrees, during.filter((sample) => !blockedBy(turned, sample.place)).length + (Math.abs((during[during.length >> 1].place[0] - degrees + 540) % 360 - 180) < 23 ? 0.5 : 0)];
      }).sort((a, b) => b[1] - a[1])[0];
      if (count >= 3) result.faceInstead = directionName(facing);
    }
  }
  if (tooWeak(object, view)) return result;
  for (let days = 1; days <= 60; days += 1) {
    const date = addDays(view.date, days);
    if ((look({ ...view, date }, 15)?.clear.length ?? 0) >= 2) return { ...result, nextDate: date };
  }
  return result;
}

// Drawing -----------------------------------------------------------------------------------------
export type Dot = [x: number, y: number, magnitude: number, colour: number];
const sky = skyJson as unknown as { stars: [number, number, number, number][]; lines: [number, number][][] };

/** Stars and constellation lines at one instant, as shares of the view's width and degrees of height. */
export function drawSky(view: View, time: number): { stars: Dot[]; lines: [number, number, number, number][] } {
  const place = starPlacer(view.city, new Date(time));
  const locate = (ra: number, dec: number): [number, number] => {
    const [azimuth, altitude] = place(ra, dec);
    return [across(view, azimuth), altitude];
  };
  const near = ([x, y]: [number, number]) => x > -0.15 && x < 1.15 && y > -5 && y < 75;
  return {
    stars: sky.stars.flatMap(([ra, dec, mag, ci]): Dot[] => {
      const [x, y] = locate(ra, dec);
      return x >= 0 && x <= 1 && y > 3 && y < 68 ? [[x, y, mag, ci]] : [];
    }),
    lines: sky.lines.flatMap((line) => {
      const points = line.map(([ra, dec]) => locate(ra, dec));
      return points.slice(1).flatMap((point, index): [number, number, number, number][] => (near(point) && near(points[index]) ? [[...points[index], ...point]] : []));
    }),
  };
}

/** Degrees above eye level of a roof `floors` higher and `distance` metres away. */
export const FLOOR_METRES = 3;
export const roofAngle = (floors: number, distance: number) => Math.round(Math.atan((floors * FLOOR_METRES) / distance) / RAD);
