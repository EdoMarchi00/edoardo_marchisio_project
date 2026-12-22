import 'server-only';
import citiesJson from '@/data/cities.json';
import type { City } from '@/lib/sky/view';

type Row = [id: number, name: string, ascii: string, country: string, lat: number, lon: number, tz: string, population: number];
const rows = citiesJson as unknown as Row[];
const toCity = ([id, name, , country, lat, lon, tz]: Row): City => ({ id, name, country, lat, lon, tz });
const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\p{M}/gu, '').trim();

const byId = new Map(rows.map((row) => [row[0], row]));
const names = rows.map((row) => [plain(row[1]), plain(row[2]), plain(row[3])] as const);

export const cityById = (id: number): City | undefined => {
  const row = byId.get(id);
  return row && toCity(row);
};

/** Cities whose name starts with the query, exact names first, then by population. "Paris, France" narrows by country. */
export function searchCities(query: string, limit = 5): City[] {
  const [name, country = ''] = query.split(',').map(plain);
  if (name.length < 2) return [];
  const exact: Row[] = [];
  const starts: Row[] = [];
  rows.forEach((row, index) => {
    const [local, ascii, land] = names[index];
    if (country && !land.startsWith(country)) return;
    if (local === name || ascii === name) exact.push(row);
    else if (local.startsWith(name) || ascii.startsWith(name)) starts.push(row);
  });
  return [...exact, ...starts].slice(0, limit).map(toCity);
}
