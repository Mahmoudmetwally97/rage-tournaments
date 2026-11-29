import { TeamLogo } from './TeamLogo';
import type { BMatch } from '@/lib/bracket';

function roundName(i: number, total: number, ar: boolean): string {
  const left = total - i;
  if (left === 1) return ar ? 'النهائي' : 'Final';
  if (left === 2) return ar ? 'نصف النهائي' : 'Semi-finals';
  if (left === 3) return ar ? 'ربع النهائي' : 'Quarter-finals';
  return ar ? `الدور ${i + 1}` : `Round ${i + 1}`;
}

function MatchCard({ m, ar, renderAction }: { m: BMatch; ar: boolean; renderAction?: (m: BMatch) => React.ReactNode }) {
  return (
    <div className={`clip-card border text-sm ${m.isReset ? 'border-brand-accent' : 'border-[#2b2d30]'} bg-[#101113]`}>
      {m.bestOf > 1 && (
        <div className="flex justify-end border-b border-[#2b2d30] px-3 py-1">
          <span className="text-[10px] font-extrabold tracking-wide text-brand-accent">BO{m.bestOf}</span>
        </div>
      )}
      {([['a', m.a, m.scoreA], ['b', m.b, m.scoreB]] as const).map(([k, p, sc]) => (
        <div key={k} className={`flex items-center justify-between gap-2 px-3 py-2 ${k === 'a' ? 'border-b border-[#2b2d30]' : ''} ${p && m.winnerId === p.id ? 'bg-brand-accent/10 font-extrabold text-brand-accent' : 'text-[#f4f4ed]'}`}>
          <span className="flex min-w-0 items-center gap-2 truncate">
            {p ? (
              <>
                <TeamLogo src={p.logo} tag={p.tag} size={22} />
                <span className="truncate">{p.name}</span>
              </>
            ) : (
              <span className="text-[#6f7276]">{m.winnerId && !p ? 'BYE' : ar ? 'بانتظار الخصم' : 'TBD'}</span>
            )}
          </span>
          <span className="ltr-isolate text-xs">{sc ?? ''}</span>
        </div>
      ))}
      {renderAction ? renderAction(m) : null}
    </div>
  );
}

function Columns({ groups, renderAction, labels, ar }: { groups: BMatch[][]; renderAction?: (m: BMatch) => React.ReactNode; labels: (i: number) => string; ar: boolean }) {
  return (
    <div className="flex w-full gap-4">
      {groups.map((ms, i) => (
        <div key={i} className="flex min-w-[240px] flex-1 flex-col justify-around gap-3">
          <p className="text-[11px] font-extrabold tracking-widest text-brand-accent">{labels(i)}</p>
          {ms.map((m) => (
            <MatchCard key={m.id} m={m} renderAction={renderAction} ar={ar} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function TeamBracket({
  rounds,
  sides,
  ar,
  renderAction,
  base,
  selectedRound
}: {
  rounds: BMatch[][];
  sides?: { winners: BMatch[][]; losers: BMatch[][]; final: BMatch[] } | null;
  ar: boolean;
  renderAction?: (m: BMatch) => React.ReactNode;
  base?: string;
  selectedRound?: number;
}) {
  const double = !!sides && (sides.winners.length > 0 || sides.losers.length > 0 || sides.final.length > 0);

  if (double) {
    // the deciding game, when one was played, decides the champion
    const decided = [...(sides!.final)].filter((m) => m.winnerId).sort((x, y) => x.number - y.number);
    const champMatch = decided.find((m) => m.isReset) ?? decided[decided.length - 1];
    const champ = champMatch ? (champMatch.winnerId === champMatch.a?.id ? champMatch.a?.name : champMatch.b?.name) : null;
    return (
      <div className="space-y-6" data-testid="double-bracket">
        {champ && <p className="text-sm font-extrabold text-brand-accent">🏆 {ar ? 'البطل' : 'Champion'}: {champ}</p>}
        <div>
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-[#f4f4ed]">{ar ? 'مسار الفائزين' : "Winners bracket"}</p>
          <div className="overflow-x-auto pb-2">
            <Columns groups={sides!.winners} renderAction={renderAction} ar={ar} labels={(i) => roundName(i, sides!.winners.length, ar)} />
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-[#f4f4ed]">{ar ? 'مسار الخاسرين' : 'Losers bracket'}</p>
          <div className="overflow-x-auto pb-2">
            <Columns groups={sides!.losers} renderAction={renderAction} ar={ar} labels={(i) => (ar ? `دور الخاسرين ${i + 1}` : `Losers round ${i + 1}`)} />
          </div>
        </div>
        <div>
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-[#f4f4ed]">{ar ? 'النهائي' : 'Grand final'}</p>
          <div className="flex flex-wrap gap-3">
            {sides!.final.map((m) => (
              <div key={m.id} className="w-[270px]">
                <p className="mb-1 text-[10px] font-bold text-[#a4a6aa]">{m.isReset ? (ar ? 'ماتش فاصل' : 'Deciding game') : ar ? 'النهائي' : 'Final'}</p>
                <MatchCard m={m} ar={ar} renderAction={renderAction} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!rounds.length) return <p className="text-sm text-[#a4a6aa]">{ar ? 'البراكت لسه ما اتولدش.' : 'The bracket has not been generated yet.'}</p>;
  const champ = rounds[rounds.length - 1]?.[0];
  const champName = champ?.winnerId ? (champ.winnerId === champ.a?.id ? champ.a?.name : champ.b?.name) : null;
  const shown = selectedRound && selectedRound >= 1 && selectedRound <= rounds.length ? [rounds[selectedRound - 1]!] : rounds;
  const tabs = base ? (
    <div className="flex flex-wrap items-stretch gap-0 overflow-x-auto" data-testid="round-tabs">
      <a href={base} className={`clip-btn border px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide ${!selectedRound ? 'border-brand-accent bg-brand-accent/10 text-brand-accent' : 'border-[#2b2d30] text-[#a4a6aa] hover:border-brand-accent'}`}>
        {ar ? 'كل الأدوار' : 'All rounds'}
      </a>
      {rounds.map((_, i) => (
        <a key={i} href={`${base}?round=${i + 1}`} className={`clip-btn border px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide ${selectedRound === i + 1 ? 'border-brand-accent bg-brand-accent/10 text-brand-accent' : 'border-[#2b2d30] text-[#a4a6aa] hover:border-brand-accent'}`}>
          {roundName(i, rounds.length, ar)}
        </a>
      ))}
    </div>
  ) : null;

  return (
    <div className="space-y-3">
      {champName && <p className="text-sm font-extrabold text-brand-accent">🏆 {ar ? 'البطل' : 'Champion'}: {champName}</p>}
      {tabs}
      <div className="overflow-x-auto pb-2" data-testid="team-bracket">
        <Columns
          groups={shown}
          renderAction={renderAction}
          ar={ar}
          labels={(i) => roundName(selectedRound && selectedRound >= 1 ? selectedRound - 1 : i, rounds.length, ar)}
        />
      </div>
    </div>
  );
}
