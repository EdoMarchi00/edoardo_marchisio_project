import * as Astronomy from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { checkObject, clock, findObject, getObject, instant, nightOf, objects, placeOf, planNight, roofAngle } from '@/lib/sky/engine';
import { changesBetween, exampleView, fromQuery, toQuery, TURIN, validDate, type View } from '@/lib/sky/view';

const night: View = { ...exampleView('2026-12-22'), start: '18:30', roofs: [34, 15, 17, 14, 38] };

describe('positions', () => {
  it('agrees with Astronomy Engine on a star of date, within a tenth of a degree', () => {
    const date = new Date('2026-12-22T20:00:00Z');
    const observer = new Astronomy.Observer(TURIN.lat, TURIN.lon, 0);
    const star = getObject('betelgeuse')!;
    Astronomy.DefineStar(Astronomy.Body.Star1, star.ra!, star.dec!, 1000);
    const { ra, dec } = Astronomy.Equator(Astronomy.Body.Star1, date, observer, true, true);
    const reference = Astronomy.Horizon(date, observer, ra, dec, '');
    const [azimuth, altitude] = placeOf(star, TURIN, date);
    expect(azimuth).toBeCloseTo(reference.azimuth, 1);
    expect(altitude).toBeCloseTo(reference.altitude, 1);
  });
  it('reads wall clocks across time zones and clock changes', () => {
    expect(instant('2026-12-22', '18:30', 'Europe/Rome').toISOString()).toBe('2026-12-22T17:30:00.000Z');
    expect(instant('2026-07-01', '22:00', 'America/New_York').toISOString()).toBe('2026-07-02T02:00:00.000Z');
    expect(clock(new Date('2026-12-22T17:30:00Z'), 'Asia/Kolkata')).toBe('23:00');
  });
  it('turns floors and distance into an angle', () => {
    expect(roofAngle(2, 20)).toBe(17);
    expect(roofAngle(0, 20)).toBe(0);
  });
});

describe('the plan', () => {
  const plan = planNight(night);
  it('orders five objects in the hours asked for', () => {
    expect(plan.stops).toHaveLength(5);
    expect(plan.from).toBe('18:30');
    expect(plan.to).toBe('22:00');
    expect(plan.moon.lit).toBe(97);
    for (const stop of plan.stops) expect(stop.fromAt <= stop.at && stop.at <= stop.untilAt).toBe(true);
    expect(plan.stops.map((stop) => stop.at)).toEqual([...plan.stops.map((stop) => stop.at)].sort((a, b) => a - b));
    expect(plan.stops.map((stop) => stop.id)).toEqual(expect.arrayContaining(['moon', 'pleiades', 'orion-nebula', 'saturn']));
  });
  it('never plans an object behind a roof, above the ceiling or outside the view', () => {
    for (const facing of [0, 45, 90, 135, 180, 225, 270, 315]) {
      for (const date of ['2026-12-22', '2026-04-10', '2026-07-15', '2026-10-05']) {
        const view: View = { ...night, date, facing, start: 'dusk', instrument: 'telescope', light: 'suburb' };
        for (const stop of planNight(view).stops) {
          const [azimuth, altitude] = placeOf(getObject(stop.id)!, view.city, new Date(stop.at));
          expect(Math.abs((azimuth - facing + 540) % 360 - 180)).toBeLessThanOrEqual(60);
          expect(altitude).toBeLessThan(view.ceiling);
          expect(altitude).toBeGreaterThan(Math.min(...view.roofs));
        }
      }
    }
  });
  it('gives no object twice and respects the limit and the exclusions', () => {
    const short = planNight(night, { max: 3, exclude: ['moon'] });
    expect(short.stops).toHaveLength(3);
    expect(short.stops.some((stop) => stop.id === 'moon')).toBe(false);
    expect(new Set(short.stops.map((stop) => stop.id)).size).toBe(3);
  });
  it('explains why Andromeda is missing', () => {
    const check = checkObject(night, getObject('andromeda')!);
    expect(check).toMatchObject({ visible: false, reason: 'behind', faceInstead: 'West' });
  });
  it('says when a higher roof hides the lot', () => {
    const wall = planNight({ ...night, roofs: [55, 55, 55, 55, 55], ceiling: 56 });
    expect(wall.stops).toHaveLength(0);
    expect(wall.missing.length).toBeGreaterThan(0);
  });
  it('makes no plan where the night stays bright', () => {
    const oslo = { id: 1, name: 'Tromsø', country: 'Norway', lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' };
    expect(planNight({ ...night, city: oslo, date: '2026-06-21' }).dark).toBe(false);
    expect(planNight({ ...night, city: oslo }).dark).toBe(true);
  });
  it('starts at dusk when the hour asked for is still light', () => {
    const june = nightOf({ ...night, date: '2026-06-21', start: '20:00' })!;
    expect(june.startsLate).toBe(true);
  });
});

describe('the link', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const read = (query: string, city = TURIN) => fromQuery(Object.fromEntries(new URLSearchParams(query)), city, now);
  it('round trips a view', () => {
    const view = { ...night, date: '2027-01-08', ceiling: 50 };
    expect(read(toQuery(view, '2026-12-22'))).toEqual(view);
  });
  it('survives nonsense', () => {
    expect(read('d=2026-02-31&s=99:99&m=abc&f=-4&r=1.2&i=laser&l=moonbase')).toEqual({ ...exampleView('2026-12-22'), facing: 0 });
    expect(validDate('2026-02-30', '2026-12-22')).toBe(false);
  });
  it('lists what changed', () => {
    expect(changesBetween({ ...night, roofs: [34, 15, 11, 14, 38] }, night)).toEqual([{ label: 'Building across', from: '11°', to: '17°' }]);
  });
});

describe('names', () => {
  it.each([['M31', 'andromeda'], ['the Andromeda galaxy', 'andromeda'], ['Messier 42', 'orion-nebula'], ['pleiades', 'pleiades'], ['Seven Sisters', 'pleiades'], ['ORION NEBULA', 'orion-nebula'], ['M4', undefined], ['xyz', undefined]])('%s', (text, id) => {
    expect(findObject(text)?.id).toBe(id);
  });
  it('has a description for every object', () => {
    for (const object of objects) expect(object.eye ?? object.bin ?? object.tel).toBeTruthy();
  });
});
