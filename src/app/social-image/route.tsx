import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export function GET() {
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: '#F5F3EB', color: '#143D32', padding: '72px', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', fontSize: 60, fontWeight: 700 }}>Kanti.</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, maxWidth: 950 }}>Your business, all together.</div>
        <div style={{ display: 'flex', fontSize: 30 }}>Orders. Customers. Payments. Less wahala.</div>
      </div>
      <div style={{ display: 'flex', fontSize: 24, color: '#0C6B58' }}>Built for Nigerian small businesses</div>
    </div>,
    { width: 1200, height: 630 },
  );
}
