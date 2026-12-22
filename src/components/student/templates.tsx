import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { OfflineBanner } from './OfflineBanner';
import { StudentBar, type BackLink } from './StudentBar';

interface PageProps {
  back?: BackLink;
  children: ReactNode;
  /** Sticky bottom action zone on phones. */
  actions?: ReactNode;
}

function Actions({ children, onSheet }: { children: ReactNode; onSheet?: boolean }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-(--z-sticky) mt-auto bg-gradient-to-t from-70% to-transparent pt-6 pb-safe',
        onSheet ? 'from-surface md:static md:pb-0' : 'from-bg',
      )}
    >
      <div className="grid gap-2">{children}</div>
    </div>
  );
}

/** T1 — Student focus: one focal block, centred column, actions at the bottom. */
export function FocusPage({ back, children, actions }: PageProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <StudentBar back={back} />
      <main id="main" className="mx-auto flex w-full max-w-(--student-column) flex-1 flex-col px-4 pt-4">
        <OfflineBanner />
        <div className="flex flex-1 flex-col gap-10 py-6">{children}</div>
        {actions ? <Actions>{actions}</Actions> : null}
      </main>
    </div>
  );
}

interface FormPageProps extends PageProps {
  title: string;
  /** Under the title, e.g. a Stepper. */
  meta?: ReactNode;
  intro?: ReactNode;
}

/** T3 — Student form: title on ink, the form on a paper sheet. */
export function FormPage({ back, title, meta, intro, children, actions }: FormPageProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <StudentBar back={back} />
      <main id="main" className="mx-auto flex w-full max-w-(--student-column) flex-1 flex-col md:px-4 md:pb-10">
        <div className="px-4 pt-4 pb-6 md:px-0">
          <OfflineBanner />
          {meta ? <div className="mt-2 mb-4">{meta}</div> : null}
          <h1 className="text-title-lg font-bold">{title}</h1>
          {intro ? <p className="mt-2 text-body-lg text-fg-muted">{intro}</p> : null}
        </div>
        <div
          data-surface="paper"
          className="flex flex-1 flex-col rounded-t-xl bg-surface px-5 pt-6 text-fg md:flex-none md:rounded-xl md:px-7 md:pb-7"
        >
          <div className="grid gap-6">{children}</div>
          {actions ? <Actions onSheet>{actions}</Actions> : null}
        </div>
      </main>
    </div>
  );
}

/** T4 — Student status: a paper focal card, then detail on ink. */
export function StatusPage({ back, children, actions, detail }: PageProps & { detail?: ReactNode }) {
  return (
    <FocusPage back={back} actions={actions}>
      <section data-surface="paper" className="rounded-xl bg-surface p-5 text-fg sm:p-7">
        {children}
      </section>
      {detail}
    </FocusPage>
  );
}
