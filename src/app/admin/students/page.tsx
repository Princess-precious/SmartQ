import { Suspense } from 'react';
import { AccountsScreen } from '@/components/admin/AccountsScreen';

export const metadata = { title: 'Student accounts' };

export default function Page() {
  return (
    <Suspense>
      <AccountsScreen />
    </Suspense>
  );
}
