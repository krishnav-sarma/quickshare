import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X } from 'lucide-react';
import { parseRoomId } from '../lib/util.js';

export default function QRScanner({ onResult, onClose }) {
  const [err, setErr] = useState('');
  const done = useRef(false);
  useEffect(() => {
    const q = new Html5Qrcode('qr-reader');
    q.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, (txt) => {
      const id = parseRoomId(txt);
      if (id && !done.current) { done.current = true; onResult(id); }
    }, () => {}).catch(() => setErr('Camera unavailable. Allow camera access (HTTPS or localhost required) or enter the code.'));
    return () => { q.isScanning ? q.stop().then(() => q.clear()).catch(() => {}) : q.clear(); };
  }, []);
  return (
    <div className="fixed inset-0 z-10 grid place-items-center bg-black/70 p-4 backdrop-blur-[4px]" onClick={onClose}>
      <div className="flex w-full max-w-[420px] animate-rise flex-col gap-3 rounded-[9px] border border-[rgba(161,161,170,0.22)] bg-[#e9e9e7] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_12px_32px_rgba(0,0,0,0.35)]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2.5">
          <span className="m-0 font-mono text-xs font-semibold leading-tight tracking-[0.06em] text-[#111111]">SCAN_QR</span>
          <button className="grid cursor-pointer place-items-center rounded-[10px] border border-[#1f1f1f] bg-transparent p-[7px] text-[#111111]" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div id="qr-reader" className="overflow-hidden rounded-[9px]" />
        {err && <p className="m-0 text-sm text-[#252525] font-bold">{err}</p>}
      </div>
    </div>
  );
}
