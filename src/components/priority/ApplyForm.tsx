'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { RequireStudent } from '@/components/student/RequireStudent';
import { FormPage } from '@/components/student/templates';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Skeleton } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { validateForSubmit, type ApplicationValidationIssue } from '@/domain/application';
import { RULES } from '@/domain/rules';
import type { Application, SupportCategory } from '@/domain/types';
import { formatBytes } from '@/lib/format';
import type { DraftPatch } from '@/services/contracts';
import { errorMessage } from '@/services/errorCopy';
import { ServiceError } from '@/services/errors';
import { useServices } from '@/services/react';

const BACK = { href: '/priority', label: 'Priority access' };

const ISSUE_COPY: Record<ApplicationValidationIssue, string> = {
  category: 'Choose what makes the queue hard for you.',
  description: 'Write at least 20 characters, a sentence or two.',
  evidence: 'Add at least one photo or PDF.',
};

const ISSUE_TARGET: Record<ApplicationValidationIssue, string> = {
  category: 'input[name="category"]',
  description: 'textarea[name="description"]',
  evidence: '#evidence-add',
};

interface Upload {
  id: string;
  name: string;
  progress: number;
  error?: string;
  /** Kept so a transient failure can be retried without picking the file again. */
  file?: File;
  controller: AbortController;
}

const RETRYABLE = new Set(['network_offline', 'timeout', 'server_error', 'upload_failed']);

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

