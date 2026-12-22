import { Suspense } from 'react';
import { StaffSignIn } from '@/components/staff/StaffSignIn';

export const metadata = { title: 'Staff sign in' };

export default function Page() {
  return (
    <Suspense>
      <StaffSignIn />
    </Suspense>
  );
}
