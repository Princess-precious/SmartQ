'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ButtonLink, Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { KeyValue, KeyValueRow } from '@/components/ui/KeyValue';
import { StatusLabel } from '@/components/ui/StatusLabel';
import { Timeline, type TimelineItem } from '@/components/ui/Timeline';
import type { AdminApplication, ApplicationEvent } from '@/domain/types';
import { APPLICATION_STATUS, CATEGORY_LABEL } from '@/lib/admin';
import { formatDate, formatShortDate, formatTime } from '@/lib/format';
import { isServiceError } from '@/services/errors';
import { useServices } from '@/services/react';
import { AdminFrame } from './AdminFrame';
import { DecisionDrawers, type Decision } from './DecisionDrawers';
import { EvidenceViewer } from './EvidenceViewer';
import { RevokeDrawer, type RevokeTarget } from './RevokeDrawer';
import { codeStatusAt } from '@/domain/priorityCode';

type Live = { status: 'loading' } | { status: 'ready'; app: AdminApplication } | { status: 'missing' } | { status: 'error' };

function useApplication(id: string): Live {
  const services = useServices();
  const [state, setState] = useState<{ id: string; live: Live }>();
  useEffect(
    () =>
      services.adminApplications.watch(
        id,
        (app) => setState({ id, live: { status: 'ready', app } }),
        (error) =>
          setState({ id, live: { status: isServiceError(error) && error.code === 'not_found' ? 'missing' : 'error' } }),
      ),
    [services, id],
  );
  return state?.id === id ? state.live : { status: 'loading' };
}

function eventTitle(e: ApplicationEvent): string {
  const who = e.actorName ?? 'An administrator';
  switch (e.type) {
    case 'created':
      return 'Started the application';
    case 'submitted':
      return 'Sent for review';
    case 'info_requested':
      return `${who} asked for more information`;
    case 'responded':
      return 'Student replied';
    case 'approved':
      return `${who} approved it`;
    case 'rejected':
      return `${who} rejected it`;
    case 'revoked':
      return `${who} revoked the code`;
  }
}

function timeline(app: AdminApplication): TimelineItem[] {
  const last = app.events.length - 1;
  return app.events.map((e, i) => ({
    id: `${e.type}-${e.at}`,
    at: e.at,
    time: `${formatShortDate(e.at)}\n${formatTime(e.at)}`,
    title: eventTitle(e),
    sub: e.message ? `“${e.message}”` : undefined,
    state:
      i === last
        ? e.type === 'rejected' || e.type === 'revoked'
          ? 'danger'
          : e.type === 'info_requested'
            ? 'warning'
            : 'current'
        : 'past',
  }));
}

function Paragraph({ label, children }: { label: string; children?: string }) {
  if (!children) return null;
  return (
    <div>
      <h3 className="text-micro font-medium text-fg-subtle">{label}</h3>
      <p className="mt-1 text-body whitespace-pre-line text-fg">{children}</p>
    </div>
  );
}

/** The latest student reply to a request for more information, if that's what is waiting. */
function latestReply(app: AdminApplication) {
  const last = app.events.at(-1);
  return last?.type === 'responded' ? last : undefined;
}

