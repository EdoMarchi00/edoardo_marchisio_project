// Builds the files in data/ from the public sources. Run it again with `npm run data`.
// Every source is pinned, so two runs give the same files (GeoNames changes daily and has no versions).
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { catalogue } from '../data/catalogue.mjs';

const HYG = 'c7f7f883fe678cc7680169a50ccd7dcc49b060ce';
const NGC = 'd839b002484f4de9b3c3ead060df2bf12bc1e072';
const CEL = '7e720a3de062059d4c5400a379146a601d9010e0';
const RAW = 'https://raw.githubusercontent.com';
const FILES = {
  'hyg.csv': `${RAW}/astronexus/HYG-Database/${HYG}/hyg/CURRENT/hygdata_v41.csv`,
  'ngc.csv': `${RAW}/mattiaverga/OpenNGC/${NGC}/database_files/NGC.csv`,
  'addendum.csv': `${RAW}/mattiaverga/OpenNGC/${NGC}/database_files/addendum.csv`,
  'lines.json': `${RAW}/ofrohn/d3-celestial/${CEL}/data/constellations.lines.json`,
  'cities.zip': 'https://download.geonames.org/export/dump/cities15000.zip',
  'countries.txt': 'https://download.geonames.org/export/dump/countryInfo.txt',
};

const cache = new URL('../.cache/', import.meta.url);
const out = new URL('../data/', import.meta.url);
mkdirSync(cache, { recursive: true });

await Promise.all(Object.entries(FILES).map(async ([name, url]) => {
  const file = new URL(name, cache);
  if (existsSync(file)) return;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
}));
const read = (name) => readFileSync(new URL(name, cache), 'utf8');
const round = (value, digits) => Number(value.toFixed(digits));

// Stars: [right ascension in hours, declination in degrees, magnitude, colour index]
const [head, ...rows] = read('hyg.csv').trim().split(/\r?\n/).map((line) => line.split(',').map((cell) => cell.replaceAll('"', '')));
const at = Object.fromEntries(head.map((name, index) => [name, index]));
const all = rows.map((row) => ({
  ra: Number(row[at.ra]), dec: Number(row[at.dec]), mag: Number(row[at.mag]), ci: Number(row[at.ci]) || 0, proper: row[at.proper],
})).filter((star) => star.mag > -10).sort((a, b) => a.mag - b.mag);
const pack = (star) => [round(star.ra, 3), round(star.dec, 2), round(star.mag, 1), round(star.ci, 1)];
const stars = all.filter((star) => star.mag <= 4.8).map(pack);

// Objects, joined with the editorial catalogue
const table = (name) => {
  const [names, ...lines] = read(name).trim().split(/\r?\n/).map((line) => line.split(';'));
  return lines.map((line) => Object.fromEntries(names.map((key, index) => [key, line[index]])));
};
const ngc = new Map([...table('ngc.csv'), ...table('addendum.csv')].map((row) => [row.Name, row]));
const sexagesimal = (text) => {
  const [a, b, c] = text.split(':').map((part) => Math.abs(Number(part)));
  return (text.startsWith('-') ? -1 : 1) * (a + b / 60 + c / 3600);
};
const objects = catalogue.map(({ cat, star, ...entry }) => {
  if (cat) {
    const row = ngc.get(cat);
    if (!row) throw new Error(`OpenNGC has no ${cat}`);
    return {
      ...entry, ra: round(sexagesimal(row.RA), 4), dec: round(sexagesimal(row.Dec), 3),
      mag: Number(row['V-Mag'] || row['B-Mag']) || null, size: Number(row.MajAx) || null, source: `OpenNGC ${cat}`,
    };
  }
  if (star) {
    const found = all.find((item) => item.proper === star);
    if (!found) throw new Error(`HYG has no star named ${star}`);
    return { ...entry, ra: round(found.ra, 4), dec: round(found.dec, 3), mag: round(found.mag, 1), size: null, source: 'HYG 4.1' };
  }
  return { ...entry, source: 'Astronomy Engine' };
});

