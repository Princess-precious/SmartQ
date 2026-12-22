import type { ReactNode } from 'react';
import { Figure } from '@/components/ui/Figure';

interface SystemMessageProps {
  /** Big word or code, e.g. "404". */
  figure: string;
  unit?: string;
  title: string;
  /** What happened. */
  children: ReactNode;
  /** What to do: one primary action, optionally one secondary. */
  actions: ReactNode;
}

/** T10 — system page body: a big figure, what happened, what to do. */
export function SystemMessage({ figure, unit, title, children, actions }: SystemMessageProps) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-8 py-10">
      <Figure size="lg" parts={[{ value: figure, unit }]} spoken={unit ? `${figure} ${unit}` : figure} />
      <div>
        <h1 className="text-title font-semibold">{title}</h1>
        <div className="mt-2 max-w-[40ch] text-body-lg text-fg-muted">{children}</div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">{actions}</div>
    </div>
  );
}