function Review({ id }: { id: string }) {
  const live = useApplication(id);
  const [decision, setDecision] = useState<Decision>();
  const [openedVersion, setOpenedVersion] = useState<number>();
  const [revoking, setRevoking] = useState<RevokeTarget>();

  // After a drawer closes, the dialog hands focus back to the button that opened it. If a decision
  // removed that button, focus would fall to the page: put it on the student's name instead.
  // (The Dialog's own effect, which closes it, runs before this parent effect.)
  useEffect(() => {
    if (decision !== undefined || revoking !== undefined) return;
    const active = document.activeElement;
    if (!active || active === document.body) document.getElementById('applicant-name')?.focus();
  }, [decision, revoking]);

  if (live.status === 'loading') {
    return (
      <div className="grid gap-4 xl:grid-cols-12">
        <Skeleton className="h-[70vh] xl:col-span-7" />
        <Skeleton className="h-96 xl:col-span-5" />
      </div>
    );
  }
  if (live.status !== 'ready') {
    return (
      <EmptyState
        title={live.status === 'missing' ? 'Application not found' : "This application couldn't be loaded"}
        action={<ButtonLink href="/admin/applications" variant="secondary">Back to applications</ButtonLink>}
      >
        {live.status === 'missing' ? 'It may have been withdrawn, or the link is wrong.' : 'Check your connection and try again.'}
      </EmptyState>
    );
  }

  const app = live.app;
  const state = APPLICATION_STATUS[app.status];
  const reply = latestReply(app);
  const open = (next: Decision) => {
    setOpenedVersion(app.version);
    setDecision(next);
  };
  const codeWorks = app.code ? ['active', 'expiring'].includes(codeStatusAt(app.code, new Date())) : false;
  const sentAt = [...app.events].reverse().find((e) => e.type === 'submitted')?.at;

  return (
    <div className="grid gap-4">
      <Link
        href="/admin/applications"
        className="inline-flex w-fit items-center gap-1.5 rounded-sm text-caption text-fg-muted hover:text-fg"
      >
        <Icon name="arrow-left" size={16} /> Applications
      </Link>

      <div className="grid items-start gap-4 xl:grid-cols-12">
        <div className="grid min-w-0 gap-4 xl:order-2 xl:col-span-5">
          <section
            aria-labelledby="applicant-name"
            data-surface="paper"
            className="rounded-lg bg-surface p-5 text-fg sm:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-caption text-fg-muted">Priority access application</p>
                <h1 id="applicant-name" tabIndex={-1} className="mt-1 text-title font-semibold break-words outline-none">
                  {app.student.name}
                </h1>
                <p className="tabular mt-0.5 text-caption text-fg-muted">{app.student.matricNumber}</p>
              </div>
              <StatusLabel glyph={state.glyph} tone={state.tone}>
                {reply && app.status === 'submitted' ? 'Student replied' : state.text}
              </StatusLabel>
            </div>

            <KeyValueRow className="mt-6">
              <KeyValue label="Support" value={app.category ? CATEGORY_LABEL[app.category] : undefined} />
              <KeyValue label="First sent" value={sentAt ? formatDate(sentAt) : undefined} />
              <KeyValue label="Files" value={String(app.evidence.length)} />
            </KeyValueRow>

            <div className="mt-6 grid gap-4 border-t border-border pt-5">
              {reply ? (
                <div className="rounded-md border-l-2 border-info bg-surface-sunken p-4">
                  <h3 className="text-micro font-medium text-fg-subtle">
                    Student&apos;s reply · {formatShortDate(reply.at)}, {formatTime(reply.at)}
                  </h3>
                  <p className="mt-1 text-body text-fg">{reply.message ?? 'They updated their files without a note.'}</p>
                </div>
              ) : null}
              <Paragraph label="What they told us">{app.description}</Paragraph>
              <Paragraph label="How the queue affects them">{app.impact}</Paragraph>
            </div>

            {app.status === 'more_info' || app.status === 'rejected' || app.status === 'revoked' ? (
              <div className="mt-6 border-t border-border pt-5">
                <Paragraph label={app.status === 'more_info' ? 'We asked the student' : 'Reason given to the student'}>
                  {app.adminMessage}
                </Paragraph>
                {app.status === 'rejected' ? (
                  <div className="mt-4">
                    <Paragraph label="Next step given">{app.nextStep}</Paragraph>
                  </div>
                ) : null}
              </div>
            ) : null}

            {app.code && app.status === 'approved' ? (
              <KeyValueRow
                className="mt-6 border-t border-border pt-5"
                action={
                  codeWorks ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        app.code &&
                        setRevoking({ code: app.code.code, studentName: app.student.name, matricNumber: app.student.matricNumber })
                      }
                    >
                      Revoke code
                    </Button>
                  ) : undefined
                }
              >
                <KeyValue label="Priority code" value={<span className="tabular tracking-wide">{app.code.code}</span>} />
                <KeyValue
                  label={codeWorks ? 'Works until' : 'Ended'}
                  value={app.code.validUntil ? formatDate(app.code.validUntil) : 'No end date'}
                />
              </KeyValueRow>
            ) : null}

            {app.status === 'submitted' ? (
              <div className="mt-7 grid gap-3 border-t border-border pt-5">
                <Button fullWidth onClick={() => open('approve')}>
                  Approve
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="secondary" onClick={() => open('request_info')}>
                    Request information
                  </Button>
                  <Button variant="secondary" onClick={() => open('reject')}>
                    Reject
                  </Button>
                </div>
              </div>
            ) : app.status === 'more_info' ? (
              <p className="mt-6 text-caption text-fg-muted">
                Waiting for the student. It comes back to To review when they reply.
              </p>
            ) : null}
          </section>

          <section aria-labelledby="history-title" className="rounded-lg border border-border bg-surface p-5 md:p-6">
            <h2 id="history-title" className="text-body font-medium text-fg">
              History
            </h2>
            <Timeline label="Application history" items={timeline(app)} className="mt-4 [&_time]:whitespace-pre-line" />
          </section>
        </div>

        <div className="min-w-0 xl:order-1 xl:col-span-7">
          <EvidenceViewer key={app.id} applicationId={app.id} files={app.evidence} />
        </div>
      </div>

      <RevokeDrawer target={revoking} onClose={() => setRevoking(undefined)} />
      <DecisionDrawers
        decision={decision}
        app={app}
        openedVersion={openedVersion}
        onClose={() => setDecision(undefined)}
      />
    </div>
  );
}

export function ReviewScreen() {
  const { id } = useParams<{ id: string }>();
  return (
    <AdminFrame>
      <Review id={id} />
    </AdminFrame>
  );
}
