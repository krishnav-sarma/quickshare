import { io } from 'socket.io-client';
export const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const connect = () => io(API || undefined, { transports: ['websocket', 'polling'] });
export const MAX_MB = 10;
export const fmtSize = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`);
export const fmtTime = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export function deviceName() {
  let n = sessionStorage.getItem('qs-name');
  if (!n) {
    const ua = navigator.userAgent;
    const k = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Device';
    n = `${k}-${Math.random().toString(36).slice(2, 6)}`;
    sessionStorage.setItem('qs-name', n);
  }
  return n;
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  t.remove(); return ok;
}
export const parseRoomId = (s) => {
  const m = String(s).trim().toLowerCase().match(/\/r\/([a-z2-9]{12})|^([a-z2-9]{12})$/);
  return m ? m[1] || m[2] : null;
};
export function uploadFile(roomId, file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(), fd = new FormData();
    fd.append('file', file);
    x.open('POST', `${API}/api/rooms/${roomId}/files`);
    x.setRequestHeader('x-device-name', encodeURIComponent(deviceName()));
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? resolve(j) : reject(new Error(j.error || `Upload failed (${x.status})`)); };
    x.onerror = () => reject(new Error('Network error during upload.'));
    x.send(fd);
  });
}
