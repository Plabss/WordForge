import type { Metadata } from 'next';
import { SettingsView } from '@/components/settings/SettingsView';

export const metadata: Metadata = {
  title: 'Study Settings',
  description: 'Customize your daily GRE vocabulary target, language, theme, and backups.',
  robots: { index: false },
};

export default function SettingsPage() {
  return <SettingsView />;
}
