import type { Metadata } from 'next';
import { FlashcardReviewView } from '@/components/review/FlashcardReviewView';

export const metadata: Metadata = {
  title: 'Spaced Repetition Flashcards',
  description:
    'Review due Barron’s GRE 333 flashcards with adaptive SM-2 scheduling, keyboard shortcuts, and mobile swipe gestures.',
};

export default function ReviewPage() {
  return <FlashcardReviewView />;
}
