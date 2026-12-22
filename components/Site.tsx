'use client';

import dynamic from 'next/dynamic';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { PlanFromChat } from '@/lib/ai/viewTools';
import { planNight, type Plan, type PlanOptions } from '@/lib/sky/engine';
import { changesBetween, MAX_ROOF, toQuery, type Change, type View } from '@/lib/sky/view';
import { ChatShell } from './ChatView';
import { Controls } from './Controls';
import { PlanList } from './PlanList';
import { Scene } from './Scene';

// The SDK, the chat and the MCP client load after the page is usable.
const Chat = dynamic(() => import('./Chat'), { ssr: false, loading: () => <ChatShell /> });

export interface Sources { updated: string; sources: { name: string; what: string; licence: string; url: string }[] }
interface PageState { view: View; options: PlanOptions }

/** The planned moment with most of the plan in the gap, so the first sky a visitor sees is a full one. */
function busiest({ stops, fromAt }: Plan): number {
  const count = (at: number) => stops.filter((stop) => stop.fromAt <= at && at <= stop.untilAt).length;
  return stops.reduce((best, { at }) => (count(at) >= count(best) ? at : best), stops[0]?.at ?? fromAt);
}

export function Site({ initialView, today, sources }: { initialView: View; today: string; sources: Sources }) {
  const [state, setState] = useState<PageState>({ view: initialView, options: { max: 5, exclude: [] } });
  const { view } = state;
  const current = useRef(state);
  useEffect(() => { current.current = state; }, [state]);

  // While a building grows the skyline moves at once and the plan follows when the browser has time.
  const settled = useDeferredValue(state);
  const plan = useMemo(() => planNight(settled.view, settled.options), [settled]);
  const [picked, setPicked] = useState<{ at: number; instant: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState('');
  const [pointed, setPointed] = useState<string | null>(null);
  const [red, setRed] = useState(false);
  const kept = picked && picked.at >= plan.fromAt && picked.at <= plan.toAt ? picked : null;
  const shown = !plan.dark ? null : kept?.at ?? busiest(plan);
  const goTo = useCallback((at: number, instant = false) => { setPlaying(false); setPicked({ at, instant }); }, []);

  const [draft, setDraft] = useState({ text: '', count: 0 });
  const [changed, setChanged] = useState<{ before: PageState; changes: Change[] } | null>(null);
  const beforeQuestion = useRef<PageState | null>(null);

  const change = useCallback((patch: Partial<View>) => {
    setState((now) => ({ ...now, view: { ...now.view, ...patch } }));
    setChanged(null);
  }, []);

  const raise = useCallback((index: number, by: number) => {
    setState((now) => ({ ...now, view: { ...now.view, roofs: now.view.roofs.map((roof, other) => (other === index ? Math.min(MAX_ROOF, Math.max(0, roof + by)) : roof)) } }));
    setChanged(null);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => window.history.replaceState(null, '', `?${toQuery(view, today)}`), 300);
    return () => clearTimeout(timer);
  }, [view, today]);

  const readPage = useCallback(() => current.current, []);
  const onAsk = useCallback(() => { beforeQuestion.current = current.current; setChanged(null); }, []);
  const onPlan = useCallback(({ view: next, options: nextOptions }: PlanFromChat) => {
    const before = beforeQuestion.current ?? current.current;
    const changes = changesBetween(before.view, next);
    if ((before.options.max ?? 5) !== nextOptions.max) changes.push({ label: 'Objects', from: `up to ${before.options.max ?? 5}`, to: `up to ${nextOptions.max}` });
    current.current = { view: next, options: nextOptions };
    setState(current.current);
    setPicked(null);
    setPlaying(false);
    setChanged(changes.length ? { before, changes } : null);
  }, []);
  const undo = useCallback(() => setChanged((now) => { if (now) setState(now.before); return null; }), []);

  const askAbout = useCallback((text: string) => {
    setDraft((now) => ({ text, count: now.count + 1 }));
  }, []);

  return (
    <>
      <Controls view={view} today={today} red={red} onRed={setRed} onChange={change} />
      <main>
        <Chat readPage={readPage} onPlan={onPlan} onAsk={onAsk} changes={changed?.changes ?? null} onUndo={undo} draft={draft} today={today} missing={plan.missing} />
        <Scene view={view} plan={plan} time={shown} instant={kept?.instant ?? false} playing={playing} red={red} pointed={pointed} onTime={goTo} onPlay={setPlaying} onRoof={raise} onLive={setLive} />
        <PlanList view={settled.view} plan={plan} sources={sources} shown={shown} live={live} onPoint={setPointed} onTime={goTo} onAsk={askAbout} />
      </main>
      <p className="hidden" aria-live="polite">{changed ? 'The plan on the page changed.' : ''}</p>
    </>
  );
}
