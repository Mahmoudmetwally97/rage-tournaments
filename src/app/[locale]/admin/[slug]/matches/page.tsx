import { BRAND } from '@/brand';
import { label } from '@/lib/labels';
import { duelLabel } from '@/lib/format';
import { requireOrganizer, tr } from '@/lib/admin';
import { Btn, Card, Flash, Hidden, Pill, inputCls } from '@/components/admin/ui';
import { seedStage, createStage, advanceStage, seedBracket, saveTeamMatch, saveTeamMatchDe, setStageFormat, setStageVariant, setBracketBestOf, updateStage, deleteStage, setBracketPublished } from '../../actions';
import { LiveBracket } from '@/components/tournaments/LiveBracket';
import { DeleteStageForm } from '@/components/admin/DeleteStageForm';
import { loadBracket } from '@/lib/bracket';
import { TeamBracket } from '@/components/tournaments/TeamBracket';
import { RoomBoard } from '@/components/admin/RoomBoard';
import { StageBracket } from '@/components/admin/StageBracket';
import { MatchTable, type TableMatch } from '@/components/admin/MatchTable';

export default async function MatchesPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ ok?: string; err?: string; stage?: string; round?: string }>;
}) {
  const { locale: l, slug } = await params;
  const sp = await searchParams;
  const { locale, supabase, tournament: t } = await requireOrganizer(l, slug);
  const tid = t!.id as string;

  const br = await loadBracket(supabase, tid);
  const isBracketStage = br.format === 'single_elim' || br.format === 'double_elim';
  if (t!.competition_type === 'team' || isBracketStage) {
    const { rounds, sides, stageId, format, variant, mode, semiBestOf, finalBestOf } = br;
    const ar = locale === 'ar';
    const isDouble = format === 'double_elim';
    const isSolo = mode !== 'team';
    const whoPlural = isSolo ? (ar ? 'اللاعبين' : 'players') : (ar ? 'التيمات' : 'teams');
    return (
      <div className="space-y-4">
        <Flash ok={sp.ok} err={sp.err} />
        <Card title={isSolo ? duelLabel(format, variant, ar) : tr(locale, 'نظام المرحلة', 'Stage format')}>
          <form action={setStageFormat} className="flex flex-wrap items-end gap-2">
            <Hidden values={{ locale, slug, stage_id: stageId ?? '' }} />
            <label className="text-xs text-[#a4a6aa]">
              {tr(locale, 'نظام المنافسة', 'Competition format')}
              <select name="format" defaultValue={isDouble ? 'double_elim' : 'single_elim'} className={inputCls} data-testid="stage-format">
                <option value="single_elim">{tr(locale, 'إقصاء مباشر (Single elimination)', 'Single elimination')}</option>
                <option value="double_elim">{tr(locale, 'إقصاء مزدوج (Double elimination)', 'Double elimination')}</option>
              </select>
            </label>
            <Btn>{tr(locale, 'حفظ النظام', 'Save format')}</Btn>
          </form>
          <p className="mt-2 text-xs text-[#6f7276]">
            {tr(locale, 'تغيير النظام بيمسح ماتشات المرحلة عشان تولّدها من جديد، وممنوع بعد وجود نتائج.', "Changing the format clears this stage's matches so you can seed again; blocked once results exist.")}
          </p>
          {isSolo && (
            <form action={setStageVariant} className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#2b2d30] pt-3">
              <Hidden values={{ locale, slug, stage_id: stageId ?? '' }} />
{BRAND.modes.sniperVariant && (
              <label className="flex items-center gap-2 text-xs font-bold text-[#a4a6aa]">
                <input type="checkbox" name="variant" value="sniper" defaultChecked={variant === 'sniper'} className="h-4 w-4 accent-brand-accent" data-testid="stage-sniper" />
                {tr(locale, 'Sniper 1v1 (سنابر بس)', 'Sniper 1v1 (snipers only)')}
              </label>
)}
              <Btn>{tr(locale, 'حفظ النوع', 'Save variant')}</Btn>
              <span className="text-[11px] text-[#6f7276]">{tr(locale, 'الشكل بس: بيغيّر اسم النظام وقواعد الماتش، البطولة نفسها 1v1.', 'Label only: it changes the format name and the match rules shown, the bracket itself is still 1v1.')}</span>
            </form>
          )}
          {isSolo && (
            <form action={setBracketBestOf} className="mt-3 flex flex-wrap items-end gap-3 border-t border-[#2b2d30] pt-3">
              <Hidden values={{ locale, slug, stage_id: stageId ?? '' }} />
              <label className="text-xs text-[#a4a6aa]">
                {tr(locale, 'طول ماتشات نصف النهائي', 'Semi-final match length')}
                <select name="semi" defaultValue={String(semiBestOf)} className={inputCls} data-testid="semi-best-of">
                  <option value="1">BO1 — ماتش واحد</option>
                  <option value="3">BO3 — أفضل من ٣</option>
                </select>
              </label>
              <label className="text-xs text-[#a4a6aa]">
                {tr(locale, 'طول النهائي', 'Final match length')}
                <select name="final" defaultValue={String(finalBestOf)} className={inputCls} data-testid="final-best-of">
                  <option value="1">BO1 — ماتش واحد</option>
                  <option value="3">BO3 — أفضل من ٣</option>
                </select>
              </label>
              <Btn>{tr(locale, 'حفظ طول الماتش', 'Save match length')}</Btn>
              <span className="text-[11px] text-[#6f7276]">
                {tr(locale, 'باقي الماتشات BO1. في BO3 النتيجة بتتكتب مابات: 2-0 أو 2-1، واللي ياخد مابين يكسب.', 'Every other match stays BO1. In a BO3 the score is maps won, 2-0 or 2-1, and two maps win the match.')}
              </span>
            </form>
          )}
        </Card>

        <Card
          title={isDouble ? tr(locale, 'إقصاء مزدوج', 'Double elimination') : tr(locale, 'إقصاء مباشر', 'Single elimination')}
          right={
            <form action={seedBracket}>
              <Hidden values={{ locale, slug, tid, stage_id: stageId ?? '' }} />
              <Btn tone="primary">
                {isDouble
                  ? tr(locale, 'توليد مسار الفائزين والخاسرين', 'Generate winners and losers brackets')
                  : tr(locale, `توليد البراكت من ${whoPlural} اللي عملوا تشيك إن`, `Generate bracket from checked-in ${whoPlural}`)}
              </Btn>
            </form>
          }
        >
          <p className="mb-3 text-xs text-[#a4a6aa]">
            {isDouble
              ? tr(locale, 'كل تيم بياخد فرصة تانية: الخسارة الأولى بتنزّله مسار الخاسرين، والخسارة التانية بتخرجه. النهائي بين بطل المسارين، ولو كسب بتاع الخاسرين بيتعمل ماتش فاصل.', 'Every team gets a second chance: a first loss drops it to the losers bracket, a second loss ends it. The final is winners champion against losers champion, and a deciding game is added if the losers-bracket team wins.')
              : tr(locale, 'التيم الأعلى ترتيباً بيعدي لو العدد فردي (bye). إعادة التوليد مسموحة طالما مفيش نتايج.', 'Top seeds get a bye when the count is not a power of 2. Regenerating is allowed until results exist.')}
          </p>
          <TeamBracket
            rounds={rounds}
            sides={sides}
            ar={ar}
            base={`/${locale}/admin/${slug}/matches`}
            selectedRound={Number(sp.round) || undefined}
            renderAction={(m) =>
              m.a && m.b ? (
                <form action={isDouble ? saveTeamMatchDe : saveTeamMatch} className="flex flex-wrap items-center gap-1 border-t border-[#2b2d30] p-2">
                  <Hidden values={{ locale, slug, tid, match_id: m.id }} />
                  {m.bestOf > 1 && (
                    <span className="text-[10px] font-extrabold text-brand-accent" title={ar ? 'عدد المابات' : 'maps'}>
                      BO{m.bestOf}
                    </span>
                  )}
                  <input name="score_a" type="number" min={0} max={m.bestOf > 1 ? m.bestOf - 1 : undefined} required defaultValue={m.scoreA ?? ''} dir="ltr" className={`${inputCls} w-12 !py-1 text-center`} aria-label="A" />
                  <span className="text-[#6f7276]">-</span>
                  <input name="score_b" type="number" min={0} max={m.bestOf > 1 ? m.bestOf - 1 : undefined} required defaultValue={m.scoreB ?? ''} dir="ltr" className={`${inputCls} w-12 !py-1 text-center`} aria-label="B" />
                  <Btn tone="primary">{tr(locale, 'حفظ', 'Save')}</Btn>
                </form>
              ) : null
            }
          />
        </Card>
      </div>
    );
  }

  const { data: stageRows } = await supabase.from('stages').select('id,stage_order,name_ar,name_en,status,qualify_count,advance_rule').eq('tournament_id', tid).order('stage_order');
  const stages = stageRows ?? [];
  const selOrder = Number(sp.stage) || stages.find((x) => x.status === 'active')?.stage_order || stages[0]?.stage_order || 1;
  const sel = stages.find((x) => x.stage_order === selOrder);
  const allIds = stages.map((x) => x.id);
  const { data: allMatches } = await supabase.from('matches').select('id,stage_id,group_id,status').in('stage_id', allIds.length ? allIds : ['00000000-0000-0000-0000-000000000000']);
  const { data: allGroups } = await supabase.from('group_participants').select('group_id,registration_id,groups(stage_id)');
  const bracket = stages.map((x) => {
    const ms = (allMatches ?? []).filter((m) => m.stage_id === x.id);
    const rooms = new Set(ms.map((m) => m.group_id)).size;
    const players = (allGroups ?? []).filter((g) => {
      const gg = g.groups as unknown as { stage_id: string } | { stage_id: string }[] | null;
      return (Array.isArray(gg) ? gg[0]?.stage_id : gg?.stage_id) === x.id;
    }).length;
    return { order: x.stage_order, name: locale === 'ar' ? x.name_ar : x.name_en, status: x.status, rooms, players, qualify: x.qualify_count, rule: x.advance_rule, scored: ms.filter((m) => m.status === 'completed').length, total: ms.length };
  });
  const { data: matches } = await supabase
    .from('matches')
    .select('id,status,round_number,match_number,group_id,groups(name,group_order)')
    .eq('stage_id', sel?.id ?? '00000000-0000-0000-0000-000000000000')
    .order('match_number')
    .order('round_number');
  const { data: gps } = await supabase
    .from('group_participants')
    .select('group_id,registration_id,seed_in_group,registrations(ign_snapshot),groups!inner(id,name,group_order,stage_id)')
    .eq('groups.stage_id', sel?.id ?? '00000000-0000-0000-0000-000000000000')
    .order('seed_in_group');
  const lockedGroups = new Set((matches ?? []).filter((m) => m.status === 'completed').map((m) => m.group_id));
  const roomMap = new Map<string, { id: string; name: string; order: number; locked: boolean; players: { id: string; ign: string }[] }>();
  for (const g of gps ?? []) {
    const gr = g.groups as unknown as { id: string; name: string; group_order: number } | { id: string; name: string; group_order: number }[];
    const grp = Array.isArray(gr) ? gr[0]! : gr;
    const rg = g.registrations as unknown as { ign_snapshot: string } | { ign_snapshot: string }[] | null;
    const ign = (Array.isArray(rg) ? rg[0]?.ign_snapshot : rg?.ign_snapshot) ?? '';
    if (!roomMap.has(grp.id)) roomMap.set(grp.id, { id: grp.id, name: grp.name, order: grp.group_order, locked: lockedGroups.has(grp.id), players: [] });
    roomMap.get(grp.id)!.players.push({ id: g.registration_id, ign });
  }
  const boardRooms = [...roomMap.values()].sort((x, y) => x.order - y.order);
  const { count: stageResultCount } = await supabase.from('match_results').select('id', { count: 'exact', head: true }).in('match_id', (matches ?? []).length ? (matches ?? []).map((m) => m.id) : ['00000000-0000-0000-0000-000000000000']);
  const nextExists = stages.some((x) => x.stage_order === selOrder + 1);
  const allDone = (matches ?? []).length > 0 && (matches ?? []).every((m) => m.status === 'completed');
  const ids = (matches ?? []).map((m) => m.id);
  const safe = ids.length ? ids : ['00000000-0000-0000-0000-000000000000'];
  const [{ data: parts }, { data: results }] = await Promise.all([
    supabase.from('match_participants').select('match_id,registration_id,slot_number,registrations(ign_snapshot)').in('match_id', safe).order('slot_number'),
    supabase.from('match_results').select('match_id,registration_id,placement,kills,points_awarded').in('match_id', safe).eq('is_current', true)
  ]);

  const isLastStage = !nextExists;
  const ignOf = new Map<string, string>();
  for (const pp of parts ?? []) {
    const rg = pp.registrations as unknown as { ign_snapshot: string } | { ign_snapshot: string }[] | null;
    ignOf.set(pp.registration_id, (Array.isArray(rg) ? rg[0]?.ign_snapshot : rg?.ign_snapshot) ?? '');
  }
  const totals = new Map<string, { pts: number; kills: number }>();
  for (const r of results ?? []) {
    const c = totals.get(r.registration_id) ?? { pts: 0, kills: 0 };
    c.pts += Number(r.points_awarded ?? 0);
    c.kills += Number(r.kills ?? 0);
    totals.set(r.registration_id, c);
  }
  const rankedStage = [...totals.entries()].map(([id, v]) => ({ id, ign: ignOf.get(id) ?? '', ...v })).sort((a, b) => b.pts - a.pts || b.kills - a.kills);
  const regGroup = new Map<string, string>((gps ?? []).map((g) => [g.registration_id as string, g.group_id as string]));
  const advN = sel?.qualify_count ?? 1;
  const advRule = sel?.advance_rule ?? 'top_n_overall';
  let advPreview: typeof rankedStage | null = null;
  if (advRule === 'top_n_overall') advPreview = rankedStage.slice(0, advN);
  else if (advRule === 'top_n_per_group') {
    const per = new Map<string, number>();
    advPreview = rankedStage.filter((x) => { const g = regGroup.get(x.id) ?? ''; const k = per.get(g) ?? 0; per.set(g, k + 1); return k < advN; });
  }
  const scoredCount = (matches ?? []).filter((m) => m.status === 'completed').length;
  const ar2 = locale === 'ar';
  const nextName = (() => { const n = stages.find((x) => x.stage_order === selOrder + 1); return n ? (ar2 ? n.name_ar : n.name_en) : ''; })();

  const tableMatches: TableMatch[] = (matches ?? [])
    .map((m) => {
      const mp = (parts ?? []).filter((p) => p.match_id === m.id);
      const res = new Map((results ?? []).filter((r) => r.match_id === m.id).map((r) => [r.registration_id, r]));
      const g = m.groups as unknown as { name: string; group_order: number } | { name: string; group_order: number }[] | null;
      const grp = Array.isArray(g) ? g[0] : g;
      return {
        id: m.id,
        groupId: (m.group_id as string) ?? '',
        groupName: grp?.name ?? '',
        groupOrder: grp?.group_order ?? 0,
        round: m.round_number as number,
        status: m.status as string,
        players: mp.map((p) => {
          const r = res.get(p.registration_id);
          const reg = p.registrations as unknown as { ign_snapshot: string } | { ign_snapshot: string }[] | null;
          const ign = (Array.isArray(reg) ? reg[0]?.ign_snapshot : reg?.ign_snapshot) ?? '';
          return { regId: p.registration_id, ign, rank: r?.placement != null ? String(r.placement) : '', kills: r?.kills != null ? String(r.kills) : '0', points: r ? String(Number(r.points_awarded)) : '' };
        })
      };
    })
    .sort((a, b) => a.groupOrder - b.groupOrder || a.round - b.round);

  return (
    <div className="space-y-4">
      <Flash ok={sp.ok} err={sp.err} />
      <Card title={tr(locale, 'نظام 1v1 (فردي)', '1v1 system')}>
        <p className="mb-3 text-xs text-[#a4a6aa]">
          {tr(locale, 'ماتشات فردية لاعب ضد لاعب: إقصاء مباشر أو إقصاء مزدوج (كل لاعب بياخد فرصة تانية)، وتقدر تخليه Sniper. أول ما تنشئها الصفحة دي بتتحول لشاشة البراكت.', 'Head-to-head matches: single or double elimination (every player gets a second chance in double), and you can make it Sniper. Once created, this page switches to the bracket screen.')}
        </p>
        <form action={createStage} className="flex flex-wrap items-end gap-3">
          <Hidden values={{ locale, slug, tid, name_ar: '1v1', name_en: '1v1', qualify: '1' }} />
          <label className="text-xs text-[#a4a6aa]">
            {tr(locale, 'النظام', 'Format')}
            <select name="format" defaultValue="single_elim" className={inputCls} data-testid="duel-format">
              <option value="single_elim">{tr(locale, 'إقصاء مباشر (Single elimination)', 'Single elimination')}</option>
              <option value="double_elim">{tr(locale, 'إقصاء مزدوج (Double elimination)', 'Double elimination')}</option>
            </select>
          </label>
{BRAND.modes.sniperVariant && (
          <label className="flex items-center gap-2 pb-2 text-xs font-bold text-[#a4a6aa]">
            <input type="checkbox" name="variant" value="sniper" className="h-4 w-4 accent-brand-accent" data-testid="duel-sniper" />
            {tr(locale, 'Sniper 1v1', 'Sniper 1v1')}
          </label>
)}
          <Btn tone="primary">{tr(locale, 'إنشاء مرحلة 1v1', 'Create 1v1 stage')}</Btn>
        </form>
      </Card>

      {sel && (
        <Card title={tr(locale, `خطوات المرحلة ${selOrder}: ${ar2 ? sel.name_ar : sel.name_en}`, `Stage ${selOrder} steps: ${ar2 ? sel.name_ar : sel.name_en}`)}>
          <ol className="space-y-3 text-sm text-[#f4f4ed]" data-testid="stage-flow">
            <li className="flex gap-3">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center text-xs font-black ${allDone ? 'bg-brand-accent text-brand-ink' : 'bg-[#2b2d30] text-[#a4a6aa]'}`}>{allDone ? '✓' : '1'}</span>
              <div>
                <p className="font-extrabold">{tr(locale, 'سجّل نتايج الماتشات', 'Enter the match results')}</p>
                <p className="text-xs text-[#a4a6aa]">{tr(locale, `${scoredCount} من ${(matches ?? []).length} ماتش اتسجل.`, `${scoredCount} of ${(matches ?? []).length} matches scored.`)}</p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center bg-[#2b2d30] text-xs font-black text-[#a4a6aa]">2</span>
              <div>
                <p className="font-extrabold">{tr(locale, 'النقط بتتحسب لوحدها', 'Points are added automatically')}</p>
                <p className="text-xs text-[#a4a6aa]">{tr(locale, 'من جدول النقط (نقط المركز + نقط الكيلز). مش بتضيف نقط بإيدك.', 'From the points table (placement points + kill points). You do not add points by hand.')}</p>
                {stages.length > 1 && <p className="mt-1 text-xs font-bold text-brand-accent">{tr(locale, 'مهم: الترتيب النهائي = مجموع نقط وكيلز كل المراحل (المرحلة الأولى + التانية).', 'Important: the final standing = total points and kills of all stages (stage 1 + stage 2).')}</p>}
              </div>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center bg-[#2b2d30] text-xs font-black text-[#a4a6aa]">3</span>
              <div className="min-w-0">
                {isLastStage ? (
                  <>
                    <p className="font-extrabold">{tr(locale, 'دي آخر مرحلة', 'This is the last stage')}</p>
                    <p className="text-xs text-[#a4a6aa]">{tr(locale, 'مفيش ترقية بعدها. بعد ما تخلص النتايج الترتيب النهائي بيظهر في صفحة البطولة.', 'Nothing to advance after it. Once results are in, the final standing shows on the tournament page.')}</p>
                  </>
                ) : (
                  <>
                    <p className="font-extrabold">{tr(locale, `اختار مين يتأهل لـ ${nextName}`, `Choose who advances to ${nextName}`)}</p>
                    <p className="text-xs text-[#a4a6aa]">
                      {advRule === 'top_n_per_group'
                        ? tr(locale, `أفضل ${advN} من كل مجموعة (حسب نقط المرحلة دي).`, `Top ${advN} of each group (by this stage's points).`)
                        : advRule === 'top_n_total'
                          ? tr(locale, `إجمالي ${advN} لاعب، بتتحدد وقت الترقية.`, `${advN} players in total, decided when you advance.`)
                          : tr(locale, `أفضل ${advN} في المرحلة كلها (حسب نقط المرحلة دي).`, `Top ${advN} overall (by this stage's points).`)}
                    </p>
                    {allDone && advPreview && advPreview.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2" data-testid="advance-preview">
                        {advPreview.map((x, i) => (
                          <li key={x.id} className="border border-brand-accent/50 bg-[#12140a] px-2 py-1 text-xs"><span className="text-brand-accent">{i + 1}.</span> {x.ign} <span className="text-[#a4a6aa]">· {x.pts} {tr(locale, 'نقطة', 'pts')} · {x.kills} {tr(locale, 'كيل', 'kills')}</span></li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-1 text-[11px] text-[#6f7276]">{!allDone ? tr(locale, 'لازم كل الماتشات تتسجل الأول.', 'Score all matches first.') : tr(locale, 'دي معاينة. الترقية بتتأكد من الزرار تحت (ترقية وتوليد الغرف).', 'This is a preview. You confirm with the button below (Advance and seed rooms).')}</p>
                  </>
                )}
              </div>
            </li>
          </ol>
        </Card>
      )}

      <Card title={tr(locale, 'المراحل والبراكت', 'Stages and bracket')}>
        {stages.length > 0 && <StageBracket stages={bracket} selected={selOrder} base={`/${locale}/admin/${slug}/matches`} ar={locale === 'ar'} statusLabel={(x) => label(locale, x)} />}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <form action={createStage} className="space-y-2">
            <Hidden values={{ locale, slug, tid }} />
            <p className="text-xs font-bold text-[#a4a6aa]">{tr(locale, 'إضافة مرحلة جديدة', 'Add a stage')}</p>
            <input name="name_ar" required placeholder={tr(locale, 'الاسم بالعربي (مثال: النهائي)', 'Arabic name')} className={inputCls} />
            <input name="name_en" required placeholder={tr(locale, 'الاسم بالإنجليزي (مثال: Final)', 'English name (e.g. Final)')} className={inputCls} />
            <Btn>{tr(locale, 'إضافة مرحلة', 'Add stage')}</Btn>
          </form>
          {nextExists && (
            <form action={advanceStage} className="space-y-2">
              <Hidden values={{ locale, slug, tid, from: String(selOrder) }} />
              <p className="text-xs font-bold text-[#a4a6aa]">{tr(locale, `ترقية أفضل اللاعبين من مرحلة ${selOrder} للمرحلة التالية`, `Advance the top players from stage ${selOrder}`)}</p>
              <input name="top_n" type="number" min={1} defaultValue={sel?.qualify_count ?? 1} className={inputCls} aria-label="Top N" />
              <select name="advance_rule" defaultValue={sel?.advance_rule ?? 'top_n_overall'} className={inputCls} aria-label="Advance mode">
                <option value="top_n_overall">{tr(locale, 'أفضل N في المرحلة كلها', 'Top N overall (all rooms together)')}</option>
                <option value="top_n_per_group">{tr(locale, 'أفضل N من كل مجموعة', 'Top N per group')}</option>
                <option value="top_n_total">{tr(locale, 'إجمالي N متأهل موزعين على المجموعات (والباقي أحسن النتائج)', 'Total N across groups (rest filled by best overall)')}</option>
              </select>
              <Btn tone="primary">{tr(locale, 'ترقية وتوليد الغرف', 'Advance and seed rooms')}</Btn>
              {(() => {
                const withRes = new Set((results ?? []).map((r) => r.registration_id)).size;
                const rule = sel?.advance_rule ?? 'top_n_overall';
                const n = sel?.qualify_count ?? 1;
                if (!allDone || withRes === 0) return null;
                if (rule !== 'top_n_per_group' && withRes < n) return <p className="text-[11px] font-bold text-[#f59e0b]">{tr(locale, `تنبيه: ${withRes} لاعب بس عندهم نتائج، فهيتأهل ${withRes} من ${n}.`, `Heads up: only ${withRes} players have results, so ${withRes} of ${n} will qualify.`)}</p>;
                return <p className="text-[11px] text-[#6f7276]">{tr(locale, `${withRes} لاعب عندهم نتائج.`, `${withRes} players have results.`)}</p>;
              })()}
              {!allDone && <p className="text-[11px] text-[#6f7276]">{tr(locale, 'لازم كل ماتشات المرحلة تكون مكتملة.', 'All matches of the stage must be scored first.')}</p>}
            </form>
          )}
        </div>
      </Card>

      {sel && (
        <Card title={tr(locale, `تعديل المرحلة ${selOrder}`, `Edit stage ${selOrder}`)}>
          <div className="grid gap-4 md:grid-cols-2">
            <form action={updateStage} className="space-y-2">
              <Hidden values={{ locale, slug, stage_id: sel.id, order: String(selOrder) }} />
              <input name="name_ar" required defaultValue={sel.name_ar} placeholder={tr(locale, 'الاسم بالعربي', 'Arabic name')} className={inputCls} />
              <input name="name_en" required defaultValue={sel.name_en} placeholder={tr(locale, 'الاسم بالإنجليزي', 'English name')} className={inputCls} />
              {isLastStage ? (
                <>
                  <input type="hidden" name="qualify" value={sel.qualify_count ?? 1} />
                  <input type="hidden" name="advance_rule" value={sel.advance_rule ?? 'top_n_overall'} />
                  <p className="text-[11px] text-[#6f7276]">{tr(locale, 'دي آخر مرحلة، فمفيش إعدادات تأهل.', 'This is the last stage, so there are no qualify settings.')}</p>
                </>
              ) : (
                <>
                  <label className="block text-[11px] font-bold text-[#a4a6aa]">{tr(locale, 'عدد المتأهلين للمرحلة التالية', 'Players who advance')}</label>
                  <input name="qualify" type="number" min={1} defaultValue={sel.qualify_count ?? 1} className={inputCls} />
                  <label className="block text-[11px] font-bold text-[#a4a6aa]">{tr(locale, 'طريقة الترقية', 'Advance mode')}</label>
                  <select name="advance_rule" defaultValue={sel.advance_rule ?? 'top_n_overall'} className={inputCls} aria-label="Advance mode">
                    <option value="top_n_overall">{tr(locale, 'أفضل N في المرحلة كلها', 'Top N overall (all rooms together)')}</option>
                    <option value="top_n_per_group">{tr(locale, 'أفضل N من كل مجموعة', 'Top N per group')}</option>
                    <option value="top_n_total">{tr(locale, 'إجمالي N متأهل موزعين على المجموعات (والباقي أحسن النتائج)', 'Total N across groups (rest filled by best overall)')}</option>
                  </select>
                </>
              )}
              <Btn tone="primary">{tr(locale, 'حفظ التعديل', 'Save changes')}</Btn>
            </form>
            <div className="space-y-2">
              <p className="text-xs text-[#a4a6aa]">{tr(locale, 'الحذف بيمسح الغرف والماتشات بتاعة المرحلة، وبيرقّم المراحل اللي بعدها من جديد. لو فيها نتائج بيطلب تأكيد صريح، وكل حاجة بتتسجل في السجل.', 'Deleting removes this stage\'s rooms and matches and renumbers the later stages. If it has results you must confirm explicitly. Everything is audit-logged.')}</p>
              <DeleteStageForm action={deleteStage} hidden={{ locale, slug, stage_id: sel.id, order: String(selOrder) }} ar={locale === 'ar'} name={locale === 'ar' ? sel.name_ar : sel.name_en} label={selOrder === 2 ? (locale === 'ar' ? 'شيل المرحلة الثانية' : 'Remove second stage') : undefined} rooms={boardRooms.length || new Set((matches ?? []).map((m) => m.group_id)).size} matches={(matches ?? []).length} results={stageResultCount ?? 0} />
            </div>
          </div>
        </Card>
      )}

      {!stages.some((x) => x.stage_order === 2) && (
        <Card title={tr(locale, 'المرحلة الثانية', 'Second stage')}>
          <p className="mb-3 text-xs text-[#a4a6aa]">
            {tr(locale, 'البطولات الجديدة بتاخد مرحلة تانية (النهائي) فاضية من الأول، وتقدر تشيلها في أي وقت. البطولة دي مش عندها مرحلة تانية، ضيفها بزرار واحد.', 'New tournaments start with an empty second stage (the Final) and you can remove it any time. This one has no second stage yet, add it in one click.')}
          </p>
          <form action={createStage} className="flex flex-wrap items-center gap-2">
            <Hidden values={{ locale, slug, tid, name_ar: 'النهائي', name_en: 'Final', qualify: '1' }} />
            <Btn tone="primary">{tr(locale, 'إضافة المرحلة الثانية (النهائي)', 'Add second stage (Final)')}</Btn>
          </form>
        </Card>
      )}

      {stages.some((x) => x.stage_order === 1) && (
        <Card title={tr(locale, 'البراكت (مسودة حتى تعتمده)', 'Bracket (draft until you publish)')}>
          <div className="flex flex-wrap items-center gap-3">
            <Pill on={Boolean(t!.bracket_published)}>{t!.bracket_published ? tr(locale, 'منشور للكل', 'Published') : tr(locale, 'مسودة', 'Draft')}</Pill>
            <form action={setBracketPublished}>
              <Hidden values={{ locale, slug, tid, order: String(selOrder), publish: t!.bracket_published ? '0' : '1' }} />
              <Btn tone="primary">{t!.bracket_published ? tr(locale, 'إخفاء البراكت (رجوع لمسودة)', 'Unpublish (back to draft)') : tr(locale, 'اعتماد ونشر البراكت', 'Approve and publish bracket')}</Btn>
            </form>
            <p className="text-[11px] text-[#a4a6aa]">{tr(locale, 'بعد النشر اللاعيبة والزوار يشوفوه ويتحدث لايف مع النتايج. تقدر تنقل لاعيبة بين المجموعات قبل ما تبدأ نتايجها.', 'After publishing, players and visitors see it and it updates live with results. You can move players between groups until their room has results.')}</p>
          </div>
          <div className="mt-3 -mx-4"><LiveBracket slug={slug} ar={locale === 'ar'} /></div>
        </Card>
      )}

      {boardRooms.length > 0 && (
        <Card title={tr(locale, 'توزيع اللاعبين على المجموعات', 'Players per group')}>
          <RoomBoard rooms={boardRooms} roomSize={t!.room_size as number} slug={slug} locale={locale} />
        </Card>
      )}

      <Card
        title={tr(locale, 'المجموعات والماتشات', 'Groups and matches')}
        right={
          <form action={seedStage} className="flex flex-wrap items-center gap-2">
            <Hidden values={{ locale, slug, tid, order: String(selOrder) }} />
            <input name="groups" type="number" min={1} placeholder={tr(locale, 'عدد المجموعات (فاضي = تلقائي)', 'Groups (empty = auto)')} className={inputCls + ' !w-44'} aria-label="Groups" />
            <select name="mode" className={inputCls + ' !w-40'} aria-label="Split">
              <option value="balanced">{tr(locale, 'توزيع متوازن بالسييد', 'Balanced by seed')}</option>
              <option value="random">{tr(locale, 'عشوائي', 'Random')}</option>
            </select>
            <Btn tone="primary">{tr(locale, 'توليد الغرف من اللاعبين اللي عملوا تشيك إن', 'Seed rooms from checked-in players')}</Btn>
            <button type="submit" name="auto" value="1" formNoValidate className="clip-btn border border-brand-accent/60 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.1em] text-brand-accent hover:bg-brand-accent/10">{tr(locale, 'توزيع تلقائي على مجموعات', 'Auto-distribute into groups')}</button>
          </form>
        }
      >
        <p className="text-xs text-[#a4a6aa]">
          {tr(locale, `حجم المجموعة ${t!.room_size}. إعادة التوليد مسموحة طالما لا توجد نتائج.`, `Group size ${t!.room_size}. Re-seeding is allowed until results exist.`)}
        </p>
      </Card>

      {(matches ?? []).length === 0 && (
        <p className="text-sm text-[#a4a6aa]">{tr(locale, 'لم يتم توليد ماتشات بعد.', 'No matches seeded yet.')}</p>
      )}

      <Card title={tr(locale, 'جدول الماتشات', 'Match list')}>
        <p className="mb-3 text-xs text-[#a4a6aa]">
          {tr(locale, 'اختار المجموعة أو دوّر باسم اللاعب، وادخل الترتيب والكيلز في صف واحد.', 'Pick a group or search a player, then enter rank and kills in one row.')}
        </p>
        <MatchTable matches={tableMatches} locale={locale} slug={slug} />
      </Card>
    </div>
  );
}
