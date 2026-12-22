'use client';

import './globals.css';

/** Last resort when the root layout itself fails: no providers, plain markup. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en-NG">
      <body className="min-h-dvh">
        <main className="mx-auto flex min-h-dvh max-w-(--student-column) flex-col justify-center gap-4 px-5">
          <h1 className="text-title font-semibold">SmartQ couldn&apos;t load.</h1>
          <p className="text-body-lg text-fg-muted">
            Your place in the queue is not affected. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={reset}
            className="h-13 rounded-md bg-primary px-5 text-body-lg font-medium text-fg-inverse"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
