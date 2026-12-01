import type { Metadata } from 'next';
import { PracticeHubView } from '@/components/practice/PracticeHubView';

export const metadata: Metadata = {
  title: 'GRE Vocabulary Practice Quizzes',
  description:
    'Test your GRE vocabulary across 8 practice modes: mixed GRE tests, synonyms & antonyms, sentence completion, and contextual usage.',
};

export default function PracticePage() {
  return <PracticeHubView />;
}
