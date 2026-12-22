import { ButtonLink } from '@/components/ui/Button';
import { FocusPage } from '@/components/student/templates';
import { SystemMessage } from '@/components/system/SystemMessage';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <FocusPage>
      <SystemMessage
        figure="404"
        unit="not found"
        title="We can't find that page."
        actions={<ButtonLink href="/" size="lg">Go to the queue</ButtonLink>}
      >
        The link may be old or mistyped. Scan the QR code at the cafeteria, or go to the queue from here.
      </SystemMessage>
    </FocusPage>
  );
}
