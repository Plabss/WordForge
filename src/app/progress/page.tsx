import type { Metadata } from 'next';
import { ProgressAnalyticsView } from '@/components/progress/ProgressAnalyticsView';

export const metadata: Metadata = {
  title: 'Study Progress & Analytics',
  description:
    'Track your GRE vocabulary retention, recall accuracy, study streak, mastery distribution, and missed words.',
};

export default function ProgressPage() {
  return <ProgressAnalyticsView />;
}
