import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRScanner from '../components/QRScanner.jsx';
import { parseRoomId, API } from '../lib/util.js';

const sans = "font-['Inter_Tight','Helvetica_Neue',Helvetica,Arial,sans-serif]";
const tight = `${sans} font-bold tracking-[-0.045em] leading-[0.95]`;
const meta = `${sans} text-[10px] font-medium tracking-[-0.02em] leading-none`;
const grain = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>"
)}")`;

const Plus = ({ className = '' }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 0v14M0 7h14" stroke="currentColor" strokeWidth="2.2" /></svg>
);

export default function Home() {
  const nav = useNavigate();
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [scan, setScan] = useState(false);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  async function create() {
    setBusy(true); setErr('');
    try { const r = await fetch(`${API}/api/rooms`, { method: 'POST' }); const { id } = await r.json(); nav(`/r/${id}`); }
    catch { setErr('Cannot reach server.'); setBusy(false); }
  }
  async function join(raw) {
    const id = parseRoomId(raw ?? code);
    if (!id) return setErr('Enter a valid 12-character room code.');
    setErr('');
    try {
      const r = await fetch(`${API}/api/rooms/${id}`);
      if (!r.ok) return setErr((await r.json()).error);
      nav(`/r/${id}`);
    } catch { setErr('Cannot reach server.'); }
  }

  const btn = `${sans} inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-[13px] font-bold tracking-[-0.03em] transition duration-150 disabled:cursor-not-allowed disabled:opacity-50`;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#e9e9e7] text-[#111]">
      <div className="pointer-events-none absolute inset-0 opacity-[0.18] mix-blend-multiply" style={{ backgroundImage: grain }} />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[900px] flex-col justify-between px-6 py-8 sm:px-10">
        {/* top */}
        <header className="flex items-start justify-between">
          <Plus className="mt-1" />
          <div className="w-[62%] sm:w-[58%]">
            <p className={`${tight} m-0 text-[15px] sm:text-[17px]`}>an attempt at instant file sharing</p>
            <div className="mt-2 flex justify-between">
              <span className={meta}>@quickshare</span>
              <span className={meta}>{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
              <span className={meta}>{now.toLocaleDateString()}</span>
            </div>
          </div>
        </header>

        {/* middle */}
        <section className="my-16">
          <p className={`${tight} m-0 text-right text-[14px]`}>room I</p>
          <div className="mt-6">
            <p className={`${tight} m-0 mb-1 text-[16px] italic`}>the</p>
            <h1 className={`${tight} m-0 flex flex-wrap items-center text-[clamp(64px,17.5vw,170px)] leading-[0.85]`}>
              <span>quick</span>
              <span className="bg-[#111] px-[0.06em] text-[#e9e9e7]">share</span>
            </h1>
            <p className={`${tight} m-0 mt-4 text-[17px] italic`}>verb</p>
            <p className={`${tight} m-0 mt-1 max-w-[340px] text-[19px]`}>
              to send text and files between devices without accounts, installs or leftovers.
            </p>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <button className={`${btn} bg-[#111] text-[#e9e9e7] hover:bg-[#333]`} onClick={create} disabled={busy}>
              {busy ? 'creating…' : 'create room'} <Plus className="size-2.5" />
            </button>
            <button className={`${btn} border-2 border-[#111] hover:bg-[#111] hover:text-[#e9e9e7]`} onClick={() => setScan(true)}>scan qr</button>
            <div className="flex items-center border-b-2 border-[#111] focus-within:border-b-4">
              <input
                className={`${sans} w-[180px] bg-transparent py-2 text-[14px] font-bold tracking-[-0.03em] outline-none placeholder:text-[#111]/40`}
                placeholder="have a code?" value={code} maxLength={80}
                onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && join()}
              />
              <button className={`${sans} cursor-pointer text-[14px] font-bold tracking-[-0.03em] hover:underline`} onClick={() => join()}>join →</button>
            </div>
          </div>
          {err && <p className={`${tight} m-0 mt-3 text-[13px] text-red-700`}>{err}</p>}
        </section>

        {/* bottom */}
        <footer>
          <div className="flex justify-between">
            <span className={meta}>inter tight / bold</span>
            <span className={meta}>10mb, 30min, 0pt</span>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <p className={`${tight} m-0 text-[17px]`}>scan. drop. gone.</p>
            <Plus />
          </div>
        </footer>
      </div>

      {scan && <QRScanner onClose={() => setScan(false)} onResult={(id) => { setScan(false); join(id); }} />}
    </main>
  );
}