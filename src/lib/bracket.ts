import type { SupabaseClient } from '@supabase/supabase-js';

export interface BMatch {
  id: string; round: number; number: number; status: string;
  a: { id: string; name: string; logo?: string | null; tag?: string } | null; b: { id: string; name: string; logo?: string | null; tag?: string } | null;
  scoreA: number | null; scoreB: number | null; winnerId: string | null; next: string | null;
  bracket: string | null; isReset: boolean; bestOf: number;
}

export type BSides = { winners: BMatch[][]; losers: BMatch[][]; final: BMatch[] };

export async function loadBracket(sb: SupabaseClient, tournamentId: string): Promise<{ rounds: BMatch[][]; sides: BSides; stageId: string | null; format: string | null; variant: string | null; mode: string | null; semiBestOf: number; finalBestOf: number }> {
  const empty: BSides = { winners: [], losers: [], final: [] };
  const { data: stages } = await sb.from('stages').select('id,format,stage_variant,participant_mode,semi_best_of,final_best_of').eq('tournament_id', tournamentId).order('stage_order');
  const pick = (stages ?? []).find((x) => x.format === 'single_elim' || x.format === 'double_elim') ?? (stages ?? [])[0];
  const stageId = pick?.id as string | undefined;
  const format = (pick?.format as string | undefined) ?? null;
  const variant = (pick?.stage_variant as string | undefined) ?? null;
  const mode = (pick?.participant_mode as string | undefined) ?? null;
  const semiBestOf = (pick?.semi_best_of as number | undefined) ?? 1;
  const finalBestOf = (pick?.final_best_of as number | undefined) ?? 1;
  if (!stageId) return { rounds: [], sides: empty, stageId: null, format, variant, mode, semiBestOf, finalBestOf };
  const { data: ms } = await sb.from('matches').select('id,round_number,match_number,status,score_a,score_b,winner_registration_id,next_match_id,bracket,is_reset').eq('stage_id', stageId).order('round_number').order('match_number');
  // How long each match is, read from where it sits in the bracket: the final round and the
  // round before it (the grand final and the two last rounds feeding it in a double elimination).
  const isBracket = format === 'single_elim' || format === 'double_elim';
  const maxRound = (bracket: string | null) => (ms ?? []).filter((m) => ((m.bracket as string | null) ?? null) === bracket).reduce((a, m) => Math.max(a, m.round_number as number), 0);
  const wMax = maxRound('winners');
  const lMax = maxRound('losers');
  const rMax = maxRound(null);
  const bestOf = (round: number, bracket: string | null): number => {
    if (!isBracket) return 1;
    if (bracket === 'final') return finalBestOf;
    if (bracket === 'winners') return round === wMax ? semiBestOf : 1;
    if (bracket === 'losers') return round === lMax ? semiBestOf : 1;
    if (round === rMax) return finalBestOf;
    if (rMax > 1 && round === rMax - 1) return semiBestOf;
    return 1;
  };
  const ids = (ms ?? []).map((m) => m.id);
  const { data: ps } = ids.length
    ? await sb.from('match_participants').select('match_id,slot_number,registration_id,registrations(ign_snapshot,team_id,display_override,hidden_public)').in('match_id', ids)
    : { data: [] as never[] };
  const teamIds = Array.from(new Set((ps ?? []).map((p) => { const x = p.registrations as unknown as { team_id: string | null } | { team_id: string | null }[] | null; return (Array.isArray(x) ? x[0]?.team_id : x?.team_id) ?? null; }).filter(Boolean))) as string[];
  const { data: tms } = teamIds.length ? await sb.from('teams').select('id,tag,logo_url').in('id', teamIds) : { data: [] as { id: string; tag: string; logo_url: string | null }[] };
  const tinfo = (r: unknown) => {
    const x = r as { team_id: string | null } | { team_id: string | null }[] | null;
    const id = (Array.isArray(x) ? x[0]?.team_id : x?.team_id) ?? null;
    const tm = (tms ?? []).find((q) => q.id === id);
    return { logo: tm?.logo_url ?? null, tag: tm?.tag };
  };
  const name = (r: unknown): string => {
    type R = { ign_snapshot: string; display_override?: string | null; hidden_public?: boolean };
    const x = r as R | R[] | null;
    const y = Array.isArray(x) ? x[0] : x;
    if (y?.hidden_public) return '—';
    return (y?.display_override?.trim() || y?.ign_snapshot) ?? '';
  };
  const rounds: BMatch[][] = [];
  const sides: BSides = { winners: [], losers: [], final: [] };
  for (const m of ms ?? []) {
    const slot = (n: number) => {
      const p = (ps ?? []).find((q) => q.match_id === m.id && q.slot_number === n);
      return p ? { id: p.registration_id as string, name: name(p.registrations), ...tinfo(p.registrations) } : null;
    };
    const brk = (m.bracket as string | null) ?? null;
    const bm: BMatch = { id: m.id, round: m.round_number, number: m.match_number, status: m.status, a: slot(1), b: slot(2), scoreA: m.score_a, scoreB: m.score_b, winnerId: m.winner_registration_id, next: m.next_match_id, bracket: brk, isReset: Boolean(m.is_reset), bestOf: bestOf(m.round_number as number, brk) };
    if (bm.bracket === 'winners') (sides.winners[m.round_number - 1] ??= []).push(bm);
    else if (bm.bracket === 'losers') (sides.losers[m.round_number - 1] ??= []).push(bm);
    else if (bm.bracket === 'final') sides.final.push(bm);
    else (rounds[m.round_number - 1] ??= []).push(bm);
  }
  const compact = (g: BMatch[][]) => g.filter(Boolean);
  return { rounds, sides: { winners: compact(sides.winners), losers: compact(sides.losers), final: sides.final }, stageId, format, variant, mode, semiBestOf, finalBestOf };
}
