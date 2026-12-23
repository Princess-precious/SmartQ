'use client';

import { useEffect, useState } from 'react';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Feedback';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import type { EvidenceFile } from '@/domain/types';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/format';
import { useServices } from '@/services/react';

const ZOOMS = [1, 1.5, 2, 3] as const;

type Load = { fileId: string; attempt: number } & ({ state: 'loading' } | { state: 'ready'; url: string } | { state: 'error' });

/** Fetches a short-lived URL for one file, and revokes it when the file changes or the viewer closes. */
function useFileUrl(applicationId: string, file: EvidenceFile | undefined, attempt: number): Load | undefined {
  const services = useServices();
  const [load, setLoad] = useState<Load>();
  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let url: string | undefined;
    services.adminApplications.evidenceUrl(applicationId, file.id).then(
      (value) => {
        url = value;
        if (cancelled) URL.revokeObjectURL(value);
        else setLoad({ fileId: file.id, attempt, state: 'ready', url: value });
      },
      () => {
        if (!cancelled) setLoad({ fileId: file.id, attempt, state: 'error' });
      },
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [services, applicationId, file, attempt]);
  if (!file) return undefined;
  // A different file or a retry is loading until its own answer arrives.
  return load && load.fileId === file.id && load.attempt === attempt ? load : { fileId: file.id, attempt, state: 'loading' };
}

function kindOf(file: EvidenceFile) {
  return file.mime === 'application/pdf' ? 'PDF' : file.mime === 'image/png' ? 'PNG image' : 'JPEG image';
}

export function EvidenceViewer({ applicationId, files }: { applicationId: string; files: EvidenceFile[] }) {
  const [selectedId, setSelectedId] = useState(files[0]?.id);
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]>(1);
  const [attempt, setAttempt] = useState(0);
  const file = files.find((f) => f.id === selectedId) ?? files[0];
  const load = useFileUrl(applicationId, file, attempt);
  const isImage = file ? file.mime !== 'application/pdf' : false;
  const index = file ? files.indexOf(file) : -1;

  function choose(id: string) {
    setSelectedId(id);
    setZoom(1);
  }

  return (
    <section aria-labelledby="evidence-title" className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div>
          <h2 id="evidence-title" className="text-body font-medium text-fg">
            Evidence
          </h2>
          <p className="text-micro text-fg-subtle">Only administrators can see these files.</p>
        </div>
        {file && isImage && load?.state === 'ready' ? (
          <div className="flex items-center gap-1" role="group" aria-label="Zoom">
            <IconButton
              icon="minus"
              label="Zoom out"
              size="sm"
              tone="plain"
              disabled={zoom === ZOOMS[0]}
              onClick={() => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)] ?? 1)}
            />
            <span className="tabular w-12 text-center text-caption text-fg-muted" aria-live="polite">
              {zoom === 1 ? 'Fit' : `${zoom}×`}
            </span>
            <IconButton
              icon="plus"
              label="Zoom in"
              size="sm"
              tone="plain"
              disabled={zoom === ZOOMS[ZOOMS.length - 1]}
              onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)] ?? 3)}
            />
          </div>
        ) : null}
      </div>

      {files.length === 0 ? (
        <p className="px-5 py-10 text-center text-body text-fg-muted">No files were attached.</p>
      ) : (
        <>
          {files.length > 1 ? (
            <ul aria-label="Files" className="flex gap-2 overflow-x-auto border-b border-border px-5 py-3">
              {files.map((f, i) => {
                const current = f.id === file?.id;
                return (
                  <li key={f.id} className="shrink-0">
                    <button
                      type="button"
                      aria-current={current ? 'true' : undefined}
                      onClick={() => choose(f.id)}
                      className={cn(
                        'flex max-w-64 items-center gap-2 rounded-md border px-3 py-2 text-left',
                        current ? 'border-fg bg-surface-hover' : 'border-border hover:bg-surface-hover',
                      )}
                    >
                      <Icon name="file" size={16} className="shrink-0 text-fg-subtle" />
                      <span className="min-w-0">
                        <span className="block truncate text-caption font-medium text-fg">{f.name}</span>
                        <span className="tabular block text-micro text-fg-subtle">
                          {i + 1} of {files.length} · {formatBytes(f.sizeBytes)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}

          {file ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <p className="tabular truncate px-5 pt-3 text-micro text-fg-subtle">
                <span className="text-fg-muted">{file.name}</span> · {kindOf(file)} · {formatBytes(file.sizeBytes)}
                {files.length > 1 ? ` · file ${index + 1} of ${files.length}` : ''}
              </p>
              <div className="min-h-0 flex-1 p-3 pt-2">
                {!load || load.state === 'loading' ? (
                  <Skeleton className="h-[60vh] min-h-80" />
                ) : load.state === 'error' ? (
                  <div className="grid min-h-80 place-items-center">
                    <Banner
                      tone="danger"
                      title="This file couldn't be opened"
                      action={
                        <Button size="sm" variant="secondary" icon="refresh" onClick={() => setAttempt((n) => n + 1)}>
                          Try again
                        </Button>
                      }
                    >
                      It may be damaged. If it still won&apos;t open, ask the student for a new copy with Request
                      information.
                    </Banner>
                  </div>
                ) : isImage ? (
                  <div className="h-[60vh] min-h-80 overflow-auto rounded-md bg-surface-sunken" tabIndex={0} aria-label={`${file.name}, image`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, not an optimisable asset */}
                    <img
                      src={load.url}
                      alt={`Evidence: ${file.name}`}
                      style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? '100%' : 'none' }}
                      className={cn('mx-auto block h-auto', zoom === 1 && 'max-h-full w-auto object-contain')}
                    />
                  </div>
                ) : (
                  <iframe
                    src={load.url}
                    title={`Evidence: ${file.name}`}
                    className="h-[70vh] min-h-96 w-full rounded-md bg-surface-sunken"
                  />
                )}
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
