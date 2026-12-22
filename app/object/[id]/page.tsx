import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Field } from '@/components/Field';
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
      <p><Link href="/">Between Roofs</Link></p>
      <h1>{object.name}</h1>
      <p className="where">{object.aka ? `Also called ${object.aka}. ` : ''}Kind: {KIND[object.kind]}.</p>
      {!object.body && <figure><Field id={object.id} /><figcaption>Its real star field, 6.5° wide, north up. This is the width of 10×50 binoculars.</figcaption></figure>}
      <dl>
        {looks.map(([label, look]) => <div key={label}><dt>{label}</dt><dd>{look ? `${look[1]} ${SKY[look[0]]}` : 'Not a good target.'}</dd></div>)}
      </dl>
      {object.faint && <p>Bright moonlight hides it. Choose a night when the Moon is thin or down.</p>}
      <p><Link href="/">See if it crosses your gap tonight</Link></p>
      <p className="where">Position: {object.source}. The description is written by hand for this site.</p>
    </main>
  );
}
