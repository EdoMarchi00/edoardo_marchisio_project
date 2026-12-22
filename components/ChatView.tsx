'use client';

// How the chat looks in every state. It holds no connection: Chat.tsx gives it one, and
// /dev/chat-states gives it samples.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ChatTurn } from '@tensorpass/aiconnect-react';
import { chatPolicy } from '@/lib/ai/chatPolicy.mjs';
import type { Missing } from '@/lib/sky/engine';
import type { Change } from '@/lib/sky/view';

export type Gate =
  | { kind: 'used' | 'paused' | 'connect'; signIn?: () => void; ownAi: () => void; failed?: boolean }
  | { kind: 'approve' }
  | { kind: 'signingIn'; cancel: () => void }
  | { kind: 'refused'; retry: () => void; cancel: () => void };

export interface ChatViewProps {
  who: string; turns: ChatTurn[]; busy?: boolean; error?: string | null; gate?: Gate | null; waiting?: string | null; left?: number | null;
  linkAllowed?: (href: string) => boolean; changes?: Change[] | null; onUndo?: () => void; onAsk?: (question: string) => void; onStop?: () => void;
  onAskAgain?: () => void; onReset?: () => void; onSignOut?: () => void; draft?: { text: string; count: number }; missing?: Missing[];
}

const LOADING = 'Loading the chat. The plan and the controls work without it.';
export const ChatShell = () => <ChatView who={LOADING} turns={[]} />;

export function ChatView({ who, turns, busy, error, gate, waiting, left, linkAllowed, changes, onUndo, onAsk, onStop, onAskAgain, onReset, onSignOut, draft, missing = [] }: ChatViewProps) {
  const id = useId();
  const [text, setText] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const seen = useRef(0);
  useEffect(() => {
    if (!draft?.count || draft.count === seen.current) return;
    seen.current = draft.count;
    setText(draft.text);
    box.current?.focus();
  }, [draft]);

  // A long conversation scrolls inside its own box, so the sky stays near. Bring the newest question up.
  const log = useRef<HTMLDivElement>(null);
  const count = turns.length;
  useEffect(() => {
    const newest = log.current?.querySelector<HTMLElement>('article:last-of-type');
    if (newest) log.current!.scrollTop = newest.offsetTop;
  }, [count]);

  const submit = (question: string) => { if (onAsk && question.trim()) { onAsk(question); setText(''); } };
  const famous = missing.find((item) => item.id === 'andromeda') ?? missing[0];
  const starters = [chatPolicy.sampleQuestions[0], chatPolicy.sampleQuestions[1], ...(famous ? [`Why isn't ${famous.name.replace(/ Galaxy$/, '')} in my plan?`] : [])];
  const last = turns.at(-1);
  const empty = !turns.length && !waiting;

  return (
    <aside id="chat" className="chat" aria-labelledby={`${id}-title`}>
      <div className="talk">
        <header>
          <h2 id={`${id}-title`}>Describe your view</h2>
          <p className="who">{who}{onSignOut && <> <button type="button" className="inline" onClick={onSignOut}>Disconnect</button></>}</p>
        </header>
        <div className="exchange">
          {(!gate || (gate.kind !== 'approve' && gate.kind !== 'signingIn' && !waiting)) && (
            <form className="box" onSubmit={(event) => { event.preventDefault(); submit(text); }}>
              <label className="hidden" htmlFor={`${id}-q`}>Ask about this sky</label>
              <textarea id={`${id}-q`} ref={box} rows={1} maxLength={chatPolicy.maxInputLength} value={text} placeholder="Fourth floor, facing west, a wall on the left"
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (!busy) submit(text); } }} />
              {busy ? <button type="button" className="line" onClick={onStop}>Stop</button> : <button type="submit" className="main" disabled={!onAsk}>Ask</button>}
            </form>
          )}
          {empty && !gate && (
            <div className="starters">
                  {starters.map((question) => <button key={question} type="button" disabled={!onAsk} onClick={() => submit(question)}>{question}</button>)}
            </div>
          )}
          <div ref={log} className="turns" role="log" tabIndex={turns.length ? 0 : undefined} aria-label="Conversation" aria-busy={busy}>
            {turns.map((turn, index) => (
              <article key={index}>
                <p className="ask"><span className="hidden">You asked: </span>{turn.question}</p>
                <Tools turn={turn} live={Boolean(busy) && turn === last} />
                {turn.answer && <div className="answer"><Prose text={turn.answer} linkAllowed={linkAllowed} /></div>}
                {turn.stopped && <p className="who">You stopped this answer. The page shows the last finished plan.</p>}
              </article>
            ))}
            {waiting && <p className="ask"><span className="hidden">Waiting to be sent: </span>{waiting}</p>}
          </div>
          {changes && !busy && (
            <section className="changed" aria-label="Changed on the page">
              <h3>Changed on the page</h3>
              <ul>{changes.map((change) => <li key={change.label}>{change.label}: <s><span className="hidden">was </span>{change.from}</s> <ins><span className="hidden">now </span>{change.to}</ins></li>)}</ul>
              <button type="button" className="line" onClick={onUndo}>Undo</button>
            </section>
          )}

          {error && !gate && (
            <section className="gate" role="alert">
              <h3>The answer did not arrive</h3>
              <p>{error}</p>
              <p className="who">The plan on the page still works, and the controls at the top change it without the chat.</p>
              <button type="button" className="main" onClick={onAskAgain}>Ask again</button>
            </section>
          )}
          {last?.stopped && !busy && !gate && <button type="button" className="line" onClick={onAskAgain}>Ask again</button>}
          {gate && <GateStep gate={gate} waiting={Boolean(waiting)} />}
          {typeof left === 'number' && left > 0 && turns.length > 0 && !busy && <p className="who" role="status">{left === 1 ? '1 free answer left today' : `${left} free answers left today`}</p>}
          {onReset && !busy && <button type="button" className="inline" onClick={onReset}>Start a new conversation</button>}
        </div>
      </div>
    </aside>
  );
}

