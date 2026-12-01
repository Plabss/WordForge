import React from 'react';
import { cn } from '@/lib/utils';

export function WordForgeLogo({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wf-bg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id="wf-accent" x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#wf-bg)" />
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="10.25"
        stroke="white"
        strokeOpacity="0.12"
        strokeWidth="1.5"
      />
      {/* Sculpted W + open-book chevron */}
      <path
        d="M9.5 13L14.3 27.5H16.8L20 18.4L23.2 27.5H25.7L30.5 13H27.3L24.3 23.1L21.3 14.5H18.7L15.7 23.1L12.7 13H9.5Z"
        fill="white"
      />
      {/* Subtle forge spark / accent dot */}
      <circle cx="20" cy="10" r="2" fill="url(#wf-accent)" />
    </svg>
  );
}
