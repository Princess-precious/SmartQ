import { SystemMessage } from './SystemMessage';
import { Button } from '@/components/ui/Button';

/** Offline before any data arrived: nothing stale to show, so say so plainly. */
export function OfflineNoData({ onRetry }: { onRetry: () => void }) {
  return (
    <SystemMessage
      figure="Offline"
      title="We can't reach SmartQ."
      actions={
        <Button size="lg" icon="refresh" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      Check your data or Wi-Fi. If you already joined, your place is kept while you reconnect.
    </SystemMessage>
  );
}
