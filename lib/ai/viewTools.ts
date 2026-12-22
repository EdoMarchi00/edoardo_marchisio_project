// The site's tools as the chat sees them, tied to the view on the page.
// Going out: every field the model leaves out of a call is filled from the page, so "and tomorrow?" works
// even with a small model. Coming back: a new plan is handed to the page before the model reads it.
import { isToolError, type ToolSource } from '@tensorpass/aiconnect';
import type { PlanOptions } from '@/lib/sky/engine';
import { directionName, fromQuery, type City, type View } from '@/lib/sky/view';

export interface PlanFromChat { view: View; options: PlanOptions }
/** What the chat is doing to the buildings, for the scene to show while it happens. */
export type Work = { measured: number } | { raising: number[] };
const ROOF_FIELDS: Record<string, number[]> = { roof_left: [0, 1], roof_across: [2], roof_right: [3, 4] };
const TIED = new Set(['plan_night', 'check_object']);

/** Drops what small models send for "nothing": null, empty text, empty lists. */
const said = (args: Record<string, unknown>) => Object.fromEntries(Object.entries(args)
  .filter(([, value]) => value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && !value.length)));

export function pageArguments(name: string, { view, options }: PlanFromChat): Record<string, unknown> {
  return {
    city: String(view.city.id), date: view.date, start_time: view.start, minutes: view.minutes, roofs: view.roofs, ceiling: view.ceiling, instrument: view.instrument, sky: view.light,
    // A link may hold any angle. The tool takes the eight named directions.
    facing: directionName(view.facing).toLowerCase(),
    ...(name === 'plan_night' && { max_objects: options.max ?? 5, exclude: options.exclude }),
  };
}

export function tieToPage(source: ToolSource, readPage: () => PlanFromChat, onPlan: (plan: PlanFromChat) => void, onWork?: (work: Work) => void): ToolSource {
  return {
    async listTools(options) {
      const tools = await source.listTools(options);
      return tools.map((tool) => {
        const properties = { ...(tool.inputSchema.properties as Record<string, unknown> | undefined) };
        delete properties.roofs;
        delete properties.ceiling;
        return { ...tool, inputSchema: { ...tool.inputSchema, properties } };
      });
    },
    async callTool(name, args, options) {
      const complete = TIED.has(name) ? said({ ...pageArguments(name, readPage()), ...said(args) }) : said(args);
      // Only what the model named, so a building lights up because the visitor spoke of it.
      const raising = name === 'plan_night' ? Object.keys(said(args)).flatMap((field) => ROOF_FIELDS[field] ?? []) : [];
      if (raising.length) onWork?.({ raising });
      const result = await source.callTool(name, complete, options);
      if (name === 'estimate_roof' && typeof result === 'string' && !isToolError(result) && !options?.signal?.aborted) {
        const degrees = /"degrees":(\d+)/.exec(result)?.[1];
        if (degrees) onWork?.({ measured: Number(degrees) });
      }
      if (name !== 'plan_night' || typeof result !== 'string' || isToolError(result) || options?.signal?.aborted) return result;
      try {
        const { apply, ...forModel } = JSON.parse(result) as { apply: { query: string; city: City; max: number; exclude: string[] } };
        onPlan({ view: fromQuery(Object.fromEntries(new URLSearchParams(apply.query)), apply.city), options: { max: apply.max, exclude: apply.exclude } });
        return JSON.stringify(forModel);
      } catch {
        return result;
      }
    },
  };
}
