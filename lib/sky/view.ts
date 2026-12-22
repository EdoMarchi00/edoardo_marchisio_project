// A view is everything the plan depends on: a place, a night, a gap between roofs and an instrument.
// The page, the shared link and the MCP tools all speak this one shape.

export interface City { id: number; name: string; country: string; lat: number; lon: number; tz: string }
export type Instrument = 'eye' | 'binoculars' | 'telescope';
export type Light = 'city' | 'suburb' | 'country';

export interface View {
  city: City;
  /** The evening the night starts on, as YYYY-MM-DD. */
  date: string;
  /** 'dusk' or HH:MM. A time before noon belongs to the morning after `date`. */
  start: string;
  minutes: number;
  /** Compass direction the balcony faces, in degrees. */
  facing: number;
  /** Heights in degrees of the five roofs, from left to right. */
  roofs: number[];
  /** Height in degrees where the balcony above hides the sky. */
  ceiling: number;
  instrument: Instrument;
  light: Light;
}

/** How wide the view is, and where each roof starts and ends as a share of that width. */
export const WIDTH = 120;
export const EDGES = [0, 0.15, 0.37, 0.64, 0.76, 1];
export const ROOF_NAMES = ['building on the far left', 'building on the left', 'building across', 'building on the right', 'building on the far right'];
export const ACROSS = 2;
export const MAX_ROOF = 55;
/** The highest altitude the scene draws. */
export const TOP = 66;

export const DIRECTIONS: [number, string][] = [
  [0, 'North'], [45, 'North-east'], [90, 'East'], [135, 'South-east'], [180, 'South'], [225, 'South-west'], [270, 'West'], [315, 'North-west'],
];
export const INSTRUMENTS: Record<Instrument, string> = { eye: 'No instrument', binoculars: '10×50 binoculars', telescope: 'Small telescope' };
export const LIGHTS: Record<Light, string> = { city: 'City', suburb: 'Suburb', country: 'Countryside' };
export const DURATIONS = [60, 120, 210, 300, 420];

export const TURIN: City = { id: 3165524, name: 'Turin', country: 'Italy', lat: 45.07, lon: 7.687, tz: 'Europe/Rome' };
export const exampleView = (date: string): View => ({
  city: TURIN, date, start: 'dusk', minutes: 210, facing: 135, roofs: [8, 6, 7, 5, 8], ceiling: 64, instrument: 'binoculars', light: 'city',
});

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^(dusk|([01]\d|2[0-3]):[0-5]\d)$/;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(value)));

export function validDate(text: string, today: string): boolean {
  if (!DATE.test(text)) return false;
  const day = Date.parse(`${text}T00:00:00Z`);
  // Date.parse rolls 31 February over to March, so the text must survive the round trip.
  return Number.isFinite(day) && new Date(day).toISOString().startsWith(text)
    && Math.abs(day - Date.parse(`${today}T00:00:00Z`)) <= 366 * 86400e3;
}

export function todayIn(tz: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The view as query parameters. A link leaves the date out while it is tonight's. */
export function toQuery(view: View, today: string): string {
  const query = new URLSearchParams({ c: String(view.city.id), s: view.start, m: String(view.minutes), f: String(view.facing), r: view.roofs.join('.'), i: view.instrument, l: view.light });
  if (view.date !== today) query.set('d', view.date);
  if (view.ceiling !== 64) query.set('t', String(view.ceiling));
  return query.toString().replaceAll('%3A', ':');
}

/** Reads a link. A value that makes no sense falls back to the example's, so a broken link still opens. */
export function fromQuery(query: Record<string, string | undefined>, city: City | undefined, now = new Date()): View {
  const place = city ?? TURIN;
  const today = todayIn(place.tz, now);
  const base = exampleView(today);
  const number = (text: string | undefined, low: number, high: number, fallback: number) => (text && Number.isFinite(Number(text)) ? clamp(Number(text), low, high) : fallback);
  const roofs = (query.r ?? '').split('.').map(Number);
  return {
    city: place,
    date: query.d && validDate(query.d, today) ? query.d : today,
    start: query.s && TIME.test(query.s) ? query.s : base.start,
    minutes: number(query.m, 30, 600, base.minutes),
    facing: number(query.f, 0, 359, base.facing),
    roofs: roofs.length === 5 && roofs.every(Number.isFinite) ? roofs.map((roof) => clamp(roof, 0, MAX_ROOF)) : base.roofs,
    ceiling: number(query.t, 30, 90, base.ceiling),
    instrument: query.i && query.i in INSTRUMENTS ? query.i as Instrument : base.instrument,
    light: query.l && query.l in LIGHTS ? query.l as Light : base.light,
  };
}

export const directionName = (azimuth: number) => DIRECTIONS[Math.round((((azimuth % 360) + 360) % 360) / 45) % 8][1];

export interface Change { label: string; from: string; to: string }
/** What differs between two views, in the page's words. */
export function changesBetween(before: View, after: View): Change[] {
  const changes: Change[] = [];
  const add = (label: string, from: string, to: string) => { if (from !== to) changes.push({ label, from, to }); };
  add('City', before.city.name, after.city.name);
  add('Night', before.date, after.date);
  const start = (text: string) => (text === 'dusk' ? 'Dusk' : text);
  add('Start', start(before.start), start(after.start));
  add('Time outside', duration(before.minutes), duration(after.minutes));
  add('Facing', directionName(before.facing), directionName(after.facing));
  ROOF_NAMES.forEach((name, index) => add(name[0].toUpperCase() + name.slice(1), `${before.roofs[index]}°`, `${after.roofs[index]}°`));
  add('Balcony above', `${before.ceiling}°`, `${after.ceiling}°`);
  add('Instrument', INSTRUMENTS[before.instrument], INSTRUMENTS[after.instrument]);
  add('Sky', LIGHTS[before.light], LIGHTS[after.light]);
  return changes;
}

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours} h` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
}
