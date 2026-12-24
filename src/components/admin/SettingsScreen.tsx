'use client';

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useAnnounce } from '@/components/ui/Announcer';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Skeleton } from '@/components/ui/Feedback';
import { TextInput } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { SETTING_LIMITS, validateSettings, type SettingsField } from '@/domain/settings';
import type { CafeteriaSettings, SettingsPatch } from '@/domain/types';
import { formatDate, formatTime } from '@/lib/format';
import { errorMessage } from '@/services/errorCopy';
import { isServiceError } from '@/services/errors';
import { useLive, useServices } from '@/services/react';
import { AdminFrame } from './AdminFrame';

/** The form keeps numbers as typed text until saving. */
interface Draft {
  requireApproval: boolean;
  rememberDays: string;
  requireLocation: boolean;
  lat: string;
  lng: string;
  radiusMeters: string;
  qrRotateSeconds: string;
  autoEnd: boolean;
  autoEndMinutes: string;
}

const ROTATE_OPTIONS = [
  { value: '30', label: 'Every 30 seconds', description: 'Hardest to share. Students must scan quickly.' },
  { value: '60', label: 'Every minute' },
  { value: '120', label: 'Every 2 minutes' },
  { value: '300', label: 'Every 5 minutes', description: 'Easiest on slow phones, but a photo works for longer.' },
];

function toDraft(s: CafeteriaSettings): Draft {
  return {
    requireApproval: s.requireApproval,
    rememberDays: String(s.rememberDays),
    requireLocation: s.requireLocation,
    lat: String(s.location.lat),
    lng: String(s.location.lng),
    radiusMeters: String(s.radiusMeters),
    qrRotateSeconds: String(s.qrRotateSeconds),
    autoEnd: s.autoEndMinutes !== null,
    autoEndMinutes: String(s.autoEndMinutes ?? 10),
  };
}

/** Blank or non-numeric text becomes NaN, which validation reports. */
const num = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));

function toPatch(d: Draft): SettingsPatch {
  return {
    requireApproval: d.requireApproval,
    rememberDays: num(d.rememberDays),
    requireLocation: d.requireLocation,
    location: { lat: num(d.lat), lng: num(d.lng) },
    radiusMeters: num(d.radiusMeters),
    qrRotateSeconds: num(d.qrRotateSeconds),
    autoEndMinutes: d.autoEnd ? num(d.autoEndMinutes) : null,
  };
}

const sameDraft = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b);

function Section({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-lg border border-border bg-surface p-5 md:p-6">
      <h2 id={id} className="text-title-sm font-semibold">
        {title}
      </h2>
      <p className="mt-1 text-caption text-fg-muted">{intro}</p>
      <div className="mt-5 grid gap-5">{children}</div>
    </section>
  );
}

function Switch({
  name,
  label,
  description,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-body font-medium text-fg">
          {label}
        </label>
        <p id={`${id}-d`} className="mt-0.5 text-micro text-fg-subtle">
          {description}
        </p>
      </div>
      <input
        id={id}
        name={name}
        type="checkbox"
        role="switch"
        aria-describedby={`${id}-d`}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 cursor-pointer accent-primary"
      />
    </div>
  );
}

const FIELD_NAME: Record<SettingsField, string> = {
  rememberDays: 'rememberDays',
  radiusMeters: 'radiusMeters',
  qrRotateSeconds: 'qrRotateSeconds',
  autoEndMinutes: 'autoEndMinutes',
  lat: 'lat',
  lng: 'lng',
};

