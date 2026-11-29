import { CountUp } from '@/components/ui/CountUp';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';

export interface LeaderboardRow {
  code: string;
  ign: string;
  status: string;
  points: number;
  kills: number;
}

interface LeaderboardTableProps {
  rows: readonly LeaderboardRow[];
  dict: Dictionary;
  locale: Locale;
}

export function LeaderboardTable({ rows, dict, locale }: LeaderboardTableProps) {
  const rankBadgeClass = (idx: number) => {
    if (idx === 0) return 'border-brand-gold/50 bg-brand-gold/15 text-brand-gold';
    if (idx === 1) return 'border-[#D6D9E0]/40 bg-[#D6D9E0]/10 text-[#f4f4ed]';
    if (idx === 2) return 'border-[#CD7F32]/45 bg-[#CD7F32]/15 text-[#E5A970]';
    return 'border-[#2b2d30] bg-brand-elevated text-[#a4a6aa]';
  };


  return (
    <div>
      {/* Mobile Card List (390px friendly, zero horizontal clipping) */}
      <div className="grid gap-3 md:hidden">
        {rows.map((row, idx) => (
          <div
            key={row.code}
            style={{ ['--i' as string]: idx } as React.CSSProperties}
            className="row-in flex items-center justify-between gap-3 rounded-none border border-[#2b2d30] bg-brand-surface p-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none border text-xs font-extrabold ltr-isolate ${rankBadgeClass(idx)}`}
              >
                #{idx + 1}
              </span>
              <div className="min-w-0">
                <div className="truncate font-extrabold text-[#f4f4ed] ltr-isolate">{row.ign}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-[#a4a6aa] ltr-isolate">{row.code}</span>
                </div>
              </div>
            </div>
            <div className="shrink-0 text-end">
              <div className="text-sm font-extrabold text-brand-accent ltr-isolate">
                <CountUp value={row.points} /> {locale === 'ar' ? 'نقطة' : 'pts'}
              </div>
              <div className="text-xs text-[#a4a6aa] ltr-isolate">
                {row.kills} {locale === 'ar' ? 'قتلة' : 'kills'}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden md:block overflow-hidden rounded-none border border-[#2b2d30] bg-brand-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2b2d30] bg-brand-elevated text-xs font-bold text-[#a4a6aa]">
                <th className="py-3 px-4 text-start">{dict.leaderboard.rank}</th>
                <th className="py-3 px-4 text-start">{dict.leaderboard.code}</th>
                <th className="py-3 px-4 text-start">{dict.leaderboard.player}</th>
                <th className="py-3 px-4 text-start">{dict.leaderboard.points}</th>
                <th className="py-3 px-4 text-start">{dict.leaderboard.kills}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2b2d30]">
              {rows.map((row, idx) => (
                <tr key={row.code} style={{ ["--i" as string]: idx } as React.CSSProperties} className="row-in transition-colors hover:bg-brand-elevated/60">
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-none border text-xs font-extrabold ltr-isolate ${rankBadgeClass(idx)}`}
                    >
                      #{idx + 1}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-mono text-xs font-bold text-[#a4a6aa] ltr-isolate">{row.code}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-extrabold text-[#f4f4ed] ltr-isolate">{row.ign}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-extrabold text-brand-accent ltr-isolate"><CountUp value={row.points} /></span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-semibold text-[#a4a6aa] ltr-isolate">{row.kills}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
