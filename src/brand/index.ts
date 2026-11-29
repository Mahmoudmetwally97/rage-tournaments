import type { BrandConfig } from './types';
import { rage } from './rage';
import { sample } from './sample';

export type { BrandConfig, Locale } from './types';

/** Add a new file in this folder, then register it here. */
const presets: Record<string, BrandConfig> = { rage, sample };

/** The copy picks its brand with one env var: NEXT_PUBLIC_BRAND (default "rage"). */
export const BRAND: BrandConfig = presets[process.env.NEXT_PUBLIC_BRAND ?? 'rage'] ?? rage;

function hexToRgb(hex: string): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** CSS variables the whole UI reads. Injected once in the <html> head. */
export function brandCss(b: BrandConfig = BRAND): string {
  const c = b.colors;
  return `:root{--accent-primary:${c.accent};--accent-rgb:${hexToRgb(c.accent)};--accent-hover:${c.accentHover};--accent-ink:${c.accentInk};--bg-canvas:${c.bg};--bg-surface:${c.surface};--bg-elevated:${c.elevated};--gold-reward:${c.gold}}`;
}

/** Replace {brand}, {game} tokens in dictionary strings. */
export function brandText(s: string, locale: 'ar' | 'en'): string {
  return s
    .replaceAll('{brand}', BRAND.name)
    .replaceAll('{wordmark}', BRAND.wordmark)
    .replaceAll('{GAME}', BRAND.game.en.toUpperCase())
    .replaceAll('{game}', BRAND.game[locale])
    .replaceAll('{account}', BRAND.accountName);
}
