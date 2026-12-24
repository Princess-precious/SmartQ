'use client';

import { useEffect, useState } from 'react';
import { RequireStudent } from '@/components/student/RequireStudent';
import { FocusPage, StatusPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CheckBadge } from '@/components/ui/CheckBadge';
import { Skeleton } from '@/components/ui/Feedback';
import { KeyValue, KeyValueRow } from '@/components/ui/KeyValue';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { Timeline, type TimelineItem } from '@/components/ui/Timeline';
import { useToast } from '@/components/ui/Toast';
import type { Application, ApplicationEventType, PriorityCode } from '@/domain/types';
import { formatDate, formatShortDate, formatTime } from '@/lib/format';
import { useMyApplication, useServices } from '@/services/react';

const BACK = { href: '/', label: 'Queue' };

const EVENT_TITLE: Record<ApplicationEventType, string> = {
  created: 'Started',
  submitted: 'Submitted',
  info_requested: 'More information requested',
  responded: 'You replied',
  approved: 'Approved',
  rejected: 'Not approved',
  revoked: 'Code revoked',
};

function events(app: Application): TimelineItem[] {
  return app.events.map((e, i, all) => ({
    id: `${i}`,
    at: e.at,
    time: formatShortDate(e.at),
    title: EVENT_TITLE[e.type],
    // The latest admin message is already shown in full above the history.
    sub: e.message && e.message !== app.adminMessage ? e.message : e.actorName ? `By ${e.actorName}` : undefined,
    state:
      i === all.length - 1
        ? e.type === 'rejected' || e.type === 'revoked'
          ? 'danger'
          : e.type === 'info_requested'
            ? 'warning'
            : 'current'
        : 'past',
  }));
}

function useMyCode(app: Application | null | undefined) {
  const services = useServices();
  const [code, setCode] = useState<PriorityCode | null>();
  const status = app?.status;
  useEffect(() => {
    if (status !== 'approved') return;
    let live = true;
    services.codes.getMine().then((c) => live && setCode(c), () => live && setCode(null));
    return () => {
      live = false;
    };
  }, [services, status]);
  return code;
}

function CodeCard({ code }: { code: PriorityCode }) {
  const toast = useToast();
  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-title-sm font-medium">Priority access</h1>
          <StatusLabel glyph="check" tone="success" className="mt-1">Approved</StatusLabel>
        </div>
        <CheckBadge />
      </div>
      <p className="mt-6 mb-2 text-micro text-fg-subtle">Your code</p>
      <p className="figure text-[clamp(1.75rem,9vw,2.75rem)] font-bold tracking-[0.04em] whitespace-nowrap">
        <span className="sr-only">{code.code.split('').join(' ')}</span>
        <span aria-hidden="true">{code.code}</span>
      </p>
      <KeyValueRow className="mt-6">
        <KeyValue label="Valid until" value={code.validUntil ? formatDate(code.validUntil) : 'No end date'} />
        <KeyValue label="Last used" value={code.lastUsedAt ? `${formatDate(code.lastUsedAt)}, ${formatTime(code.lastUsedAt)}` : 'Not yet'} />
      </KeyValueRow>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <Button
          variant="secondary"
          icon="copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code.code);
              toast({ message: 'Code copied.' });
            } catch {
              toast({ message: "Couldn't copy. Select the code and copy it instead." });
            }
          }}
        >
          Copy code
        </Button>
      </div>
      <p className="mt-6 text-caption text-fg-muted">
        It only works with your account, so there&apos;s no need to share it. You won&apos;t need to type it: we fill it in when you join.
      </p>
    </>
  );
}

