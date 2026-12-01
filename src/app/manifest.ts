import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WordForge — Barron's GRE 333 Vocabulary Mastery",
    short_name: 'WordForge',
    description:
      'Master all 333 Barron’s High-Frequency GRE words with SM-2 spaced repetition, active recall flashcards, English + Bengali explanations, and GRE practice quizzes.',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf9f6',
    theme_color: '#0f172a',
    orientation: 'portrait',
    categories: ['education', 'productivity'],
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
