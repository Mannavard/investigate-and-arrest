/**
 * The close-up: what the detective looks at with his own eyes. The victim's desk with everything
 * left lying on it (pick a thing up to read it), the laptop with its own desktop, mail and files,
 * the phone with its messenger, and the evidence at the scene.
 * Art from Pixellab (lab/city/closeup/*.png, one style: docs/closeup-art.md); the words on the
 * papers and the screens are laid over it by code, since they differ case to case.
 * Esc steps back (a paper → the desk → away). Nothing about the case lives here: devices.ts says
 * what lies where, caseui.ts what reaches the board (`seen`).
 */

import type { Chat, DeskItem, Doc, Ev, Mail, PcFile, Things } from './devices';

const ART = import.meta.glob('./closeup/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const IMG: Record<string, HTMLImageElement> = {};
for (const [path, url] of Object.entries(ART)) { const i = new Image(); i.src = url; IMG[path.slice(10, -4)] = i; }
/** Each picture's pixels, to know which thing on the desk is under the cursor. */
const ALPHA = new Map<string, ImageData>();
function alphaOf(name: string) {
  let a = ALPHA.get(name);
  const im = IMG[name];
  if (!a && im.complete && im.naturalWidth) {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0);
    a = g.getImageData(0, 0, c.width, c.height);
    ALPHA.set(name, a);
  }
  return a;
}

/** A thing or a spot looked at closely, and what the eye makes of it. */
export interface ThingShot { art: 'knife' | 'statue' | 'ashtray' | 'cups' | 'print' | 'door'; name: string; text: string }

/** The stage of every close-up, in art px. */
const W = 256, H = 192;
/** What each thing is laid on; null — a whole picture of its own. */
const UNDER: Record<ThingShot['art'], 'floor' | 'table' | null> = { knife: 'floor', statue: 'floor', ashtray: 'floor', cups: 'table', print: null, door: null };
/** Where the words go on each paper, in its own px (left, top, right, bottom). */
const AREA: Record<Doc['paper'], [number, number, number, number]> = {
  a4: [6, 6, 57, 85], a4stamp: [6, 6, 57, 60], note: [8, 3, 28, 51], sticky: [2, 2, 14, 13], receipt: [3, 5, 19, 66],
};
/** Base type size per paper, in px per art px of scale. */
const TYPE: Record<Doc['paper'], number> = { a4: 1.55, a4stamp: 1.55, note: 1.5, sticky: 1.6, receipt: 1.05 };
/** The phone's and the laptop's screens, in their own px. */
const PHONE_SCREEN: [number, number, number, number] = [5, 5, 81, 177];
const LAPTOP_SCREEN: [number, number, number, number] = [30, 30, 219, 149];

type View =
  | { k: 'desk' }
  | { k: 'doc'; doc: Doc; name: string }
  | { k: 'phone'; chat: number | null }
  | { k: 'pc' }
  | { k: 'thing'; i: number };

