import Link from 'next/link';

export default function NotFound() {
  return <main className="page"><h1>No page here</h1><p>The address may have a typo. <Link href="/">Go to tonight&apos;s plan</Link></p></main>;
}