function GateStep({ gate, waiting }: { gate: Gate; waiting: boolean }) {
  if (gate.kind === 'approve') {
    return <section className="gate" role="status"><h3>Approve this site in AI Wallet</h3><p>AI Wallet is asking if Between Roofs may use your account. {waiting ? 'Your question goes out after you approve.' : ''}</p></section>;
  }
  if (gate.kind === 'signingIn') {
    return <section className="gate" role="status"><h3>Finish signing in</h3><p>The sign in is open in another window. {waiting ? 'Your question goes out when it closes.' : ''}</p><button type="button" className="line" onClick={gate.cancel}>Cancel</button></section>;
  }
  if (gate.kind === 'refused') {
    return (
      <section className="gate" role="alert"><h3>AI Wallet did not connect</h3><p>Without it, nothing was sent and nothing was charged.</p>
        <button type="button" className="main" onClick={gate.retry}>Open AI Wallet again</button><button type="button" className="line" onClick={gate.cancel}>Cancel the question</button></section>
    );
  }
  const title = { used: 'Your 3 free answers are used', paused: 'Free answers are not available now', connect: 'Connect an AI account to ask' }[gate.kind];
  return (
    <section className="gate" aria-label={title}>
      <h3>{title}</h3>
      <p>{waiting ? 'Your question is kept and goes out when you connect an account.' : 'To keep asking, connect an account.'} The plan and the roof controls keep working without one.</p>
      {gate.failed && <p role="alert">The sign in did not go through. Try again, or use another account.</p>}
      {gate.signIn && <button type="button" className="main" onClick={gate.signIn}>Sign in with TensorPass</button>}
      <button type="button" className={gate.signIn ? 'line' : 'main'} onClick={gate.ownAi}>Use my own AI account</button>
    </section>
  );
}

// What the tools did, in the page's words. Names and arguments of the tools stay out of sight.
const RUNNING: Record<string, string> = {
  estimate_roof: 'Measuring the roof', plan_night: 'Checking what crosses your gap', check_object: 'Looking for it in your gap', get_object: 'Reading its page', find_city: 'Finding the city',
};
function outcome(name: string, result: string): string {
  if (result.startsWith('Tool error')) return `${RUNNING[name] ?? 'Working'}: did not work`;
  try {
    const data = JSON.parse(result);
    if (name === 'estimate_roof') return `Estimated the roof: ${data.degrees}°`;
    if (name === 'plan_night') return `Planned the night: ${data.stops.length ? `${data.stops.length} ${data.stops.length === 1 ? 'object' : 'objects'}` : 'nothing fits'}`;
    if (name === 'check_object') return `Checked ${data.name}: ${data.visible ? `in your gap from ${data.from}` : 'not in your gap'}`;
    if (name === 'get_object') return `Read the page on ${data.name}`;
    return data.length ? `Found ${data[0].name}, ${data[0].country}` : 'Found no such city';
  } catch {
    return RUNNING[name] ?? 'Done';
  }
}
function Tools({ turn, live }: { turn: ChatTurn; live: boolean }) {
  const tools = turn.tools.filter((tool) => tool.visible !== false);
  const thinking = live && !turn.answer && tools.every((tool) => tool.result !== null);
  if (!tools.length && !thinking) return null;
  return (
    <ul className="tools">
      {tools.map((tool, index) => {
        const running = tool.result === null;
        return <li key={index}><Mark kind={running ? (live ? 'running' : 'stopped') : tool.result!.startsWith('Tool error') ? 'stopped' : 'done'} />{running ? `${RUNNING[tool.call.name] ?? 'Working'}${live ? '' : ': stopped'}` : outcome(tool.call.name, tool.result!)}</li>;
      })}
      {thinking && <li><Mark kind="running" />{tools.length ? 'Writing the answer' : 'Reading your question'}</li>}
    </ul>
  );
}
const Mark = ({ kind }: { kind: 'done' | 'running' | 'stopped' }) => (
  <svg className={kind} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    {kind === 'done' ? <path d="M1.5 6.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.7" /> : kind === 'running' ? <circle cx="6" cy="6" r="4" /> : <rect x="2.5" y="2.5" width="7" height="7" fill="currentColor" />}
  </svg>
);

/** Paragraphs, lists, bold and links the guards allow. Anything else stays as text, so an answer can never add markup. */
export function Prose({ text, linkAllowed }: { text: string; linkAllowed?: (href: string) => boolean }) {
  const inline = (line: string): ReactNode[] => line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((piece, index) => {
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(piece);
    if (link) return linkAllowed?.(link[2]) ? <a key={index} href={link[2]}>{link[1].replaceAll('**', '')}</a> : link[1];
    return /^\*\*[^*]+\*\*$/.test(piece) ? <strong key={index}>{inline(piece.slice(2, -2))}</strong> : piece;
  });
  return text.split(/\n{2,}/).filter((block) => block.trim()).map((block, index) => {
    const lines = block.split('\n').map((line) => line.replace(/^#{1,6}\s+/, '')).filter((line) => line.trim());
    const bullet = /^\s*(?:[-*•]|\d+[.)])\s+/;
    return lines.every((line) => bullet.test(line))
      ? <ul key={index}>{lines.map((line, item) => <li key={item}>{inline(line.replace(bullet, ''))}</li>)}</ul>
      : <p key={index}>{lines.flatMap((line, item) => [...(item ? [<br key={`b${item}`} />] : []), <span key={item}>{inline(line.replace(bullet, ''))}</span>])}</p>;
  });
}
