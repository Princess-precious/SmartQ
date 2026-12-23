import { Suspense } from 'react';
import { ReviewScreen } from '@/components/admin/ReviewScreen';

export const metadata = { title: 'Review application' };

export default function Page() {
  return (
    <Suspense>
      <ReviewScreen />
    </Suspense>
  );
}
