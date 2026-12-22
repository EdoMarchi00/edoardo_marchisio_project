'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiConnect, answeringState } from '@tensorpass/aiconnect';
import { AiConnectProvider, builtInMessages, useAiChat, useAiConnect } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import { chatPolicy } from '@/lib/ai/chatPolicy.mjs';
import { tieToPage, type PlanFromChat, type Work } from '@/lib/ai/viewTools';
import type { Missing } from '@/lib/sky/engine';
import type { Change } from '@/lib/sky/view';
import { ChatView, type Gate } from './ChatView';

interface Props {
  readPage: () => PlanFromChat; onPlan: (plan: PlanFromChat) => void; onWork: (work: Work) => void; onAsk: () => void; changes: Change[] | null; onUndo: () => void;
  draft: { text: string; count: number }; today: string; missing: Missing[];
}

const messages = { ...builtInMessages.en, title: 'Answer with your own AI' };

export default function Chat(props: Props) {
  const [client] = useState(() => new AiConnect({ siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY, signInCallback: '/aiconnect/callback' }));
  return (
    <div className="aiconnect" data-aic-theme="dark">
      <AiConnectProvider client={client} messages={messages}><Conversation {...props} /></AiConnectProvider>
    </div>
  );
}

// The MCP client loads with the first question: most visitors only use the page.
function siteTools() {
  let source: Promise<import('@tensorpass/aiconnect').McpToolSource> | null = null;
  const get = () => {
    source ??= import('@tensorpass/aiconnect/mcp').then(({ McpToolSource }) => new McpToolSource('/api/mcp', 'BetweenRoofs'));
    source.catch(() => { source = null; });
    return source;
  };
  return {
    listTools: async (options?: { signal?: AbortSignal }) => (await get()).listTools(options),
    callTool: async (name: string, args: Record<string, unknown>, options?: { signal?: AbortSignal }) => (await get()).callTool(name, args, options),
  };
}

const FREE_ENDED = new Set(['free_used', 'free_busy', 'free_refused']);

function Conversation({ readPage, onPlan, onWork, onAsk, changes, onUndo, draft, today, missing }: Props) {
  const { client, state, openPicker } = useAiConnect();
  const tools = useMemo(() => tieToPage(siteTools(), readPage, onPlan, onWork), [readPage, onPlan, onWork]);
  const [system] = useState(() => `${chatPolicy.instructions}\n\nToday is ${new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(new Date(today))} ${today}.`);
  const { turns, send, stop, reset, dropFailedTurn, busy, error, refusal, failure, linkAllowed } = useAiChat({ system, tools, guards: chatPolicy, toolImages: false });

  // A question asked before anything can answer it waits here, and goes out once an account is connected.
  const [waiting, setWaiting] = useState<string | null>(null);
  const waitingNow = useRef<string | null>(null);
  const hold = useCallback((question: string | null) => { waitingNow.current = question; setWaiting(question); }, []);
  const ask = useCallback((question: string) => {
    const text = question.trim();
    if (!text) return;
    if (answeringState(client.state)) {
      onAsk();
      void send(text);
      return;
    }
    hold(text);
    if (client.state.status === 'disconnected' || client.state.status === 'error') void client.connect();
  }, [client, hold, onAsk, send]);

  useEffect(() => client.subscribe((next) => {
    if (waitingNow.current === null) return;
    if (answeringState(next)) {
      const question = waitingNow.current;
      hold(null);
      onAsk();
      void send(question);
    }
  }), [client, hold, onAsk, send]);

  // Another account must not receive what this one was asked. The SDK keeps the turns (tensorpass/aiconnect#639).
  const answering = useRef<string | null>(null);
  useEffect(() => client.subscribe((next) => {
    const account = next.status === 'connected' ? `${next.providerName} ${next.account ?? 'wallet'}` : null;
    if (answering.current && answering.current !== account) reset();
    answering.current = account;
  }), [client, reset]);

  // The free answers can end on the question itself: keep it for after the sign in.
  useEffect(() => {
    const last = turns.at(-1);
    if (refusal && FREE_ENDED.has(refusal) && last?.failed && !last.answer) {
      dropFailedTurn();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the refusal arrives from outside React
      hold(last.question);
    }
  }, [refusal, turns, dropFailedTurn, hold]);

  useEffect(() => { if (failure) console.error('The answer failed:', failure.code, failure.cause); }, [failure]);

  const askAgain = useCallback(() => {
    const question = turns.at(-1)?.question ?? '';
    dropFailedTurn();
    ask(question);
  }, [ask, dropFailedTurn, turns]);

  const free = state.status === 'noWallet' ? state.free : undefined;
  const failedSignIn = state.status === 'noWallet' ? state.signInFailure : undefined;
  let gate: Gate | null = null;
  if (state.status === 'signingIn') gate = { kind: 'signingIn', cancel: () => { client.cancelSignIn(); hold(null); } };
  else if (state.status === 'connecting') gate = { kind: 'approve' };
  else if (state.status === 'error' && waiting !== null) gate = { kind: 'refused', retry: () => void client.connect(), cancel: () => hold(null) };
  else if (state.status === 'noWallet' && (free?.ended || waiting !== null)) {
    gate = {
      kind: free?.ended ? (free.ended === 'free_used' ? 'used' : 'paused') : 'connect',
      signIn: client.webAccounts.includes('tensorpass') ? () => void client.signIn('tensorpass') : undefined,
      ownAi: openPicker, failed: Boolean(failedSignIn),
    };
  }

  const who = state.status === 'connected'
    ? `Answered by your ${state.providerName} account, on your plan. Between Roofs pays nothing${state.account ? '.' : ' and never sees your key.'}`
    : free ? "Answered by TensorPass's free models, which may train on your question. After 3 answers it runs on your own AI account, on your plan."
      : 'Answered by your own AI account, on your plan. You connect it when you ask. Between Roofs pays nothing.';

  return (
    <ChatView who={who} turns={turns} busy={busy} error={error} gate={gate} waiting={waiting} left={free?.session ? free.left : null} linkAllowed={linkAllowed}
      changes={changes} onUndo={onUndo} onAsk={ask} onStop={stop} onAskAgain={askAgain} onReset={turns.length ? reset : undefined}
      onSignOut={state.status === 'connected' ? () => void (state.account ? client.signOut() : client.disconnect()) : undefined}
      draft={draft} missing={missing} />
  );
}
