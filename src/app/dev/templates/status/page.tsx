import { notFound } from 'next/navigation';
import { StatusDemo } from './StatusDemo';

export const metadata = { title: 'Status template' };

export default function StatusTemplatePage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <StatusDemo />;
}
