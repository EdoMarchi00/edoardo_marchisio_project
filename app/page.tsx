import { Site } from '@/components/Site';
import { cityById } from '@/lib/server/cities';
import { planNight } from '@/lib/sky/engine';
import { fromQuery, todayIn } from '@/lib/sky/view';
import sources from '@/data/sources.json';

type Query = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const query = Object.fromEntries(Object.entries(await searchParams).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
  const view = fromQuery(query, cityById(Number(query.c)));
  return <Site initialPlan={planNight(view, { max: 5, exclude: [] })} initialView={view} today={todayIn(view.city.tz)} sources={sources} />;
}
