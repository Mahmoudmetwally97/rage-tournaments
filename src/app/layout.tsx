import './globals.css';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { BRAND } from '@/brand';
import { siteUrl, DEFAULT_OG_IMAGE } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const base = host ? `${h.get('x-forwarded-proto') || 'https'}://${host}` : siteUrl();
  return { metadataBase: new URL(base), ...baseMeta };
}

const DESC = `Independent Esports Tournament Management Platform for ${BRAND.wordmark}`;

const baseMeta: Metadata = {
  title: { default: BRAND.name, template: `%s | ${BRAND.name}` },
  description: DESC,
  icons: { icon: BRAND.images.favicon },
  openGraph: {
    type: 'website',
    siteName: BRAND.name,
    title: BRAND.name,
    description: DESC,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: BRAND.name }]
  },
  twitter: { card: 'summary_large_image', title: BRAND.name, description: DESC, images: [DEFAULT_OG_IMAGE] }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