function Apply() {
  const services = useServices();
  const router = useRouter();
  const [app, setApp] = useState<Application>();
  const [loadError, setLoadError] = useState<string>();
  const [category, setCategory] = useState<SupportCategory>();
  const [description, setDescription] = useState('');
  const [impact, setImpact] = useState('');
  const [response, setResponse] = useState('');
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [issues, setIssues] = useState<ApplicationValidationIssue[]>([]);
  const [save, setSave] = useState<SaveState>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);
  const [attempt, setAttempt] = useState(0);
  const loadFailed = useRef(false);

  function reload() {
    loadFailed.current = false;
    setLoadError(undefined);
    setAttempt((n) => n + 1);
  }

  // A load that failed offline retries by itself once the connection is back.
  useEffect(
    () =>
      services.connection.watch((status) => {
        if (status.state === 'live' && loadFailed.current) reload();
      }),
    [services],
  );

  useEffect(() => {
    let live = true;
    services.applications.startDraft().then(
      (draft) => {
        if (!live) return;
        setApp(draft);
        setCategory(draft.category);
        setDescription(draft.description ?? '');
        setImpact(draft.impact ?? '');
      },
      (error) => {
        if (!live) return;
        loadFailed.current = true;
        setLoadError(errorMessage(error));
      },
    );
    return () => {
      live = false;
    };
  }, [services, attempt]);

  async function persist(patch: DraftPatch) {
    setSave('saving');
    try {
      setApp(await services.applications.saveDraft(patch));
      setSave('saved');
    } catch {
      setSave('error');
    }
  }

  function addFiles(files: FileList | null) {
    if (!files) return;
    const room = RULES.maxEvidenceFiles - (app?.evidence.length ?? 0) - uploads.filter((u) => !u.error).length;
    [...files].forEach((file, index) => {
      const upload: Upload = { id: `${Date.now()}-${index}`, name: file.name, progress: 0, controller: new AbortController() };
      if (index >= room) {
        setUploads((all) => [...all, { ...upload, error: errorMessage(new ServiceError('too_many_files')) }]);
        return;
      }
      setUploads((all) => [...all, upload]);
      send(file, upload);
    });
    if (fileInput.current) fileInput.current.value = '';
  }

  function send(file: File, upload: Upload) {
    const update = (patch: Partial<Upload>) =>
      setUploads((all) => all.map((u) => (u.id === upload.id ? { ...u, ...patch } : u)));
    services.applications
      .uploadEvidence(file, { onProgress: (progress) => update({ progress }), signal: upload.controller.signal })
      .then((evidence) => {
        // Show the stored file straight away; a second fetch on a slow link left a gap.
        setApp((current) =>
          current && !current.evidence.some((e) => e.id === evidence.id)
            ? { ...current, evidence: [...current.evidence, evidence] }
            : current,
        );
        setUploads((all) => all.filter((u) => u.id !== upload.id));
        setIssues((all) => all.filter((i) => i !== 'evidence'));
      })
      .catch((error) => {
        if (upload.controller.signal.aborted) setUploads((all) => all.filter((u) => u.id !== upload.id));
        else
          update({
            error: errorMessage(error),
            file: error instanceof ServiceError && RETRYABLE.has(error.code) ? file : undefined,
          });
      });
  }

  function retry(upload: Upload) {
    if (!upload.file) return;
    const fresh: Upload = { id: upload.id, name: upload.name, progress: 0, controller: new AbortController() };
    setUploads((all) => all.map((u) => (u.id === upload.id ? fresh : u)));
    send(upload.file, fresh);
  }

  /** The row being removed held focus; hand it to the add button, not the page. */
  function focusAdd() {
    requestAnimationFrame(() => document.getElementById('evidence-add')?.focus());
  }

  async function removeFile(id: string) {
    focusAdd();
    try {
      await services.applications.removeEvidence(id);
      setApp((current) => current && { ...current, evidence: current.evidence.filter((e) => e.id !== id) });
    } catch (error) {
      setSubmitError(errorMessage(error));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!app) return;
    setSubmitError(undefined);
    const found = validateForSubmit({ ...app, category, description });
    setIssues(found);
    if (found[0]) {
      document.querySelector<HTMLElement>(ISSUE_TARGET[found[0]])?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await services.applications.saveDraft({ category, description, impact });
      await services.applications.submit(response.trim() ? { response: response.trim() } : undefined);
      router.replace('/priority');
    } catch (error) {
      setSubmitError(errorMessage(error));
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <FormPage back={BACK} title="Apply for priority access">
        <Banner tone="danger" role="alert">{loadError}</Banner>
        <Button size="lg" fullWidth className="mb-6" onClick={reload}>Try again</Button>
      </FormPage>
    );
  }
  if (!app) {
    return (
      <FormPage back={BACK} title="Apply for priority access">
        <Skeleton className="h-64" />
      </FormPage>
    );
  }

  const more = app.status === 'more_info';
  const issueOf = (key: ApplicationValidationIssue) => (issues.includes(key) ? ISSUE_COPY[key] : undefined);
  const saveText = { idle: 'Saved as you go', saving: 'Saving…', saved: 'Draft saved', error: "Couldn't save. We'll try again when you edit." }[save];

  return (
    <FormPage
      back={BACK}
      title={more ? 'Update your application' : 'Apply for priority access'}
      intro="Only administrators see this. It is never shown at the counter."
      meta={<p className="text-micro text-fg-subtle" aria-live="polite">{saveText}</p>}
    >
      <form noValidate onSubmit={submit} className="grid gap-8 pb-6">
        {more && app.adminMessage ? (
          <Banner tone="warning" title="The administrator asked">
            {app.adminMessage}
          </Banner>
        ) : null}
        {issues.length > 0 ? (
          <Banner tone="danger" role="alert" title="A few things are missing">
            <ul className="list-disc pl-5">
              {issues.map((i) => <li key={i}>{ISSUE_COPY[i]}</li>)}
            </ul>
          </Banner>
        ) : null}

        <ChoiceList
          legend="What makes the queue hard for you?"
          name="category"
          value={category}
          error={issueOf('category')}
          onChange={(value) => {
            setCategory(value);
            setIssues((all) => all.filter((i) => i !== 'category'));
            void persist({ category: value });
          }}
          options={[
            { value: 'health', label: 'A health condition', description: 'For example sickle cell, diabetes, asthma, pregnancy' },
            { value: 'disability', label: 'A disability', description: 'Visible or not' },
            { value: 'mobility', label: 'Moving or standing', description: 'For example crutches, a wheelchair, recovery from surgery' },
            { value: 'other', label: 'Something else', description: 'Tell us below' },
          ]}
        />

        <Textarea
          name="description"
          label="Tell us about it"
          hint="A sentence or two is enough. You don't need to share a diagnosis."
          maxLength={600}
          value={description}
          error={issueOf('description')}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => description !== (app.description ?? '') && void persist({ description })}
        />

        <Textarea
          name="impact"
          label="How does a long wait affect you?"
          aside="Optional"
          maxLength={400}
          value={impact}
          onChange={(e) => setImpact(e.target.value)}
          onBlur={() => impact !== (app.impact ?? '') && void persist({ impact })}
        />

        <fieldset className="grid gap-3">
          <legend className="mb-3 text-caption font-medium">Evidence</legend>
          <p className="-mt-2 text-micro text-fg-subtle">
            A clinic letter, prescription or student-affairs note. PDF, JPG or PNG, up to {RULES.maxEvidenceBytes / 1024 / 1024} MB each, {RULES.maxEvidenceFiles} files at most.
          </p>
          {app.evidence.length + uploads.length > 0 ? (
            <ul className="grid divide-y divide-border rounded-md border border-border">
              {app.evidence.map((file) => (
                <li key={file.id} className="flex items-center gap-3 py-2 pr-1 pl-3">
                  <Icon name="file" className="shrink-0 text-fg-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-caption font-medium">{file.name}</p>
                    <p className="text-micro text-fg-subtle">{formatBytes(file.sizeBytes)}</p>
                  </div>
                  <IconButton icon="x" label={`Remove ${file.name}`} size="sm" tone="plain" onClick={() => removeFile(file.id)} />
                </li>
              ))}
              {uploads.map((upload) => (
                <li key={upload.id} className="flex items-center gap-3 py-2 pr-1 pl-3">
                  <Icon name={upload.error ? 'alert' : 'upload'} className={upload.error ? 'shrink-0 text-danger' : 'shrink-0 text-fg-muted'} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-caption font-medium">{upload.name}</p>
                    {upload.error ? (
                      <p className="text-micro text-danger">{upload.error}</p>
                    ) : (
                      <div
                        role="progressbar"
                        aria-label={`Uploading ${upload.name}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(upload.progress * 100)}
                        className="mt-1.5 h-1 overflow-hidden rounded-full bg-border"
                      >
                        <div className="h-full bg-fg transition-[width] duration-(--dur-base)" style={{ width: `${upload.progress * 100}%` }} />
                      </div>
                    )}
                  </div>
                  {upload.error && upload.file ? (
                    <Button type="button" variant="ghost" size="sm" aria-label={`Try uploading ${upload.name} again`} onClick={() => retry(upload)}>
                      Try again
                    </Button>
                  ) : null}
                  <IconButton
                    icon="x"
                    size="sm"
                    tone="plain"
                    label={upload.error ? `Dismiss ${upload.name}` : `Cancel upload of ${upload.name}`}
                    onClick={() => {
                      focusAdd();
                      if (upload.error) setUploads((all) => all.filter((u) => u.id !== upload.id));
                      else upload.controller.abort();
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => addFiles(e.target.files)}
          />
          <Button
            id="evidence-add"
            type="button"
            variant="secondary"
            icon="upload"
            aria-describedby={issueOf('evidence') ? 'evidence-error' : undefined}
            onClick={() => fileInput.current?.click()}
          >
            Add a photo or PDF
          </Button>
          {issueOf('evidence') ? <p id="evidence-error" className="text-micro text-danger">{issueOf('evidence')}</p> : null}
        </fieldset>

        {more ? (
          <Textarea
            name="response"
            label="Your reply to the administrator"
            aside="Optional"
            maxLength={400}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
          />
        ) : null}

        {submitError ? <Banner tone="danger" role="alert">{submitError}</Banner> : null}
        <Button type="submit" size="lg" fullWidth loading={submitting} disabled={uploads.some((u) => !u.error)}>
          {more ? 'Resubmit' : 'Submit application'}
        </Button>
      </form>
    </FormPage>
  );
}

export function ApplyForm() {
  return (
    <RequireStudent fallback={<FormPage back={BACK} title="Apply for priority access"><Skeleton className="h-64" /></FormPage>}>
      <Apply />
    </RequireStudent>
  );
}
