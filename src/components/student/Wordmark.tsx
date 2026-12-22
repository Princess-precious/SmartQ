import Link from 'next/link';

/** Rounded-square mark with a cut "Q", plus the lowercase name, as in reference 1. */
export function Wordmark({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="-m-1 inline-flex items-center gap-2 rounded-sm p-1 text-fg">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <rect width="22" height="22" rx="6" fill="currentColor" />
        <circle cx="11" cy="10.5" r="4.25" fill="none" stroke="var(--bg)" strokeWidth="2.25" />
        <path d="M13 12.75l3 3.25" stroke="var(--bg)" strokeWidth="2.25" strokeLinecap="round" />
      </svg>
      <span className="text-[17px] leading-none font-semibold tracking-[-0.02em]">smartq</span>
      <span className="sr-only">, home</span>
    </Link>
  );
}
