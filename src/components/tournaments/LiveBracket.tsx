'use client';
import { useEffect, useRef, useState } from 'react';

/** Group names are stored as typed ("Group A" or "المجموعة A"). Show them in the page language. */
function groupLabel(name: string, ar: boolean): string {
  const m = name.trim().match(/^(?:group|المجموعة)\s*([A-Za-z0-9]+)$/i);
  return m && m[1] ? `${ar ? "المجموعة" : "Group"} ${m[1].toUpperCase()}` : name;
}
type P = { name: string; points: number; kills: number; scored: boolean; qualified: boolean };
type G = { name: string; order: number; status: string; players: P[] };
type S = { order: number; name_ar: string; name_en: string; status: string; rule: string; qualify: number; groups: G[] };
type Data = { available: boolean; published?: boolean; staff?: boolean; tournament_status?: string; stages?: S[] };

export function LiveBracket({ slug, ar, initial }: { slug: string; ar: boolean; initial?: Data | null }) {
  const [data, setData] = useState<Data | null>(initial ?? null);
  const [at, setAt] = useState<number>(0);
  const latest = useRef<Data | null>(initial ?? null);

  // Live tournaments refresh every 20s; everything else is a slow background check so an idle
  // tab left open does not keep a serverless function busy all day.
  const pollDelay = () => {
    const status = latest.current?.tournament_status;
    return status === 'live' || status === 'check_in' ? 20000 : 60000;
  };

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function load() {
      try {
        const r = await fetch(`/api/bracket?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' });
        const j = (await r.json()) as Data;
        if (!stop) { latest.current = j; setData(j); setAt(Date.now()); }
      } catch { /* keep last data */ }
      if (!stop) timer = setTimeout(tick, pollDelay());
    }
    function tick() {
      if (document.hidden) { timer = setTimeout(tick, pollDelay()); return; }
      void load();
    }
    void load();
    const vis = () => { if (!document.hidden) { if (timer) clearTimeout(timer); void load(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; if (timer) clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
  }, [slug]);

  if (!data?.available || !data.stages || data.stages.every((s) => s.groups.length === 0)) return null;
  const stages = data.stages.filter((s) => s.groups.length > 0);
  const live = data.tournament_status === 'live' || data.tournament_status === 'check_in';
  const ruleLabel = (s: S) => s.rule === 'top_n_per_group' ? `${ar ? 'أفضل' : 'TOP'} ${s.qualify} ${ar ? 'من كل مجموعة' : 'PER GROUP'}` : s.rule === 'top_n_total' ? `${s.qualify} ${ar ? 'إجمالي' : 'TOTAL'}` : `${ar ? 'أفضل' : 'TOP'} ${s.qualify}`;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6" data-testid="live-bracket">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-extrabold text-[#f4f4ed]">{ar ? 'البراكت' : 'Bracket'}</h2>
        {data.published ? (
          live && <span className="flex items-center gap-2 text-[11px] font-extrabold tracking-widest text-[#e5ed43]"><span className="live-dot inline-block h-2 w-2 rounded-full bg-[#e5ed43]" />{ar ? 'تحديث مباشر' : 'LIVE'}</span>
        ) : (
          <span className="border border-[#f59e0b]/60 px-2 py-0.5 text-[11px] font-extrabold tracking-widest text-[#f59e0b]">{ar ? 'مسودة: انت بس اللي شايفها' : 'DRAFT: only admins can see this'}</span>
        )}
        {at > 0 && <span className="text-[10px] text-[#6f7276]">{ar ? 'آخر تحديث' : 'Updated'} {new Date(at).toLocaleTimeString(ar ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>}
      </div>
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max items-start gap-6">
          {stages.map((s, si) => (
            <div key={s.order} className="w-[260px] shrink-0">
              <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold tracking-widest text-[#e5ed43]">
                <span>{ar ? 'مرحلة' : 'STAGE'} {s.order} · {ar ? s.name_ar : s.name_en}</span>
                {si < stages.length - 1 && <span className="text-[#a4a6aa]">→ {ruleLabel(s)}</span>}
              </div>
              <div className="space-y-3">
                {s.groups.map((g) => (
                  <div key={g.name} className="clip-card border border-[#2b2d30] bg-[#101113] p-3">
                    <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#f4f4ed]">
                      <span>{groupLabel(g.name, ar)}</span>
                      <span className={`text-[10px] ${g.status === 'live' ? 'text-[#34d399]' : g.status === 'completed' ? 'text-[#e5ed43]' : 'text-[#6f7276]'}`}>{g.status === 'live' ? (ar ? 'مباشر' : 'LIVE') : g.status === 'completed' ? (ar ? 'انتهت' : 'DONE') : (ar ? 'لم تبدأ' : 'PENDING')}</span>
                    </div>
                    <ul className="space-y-1">
                      {g.players.map((p, i) => (
                        <li key={i} className={`flex items-center justify-between gap-2 text-[13px] ${p.qualified ? 'font-extrabold text-[#e5ed43]' : 'text-[#c9cacd]'}`}>
                          <span className="min-w-0 truncate">{p.qualified ? '▸ ' : ''}{p.name}</span>
                          <span className="ltr-isolate shrink-0 text-[11px] text-[#a4a6aa]">{p.scored ? `${p.points} pts` : ''}</span>
                        </li>
                      ))}
                      {g.players.length === 0 && <li className="text-xs text-[#6f7276]">{ar ? 'فاضية' : 'Empty'}</li>}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