const CSS = `
#closeup { position: fixed; inset: 0; z-index: 30; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: rgba(4,4,10,0.95); font: 13px/1.45 'Segoe UI', system-ui, sans-serif; }
#closeup[hidden] { display: none; }
#closeup .stage { position: relative; box-shadow: 0 10px 40px rgba(0,0,0,0.6); }
#closeup .stage.framed { box-shadow: 0 0 0 1px #2a2838, 0 10px 40px rgba(0,0,0,0.6); }
#closeup canvas { display: block; image-rendering: pixelated; }
#closeup .bar { display: flex; align-items: center; gap: 10px; color: #e8e6ef; background: rgba(12,12,20,0.96); border: 1px solid #2a2838; padding: 4px 6px; }
#closeup .bar .nm { padding: 0 6px; min-width: 6em; }
#closeup .cap { max-width: 760px; color: #e8e6ef; text-align: center; padding: 0 16px; }
#closeup .tip { position: absolute; pointer-events: none; transform: translate(-50%, -130%); background: rgba(10,10,18,0.92); color: #f2efe6; padding: 2px 8px; border: 1px solid #3a3850; white-space: nowrap; font-size: 12px; }
#closeup .tip[hidden] { display: none; }
#closeup .ib { font: inherit; color: #e8e6ef; background: transparent; border: 1px solid #3a3850; width: 30px; height: 26px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
#closeup .ib:hover { background: #24223a; }
#closeup .ib svg { display: block; }

/* ---- papers ---- */
#closeup .doc { position: absolute; overflow: hidden; color: #17171d; mix-blend-mode: multiply; display: flex; flex-direction: column; }
#closeup .doc.hand { font-family: 'Ink Free', 'Segoe Print', 'Bradley Hand', cursive; color: #1b2a6b; line-height: 1.45; }
#closeup .doc.caps .b { text-transform: uppercase; letter-spacing: 0.05em; font-family: 'Segoe UI', Arial, sans-serif; font-weight: 600; color: #222; }
#closeup .doc .lh { display: flex; align-items: center; gap: 0.6em; padding-bottom: 0.5em; border-bottom: 2px solid var(--c); margin-bottom: 0.9em; }
#closeup .doc .mk { background: var(--c); color: #fff; font-weight: 700; min-width: 2.1em; height: 2.1em; display: flex; align-items: center; justify-content: center; font-size: 0.95em; letter-spacing: -0.02em; flex: none; }
#closeup .doc .fn { font-weight: 700; font-size: 1.05em; line-height: 1.2; }
#closeup .doc .fs { font-size: 0.72em; color: #555; }
#closeup .doc .meta { align-self: flex-end; text-align: right; font-size: 0.78em; color: #444; margin-bottom: 0.8em; }
#closeup .doc .to { font-size: 0.85em; margin-bottom: 0.8em; }
#closeup .doc .t { font-weight: 700; text-align: center; letter-spacing: 0.08em; text-transform: uppercase; margin: 0.4em 0 0.9em; }
#closeup .doc.hand .t { text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 1.15em; margin: 0; }
#closeup .doc.hand .sg { margin-top: 0; }
#closeup .doc .b { white-space: pre-wrap; }
#closeup .doc.formal .b { font-family: Georgia, 'Times New Roman', serif; }
#closeup .doc .sg { margin-top: 1.2em; text-align: right; }
#closeup .doc.rc { font-family: Consolas, 'Courier New', monospace; text-align: center; }
#closeup .doc.rc .rows { width: 100%; margin: 0.6em 0; border-top: 1px dashed #555; border-bottom: 1px dashed #555; padding: 0.3em 0; }
#closeup .doc.rc .row { display: flex; justify-content: space-between; text-align: left; gap: 0.5em; }
#closeup .doc.rc .row.tot { font-weight: 700; border-top: 1px dashed #555; margin-top: 0.3em; padding-top: 0.3em; }

/* ---- phone ---- */
#closeup .ph { position: absolute; overflow: hidden; background: #0e0f13; color: #eceef3; display: flex; flex-direction: column; font: 14px/1.35 'Segoe UI', system-ui, sans-serif; }
#closeup .ph .sb { display: flex; justify-content: space-between; align-items: center; padding: 6px 18px 4px; font-size: 12px; font-weight: 600; flex: none; }
#closeup .ph .sb .r { display: flex; gap: 5px; align-items: center; }
#closeup .ph .hd { padding: 6px 16px 10px; font-size: 22px; font-weight: 700; flex: none; }
#closeup .ph .srch { margin: 0 14px 8px; background: #1d1f26; border-radius: 10px; padding: 6px 10px; color: #7c808c; font-size: 13px; flex: none; }
#closeup .ph .list { overflow: auto; flex: 1; }
#closeup .ph .ci { display: flex; gap: 10px; padding: 8px 14px 0; cursor: pointer; align-items: center; }
#closeup .ph .ci:hover { background: #181a21; }
#closeup .ph .av { flex: none; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 600; color: #fff; font-size: 15px; }
#closeup .ph .ci .mid { flex: 1; min-width: 0; border-bottom: 1px solid #1c1e25; padding-bottom: 8px; }
#closeup .ph .ci .top { display: flex; justify-content: space-between; gap: 6px; }
#closeup .ph .ci .n { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#closeup .ph .ci .tm { color: #7c808c; font-size: 12px; flex: none; }
#closeup .ph .ci .pv { color: #8d919c; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#closeup .ph .ci .dot { width: 9px; height: 9px; border-radius: 50%; background: #3d7bf5; flex: none; }
#closeup .ph .ch { display: flex; align-items: center; gap: 8px; padding: 4px 10px 8px; border-bottom: 1px solid #1c1e25; flex: none; }
#closeup .ph .ch .bk { color: #3d7bf5; font-size: 28px; line-height: 1; cursor: pointer; padding: 0 6px 4px 0; }
#closeup .ph .ch .av { width: 32px; height: 32px; font-size: 13px; }
#closeup .ph .ch .n { font-weight: 600; font-size: 14px; }
#closeup .ph .ch .s { color: #7c808c; font-size: 11px; }
#closeup .ph .msgs { flex: 1; overflow: auto; padding: 10px 10px; display: flex; flex-direction: column; gap: 4px; }
#closeup .ph .day { align-self: center; background: #1d1f26; color: #9a9eaa; font-size: 11px; padding: 2px 10px; border-radius: 10px; margin: 6px 0; }
#closeup .ph .bu { max-width: 78%; padding: 6px 10px 4px; border-radius: 16px; font-size: 14px; }
#closeup .ph .bu.in { align-self: flex-start; background: #262931; border-bottom-left-radius: 4px; }
#closeup .ph .bu.out { align-self: flex-end; background: #2f6fed; border-bottom-right-radius: 4px; }
#closeup .ph .bu .tm { display: block; text-align: right; font-size: 10px; opacity: 0.6; margin-top: 1px; }
#closeup .ph .inp { display: flex; gap: 8px; align-items: center; padding: 8px 10px 4px; flex: none; }
#closeup .ph .inp .f { flex: 1; border: 1px solid #2a2d36; border-radius: 18px; padding: 6px 12px; color: #6d717c; font-size: 13px; }
#closeup .ph .home { width: 120px; height: 4px; border-radius: 2px; background: #d8dae0; align-self: center; margin: 6px 0; opacity: 0.8; flex: none; }

/* ---- laptop ---- */
#closeup .os { position: absolute; overflow: hidden; color: #e9ebf0; font: 12px/1.4 'Segoe UI', system-ui, sans-serif; user-select: none; background: radial-gradient(120% 90% at 70% 10%, #3a4f7a 0%, #1d2440 45%, #0d0f1c 100%); }
#closeup .os .lock { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; background: rgba(5,8,20,0.35); }
#closeup .os .lock .clk { font-size: 54px; font-weight: 300; line-height: 1; }
#closeup .os .lock .dt { font-size: 14px; opacity: 0.85; margin-bottom: 14px; }
#closeup .os .lock .av { width: 64px; height: 64px; border-radius: 50%; background: #5a6b94; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 600; }
#closeup .os .lock .un { font-size: 15px; font-weight: 600; }
#closeup .os .lock form { display: flex; margin-top: 4px; }
#closeup .os .lock input { width: 190px; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.35); border-right: none; color: #fff; padding: 5px 10px; font: inherit; outline: none; }
#closeup .os .lock input::placeholder { color: rgba(255,255,255,0.6); }
#closeup .os .lock button { background: rgba(255,255,255,0.22); border: 1px solid rgba(255,255,255,0.35); color: #fff; width: 32px; cursor: pointer; font: inherit; }
#closeup .os .lock .err { min-height: 2.8em; text-align: center; font-size: 12px; opacity: 0.9; }
#closeup .os .lock.shake form { animation: osshake 0.35s; }
@keyframes osshake { 25% { transform: translateX(-6px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-3px); } }
#closeup .os svg { flex: none; }
#closeup .os .icons { position: absolute; left: 10px; top: 10px; display: flex; flex-direction: column; gap: 6px; }
#closeup .os .icn { width: 70px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 2px; cursor: pointer; text-align: center; text-shadow: 0 1px 2px #000; }
#closeup .os .icn:hover { background: rgba(255,255,255,0.12); }
#closeup .os .tb { position: absolute; left: 0; right: 0; bottom: 0; height: 30px; background: rgba(14,16,28,0.9); display: flex; align-items: center; gap: 4px; padding: 0 6px; border-top: 1px solid rgba(255,255,255,0.08); }
#closeup .os .tb .st { width: 26px; height: 24px; display: flex; align-items: center; justify-content: center; }
#closeup .os .tb .ap { height: 24px; padding: 0 10px; display: flex; align-items: center; gap: 6px; border-bottom: 2px solid #5b8cff; background: rgba(255,255,255,0.06); cursor: pointer; max-width: 170px; white-space: nowrap; overflow: hidden; }
#closeup .os .tb .tray { margin-left: auto; display: flex; align-items: center; gap: 10px; padding-right: 6px; font-size: 11px; text-align: right; line-height: 1.15; }
#closeup .os .win { position: absolute; background: #f6f7f9; color: #1e2026; border: 1px solid #44495a; box-shadow: 0 12px 30px rgba(0,0,0,0.55); display: flex; flex-direction: column; min-width: 0; }
#closeup .os .win.blur .tt { background: #d9dce3; color: #666; }
#closeup .os .tt { height: 28px; flex: none; display: flex; align-items: center; gap: 6px; padding-left: 8px; background: #e7e9ee; cursor: default; font-size: 12px; }
#closeup .os .tt .x { margin-left: auto; width: 40px; height: 28px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
#closeup .os .tt .x:hover { background: #e0434e; color: #fff; }
#closeup .os .tt .g { width: 34px; height: 28px; display: flex; align-items: center; justify-content: center; opacity: 0.5; }
#closeup .os .tt .g + .x { margin-left: 0; }
#closeup .os .tt .sp { margin-left: auto; }
#closeup .os .wb { flex: 1; display: flex; min-height: 0; background: #fff; }
#closeup .os .side { width: 130px; flex: none; background: #f0f2f5; border-right: 1px solid #dde0e6; padding: 6px 0; overflow: auto; }
#closeup .os .side .it { padding: 4px 12px; display: flex; gap: 6px; align-items: center; cursor: pointer; }
#closeup .os .side .it.on { background: #dfe7f7; }
#closeup .os .side .it .c { margin-left: auto; color: #3d6fd8; font-weight: 600; }
#closeup .os .main { flex: 1; overflow: auto; }
#closeup .os table { border-collapse: collapse; width: 100%; font-size: 12px; }
#closeup .os th { text-align: left; font-weight: 400; color: #666; padding: 4px 8px; border-bottom: 1px solid #e3e5ea; position: sticky; top: 0; background: #fff; }
#closeup .os td { padding: 4px 8px; white-space: nowrap; }
#closeup .os tr.f { cursor: pointer; }
#closeup .os tr.f:hover td { background: #eaf1fd; }
#closeup .os td .nm { display: flex; align-items: center; gap: 6px; }
#closeup .os .empty { color: #999; text-align: center; margin-top: 40px; }
#closeup .os .ml { width: 200px; flex: none; border-right: 1px solid #e3e5ea; overflow: auto; }
#closeup .os .ml .m { padding: 6px 10px; border-bottom: 1px solid #eceef2; cursor: pointer; }
#closeup .os .ml .m:hover { background: #f3f6fb; }
#closeup .os .ml .m.on { background: #dfe7f7; }
#closeup .os .ml .m .w { font-weight: 600; display: flex; justify-content: space-between; gap: 6px; }
#closeup .os .ml .m .w span { font-weight: 400; color: #777; font-size: 11px; white-space: nowrap; }
#closeup .os .ml .m .s { color: #333; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#closeup .os .rd { flex: 1; overflow: auto; padding: 14px 18px; }
#closeup .os .rd h3 { margin: 0 0 6px; font-size: 16px; font-weight: 600; }
#closeup .os .rd .fr { color: #555; font-size: 12px; margin-bottom: 12px; border-bottom: 1px solid #eceef2; padding-bottom: 8px; }
#closeup .os .rd .tx { white-space: pre-wrap; }
#closeup .os .vw { flex: 1; overflow: auto; background: #5c6170; padding: 14px; }
#closeup .os .pg { background: #fff; margin: 0 auto; max-width: 440px; min-height: 100%; box-sizing: border-box; padding: 26px 30px; box-shadow: 0 2px 8px rgba(0,0,0,0.4); color: #17171d; font-size: 12px; }
#closeup .os .pg .t { font-weight: 700; text-align: center; letter-spacing: 0.08em; text-transform: uppercase; margin: 0 0 12px; }
#closeup .os .pg .meta { text-align: right; font-size: 11px; color: #555; margin-bottom: 10px; }
#closeup .os .pg .b { white-space: pre-wrap; }
#closeup .os .pg .seal { width: 64px; height: 64px; border: 3px double #2b4aa8; border-radius: 50%; color: #2b4aa8; display: flex; align-items: center; justify-content: center; font-size: 9px; text-align: center; transform: rotate(-12deg); margin: 18px 0 0 auto; opacity: 0.75; }
`;

