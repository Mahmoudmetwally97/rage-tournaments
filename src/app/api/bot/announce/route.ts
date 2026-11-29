import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authorized } from '@/lib/bot/auth';
import { isApprover, serviceClient } from '@/lib/bot/service';
import { siteUrl } from '@/lib/seo';

export const runtime = 'nodejs';
export const maxDuration = 30;

// { set:{discordUserId,guildId,channelId} } owner sets the channel (existing open tournaments are marked as already announced)
// { off:{discordUserId} }  owner turns it off
// { due:true }             -> channel + tournaments whose registration is open and not announced yet
// { ack:{tournamentId,messageId} }
const body = z.object({
  set: z.object({ discordUserId: z.string().min(1), guildId: z.string().min(1), channelId: z.string().min(1) }).optional(),
  off: z.object({ discordUserId: z.string().min(1) }).optional(),
  due: z.boolean().optional(),
  ack: z.object({ tournamentId: z.string().uuid(), messageId: z.string().nullable().optional() }).optional()
});

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const d = parsed.data;
  const sb = serviceClient();
  if (d.set) {
    if (!(await isApprover(d.set.discordUserId))) return NextResponse.json({ ok: false, error: 'NOT_APPROVER' });
    const { error } = await sb.from('bot_announce_settings').upsert({ id: 1, guild_id: d.set.guildId, channel_id: d.set.channelId, updated_at: new Date().toISOString() });
    if (error) return NextResponse.json({ ok: false, error: error.message });
    // Baseline: tournaments already open are not announced retroactively.
    const { data: open } = await sb.from('tournaments').select('id').eq('status', 'registration_open');
    if (open?.length) await sb.from('bot_announced').upsert(open.map((t: any) => ({ tournament_id: t.id })), { onConflict: 'tournament_id', ignoreDuplicates: true });
    return NextResponse.json({ ok: true, baselined: open?.length ?? 0 });
  }
  if (d.off) {
    if (!(await isApprover(d.off.discordUserId))) return NextResponse.json({ ok: false, error: 'NOT_APPROVER' });
    await sb.from('bot_announce_settings').delete().eq('id', 1);
    return NextResponse.json({ ok: true });
  }
  if (d.ack) {
    await sb.from('bot_announced').upsert({ tournament_id: d.ack.tournamentId, message_id: d.ack.messageId ?? null }, { onConflict: 'tournament_id' });
    return NextResponse.json({ ok: true });
  }
  if (d.due) {
    const { data: st } = await sb.from('bot_announce_settings').select('channel_id').eq('id', 1).maybeSingle();
    if (!st) return NextResponse.json({ channelId: null, items: [] });
    const { data: ts } = await sb.from('tournaments').select('id,slug,title_en,title_ar,cover_image_url,starts_at,prize_summary_en,prize_summary_ar')
      .eq('status', 'registration_open').order('created_at', { ascending: true }).limit(20);
    const ids = (ts ?? []).map((t: any) => t.id);
    const { data: done } = ids.length ? await sb.from('bot_announced').select('tournament_id').in('tournament_id', ids) : { data: [] as any[] };
    const seen = new Set((done ?? []).map((x: any) => x.tournament_id));
    const base = new URL(req.url).origin || siteUrl();
    const items = (ts ?? []).filter((t: any) => !seen.has(t.id)).map((t: any) => ({
      ...t, url: `${base}/ar/tournaments/${t.slug}`,
      cover: t.cover_image_url && /^https?:\/\//.test(t.cover_image_url) ? t.cover_image_url : null
    }));
    return NextResponse.json({ channelId: st.channel_id, items });
  }
  return NextResponse.json({ error: 'bad_request' }, { status: 400 });
}
