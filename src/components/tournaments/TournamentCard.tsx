import { BRAND } from '@/brand';
import { primaryAction, statusBadge } from '@/lib/format';
import Link from 'next/link';
import { formatStartDate } from '@/lib/format';
import type { DemoTournament } from '@/lib/data/demo-tournaments';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface TournamentCardProps {
  tournament: DemoTournament;
  locale: Locale;
  dict: Dictionary;
}

export function TournamentCard({ tournament, locale, dict }: TournamentCardProps) {
  const title = locale === 'ar' ? tournament.titleAr : tournament.titleEn;
  const game = locale === 'ar' ? tournament.gameAr : tournament.gameEn;
  const prize = locale === 'ar' ? tournament.prizeConfirmedAr : tournament.prizeConfirmedEn;
  const capacityText =
    tournament.maxParticipants > 0
      ? `${tournament.registeredCount} / ${tournament.maxParticipants}`
      : `${tournament.registeredCount} / ${dict.tournament.unlimited}`;

  const badge = statusBadge(tournament.status, locale === 'ar');
  const action = primaryAction(tournament.status, locale, tournament.slug);

  const formattedDate = formatStartDate(tournament.startsAtIso, locale);

  return (
    <article className="reveal clip-card card-surface card-hover group flex flex-col justify-between rounded-none border-t-2 border-t-brand-accent/70 p-5">
      <div className="-mx-5 -mt-5 mb-4 h-24 overflow-hidden relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tournament.coverUrl || BRAND.images.cover} alt="" className={`h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105 ${tournament.coverUrl ? "object-center" : "object-[62%_20%]"}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-surface to-transparent" />
      </div>
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge variant={badge.variant} pulse={badge.pulse}>
              {badge.text}
            </StatusBadge>
            <StatusBadge>
              {tournament.competitionType === 'solo' ? dict.tournament.solo : dict.tournament.team}
            </StatusBadge>
          </div>
          <span className="text-xs font-semibold text-[#6f7276] ltr-isolate">{tournament.formatLabel}</span>
        </div>

        <p className="mb-1 text-xs font-bold text-brand-accent">{game}</p>
        <h3 className="mb-4 text-lg font-extrabold text-[#f4f4ed] leading-snug group-hover:text-white">
          {title}
        </h3>

        <div className="mb-5 grid grid-cols-2 gap-3 rounded-none border border-[#2b2d30] bg-brand-bg p-3.5 text-xs">
          <div>
            <div className="text-[#6f7276]">{dict.tournament.slots}</div>
            <div className="mt-0.5 font-bold text-[#f4f4ed] ltr-isolate">{capacityText}</div>
          </div>
          <div>
            <div className="text-[#6f7276]">{dict.tournament.startsAt}</div>
            <div className="mt-0.5 font-bold text-[#f4f4ed]">{formattedDate}</div>
          </div>
          <div className="col-span-2 border-t border-[#2b2d30] pt-2">
            <span className="text-[#6f7276]">{dict.tournament.prize}: </span>
            {prize ? <span className="font-bold text-brand-gold">{prize}</span> : <span className="font-bold text-[#a4a6aa]">{locale === 'ar' ? 'الجوائز تُعلن لاحقاً' : 'Prizes to be announced'}</span>}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {action.href ? (
          <Link
            href={action.href}
            className="flex-1 rounded-none bg-brand-accent px-4 py-2.5 text-center text-sm font-extrabold text-brand-bg transition-colors hover:bg-brand-hover"
          >
            {action.label}
          </Link>
        ) : (
          <span
            aria-disabled="true"
            className="flex-1 cursor-not-allowed rounded-none border border-[#2b2d30] bg-brand-elevated px-4 py-2.5 text-center text-sm font-extrabold text-[#6f7276]"
          >
            {action.label}
          </span>
        )}
        <Link
          href={`/${locale}/tournaments/${tournament.slug}`}
          className="rounded-none border border-[#2b2d30] bg-brand-elevated px-4 py-2.5 text-sm font-bold text-[#f4f4ed] transition-colors hover:border-[#3a3d40]"
        >
          {dict.tournament.viewDetails}
        </Link>
      </div>
    </article>
  );
}
