import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  const sb = await getSupabaseServerClient();
  if (!sb || !slug) return NextResponse.json({ available: false });
  const { data, error } = await sb.rpc('public_bracket', { p_slug: slug });
  if (error) return NextResponse.json({ available: false });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
