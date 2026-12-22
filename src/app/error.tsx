'use client';

import { Button, ButtonLink } from '@/components/ui/Button';
import { FocusPage } from '@/components/student/templates';
import { SystemMessage } from '@/components/system/SystemMessage';

/** Route-level error: what happened, a retry, and a way out. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <FocusPage>
      <SystemMessage
        figure="Error"
        title="This screen stopped working."
        actions={
          <>
            <Button size="lg" icon="refresh" onClick={reset}>
              Try again
            </Button>
            <ButtonLink href="/" size="lg" variant="secondary">
              Go to the queue
            </ButtonLink>
          </>
        }
      >
        Your place in the queue is not affected. Try again, and if it keeps happening, show this code at the counter
        {error.digest ? (
          <>
            : <span className="tabular text-fg">{error.digest}</span>
          </>
        ) : null}
        .
      </SystemMessage>
    </FocusPage>
  );
}
