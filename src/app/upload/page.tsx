import { redirect } from 'next/navigation';

// Invoice designs are now copied and typed on at /copy.
export default function Page() {
  redirect('/copy');
}
