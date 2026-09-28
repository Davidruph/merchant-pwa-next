import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export function GET() {
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: '#F5F3EB', color: '#143D32', padding: 64, position: 'relative' }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 650, justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 42, fontWeight: 700 }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: 14, background: '#0C6B58', color: '#fff' }}>k</span>Kanti.
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 68, fontWeight: 700, letterSpacing: -3, lineHeight: 1.08 }}>
          <span>Orders. Payments.</span><span>Deliveries.</span><span style={{ color: '#0C6B58', marginTop: 12 }}>In one place.</span>
        </div>
        <div style={{ display: 'flex', fontSize: 23, color: '#53675C' }}>For Nigerian sellers · getkanti.com</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', right: 64, top: 150, width: 350, padding: 28, background: '#fff', border: '1px solid #DDE4D9', borderRadius: 24, transform: 'rotate(-4deg)', boxShadow: '0 16px 40px #143d3212' }}>
        <div style={{ display: 'flex', fontSize: 15, color: '#66796E', letterSpacing: 2 }}>SAMPLE ORDER #1024</div>
        <div style={{ display: 'flex', fontSize: 29, fontWeight: 700, marginTop: 22 }}>2 linen shirts</div>
        <div style={{ display: 'flex', fontSize: 38, fontWeight: 700, marginTop: 8 }}>NGN 30,000</div>
        {['Order saved', 'Payment received', 'Delivered'].map((label, index) => <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: index === 0 ? 26 : 10, padding: '12px 14px', borderRadius: 10, background: '#EAF2EB', fontSize: 20 }}><svg width="20" height="20" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6" fill="none" stroke="#0C6B58" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>{label}</div>)}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
