import { notFound } from 'next/navigation';
import { Gallery } from './Gallery';

export const metadata = { title: 'Component gallery' };

/** Development-only reference of every core component, on ink and on paper. */
export default function ComponentGalleryPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Gallery />;
}
