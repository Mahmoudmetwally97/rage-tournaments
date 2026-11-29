import type { Locale } from '@/lib/i18n/dictionaries';
import { BRAND } from '@/brand';

export function Footer({ locale }: { locale: Locale }) {
  const items: { label: string; url: string }[] = [];
  if (BRAND.links.website) items.push(BRAND.links.website);
  if (BRAND.links.discord) items.push({ label: 'Discord', url: BRAND.links.discord });
  if (BRAND.links.facebook) items.push({ label: 'Facebook', url: BRAND.links.facebook });
  return (
    <footer className="mt-16 border-t border-[#2b2d30] bg-brand-surface/60">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[#6f7276] sm:px-6">
        <div>
          {BRAND.name} — {BRAND.tagline[locale]}
        </div>
        <div className="flex items-center gap-4" dir="ltr">
          {items.map((it, i) => (
            <span key={it.url} className="flex items-center gap-4">
              {i > 0 && <span aria-hidden="true" className="text-[#2b2d30]">•</span>}
              <a href={it.url} target="_blank" rel="noopener noreferrer" className="hover:text-[#f4f4ed] transition-colors">
                {it.label}
              </a>
            </span>
          ))}
        </div>
      </div>
    </footer>
  );
}
