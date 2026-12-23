import { Suspense } from 'react';
import { ApplicationsScreen } from '@/components/admin/ApplicationsScreen';

export const metadata = { title: 'Applications' };

export default function Page() {
  return (
    <Suspense>
      <ApplicationsScreen />
    </Suspense>
  );
}