const SVG = {
  back: '<svg width="9" height="12" viewBox="0 0 9 12"><path d="M7 1L2 6l5 5" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
  close: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" stroke-width="1.6"/></svg>',
  folder: (s = 34) => `<svg width="${s}" height="${s * 0.8}" viewBox="0 0 34 27"><path d="M1 4a2 2 0 012-2h9l3 3h16a2 2 0 012 2v17a2 2 0 01-2 2H3a2 2 0 01-2-2z" fill="#e9b949"/><path d="M1 9h32v15a2 2 0 01-2 2H3a2 2 0 01-2-2z" fill="#f5cd62"/></svg>`,
  mail: (s = 34) => `<svg width="${s}" height="${s * 0.8}" viewBox="0 0 34 27"><rect x="1" y="2" width="32" height="23" rx="3" fill="#3d7bf5"/><path d="M2 4l15 11L32 4" stroke="#fff" stroke-width="2" fill="none"/></svg>`,
  bin: (s = 34) => `<svg width="${s * 0.8}" height="${s * 0.8}" viewBox="0 0 27 27"><path d="M5 7h17l-2 18H7z" fill="#c9ced8"/><rect x="3" y="3" width="21" height="4" rx="1" fill="#e3e7ee"/></svg>`,
  file: (ext: string, s = 16) => { const c = ext === 'pdf' ? '#d9453b' : ext === 'docx' ? '#2f6fd8' : '#7d8594'; return `<svg width="${s * 0.8}" height="${s}" viewBox="0 0 13 16"><path d="M1 1h7l4 4v10H1z" fill="#fff" stroke="#9aa1ad"/><rect x="0" y="9" width="13" height="5" fill="${c}"/></svg>`; },
  // The OS is our own: a brass ring with a dot, not anyone's logo.
  start: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" stroke="#d9a441" stroke-width="2" fill="none"/><circle cx="9" cy="9" r="2.6" fill="#d9a441"/></svg>',
  wifi: '<svg width="14" height="11" viewBox="0 0 14 11"><path d="M1 4a9 9 0 0112 0M3 6.5a6 6 0 018 0M5 9a3 3 0 014 0" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
  signal: '<svg width="16" height="10" viewBox="0 0 16 10"><rect x="0" y="7" width="3" height="3" fill="currentColor"/><rect x="4" y="5" width="3" height="5" fill="currentColor"/><rect x="8" y="3" width="3" height="7" fill="currentColor"/><rect x="12" y="0" width="3" height="10" fill="currentColor" opacity="0.35"/></svg>',
  batt: (p: number) => `<svg width="24" height="11" viewBox="0 0 24 11"><rect x="0.5" y="0.5" width="20" height="10" rx="2.5" stroke="currentColor" fill="none" opacity="0.6"/><rect x="2" y="2" width="${Math.max(1, (17 * p) / 100)}" height="7" rx="1.2" fill="${p < 20 ? '#ff453a' : 'currentColor'}"/><rect x="21.5" y="3.5" width="2" height="4" rx="1" fill="currentColor" opacity="0.6"/></svg>`,
};

