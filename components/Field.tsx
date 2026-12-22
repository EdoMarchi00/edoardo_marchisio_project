'use client';

import { memo, useEffect, useState } from 'react';
import { equatorOf, getObject } from '@/lib/sky/engine';
import type { View } from '@/lib/sky/view';

const tint = (colour: number) => (colour > 1.2 ? 'warm' : colour > 0.7 ? 'cream' : colour < 0 ? 'blue' : undefined);
type Star = [number, number, number, number];
interface Fields { fields: Record<string, Star[]>; belt: Star[] }
let loading: Promise<Fields> | null = null;
let ready: Fields | null = null;
// 108 KB of faint stars, loaded once the page is on screen.
const load = () => { loading ??= import('@/data/fields.json').then((file) => (ready = file.default as unknown as Fields)); return loading; };

export const Field = memo(function Field({ id, view, time }: { id: string; view?: View; time?: number }) {
  const [data, setData] = useState<Fields | null>(ready);
  useEffect(() => { if (!data) void load().then(setData); }, [data]);
  const object = getObject(id)!;
  let stars: Star[] = [];
  if (data && object.body && view && time) {
    const [ra, dec] = equatorOf(object, view.city, new Date(time));
    stars = data.belt.flatMap(([starRa, starDec, magnitude, colour]): Star[] => {
      const x = -((starRa - ra + 36) % 24 - 12) * 15 * Math.cos(dec * Math.PI / 180);
      const y = starDec - dec;
      return Math.hypot(x, y) < 4.6 ? [[x, y, magnitude, colour]] : [];
    });
  } else if (data && !object.body) stars = data.fields[id] ?? [];
  const cloud = object.kind === 'nebula' || object.kind === 'galaxy' || object.kind === 'globular';
  // Smaller than the catalogue's size: by eye only the bright middle shows.
  const size = Math.min(object.kind === 'galaxy' ? 0.7 : 0.34, Math.max(0.09, (object.size ?? 0) / 150));
  return (
    <svg className="pane" viewBox="-3.2 -3.2 6.4 6.4" aria-hidden="true">
      <g className="stars">{stars.map(([x, y, magnitude, colour], index) => <circle key={index} className={tint(colour)} cx={x.toFixed(2)} cy={(-y).toFixed(2)} r={Math.max(0.018, 0.13 - magnitude * 0.0145).toFixed(3)} />)}</g>
      {cloud && <ellipse className="glow" rx={size} ry={size * (object.kind === 'galaxy' ? 0.45 : 0.85)} transform={object.kind === 'galaxy' ? 'rotate(-35)' : undefined} />}
      {object.kind === 'planet' && <circle className={id === 'mars' ? 'warm' : 'cream'} r=".12" />}
      {object.kind === 'moon' && <circle className="moon" r=".27" />}
    </svg>
  );
});
