'use client';

import type { ChatTurn } from '@tensorpass/aiconnect-react';
import { ChatView, type ChatViewProps } from '@/components/ChatView';

const nothing = () => undefined;
const tool = (name: string, result: unknown): ChatTurn['tools'][number] => ({ call: { id: name, name, arguments: {} } as unknown as ChatTurn['tools'][number]['call'], result: result === null ? null : JSON.stringify(result) });
const free = "Answered by TensorPass's free models, which may train on your question. After 3 answers it runs on your own AI account, on your plan.";
const own = 'Answered by your ChatGPT account, on your plan. Between Roofs pays nothing and never sees your key.';
const question = 'Fifth floor, facing south-east. The building across is two floors taller. What can I see tonight?';
const planned = tool('plan_night', { stops: [1, 2, 3, 4, 5] });

const states: [string, Partial<ChatViewProps>][] = [
  ['Never used', { who: free, turns: [] }],
  ['Free answers in use', { who: free, left: 1, turns: [{ question, tools: [tool('estimate_roof', { degrees: 17 }), planned], answer: 'Start with [Saturn](/object/saturn), which leaves your view at 19:40.' }], changes: [{ label: 'Building across', from: '11°', to: '17°' }] }],
  ['Free answers finished', { who: free, waiting: 'And if I stay out until midnight?', turns: [], gate: { kind: 'used', signIn: nothing, ownAi: nothing } }],
  ['Access needed', { who: own, waiting: 'What about tomorrow?', turns: [], gate: { kind: 'approve' } }],
  ['Tool running', { who: own, busy: true, turns: [{ question, tools: [tool('estimate_roof', { degrees: 17 }), tool('plan_night', null)], answer: '' }] }],
  ['No result', { who: own, turns: [{ question: 'Any galaxies in the next hour?', tools: [tool('check_object', { name: 'Andromeda Galaxy', visible: false })], answer: 'No. Andromeda is high in the west, outside your view. It shows from a window facing west.' }] }],
  ['Error', { who: own, error: 'ChatGPT did not answer. Try again in a moment.', turns: [{ question: 'What about tomorrow?', tools: [], answer: '', failed: true }] }],
  ['Stopped answer', { who: own, turns: [{ question: 'Compare tonight with Friday', tools: [planned, tool('plan_night', null)], answer: 'Tonight the Moon is in your gap until 21:40, so', stopped: true }] }],
];

export function States() {
  return (
    <main className="states">
      <style>{'.states{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:32px;padding:28px}.states .chat{margin:0;padding:20px;border:1px solid var(--edge)}.states>section>h1{font-size:22px;margin-bottom:10px}'}</style>
      {states.map(([name, props]) => <section key={name}><h1>{name}</h1><ChatView who="" turns={[]} onAsk={nothing} linkAllowed={() => true} {...props} /></section>)}
    </main>
  );
}
