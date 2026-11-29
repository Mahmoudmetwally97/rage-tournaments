import { BRAND } from '@/brand';
import { DEMO_TOURNAMENTS, type DemoTournament } from './demo-tournaments';
import { isSupabaseConfigured, sbSelect } from '@/lib/supabase/rest';

export type DataSource = 'db' | 'demo';

interface TournamentRow {
  id: string;
  slug: string;
  cover_image_url: string | null;
  title_ar: string;
  title_en: string;
  description_ar: string | null;
  description_en: string | null;
  competition_type: 'solo' | 'team';
  status: string;
  min_participants: number;
  max_participants: number;
  starts_at: string | null;
  is_test?: boolean;
  prize_summary_ar: string | null;
  prize_summary_en: string | null;
  rules_text_ar: string | null;
  rules_text_en: string | null;
  games: { name_ar: string; name_en: string } | null;
}

interface StageRow {
  tournament_id: string;
  stage_order: number;
  name_ar: string;
  name_en: string;
  format: string;
  qualify_count: number;
  advance_rule: string;
}

const STATUS_MAP: Record<string, DemoTournament['status']> = {
  registration_open: 'registration_open',
  registration_closed: 'registration_closed',
  check_in: 'check_in',
  ready: 'ready',
  live: 'live',
  completed: 'completed',
  archived: 'completed',
  cancelled: 'cancelled',
  suspended: 'suspended'
};

function toLines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n|•/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Hide bracketed placeholder wording; the UI shows its own 'announced later' text. */
function cleanPrize(v?: string | null): string {
  if (!v || /\[[^\]]*\]|placeholder|TBD/i.test(v)) return '';
  return v;
}

interface StandingRow { tournament_id: string; rank: number; ign: string; total_points: number; total_kills: number; best_placement: number | null; matches_played: number }

function mapRow(row: TournamentRow, stages: StageRow[], registeredCount: number, standings: StandingRow[] = []): DemoTournament {
  const stageRows = stages.filter((s) => s.tournament_id === row.id).sort((a, b) => a.stage_order - b.stage_order);
  const primaryFormat = stageRows[0]?.format ?? 'ffa';

  return {
    slug: row.slug,
    coverUrl: row.cover_image_url,
    isDemo: true,
    featured: true,
    isTest: Boolean(row.is_test),
    titleAr: row.title_ar,
    titleEn: row.title_en,
    gameAr: row.games?.name_ar ?? BRAND.wordmark,
    gameEn: row.games?.name_en ?? BRAND.wordmark,
    competitionType: row.competition_type,
    formatKey:
      primaryFormat === 'ffa'
        ? 'ffa'
        : primaryFormat === 'points'
          ? 'points'
          : primaryFormat === 'single_elim'
            ? 'single_elim'
            : primaryFormat === 'double_elim'
              ? 'double_elim'
              : 'groups_knockout',
    formatRaw: primaryFormat,
    formatLabel: primaryFormat.toUpperCase(),
    status: STATUS_MAP[row.status] ?? 'upcoming',
    registeredCount,
    maxParticipants: row.max_participants,
    startsAtIso: row.starts_at ?? '',
    prizeConfirmedAr: cleanPrize(row.prize_summary_ar),
    prizeConfirmedEn: cleanPrize(row.prize_summary_en),
    rulesAr: toLines(row.rules_text_ar),
    rulesEn: toLines(row.rules_text_en),
    stages: stageRows.map((s) => ({
      order: s.stage_order,
      nameAr: s.name_ar,
      nameEn: s.name_en,
      format: s.format,
      qualifies: s.advance_rule === 'top_n_overall' ? `Top ${s.qualify_count} overall` : `Top ${s.qualify_count} per group`
    })),
    sampleParticipants: standings
      .filter((r) => r.tournament_id === row.id)
      .sort((a, b) => a.rank - b.rank)
      .map((r) => ({ code: `#${r.rank}`, ign: r.ign, status: 'checked_in', points: Number(r.total_points), kills: Number(r.total_kills), bestPlacement: r.best_placement, matches: Number(r.matches_played) }))
  };
}

/**
 * Reads tournaments from Supabase. Falls back to the bundled demo data when the
 * project is not configured or the query fails, so the preview never goes blank.
 */
export async function getTournaments(opts: { includeTest?: boolean } = {}): Promise<{ items: DemoTournament[]; source: DataSource }> {
  if (!isSupabaseConfigured()) {
    return { items: DEMO_TOURNAMENTS, source: 'demo' };
  }

  try {
    const [rows, stages, registrations, standings] = await Promise.all([
      sbSelect<TournamentRow>('tournaments', {
        select: 'id,slug,cover_image_url,title_ar,title_en,description_ar,description_en,competition_type,status,min_participants,max_participants,starts_at,is_test,prize_summary_ar,prize_summary_en,rules_text_ar,rules_text_en,games(name_ar,name_en)',
        status: 'neq.archived',
        order: 'created_at.desc'
      }),
      sbSelect<StageRow>('stages', {
        select: 'tournament_id,stage_order,name_ar,name_en,format,qualify_count,advance_rule'
      }),
      sbSelect<{ tournament_id: string }>('registrations', { select: 'tournament_id' }),
      sbSelect<StandingRow>('tournament_standings', { select: 'tournament_id,rank,ign,total_points,total_kills,best_placement,matches_played' }).catch(() => [] as StandingRow[])
    ]);

    if (rows.length === 0) {
      return { items: DEMO_TOURNAMENTS, source: 'demo' };
    }

    const counts = registrations.reduce<Record<string, number>>((acc, r) => {
      acc[r.tournament_id] = (acc[r.tournament_id] ?? 0) + 1;
      return acc;
    }, {});

    return {
      items: rows.filter((row) => opts.includeTest || !row.is_test).map((row) => mapRow(row, stages, counts[row.id] ?? 0, standings)),
      source: 'db'
    };
  } catch {
    return { items: DEMO_TOURNAMENTS, source: 'demo' };
  }
}

export async function getTournamentBySlug(slug: string): Promise<{ item: DemoTournament | null; source: DataSource }> {
  const { items, source } = await getTournaments({ includeTest: true });
  return { item: items.find((t) => t.slug === slug) ?? null, source };
}

/** Home Featured slot: the soonest open or running real tournament, then upcoming, then the latest finished one. */
export function pickFeatured(items: DemoTournament[]): DemoTournament | undefined {
  const real = items.filter((t) => !t.isTest);
  const rank = (t: DemoTournament): number => {
    if (t.status === 'live' || t.status === 'check_in') return 0;
    if (t.status === 'registration_open') return 1;
    if (t.status === 'ready' || t.status === 'registration_closed' || t.status === 'upcoming') return 2;
    if (t.status === 'completed') return 4;
    return 5;
  };
  const when = (t: DemoTournament) => (t.startsAtIso ? new Date(t.startsAtIso).getTime() : Number.MAX_SAFE_INTEGER);
  return [...real].sort((a, b) => rank(a) - rank(b) || (rank(a) === 4 ? when(b) - when(a) : when(a) - when(b)))[0];
}
