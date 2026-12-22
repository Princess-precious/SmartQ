import { Suspense } from 'react';
import { RegisterForm } from '@/components/auth/AuthForms';

export const metadata = { title: 'Create an account' };

export default function Page() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
