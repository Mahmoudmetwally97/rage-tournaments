import { notFound } from 'next/navigation';
import { isValidLocale } from '@/lib/i18n/dictionaries';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { SectionHeader } from '@/components/ui/SectionHeader';

export const dynamic = 'force-dynamic';

export default async function LeaderboardsPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ board?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  if (!isValidLocale(locale)) notFound();
  const ar = locale === 'ar';
  const board = sp.board === 'teams' ? 'teams' : 'players';
  const supabase = await getSupabaseServerClient();
  const { data: t } = supabase ? await supabase.from('tournaments').select('id,title_ar,title_en,slug').eq('slug', 'rage-cup').maybeSingle() : { data: null };
  const { data: rows } = supabase && board === 'players'
    ? await supabase.rpc('public_player_leaderboard', { p_slug: 'rage-cup', p_limit: 100 })
    : { data: [] };
  const { data: teamRows } = supabase && board === 'teams'
    ? await supabase.rpc('public_team_leaderboard', { p_limit: 100 })
    : { data: [] };
  const list = (rows ?? []) as { rank: number; ign: string; points: number; kills: number; played: number; win_streak: number }[];
  const teams = (teamRows ?? []) as { rank: number; team_id: string; name: string; tag: string | null; logo: string | null; wins: number; losses: number; played: number }[];
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <SectionHeader title={ar ? 'التصنيف' : 'Leaderboard'} subtitle={t ? (ar ? t.title_ar : t.title_en) : ''} />
      <div className="mb-4 flex flex-wrap items-stretch gap-0" data-testid="board-tabs">
        <a href={`/${locale}/leaderboards`} className={`clip-btn border px-4 py-2 text-[11px] font-extrabold uppercase tracking-wide ${board === 'players' ? 'border-brand-accent bg-brand-accent/10 text-brand-accent' : 'border-[#2b2d30] text-[#a4a6aa] hover:border-brand-accent'}`}>
          {ar ? 'اللاعبين' : 'Players'}
        </a>
        <a href={`/${locale}/leaderboards?board=teams`} className={`clip-btn border px-4 py-2 text-[11px] font-extrabold uppercase tracking-wide ${board === 'teams' ? 'border-brand-accent bg-brand-accent/10 text-brand-accent' : 'border-[#2b2d30] text-[#a4a6aa] hover:border-brand-accent'}`}>
          {ar ? 'التيمات' : 'Teams'}
        </a>
      </div>
      {board === 'players' ? (
        list.length === 0 ? (
          <div className="clip-card card-surface border border-[#2b2d30] p-6 text-sm text-[#a4a6aa]">
            {ar ? 'مفيش نتايج لسه. الترتيب هيظهر هنا بعد أول ماتش.' : 'No results yet. Standings appear here after the first match.'}
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#2b2d30]">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-brand-surface text-[11px] font-bold text-[#a4a6aa]">
                <tr>
                  <th className="p-3 text-start">#</th>
                  <th className="p-3 text-start">{ar ? 'اللاعب' : 'Player'}</th>
                  <th className="p-3 text-start">{ar ? 'نقاط' : 'Points'}</th>
                  <th className="p-3 text-start">{ar ? 'سلسلة فوز' : 'Win streak'}</th>
                  <th className="p-3 text-start">{ar ? 'كيلز' : 'Kills'}</th>
                  <th className="p-3 text-start">{ar ? 'ماتشات' : 'Matches'}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.rank} className={`border-t border-[#2b2d30] ${r.rank <= 3 ? `row-top${r.rank}` : ''}`}>
                    <td className="p-3 font-extrabold text-brand-accent">{r.rank}</td>
                    <td className="p-3 font-bold text-[#f4f4ed]">{r.ign}</td>
                    <td className="p-3 font-extrabold text-brand-accent">{Number(r.points)}</td>
                    <td className="p-3 font-bold" data-testid="streak">
                      {r.win_streak > 0 ? (
                        <span className="inline-flex items-center gap-1 text-brand-accent" title={ar ? 'سلسلة فوز' : 'Win streak'}>
                          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0" fill="currentColor">
                            <path d="M13.5 0.67s0.74 2.65 0.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l0.03-0.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5 0.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-0.36 3.6-1.21 4.62-2.58 0.39 1.29 0.59 2.65 0.59 4.04 0 2.65-2.15 4.8-4.8 4.8z" />
                          </svg>
                          <span className="font-extrabold">{r.win_streak}</span>
                        </span>
                      ) : '-'}
                    </td>
                    <td className="p-3">{r.kills}</td>
                    <td className="p-3">{r.played}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : teams.length === 0 ? (
        <div className="clip-card card-surface border border-[#2b2d30] p-6 text-sm text-[#a4a6aa]">
          {ar ? 'مفيش ماتشات تيمات خلصت لسه.' : 'No team matches have finished yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#2b2d30]">
          <table className="w-full min-w-[460px] text-sm" data-testid="teams-board">
            <thead className="bg-brand-surface text-[11px] font-bold text-[#a4a6aa]">
              <tr>
                <th className="p-3 text-start">#</th>
                <th className="p-3 text-start">{ar ? 'التيم' : 'Team'}</th>
                <th className="p-3 text-start">{ar ? 'فوز' : 'Wins'}</th>
                <th className="p-3 text-start">{ar ? 'خسارة' : 'Losses'}</th>
                <th className="p-3 text-start">{ar ? 'ماتشات' : 'Matches'}</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((r) => (
                <tr key={r.team_id} className={`border-t border-[#2b2d30] ${r.rank <= 3 ? `row-top${r.rank}` : ''}`}>
                  <td className="p-3 font-extrabold text-brand-accent">{r.rank}</td>
                  <td className="p-3 font-bold text-[#f4f4ed]">{r.tag ? `${r.tag} · ` : ''}{r.name}</td>
                  <td className="p-3 font-extrabold text-brand-accent">{r.wins}</td>
                  <td className="p-3">{r.losses}</td>
                  <td className="p-3">{r.played}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
