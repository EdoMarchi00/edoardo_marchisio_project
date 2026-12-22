'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

const KEY = 'between-roofs:view';
/** Keeps the view for the way back from an object's page. */
export function keepView(query: string) {
  try { sessionStorage.setItem(KEY, query); } catch { /* storage is off: the way back opens the example */ }
}

/** The way back to the visitor's own view, not to the example. */
export function HomeLink({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Link href="/" prefetch={false} onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      let query: string | null = null;
      try { query = sessionStorage.getItem(KEY); } catch { /* storage is off */ }
      if (query) { event.preventDefault(); router.push(`/?${query}`); }
    }}>{children}</Link>
  );
}
