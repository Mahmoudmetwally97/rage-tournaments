import type { BrandConfig } from './types';

/** The live RAGE look. Do not change values here when making another copy: add a new file next to this one. */
export const rage: BrandConfig = {
  id: 'rage',
  name: 'RAGE TOURNAMENTS',
  wordmark: 'RAGE',
  sublabel: { en: 'TOURNAMENTS', ar: 'بطولات' },
  tagline: { en: 'Independent RAGE Esports Platform', ar: 'منصة مستقلة لإدارة بطولات RAGE' },
  codePrefix: 'RAGE',
  accountName: 'RAGE',
  emailPlaceholder: 'player@ragegames.net',
  ignPlaceholder: '[EG]ProSniper',
  images: { logo: '/brand/logo-rage-fire.png', navLogo: null, cover: '/brand/rage-characters.png', og: '/brand/og-default.jpg', favicon: '/favicon.ico' },
  colors: {
    accent: '#e5ed43',
    accentHover: '#eef46b',
    accentInk: '#121408',
    bg: '#0d0e10',
    surface: '#151619',
    elevated: '#1b1d20',
    gold: '#FFB938'
  },
  links: {
    website: { label: 'ragegames.net', url: 'https://ragegames.net' },
    discord: 'https://discord.gg/kByUSDBPF',
    facebook: 'https://facebook.com/rageegcf'
  },
  game: { en: 'CrossFire', ar: 'كروس فاير' },
  modes: { ffa: true, teamSd: true, duels: true, sniperVariant: true },
  locales: { enabled: ['ar', 'en'], default: 'ar' }
};