function Hub() {
  const app = useMyApplication();
  const code = useMyCode(app.status === 'ready' ? app.data : undefined);

  if (app.status === 'loading' || (app.data?.status === 'approved' && code === undefined)) {
    return (
      <FocusPage back={BACK}>
        <Skeleton className="h-64 rounded-xl" />
      </FocusPage>
    );
  }

  const data = app.data;
  const history = data && data.events.length > 0 ? <Timeline label="Application history" items={events(data)} /> : null;

  if (data?.status === 'approved' && code?.status === 'active') {
    return (
      <StatusPage back={BACK} actions={<ButtonLink href="/scan" size="lg" fullWidth>Scan to join the priority queue</ButtonLink>} detail={history}>
        <CodeCard code={code} />
      </StatusPage>
    );
  }

  if (data?.status === 'submitted') {
    return (
      <StatusPage back={BACK} detail={history}>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-title-sm font-medium">Application submitted</h1>
          <CheckBadge state="pending" />
        </div>
        <p className="mt-4 text-body-lg">An administrator is reviewing it.</p>
        <p className="mt-1 text-body text-fg-muted">
          Most replies come within 2 working days. This page updates when they decide. Until then, join the general queue as normal.
        </p>
      </StatusPage>
    );
  }

  if (data?.status === 'more_info' || data?.status === 'draft') {
    const more = data.status === 'more_info';
    return (
      <StatusPage
        back={BACK}
        detail={history}
        actions={<ButtonLink href="/priority/apply" size="lg" fullWidth>{more ? 'Reply and resubmit' : 'Continue your application'}</ButtonLink>}
      >
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-title-sm font-medium">{more ? 'We need a bit more' : 'Draft saved'}</h1>
          <CheckBadge state={more ? 'alert' : 'pending'} />
        </div>
        {more && data.adminMessage ? (
          <figure className="mt-4">
            <blockquote className="border-l-2 border-warning pl-4 text-body-lg">{data.adminMessage}</blockquote>
            {data.events.at(-1)?.actorName ? (
              <figcaption className="mt-2 pl-4 text-caption text-fg-muted">— {data.events.at(-1)?.actorName}, administrator</figcaption>
            ) : null}
          </figure>
        ) : (
          <p className="mt-4 text-body-lg text-fg-muted">You started an application. Pick up where you left off.</p>
        )}
      </StatusPage>
    );
  }

  // None yet, rejected, revoked (or approved with an expired code): offer to apply.
  const ended = data && (data.status === 'rejected' || data.status === 'revoked' || data.status === 'approved');
  return (
    <FocusPage
      back={BACK}
      actions={<ButtonLink href="/priority/apply" size="lg" fullWidth>{ended ? 'Apply again' : 'Apply for priority access'}</ButtonLink>}
    >
      <div>
        <h1 className="text-title-lg font-bold">Priority access</h1>
        <p className="mt-2 text-body-lg text-fg-muted">
          For students for whom a long wait is hard: for example a health condition, a disability, pregnancy or an injury.
          Priority tickets are called more often.
        </p>
      </div>
      {data?.status === 'rejected' ? (
        <Banner tone="danger" title="Your last application wasn't approved">
          {data.adminMessage}
          {data.nextStep ? <span className="mt-2 block">{data.nextStep}</span> : null}
        </Banner>
      ) : null}
      {data?.status === 'revoked' ? (
        <Banner tone="danger" title="Your priority code was revoked">{data.adminMessage}</Banner>
      ) : null}
      {data?.status === 'approved' ? (
        <Banner tone="warning" title="Your priority code has expired">Apply again to get a new one.</Banner>
      ) : null}
      <ol className="grid gap-3 text-body text-fg-muted">
        <li><span className="text-fg">1.</span> Tell us what makes queueing hard. About 3 minutes.</li>
        <li><span className="text-fg">2.</span> Add a photo or PDF as evidence, such as a clinic letter.</li>
        <li><span className="text-fg">3.</span> An administrator replies, usually within 2 working days.</li>
      </ol>
      <p className="text-caption text-fg-subtle">Only administrators see what you send. It is never shown at the counter.</p>
      {history ? <section aria-label="Application history">{history}</section> : null}
    </FocusPage>
  );
}

export function PriorityHub() {
  return (
    <RequireStudent fallback={<FocusPage back={BACK}><Skeleton className="h-64 rounded-xl" /></FocusPage>}>
      <Hub />
    </RequireStudent>
  );
}
