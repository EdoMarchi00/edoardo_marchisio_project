import 'server-only';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { checkToolResult } from '@tensorpass/aiconnect';
import { z } from 'zod';
import { chatPolicy } from '@/lib/ai/chatPolicy.mjs';
import { checkObject, findObject, FLOOR_METRES, lookOf, objects, planNight, roofAngle, type SkyObject } from '@/lib/sky/engine';
import { directionName, exampleView, INSTRUMENTS, todayIn, toQuery, validDate, type City, type Instrument, type Light, type View } from '@/lib/sky/view';
import { cityById, searchCities } from './cities';

const READ_ONLY = { readOnlyHint: true, openWorldHint: false, destructiveHint: false, idempotentHint: true };
const FACING = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const;

const fail = (message: string) => ({ isError: true, content: [{ type: 'text' as const, text: message }] });
function reply(value: unknown) {
  const text = JSON.stringify(value);
  return checkToolResult(text, chatPolicy).ok ? { content: [{ type: 'text' as const, text }] } : fail('This result is not available.');
}

const roof = (which: string) => z.number().min(0).max(55).optional().describe(`${which}, in degrees above eye level. 0 is open sky, 17 is a building two floors taller 20 m away, 45 is a wall close by.`);
const viewFields = {
  city: z.string().min(1).max(60).optional().describe('City name, such as "Turin" or "Paris, France", or an id. Only if the visitor names a city.'),
  date: z.string().max(10).regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('The evening the night starts on, as YYYY-MM-DD. Only if the visitor names another night.'),
  start_time: z.string().max(5).regex(/^(dusk|([01]\d|2[0-3]):[0-5]\d)$/).optional().describe('When they go out: "dusk", or local time as HH:MM. Only if the visitor says it.'),
  minutes: z.number().int().min(30).max(600).optional().describe('How long they stay out, in minutes. "One hour" is 60. Only if the visitor says it.'),
  facing: z.enum(FACING).optional().describe('The direction the balcony or window looks to. Only if the visitor says it.'),
  roof_across: roof('Height of the building straight ahead'),
  roof_left: roof('Height of the buildings on the left'),
  roof_right: roof('Height of the buildings on the right'),
  instrument: z.enum(['eye', 'binoculars', 'telescope']).optional().describe('What they look with. "eye" means no instrument. Only if the visitor says it.'),
  sky: z.enum(['city', 'suburb', 'country']).optional().describe('How dark the place is: "city" for street lights all around, "suburb" for few, "country" for none.'),
};
type ViewInput = Partial<z.infer<z.ZodObject<typeof viewFields>>>;
// The page adds these two so that every roof and the balcony above survive a call. A model has no use for them.
const pageFields = {
  roofs: z.array(z.number().min(0).max(55)).length(5).optional().describe('Filled in by the page. Leave it out.'),
  ceiling: z.number().min(30).max(90).optional().describe('Filled in by the page. Leave it out.'),
};
type PageInput = { roofs?: number[]; ceiling?: number };

function buildView(input: ViewInput & PageInput): { view: View; today: string; note?: string } | { problem: string } {
  let city: City | undefined;
  let note: string | undefined;
  if (input.city) {
    const found = /^\d+$/.test(input.city) ? [cityById(Number(input.city))].filter((item) => item !== undefined) : searchCities(input.city, 2);
    if (!found.length) return { problem: `No city of 50,000 people or more matches "${input.city}". Ask the visitor for the nearest larger city.` };
    [city] = found;
    if (found[1]?.name === city.name) note = `Used ${city.name}, ${city.country}, the largest of that name.`;
  }
  const today = todayIn(city?.tz ?? 'Europe/Rome');
  if (input.date && !validDate(input.date, today)) return { problem: `The date must exist and be within a year of today, ${today}.` };
  const base = exampleView(input.date ?? today);
  const roofs = [...(input.roofs ?? base.roofs)];
  if (input.roof_left !== undefined) roofs[0] = roofs[1] = Math.round(input.roof_left);
  if (input.roof_across !== undefined) roofs[2] = Math.round(input.roof_across);
  if (input.roof_right !== undefined) roofs[3] = roofs[4] = Math.round(input.roof_right);
  return {
    today, note,
    view: {
      city: city ?? base.city, date: input.date ?? today, start: input.start_time ?? base.start, minutes: input.minutes ?? base.minutes,
      facing: input.facing ? FACING.indexOf(input.facing) * 45 : base.facing, roofs, ceiling: input.ceiling ?? base.ceiling,
      instrument: (input.instrument ?? base.instrument) as Instrument, light: (input.sky ?? base.light) as Light,
    },
  };
}

const describeView = (view: View) => ({
  city: `${view.city.name}, ${view.city.country}`, date: view.date, start_time: view.start, minutes: view.minutes, facing: directionName(view.facing).toLowerCase(),
  roof_across: view.roofs[2], instrument: INSTRUMENTS[view.instrument], sky: view.light,
});

