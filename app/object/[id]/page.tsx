import type { Metadata } from 'next';
import { ViewTransition } from 'react';
import { notFound } from 'next/navigation';
import { Field } from '@/components/Field';
import { HomeLink } from '@/components/HomeLink';
import { getObject, type SkyObject } from '@/lib/sky/engine';

type Props = { params: Promise<{ id: string }> };
const KIND: Record<SkyObject['kind'], string> = { moon: 'the Moon', planet: 'planet', cluster: 'star cluster', globular: 'globular cluster, a ball of very old stars', nebula: 'cloud of gas', galaxy: 'galaxy', double: 'double star', star: 'star' };
const SKY = { city: 'Works from a city.', suburb: 'Needs a suburb or darker.', country: 'Needs a dark countryside sky.' };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const object = getObject((await params).id);
  return object ? { title: `${object.name}: what you will see`, description: (object.bin ?? object.eye ?? object.tel)![1] } : {};
}

export default async function ObjectPage({ params }: Props) {
  const object = getObject((await params).id);
  if (!object) notFound();
  const looks = [['By eye', object.eye], ['In binoculars', object.bin], ['In a small telescope', object.tel]] as const;
  return (
    <main className="page">
      <p><HomeLink>Between Roofs</HomeLink></p>
      <h1>{object.name}</h1>
      <p className="where">{object.aka ? `Also called ${object.aka}. ` : ''}Kind: {KIND[object.kind]}.</p>
      <figure>
        <ViewTransition name={`window-${object.id}`} share="window" default="none"><Field id={object.id} /></ViewTransition>
        <figcaption>{object.body ? 'A window 6.5° wide, the width of 10×50 binoculars. It moves among the stars from night to night, so they are left out here.' : 'Its real star field, 6.5° wide, north up. This is the width of 10×50 binoculars.'}</figcaption>
      </figure>
      <dl>
        {looks.map(([label, look]) => <div key={label}><dt>{label}</dt><dd>{look ? `${look[1]} ${SKY[look[0]]}` : 'Not a good target.'}</dd></div>)}
      </dl>
      {object.faint && <p>Bright moonlight hides it. Choose a night when the Moon is thin or down.</p>}
      <p><HomeLink>See if it crosses your gap tonight</HomeLink></p>
      <p className="where">Position: {object.source}. The description is written by hand for this site.</p>
    </main>
  );
}
