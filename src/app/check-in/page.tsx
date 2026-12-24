import { Suspense } from 'react';
import { CheckInScreen } from '@/components/checkin/CheckInScreen';

export const metadata = { title: 'Check in' };

export default function Page() {
  return (
    <Suspense>
      <CheckInScreen />
    </Suspense>
  );
}
