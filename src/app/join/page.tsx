import { redirect } from 'next/navigation';

/** Joining now happens by scanning the QR code at the cafeteria. Old links land on the scanner. */
export default function JoinPage() {
  redirect('/scan');
}
