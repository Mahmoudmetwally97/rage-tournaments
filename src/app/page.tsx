import { redirect } from 'next/navigation';
import { BRAND } from '@/brand';

export default function RootPage() {
  redirect(`/${BRAND.locales.default}`);
}
