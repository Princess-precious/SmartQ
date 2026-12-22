import { ButtonLink } from '@/components/ui/Button';
import { FocusPage } from '@/components/student/templates';
import { SystemMessage } from '@/components/system/SystemMessage';

export const metadata = { title: 'Not available to you' };

/** Shown when a signed-in account reaches a page its role can't use. */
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
            <ButtonLink href="/sign-in" size="lg" variant="secondary">
              Sign in as someone else
            </ButtonLink>
          </>
        }
      >
        It&apos;s for cafeteria staff. If you work at the cafeteria, sign in with your staff account.
      </SystemMessage>
    </FocusPage>
  );
}
