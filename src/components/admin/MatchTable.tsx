'use client';

import { useMemo, useState } from 'react';
import { reopenMatch, saveMatch } from '@/app/[locale]/admin/actions';
import { Btn, Hidden, inputCls } from '@/components/admin/ui';

export type TablePlayer = { regId: string; ign: string; rank: string; kills: string; points: string };
export type TableMatch = { id: string; groupId: string; groupName: string; groupOrder: number; round: number; status: string; players: TablePlayer[] };

/**
 * Compact scoring list: one row per player, a group dropdown and a name search.
 * Filtered rows stay in the form (only visually hidden) so saving never drops a player.
 */
export function MatchTable({ matches, locale, slug }: { matches: TableMatch[]; locale: string; slug: string }) {
  const ar = locale === 'ar';
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();

  const groups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; order: number }>();
    for (const m of matches) if (m.groupId && !map.has(m.groupId)) map.set(m.groupId, { id: m.groupId, name: m.groupName, order: m.groupOrder });
    return [...map.values()].sort((a, b) => a.order - b.order);
  }, [matches]);

  const shown = matches.filter((m) => group === 'all' || m.groupId === group);
  const visible = shown.filter((m) => !needle || m.players.some((p) => p.ign.toLowerCase().includes(needle)));
  const scoredAll = matches.reduce((n, m) => n + (m.status === 'completed' ? 1 : 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[11px] font-bold text-[#a4a6aa]">
          {ar ? 'المجموعة' : 'Group'}
          <select value={group} onChange={(e) => setGroup(e.target.value)} className={`${inputCls} !w-40`} aria-label={ar ? 'اختر المجموعة' : 'Choose group'} data-testid="group-select">
            <option value="all">{ar ? 'كل المجموعات' : 'All groups'}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </label>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={ar ? 'دوّر باسم اللاعب' : 'Search a player'}
          className={`${inputCls} !w-56`}
          aria-label={ar ? 'بحث بالاسم' : 'Search by name'}
          data-testid="match-search"
        />
        <span className="text-[11px] text-[#6f7276] ltr-isolate">
          {ar ? `${visible.length} ماتش` : `${visible.length} match(es)`} · {ar ? 'خلص' : 'scored'} {scoredAll}/{matches.length}
        </span>
      </div>

      {visible.length === 0 && <p className="text-sm text-[#a4a6aa]">{ar ? 'مفيش ماتشات بالفلتر ده.' : 'No matches for this filter.'}</p>}

      {visible.map((m) => {
        const locked = m.status === 'completed';
        const scored = m.players.filter((p) => p.rank !== '').length;
        const head = (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2b2d30] px-3 py-2">
            <p className="text-xs font-extrabold text-[#f4f4ed]">
              {m.groupName} <span className="text-[#6f7276]">·</span> {ar ? 'راوند' : 'Round'} {m.round}
            </p>
            <p className="text-[11px] font-bold text-[#a4a6aa] ltr-isolate">
              <span className={locked ? 'text-brand-accent' : 'text-[#6f7276]'}>{scored}/{m.players.length}</span>
            </p>
          </div>
        );
        const rows = m.players.map((p, i) => {
          const dim = needle && !p.ign.toLowerCase().includes(needle);
          return (
            <tr key={p.regId} className={dim ? 'hidden' : ''}>
              <td className="px-3 py-1.5 text-[11px] text-[#6f7276] ltr-isolate">{i + 1}</td>
              <td className="px-2 py-1.5">
                <span className="block truncate text-sm font-bold text-[#f4f4ed]">{p.ign}</span>
              </td>
              <td className="px-2 py-1.5">
                <input name={`rank_${p.regId}`} type="number" min={1} defaultValue={p.rank} disabled={locked} className={`${inputCls} !py-1 !w-16 text-center`} aria-label={ar ? 'الترتيب' : 'Rank'} />
              </td>
              <td className="px-2 py-1.5">
                <input name={`kills_${p.regId}`} type="number" min={0} defaultValue={p.kills} disabled={locked} className={`${inputCls} !py-1 !w-16 text-center`} aria-label={ar ? 'كيلز' : 'Kills'} />
              </td>
              <td className="px-3 py-1.5 text-sm text-brand-accent ltr-isolate">{p.points === '' ? '-' : p.points}</td>
            </tr>
          );
        });
        const table = (
          <table className="w-full" data-testid={`match-table-${m.id}`}>
            <thead>
              <tr className="text-[10px] font-extrabold uppercase tracking-wide text-[#6f7276]">
                <th className="w-8 px-3 py-1.5 text-start">#</th>
                <th className="px-2 py-1.5 text-start">{ar ? 'اللاعب' : 'Player'}</th>
                <th className="px-2 py-1.5 text-start">{ar ? 'الترتيب' : 'Rank'}</th>
                <th className="px-2 py-1.5 text-start">{ar ? 'كيلز' : 'Kills'}</th>
                <th className="px-3 py-1.5 text-start">{ar ? 'نقاط' : 'Pts'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#23252a]">{rows}</tbody>
          </table>
        );
        return (
          <div key={m.id} className="clip-card border border-[#2b2d30] bg-[#101113]">
            {head}
            {locked ? (
              <div className="opacity-70">{table}</div>
            ) : (
              <form action={saveMatch}>
                <Hidden values={{ locale, slug, match_id: m.id }} />
                {table}
                <div className="border-t border-[#2b2d30] px-3 py-2">
                  <Btn tone="primary">{ar ? 'حفظ النتائج' : 'Save results'}</Btn>
                </div>
              </form>
            )}
            {locked && (
              <form action={reopenMatch} className="flex flex-wrap items-center gap-2 border-t border-[#2b2d30] px-3 py-2">
                <Hidden values={{ locale, slug, match_id: m.id }} />
                <input name="reason" placeholder={ar ? 'سبب إعادة الفتح (اختياري)' : 'Reason (optional)'} className={`${inputCls} !w-56`} />
                <Btn>{ar ? 'إعادة فتح النتائج' : 'Reopen results'}</Btn>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
}
