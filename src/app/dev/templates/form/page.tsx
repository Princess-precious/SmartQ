import { notFound } from 'next/navigation';
import { FormDemo } from './FormDemo';

export const metadata = { title: 'Form template' };

export default function FormTemplatePage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <FormDemo />;
}