function Form({ live }: { live: CafeteriaSettings }) {
  const services = useServices();
  const toast = useToast();
  const announce = useAnnounce();
  // `base` is the saved version the form started from; its version goes with the save.
  const [base, setBase] = useState(live);
  const [draft, setDraft] = useState(() => toDraft(live));
  const [errors, setErrors] = useState<Partial<Record<SettingsField, string>>>({});
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [locating, setLocating] = useState<string>();

  const dirty = !sameDraft(draft, toDraft(base));
  const behind = live.version !== base.version;
  // Someone else saved while this form was untouched: just show their values.
  if (behind && !dirty) {
    setBase(live);
    setDraft(toDraft(live));
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function loadLatest() {
    setBase(live);
    setDraft(toDraft(live));
    setErrors({});
    setError(undefined);
  }

  function useHere() {
    if (!('geolocation' in navigator)) {
      setLocating('This browser can’t share its location. Enter the numbers instead.');
      return;
    }
    setLocating('Finding this device’s location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDraft((d) => ({ ...d, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
        setErrors((e) => ({ ...e, lat: undefined, lng: undefined }));
        const note = `Location set, accurate to about ${Math.round(pos.coords.accuracy)} m. Save to keep it.`;
        setLocating(note);
        announce(note);
      },
      (err) => {
        setLocating(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow it in the browser’s site settings, or enter the numbers.'
            : 'Couldn’t get a location. Try again near a window, or enter the numbers.',
        );
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const patch = toPatch(draft);
    const found = validateSettings(patch);
    setErrors(found);
    const first = (Object.keys(found) as SettingsField[])[0];
    if (first) {
      document.querySelector<HTMLElement>(`[name="${FIELD_NAME[first]}"]`)?.focus();
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const saved = await services.settings.update({ ...patch, version: base.version });
      setBase(saved);
      setDraft(toDraft(saved));
      toast({ message: 'Settings saved.' });
      announce('Settings saved.');
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      announce(message, { politeness: 'assertive' });
      if (isServiceError(caught) && caught.code === 'settings_changed') {
        requestAnimationFrame(() => document.getElementById('settings-error')?.focus());
      }
    } finally {
      setPending(false);
    }
  }

  const L = SETTING_LIMITS;
  return (
    <form noValidate onSubmit={save} className="grid gap-5 pb-24">
      {error ? (
        <div id="settings-error" tabIndex={-1} className="outline-none">
          <Banner
            tone="danger"
            role="alert"
            action={
              behind ? (
                <Button size="sm" variant="secondary" onClick={loadLatest}>
                  Load their values
                </Button>
              ) : undefined
            }
          >
            {error}
          </Banner>
        </div>
      ) : behind ? (
        <Banner
          tone="warning"
          action={
            <Button size="sm" variant="secondary" onClick={loadLatest}>
              Load their values
            </Button>
          }
        >
          Another administrator saved settings while you were editing. Saving now would be refused.
        </Banner>
      ) : null}

      <Section title="Student accounts" intro="Who can use the app, and how long they stay signed in.">
        <Switch
          name="requireApproval"
          label="New sign-ups need approval"
          description="Approve each account under Student accounts before the student can sign in. Turn off to let anyone with a matric number in straight away."
          checked={draft.requireApproval}
          onChange={(v) => set('requireApproval', v)}
        />
        <TextInput
          name="rememberDays"
          label="“Remember me” lasts"
          inputMode="numeric"
          value={draft.rememberDays}
          onChange={(e) => set('rememberDays', e.target.value)}
          error={errors.rememberDays}
          aside="days"
          hint={`Students who ticked Remember me stay signed in until they haven’t opened the app for this long. ${L.rememberDays.min}–${L.rememberDays.max}.`}
          fieldClassName="max-w-xs"
        />
      </Section>

      <Section
        title="Check-in"
        intro="Students get a ticket by scanning the QR code in the cafeteria. These settings make sure they're really there."
      >
        <Switch
          name="requireLocation"
          label="Check the student’s location"
          description="The phone must be within the distance below. Phone GPS indoors can be 20–100 m off, so keep some room."
          checked={draft.requireLocation}
          onChange={(v) => set('requireLocation', v)}
        />
        <fieldset className="grid gap-3" disabled={!draft.requireLocation}>
          <legend className="text-caption font-medium text-fg">Cafeteria location</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput
              name="lat"
              label="Latitude"
              inputMode="decimal"
              value={draft.lat}
              onChange={(e) => set('lat', e.target.value)}
              error={errors.lat}
            />
            <TextInput
              name="lng"
              label="Longitude"
              inputMode="decimal"
              value={draft.lng}
              onChange={(e) => set('lng', e.target.value)}
              error={errors.lng}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="secondary" onClick={useHere}>
              Use this device’s location
            </Button>
            <p className="text-micro text-fg-subtle" aria-live="polite">
              {locating ?? 'Stand in the cafeteria when you use this.'}
            </p>
          </div>
          <TextInput
            name="radiusMeters"
            label="Allowed distance"
            inputMode="numeric"
            value={draft.radiusMeters}
            onChange={(e) => set('radiusMeters', e.target.value)}
            error={errors.radiusMeters}
            aside="metres"
            hint={`${L.radiusMeters.min}–${L.radiusMeters.max} m from the point above.`}
            fieldClassName="max-w-xs"
          />
        </fieldset>
        <ChoiceList
          legend="The QR code changes"
          hint="Show it on a screen at the cafeteria entrance. An old code, like a photo shared on WhatsApp, stops working."
          name="qrRotateSeconds"
          value={ROTATE_OPTIONS.some((o) => o.value === draft.qrRotateSeconds) ? draft.qrRotateSeconds : undefined}
          onChange={(v) => set('qrRotateSeconds', v)}
          options={ROTATE_OPTIONS}
          error={errors.qrRotateSeconds}
        />
      </Section>

      <Section title="Serving" intro="How each student’s service ends at the counter.">
        <Switch
          name="autoEnd"
          label="End services automatically"
          description="Attendants still press End service when a student is done. This only catches services left open."
          checked={draft.autoEnd}
          onChange={(v) => set('autoEnd', v)}
        />
        {draft.autoEnd ? (
          <TextInput
            name="autoEndMinutes"
            label="End a service after"
            inputMode="numeric"
            value={draft.autoEndMinutes}
            onChange={(e) => set('autoEndMinutes', e.target.value)}
            error={errors.autoEndMinutes}
            aside="minutes"
            hint={`${L.autoEndMinutes.min}–${L.autoEndMinutes.max} minutes after the student is called.`}
            fieldClassName="max-w-xs"
          />
        ) : null}
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-bg-shell/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <p className="text-micro text-fg-subtle">
          {dirty ? 'You have unsaved changes.' : `Last saved ${formatDate(base.updatedAt)}, ${formatTime(base.updatedAt)}.`}
        </p>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={loadLatest} disabled={!dirty || pending}>
            Discard changes
          </Button>
          <Button type="submit" loading={pending} disabled={!dirty}>
            Save settings
          </Button>
        </div>
      </div>
    </form>
  );
}

function Settings() {
  const live = useLive<CafeteriaSettings>((s, l) => s.settings.watch(l));
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <div>
        <h1 className="text-title font-semibold">Settings</h1>
        <p className="mt-1 text-caption text-fg-muted">Changes apply to every student and counter as soon as you save.</p>
      </div>
      {live.status === 'loading' ? (
        <div className="grid gap-4">
          <Skeleton className="h-48" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <Form live={live.data} />
      )}
    </div>
  );
}

export function SettingsScreen() {
  return (
    <AdminFrame>
      <Settings />
    </AdminFrame>
  );
}
