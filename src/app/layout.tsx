import type { Metadata, Viewport } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { WordForgeProvider } from '@/components/providers/WordForgeProvider';
import './globals.css';

export const metadata: Metadata = {
  title: "WordForge — Barron's GRE 333 Vocabulary Mastery",
  description:
    'A calm, local-first GRE vocabulary platform for mastering all 333 Barron’s High-Frequency words with active recall, SM-2 spaced repetition, English + Bengali explanations, and GRE-style practice.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf9f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0e14' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <AuthProvider>
          <WordForgeProvider>
            <AppShell>{children}</AppShell>
          </WordForgeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