interface Win { id: string; kind: 'files' | 'mail' | 'view'; x: number; y: number; w: number; h: number; file?: PcFile; folder?: string; box?: Mail['box']; open?: Mail | null }

export class Closeup {
  private el = document.createElement('div');
  private stack: View[] = [];
  private t: Things | null = null;
  private shots: ThingShot[] = [];
  private seen: (ev: Ev) => void = () => {};
  private now = '';
  private hover = -1;
  /** Chats opened at least once: the blue dot goes. */
  private read = new Set<string>();
  private pc = { open: false, tries: 0, wins: [] as Win[], z: [] as string[] };

  constructor() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.el.id = 'closeup';
    this.el.hidden = true;
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.back(); });
    document.body.append(this.el);
    addEventListener('resize', () => { if (this.open) this.render(); });
  }

  get open() { return !this.el.hidden; }

  /** The victim's desk: everything on it, the laptop among it. `now` — the clock on the screens. */
  desk(t: Things, now: string, seen: (ev: Ev) => void) { this.start(t, now, seen, { k: 'desk' }); }
  /** The victim's phone, at its messenger. */
  phone(t: Things, now: string, seen: (ev: Ev) => void) { this.start(t, now, seen, { k: 'phone', chat: null }); }
  /** Things at the scene, one after another (E goes on). */
  look(shots: ThingShot[]) { this.shots = shots; this.start(null, this.now, () => {}, { k: 'thing', i: 0 }); }

  private start(t: Things | null, now: string, seen: (ev: Ev) => void, v: View) {
    // Another case: its own laptop, locked again, and its own unread chats.
    if (t && t !== this.t) { this.t = t; this.pc = { open: false, tries: 0, wins: [], z: [] }; this.read.clear(); }
    this.now = now;
    this.seen = seen;
    this.stack = [v];
    this.hover = -1;
    this.el.hidden = false;
    document.body.classList.add('closeup-open');
    const wait = Object.values(IMG).filter((im) => !im.complete);
    if (wait.length) Promise.all(wait.map((im) => im.decode().catch(() => {}))).then(() => { if (this.open) this.render(); });
    this.render();
  }

  close() {
    this.el.hidden = true;
    this.stack = [];
    document.body.classList.remove('closeup-open');
  }

  private go(v: View) { this.stack.push(v); this.hover = -1; this.render(); }
  private back() {
    const v = this.top;
    if (v?.k === 'phone' && v.chat !== null) { v.chat = null; this.render(); return; }
    this.stack.pop();
    if (!this.stack.length) this.close();
    else this.render();
  }
  private get top() { return this.stack[this.stack.length - 1]; }

  /** Keys while open. True: taken. */
  key(code: string): boolean {
    if (!this.open) return false;
    const v = this.top;
    const on = code === 'KeyE' || code === 'Space' || code === 'Enter';
    if (code === 'Escape') this.back();
    else if (v.k === 'thing') {
      if ((on || code === 'ArrowRight' || code === 'KeyD') && v.i < this.shots.length - 1) { v.i++; this.render(); }
      else if (on) this.close();
      else if ((code === 'ArrowLeft' || code === 'KeyA') && v.i > 0) { v.i--; this.render(); }
    } else if (v.k === 'doc' && on) this.back();
    return true;
  }

  // ---- drawing ----

  private scale(w: number, h: number, room = 110) {
    return Math.max(2, Math.floor(Math.min((innerWidth - 60) / w, (innerHeight - room) / h)));
  }

  private render() {
    const v = this.top;
    if (!v) return;
    this.el.innerHTML = '';
    if (v.k === 'desk') this.drawDesk();
    else if (v.k === 'doc') this.drawDoc(v);
    else if (v.k === 'phone') this.drawPhone(v);
    else if (v.k === 'pc') this.drawPc();
    else this.drawThing(v);
  }

  private bar(name: string, more = '') {
    const bar = div('bar');
    if (this.stack.length > 1 || (this.top.k === 'phone' && this.top.chat !== null)) bar.append(btn(SVG.back, () => this.back()));
    bar.append(div('nm', esc(name) + more));
    bar.append(btn(SVG.close, () => this.close()));
    this.el.append(bar);
  }

  private canvas(w: number, h: number, s: number) {
    const stage = div('stage');
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.style.width = `${w * s}px`; cv.style.height = `${h * s}px`;
    stage.append(cv);
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    return { stage, cv, g };
  }

  private drawDesk() {
    const t = this.t!;
    const s = this.scale(W, H);
    const { stage, cv, g } = this.canvas(W, H, s);
    const tip = div('tip');
    tip.hidden = true;
    stage.append(tip);
    const paint = () => {
      g.clearRect(0, 0, W, H);
      g.drawImage(IMG.desk, 0, 0);
      t.desk.forEach((d, i) => {
        const im = IMG[d.art];
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(d.x + 2, d.y + 2, im.naturalWidth, im.naturalHeight);
        g.filter = i === this.hover ? 'brightness(1.25)' : 'none';
        g.drawImage(im, d.x, d.y);
        g.filter = 'none';
      });
    };
    const hit = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / s), y = Math.floor((e.clientY - r.top) / s);
      for (let i = t.desk.length - 1; i >= 0; i--) {
        const d = t.desk[i];
        const a = alphaOf(d.art);
        if (!a || x < d.x || y < d.y || x >= d.x + a.width || y >= d.y + a.height) continue;
        if (a.data[((y - d.y) * a.width + (x - d.x)) * 4 + 3] > 20) return i;
      }
      return -1;
    };
    cv.addEventListener('mousemove', (e) => {
      const i = hit(e);
      cv.style.cursor = i >= 0 ? 'pointer' : 'default';
      if (i !== this.hover) { this.hover = i; paint(); }
      tip.hidden = i < 0;
      if (i >= 0) { const r = cv.getBoundingClientRect(); tip.textContent = t.desk[i].name; tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`; }
    });
    cv.addEventListener('mouseleave', () => { this.hover = -1; tip.hidden = true; paint(); });
    cv.addEventListener('click', (e) => { const i = hit(e); if (i >= 0) this.pick(t.desk[i]); });
    paint();
    this.el.append(stage);
    this.bar('Рабочий стол');
  }

  private pick(d: DeskItem) {
    if (d.laptop) { this.go({ k: 'pc' }); return; }
    if (!d.doc) return;
    if (d.ev) this.seen(d.ev);
    this.go({ k: 'doc', doc: d.doc, name: d.art === 'envelope' ? d.doc.head?.name ?? 'Письмо' : d.doc.title ?? d.name });
  }

  private drawDoc(v: Extract<View, { k: 'doc' }>) {
    const im = IMG[v.doc.paper];
    const w = im.naturalWidth || 63, h = im.naturalHeight || 90;
    const s = this.scale(w + 8, h + 4);
    const { stage, g } = this.canvas(w, h, s);
    g.drawImage(im, 0, 0);
    stage.append(docEl(v.doc, AREA[v.doc.paper], s));
    this.el.append(stage);
    this.bar(v.name);
    fitAll(this.el);
  }

  // ---- the phone ----

  private drawPhone(v: Extract<View, { k: 'phone' }>) {
    const t = this.t!;
    const im = IMG.phone;
    const w = im.naturalWidth || 86, h = im.naturalHeight || 182;
    const s = this.scale(w, h, 90);
    const { stage, g } = this.canvas(w, h, s);
    g.drawImage(im, 0, 0);
    const [l, tp, r, b] = PHONE_SCREEN;
    const ph = div('ph');
    // The screen is laid out as a real phone's (~320 px wide) and zoomed to the picture.
    const z = ((r - l) * s) / 320;
    Object.assign(ph.style, { left: `${(l * s) / z}px`, top: `${(tp * s) / z}px`, width: '320px', height: `${((b - tp) * s) / z}px`, borderRadius: `${(5 * s) / z}px`, zoom: String(z) });
    ph.append(div('sb', `<span>${esc(this.now)}</span><span class="r">${SVG.signal}<span>LTE</span>${SVG.batt(t.battery)}<span>${t.battery}%</span></span>`));
    if (v.chat === null) {
      ph.append(div('hd', 'Сообщения'), div('srch', 'Поиск'));
      const list = div('list');
      t.chats.forEach((c, i) => {
        const lastM = c.msgs[c.msgs.length - 1];
        const row = div('ci', `${avatar(c)}<div class="mid"><div class="top"><span class="n">${esc(c.name)}</span><span class="tm">${lastM.day === 'Сегодня' ? lastM.time : lastM.day}</span></div><div class="pv">${lastM.out ? 'Вы: ' : ''}${esc(lastM.text)}</div></div>${!this.read.has(c.name) && !lastM.out && c.ev ? '<span class="dot"></span>' : ''}`);
        row.addEventListener('click', () => this.openChat(i));
        list.append(row);
      });
      ph.append(list);
    } else {
      const c = t.chats[v.chat];
      const hd = div('ch', `<span class="bk">‹</span>${avatar(c)}<div><div class="n">${esc(c.name)}</div><div class="s">${c.sms ? 'SMS' : 'в сети недавно'}</div></div>`);
      hd.querySelector('.bk')!.addEventListener('click', () => this.back());
      const msgs = div('msgs');
      let day = '';
      for (const m of c.msgs) {
        if (m.day !== day) { day = m.day; msgs.append(div('day', esc(day))); }
        msgs.append(div(`bu ${m.out ? 'out' : 'in'}`, `${esc(m.text)}<span class="tm">${m.time}</span>`));
      }
      ph.append(hd, msgs, div('inp', `<span class="f">${c.sms ? 'Текстовое сообщение' : 'Сообщение'}</span>`));
      requestAnimationFrame(() => { msgs.scrollTop = msgs.scrollHeight; });
    }
    ph.append(div('home'));
    stage.append(ph);
    this.el.append(stage);
    this.bar('Телефон');
  }

  private openChat(i: number) {
    const v = this.top;
    if (v.k !== 'phone') return;
    const c = this.t!.chats[i];
    this.read.add(c.name);
    for (const e of c.ev ?? []) this.seen(e);
    v.chat = i;
    this.render();
  }

  // ---- the laptop ----

  private drawPc() {
    const s = this.scale(W, H);
    const { stage, g } = this.canvas(W, H, s);
    g.drawImage(IMG.laptop, 0, 0);
    const [l, tp, r, b] = LAPTOP_SCREEN;
    const os = div('os');
    // Laid out as a 900 px wide screen, zoomed to the picture.
    const z = ((r - l) * s) / 900;
    const sw = 900, sh = ((b - tp) * s) / z;
    Object.assign(os.style, { left: `${(l * s) / z}px`, top: `${(tp * s) / z}px`, width: `${sw}px`, height: `${sh}px`, zoom: String(z) });
    stage.append(os);
    this.el.append(stage);
    this.bar('Ноутбук');
    if (!this.pc.open) this.lockScreen(os); else this.desktop(os, sw, sh - 30);
  }

  private lockScreen(os: HTMLElement) {
    const pc = this.t!.pc;
    const lock = div('lock', `<div class="clk">${esc(this.now)}</div><div class="dt">пятница</div>
      <div class="av">${initials(pc.user)}</div><div class="un">${esc(pc.user)}</div>
      <form><input type="password" placeholder="Пароль" autocomplete="off"><button type="submit">→</button></form>
      <div class="err"></div>`);
    const input = lock.querySelector('input')!;
    const err = lock.querySelector('.err')!;
    if (this.pc.tries) err.innerHTML = `Неверный пароль.<br>Подсказка: ${esc(pc.hint)}`;
    lock.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.trim().toLowerCase() === pc.password) { this.pc.open = true; this.render(); return; }
      this.pc.tries++;
      input.value = '';
      err.innerHTML = `Неверный пароль.<br>Подсказка: ${esc(pc.hint)}`;
      lock.classList.remove('shake'); void lock.offsetWidth; lock.classList.add('shake');
    });
    // Typing goes to the field, not the city; Esc still steps back.
    input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') this.back(); });
    os.append(lock);
    requestAnimationFrame(() => input.focus());
  }

  private desktop(os: HTMLElement, W0: number, H0: number) {
    const pc = this.t!.pc;
    const icons = div('icons');
    const icon = (svg: string, name: string, run: () => void) => { const i = div('icn', `${svg}<span>${esc(name)}</span>`); i.addEventListener('click', run); icons.append(i); };
    icon(SVG.folder(), 'Документы', () => this.openWin({ id: 'files', kind: 'files', folder: 'Документы', x: 100, y: 20, w: 600, h: 340 }));
    icon(SVG.mail(), 'Почта', () => this.openWin({ id: 'mail', kind: 'mail', box: 'in', open: null, x: 110, y: 16, w: 740, h: 420 }));
    icon(SVG.bin(), 'Корзина', () => this.openWin({ id: 'bin', kind: 'files', folder: 'Корзина', x: 160, y: 60, w: 520, h: 300 }));
    os.append(icons);
    for (const id of this.pc.z) os.append(this.winEl(this.pc.wins.find((x) => x.id === id)!, pc, W0, H0));
    const tb = div('tb', `<span class="st">${SVG.start}</span>`);
    for (const w of this.pc.wins) {
      const a = div('ap', `${winIcon(w)}<span>${esc(winTitle(w))}</span>`);
      a.addEventListener('click', () => this.focusWin(w.id));
      tb.append(a);
    }
    tb.append(div('tray', `${SVG.wifi}<span>${esc(this.now)}<br>пт</span>`));
    os.append(tb);
  }

  private openWin(w: Win) {
    if (!this.pc.wins.some((x) => x.id === w.id)) { this.pc.wins.push(w); this.pc.z.push(w.id); }
    this.focusWin(w.id);
  }
  private focusWin(id: string) { this.pc.z = [...this.pc.z.filter((x) => x !== id), id]; this.render(); }
  private closeWin(id: string) { this.pc.wins = this.pc.wins.filter((x) => x.id !== id); this.pc.z = this.pc.z.filter((x) => x !== id); this.render(); }

  private winEl(w: Win, pc: Things['pc'], W0: number, H0: number): HTMLElement {
    w.w = Math.min(w.w, W0 - 10); w.h = Math.min(w.h, H0 - 10);
    w.x = Math.max(0, Math.min(w.x, W0 - w.w)); w.y = Math.max(0, Math.min(w.y, H0 - w.h));
    const top = this.pc.z[this.pc.z.length - 1] === w.id;
    const el = div(`win${top ? '' : ' blur'}`);
    Object.assign(el.style, { left: `${w.x}px`, top: `${w.y}px`, width: `${w.w}px`, height: `${w.h}px` });
    const tt = div('tt', `${winIcon(w)}<span>${esc(winTitle(w))}</span><span class="sp"></span><span class="g">—</span><span class="g">▢</span><span class="x">${SVG.close}</span>`);
    tt.querySelector('.x')!.addEventListener('click', (e) => { e.stopPropagation(); this.closeWin(w.id); });
    // Drag by the title bar.
    tt.addEventListener('mousedown', (e) => {
      if ((e.target as HTMLElement).closest('.x')) return;
      e.stopPropagation();
      const x0 = e.clientX - w.x, y0 = e.clientY - w.y;
      const move = (m: MouseEvent) => { w.x = Math.max(0, Math.min(W0 - w.w, m.clientX - x0)); w.y = Math.max(0, Math.min(H0 - w.h, m.clientY - y0)); el.style.left = `${w.x}px`; el.style.top = `${w.y}px`; };
      const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); if (!top) this.focusWin(w.id); };
      addEventListener('mousemove', move); addEventListener('mouseup', up);
    });
    if (!top) el.addEventListener('click', () => this.focusWin(w.id));
    el.append(tt);
    const body = div('wb');
    if (w.kind === 'files') body.append(...this.filesBody(w, pc));
    else if (w.kind === 'mail') body.append(...this.mailBody(w, pc));
    else body.append(viewBody(w.file!));
    el.append(body);
    return el;
  }

  private filesBody(w: Win, pc: Things['pc']): HTMLElement[] {
    const side = div('side');
    for (const f of ['Рабочий стол', 'Документы', 'Загрузки', 'Корзина']) {
      const it = div(`it${w.folder === f ? ' on' : ''}`, `${SVG.folder(16)}<span>${f}</span>`);
      it.addEventListener('click', (e) => { e.stopPropagation(); w.folder = f; this.focusWin(w.id); });
      side.append(it);
    }
    const main = div('main');
    const files = w.folder === 'Документы' ? pc.files : [];
    if (files.length) {
      const tbl = document.createElement('table');
      tbl.innerHTML = '<tr><th>Имя</th><th>Изменён</th><th>Размер</th></tr>';
      for (const f of files) {
        const tr = document.createElement('tr');
        tr.className = 'f';
        tr.innerHTML = `<td><span class="nm">${SVG.file(ext(f.name))}${esc(f.name)}</span></td><td>${esc(f.date)}</td><td>${esc(f.size)}</td>`;
        tr.addEventListener('click', (e) => { e.stopPropagation(); this.openFile(f); });
        tbl.append(tr);
      }
      main.append(tbl);
    } else main.append(div('empty', 'Эта папка пуста.'));
    return [side, main];
  }

  private openFile(f: PcFile) {
    if (f.ev) this.seen(f.ev);
    const n = this.pc.wins.length;
    this.openWin({ id: `v:${f.name}`, kind: 'view', file: f, x: 200 + n * 18, y: 10 + n * 12, w: 560, h: 420 });
  }

  private mailBody(w: Win, pc: Things['pc']): HTMLElement[] {
    const side = div('side');
    for (const [box, name] of [['in', 'Входящие'], ['sent', 'Отправленные']] as const) {
      const n = pc.mail.filter((m) => m.box === box).length;
      const it = div(`it${w.box === box ? ' on' : ''}`, `<span>${name}</span>${box === 'in' ? `<span class="c">${n}</span>` : ''}`);
      it.addEventListener('click', (e) => { e.stopPropagation(); w.box = box; w.open = null; this.focusWin(w.id); });
      side.append(it);
    }
    const ml = div('ml');
    for (const m of pc.mail.filter((x) => x.box === w.box)) {
      const row = div(`m${w.open === m ? ' on' : ''}`, `<div class="w">${esc(m.box === 'sent' ? `Кому: ${m.who}` : m.who)}<span>${esc(m.date.split(',')[0])}</span></div><div class="s">${esc(m.subject)}</div>`);
      row.addEventListener('click', (e) => { e.stopPropagation(); w.open = m; if (m.ev) this.seen(m.ev); this.focusWin(w.id); });
      ml.append(row);
    }
    if (!ml.children.length) ml.append(div('empty', 'Писем нет'));
    const rd = div('rd');
    const m = w.open;
    rd.innerHTML = m
      ? `<h3>${esc(m.subject)}</h3><div class="fr">${m.box === 'sent' ? 'Кому' : 'От'}: ${esc(m.who)} &lt;${esc(m.addr)}&gt;<br>${esc(m.date)}</div><div class="tx">${esc(m.body)}</div>`
      : '<div class="empty">Выберите письмо</div>';
    return [side, ml, rd];
  }

  // ---- the scene's things ----

  private drawThing(v: Extract<View, { k: 'thing' }>) {
    const shot = this.shots[v.i];
    const s = this.scale(W, H, 140);
    const { stage, g } = this.canvas(W, H, s);
    stage.classList.add('framed');
    const under = UNDER[shot.art];
    const im = IMG[shot.art];
    if (under) { g.drawImage(IMG[under], 0, 0); g.drawImage(im, Math.round((W - im.naturalWidth) / 2), Math.round((H - im.naturalHeight) / 2)); }
    else g.drawImage(im, 0, 0);
    this.el.append(stage);
    const cap = div('cap');
    cap.textContent = shot.text;
    this.el.append(cap);
    this.bar(shot.name, this.shots.length > 1 ? ` <span style="color:#8a86a0">· ${v.i + 1}/${this.shots.length}</span>` : '');
  }
}

/** A file opened on the laptop: a white page in the viewer. */
function viewBody(f: PcFile): HTMLElement {
  const d = f.doc;
  const vw = div('vw');
  vw.append(div('pg', `${d.meta ? `<div class="meta">${d.meta.map(esc).join('<br>')}</div>` : ''}${d.title ? `<div class="t">${esc(d.title)}</div>` : ''}<div class="b">${esc(d.body)}</div>${d.paper === 'a4stamp' ? '<div class="seal">НОТАРИУС<br>ЗАВЕРЕНО</div>' : ''}`));
  return vw;
}

/** A paper's words, laid over its picture at scale `s`. */
function docEl(d: Doc, box: [number, number, number, number], s: number): HTMLElement {
  const [l, t, r, b] = box;
  const cls = ['doc', d.hand ? 'hand' : '', d.caps ? 'caps' : '', d.paper === 'receipt' ? 'rc' : '', d.paper === 'a4stamp' ? 'formal' : ''].filter(Boolean).join(' ');
  const el = div(cls);
  Object.assign(el.style, { left: `${l * s}px`, top: `${t * s}px`, width: `${(r - l) * s}px`, height: `${(b - t) * s}px`, fontSize: `${Math.round(s * TYPE[d.paper] * (d.hand ? 1.25 : 1))}px` });
  let html = '';
  if (d.paper === 'receipt') {
    html += `<div class="fn">${esc(d.head!.name)}</div><div class="fs">${esc(d.head!.sub)}</div><div class="rows">`;
    d.rows!.forEach(([n, v], i) => { html += `<div class="row${i === d.rows!.length - 1 ? ' tot' : ''}"><span>${esc(n)}</span><span>${esc(v)}</span></div>`; });
    html += `</div><div class="fs">${esc(d.body)}</div>`;
  } else {
    if (d.head) html += `<div class="lh" style="--c:${d.head.color}"><div class="mk">${esc(d.head.mark)}</div><div><div class="fn">${esc(d.head.name)}</div><div class="fs">${esc(d.head.sub)}</div></div></div>`;
    if (d.meta) html += `<div class="meta">${d.meta.map(esc).join('<br>')}</div>`;
    if (d.to) html += `<div class="to">${esc(d.to)}</div>`;
    if (d.title) html += `<div class="t">${esc(d.title)}</div>`;
    html += `<div class="b">${esc(d.body)}</div>`;
    if (d.sign) html += `<div class="sg">${esc(d.sign)}</div>`;
  }
  // On a ruled page the hand keeps to the lines (5 art px apart); it is fitted by size, not spacing.
  if (d.paper === 'note' && d.hand) el.style.lineHeight = `${5 * s}px`;
  el.innerHTML = html;
  return el;
}

/** Shrink the words until they fit their paper. */
function fitAll(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>('.doc')) {
    let px = parseFloat(el.style.fontSize);
    while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && px > 8) { px -= 1; el.style.fontSize = `${px}px`; }
  }
}

const initials = (name: string) => name.split(/[^\p{L}]+/u).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
function avatar(c: Chat) {
  const inner = c.sms ? c.name.replace(/[«»]/g, '')[0] : c.name === 'Неизвестный номер' ? '?' : initials(c.name);
  return `<span class="av" style="background:${c.color}">${esc(inner)}</span>`;
}
const ext = (name: string) => name.split('.').pop() ?? '';
const winTitle = (w: Win) => (w.kind === 'mail' ? 'Почта' : w.kind === 'view' ? w.file!.name : w.folder ?? 'Проводник');
const winIcon = (w: Win) => (w.kind === 'mail' ? SVG.mail(16) : w.kind === 'view' ? SVG.file(ext(w.file!.name), 14) : SVG.folder(16));
function btn(icon: string, run: () => void) {
  const b = document.createElement('button');
  b.className = 'ib';
  b.innerHTML = icon;
  b.addEventListener('click', (e) => { e.stopPropagation(); run(); });
  return b;
}
function div(cls: string, html = '') { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; return d; }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
