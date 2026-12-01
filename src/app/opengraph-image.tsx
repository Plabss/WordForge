import { ImageResponse } from 'next/og';

export const alt = "WordForge — Barron's GRE 333 Vocabulary Mastery";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #0b0e14 0%, #131c2e 60%, #172554 100%)',
          color: '#ffffff',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {/* Top brand row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: '#1e293b',
              border: '1.5px solid rgba(255,255,255,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 30,
              fontWeight: 700,
              fontFamily: 'Georgia, serif',
            }}
          >
            W
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>
              WordForge
            </span>
            <span style={{ fontSize: 16, color: '#94a3b8' }}>
              Barron&apos;s GRE High-Frequency 333
            </span>
          </div>
        </div>

        {/* Center headline */}
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 920 }}>
          <div
            style={{
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.1,
              fontFamily: 'Georgia, serif',
              letterSpacing: '-0.02em',
            }}
          >
            Master all 333 GRE words with spaced repetition.
          </div>
          <div style={{ marginTop: 22, fontSize: 24, color: '#cbd5e1', lineHeight: 1.4 }}>
            Active recall flashcards · SM-2 scheduling · English &amp; Bengali meanings · 8 GRE practice modes
          </div>
        </div>

        {/* Bottom feature pills */}
        <div style={{ display: 'flex', gap: 14 }}>
          {['333 Validated Words', 'SM-2 Spaced Repetition', 'English + Bengali', 'Cross-Device Sync'].map(
            (label) => (
              <div
                key={label}
                style={{
                  padding: '10px 20px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  fontSize: 18,
                  color: '#e2e8f0',
                }}
              >
                {label}
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
