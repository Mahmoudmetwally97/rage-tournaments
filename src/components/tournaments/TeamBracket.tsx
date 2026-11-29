import { TeamLogo } from './TeamLogo';
import type { BMatch } from '@/lib/bracket';

function roundName(i: number, total: number, ar: boolean): string {
  const left = total - i;
  if (left === 1) return ar ? 'النهائي' : 'Final';
  if (left === 2) return ar ? 'نصف النهائي' : 'Semi-finals';
  if (left === 3) return ar ? 'ربع النهائي' : 'Quarter-finals';
  return ar ? `الدور ${i + 1}` : `Round ${i + 1}`;
}

export function TeamBracket({ rounds, ar, renderAction, base, selectedRound }: { rounds: BMatch[][]; ar: boolean; renderAction?: (m: BMatch) => React.ReactNode; base?: string; selectedRound?: number }) {
  if (!rounds.length) return <p className="text-sm text-[#a4a6aa]">{ar ? 'البراكت لسه ما اتولدش.' : 'The bracket has not been generated yet.'}</p>;
  const champ = rounds[rounds.length - 1]?.[0];
  const champName = champ?.winnerId ? (champ.winnerId === champ.a?.id ? champ.a?.name : champ.b?.name) : null;
  const shown = selectedRound && selectedRound >= 1 && selectedRound <= rounds.length ? [rounds[selectedRound - 1]!] : rounds;
  const tabs = base ? (
    <div className="flex flex-wrap items-stretch gap-0 overflow-x-auto" data-testid="round-tabs">
      <a href={base} className={`clip-btn border px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide ${!selectedRound ? 'border-[#e5ed43] bg-[#e5ed43]/10 text-[#e5ed43]' : 'border-[#2b2d30] text-[#a4a6aa] hover:border-[#e5ed43]'}`}>
        {ar ? 'كل الأدوار' : 'All rounds'}
      </a>
      {rounds.map((_, i) => (
        <a key={i} href={`${base}?round=${i + 1}`} className={`clip-btn border px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide ${selectedRound === i + 1 ? 'border-[#e5ed43] bg-[#e5ed43]/10 text-[#e5ed43]' : 'border-[#2b2d30] text-[#a4a6aa] hover:border-[#e5ed43]'}`}>
          {roundName(i, rounds.length, ar)}
        </a>
      ))}
    </div>
  ) : null;
  return (
    <div className="space-y-3">
      {tabs}
      {champName && (
        <p className="text-sm font-extrabold text-[#e5ed43]">🏆 {ar ? 'البطل' : 'Champion'}: {champName}</p>
      )}
      <div className="overflow-x-auto pb-2" data-testid="team-bracket">
        <div className="flex min-w-max gap-6">
          {shown.map((ms, idx) => { const i = selectedRound && selectedRound >= 1 && selectedRound <= rounds.length ? selectedRound - 1 : idx; return (
            <div key={i} className="flex w-[270px] shrink-0 flex-col justify-around gap-3">
              <p className="text-[11px] font-extrabold tracking-widest text-[#e5ed43]">{roundName(i, rounds.length, ar)}</p>
              {ms.map((m) => (
                <div key={m.id} className="clip-card border border-[#2b2d30] bg-[#101113] text-sm">
                  {([['a', m.a, m.scoreA], ['b', m.b, m.scoreB]] as const).map(([k, p, sc]) => (
                    <div key={k} className={`flex items-center justify-between gap-2 px-3 py-2 ${k === 'a' ? 'border-b border-[#2b2d30]' : ''} ${p && m.winnerId === p.id ? 'bg-[#e5ed43]/10 font-extrabold text-[#e5ed43]' : 'text-[#f4f4ed]'}`}>
                      <span className="flex min-w-0 items-center gap-2 truncate">{p ? <><TeamLogo src={p.logo} tag={p.tag} size={22} /><span className="truncate">{p.name}</span></> : <span className="text-[#6f7276]">{m.winnerId && !p ? 'BYE' : ar ? 'بانتظار الفريق' : 'TBD'}</span>}</span>
                      <span className="ltr-isolate text-xs">{sc ?? ''}</span>
                    </div>
                  ))}
                  {renderAction ? renderAction(m) : null}
                </div>
              ))}
            </div>
          ); })}
        </div>
      </div>
    </div>
  );
}
