import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import QRCode from "qrcode";
import {
  Copy, Check, Trash2, Download, FileText, FileImage, FileArchive,
  FileCode, File as FileIcon, Upload, Send, Eraser,
} from "lucide-react";
import { connect, copy, deviceName, fmtSize, fmtTime, uploadFile, MAX_MB, API } from "../lib/util.js";

const sans = "font-['Inter_Tight','Helvetica_Neue',Helvetica,Arial,sans-serif]";
const tight = `${sans} font-bold tracking-[-0.045em] leading-[0.95]`;
const meta = `${sans} text-[10px] font-medium tracking-[-0.02em] leading-none`;
const grain = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>"
)}")`;

const btnCore = `${sans} inline-flex cursor-pointer items-center justify-center gap-2 font-bold tracking-[-0.03em] no-underline transition duration-150 disabled:cursor-not-allowed disabled:opacity-40`;
const btnDark = `${btnCore} bg-[#111] px-4 py-2.5 text-[13px] text-[#e9e9e7] hover:bg-[#333]`;
const btnLine = `${btnCore} border-2 border-[#111] px-4 py-[8px] text-[13px] hover:bg-[#111] hover:text-[#e9e9e7]`;
const btnSm = `${btnCore} border-2 border-[#111] px-2.5 py-1 text-[12px] hover:bg-[#111] hover:text-[#e9e9e7]`;
const btnSmDark = `${btnCore} bg-[#111] px-2.5 py-1.5 text-[12px] text-[#e9e9e7] hover:bg-[#333]`;
const section = "border-t-2 border-[#111] pt-3";

const Plus = ({ className = "" }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
    <path d="M7 0v14M0 7h14" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);

const icon = (n) => {
  const e = n.split(".").pop().toLowerCase();
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(e)) return FileImage;
  if (e === "zip") return FileArchive;
  if (["js","jsx","ts","tsx","html","css","json","py","java","c","cpp","h","sql","sh","xml","yml","yaml"].includes(e)) return FileCode;
  if (["pdf","doc","docx","txt","md","rtf","odt"].includes(e)) return FileText;
  return FileIcon;
};

function CopyBtn({ text, label }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className={btnSm}
      onClick={async () => {
        if (await copy(text)) { setOk(true); setTimeout(() => setOk(false), 1200); }
      }}
    >
      {ok ? <Check size={12} /> : <Copy size={12} />}
      {ok ? "copied" : label}
    </button>
  );
}

const Shell = ({ children }) => (
  <main className="relative min-h-screen overflow-hidden bg-[#e9e9e7] text-[#111]">
    <div className="pointer-events-none absolute inset-0 opacity-[0.18] mix-blend-multiply" style={{ backgroundImage: grain }} />
    <div className="relative z-10 mx-auto max-w-[1100px] px-6 py-8 sm:px-10">{children}</div>
  </main>
);

