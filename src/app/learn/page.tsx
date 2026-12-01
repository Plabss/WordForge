import type { Metadata } from 'next';
import { LearnSessionView } from '@/components/learn/LearnSessionView';

export const metadata: Metadata = {
  title: 'Learn New GRE Words',
  description:
    'Study Barron’s GRE 333 vocabulary progressively with active recall, English and Bengali meanings, examples, and mnemonics.',
};

export default function LearnPage() {
  return <LearnSessionView />;
}
