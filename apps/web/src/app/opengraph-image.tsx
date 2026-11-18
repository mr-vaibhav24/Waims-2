import { ImageResponse } from 'next/og';

/* P1-T14 default share preview (WhatsApp, LinkedIn, X). Brand mark + tagline, style-guide colours. */
export const alt = 'WAIMS 2.0 — Book & Article Launch and Publishing Portal';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#0F0F10 0%,#0B1A45 60%,#2A1033 100%)', color: '#fff', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ width: 72, height: 72, borderRadius: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 700, background: 'linear-gradient(120deg,#EC4899 0%,#F43F5E 40%,#F97316 100%)' }}>W</div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>WAIMS 2.0</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Launch your ideas.</div>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: '#93B4FD' }}>Publish with credibility.</div>
        </div>
        <div style={{ fontSize: 26, color: '#C7C7CC' }}>AI-assisted editorial review · WAIMS Qrate · Flip-books with audio · ISBN &amp; DOI</div>
      </div>
    ),
    size
  );
}
