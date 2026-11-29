'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Btn, Card, inputCls } from '@/components/admin/ui';

type L = 'ar' | 'en';
const t = (ar: boolean, a: string, e: string) => (ar ? a : e);

export function ForgotForm({ locale }: { locale: L }) {
  const ar = locale === 'ar';
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('busy');
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      setState('error');
      setMsg('Auth is not configured.');
      return;
    }
    const redirectTo = `${window.location.origin}/${locale}/reset`;
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) {
      setState('error');
      setMsg(error.message);
      return;
    }
    setState('sent');
  }
  return (
    <Card title={t(ar, 'نسيت الباسورد', 'Forgot password')}>
      {state === 'sent' ? (
        <p className="text-sm text-[#f4f4ed]" data-testid="forgot-sent">
          {t(ar, 'بعتنالك لينك على الإيميل. افتحه واكتب باسورد جديد.', 'We sent a link to your email. Open it and set a new password.')}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs text-[#a4a6aa]">
            {t(ar, 'الإيميل', 'Email')}
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" autoComplete="email" className={inputCls} />
          </label>
          {state === 'error' && <p className="text-xs text-[#ff6a6a]">{msg}</p>}
          <div className="flex items-center justify-between gap-3">
            <Link href={`/${locale}/login`} className="text-xs font-bold text-[#a4a6aa] hover:text-brand-accent">{t(ar, 'رجوع للدخول', 'Back to sign in')}</Link>
            <Btn tone="primary">{state === 'busy' ? t(ar, 'جاري الإرسال…', 'Sending…') : t(ar, 'ابعت اللينك', 'Send the link')}</Btn>
          </div>
        </form>
      )}
    </Card>
  );
}

export function ResetForm({ locale }: { locale: L }) {
  const ar = locale === 'ar';
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 8) {
      setState('error');
      setMsg(t(ar, 'لازم 8 حروف على الأقل.', 'At least 8 characters.'));
      return;
    }
    if (pw !== confirm) {
      setState('error');
      setMsg(t(ar, 'الباسوردين مش متطابقين.', 'The passwords do not match.'));
      return;
    }
    setState('busy');
    const sb = getSupabaseBrowserClient();
    if (!sb) {
      setState('error');
      setMsg('Auth is not configured.');
      return;
    }
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) {
      setState('error');
      setMsg(error.message);
      return;
    }
    setState('done');
  }
  return (
    <Card title={t(ar, 'باسورد جديد', 'New password')}>
      {state === 'done' ? (
        <p className="text-sm text-[#f4f4ed]" data-testid="reset-done">
          {t(ar, 'اتغير. تقدر تدخل بالباسورد الجديد دلوقتي.', 'Changed. You can sign in with the new password now.')}{' '}
          <Link href={`/${locale}/login`} className="font-bold text-brand-accent">{t(ar, 'دخول', 'Sign in')}</Link>
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs text-[#a4a6aa]">
            {t(ar, 'الباسورد الجديد', 'New password')}
            <input type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" autoComplete="new-password" className={inputCls} />
          </label>
          <label className="block text-xs text-[#a4a6aa]">
            {t(ar, 'تأكيد الباسورد', 'Confirm password')}
            <input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} dir="ltr" autoComplete="new-password" className={inputCls} />
          </label>
          {state === 'error' && <p className="text-xs text-[#ff6a6a]">{msg}</p>}
          <div className="flex justify-end"><Btn tone="primary">{state === 'busy' ? t(ar, 'جاري الحفظ…', 'Saving…') : t(ar, 'حفظ الباسورد', 'Save password')}</Btn></div>
        </form>
      )}
    </Card>
  );
}
