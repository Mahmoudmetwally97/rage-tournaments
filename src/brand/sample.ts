import type { BrandConfig } from './types';

/** Example of a rebranded copy with a made-up name and colors. Use it as the template for a real one. */
export const sample: BrandConfig = {
  id: 'sample',
  name: 'NOVA ARENA',
  wordmark: 'NOVA',
  sublabel: { en: 'ARENA', ar: 'أرينا' },
  tagline: { en: 'Community Valorant Cups', ar: 'بطولات مجتمع فالورانت' },
  codePrefix: 'NOVA',
  accountName: 'NOVA',
  emailPlaceholder: 'player@example.com',
  ignPlaceholder: 'NovaPlayer#EU1',
  images: { logo: '/brand/logo-rage-fire.png', navLogo: null, cover: '/brand/rage-characters.png', og: '/brand/og-default.jpg', favicon: '/favicon.ico' },
  colors: {
    accent: '#ff4d8d',
    accentHover: '#ff78a9',
    accentInk: '#1a0510',
    bg: '#0b0a14',
    surface: '#14121f',
    elevated: '#1c192b',
    gold: '#FFB938'
  },
  links: {
    website: { label: 'nova-arena.example', url: 'https://nova-arena.example' },
    discord: 'https://discord.gg/example',
    facebook: null
  },
  game: { en: 'Valorant', ar: 'فالورانت' },
  modes: { ffa: true, teamSd: true, duels: true, sniperVariant: false },
  locales: { enabled: ['en'], default: 'en' }
};
