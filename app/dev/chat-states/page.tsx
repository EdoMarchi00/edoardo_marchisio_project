import { notFound } from 'next/navigation';
import { States } from './States';

// Every state of the chat with sample content, for design review. Development only.
export default function ChatStatesPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <States />;
}
