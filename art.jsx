/* Original SVG illustrations (no external images needed) */
const Defs = () => <defs>
  <linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4f46e5" /><stop offset=".55" stopColor="#7c3aed" /><stop offset="1" stopColor="#ec4899" /></linearGradient>
  <linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0ea5e9" /><stop offset="1" stopColor="#4f46e5" /></linearGradient>
  <linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#10b981" /><stop offset="1" stopColor="#0d9488" /></linearGradient>
  <linearGradient id="ga" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f59e0b" /><stop offset="1" stopColor="#f97316" /></linearGradient>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#1e1b4b" floodOpacity=".28" /></filter>
</defs>
export function HeroArt() {
  return <svg viewBox="0 0 560 460" className="art" role="img" aria-label="Illustration of a billing dashboard"><Defs />
    <circle cx="430" cy="90" r="80" fill="#ec4899" opacity=".25" /><circle cx="90" cy="370" r="70" fill="#0ea5e9" opacity=".25" />
    <g filter="url(#sh)"><rect x="60" y="60" width="400" height="290" rx="22" fill="#fff" /><rect x="60" y="60" width="400" height="52" rx="22" fill="url(#gm)" /><rect x="60" y="90" width="400" height="22" fill="url(#gm)" />
      <circle cx="86" cy="86" r="6" fill="#fff" opacity=".9" /><circle cx="106" cy="86" r="6" fill="#fff" opacity=".6" /><circle cx="126" cy="86" r="6" fill="#fff" opacity=".4" />
      <rect x="84" y="134" width="104" height="62" rx="12" fill="#eef2ff" /><rect x="198" y="134" width="104" height="62" rx="12" fill="#ecfdf5" /><rect x="312" y="134" width="124" height="62" rx="12" fill="#fff7ed" />
      <rect x="96" y="148" width="40" height="8" rx="4" fill="#a5b4fc" /><rect x="96" y="166" width="62" height="14" rx="6" fill="#4f46e5" /><rect x="210" y="148" width="40" height="8" rx="4" fill="#6ee7b7" /><rect x="210" y="166" width="70" height="14" rx="6" fill="#10b981" /><rect x="324" y="148" width="40" height="8" rx="4" fill="#fdba74" /><rect x="324" y="166" width="80" height="14" rx="6" fill="#f97316" />
      <path d="M84 318 C130 290 150 300 190 270 S260 280 300 250 S380 270 436 220 V330 H84Z" fill="url(#gm)" opacity=".15" /><path d="M84 318 C130 290 150 300 190 270 S260 280 300 250 S380 270 436 220" fill="none" stroke="url(#gm)" strokeWidth="5" strokeLinecap="round" />
      {[[190, 270], [300, 250], [436, 220]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill="#fff" stroke="#7c3aed" strokeWidth="4" />)}</g>
    <g filter="url(#sh)"><rect x="380" y="290" width="160" height="92" rx="18" fill="#fff" /><circle cx="414" cy="322" r="18" fill="url(#gg)" /><path d="M406 322l6 6 11-12" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="442" y="312" width="80" height="9" rx="4" fill="#0f172a" opacity=".8" /><rect x="442" y="328" width="56" height="8" rx="4" fill="#94a3b8" /><rect x="398" y="354" width="124" height="10" rx="5" fill="#d1fae5" /><rect x="398" y="354" width="96" height="10" rx="5" fill="url(#gg)" /></g>
    <g filter="url(#sh)"><rect x="20" y="250" width="150" height="96" rx="18" fill="#fff" /><rect x="36" y="268" width="70" height="9" rx="4" fill="#94a3b8" /><text x="36" y="312" fontSize="28" fontWeight="800" fill="#0f172a">$482</text><rect x="36" y="322" width="48" height="8" rx="4" fill="url(#ga)" /></g>
    <g filter="url(#sh)"><circle cx="500" cy="60" r="34" fill="url(#ga)" /><text x="500" y="71" textAnchor="middle" fontSize="30" fontWeight="800" fill="#fff">$</text></g>
    <g filter="url(#sh)"><rect x="236" y="372" width="132" height="54" rx="16" fill="#0f172a" /><path d="M262 392l10 8-10 8" stroke="#a78bfa" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="282" y="404" width="64" height="7" rx="3.5" fill="#64748b" /><rect x="282" y="392" width="40" height="7" rx="3.5" fill="#f9a8d4" /></g></svg>
}
export function AuthArt({ mode = 'login' }) {
  return <svg viewBox="0 0 480 420" className="art" role="img" aria-label="Security illustration"><Defs />
    <circle cx="240" cy="210" r="170" fill="#fff" opacity=".08" /><circle cx="240" cy="210" r="120" fill="#fff" opacity=".1" />
    <g filter="url(#sh)"><path d="M240 70 L330 104 V200 C330 262 292 306 240 330 C188 306 150 262 150 200 V104 Z" fill="#fff" /><path d="M240 92 L312 118 V200 C312 250 282 288 240 308 C198 288 168 250 168 200 V118 Z" fill="url(#gm)" />
      {mode === 'login' ? <g><rect x="212" y="192" width="56" height="44" rx="9" fill="#fff" /><path d="M222 192v-13a18 18 0 0 1 36 0v13" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" /><circle cx="240" cy="212" r="6" fill="#7c3aed" /><rect x="237" y="214" width="6" height="12" rx="3" fill="#7c3aed" /></g>
        : <g><circle cx="240" cy="172" r="20" fill="#fff" /><path d="M200 252c0-22 18-36 40-36s40 14 40 36z" fill="#fff" /><circle cx="282" cy="206" r="16" fill="#10b981" /><path d="M275 206l5 5 9-10" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}</g>
    <g filter="url(#sh)"><rect x="36" y="86" width="116" height="62" rx="14" fill="#fff" /><rect x="50" y="102" width="48" height="8" rx="4" fill="#94a3b8" /><rect x="50" y="120" width="80" height="12" rx="6" fill="url(#gb)" /></g>
    <g filter="url(#sh)"><rect x="338" y="250" width="110" height="74" rx="14" fill="#fff" /><rect x="352" y="266" width="40" height="8" rx="4" fill="#94a3b8" />{[0, 1, 2, 3].map(i => <rect key={i} x={354 + i * 22} y={312 - [14, 26, 20, 34][i]} width="14" height={[14, 26, 20, 34][i]} rx="4" fill="url(#gg)" />)}</g>
    <g filter="url(#sh)"><circle cx="410" cy="104" r="26" fill="url(#ga)" /><path d="M399 104l8 8 14-16" stroke="#fff" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
    <g filter="url(#sh)"><rect x="60" y="270" width="170" height="40" rx="12" fill="#0f172a" /><text x="76" y="295" fontSize="12" fontFamily="monospace" fill="#a78bfa">hash 7f3a…c19e ✓</text></g></svg>
}
export const Logo = ({ light }) => <div className="logo"><svg width="30" height="30" viewBox="0 0 32 32"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#ec4899" /></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#lg)" /><path d="M8 22V12m5 10V8m5 14v-7m5 7V10" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></svg><span style={{ color: light ? '#fff' : 'var(--ink)' }}>BillMeter</span></div>
