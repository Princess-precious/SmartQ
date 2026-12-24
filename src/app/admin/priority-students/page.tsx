import { Suspense } from 'react';
import { CodesScreen } from '@/components/admin/CodesScreen';

export const metadata = { title: 'Priority codes' };

export default function Page() {
  return (
    <Suspense>
      <CodesScreen />
    </Suspense>
  );
}