export default function Room() {
  const { id } = useParams();
  const nav = useNavigate();
  const sock = useRef(null);
  const [fatal, setFatal] = useState("");
  const [status, setStatus] = useState("connecting");
  const [devices, setDevices] = useState(1);
  const [createdAt, setCreatedAt] = useState(null);
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [text, setText] = useState("");
  const [tab, setTab] = useState("text");
  const [uploads, setUploads] = useState([]);
  const [qr, setQr] = useState("");
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const link = `${location.origin}/r/${id}`;

  useEffect(() => { QRCode.toDataURL(link, { margin: 1, width: 360 }).then(setQr); }, [link]);
  useEffect(() => {
    const s = connect();
    sock.current = s;
    s.on("connect", () => {
      setStatus("connected");
      s.emit("room:join", { roomId: id, name: deviceName() }, (r) => {
        if (!r.ok) return setFatal(r.error);
        setCreatedAt(r.room.createdAt); setMessages(r.room.messages); setFiles(r.room.files); setDevices(r.room.devices);
      });
    });
    s.on("disconnect", () => setStatus("disconnected"));
    s.on("connect_error", () => setStatus("error"));
    s.on("room:presence", setDevices);
    s.on("message:new", (m) => setMessages((p) => (p.some((x) => x.id === m.id) ? p : [...p, m])));
    s.on("file:added", (f) => setFiles((p) => (p.some((x) => x.id === f.id) ? p : [...p, f])));
    s.on("file:removed", (fid) => setFiles((p) => p.filter((x) => x.id !== fid)));
    s.on("room:closed", (why) => setFatal(why === "expired" ? "Room expired after 30 minutes of inactivity." : "Room was closed."));
    return () => s.disconnect();
  }, [id]);

  const history = useMemo(
    () => [...messages.map((m) => ({ ...m, kind: "msg" })), ...files.map((f) => ({ ...f, kind: "file" }))].sort((a, b) => b.at - a.at),
    [messages, files],
  );

  function send() {
    if (!text.trim()) return;
    sock.current.emit("message:send", { text }, (r) => (r.ok ? (setText(""), setErr("")) : setErr(r.error)));
  }
  async function addFiles(list) {
    setErr("");
    for (const f of Array.from(list)) {
      if (f.size > MAX_MB * 1048576) { setErr(`"${f.name}" is ${fmtSize(f.size)}. Max file size is ${MAX_MB} MB.`); continue; }
      const key = Math.random().toString(36).slice(2);
      setUploads((u) => [...u, { key, name: f.name, pct: 0 }]);
      try { await uploadFile(id, f, (pct) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, pct } : x)))); }
      catch (e) { setErr(e.message); }
      setUploads((u) => u.filter((x) => x.key !== key));
    }
  }
  const delFile = (fid) => fetch(`${API}/api/rooms/${id}/files/${fid}`, { method: "DELETE" });
  async function closeRoom() {
    if (confirm("Close room and delete all shared content for everyone?")) {
      await fetch(`${API}/api/rooms/${id}`, { method: "DELETE" });
      nav("/");
    }
  }

  if (fatal)
    return (
      <Shell>
        <div className="flex min-h-[80vh] flex-col justify-center">
          <p className={`${tight} m-0 text-[14px] italic`}>error</p>
          <h1 className={`${tight} m-0 mt-2 max-w-[640px] text-[clamp(32px,7vw,72px)] leading-[0.9]`}>
            <span className="bg-[#111] px-[0.06em] text-[#e9e9e7]">{fatal}</span>
          </h1>
          <Link className={`${btnDark} mt-8 w-fit`} to="/">back home <Plus className="size-2.5" /></Link>
        </div>
      </Shell>
    );

  const ok = status === "connected";
  const sl = { connected: "connected", connecting: "connecting…", disconnected: "disconnected", error: "connection error" }[status];

  return (
    <Shell>
      {/* top */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Plus className="mt-1" />
          <Link to="/" className={`${tight} text-[17px] text-[#111] no-underline`}>quickshare</Link>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
            <span className={`${meta} flex items-center gap-1.5`}>
              <i className={`inline-block size-[7px] rounded-full ${ok ? "bg-green-700" : "bg-red-700"}`} />{sl}
            </span>
            <span className={meta}>{devices} {devices === 1 ? "device" : "devices"}</span>
          </div>
          <button className={btnSm} onClick={closeRoom}>close room</button>
        </div>
      </header>

      {/* title */}
      <section className="my-10 sm:my-14">
        <p className={`${tight} m-0 mb-1 text-[16px] italic`}>the</p>
        <h1 className={`${tight} m-0 flex flex-wrap items-center text-[clamp(30px,8vw,84px)] leading-[0.9]`}>
          <span>room&nbsp;</span>
          <span className="bg-[#111] px-[0.06em] font-mono text-[0.8em] tracking-[-0.06em] text-[#e9e9e7]">{id}</span>
        </h1>
        {createdAt && (
          <p className={`${meta} mt-3`}>created {fmtTime(createdAt)} / expires after 30 min idle</p>
        )}
      </section>

      <div className="grid grid-cols-1 items-start gap-10 [grid-template-areas:'share'_'inv'_'hist'] min-[861px]:grid-cols-[280px_1fr] min-[861px]:[grid-template-areas:'inv_share'_'inv_hist']">
        {/* invite */}
        <aside className={`${section} flex flex-col gap-3 [grid-area:inv] min-[861px]:sticky min-[861px]:top-6`}>
          <p className={`${tight} m-0 text-[15px]`}>01 invite a device</p>
          {qr && (
            <img
              className="w-full border-2 border-[#111] bg-white [image-rendering:pixelated] max-[860px]:max-w-[240px]"
              src={qr}
              alt="Room QR code"
            />
          )}
          <div className="flex items-center justify-between gap-2">
            <code className={`${meta} min-w-0 !text-[12px] font-mono`}>{id}</code>
            <CopyBtn text={id} label="code" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <code className={`${meta} min-w-0 overflow-hidden !text-[11px] font-mono text-ellipsis whitespace-nowrap`}>{link}</code>
            <CopyBtn text={link} label="link" />
          </div>
        </aside>

        {/* share */}
        <section className={`${section} flex flex-col gap-4 [grid-area:share]`}>
          <div className="flex items-center justify-between">
            <p className={`${tight} m-0 text-[15px]`}>02 share</p>
            <div className="flex gap-1">
              {["text", "files"].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`${tight} cursor-pointer px-2.5 py-1 text-[15px] ${tab === t ? "bg-[#111] text-[#e9e9e7]" : "text-[#111]/50 hover:text-[#111]"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {tab === "text" ? (
            <>
              <textarea
                className="min-h-[240px] w-full resize-y border-2 border-[#111] bg-white/40 px-3.5 py-3 font-mono text-[13.5px] leading-normal text-[#111] outline-none placeholder:text-[#111]/40 focus:bg-white/70"
                placeholder="type or paste text / code…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === "Enter" && send()}
                spellCheck={false}
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button className={btnDark} onClick={send} disabled={!text.trim() || !ok}>
                  <Send size={13} /> send text
                </button>
                <CopyBtn text={text} label="copy text" />
                <button className={btnSm} onClick={() => setText("")}><Eraser size={12} /> clear</button>
                <span className={`${meta} max-[860px]:hidden`}>ctrl + enter</span>
              </div>
            </>
          ) : (
            <>
              <label
                className={`flex cursor-pointer flex-col items-center gap-1.5 border-2 border-dashed border-[#111] px-4 py-10 text-center transition duration-150 ${drag ? "bg-[#111] text-[#e9e9e7]" : "hover:bg-white/40"}`}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
              >
                <Upload size={22} />
                <b className={`${tight} text-[18px]`}>drop files or tap to select</b>
                <span className={meta}>up to {MAX_MB} mb per file</span>
                <input type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
              </label>
              {uploads.map((u) => (
                <div key={u.key}>
                  <div className="flex items-center justify-between gap-3">
                    <span className={`${meta} min-w-0 overflow-hidden !text-[12px] text-ellipsis whitespace-nowrap`}>{u.name}</span>
                    <span className={`${meta} font-mono`}>{u.pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 border-2 border-[#111]">
                    <i className="block h-full bg-[#111] transition-[width] duration-150" style={{ width: `${u.pct}%` }} />
                  </div>
                </div>
              ))}
            </>
          )}
          {err && <p className={`${tight} m-0 text-[13px] text-red-700`}>{err}</p>}
        </section>

        {/* history */}
        <section className={`${section} flex flex-col gap-1 [grid-area:hist]`}>
          <p className={`${tight} m-0 mb-2 text-[15px]`}>03 history <span className="font-medium opacity-50">/ {history.length}</span></p>
          {!history.length && <p className={`${tight} m-0 text-[17px] italic text-[#111]/50`}>nothing shared yet.</p>}
          {history.map((h) => {
            if (h.kind === "msg")
              return (
                <article key={h.id} className="animate-rise-fast border-t border-[#111]/40 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className={meta}>{h.name} / {fmtTime(h.at)}</span>
                    <CopyBtn text={h.text} label="copy" />
                  </div>
                  <pre className="m-0 mt-2 max-h-[300px] overflow-auto font-mono text-[13.5px] leading-normal whitespace-pre-wrap [word-break:break-word]">{h.text}</pre>
                </article>
              );
            const I = icon(h.name);
            return (
              <article key={h.id} className="animate-rise-fast flex items-center justify-between gap-3 border-t border-[#111]/40 py-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <I size={20} />
                  <div className="min-w-0 flex-1">
                    <div className={`${tight} overflow-hidden text-[16px] text-ellipsis whitespace-nowrap`}>{h.name}</div>
                    <span className={meta}>{fmtSize(h.size)} / {h.by} / {fmtTime(h.at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a className={btnSmDark} href={`${API} /api/rooms/${id}/files/${h.id}`} download>
                    <Download size={12} /> download
                  </a>
                  <button
                    className="grid cursor-pointer place-items-center border-2 border-[#111] p-1.5 hover:bg-red-700 hover:text-white"
                    onClick={() => delFile(h.id)}
                    aria-label="Delete file"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {/* bottom */}
      <footer className="mt-16 flex items-end justify-between">
        <p className={`${tight} m-0 text-[17px]`}>scan. drop. gone.</p>
        <Plus />
      </footer>
    </Shell>
  );
}