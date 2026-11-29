import { notFound } from 'next/navigation';
import { dictionaries, isValidLocale } from '@/lib/i18n/dictionaries';
import { getTournamentBySlug } from '@/lib/data/tournament-repo';
import type { Metadata } from 'next';
import { buildMeta } from '@/lib/seo';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { loadBracket } from '@/lib/bracket';
import { TeamBracket } from '@/components/tournaments/TeamBracket';
import { LiveBracket } from '@/components/tournaments/LiveBracket';
import { TournamentDetailClient } from '@/components/tournaments/TournamentDetailClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const { item: t } = await getTournamentBySlug(slug);
  if (!t) return {};
  const ar = locale === 'ar';
  const title = ar ? t.titleAr : t.titleEn;
  const prize = ar ? t.prizeConfirmedAr : t.prizeConfirmedEn;
  const game = ar ? t.gameAr : t.gameEn;
  const description = [
    ar ? `بطولة ${game}` : `${game} tournament`,
    prize,
    ar ? `${t.registeredCount}/${t.maxParticipants} لاعب مسجل` : `${t.registeredCount}/${t.maxParticipants} players registered`
  ].filter(Boolean).join(' · ');
  return buildMeta({ title, description, path: `/${locale}/tournaments/${slug}`, image: t.coverUrl, locale });
}

export default async function TournamentDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ round?: string }>;
}) {
  const { locale, slug } = await params;
  const sp = await searchParams;
  if (!isValidLocale(locale)) notFound();
  const { item: tournament } = await getTournamentBySlug(slug);
  if (!tournament) notFound();

  const sb = await getSupabaseServerClient();
  const { data: trow } = sb ? await sb.from('tournaments').select('id,competition_type').eq('slug', slug).maybeSingle() : { data: null };
  const bracket = sb && trow ? await loadBracket(sb, trow.id as string) : null;
  const hasBracket = Boolean(bracket && (bracket.rounds.length > 0 || bracket.sides.final.length > 0 || bracket.sides.winners.length > 0));

  return (
    <>
      <TournamentDetailClient tournament={tournament} locale={locale} dict={dictionaries[locale]} />
      {trow?.competition_type !== 'team' && !hasBracket && <LiveBracket slug={slug} ar={locale === 'ar'} />}
      {bracket && (bracket.rounds.length > 0 || bracket.sides.final.length > 0 || bracket.sides.winners.length > 0) && (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <h2 className="mb-3 text-lg font-extrabold text-[#f4f4ed]">{locale === 'ar' ? 'البراكت' : 'Bracket'}</h2>
          <TeamBracket rounds={bracket.rounds} sides={bracket.sides} ar={locale === 'ar'} base={`/${locale}/tournaments/${slug}`} selectedRound={Number(sp.round) || undefined} />
        </section>
      )}
    </>
  );
}
