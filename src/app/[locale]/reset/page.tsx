import { notFound } from 'next/navigation';
import { isValidLocale } from '@/lib/i18n/dictionaries';
import { ResetForm } from '@/components/auth/PasswordResetForms';

export default async function ResetPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <ResetForm locale={locale as 'ar' | 'en'} />
    </div>
  );
}