export function buildMcpServer(origin: string): McpServer {
  const server = new McpServer({ name: 'between-roofs', version: '0.1.0' });
  const page = (object: Pick<SkyObject, 'id'>) => `${origin}/object/${object.id}`;

  server.registerTool('plan_night', {
    title: 'Plan the night',
    description: 'What can be seen from this balcony, in order, with times. Call it for "what can I see", and whenever the visitor changes the city, night, hours, direction, roofs, instrument or number of objects. Send only the fields the visitor talked about: the page fills in the others. The page then shows the new plan. An empty "stops" means nothing fits: read "not_visible" and suggest one change.',
    inputSchema: {
      ...viewFields,
      max_objects: z.number().int().min(1).max(8).optional().describe('How many objects to plan. 5 if left out, 3 for a child.'),
      exclude: z.array(z.string().max(60)).max(8).optional().describe('Names of objects the visitor does not want, such as "Moon".'),
      ...pageFields,
    },
    annotations: READ_ONLY,
  }, async ({ max_objects: max, exclude, ...input }) => {
    const built = buildView(input);
    if ('problem' in built) return fail(built.problem);
    const { view, today, note } = built;
    const skip = (exclude ?? []).flatMap((name) => findObject(name)?.id ?? []);
    const plan = planNight(view, { max: max ?? 5, exclude: skip });
    const query = toQuery(view, today);
    return reply({
      view: describeView(view),
      page_url: `${origin}/?${query}`,
      ...(note && { note }),
      ...(!plan.dark && { problem: 'It does not get dark during these hours. Try another date or a later start.' }),
      ...(plan.startsLate && { note_start: `It is still light at ${view.start}, so the plan starts at ${plan.from}.` }),
      ...(plan.dark && { moon: `${plan.moon.lit}% lit, ${plan.moon.up ? 'up during the plan' : 'not up during the plan'}` }),
      stops: plan.stops.map((stop) => ({ id: stop.id, name: stop.name, time: stop.time, where: stop.where, looks_like: stop.look, url: page(stop) })),
      not_visible: plan.missing.slice(0, 4).map(({ name, why }) => ({ name, why })),
      apply: { query, city: view.city, max: max ?? 5, exclude: skip },
    });
  });

  server.registerTool('check_object', {
    title: 'Check one object',
    description: 'Whether one object can be seen from this balcony during the plan, and if not what hides it, which direction would show it and the next date within 60 days. Call it for "why isn\'t X in my plan" or "when can I see X". It does not change the page.',
    inputSchema: { object: z.string().min(1).max(60).describe('Name or number, such as "Andromeda", "M31" or "Saturn".'), ...viewFields, ...pageFields },
    annotations: READ_ONLY,
  }, async ({ object: name, ...input }) => {
    const object = findObject(name);
    if (!object) return fail(`The site has no object called "${name}". It covers ${objects.length} objects for beginners. Say so, and offer the plan.`);
    const built = buildView(input);
    if ('problem' in built) return fail(built.problem);
    const { faceInstead, nextDate, ...check } = checkObject(built.view, object);
    return reply({ ...check, ...(faceInstead && { visible_facing: faceInstead }), next_date_from_here: nextDate ?? (check.visible ? undefined : 'none within 60 days'), url: page(object) });
  });

  server.registerTool('estimate_roof', {
    title: 'Estimate a roof',
    description: 'Turns "two floors taller, 20 metres away" into the degrees plan_night needs. Count floors from the visitor\'s own floor, not from the street. If the visitor gives no distance, leave it out: an ordinary street is assumed.',
    inputSchema: {
      floors_above: z.number().min(0).max(40).describe('How many floors the building rises above the visitor\'s floor. 0 if it is the same height or lower.'),
      distance_m: z.number().min(3).max(500).optional().describe('Metres to the building. Leave it out if the visitor did not say.'),
    },
    annotations: READ_ONLY,
  }, async ({ floors_above: floors, distance_m: distance }) => reply({
    id: 'roof-estimate', degrees: Math.min(55, roofAngle(floors, distance ?? 20)), url: `${origin}/#roofs`,
    assumed: `${FLOOR_METRES} m for each floor${distance ? '' : ' and a street 20 m wide'}. It is an estimate: times near the roof can be off by several minutes.`,
  }));

  server.registerTool('get_object', {
    title: 'Describe one object',
    description: 'What one object looks like by eye, in binoculars and in a small telescope, with its page. Call it for "what is X" or "what will X look like".',
    inputSchema: { object: z.string().min(1).max(60).describe('Name or number, such as "Pleiades" or "M45".') },
    annotations: READ_ONLY,
  }, async ({ object: name }) => {
    const object = findObject(name);
    if (!object) return fail(`The site has no object called "${name}".`);
    const say = (instrument: Instrument) => (instrument === 'eye' || object[instrument === 'binoculars' ? 'bin' : 'tel'] ? lookOf(object, instrument)?.[1] : undefined) ?? 'Not a good target.';
    return reply({
      id: object.id, name: object.name, also_called: object.aka, kind: object.kind, by_eye: say('eye'), in_binoculars: say('binoculars'), in_a_small_telescope: say('telescope'),
      source: object.source, url: page(object),
    });
  });

  server.registerTool('find_city', {
    title: 'Find a city',
    description: 'Finds the id of a city when its name is shared by several places. Returns at most 5, largest first. An empty list means the site has no such city: ask for the nearest larger one.',
    inputSchema: { query: z.string().min(2).max(60).describe('City name, with the country after a comma if known.') },
    annotations: READ_ONLY,
  }, async ({ query }) => reply(searchCities(query).map((city) => ({ id: city.id, name: city.name, country: city.country, time_zone: city.tz, url: `${origin}/?c=${city.id}` }))));

  return server;
}