// Star fields 6.5 degrees wide, as in 10x50 binoculars: [degrees left to right, degrees up, magnitude, colour]
const FIELD = 3.35;
const near = (ra, dec) => (star) => Math.abs(star.dec - dec) < FIELD
  && Math.hypot(((star.ra - ra + 36) % 24 - 12) * 15 * Math.cos(dec * Math.PI / 180), star.dec - dec) < FIELD;
const deep = all.filter((star) => star.mag <= 8.5);
const fields = Object.fromEntries(objects.filter((item) => item.ra !== undefined).map((item) => [item.id, deep.filter(near(item.ra, item.dec)).map((star) => [
  round(-(((star.ra - item.ra + 36) % 24 - 12) * 15) * Math.cos(item.dec * Math.PI / 180), 2), round(star.dec - item.dec, 2), round(star.mag, 1), round(star.ci, 1),
])]));
// Moon and planets move, so their field is cut from a belt around the ecliptic
const OBLIQUITY = 23.4393 * Math.PI / 180;
const eclipticLatitude = ({ ra, dec }) => Math.asin(
  Math.sin(dec * Math.PI / 180) * Math.cos(OBLIQUITY) - Math.cos(dec * Math.PI / 180) * Math.sin(OBLIQUITY) * Math.sin(ra * Math.PI / 12),
) * 180 / Math.PI;
const belt = all.filter((star) => star.mag <= 7 && Math.abs(eclipticLatitude(star)) < 9.5).map(pack);

// Constellation lines
const lines = JSON.parse(read('lines.json')).features.flatMap((feature) => feature.geometry.coordinates
  .map((line) => line.map(([ra, dec]) => [round(((ra + 360) % 360) / 15, 3), round(dec, 2)])));

// Cities of 50,000 people or more: [id, name, plain name, country, latitude, longitude, time zone, population]
const unzipOnly = (zip) => { // the archive holds one file: read its place from the zip's own index
  const entry = zip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  const [size, offset] = [zip.readUInt32LE(entry + 20), zip.readUInt32LE(entry + 42)];
  const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28);
  return inflateRawSync(zip.subarray(start, start + size)).toString('utf8');
};
const countries = new Map(read('countries.txt').split(/\r?\n/).filter((line) => line && !line.startsWith('#'))
  .map((line) => line.split('\t')).map((row) => [row[0], row[4]]));
const cities = unzipOnly(readFileSync(new URL('cities.zip', cache))).trim().split('\n').map((line) => line.split('\t'))
  .filter((row) => Number(row[14]) >= 50_000 && row[7] !== 'PPLX').sort((a, b) => Number(b[14]) - Number(a[14]))
  .map((row) => [Number(row[0]), row[1], row[2], countries.get(row[8]) ?? row[8], round(Number(row[4]), 3), round(Number(row[5]), 3), row[17], Number(row[14])]);

const write = (name, value) => {
  writeFileSync(new URL(name, out), JSON.stringify(value));
  console.log(name.padEnd(14), `${Math.round(statSync(new URL(name, out)).size / 1024)} KB`);
};
write('sky.json', { stars, lines });
write('fields.json', { fields, belt });
write('objects.json', objects);
write('cities.json', cities);
write('sources.json', {
  updated: new Date().toISOString().slice(0, 10),
  sources: [
    { name: 'HYG 4.1', what: 'stars', licence: 'CC BY-SA 4.0', url: 'https://github.com/astronexus/HYG-Database', version: HYG.slice(0, 7) },
    { name: 'OpenNGC', what: 'clusters, nebulae and galaxies', licence: 'CC BY-SA 4.0', url: 'https://github.com/mattiaverga/OpenNGC', version: NGC.slice(0, 7) },
    { name: 'd3-celestial', what: 'constellation lines', licence: 'BSD 3-Clause', url: 'https://github.com/ofrohn/d3-celestial', version: CEL.slice(0, 7) },
    { name: 'GeoNames', what: 'cities of 50,000 people or more', licence: 'CC BY 4.0', url: 'https://www.geonames.org/', version: 'cities15000, daily' },
    { name: 'Astronomy Engine', what: 'Sun, Moon, planets and coordinates', licence: 'MIT', url: 'https://github.com/cosinekitty/astronomy', version: '2.1.19' },
  ],
});
console.log(`${stars.length} stars, ${belt.length} in the belt, ${objects.length} objects, ${cities.length} cities`);
