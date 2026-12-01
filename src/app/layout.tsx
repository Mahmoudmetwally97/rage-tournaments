import './globals.css';
import type { Metadata } from 'next';
import { siteUrl, DEFAULT_OG_IMAGE } from '@/lib/seo';

const baseMeta: Metadata = {
  title: { default: 'RAGE TOURNAMENTS', template: '%s | RAGE TOURNAMENTS' },
  description: 'Independent Esports Tournament Management Platform for RAGE',
  openGraph: {
    type: 'website',
    siteName: 'RAGE TOURNAMENTS',
    title: 'RAGE TOURNAMENTS',
    description: 'Independent Esports Tournament Management Platform for RAGE',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: 'RAGE TOURNAMENTS' }]
  },
  twitter: { card: 'summary_large_image', title: 'RAGE TOURNAMENTS', description: 'Independent Esports Tournament Management Platform for RAGE', images: [DEFAULT_OG_IMAGE] }
};

// Built once from configuration instead of request headers. Reading headers() here made every
// route render on every request, which is the main source of server CPU on the preview.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  ...baseMeta
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
