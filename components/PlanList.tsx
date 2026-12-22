'use client';

import Link from 'next/link';
import { useState, ViewTransition } from 'react';
import type { Plan } from '@/lib/sky/engine';
import type { View } from '@/lib/sky/view';
import { Field } from './Field';
import type { Sources } from './Site';

const COUNT = ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things', 'Six things', 'Seven things', 'Eight things'];
const longDate = (date: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

interface Props { view: View; plan: Plan; sources: Sources; shown: number | null; live: string; onPoint: (id: string | null) => void; onTime: (time: number) => void; onAsk: (text: string) => void }

export function PlanList({ view, plan, sources, shown, live, onPoint, onTime, onAsk }: Props) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };
  const { moon } = plan;
  const moonLine = !moon.up ? 'The Moon is not up during your plan, so faint objects have a chance.'
    : moon.lit > 50 ? `The Moon is ${moon.lit}% lit. It hides faint objects, so this plan keeps to bright ones.` : `The Moon is ${moon.lit}% lit, too thin to hide much.`;

  return (
    <section className="plan" aria-labelledby="plan-title">
      <header>
        <h2 id="plan-title">{plan.stops.length ? `${COUNT[plan.stops.length]} to see from your balcony` : 'Nothing fits this gap'}</h2>
        <p>
          {plan.stops.length ? moonLine : plan.dark ? 'Lower a roof, turn to another side, or stay out longer.' : 'It does not get dark in these hours. Pick a later start or another night.'}
          {plan.startsLate && ` It is still light at ${view.start}, so the plan starts at ${plan.from}.`}
        </p>
      </header>
      <ol className="windows">
        {plan.stops.map((stop) => (
          <li key={stop.id} className={live.split(' ').includes(stop.id) ? 'live' : undefined} onPointerEnter={() => onPoint(stop.id)} onPointerLeave={() => onPoint(null)} onFocus={() => onPoint(stop.id)} onBlur={() => onPoint(null)}>
            <ViewTransition name={`window-${stop.id}`} share="window" default="none"><Field id={stop.id} view={view} time={stop.at} /></ViewTransition>
            <button type="button" className="time" aria-pressed={shown === stop.at} onClick={() => onTime(stop.at)}><span className="hidden">Show the sky at </span>{stop.time}</button>
            <h3><Link href={`/object/${stop.id}`} prefetch={false}>{stop.name}</Link></h3>
            <p>{stop.look}</p>
            <p className="where">{stop.where}</p>
          </li>
        ))}
      </ol>
      {plan.stops.length > 0 && <p className="note">Each window is 6.5° of real sky, the width of 10×50 binoculars. It is lit while its object is in your gap. Point at one to see its way across the sky, press a time to go there.</p>}

      {plan.also.length > 0 && (
        <section className="out">
          <h2>Also in your gap</h2>
          <ul className="also">{plan.also.slice(0, 8).map((item) => <li key={item.id}><Link href={`/object/${item.id}`} prefetch={false}>{item.name}</Link> {item.from} to {item.until}</li>)}</ul>
        </section>
      )}
      {plan.missing.length > 0 && (
        <section className="out">
          <h2>Not in your gap</h2>
          <dl>
            {plan.missing.map((item) => (
              <div key={item.id}>
                <dt>{item.name}</dt>
                <dd>{item.why} <button type="button" className="ask-about" onClick={() => onAsk(`When can I see ${/^(Moon|Coathanger|Pleiades|Hyades)$|(Cluster|Galaxy|Nebula)$/.test(item.name) && !item.name.includes("'") ? 'the ' : ''}${item.name} from here?`)}>Ask when<span className="hidden"> to see {item.name}</span></button></dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <footer>
        <p><button type="button" className="line" onClick={copy}>Copy a link to this plan</button> <span role="status">{copied === 'yes' ? 'Link copied.' : copied === 'failed' ? 'The browser refused. Copy the address bar instead.' : ''}</span></p>
        <p>Computed for {view.city.name}, {longDate(view.date)}. Roof heights are estimates, so times near a roof can be off by several minutes. The site does not know the weather. Never point binoculars or a telescope at the Sun.</p>
        <p>Data updated {longDate(sources.updated)}: {sources.sources.map((source, index) => <span key={source.name}>{index > 0 && ', '}<a href={source.url}>{source.name}</a> ({source.what}, {source.licence})</span>)}. Descriptions are written by hand for this site.</p>
      </footer>
    </section>
  );
}
