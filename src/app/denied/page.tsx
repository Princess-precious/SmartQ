import { ButtonLink } from '@/components/ui/Button';
import { FocusPage } from '@/components/student/templates';
import { SystemMessage } from '@/components/system/SystemMessage';

export const metadata = { title: 'Not available to you' };

/** Shown when a signed-in account reaches a staff page its role can't use. */
export default function DeniedPage() {
  return (
    <FocusPage>
      <SystemMessage
        figure="403"
        unit="no access"
        title="This page isn't available to your account."
        actions={
          <>
            <ButtonLink href="/" size="lg">Go to the queue</ButtonLink>
            <ButtonLink href="/staff/sign-in" size="lg" variant="secondary">
              Staff sign in
            </ButtonLink>
          </>
        }
      >
        It&apos;s for a different cafeteria staff role. If you should have access, sign in with the staff
        account meant for it.
      </SystemMessage>
    </FocusPage>
  );
}
