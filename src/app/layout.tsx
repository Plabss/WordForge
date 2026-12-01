import type { Metadata, Viewport } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { WordForgeProvider } from '@/components/providers/WordForgeProvider';
import './globals.css';

const BASE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || 'https://wordforge.plabonchowdhury.tech'
).replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: "WordForge — Barron's GRE 333 Vocabulary Mastery",
    template: '%s | WordForge',
  },
  description:
    'Master all 333 Barron’s High-Frequency GRE vocabulary words with active recall flashcards, SM-2 spaced repetition, English & Bengali meanings, mnemonics, and 8 GRE practice modes.',
  keywords: [
    'GRE vocabulary',
    "Barron's 333",
    "Barron's GRE High-Frequency 333",
    'GRE flashcards',
    'spaced repetition',
    'GRE Bengali meaning',
    'GRE Verbal practice',
    'WordForge',
  ],
  applicationName: 'WordForge',
  authors: [{ name: 'WordForge' }],
  creator: 'WordForge',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: BASE_URL,
    siteName: 'WordForge',
    title: "WordForge — Barron's GRE 333 Vocabulary Mastery",
    description:
      'Active recall flashcards, SM-2 spaced repetition, English + Bengali explanations, and GRE-style practice for all 333 Barron’s High-Frequency words.',
  },
  twitter: {
    card: 'summary_large_image',
    title: "WordForge — Barron's GRE 333 Vocabulary Mastery",
    description:
      'Master all 333 Barron’s GRE words with SM-2 spaced repetition, English & Bengali meanings, and 8 GRE practice modes.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf9f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0e14' },
  ],
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'WordForge',
  url: BASE_URL,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  description:
    'GRE vocabulary mastery platform for Barron’s High-Frequency 333 words with SM-2 spaced repetition, English and Bengali meanings, and GRE practice tests.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        <AuthProvider>
          <WordForgeProvider>
            <AppShell>{children}</AppShell>
          </WordForgeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
