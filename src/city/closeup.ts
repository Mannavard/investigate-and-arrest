/**
 * The close-up: what the detective looks at with his own eyes. The victim's desk with everything
 * left lying on it (pick a thing up to read it), the laptop with its own desktop, mail and files,
 * the phone with its messenger, and the evidence at the scene.
 * Art from Pixellab (lab/city/closeup/*.png, one style: docs/closeup-art.md); the words on the
 * papers and the screens are laid over it by code, since they differ case to case.
 * Esc steps back (a paper → the desk → away). Nothing about the case lives here: devices.ts says
 * what lies where, caseui.ts what reaches the board (`seen`).
 */
import { addCss, div, esc } from './ui/dom';

import { pixelText } from './font';
import { faceCanvas } from '../render/faceGen';
import { TOUCH } from './touch';
import { mouseCanvas, wordCanvas } from './keyhints';
import type { Mobile } from './order';
import { SIZE, SURFACES, footprint, isEnvelope, type Bill, type Chat, type Doc, type Ev, type IdCard, type Item, type Mail, type Pc, type PcFile, type ItemArt, type Receipt, type Spot, type Things, type WCard } from './devices';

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

/** A latent print on a close-up picture (art px), as the scanner shows it. */
export interface ScanMark {
  x: number; y: number; zi: number; rot: number; sq: number; fw: number; sprite: string; cutA: number; cut: number;
  look: 'whorl' | 'glove'; lifted: boolean; label: string; prog: number;
}
/**
 * The fingerprint scanner, lent by the case: in hand or not, the prints on a picture (null: nothing to
 * scan there, no button), and what a print held long enough under it becomes.
 */
export interface Scanner { readonly on: boolean; toggle(): void; marks(view: string): ScanMark[] | null; lift(m: ScanMark): void }

/** A thing or a spot looked at closely, and what the eye makes of it. */
export interface ThingShot { art: 'knife' | 'knifeblock' | 'blockfull' | 'statue' | 'hammer' | 'bottle' | 'cord' | 'cups' | 'washed' | 'print' | 'door' | 'casing' | 'button' | 'slider' | 'lace' | 'blade' | 'pistol'
  // Out in the street (street.ts), a burglary (loot.ts).
  | 'casings' | 'tracks' | 'glass'
  // A body that was moved (moved.ts).
  | 'runners' | 'tag' | 'runner' | 'runnernick'
  // One hidden (hidden.ts): the floor that was washed.
  | 'stain'
  // Laid out as a suicide (staged.ts).
  | 'doorshut' | 'keys' | 'mug' | 'mug-r'
  | 'doorbroken' | 'drawer' | 'dust' | 'gearbox' | 'camera' | 'tablet' | 'speaker' | 'watch' | 'ring' | 'snap-watch' | 'snap-ring'; name: string; text: string; /** What it lies on, if not on what its like does. */ on?: 'floor' | 'table'; /** Written on the laundry's tag. */ mark?: string }

/** The stage of every close-up, in art px. */
const W = 256, H = 192;
/** What each thing is laid on; null — a whole picture of its own. */
const UNDER: Record<ThingShot['art'], 'floor' | 'table' | null> = {
  knifeblock: null, blockfull: null, knife: 'floor', statue: 'floor', hammer: 'floor', bottle: 'floor', cord: 'floor', casing: 'floor', button: 'floor', slider: 'floor', lace: 'floor',
  cups: 'table', blade: 'table', pistol: 'table', washed: null, print: null, door: null,
  casings: null, tracks: null, glass: null, runners: null, tag: null, runner: null, runnernick: null, stain: null,
  doorshut: null, keys: 'table', mug: 'table', 'mug-r': 'table',
  doorbroken: null, drawer: null, dust: null, 'snap-watch': null, 'snap-ring': null, gearbox: 'table', camera: 'table', tablet: 'table', speaker: 'table', watch: 'table', ring: 'table',
};
/** The furniture drawn empty for a home: what hangs and stands there is laid on it (home.ts). */
const BARE = new Set(['wardrobe', 'coats', 'basin']);
/** Where the picture is on a print and in a frame, in its own px. */
const WINDOW: Partial<Record<ItemArt, [number, number, number, number]>> = { photo: [4, 5, 35, 38], keepsake: [9, 9, 35, 45] };
/** Where the words go on each paper, in its own px (left, top, right, bottom). */
const AREA: Record<Doc['paper'], [number, number, number, number]> = {
  a4: [6, 6, 57, 85], a4stamp: [6, 6, 57, 60], note: [8, 3, 28, 51], sticky: [2, 2, 14, 13], receipt: [3, 5, 19, 66],
};
/** Opened, and on the board: the same papers in a finer hand (`sheet-*`), what of them the words take, a ruled line's step, the type. */
const SHEET: Partial<Record<Doc['paper'], { art: string; area: [number, number, number, number]; type: number; step?: number }>> = {
  note: { art: 'sheet-note', area: [14, 12, 101, 165], type: 4.6, step: 9 },
  sticky: { art: 'sheet-sticky', area: [10, 21, 98, 92], type: 11 },
};
/** Base type size per paper, in px per art px of scale. */
const TYPE: Record<Doc['paper'], number> = { a4: 1.55, a4stamp: 1.55, note: 1.5, sticky: 1.6, receipt: 1.05 };
/** The phone's, the laptop's and the monitor's screens, in their own px. */
const PHONE_SCREEN: [number, number, number, number] = [5, 5, 81, 177];
const LAPTOP_SCREEN: [number, number, number, number] = [30, 30, 219, 149];
const MONITOR_SCREEN: [number, number, number, number] = [41, 22, 212, 117];
/** In the open wallet: the ID's corner in the side pocket, and the main pocket (art px). */
const ID_CORNER: [number, number, number, number] = [44, 66, 103, 90];
const CASH: [number, number, number, number] = [62, 42, 190, 66];
/** On the ID card (its own px): the photo box, and where the lines go. */
const ID_PHOTO: [number, number, number, number] = [7, 17, 41, 60];
const ID_TEXT: [number, number, number, number] = [46, 5, 124, 70];
/** The wallet's right pocket: the three cards' visible edges, top to bottom (bank, shop, gym or library). */
const SLOTS: [number, number, number, number][] = [[134, 66, 200, 79], [135, 80, 200, 91], [136, 92, 202, 104]];

type View =
  | { k: 'spot'; i: number }
  /** In a home looked through: a piece of its furniture, or what was in a box or a pocket. */
  | { k: 'home'; base: string; name: string; items: Item[]; flip?: boolean; bare: string; said: string; /** What the case makes of the thing just picked up. */ more?: string; /** The lid is off. */ off?: boolean }
  | { k: 'snap'; item: Item }
  | { k: 'doc'; doc: Doc; name: string }
  | { k: 'wallet'; card: boolean; c?: number | null }
  | { k: 'phone'; app: 'home' | 'chats' | 'calls' | 'photos'; chat: number | null; photo: number | null; /** Not the victim's: one of the gang's (order.ts). */ of?: Mobile }
  | { k: 'pc' }
  | { k: 'torn'; item: Item }
  | { k: 'thing'; i: number };

const CSS = `
#closeup { position: fixed; inset: 0; z-index: 31; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: rgba(4,4,10,0.95); font: 13px/1.45 'Segoe UI', system-ui, sans-serif; }
#closeup[hidden] { display: none; }
#closeup .stage { position: relative; box-shadow: 0 10px 40px rgba(0,0,0,0.6); }
#closeup .stage.framed { box-shadow: 0 0 0 1px #2a2838, 0 10px 40px rgba(0,0,0,0.6); }
#closeup canvas { display: block; image-rendering: pixelated; }
#closeup .bar { display: flex; align-items: center; gap: 10px; color: #e8e6ef; background: rgba(12,12,20,0.96); border: 1px solid #2a2838; padding: 4px 6px; }
#closeup .bar .nm { padding: 0 6px; min-width: 6em; }
#closeup .cap { max-width: 760px; color: #e8e6ef; text-align: center; padding: 0 16px; }
#closeup .tip { position: absolute; pointer-events: none; transform: translate(-50%, -130%); background: rgba(10,10,18,0.92); color: #f2efe6; padding: 2px 8px; border: 1px solid #3a3850; white-space: nowrap; font-size: 12px; }
#closeup .tip[hidden] { display: none; }
#closeup .tl { position: absolute; left: -46px; top: -46px; z-index: 2; width: 92px; height: 92px; padding: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer;
  background: radial-gradient(circle at 40% 35%, #3a3048, #1a1424 70%); border: 4px solid #c8a060; box-shadow: 0 0 0 3px #0a0812, inset 0 0 0 3px #5e4a26, 0 8px 22px rgba(0,0,0,0.7); transition: box-shadow .15s; }
#closeup .tl:hover { box-shadow: 0 0 0 3px #0a0812, inset 0 0 0 3px #5e4a26, 0 0 26px rgba(236,200,136,0.55), 0 8px 22px rgba(0,0,0,0.7); }
#closeup .tl:hover .f { fill: #ffe7a8; }
#closeup .tl svg { display: block; shape-rendering: crispEdges; }
#closeup .tl.free { position: fixed; left: 24px; top: 24px; }
.lmbh { position: fixed; left: 18px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 14px; pointer-events: none; opacity: 0; transition: opacity .3s ease; z-index: 36; }
.lmbh.on { opacity: 1; }
.lmbh canvas { image-rendering: pixelated; display: block; }
.lmbh .say { color: #fff1cf; font: 600 18px/1.2 'IBM Plex Mono', monospace; letter-spacing: 1px; white-space: nowrap; background: rgba(10,9,22,.78); padding: 5px 12px 5px 10px; border-left: 3px solid #ffc848; text-shadow: 0 1px 0 #000; }
.lmbh .word { margin-right: -4px; }
#closeup .cap.look { min-height: 3em; font-size: 16px; }
#closeup .snap { position: absolute; overflow: hidden; background: #2a2440; }
#closeup .snap canvas { position: absolute; }
#closeup .cnt { color: #8a86a0; font-size: 12px; }
#closeup .ib { font: inherit; color: #e8e6ef; background: transparent; border: 1px solid #3a3850; width: 30px; height: 26px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
#closeup .ib:hover { background: #24223a; }
#closeup .ib svg { display: block; }

/* ---- the torn paper ---- */
#closeup .stage.torn .tl { z-index: 6; }
#closeup .stage.torn { background: radial-gradient(ellipse at 50% 45%, #2b2334, #15111c 78%); }
#closeup .tframe { position: absolute; background: rgba(6,5,12,0.45); box-shadow: inset 0 2px 10px rgba(0,0,0,0.6); }
#closeup .tframe canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.12; filter: grayscale(1); image-rendering: pixelated; }
#closeup .tframe::after { content: ''; position: absolute; inset: -4px; border: 2px dashed rgba(200,160,96,0.6); pointer-events: none; }
#closeup .tframe .tc { position: absolute; width: 26px; height: 26px; border: 0 solid #e0b870; filter: drop-shadow(0 1px 0 #000); }
#closeup .tframe .tc.nw { left: -10px; top: -10px; border-left-width: 5px; border-top-width: 5px; }
#closeup .tframe .tc.ne { right: -10px; top: -10px; border-right-width: 5px; border-top-width: 5px; }
#closeup .tframe .tc.sw { left: -10px; bottom: -10px; border-left-width: 5px; border-bottom-width: 5px; }
#closeup .tframe .tc.se { right: -10px; bottom: -10px; border-right-width: 5px; border-bottom-width: 5px; }
#closeup .tframe .tslot { position: absolute; inset: 0; background: rgba(255,210,130,0.4); opacity: 0; transition: opacity .12s; }
#closeup .tframe .tslot.on { opacity: 1; }
#closeup .tframe.done { background: none; box-shadow: none; }
#closeup .tframe.done::after, #closeup .tframe.done canvas, #closeup .tframe.done .tc { display: none; }
#closeup .tscrap { position: absolute; left: 0; top: 0; z-index: 2; filter: drop-shadow(0 3px 2px rgba(0,0,0,0.6)); pointer-events: none; }
#closeup .tscrap canvas { display: block; cursor: grab; image-rendering: pixelated; pointer-events: auto; }
#closeup .tscrap.held { z-index: 4; filter: drop-shadow(0 12px 8px rgba(0,0,0,0.5)); }
#closeup .tscrap.held canvas { cursor: grabbing; }
#closeup .tscrap.ok { z-index: 1; filter: drop-shadow(0 1px 0 rgba(0,0,0,0.3)); }
#closeup .tscrap.ok canvas { cursor: default; }
#closeup .tornh { display: flex; gap: 48px; margin-top: 18px; pointer-events: none; min-height: 75px; align-items: center; }
#closeup .tornh .trow { display: flex; align-items: center; gap: 14px; transition: opacity .5s; }
#closeup .tornh { transition: opacity .6s; }
#closeup .tornh.fade { opacity: 0; }
#closeup .tornh.gone { visibility: hidden; }
#closeup .tornh canvas { image-rendering: pixelated; display: block; }
#closeup .tornh .say { color: #fff1cf; font: 600 18px/1.2 'IBM Plex Mono', monospace; letter-spacing: 1px; white-space: nowrap; background: rgba(10,9,22,.78); padding: 5px 12px 5px 10px; border-left: 3px solid #ffc848; text-shadow: 0 1px 0 #000; }
#closeup .tornh .word { margin-right: -4px; }

/* ---- papers ---- */
:is(#closeup, .pdoc) .doc { position: absolute; overflow: hidden; color: #17171d; mix-blend-mode: multiply; display: flex; flex-direction: column; }
:is(#closeup, .pdoc) .doc.hand { font-family: 'Ink Free', 'Segoe Print', 'Bradley Hand', cursive; color: #1b2a6b; line-height: 1.45; }
:is(#closeup, .pdoc) .doc.caps .b { text-transform: uppercase; letter-spacing: 0.05em; font-family: 'Segoe UI', Arial, sans-serif; font-weight: 600; color: #222; }
:is(#closeup, .pdoc) .doc .lh { display: flex; align-items: center; gap: 0.6em; padding-bottom: 0.5em; border-bottom: 2px solid var(--c); margin-bottom: 0.9em; }
:is(#closeup, .pdoc) .doc .mk { background: var(--c); color: #fff; font-weight: 700; min-width: 2.1em; height: 2.1em; display: flex; align-items: center; justify-content: center; font-size: 0.95em; letter-spacing: -0.02em; flex: none; }
:is(#closeup, .pdoc) .doc .fn { font-weight: 700; font-size: 1.05em; line-height: 1.2; }
:is(#closeup, .pdoc) .doc .fs { font-size: 0.72em; color: #555; }
:is(#closeup, .pdoc) .doc .meta { align-self: flex-end; text-align: right; font-size: 0.78em; color: #444; margin-bottom: 0.8em; }
:is(#closeup, .pdoc) .doc .to { font-size: 0.85em; margin-bottom: 0.8em; }
:is(#closeup, .pdoc) .doc .t { font-weight: 700; text-align: center; letter-spacing: 0.08em; text-transform: uppercase; margin: 0.4em 0 0.9em; }
:is(#closeup, .pdoc) .doc.hand .t { text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 1.15em; margin: 0; }
:is(#closeup, .pdoc) .doc.hand .sg { margin-top: 0; }
:is(#closeup, .pdoc) .doc .b { white-space: pre-wrap; }
:is(#closeup, .pdoc) .doc.formal .b { font-family: Georgia, 'Times New Roman', serif; }
:is(#closeup, .pdoc) .doc .sg { margin-top: 1.2em; text-align: right; }
:is(#closeup, .pdoc) .doc.rc { font-family: Consolas, 'Courier New', monospace; text-align: center; }
:is(#closeup, .pdoc) .doc.rc .rows { width: 100%; margin: 0.6em 0; border-top: 1px dashed #555; border-bottom: 1px dashed #555; padding: 0.3em 0; }
:is(#closeup, .pdoc) .doc.rc .row { display: flex; justify-content: space-between; text-align: left; gap: 0.5em; }
:is(#closeup, .pdoc) .doc.rc .row.tot { font-weight: 700; border-top: 1px dashed #555; margin-top: 0.3em; padding-top: 0.3em; }

/* ---- a till receipt on thermal paper ---- */
:is(#closeup, .pdoc) .rcp { width: 330px; background: #f4f2ec; color: #26262a; font: 14px/1.35 Consolas, 'Courier New', monospace; padding: 22px 20px 26px; box-shadow: 0 14px 40px rgba(0,0,0,0.65);
  clip-path: polygon(0 6px, 4% 0, 8% 6px, 12% 0, 16% 6px, 20% 0, 24% 6px, 28% 0, 32% 6px, 36% 0, 40% 6px, 44% 0, 48% 6px, 52% 0, 56% 6px, 60% 0, 64% 6px, 68% 0, 72% 6px, 76% 0, 80% 6px, 84% 0, 88% 6px, 92% 0, 96% 6px, 100% 0, 100% calc(100% - 6px), 96% 100%, 92% calc(100% - 6px), 88% 100%, 84% calc(100% - 6px), 80% 100%, 76% calc(100% - 6px), 72% 100%, 68% calc(100% - 6px), 64% 100%, 60% calc(100% - 6px), 56% 100%, 52% calc(100% - 6px), 48% 100%, 44% calc(100% - 6px), 40% 100%, 36% calc(100% - 6px), 32% 100%, 28% calc(100% - 6px), 24% 100%, 20% calc(100% - 6px), 16% 100%, 12% calc(100% - 6px), 8% 100%, 4% calc(100% - 6px), 0 100%);
  background-image: linear-gradient(90deg, rgba(0,0,0,0.025), transparent 20%, transparent 80%, rgba(0,0,0,0.03)); transform: rotate(-0.6deg); }
:is(#closeup, .pdoc) .rcp .c { text-align: center; }
:is(#closeup, .pdoc) .rcp .big { font-weight: 700; font-size: 17px; letter-spacing: 0.04em; }
:is(#closeup, .pdoc) .rcp .sm { font-size: 12px; color: #55555c; }
:is(#closeup, .pdoc) .rcp hr { border: none; border-top: 1px dashed #77777c; margin: 8px 0; }
:is(#closeup, .pdoc) .rcp .r { display: flex; justify-content: space-between; gap: 8px; }
:is(#closeup, .pdoc) .rcp .q { padding-left: 2ch; color: #55555c; }
:is(#closeup, .pdoc) .rcp .tot { font-weight: 700; font-size: 18px; margin: 2px 0; }
:is(#closeup, .pdoc) .rcp .bc { display: flex; justify-content: center; height: 44px; margin-top: 10px; }
:is(#closeup, .pdoc) .rcp .bc i { display: block; background: #26262a; }
/* ---- a utility bill ---- */
:is(#closeup, .pdoc) .bil { width: 600px; background: #f7f6f1; color: #1f2226; font: 13px/1.4 'Segoe UI', Arial, sans-serif; padding: 26px 30px 0; box-shadow: 0 14px 40px rgba(0,0,0,0.65); position: relative; }
:is(#closeup, .pdoc) .bil .top { display: flex; align-items: center; gap: 12px; border-bottom: 3px solid var(--c); padding-bottom: 10px; }
:is(#closeup, .pdoc) .bil .lg { width: 42px; height: 42px; background: var(--c); color: #fff; font-weight: 800; display: flex; align-items: center; justify-content: center; font-size: 18px; border-radius: 50%; }
:is(#closeup, .pdoc) .bil .fn { font-weight: 700; font-size: 18px; }
:is(#closeup, .pdoc) .bil .fs { font-size: 11px; color: #666; }
:is(#closeup, .pdoc) .bil .meta { margin-left: auto; text-align: right; font-size: 12px; }
:is(#closeup, .pdoc) .bil .who { display: flex; justify-content: space-between; margin: 14px 0 6px; }
:is(#closeup, .pdoc) .bil h2 { font-size: 15px; margin: 12px 0 6px; letter-spacing: 0.06em; }
:is(#closeup, .pdoc) .bil table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
:is(#closeup, .pdoc) .bil th { text-align: left; font-weight: 600; background: #e6e4dc; padding: 4px 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
:is(#closeup, .pdoc) .bil td { padding: 5px 6px; border-bottom: 1px solid #dcdad2; }
:is(#closeup, .pdoc) .bil td.n, :is(#closeup, .pdoc) .bil th.n { text-align: right; }
:is(#closeup, .pdoc) .bil .sum { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; margin: 10px 0 14px; }
:is(#closeup, .pdoc) .bil .sum .due { font-size: 17px; font-weight: 700; }
:is(#closeup, .pdoc) .bil .debt { color: #a3202a; font-weight: 600; }
:is(#closeup, .pdoc) .bil .warn { position: absolute; left: 60px; bottom: 82px; border: 3px solid #b02a30; color: #b02a30; font-weight: 800; padding: 4px 12px; transform: rotate(-8deg); letter-spacing: 0.08em; opacity: 0.85; font-size: 15px; text-align: center; line-height: 1.2; }
:is(#closeup, .pdoc) .bil .slip { border-top: 2px dashed #9a988f; margin: 0 -30px; padding: 12px 30px 18px; display: flex; justify-content: space-between; font-size: 12px; background: #efede6; }
/* ---- a card out of the wallet ---- */
#closeup .wc { position: absolute; border-radius: 16px; box-shadow: 0 18px 40px rgba(0,0,0,0.7); overflow: hidden; font-family: 'Segoe UI', Arial, sans-serif; padding: 24px 28px; box-sizing: border-box; display: flex; flex-direction: column; }
#closeup .wc .nm { font-weight: 700; font-size: 22px; letter-spacing: 0.02em; }
#closeup .wc .sb { font-size: 13px; opacity: 0.75; }
#closeup .wc .chip { width: 52px; height: 40px; border-radius: 7px; background: linear-gradient(135deg, #e8cf8a, #b8944a); margin: 22px 0 14px; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.25); }
#closeup .wc .no { font: 600 25px/1 Consolas, monospace; letter-spacing: 0.08em; margin-top: auto; }
#closeup .wc .hl { display: flex; justify-content: space-between; margin-top: 12px; font-size: 14px; letter-spacing: 0.08em; }
#closeup .wc .bc { margin-top: auto; height: 54px; background: #fff; border-radius: 4px; display: flex; justify-content: center; align-items: center; padding: 6px; }
#closeup .wc .bc i { display: block; height: 100%; background: #111; }

/* ---- phone ---- */
#closeup .ph { position: absolute; overflow: hidden; background: #0e0f13; color: #eceef3; display: flex; flex-direction: column; font: 14px/1.35 'Segoe UI', system-ui, sans-serif; }
#closeup .ph .sb { display: flex; justify-content: space-between; align-items: center; padding: 6px 18px 4px; font-size: 12px; font-weight: 600; flex: none; }
#closeup .ph .sb .r { display: flex; gap: 5px; align-items: center; }
#closeup .ph .hd { padding: 6px 16px 10px; font-size: 22px; font-weight: 700; flex: none; }
#closeup .ph .nil { flex: 1; display: flex; align-items: center; justify-content: center; color: #7c808c; font-size: 15px; }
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
#closeup .ph .hd .bk { color: #3d7bf5; font-size: 26px; font-weight: 400; cursor: pointer; padding-right: 8px; }
#closeup .ph .nav { display: flex; justify-content: space-around; align-items: center; height: 34px; flex: none; color: #c9ccd4; }
#closeup .ph .nav span { width: 60px; height: 30px; display: flex; align-items: center; justify-content: center; cursor: pointer; border-radius: 15px; }
#closeup .ph .nav span:hover { background: rgba(255,255,255,0.08); }
#closeup .ph .home { width: 120px; height: 4px; border-radius: 2px; background: #d8dae0; align-self: center; margin: 6px 0; opacity: 0.8; flex: none; }

/* ---- the ID ---- */
#closeup .idc { position: absolute; box-shadow: 0 18px 40px rgba(0,0,0,0.7); }
#closeup .idc canvas { image-rendering: pixelated; }
#closeup .idt { position: absolute; color: #1d2a44; font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.15; display: flex; flex-direction: column; gap: 0.35em; }
#closeup .idt .h { font-weight: 700; letter-spacing: 0.12em; font-size: 0.95em; color: #2c4c86; margin-bottom: 0.2em; }
#closeup .idt .f { font-weight: 600; font-size: 1.05em; }
#closeup .idt .f span { display: block; font-weight: 400; font-size: 0.62em; color: #5a6a86; letter-spacing: 0.04em; text-transform: uppercase; }
#closeup .idt .r { display: flex; gap: 1.4em; }
#closeup .idt .no { margin-top: auto; font-family: Consolas, monospace; font-size: 0.85em; color: #3a4a66; }

/* ---- phone: lock, home, calls, photos ---- */
#closeup .ph .lk { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 18px 12px 10px; gap: 8px; background: radial-gradient(120% 70% at 50% 0%, #2a3554 0%, #0e0f13 70%); }
#closeup .ph .lk .clk { font-size: 64px; font-weight: 300; line-height: 1; }
#closeup .ph .lk .dt { font-size: 14px; opacity: 0.8; margin-bottom: 10px; }
#closeup .ph .lk .nt { align-self: stretch; background: rgba(255,255,255,0.1); border-radius: 14px; padding: 8px 12px; }
#closeup .ph .lk .nt .a { font-size: 11px; opacity: 0.6; }
#closeup .ph .lk .nt .n { font-weight: 600; font-size: 13px; }
#closeup .ph .lk .nt .p { font-size: 13px; opacity: 0.9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#closeup .ph .lk .fp { margin-top: auto; display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: pointer; font-size: 12px; opacity: 0.85; }
#closeup .ph .lk .fp:hover { opacity: 1; }
#closeup .ph .wall { flex: 1; background: radial-gradient(90% 60% at 30% 20%, #3b4f7c 0%, #1c2033 55%, #0e0f13 100%); }
#closeup .ph .wid { position: absolute; left: 0; right: 0; top: 46px; text-align: center; }
#closeup .ph .wid .c { font-size: 58px; font-weight: 200; line-height: 1; }
#closeup .ph .wid .d { font-size: 13px; opacity: 0.75; }
#closeup .ph .apps { position: absolute; left: 0; right: 0; top: 170px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 0; padding: 0 10px; }
#closeup .ph .apps .ap { display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 11px; cursor: pointer; }
#closeup .ph .apps .ic { position: relative; width: 54px; height: 54px; border-radius: 14px; display: flex; align-items: center; justify-content: center; }
#closeup .ph .apps .ic b { position: absolute; top: -5px; right: -5px; min-width: 20px; height: 20px; border-radius: 10px; background: #ff3b30; color: #fff; font-size: 12px; display: flex; align-items: center; justify-content: center; padding: 0 5px; box-sizing: border-box; }
#closeup .ph .cl { display: flex; gap: 10px; align-items: center; padding: 8px 14px; border-bottom: 1px solid #1c1e25; }
#closeup .ph .cl .ar { width: 18px; color: #8d919c; font-size: 15px; text-align: center; }
#closeup .ph .cl .mid { flex: 1; min-width: 0; }
#closeup .ph .cl .n { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#closeup .ph .cl .ms { color: #ff453a; }
#closeup .ph .cl .pv { color: #8d919c; font-size: 12px; }
#closeup .ph .cl .tm { color: #7c808c; font-size: 12px; }
#closeup .ph .ph3 { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; overflow: auto; align-content: start; }
#closeup .ph .ph3 img, #closeup .ph .pbig img { width: 100%; image-rendering: pixelated; display: block; cursor: pointer; }
#closeup .ph .pbig { flex: 1; display: flex; align-items: center; background: #000; }

/* ---- «Груша» (the laptop) and «Форточка» (the PC) ---- */
#closeup .os .area { position: absolute; left: 0; right: 0; }
#closeup .os.gr { background: radial-gradient(110% 90% at 20% 0%, #6b5a8c 0%, #34365e 40%, #141626 100%); font-family: 'Segoe UI', system-ui, sans-serif; }
#closeup .os.gr .lock { justify-content: flex-start; padding-top: 40px; background: rgba(10,10,25,0.25); }
#closeup .os.gr .lock .lg { opacity: 0.9; margin-bottom: 4px; }
#closeup .os.gr .lock .clk { font-size: 72px; font-weight: 600; letter-spacing: -0.02em; }
#closeup .os.gr .lock .dt { margin-bottom: auto; }
#closeup .os.gr .lock .av { margin-top: 30px; }
#closeup .os.gr .lock input { border-radius: 14px 0 0 14px; background: rgba(255,255,255,0.18); border-color: rgba(255,255,255,0.25); }
#closeup .os.gr .lock button { border-radius: 0 14px 14px 0; border-color: rgba(255,255,255,0.25); }
#closeup .os.gr .lock .err { min-height: 3.6em; }
#closeup .os .mb { position: absolute; left: 0; right: 0; top: 0; height: 26px; background: rgba(20,18,34,0.55); backdrop-filter: blur(8px); display: flex; align-items: center; gap: 16px; padding: 0 14px; font-size: 13px; }
#closeup .os .mb .lg { display: flex; }
#closeup .os .mb .r { margin-left: auto; display: flex; gap: 14px; align-items: center; }
#closeup .os .dock { position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%); display: flex; gap: 10px; padding: 8px 12px 10px; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.22); border-radius: 18px; backdrop-filter: blur(10px); }
#closeup .os .dock .di { position: relative; cursor: pointer; display: flex; flex-direction: column; align-items: center; }
#closeup .os .dock .ic { width: 46px; height: 46px; border-radius: 11px; background: rgba(255,255,255,0.9); display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.35); transition: transform 0.12s; }
#closeup .os .dock .di:hover .ic { transform: translateY(-4px) scale(1.06); }
#closeup .os .dock .di.on::after { content: ''; position: absolute; bottom: -7px; width: 4px; height: 4px; border-radius: 50%; background: #fff; }
#closeup .os .dock .tip2 { position: absolute; bottom: 58px; background: rgba(30,30,40,0.9); padding: 2px 8px; border-radius: 6px; white-space: nowrap; display: none; font-size: 12px; }
#closeup .os .dock .di:hover .tip2 { display: block; }
#closeup .os.gr .win { border-radius: 10px; overflow: hidden; border-color: rgba(0,0,0,0.35); }
#closeup .os.gr .tt { justify-content: center; position: relative; background: #ececf0; padding: 0; }
#closeup .os.gr .win.blur .tt { background: #f4f4f6; color: #999; }
#closeup .os.gr .tt .pill { position: absolute; left: 8px; top: 6px; display: flex; height: 16px; border-radius: 8px; background: #d5d6dc; overflow: hidden; }
#closeup .os.gr .tt .pill > span { width: 22px; height: 16px; display: flex; align-items: center; justify-content: center; font-size: 12px; line-height: 1; color: #555; margin: 0; }
#closeup .os.gr .tt .pill > span + span { border-left: 1px solid #c2c3ca; }
#closeup .os.gr .tt .pill svg { width: 8px; height: 8px; }
#closeup .os.gr .tt .pill .x:hover { background: #8c2f3c; color: #fff; }
#closeup .os.gr .tt .ti { font-weight: 600; font-size: 12px; }
#closeup .os.fw { background: radial-gradient(120% 90% at 70% 10%, #2f5a7a 0%, #173048 45%, #0a1322 100%); }

/* ---- the browser ---- */
#closeup .os .web { flex: 1; display: flex; flex-direction: column; min-width: 0; background: #eef0f4; }
#closeup .os .web .url { flex: none; margin: 6px 8px; background: #fff; border: 1px solid #d5d9e2; border-radius: 14px; padding: 3px 12px; color: #444; font-size: 12px; }
#closeup .os .web .lk { font-size: 10px; }
#closeup .os .pg2 { flex: 1; overflow: auto; }
#closeup .os .pg2 .brand { background: #1f2a44; color: #e8ecf5; padding: 6px 16px; font-size: 16px; letter-spacing: 0.05em; }
#closeup .os .pg2 .cov { display: flex; gap: 16px; align-items: flex-end; padding: 46px 20px 12px; background: linear-gradient(180deg, #4a6390 0%, #4a6390 45%, #fff 45%); }
#closeup .os .pg2 .pav { width: 96px; height: 96px; border-radius: 50%; border: 4px solid #fff; overflow: hidden; background: #2a2440; flex: none; }
#closeup .os .pg2 .pav canvas { width: 100%; height: 100%; image-rendering: pixelated; }
#closeup .os .pg2 .nm { font-size: 20px; font-weight: 700; color: #1e2026; }
#closeup .os .pg2 .ab { color: #555; font-size: 12px; }
#closeup .os .pg2 .cols { display: flex; gap: 12px; padding: 12px 20px 20px; align-items: flex-start; }
#closeup .os .pg2 .fr { width: 200px; flex: none; background: #fff; border-radius: 6px; padding: 10px 12px; }
#closeup .os .pg2 .fr .t { font-weight: 600; margin-bottom: 6px; }
#closeup .os .pg2 .fr .f { padding: 2px 0; color: #2f4f86; }
#closeup .os .pg2 .fr .none { color: #999; }
#closeup .os .pg2 .feed { flex: 1; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
#closeup .os .pg2 .post { background: #fff; border-radius: 6px; padding: 10px 12px; }
#closeup .os .pg2 .post .d { color: #777; font-size: 11px; margin-bottom: 4px; }
#closeup .os .pg2 .post img { width: 220px; image-rendering: pixelated; margin-top: 8px; display: block; }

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
  // Our own systems, nobody's logos: «Форточка» on the PC (a window with its small pane swung open),
  // «Груша» on the laptop (a pear with a leaf).
  start: '<svg width="18" height="18" viewBox="0 0 18 18"><rect x="2.5" y="2.5" width="13" height="13" fill="none" stroke="#6ea4e6" stroke-width="1.6"/><path d="M9 2.5v13M2.5 9h13" stroke="#6ea4e6" stroke-width="1.2"/><path d="M2.5 2.5L0.5 5.5v5L2.5 9z" fill="#6ea4e6"/></svg>',
  pear: (s = 14, c = 'currentColor') => `<svg width="${s}" height="${s}" viewBox="0 0 24 26"><path d="M12 7C9 7 8 10 8.6 12.4 6 14 5 17 6 20s4 4.6 6 4.6 5-1.6 6-4.6-0-6-2.6-7.6C16 10 15 7 12 7z" fill="${c}"/><path d="M12 7.2l.6-3.6" stroke="${c}" stroke-width="1.4"/><path d="M12.7 4.6c1.8-1.6 4-1.3 4.8-.2-2 1.4-3.6 1.3-4.8.2z" fill="${c}"/></svg>`,
  web: (s = 34) => `<svg width="${s}" height="${s}" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="#2f6fd8"/><path d="M2 17h30M17 2c-6 8-6 22 0 30M17 2c6 8 6 22 0 30" stroke="#cfe0ff" stroke-width="1.6" fill="none"/></svg>`,
  finger: '<svg width="46" height="46" viewBox="0 0 46 46"><circle cx="23" cy="23" r="22" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.35)"/><path d="M14 26c0-6 4-11 9-11s9 5 9 11M17 30c0-5 2-9 6-9s6 4 6 9M20 33c0-4 1-7 3-7s3 3 3 7M23 26v9" stroke="#e8ecf5" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
  bubble: '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M15 6c-6 0-10 3.6-10 8 0 2.6 1.4 4.8 3.6 6.2L8 25l4.6-2.6c.8.2 1.6.2 2.4.2 6 0 10-3.6 10-8s-4-8.6-10-8.6z" fill="#fff"/></svg>',
  handset: '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M9 6l4 4-2 3c1.4 2.8 3.2 4.6 6 6l3-2 4 4-3 3c-7 0-15-8-15-15z" fill="#fff"/></svg>',
  flower: '<svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="9" r="4.5" fill="#f9b233"/><circle cx="21" cy="15" r="4.5" fill="#e94b3c"/><circle cx="15" cy="21" r="4.5" fill="#6b4fbb"/><circle cx="9" cy="15" r="4.5" fill="#34a853"/></svg>',
  wifi: '<svg width="14" height="11" viewBox="0 0 14 11"><path d="M1 4a9 9 0 0112 0M3 6.5a6 6 0 018 0M5 9a3 3 0 014 0" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
  signal: '<svg width="16" height="10" viewBox="0 0 16 10"><rect x="0" y="7" width="3" height="3" fill="currentColor"/><rect x="4" y="5" width="3" height="5" fill="currentColor"/><rect x="8" y="3" width="3" height="7" fill="currentColor"/><rect x="12" y="0" width="3" height="10" fill="currentColor" opacity="0.35"/></svg>',
  batt: (p: number) => `<svg width="24" height="11" viewBox="0 0 24 11"><rect x="0.5" y="0.5" width="20" height="10" rx="2.5" stroke="currentColor" fill="none" opacity="0.6"/><rect x="2" y="2" width="${Math.max(1, (17 * p) / 100)}" height="7" rx="1.2" fill="${p < 20 ? '#ff453a' : 'currentColor'}"/><rect x="21.5" y="3.5" width="2" height="4" rx="1" fill="currentColor" opacity="0.6"/></svg>`,
};

interface Win { id: string; kind: 'files' | 'mail' | 'view' | 'web'; x: number; y: number; w: number; h: number; file?: PcFile; folder?: string; box?: Mail['box']; open?: Mail | null }

/** Where each scrap of a torn paper lies: offset, turn, whether it is in place. */
export type Scraps = [x: number, y: number, a: number, ok: number][];
/** What has been opened, unlocked and pieced together of the victim's things; items by [spot, item]. */
export interface CloseupSave {
  read: string[]; pc: boolean; tries: number; phone: boolean; lids: number[];
  solved: [number, number][]; tears: [number, number, [x: number, y: number, a: number, ok: number][]][];
}

export class Closeup {
  private el = document.createElement('div');
  private stack: View[] = [];
  private t: Things | null = null;
  private shots: ThingShot[] = [];
  private seen: (ev: Ev) => string | void = () => {};
  private now = '';
  private hover = -1;
  /** Chats opened at least once: the blue dot goes. */
  private read = new Set<string>();
  private pc = { open: false, tries: 0, wins: [] as Win[], z: [] as string[] };
  private phoneOpen = false;
  /** Spots whose lid is off (index in `t.spots`). */
  private lids = new Set<number>();
  /** Scraps of a torn paper where the player left them: offset and turn, and whether each is in place. */
  private tears = new WeakMap<Item, { x: number; y: number; a: number; ok: boolean }[]>();
  /** The victim's face, for the ID photo (set by the case). */
  face: HTMLCanvasElement | null = null;
  /** A sound for what the hands do (set by the game). */
  sfx: (n: 'ui-click' | 'paper') => void = () => {};
  /** The fingerprint scanner (set by the case). */
  scan: Scanner | null = null;
  /** Q on a picture that can be scanned: the scanner in hand or put away. */
  private uvToggle: (() => void) | null = null;

  constructor() {
    addCss(CSS);
    this.el.id = 'closeup';
    this.el.hidden = true;
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.back(); });
    document.body.append(this.el);
    addEventListener('resize', () => { if (this.open) this.render(); });
  }

  // ---- saves ----

  /** Null: nothing has been looked at yet. */
  save(): CloseupSave | null {
    const t = this.t;
    if (!t) return null;
    const solved: [number, number][] = [], tears: CloseupSave['tears'] = [];
    t.spots.forEach((sp, i) => sp.items.forEach((it, j) => {
      const st = this.tears.get(it);
      if (it.solved) solved.push([i, j]);
      else if (st) tears.push([i, j, st.map((q) => [Math.round(q.x), Math.round(q.y), q.a, q.ok ? 1 : 0])]);
    }));
    return { read: [...this.read], pc: this.pc.open, tries: this.pc.tries, phone: this.phoneOpen, lids: [...this.lids], solved, tears };
  }
  load(t: Things, s: CloseupSave) {
    this.t = t;
    this.read = new Set(s.read);
    this.pc = { open: s.pc, tries: s.tries, wins: [], z: [] };
    this.phoneOpen = s.phone;
    this.lids = new Set(s.lids);
    for (const [i, j] of s.solved) t.spots[i].items[j].solved = true;
    for (const [i, j, st] of s.tears) this.tears.set(t.spots[i].items[j], st.map(([x, y, a, ok]) => ({ x, y, a, ok: !!ok })));
  }

  /** The scraps of a home's torn paper, for its save (caseui.ts). */
  scraps(d: Item): Scraps | null { return this.tears.get(d)?.map((q) => [Math.round(q.x), Math.round(q.y), q.a, q.ok ? 1 : 0]) ?? null; }
  layScraps(d: Item, st: Scraps) { this.tears.set(d, st.map(([x, y, a, ok]) => ({ x, y, a, ok: !!ok }))); }

  get open() { return !this.el.hidden; }
  /** Open on a picture with prints to scan, the scanner not yet in hand: Q is worth showing. */
  get scannable() { return this.open && !!this.uvToggle && !this.scan?.on; }

  /** A piece of the victim's furniture and what lies on it (`i` — in `t.spots`). `now` — the clock on the screens. */
  spot(t: Things, i: number, now: string, seen: (ev: Ev) => void) { this.start(t, now, seen, { k: 'spot', i }); }
  /** A piece of furniture in a home he was let into (home.ts). */
  home(s: Pick<Spot, 'surf' | 'name' | 'items' | 'flip'> & { bare: string }, seen: (ev: Ev) => string | void, t: Things | null = null, now = this.now) {
    this.start(t, now, seen, { k: 'home', base: BARE.has(s.surf) ? `${s.surf}-bare` : s.surf, name: s.name, items: s.items, flip: s.flip, bare: s.bare, said: '' });
  }
  /** The phone of one who is held: his calls. */
  phone(of: Mobile, now: string, seen: (ev: Ev) => void) { this.start(null, now, seen, { k: 'phone', app: 'calls', chat: null, photo: null, of }); seen(of.ev); }
  /** The bank's statement of her account, as the department got it. */
  statement(bk: Things['bank'], holder: string) {
    this.start(this.t, this.now, () => {}, { k: 'doc', name: `Выписка · ${bk.name}`, doc: { paper: 'a4', body: '', st: { ...bk, holder } } });
  }
  /** A paper taken up from the board. */
  paper(doc: Doc, name: string) { this.start(this.t, this.now, () => {}, { k: 'doc', name, doc }); }
  /** Things at the scene, one after another (E goes on). */
  look(shots: ThingShot[]) { this.shots = shots; this.start(null, this.now, () => {}, { k: 'thing', i: 0 }); }

  private start(t: Things | null, now: string, seen: (ev: Ev) => string | void, v: View) {
    // Another case: its own laptop, locked again, and its own unread chats.
    if (t && t !== this.t) { this.t = t; this.pc = { open: false, tries: 0, wins: [], z: [] }; this.read.clear(); this.phoneOpen = false; this.lids.clear(); }
    this.now = now;
    this.seen = seen;
    this.stack = [v];
    this.hover = -1;
    this.el.hidden = false;
    this.sfx('ui-click');
    document.body.classList.add('closeup-open');
    const wait = Object.values(IMG).filter((im) => !im.complete);
    if (wait.length) Promise.all(wait.map((im) => im.decode().catch(() => {}))).then(() => { if (this.open) this.render(); });
    this.render();
  }

  close() {
    if (this.open) this.sfx('ui-click');
    this.el.hidden = true;
    mouseHint(null, false);
    this.stack = [];
    document.body.classList.remove('closeup-open');
  }

  private go(v: View) { this.sfx(v.k === 'doc' ? 'paper' : 'ui-click'); this.stack.push(v); this.hover = -1; this.render(); }
  private back() {
    const v = this.top;
    this.sfx(v?.k === 'doc' ? 'paper' : 'ui-click');
    if (this.inner(v)) {
      if (v.k === 'wallet') { v.card = false; v.c = null; }
      else if (v.k === 'phone') { if (v.chat !== null) v.chat = null; else if (v.photo !== null) v.photo = null; else v.app = 'home'; }
      this.render();
      return;
    }
    this.stack.pop();
    if (!this.stack.length) this.close();
    else this.render();
  }
  private get top() { return this.stack[this.stack.length - 1]; }
  /** A view with a step back inside it: a chat, a photo, an app, the ID out of the wallet. */
  private inner(v: View | undefined) {
    return (v?.k === 'wallet' && (v.card || v.c != null)) || (v?.k === 'phone' && (v.chat !== null || v.photo !== null || v.app !== 'home'));
  }

  /** Keys while open. True: taken. */
  key(code: string): boolean {
    if (!this.open) return false;
    const v = this.top;
    const on = code === 'KeyE' || code === 'Space' || code === 'Enter';
    if (code === 'Escape') this.back();
    else if (code === 'KeyQ') this.uvToggle?.();
    else if (v.k === 'thing') {
      if ((on || code === 'ArrowRight' || code === 'KeyD') && v.i < this.shots.length - 1) { v.i++; this.render(); }
      else if (on) this.close();
      else if ((code === 'ArrowLeft' || code === 'KeyA') && v.i > 0) { v.i--; this.render(); }
    } else if ((v.k === 'doc' || v.k === 'home' || v.k === 'snap') && on) this.back();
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
    this.uvToggle = null;
    mouseHint(null, false);
    if (v.k === 'spot') this.drawSpot(v);
    else if (v.k === 'home') this.drawHome(v);
    else if (v.k === 'snap') this.drawSnap(v);
    else if (v.k === 'doc') this.drawDoc(v);
    else if (v.k === 'wallet') this.drawWallet(v);
    else if (v.k === 'phone') this.drawPhone(v);
    else if (v.k === 'pc') this.drawPc();
    else if (v.k === 'torn') this.drawTorn(v);
    else this.drawThing(v);
  }

  /** The way back, where the eye looks for it: a round brass button on the picture's top-left corner, half off it.
   *  It puts away what is on top — the ID back into the wallet, the wallet back onto the desk, the desk away. */
  private bar() {
    const tl = document.createElement('button');
    tl.className = 'tl';
    tl.innerHTML = pixelArrow(4);
    tl.setAttribute('aria-label', 'Назад');
    tl.addEventListener('click', () => this.back());
    const stage = this.el.querySelector('.stage');
    if (stage) stage.append(tl);
    else { tl.classList.add('free'); this.el.append(tl); }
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

  private drawSpot(v: Extract<View, { k: 'spot' }>) {
    const sp = this.t!.spots[v.i];
    const lid = SURFACES[sp.surf].lid;
    const s = this.scale(W, H);
    const { stage, cv, g } = this.canvas(W, H, s);
    const tip = div('tip');
    tip.hidden = true;
    stage.append(tip);
    const off = () => this.lids.has(v.i);
    // What can be seen: things inside the furniture only with its lid off.
    const shown = () => sp.items.filter((d) => !d.inside || off());
    const uv = this.uv(sp.surf, stage, cv, s, () => paint());
    /** -2: the lid under the cursor; -1: nothing; else the thing's index in shown(). */
    let hot = -1;
    const paint = () => {
      g.clearRect(0, 0, W, H);
      const base = IMG[off() ? `${sp.surf}-open` : sp.surf];
      if (sp.flip) { g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(base, 0, 0); g.restore(); } else g.drawImage(base, 0, 0);
      shown().forEach((d, i) => {
        const im = skin(d);
        // A paper between books, or a bag in the water, casts no shadow below it.
        if (sp.surf !== 'shelf' && !d.inside) { g.globalAlpha = 0.35; g.filter = 'brightness(0)'; g.drawImage(im, d.x + 2, d.y + 2); g.globalAlpha = 1; }
        g.filter = i === hot ? 'brightness(1.3)' : 'none';
        g.drawImage(im, d.x, d.y);
        g.filter = 'none';
      });
      if (hot === -2 && lid && !off()) {
        // The lid lights up as a thing does.
        g.save(); g.beginPath(); g.rect(lid[0], lid[1], lid[2] - lid[0], lid[3] - lid[1]); g.clip();
        g.filter = 'brightness(1.3)'; g.drawImage(IMG[sp.surf], 0, 0); g.restore();
      }
      uv.draw(g, sp.flip ? W : 0);
    };
    const at = (e: MouseEvent) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / s), Math.floor((e.clientY - r.top) / s)]; };
    const hit = (e: MouseEvent) => {
      const [x, y] = at(e);
      const items = shown();
      for (let i = items.length - 1; i >= 0; i--) {
        const d = items[i];
        const a = alphaFor(d);
        if (!a || x < d.x || y < d.y || x >= d.x + a.width || y >= d.y + a.height) continue;
        if (a.data[((y - d.y) * a.width + (x - d.x)) * 4 + 3] > 20) return i;
      }
      if (lid && x >= lid[0] && y >= lid[1] && x < lid[2] && y < lid[3]) return -2;
      return -1;
    };
    cv.addEventListener('mousemove', (e) => {
      // The scanner in hand: the hand holds it, not the things.
      if (uv.on()) { if (hot !== -1) hot = -1; tip.hidden = true; return; }
      const i = hit(e);
      cv.style.cursor = i !== -1 ? 'pointer' : 'default';
      if (i !== hot) { hot = i; paint(); }
      tip.hidden = i === -1;
      if (i !== -1) {
        const r = cv.getBoundingClientRect();
        tip.textContent = i === -2 ? (off() ? 'Вернуть крышку' : 'Крышка бачка') : shown()[i].name;
        tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
      }
    });
    cv.addEventListener('mouseleave', () => { hot = -1; tip.hidden = true; paint(); });
    cv.addEventListener('click', (e) => {
      if (uv.on()) return;
      const i = hit(e);
      if (i === -2) { if (off()) this.lids.delete(v.i); else this.lids.add(v.i); this.sfx('ui-click'); hot = -1; tip.hidden = true; paint(); return; }
      if (i >= 0) this.pick(shown()[i]);
    });
    paint();
    this.el.append(stage);
    this.bar();
  }

  /** A home's furniture: what lies there lights up under the cursor; a click says what it is, a second one opens it. */
  private drawHome(v: Extract<View, { k: 'home' }>) {
    const s = this.scale(W, H, 170);
    const { stage, cv, g } = this.canvas(W, H, s);
    const tip = div('tip'), cap = div('cap look'), flat = !/^(shelf|bin|washer|hamper|corner)/.test(v.base), lid = SURFACES[v.base as Spot['surf']]?.lid;
    // Under the lid only once it is off.
    const shown = () => v.items.filter((d) => !d.inside || v.off);
    tip.hidden = true;
    stage.append(tip);
    const words = () => { cap.textContent = v.said ? [v.said, v.more].filter(Boolean).join(' ') : v.off && v.items.some((d) => d.inside) ? 'В бачке что-то лежит.' : shown().length ? v.name : v.off ? 'Вода и поплавок. Больше ничего.' : v.bare; };
    words();
    let hot = -1;
    const paint = () => {
      g.clearRect(0, 0, W, H);
      if (v.flip) { g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(IMG[v.base], 0, 0); g.restore(); } else g.drawImage(IMG[lid && v.off ? `${v.base}-open` : v.base], 0, 0);
      if (hot === -2 && lid && !v.off) { g.save(); g.beginPath(); g.rect(lid[0], lid[1], lid[2] - lid[0], lid[3] - lid[1]); g.clip(); g.filter = 'brightness(1.3)'; g.drawImage(IMG[v.base], 0, 0); g.restore(); }
      shown().forEach((d, i) => {
        const im = skin(d);
        if (flat && !d.inside) { g.globalAlpha = 0.35; g.filter = 'brightness(0)'; g.drawImage(im, d.x + 2, d.y + 2); g.globalAlpha = 1; }
        g.filter = i === hot ? 'brightness(1.4)' : 'none';
        g.drawImage(im, d.x, d.y);
        g.filter = 'none';
      });
    };
    const hit = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / s), y = Math.floor((e.clientY - r.top) / s);
      const items = shown();
      for (let i = items.length - 1; i >= 0; i--) {
        const d = items[i], a = alphaFor(d);
        if (a && x >= d.x && y >= d.y && x < d.x + a.width && y < d.y + a.height && a.data[((y - d.y) * a.width + (x - d.x)) * 4 + 3] > 20) return i;
      }
      return lid && x >= lid[0] && y >= lid[1] && x < lid[2] && y < lid[3] ? -2 : -1;
    };
    cv.addEventListener('mousemove', (e) => {
      const i = hit(e), r = cv.getBoundingClientRect();
      if (i !== hot) { hot = i; paint(); }
      cv.style.cursor = i === -1 ? 'default' : 'pointer';
      tip.hidden = i === -1;
      if (i === -1) return;
      tip.textContent = i === -2 ? (v.off ? 'Вернуть крышку' : 'Крышка бачка') : shown()[i].name;
      tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
    });
    cv.addEventListener('mouseleave', () => { hot = -1; tip.hidden = true; paint(); });
    cv.addEventListener('click', (e) => {
      const i = hit(e), d = shown()[i];
      if (i === -2) { v.off = !v.off; v.said = ''; this.sfx('ui-click'); hot = -1; tip.hidden = true; paint(); words(); return; }
      if (!d) return;
      if (d.doc) { this.pick(d); return; }
      const again = v.said === d.said;
      v.more = (d.ev && this.seen(d.ev)) || '';
      v.said = d.said ?? '';
      if (d.mobile) { this.go({ k: 'phone', app: 'calls', chat: null, photo: null, of: d.mobile }); return; }
      if (d.shot) { this.shots = [{ ...d.shot, text: [d.shot.text, v.more].filter(Boolean).join(' ') }]; this.go({ k: 'thing', i: 0 }); return; }
      if (d.open === 'wallet' && this.t?.wallet && again) { this.go({ k: 'wallet', card: false }); return; }
      if (d.faces) { this.go({ k: 'snap', item: d }); return; }
      if (d.box && again) { this.go({ k: 'home', base: 'table', name: d.box.name, items: d.box.items, bare: '', said: '' }); return; }
      this.sfx('ui-click');
      words();
    });
    paint();
    this.el.append(stage, cap);
    this.bar();
  }

  /** A photograph taken up: the two on it. */
  private drawSnap(v: Extract<View, { k: 'snap' }>) {
    const [w, h] = SIZE[v.item.art], s = this.scale(w + 8, h + 4, 170);
    const { stage, g } = this.canvas(w, h, s), win = div('snap'), [x0, y0, x1, y1] = WINDOW[v.item.art]!, tall = (x1 - x0) * 0.8;
    g.drawImage(IMG[v.item.art], 0, 0);
    Object.assign(win.style, { left: `${x0 * s}px`, top: `${y0 * s}px`, width: `${(x1 - x0) * s}px`, height: `${(y1 - y0) * s}px` });
    v.item.faces!.forEach((p, i) => {
      const f = faceCanvas(p.genome, undefined, true);
      Object.assign(f.style, { width: `${tall * s}px`, height: `${tall * s}px`, left: `${(i ? x1 - x0 - tall * 0.92 : -tall * 0.1) * s}px`, bottom: `${i ? 0 : -s}px` });
      win.append(f);
    });
    stage.append(win);
    const cap = div('cap look');
    cap.textContent = v.item.said ?? '';
    this.el.append(stage, cap);
    this.bar();
  }

  private pick(d: Item) {
    if (d.open === 'laptop' || d.open === 'pc') { this.go({ k: 'pc' }); return; }
    if (d.open === 'phone') { this.go({ k: 'phone', app: 'home', chat: null, photo: null }); return; }
    if (d.open === 'wallet') { this.go({ k: 'wallet', card: false }); return; }
    if (d.shot) { if (d.ev) this.seen(d.ev); this.shots = [d.shot]; this.go({ k: 'thing', i: 0 }); return; }
    if (!d.doc) return;
    if (d.torn) { this.go({ k: 'torn', item: d }); return; }
    this.seen(d.ev ? { ...d.ev, doc: d.doc } : { key: `doc:${d.art}:${d.name}`, title: d.name, text: docText(d.doc), tags: [], doc: d.doc });
    this.go({ k: 'doc', doc: d.doc, name: d.doc.bill ? `Счёт · ${d.doc.bill.firm}` : isEnvelope(d.art) ? d.doc.head?.name ?? 'Письмо' : d.doc.title ?? d.name });
  }

  // ---- a torn paper: the scraps are laid back together on the table ----

  private drawTorn(v: Extract<View, { k: 'torn' }>) {
    const d = v.item;
    const doc = d.doc!;
    // The sheet is drawn at two canvas units per art px, so the hand's ink can be finer than the paper's pixels.
    const sheet = inkedSheet(doc);
    const W = sheet.width / INK, H = sheet.height / INK;
    // The table round the sheet: room to spread the scraps on both sides. P — screen px per art px.
    const TW = Math.round(W * 2.7), TH = Math.round(H * 1.1);
    const P = Math.max(2, Math.floor(Math.min((innerWidth - 60) / TW, (innerHeight - 150) / TH) * INK)) / INK;
    const stage = div('stage torn');
    Object.assign(stage.style, { width: `${TW * P}px`, height: `${TH * P}px` });
    const hx = Math.round((TW - W) / 2), hy = Math.round((TH - H) / 2);
    const cuts = tearLines(d, W, H, doc.paper === 'note' ? 2 : 3, 3);
    let st = this.tears.get(d);
    if (!st) {
      // Shuffled, dealt into two columns either side of the frame, turned by whole wheel steps so they can come straight.
      const order = cuts.map((_, i) => i).sort(() => Math.random() - 0.5);
      const half = Math.ceil(cuts.length / 2);
      st = cuts.map(() => ({ x: 0, y: 0, a: 0, ok: false }));
      order.forEach((ci, n) => {
        const c = cuts[ci];
        const left = n < half, row = left ? n : n - half, rows = left ? half : cuts.length - half;
        const cx = left ? hx / 2 : hx + W + (TW - hx - W) / 2;
        const tx = cx + (Math.random() - 0.5) * hx * 0.2, ty = TH * (0.14 + (0.72 * (row + 0.5)) / rows) + (Math.random() - 0.5) * 6;
        const steps = 2 + Math.floor(Math.random() * 8);
        st![ci] = { x: tx - c.cx, y: ty - c.cy, a: (Math.random() < 0.5 ? -1 : 1) * steps * TURN, ok: false };
      });
      this.tears.set(d, st);
    }
    const state = st;
    const solved = () => state.every((q) => q.ok);

    // The frame: the sheet's own outline, a ghost of its lines, brass corners — the place the scraps go back to.
    const frame = div('tframe');
    Object.assign(frame.style, { left: `${hx * P}px`, top: `${hy * P}px`, width: `${W * P}px`, height: `${H * P}px` });
    const ghost = document.createElement('canvas');
    ghost.width = sheet.width; ghost.height = sheet.height;
    ghost.getContext('2d')!.drawImage(IMG[`sheet-${doc.paper === 'note' ? 'note' : 'a4'}`] ?? sheet, 0, 0, sheet.width, sheet.height);
    frame.append(ghost);
    for (const c of ['nw', 'ne', 'sw', 'se']) frame.append(div(`tc ${c}`));
    const slot = div('tslot');
    frame.append(slot);
    stage.append(frame);

    const els = cuts.map((c, i) => {
      const p = scrapCanvas(sheet, c, i);
      const clip = `polygon(${c.pts.map(([x, y]) => `${x * P}px ${y * P}px`).join(',')})`;
      Object.assign(p.style, { width: `${W * P}px`, height: `${H * P}px`, clipPath: clip, transformOrigin: `${c.cx * P}px ${c.cy * P}px` });
      const wrap = div('tscrap');
      wrap.append(p);
      const put = () => {
        const q = state[i];
        wrap.style.transform = `translate(${q.x * P}px, ${q.y * P}px) rotate(${q.a}deg)`;
        wrap.style.transformOrigin = `${c.cx * P}px ${c.cy * P}px`;
        wrap.classList.toggle('ok', q.ok);
      };
      put();
      /** Is it over its place, and turned near enough straight? */
      const fits = () => Math.hypot(state[i].x - hx, state[i].y - hy) < SNAP && Math.abs(norm(state[i].a)) <= TURN;
      const showSlot = (on: boolean) => {
        slot.style.clipPath = clip;
        slot.classList.toggle('on', on);
      };
      p.addEventListener('pointerdown', (e) => {
        if (state[i].ok || e.button !== 0) return;
        e.preventDefault();
        wrap.classList.add('held');
        tornHints.down(true);
        const sx = e.clientX / P - state[i].x, sy = e.clientY / P - state[i].y;
        const move = (ev: PointerEvent) => {
          state[i].x = ev.clientX / P - sx; state[i].y = ev.clientY / P - sy; put();
          showSlot(Math.hypot(state[i].x - hx, state[i].y - hy) < SNAP * 2.5);
        };
        const up = () => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          removeEventListener('blur', up);
          wrap.classList.remove('held');
          tornHints.down(false);
          showSlot(false);
          if (fits()) {
            state[i] = { x: hx, y: hy, a: 0, ok: true };
            tornHints.placed();
            this.sfx('paper');
          }
          put();
          if (solved()) {
            d.solved = true;
            if (d.ev) this.seen({ ...d.ev, doc });
            setTimeout(() => { if (this.top === v) this.render(); }, 350);
          }
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
        addEventListener('blur', up);
      });
      // Turning a scrap: the wheel over it.
      p.addEventListener('wheel', (e) => {
        if (state[i].ok) return;
        e.preventDefault();
        state[i].a = norm(state[i].a + (e.deltaY > 0 ? TURN : -TURN));
        put();
      }, { passive: false });
      stage.append(wrap);
      return wrap;
    });
    if (d.solved) { frame.classList.add('done'); els.forEach((e) => e.classList.add('ok')); }
    this.el.append(stage);
    this.bar();
    if (!d.solved) this.el.append(tornHints.el());
  }

  // ---- the wallet ----

  private drawWallet(v: Extract<View, { k: 'wallet' }>) {
    const w = this.t!.wallet!;
    const s = this.scale(W, H);
    const { stage, cv, g } = this.canvas(W, H, s);
    const tip = div('tip');
    tip.hidden = true;
    stage.append(tip);
    const inBox = (x: number, y: number, b: number[]) => x >= b[0] && x < b[2] && y >= b[1] && y < b[3];
    let hot = false;
    let hotSlot = -1;
    const out = v.card || v.c != null;
    const paint = () => {
      g.filter = out ? 'brightness(0.45)' : 'none';
      // The bare wallet from Pixellab, and over it only what is really in it: the notes, each card in its slot.
      g.drawImage(IMG.walletbare, 0, 0);
      if (w.cash) g.drawImage(IMG['wallet-cash'], 0, 0);
      w.cards.forEach((c, i) => { if (!(i === 0 && w.bankGone)) g.drawImage(IMG[`wallet-${c.kind}`], 0, 0); });
      g.filter = 'none';
      if (hotSlot >= 0 && !out) { g.filter = 'brightness(1.35)'; g.drawImage(IMG[`wallet-${w.cards[hotSlot].kind}`], 0, 0); g.filter = 'none'; }
      if (hot && !out) { g.fillStyle = 'rgba(255,240,200,0.18)'; g.fillRect(ID_CORNER[0], ID_CORNER[1], ID_CORNER[2] - ID_CORNER[0], ID_CORNER[3] - ID_CORNER[1]); }
    };
    if (!out) {
      cv.addEventListener('mousemove', (e) => {
        const r = cv.getBoundingClientRect();
        const x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
        const onId = inBox(x, y, ID_CORNER), onCash = w.cash && inBox(x, y, CASH);
        const slot = this.slotAt(x, y);
        const h = onId ? -1 : slot;
        if (onId !== hot || h !== hotSlot) { hot = onId; hotSlot = h; paint(); }
        cv.style.cursor = onId || slot >= 0 ? 'pointer' : 'default';
        tip.hidden = !onId && !onCash && slot < 0;
        tip.textContent = onId ? 'Удостоверение' : slot >= 0 ? w.cards[slot].name : 'Купюры';
        tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`;
      });
      cv.addEventListener('mouseleave', () => { hot = false; hotSlot = -1; tip.hidden = true; paint(); });
      cv.addEventListener('click', (e) => {
        const r = cv.getBoundingClientRect();
        const x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
        if (inBox(x, y, ID_CORNER)) { v.card = true; this.sfx('ui-click'); this.seen(this.t!.ident); this.render(); return; }
        const slot = this.slotAt(x, y);
        if (slot < 0) return;
        v.c = slot;
        this.sfx('ui-click');
        const c = w.cards[slot];
        if (c.kind === 'bank') this.seen({ key: 'card:bank', title: 'Банковская карта', text: `${c.name}, карта ${c.no.replace(/•/g, '*').replace(/\s+/g, ' ')}, на имя ${c.holder}.`, tags: [] });
        if (c.kind === 'gym') this.seen({ key: 'card:gym', title: 'Абонемент', text: `${c.name}, абонемент ${c.no}.`, tags: [] });
        this.render();
      });
    }
    paint();
    if (v.card) stage.append(this.idCard(w.id, s));
    else if (v.c != null) stage.append(this.wcard(w.cards[v.c], s));
    this.el.append(stage);
    this.bar();
  }

  /** Which card's edge is under (x, y): -1 none (and none for the bank card that is gone). */
  private slotAt(x: number, y: number) {
    const w = this.t!.wallet!;
    const i = SLOTS.findIndex(([l, t, r, b]) => x >= l && x < r && y >= t && y < b);
    if (i < 0 || i >= w.cards.length || (i === 0 && w.bankGone)) return -1;
    return i;
  }

  /** A card pulled out of the wallet, as big as the ID: the bank's, the shop's club card, the gym's. */
  private wcard(c: WCard, s: number): HTMLElement {
    const cw = W * s * 0.62, ch = cw / 1.586;
    const box = div('wc');
    Object.assign(box.style, { width: `${cw}px`, height: `${ch}px`, left: `${(W * s - cw) / 2}px`, top: `${(H * s - ch) / 2}px`, color: c.ink,
      background: c.kind === 'bank' ? `radial-gradient(120% 120% at 90% 0%, #3d6aa8 0%, ${c.color} 55%, #0f2240 100%)` : c.kind === 'gym' ? `linear-gradient(160deg, #2a2a30, ${c.color})` : `linear-gradient(135deg, #e07a3a, ${c.color})`,
      fontSize: `${Math.max(10, s * 3.4)}px` });
    if (c.kind === 'bank') {
      box.innerHTML = `<div class="nm">${esc(c.name)}</div><div class="sb">${esc(c.sub)}</div><div class="chip"></div><div class="no">${esc(c.no)}</div><div class="hl"><span>${esc(c.holder)}</span><span>${esc(c.until ?? '')}</span></div>`;
    } else {
      const bars = barcode(c.no, 40);
      box.innerHTML = `<div class="nm">${esc(c.name)}</div><div class="sb">${esc(c.sub)}${c.holder ? ` · ${esc(c.holder)}` : ''}</div><div style="flex:1"></div><div class="bc">${bars}</div><div class="hl"><span>${esc(c.no)}</span></div>`;
    }
    return box;
  }

  /** The ID pulled out of the wallet, held up big over it. */
  private idCard(id: IdCard, s: number): HTMLElement {
    const im = IMG.idcard;
    const cw = im.naturalWidth || 130, ch = im.naturalHeight || 84;
    const k = Math.max(2, Math.floor(Math.min((W * s * 0.86) / cw, (H * s * 0.86) / ch)));
    const box = div('idc');
    Object.assign(box.style, { width: `${cw * k}px`, height: `${ch * k}px`, left: `${(W * s - cw * k) / 2}px`, top: `${(H * s - ch * k) / 2}px` });
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    Object.assign(cv.style, { width: '100%', height: '100%' });
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(im, 0, 0);
    box.append(cv);
    if (this.face) {
      // The photo keeps the face's own pixels (64 px), laid over the card's photo box: squeezed into
      // the card's 34 px it lost half its detail. Cut from the middle, a little faded, as a passport photo.
      const [l, t, r, b] = ID_PHOTO;
      const f = this.face;
      const fh = f.height, fw = Math.min(f.width, Math.round((fh * (r - l)) / (b - t)));
      const ph = document.createElement('canvas');
      ph.width = fw; ph.height = fh;
      const pg = ph.getContext('2d')!;
      pg.filter = 'saturate(0.7) contrast(1.04)';
      pg.drawImage(f, Math.floor((f.width - fw) / 2), 0, fw, fh, 0, 0, fw, fh);
      Object.assign(ph.style, { position: 'absolute', left: `${l * k}px`, top: `${t * k}px`, width: `${(r - l) * k}px`, height: `${(b - t) * k}px` });
      box.append(ph);
    }
    const [l, t, r, b] = ID_TEXT;
    const tx = div('idt', `<div class="h">УДОСТОВЕРЕНИЕ ЛИЧНОСТИ</div>
      <div class="f"><span>Фамилия</span>${esc(id.last)}</div><div class="f"><span>Имя</span>${esc(id.first)}</div>
      <div class="r"><div class="f"><span>Пол</span>${id.sex}</div><div class="f"><span>Дата рождения</span>${id.born}</div></div>
      <div class="f"><span>Адрес</span>${esc(id.address)}</div>
      <div class="r"><div class="f"><span>Выдано</span>${id.issued}</div><div class="f"><span>Действительно до</span>${id.until}</div></div>
      <div class="no">№ ${id.no}</div>`);
    Object.assign(tx.style, { left: `${l * k}px`, top: `${t * k}px`, width: `${(r - l) * k}px`, height: `${(b - t) * k}px`, fontSize: `${Math.round(k * 3.1)}px` });
    box.append(tx);
    return box;
  }

  private drawDoc(v: Extract<View, { k: 'doc' }>) {
    if (v.doc.rc || v.doc.bill || v.doc.st) {
      // Printed papers are read as they are: a till roll, an invoice — clean print, not a drawing of one.
      const el = v.doc.rc ? receiptEl(v.doc.rc) : v.doc.bill ? billEl(v.doc.bill) : statementEl(v.doc.st!);
      const wrap = div('stage');
      wrap.style.boxShadow = 'none';
      wrap.append(el);
      this.el.append(wrap);
      // Fit the screen, never above life size.
      requestAnimationFrame(() => { const k = Math.min(1.25, (innerHeight - 110) / el.offsetHeight, (innerWidth - 60) / el.offsetWidth); el.style.zoom = String(k); });
      this.bar();
      return;
    }
    const sh = SHEET[v.doc.paper], im = IMG[sh?.art ?? v.doc.paper];
    const w = im.naturalWidth || 63, h = im.naturalHeight || 90;
    // A sticker is a small thing: it does not fill the screen.
    const s = Math.min(v.doc.paper === 'sticky' ? 4 : 99, this.scale(w + 8, h + 4));
    const { stage, g } = this.canvas(w, h, s);
    g.drawImage(im, 0, 0);
    stage.append(docEl(v.doc, sh?.area ?? AREA[v.doc.paper], s));
    this.el.append(stage);
    this.bar();
    fitAll(this.el);
  }

  // ---- the phone ----

  private drawPhone(v: Extract<View, { k: 'phone' }>) {
    // One of the gang's is not locked: nobody there has ever thought of it.
    const t = v.of?.phone ?? this.t!.phone!, on = this.phoneOpen || !!v.of;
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
    ph.append(div('sb', `<span>${on ? esc(this.now) : ''}</span><span class="r">${SVG.signal}<span>LTE</span>${SVG.batt(t.battery)}<span>${t.battery}%</span></span>`));
    const unread = t.chats.filter((c) => c.ev && !this.read.has(c.name)).length;
    const missed = t.calls.filter((c) => c.missed).length;
    if (!on) {
      // Locked: the time, what came in, and the fingerprint pad — the hand is right here.
      const lock = div('lk', `<div class="clk">${esc(this.now)}</div><div class="dt">пятница</div>`);
      const last = t.chats.filter((c) => !c.msgs[c.msgs.length - 1].out).slice(0, 3);
      for (const c of last) { const m = c.msgs[c.msgs.length - 1]; lock.append(div('nt', `<div class="a">${c.sms ? 'SMS' : 'Сообщения'} · ${m.time}</div><div class="n">${esc(c.name)}</div><div class="p">${esc(m.text)}</div>`)); }
      const fp = div('fp', `${SVG.finger}<span>Приложить палец ${this.t!.wallet?.id.sex === 'Ж' ? 'погибшей' : 'погибшего'}</span>`);
      fp.addEventListener('click', () => { this.sfx('ui-click'); this.phoneOpen = true; this.render(); });
      lock.append(fp);
      ph.append(lock);
    } else if (v.app === 'home') {
      const grid = div('apps');
      const app = (name: string, color: string, icon: string, badge: number, go: 'chats' | 'calls' | 'photos') => {
        const a = div('ap', `<span class="ic" style="background:${color}">${icon}${badge ? `<b>${badge}</b>` : ''}</span><span>${name}</span>`);
        a.addEventListener('click', () => { this.sfx('ui-click'); v.app = go; this.render(); });
        grid.append(a);
      };
      app('Сообщения', '#34c759', SVG.bubble, unread, 'chats');
      app('Телефон', '#30a14e', SVG.handset, missed, 'calls');
      app('Фото', '#f2f2f7', SVG.flower, 0, 'photos');
      ph.append(div('wall'), div('wid', `<div class="c">${esc(this.now)}</div><div class="d">пятница</div>`), grid);
    } else if (v.app === 'chats' && v.chat === null) {
      ph.append(this.phHead('Сообщения'), div('srch', 'Поиск'));
      const list = div('list');
      t.chats.forEach((c, i) => {
        const lastM = c.msgs[c.msgs.length - 1];
        const row = div('ci', `${avatar(c)}<div class="mid"><div class="top"><span class="n">${esc(c.name)}</span><span class="tm">${lastM.day === 'Сегодня' ? lastM.time : lastM.day}</span></div><div class="pv">${lastM.out ? 'Вы: ' : ''}${esc(lastM.text)}</div></div>${!this.read.has(c.name) && !lastM.out && c.ev ? '<span class="dot"></span>' : ''}`);
        row.addEventListener('click', () => this.openChat(i));
        list.append(row);
      });
      if (!t.chats.length) list.append(div('nil', 'Сообщений нет'));
      ph.append(list);
    } else if (v.app === 'chats') {
      const c = t.chats[v.chat!];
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
    } else if (v.app === 'calls') {
      ph.append(this.phHead('Недавние'));
      const list = div('list');
      for (const c of t.calls) {
        list.append(div('cl', `<span class="ar ${c.missed ? 'ms' : ''}">${c.out ? '↗' : '↙'}</span><div class="mid"><div class="n${c.missed ? ' ms' : ''}">${esc(c.name)}</div><div class="pv">${c.out ? 'исходящий' : c.missed ? 'пропущенный' : 'входящий'}</div></div><span class="tm">${c.day === 'Сегодня' ? c.time : c.day}</span>`));
      }
      ph.append(list);
    } else if (v.photo === null) {
      ph.append(this.phHead('Фото'));
      const grid = div('ph3');
      t.photos.forEach((p, i) => {
        const img = document.createElement('img');
        img.src = IMG[p].src;
        img.addEventListener('click', () => { this.sfx('ui-click'); v.photo = i; this.render(); });
        grid.append(img);
      });
      ph.append(t.photos.length ? grid : div('nil', 'Снимков нет'));
    } else {
      const big = div('pbig');
      const img = document.createElement('img');
      img.src = IMG[t.photos[v.photo]].src;
      big.append(img);
      ph.append(big);
    }
    if (on) {
      // The phone's own buttons: back, home, and the bar under them.
      const nav = div('nav');
      const bk = div('', '<span>‹</span>'); bk.firstElementChild!.addEventListener('click', () => this.back());
      const hm = div('', '<span>○</span>'); hm.firstElementChild!.addEventListener('click', () => { this.sfx('ui-click'); v.app = 'home'; v.chat = null; v.photo = null; this.render(); });
      nav.append(bk.firstElementChild!, hm.firstElementChild!);
      nav.firstElementChild!.setAttribute('style', 'font-size:26px'); nav.lastElementChild!.setAttribute('style', 'font-size:18px');
      ph.append(nav);
    }
    ph.append(div('home'));
    stage.append(ph);
    this.el.append(stage);
    this.bar();
    if (v.of && v.app === 'calls') this.el.append(div('cap', esc(v.of.say)));
  }

  /** An app's title with the way back to the home screen. */
  private phHead(t: string) {
    const h = div('hd', `<span class="bk">‹</span>${esc(t)}`);
    h.querySelector('.bk')!.addEventListener('click', () => this.back());
    return h;
  }

  private openChat(i: number) {
    const v = this.top;
    if (v.k !== 'phone') return;
    const c = this.t!.phone!.chats[i];
    this.read.add(c.name);
    for (const e of c.ev ?? []) this.seen(e);
    v.chat = i;
    this.sfx('ui-click');
    this.render();
  }

  // ---- the laptop ----

  private drawPc() {
    const s = this.scale(W, H);
    const { stage, g } = this.canvas(W, H, s);
    const pcKind = this.t!.pc!.kind;
    g.drawImage(IMG[pcKind === 'pc' ? 'monitor' : 'laptop'], 0, 0);
    const [l, tp, r, b] = pcKind === 'pc' ? MONITOR_SCREEN : LAPTOP_SCREEN;
    const os = div(`os ${pcKind === 'pc' ? 'fw' : 'gr'}`);
    // Laid out as a 900 px wide screen, zoomed to the picture.
    const z = ((r - l) * s) / 900;
    const sw = 900, sh = ((b - tp) * s) / z;
    Object.assign(os.style, { left: `${(l * s) / z}px`, top: `${(tp * s) / z}px`, width: `${sw}px`, height: `${sh}px`, zoom: String(z) });
    stage.append(os);
    this.el.append(stage);
    this.bar();
    if (!this.pc.open) this.lockScreen(os); else this.desktop(os, sw, sh);
  }

  private lockScreen(os: HTMLElement) {
    const pc = this.t!.pc!;
    const pear = pc.kind === 'laptop';
    const lock = div('lock', `${pear ? `<div class="lg">${SVG.pear(26, '#fff')}</div>` : ''}<div class="clk">${esc(this.now)}</div><div class="dt">пятница</div>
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
    // Typing goes to the field, not the city; Esc still steps back, F1 is the notebook.
    input.addEventListener('keydown', (e) => { if (e.key === 'F1') return; e.stopPropagation(); if (e.key === 'Escape') this.back(); });
    os.append(lock);
    requestAnimationFrame(() => input.focus());
  }

  private desktop(os: HTMLElement, sw: number, sh: number) {
    const pc = this.t!.pc!;
    const pear = pc.kind === 'laptop';
    const apps: [string, string, () => void][] = [
      [SVG.folder(), 'Документы', () => this.openWin({ id: 'files', kind: 'files', folder: 'Документы', x: 100, y: 20, w: 600, h: 340 })],
      [SVG.mail(), 'Почта', () => this.openWin({ id: 'mail', kind: 'mail', box: 'in', open: null, x: 60, y: 12, w: 740, h: 400 })],
      [SVG.web(), 'Браузер', () => { this.openWin({ id: 'web', kind: 'web', x: 80, y: 8, w: 760, h: 420 }); this.seen({ ...this.t!.ident, key: 'ident:web' }); }],
      [SVG.bin(), 'Корзина', () => this.openWin({ id: 'bin', kind: 'files', folder: 'Корзина', x: 160, y: 60, w: 520, h: 300 })],
    ];
    const ids = ['files', 'mail', 'web', 'bin'];
    // Where windows live: under the menu bar and above the dock, or above the taskbar.
    const top = pear ? 26 : 0, bottom = pear ? 76 : 30;
    const area = div('area');
    Object.assign(area.style, { top: `${top}px`, bottom: `${bottom}px` });
    const W0 = sw, H0 = sh - top - bottom;
    if (!pear) {
      const icons = div('icons');
      for (const [svg, name, run] of apps) { const i = div('icn', `${svg}<span>${esc(name)}</span>`); i.addEventListener('click', run); icons.append(i); }
      area.append(icons);
    }
    for (const id of this.pc.z) area.append(this.winEl(this.pc.wins.find((x) => x.id === id)!, pc, W0, H0));
    os.append(area);
    if (pear) {
      const front = this.pc.z.length ? this.pc.wins.find((x) => x.id === this.pc.z[this.pc.z.length - 1])! : null;
      os.append(div('mb', `<span class="lg">${SVG.pear(15)}</span><b>${esc(front ? appName(front) : 'Обзор')}</b><span>Файл</span><span>Правка</span><span>Вид</span><span>Окно</span><span>Справка</span>
        <span class="r">${SVG.wifi}<span>${this.t!.phone?.battery ?? 64}%</span><span>Пт ${esc(this.now)}</span></span>`));
      const dock = div('dock');
      apps.forEach(([svg, name, run], k) => {
        const open = this.pc.wins.some((w) => w.id === ids[k] || (ids[k] === 'files' && w.kind === 'view'));
        const d = div(`di${open ? ' on' : ''}`, `<span class="ic">${svg}</span><span class="tip2">${esc(name)}</span>`);
        d.addEventListener('click', run);
        dock.append(d);
      });
      os.append(dock);
    } else {
      const tb = div('tb', `<span class="st">${SVG.start}</span>`);
      for (const w of this.pc.wins) {
        const a = div('ap', `${winIcon(w)}<span>${esc(winTitle(w))}</span>`);
        a.addEventListener('click', () => this.focusWin(w.id));
        tb.append(a);
      }
      tb.append(div('tray', `${SVG.wifi}<span>${esc(this.now)}<br>пт</span>`));
      os.append(tb);
    }
  }

  private openWin(w: Win) {
    if (!this.pc.wins.some((x) => x.id === w.id)) { this.pc.wins.push(w); this.pc.z.push(w.id); }
    this.focusWin(w.id);
  }
  private focusWin(id: string) { this.pc.z = [...this.pc.z.filter((x) => x !== id), id]; this.render(); }
  private closeWin(id: string) { this.pc.wins = this.pc.wins.filter((x) => x.id !== id); this.pc.z = this.pc.z.filter((x) => x !== id); this.render(); }

  private winEl(w: Win, pc: Pc, W0: number, H0: number): HTMLElement {
    w.w = Math.min(w.w, W0 - 10); w.h = Math.min(w.h, H0 - 10);
    w.x = Math.max(0, Math.min(w.x, W0 - w.w)); w.y = Math.max(0, Math.min(w.y, H0 - w.h));
    const top = this.pc.z[this.pc.z.length - 1] === w.id;
    const el = div(`win${top ? '' : ' blur'}`);
    Object.assign(el.style, { left: `${w.x}px`, top: `${w.y}px`, width: `${w.w}px`, height: `${w.h}px` });
    const tt = this.t!.pc!.kind === 'laptop'
      ? div('tt', `<span class="pill"><span class="x">${SVG.close}</span><span class="g">–</span><span class="g">+</span></span><span class="ti">${esc(winTitle(w))}</span>`)
      : div('tt', `${winIcon(w)}<span>${esc(winTitle(w))}</span><span class="sp"></span><span class="g">—</span><span class="g">▢</span><span class="x">${SVG.close}</span>`);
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
    else if (w.kind === 'web') body.append(this.webBody(pc));
    else body.append(viewBody(w.file!));
    el.append(body);
    return el;
  }

  /** The browser, open at her page on «Круг», the social network. */
  private webBody(pc: Pc): HTMLElement {
    const so = pc.social;
    const wrap = div('web');
    wrap.append(div('url', '<span class="lk">🔒</span> krug.social/' + esc(so.name.toLowerCase().replace(/\s+/g, '.'))));
    const page = div('pg2');
    const head = div('cov');
    const av = div('pav');
    if (this.face) { const c = document.createElement('canvas'); c.width = this.face.width; c.height = this.face.height; c.getContext('2d')!.drawImage(this.face, 0, 0); av.append(c); }
    head.append(av, div('pn', `<div class="nm">${esc(so.name)}</div>${so.about.map((a) => `<div class="ab">${esc(a)}</div>`).join('')}`));
    page.append(div('brand', '<b>круг</b>'), head);
    const cols = div('cols');
    cols.append(div('fr', `<div class="t">Друзья · ${so.friends.length}</div>${so.friends.map((f) => `<div class="f">${esc(f)}</div>`).join('') || '<div class="f none">Пока никого</div>'}`));
    const feed = div('feed');
    for (const p of so.posts) feed.append(div('post', `<div class="d">${esc(so.name)} · ${p.date}</div><div class="x">${esc(p.text)}</div>${p.photo ? `<img src="${IMG[p.photo].src}">` : ''}`));
    cols.append(feed);
    page.append(cols);
    wrap.append(page);
    return wrap;
  }

  private filesBody(w: Win, pc: Pc): HTMLElement[] {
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
    if (f.ev) this.seen({ ...f.ev, doc: f.doc });
    const n = this.pc.wins.length;
    this.openWin({ id: `v:${f.name}`, kind: 'view', file: f, x: 200 + n * 18, y: 10 + n * 12, w: 560, h: 420 });
  }

  private mailBody(w: Win, pc: Pc): HTMLElement[] {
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

  /**
   * The scanner over a picture: a brass button on its top-right corner takes it out or puts it away (Q
   * too). In hand, the picture goes dark save a pool of violet light round the cursor; prints show only in
   * it, at their true size, each laid along the thing it is on and clipped to that thing's outline (never
   * over the door beside a handle). Held on a print with the button down, it is read and tagged with its
   * pattern's letter; while the light is on an unread print, a pixel mouse on the left shows how.
   * `draw(g, flipW)`: called at the end of the picture's paint (flipW: the picture's width when it is
   * drawn mirrored).
   */
  private uv(view: string, stage: HTMLElement, cv: HTMLCanvasElement, s: number, paint: () => void) {
    const sc = this.scan;
    const marks = sc?.marks(view) ?? null;
    if (!sc || !marks) return { on: () => false, draw: (_g: CanvasRenderingContext2D, _f: number) => {} };
    /** The light's radius, art px. */
    const R = 30;
    /** How near a print the cursor must be to read it: on the print, or a hair off a small one. */
    const near = (m: ScanMark) => Math.max(4, m.fw * 0.9);
    let mx = -999, my = -999;
    let held: ScanMark | null = null;
    let flipW = 0;
    const px = (m: ScanMark) => (flipW ? flipW - 1 - m.x : m.x);
    // The prints are drawn over the picture at the screen's own pixels: a fingertip's ridges are finer than one of the picture's.
    const fx = document.createElement('canvas');
    fx.width = W * s; fx.height = H * s;
    Object.assign(fx.style, { position: 'absolute', left: '0', top: '0', width: `${W * s}px`, height: `${H * s}px`, pointerEvents: 'none', imageRendering: 'pixelated' });
    cv.after(fx);
    const fg = fx.getContext('2d')!;
    fg.imageSmoothingEnabled = false;
    // Q takes it out and puts it away; the key hint teaches it.
    const sync = () => { cv.style.cursor = sc.on ? 'none' : 'default'; };
    const toggle = () => { sc.toggle(); this.sfx('ui-click'); drop(); sync(); paint(); };
    this.uvToggle = toggle;
    sync();
    const at = (e: MouseEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; };
    const drop = () => { if (held && !held.lifted) held.prog = 0; held = null; };
    /** The unread print under the light's middle, if any. */
    const under = () => {
      let best: ScanMark | null = null, bd = Infinity;
      for (const m of marks) { const d = Math.hypot(px(m) - mx, m.y - my); if (!m.lifted && d < near(m) && d < bd) { bd = d; best = m; } }
      return best;
    };
    cv.addEventListener('mousemove', (e) => {
      if (!sc.on) return;
      [mx, my] = at(e);
      if (held && Math.hypot(px(held) - mx, held.y - my) > near(held) + 2) drop();
      paint();
    });
    cv.addEventListener('mouseleave', () => { mx = my = -999; drop(); if (sc.on) paint(); });
    cv.addEventListener('mouseup', () => { drop(); if (sc.on) paint(); });
    cv.addEventListener('mousedown', (e) => {
      if (!sc.on || e.button !== 0) return;
      [mx, my] = at(e);
      const best = under();
      if (!best) return;
      held = best;
      paint();
      let last = performance.now();
      const step = (t: number) => {
        if (!held || held !== best || !this.open) return;
        held.prog += (t - last) / 1300;
        last = t;
        if (held.prog >= 1) { held.prog = 1; sc.lift(held); this.sfx('paper'); held = null; liftHint(); paint(); return; }
        paint();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    const masks = touchMasks(view);
    /** The picture as painted, unmirrored, read once the scanner first lights it (for the planes prints keep to). */
    let pic: ImageData | null = null;
    const draw = (g: CanvasRenderingContext2D, fw: number) => {
      flipW = fw;
      if (!sc.on) pic = null;
      fg.clearRect(0, 0, fx.width, fx.height);
      // Read prints keep a brass tag with their letter, light or not.
      const tags = () => {
        for (const m of marks) {
          if (!m.lifted) continue;
          const x = Math.round(px(m) + m.fw / 2) + 1, y = Math.round(m.y - m.fw * 0.75) - 7;
          g.fillStyle = 'rgba(14,8,2,0.85)'; g.fillRect(x, y, 5, 7);
          if (m.label) pixelText(g, m.label, x + 1, y + 1, '#e8c040');
          // A glove's cloth: its weave for a mark.
          else { g.fillStyle = '#e8c040'; for (let k = 0; k < 15; k++) if ((k + Math.floor(k / 3)) % 2 === 0) g.fillRect(x + 1 + (k % 3), y + 1 + Math.floor(k / 3), 1, 1); }
        }
      };
      const lit = sc.on && mx > -100;
      mouseHint(lit ? under() ?? (held && !held.lifted ? held : null) : null, !!held);
      if (!sc.on) { tags(); return; }
      // Dark everywhere but the pool of light, which is violet and soft at its edge.
      if (!pic) pic = picOf(g.canvas, flipW);
      g.save();
      g.fillStyle = 'rgba(6,3,20,0.74)';
      g.beginPath(); g.rect(0, 0, W, H); if (lit) g.arc(mx, my, R, 0, Math.PI * 2, true); g.fill('evenodd');
      if (lit) {
        const gr = g.createRadialGradient(mx, my, 0, mx, my, R);
        gr.addColorStop(0, 'rgba(70,40,170,0.30)'); gr.addColorStop(0.75, 'rgba(50,25,130,0.40)'); gr.addColorStop(1, 'rgba(6,3,20,0.74)');
        g.fillStyle = gr; g.beginPath(); g.arc(mx, my, R, 0, Math.PI * 2); g.fill();
      }
      g.restore();
      tags();
      if (!lit) return;
      // The prints in the light, at true size, glowing.
      const S = s;
      if (!pic) pic = picOf(g.canvas, flipW);
      for (const m of marks) {
        if (Math.hypot(px(m) - mx, m.y - my) > R + 10) continue;
        const layer = printLayer(m, px(m) * S, m.y * S, flipW, planeOf(m, masks[m.zi], pic), 0, 0, S, fx.width, fx.height, m.lifted ? '#f0c860' : '#eee8ff', (m.fw * S) / PRINT_W);
        fg.save();
        fg.shadowColor = m.lifted ? 'rgba(240,190,80,0.6)' : 'rgba(170,150,255,0.9)'; fg.shadowBlur = 3;
        fg.globalAlpha = m.lifted ? 0.6 : 0.95;
        fg.drawImage(layer, 0, 0);
        fg.restore();
      }
      // Only as far as the light reaches, fading at its edge.
      fg.save();
      fg.globalCompositeOperation = 'destination-in';
      const fade = fg.createRadialGradient(mx * S, my * S, 0, mx * S, my * S, R * S);
      fade.addColorStop(0, '#000'); fade.addColorStop(0.7, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      fg.fillStyle = fade; fg.fillRect(0, 0, fx.width, fx.height);
      fg.restore();
      // Reading: a ring fills round the print.
      if (held && held.prog > 0) pixelRing(g, px(held), held.y, Math.max(8, Math.round(held.fw) + 5), held.prog);
      // The light's middle: a small cross.
      g.fillStyle = 'rgba(220,210,255,0.8)';
      const cx = Math.round(mx), cy = Math.round(my);
      g.fillRect(cx - 3, cy, 2, 1); g.fillRect(cx + 2, cy, 2, 1); g.fillRect(cx, cy - 3, 1, 2); g.fillRect(cx, cy + 2, 1, 2);
    };
    return { on: () => sc.on, draw };
  }

  private drawThing(v: Extract<View, { k: 'thing' }>) {
    const shot = this.shots[v.i];
    const s = this.scale(W, H, 140);
    const { stage, cv, g } = this.canvas(W, H, s);
    stage.classList.add('framed');
    const under = shot.on ?? UNDER[shot.art];
    const im = IMG[shot.art];
    const uv = this.uv(shot.art, stage, cv, s, () => paint());
    const paint = () => {
      g.clearRect(0, 0, W, H);
      if (under) { g.drawImage(IMG[under], 0, 0); g.drawImage(im, Math.round((W - im.naturalWidth) / 2), Math.round((H - im.naturalHeight) / 2)); }
      else g.drawImage(im, 0, 0);
      // The number inked on the tag, twice the size of the signs' letters.
      if (shot.mark) { g.save(); g.translate(Math.round(124 - shot.mark.length * 4), 81); g.scale(2, 2); pixelText(g, shot.mark, 0, 0, '#2a2c46'); g.restore(); }
      uv.draw(g, 0);
    };
    paint();
    this.el.append(stage);
    const cap = div('cap');
    cap.textContent = shot.text;
    if (this.shots.length > 1) cap.append(div('cnt', `${v.i + 1} / ${this.shots.length}`));
    this.el.append(cap);
    this.bar();
  }
}

const money = (n: number) => n.toFixed(2).replace('.', ',');
/** Bars of a barcode drawn from a number: thin and thick, always the same for the same number. */
function barcode(seed: string, n: number) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let out = '';
  for (let i = 0; i < n; i++) { h = (h * 1103515245 + 12345) >>> 0; const w = 1 + (h >>> 29) % 3; const gap = 1 + (h >>> 26) % 2; out += `<i style="width:${w}px;margin-right:${gap}px"></i>`; }
  return out;
}

/** A till receipt as printed: the shop, its address and registration, the till, the goods, payment. */
function receiptEl(r: Receipt): HTMLElement {
  const total = r.rows.reduce((a, x) => a + x.q * x.p, 0);
  const vat = total - total / 1.1;
  const rows = r.rows.map((x) => `<div>${esc(x.n)}</div><div class="r q"><span>${x.q} x ${money(x.p)}</span><span>${money(x.q * x.p)}</span></div>`).join('');
  return div('rcp', `<div class="c big">${esc(r.shop.toUpperCase())}</div>
    ${r.address ? `<div class="c sm">${esc(r.address)}</div>` : ''}<div class="c sm">Рег. № ${r.reg}</div><hr>
    <div class="r"><span>Чек № ${r.no}</span><span>Касса ${r.till}</span></div>
    <div class="r"><span>${r.date} ${r.time}</span><span>Кассир: ${esc(r.cashier)}</span></div><hr>
    ${rows}<hr>
    <div class="r tot"><span>ИТОГО</span><span>${money(total)}</span></div>
    <div class="r sm"><span>в т.ч. НДС 10%</span><span>${money(vat)}</span></div>
    <div class="r"><span>${r.card ? 'КАРТА' : 'НАЛИЧНЫЕ'}</span><span>${money(r.card ? total : Math.ceil(total / 5) * 5)}</span></div>
    ${r.card ? `<div class="sm">**** **** **** ${r.card}<br>Код авторизации ${r.auth}</div>` : `<div class="r sm"><span>Сдача</span><span>${money(Math.ceil(total / 5) * 5 - total)}</span></div>`}
    ${r.club ? `<hr><div class="sm">Карта покупателя ${r.club}<br>Начислено баллов: ${Math.floor(total)}</div>` : ''}<hr>
    <div class="c">СПАСИБО ЗА ПОКУПКУ!</div><div class="bc">${barcode(r.reg + r.no, 46)}</div><div class="c sm">${r.reg.replace('-', '')}${r.no}</div>`);
}

/** A utility bill: the firm, the account, the meters, the tariff, what is due and what is owed from before. */
function billEl(b: Bill): HTMLElement {
  const mark = b.firm.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const lines = b.rows.map((r) => ({ ...r, use: r.cur - r.prev, sum: (r.cur - r.prev) * r.tariff }));
  const month = lines.reduce((a, r) => a + r.sum, 0);
  const due = month + b.debt;
  const el = div('bil', `<div class="top"><div class="lg">${mark}</div><div><div class="fn">${esc(b.firm)}</div><div class="fs">электроэнергия · водоснабжение</div></div>
      <div class="meta">Лицевой счёт <b>${b.account}</b><br>Выставлен ${b.issued}</div></div>
    <div class="who"><div>Плательщик: <b>${esc(b.to)}</b><br>${esc(b.address)}</div><div style="text-align:right">Период: ${esc(b.period)}<br>Оплатить до <b>${b.due}</b></div></div>
    <h2>СЧЁТ ЗА УСЛУГИ</h2>
    <table><tr><th>Услуга</th><th class="n">Пред. показ.</th><th class="n">Тек. показ.</th><th class="n">Расход</th><th class="n">Тариф</th><th class="n">Сумма, $</th></tr>
      ${lines.map((r) => `<tr><td>${esc(r.svc)}</td><td class="n">${r.prev}</td><td class="n">${r.cur}</td><td class="n">${r.use} ${r.unit}</td><td class="n">${money(r.tariff)}</td><td class="n">${money(r.sum)}</td></tr>`).join('')}
    </table>
    <div class="sum"><div>Начислено за период: ${money(month)} $</div>
      ${b.debt ? `<div class="debt">Задолженность за ${b.months} ${b.months === 1 ? 'месяц' : 'месяца'}: ${money(b.debt)} $</div>` : '<div>Задолженность: нет</div>'}
      <div class="due">К оплате: ${money(due)} $</div></div>
    ${b.debt ? `<div class="warn">${b.months >= 2 ? 'ПОСЛЕДНЕЕ<br>ПРЕДУПРЕЖДЕНИЕ' : 'ПРОСРОЧЕНО'}</div>` : ''}
    <div class="slip"><span>Квитанция · л/с ${b.account}<br>${esc(b.to)}</span><span style="text-align:right">К оплате: <b>${money(due)} $</b><br>${b.debt ? 'При неоплате — отключение' : 'Спасибо, что платите вовремя'}</span></div>`);
  el.style.setProperty('--c', '#2c6e49');
  return el;
}

/** The bank's statement: the account, each movement of money, what is left. */
function statementEl(st: NonNullable<Doc['st']>): HTMLElement {
  const el = div('bil', `<div class="top"><div class="lg">${esc(st.mark)}</div><div><div class="fn">${esc(st.name)}</div><div class="fs">по запросу полиции</div></div>
      <div class="meta">Карта <b>*${st.last4}</b></div></div>
    <div class="who"><div>Владелец счёта: <b>${esc(st.holder)}</b></div></div>
    <h2>ВЫПИСКА ПО СЧЁТУ</h2>
    <table><tr><th>Дата</th><th>Время</th><th>Операция</th><th class="n">Сумма, $</th></tr>
      ${st.statement.map((t) => `<tr><td>${t.date}</td><td>${t.time}</td><td${t.what.includes('отклон') ? ' class="debt"' : ''}>${esc(t.what)}</td><td class="n">${t.sum ? `${t.sum > 0 ? '+' : ''}${money(t.sum)}` : '—'}</td></tr>`).join('')}
    </table>
    <div class="sum"><div class="due">Остаток: ${money(st.balance)} $</div></div>`);
  el.style.setProperty('--c', st.color);
  el.style.paddingBottom = '16px';
  return el;
}

/** A file opened on the laptop: a white page in the viewer. */
function viewBody(f: PcFile): HTMLElement {
  const d = f.doc;
  const vw = div('vw');
  vw.append(div('pg', `${d.meta ? `<div class="meta">${d.meta.map(esc).join('<br>')}</div>` : ''}${d.title ? `<div class="t">${esc(d.title)}</div>` : ''}<div class="b">${esc(d.body)}</div>${d.paper === 'a4stamp' ? '<div class="seal">НОТАРИУС<br>ЗАВЕРЕНО</div>' : ''}`));
  return vw;
}

/** The paper as it is, for the board, at its natural size: the caller scales it once it is in the page (`fit` first). */
export function paperEl(d: Doc): { el: HTMLElement; fit: () => void } {
  const box = div('pdoc');
  if (d.rc || d.bill || d.st) {
    const p = d.rc ? receiptEl(d.rc) : d.bill ? billEl(d.bill) : statementEl(d.st!);
    p.style.boxShadow = p.style.transform = 'none';
    box.append(p);
    return { el: box, fit: () => {} };
  }
  const sh = SHEET[d.paper], im = IMG[sh?.art ?? d.paper], s = d.paper === 'sticky' ? 2 : d.paper === 'note' ? 3 : 6;
  const w = im.naturalWidth || 63, h = im.naturalHeight || 90;
  const pic = im.cloneNode() as HTMLImageElement;
  pic.draggable = false;
  pic.style.cssText = `display:block;width:${w * s}px;height:${h * s}px;image-rendering:pixelated`;
  box.style.cssText = `position:relative;width:${w * s}px;height:${h * s}px;font:13px/1.45 'Segoe UI', Arial, sans-serif`;
  box.append(pic, docEl(d, sh?.area ?? AREA[d.paper], s));
  return { el: box, fit: () => fitAll(box) };
}
/** What a paper of no weight says, in a line for the notes. */
function docText(d: Doc): string {
  if (d.rc) return `${d.rc.shop}, ${d.rc.date} ${d.rc.time}. Итого ${money(d.rc.rows.reduce((a, r) => a + r.q * r.p, 0))} $, ${d.rc.card ? `картой *${d.rc.card}` : 'наличными'}.`;
  if (d.bill) return `${d.bill.firm}, ${d.bill.period}. ${d.bill.debt ? `Долг ${money(d.bill.debt)} $.` : 'Долга нет.'}`;
  return [d.title, d.body.replace(/\n+/g, ' '), d.sign].filter(Boolean).join('. ');
}

/** A paper's words, laid over its picture at scale `s`. */
function docEl(d: Doc, box: [number, number, number, number], s: number): HTMLElement {
  const [l, t, r, b] = box;
  const cls = ['doc', d.hand ? 'hand' : '', d.caps ? 'caps' : '', d.paper === 'receipt' ? 'rc' : '', d.paper === 'a4stamp' ? 'formal' : ''].filter(Boolean).join(' ');
  const el = div(cls);
  Object.assign(el.style, { left: `${l * s}px`, top: `${t * s}px`, width: `${(r - l) * s}px`, height: `${(b - t) * s}px`, fontSize: `${Math.round(s * (SHEET[d.paper]?.type ?? TYPE[d.paper]) * (d.hand ? 1.25 : 1))}px` });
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
  if (d.hand && d.writer) { const w = SCRIPTS[d.writer], px = parseFloat(el.style.fontSize) * w.size; Object.assign(el.style, { fontFamily: w.font, fontWeight: String(w.weight), fontSize: `${Math.round(px)}px`, transform: `skewX(${w.slant}deg)` }); }
  // On a ruled page the hand keeps to the lines; it is fitted by size, not spacing.
  const step = SHEET[d.paper]?.step;
  if (step && d.hand) el.style.lineHeight = `${step * s}px`;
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
const winTitle = (w: Win) => (w.kind === 'mail' ? 'Почта' : w.kind === 'web' ? 'Круг — Браузер' : w.kind === 'view' ? w.file!.name : w.folder ?? 'Проводник');
const appName = (w: Win) => (w.kind === 'mail' ? 'Почта' : w.kind === 'web' ? 'Браузер' : w.kind === 'view' ? 'Просмотр' : 'Документы');
const winIcon = (w: Win) => (w.kind === 'mail' ? SVG.mail(16) : w.kind === 'web' ? SVG.web(16) : w.kind === 'view' ? SVG.file(ext(w.file!.name), 14) : SVG.folder(16));
/** A pixel arrow pointing left, `u` screen px to its pixel, outlined dark; the lower half a shade darker. */
const ARROW = ['.....##.....', '....###.....', '...####.....', '..##########', '.###########', '############', '.###########', '..##########', '...####.....', '....###.....', '.....##.....'];
export function pixelArrow(u: number) {
  const h = ARROW.length, w = ARROW[0].length, W = (w + 2) * u, H = (h + 2) * u;
  const on = (x: number, y: number) => ARROW[y]?.[x] === '#';
  let ink = '', fill = '';
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    const r = `x="${(x + 1) * u}" y="${(y + 1) * u}" width="${u}" height="${u}"`;
    if (on(x, y)) fill += y > h / 2 ? `<rect ${r} fill="#b8893e"/>` : `<rect class="f" ${r} fill="#f2d48a"/>`;
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) ink += `<rect ${r}/>`;
  }
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g fill="#0a0612">${ink}</g>${fill}</svg>`;
}

// ---- prints under the scanner ----

const PRINT_ART = import.meta.glob('./prints/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const PRINT_IMG: Record<string, HTMLImageElement> = {};
for (const [path, url] of Object.entries(PRINT_ART)) { const i = new Image(); i.src = url; PRINT_IMG[path.slice(9, -4)] = i; }
/** A glove leaves no ridges, only the weave of its cloth in the shape of a fingertip. */
const GLOVE = (() => {
  const c = document.createElement('canvas'); c.width = 38; c.height = 56;
  const g = c.getContext('2d')!; g.fillStyle = '#fff';
  for (let y = 0; y < 56; y++) for (let x = 0; x < 38; x++) {
    const e = ((x - 19) / 18) ** 2 + ((y - 28) / 27) ** 2;
    if (e > 1) continue;
    const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    if ((x + y) % 3 === 0 && (x - y + 99) % 6 < 3 && h - Math.floor(h) > e * 0.7) g.fillRect(x, y, 1, 1);
  }
  return c;
})();
const spriteOf = (n: string): CanvasImageSource | null => (n === 'glove' ? GLOVE : PRINT_IMG[n]?.complete ? PRINT_IMG[n] : null);

/** Each touched thing's outline on a picture, as a white mask the size of the picture (art px). */
const MASKS = new Map<string, HTMLCanvasElement[]>();
function touchMasks(view: string) {
  let ms = MASKS.get(view);
  if (!ms) {
    ms = (TOUCH[view] ?? []).map((t) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.beginPath();
      t.poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath(); g.fill();
      return c;
    });
    MASKS.set(view, ms);
  }
  return ms;
}
const scratch = new Map<string, HTMLCanvasElement>();
function scratchCanvas(key: string, w: number, h: number) {
  let c = scratch.get(key);
  if (!c || c.width !== w || c.height !== h) { c = document.createElement('canvas'); c.width = w; c.height = h; scratch.set(key, c); }
  return c;
}
/**
 * One print as the lens shows it: the fingertip turned and squashed to lie on its thing, the part that
 * did not touch faded out, clipped to the thing's outline (magnified with the picture), in one colour.
 */
function printLayer(m: ScanMark, lx: number, ly: number, flipW: number, mask: HTMLCanvasElement | undefined, sx: number, sy: number, Z: number, cw: number, ch: number, col: string, k = 1) {
  const c = scratchCanvas('print', cw, ch);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, cw, ch);
  const im = spriteOf(m.sprite);
  if (!im) return c;
  const w = (im as HTMLImageElement).width, h = (im as HTMLImageElement).height;
  g.save();
  g.translate(Math.round(lx), Math.round(ly));
  g.rotate(flipW ? -m.rot : m.rot);
  g.scale(m.sq * k, k);
  // Shrunk to a fingertip's size the ridges go soft, as a real print's do at a glance.
  g.imageSmoothingEnabled = k < 1;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, -w / 2, -h / 2);
  g.imageSmoothingEnabled = false;
  if (m.cut > 0) {
    // The side of the finger that barely touched.
    const dx = Math.cos(m.cutA), dy = Math.sin(m.cutA);
    const gr = g.createLinearGradient(-dx * h / 2, -dy * h / 2, dx * h / 2, dy * h / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1 - m.cut, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = gr; g.fillRect(-w, -h, w * 2, h * 2);
  }
  g.restore();
  // Only where the thing is.
  if (mask) {
    g.globalCompositeOperation = 'destination-in';
    if (flipW) { g.save(); g.translate(cw, 0); g.scale(-1, 1); g.drawImage(mask, flipW - (sx + cw / Z), sy, cw / Z, ch / Z, 0, 0, cw, ch); g.restore(); }
    else g.drawImage(mask, sx, sy, cw / Z, ch / Z, 0, 0, cw, ch);
  }
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = col; g.fillRect(0, 0, cw, ch);
  g.globalCompositeOperation = 'source-over';
  return c;
}

/** The print pictures' width, px: a print drawn `fw` art px wide is this scaled to fw × the picture's scale. */
const PRINT_W = 40;

/** The picture's pixels as drawn unmirrored (art px). */
function picOf(c: HTMLCanvasElement, flipW: number): ImageData {
  const g = c.getContext('2d')!;
  const d = g.getImageData(0, 0, W, H);
  if (!flipW) return d;
  const o = new ImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = (y * W + x) * 4, b = (y * W + (flipW - 1 - x)) * 4;
    if (flipW - 1 - x < 0 || flipW - 1 - x >= W) continue;
    for (let k = 0; k < 4; k++) o.data[a + k] = d.data[b + k];
  }
  return o;
}
const PLANES = new WeakMap<ScanMark, HTMLCanvasElement>();
/**
 * The one face of its thing a print lies on: from its middle, out over pixels of much the same colour,
 * within the thing's outline — so it stops at an edge, a highlight line or whatever stands on the thing,
 * and never folds round onto the next face. Small specks inside are closed over.
 */
function planeOf(m: ScanMark, outline: HTMLCanvasElement | undefined, pic: ImageData | null): HTMLCanvasElement | undefined {
  if (!outline || !pic) return outline;
  const had = PLANES.get(m);
  if (had) return had;
  const og = outline.getContext('2d')!;
  const r = Math.ceil(m.fw * 1.6) + 2;
  const x0 = Math.max(0, Math.round(m.x) - r), y0 = Math.max(0, Math.round(m.y) - r);
  const x1 = Math.min(W - 1, Math.round(m.x) + r), y1 = Math.min(H - 1, Math.round(m.y) + r);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const ins = og.getImageData(x0, y0, bw, bh).data;
  const at = (x: number, y: number) => (y * W + x) * 4;
  const inside = (x: number, y: number) => ins[((y - y0) * bw + (x - x0)) * 4 + 3] > 128;
  // The face's colour: the middle of the pixels round the print's middle.
  const cx = Math.round(m.x), cy = Math.round(m.y);
  const near: number[][] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = cx + dx, y = cy + dy;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && inside(x, y)) { const i = at(x, y); near.push([pic.data[i], pic.data[i + 1], pic.data[i + 2]]); }
  }
  if (!near.length) return outline;
  const med = [0, 1, 2].map((k) => near.map((c) => c[k]).sort((a, b) => a - b)[near.length >> 1]);
  const same = (x: number, y: number) => { const i = at(x, y); return Math.abs(pic.data[i] - med[0]) + Math.abs(pic.data[i + 1] - med[1]) + Math.abs(pic.data[i + 2] - med[2]) < 70; };
  const on = new Uint8Array(bw * bh);
  const q: [number, number][] = [];
  const seed = (x: number, y: number) => { const k = (y - y0) * bw + (x - x0); if (!on[k] && inside(x, y) && same(x, y)) { on[k] = 1; q.push([x, y]); } };
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy; if (x >= x0 && x <= x1 && y >= y0 && y <= y1) seed(x, y); }
  while (q.length) {
    const [x, y] = q.pop()!;
    if (x > x0) seed(x - 1, y); if (x < x1) seed(x + 1, y); if (y > y0) seed(x, y - 1); if (y < y1) seed(x, y + 1);
  }
  // Close the specks: grow by one, then give back one, never past the outline.
  const grow = (src: Uint8Array, want: number) => {
    const out = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      let n = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < bw && yy < bh && src[yy * bw + xx]) n++; }
      out[y * bw + x] = want ? +(n > 0) : +(n === 5);
    }
    return out;
  };
  const closed = grow(grow(on, 1), 0);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(bw, bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if ((closed[y * bw + x] || on[y * bw + x]) && inside(x + x0, y + y0)) img.data[(y * bw + x) * 4 + 3] = 255;
  g.putImageData(img, x0, y0);
  PLANES.set(m, c);
  return c;
}
/**
 * Reading a print: a ring of the picture's own pixels round it, a dark track and an amber arc filling
 * clockwise from the top.
 */
function pixelRing(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, prog: number) {
  const x0 = Math.round(cx), y0 = Math.round(cy);
  const n = Math.round(r * 2 * Math.PI * 1.5);
  const done = new Set<string>();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = x0 + Math.round(Math.sin(a) * r), y = y0 - Math.round(Math.cos(a) * r);
    const key = `${x},${y}`;
    if (done.has(key)) continue;
    done.add(key);
    const on = i / n <= prog;
    g.fillStyle = 'rgba(8,4,2,0.85)';
    g.fillRect(x - 1, y - 1, 3, 3);
    g.fillStyle = on ? '#ffc848' : 'rgba(120,100,160,0.55)';
    g.fillRect(x, y, 1, 1);
  }
  for (const key of done) {
    const [x, y] = key.split(',').map(Number);
    const a = Math.atan2(x - x0, -(y - y0));
    const on = ((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) <= prog;
    g.fillStyle = on ? '#ffc848' : 'rgba(120,100,160,0.55)';
    g.fillRect(x, y, 1, 1);
  }
}

// ---- the mouse hint: hold the left button on a print ----

const LMB_STORE = 'city.learned.lmb';
let lmbLifts = Number(localStorage.getItem(LMB_STORE) ?? 0);
let lmbEl: HTMLDivElement | null = null;
let lmbCv: HTMLCanvasElement | null = null;
let lmbShown: { on: boolean; down: boolean } = { on: false, down: false };
/** The pixel mouse on the left while the light is on an unread print; gone for good once two are read. */
function mouseHint(on: ScanMark | null, down: boolean) {
  const show = !!on && lmbLifts < 2;
  if (!lmbEl) {
    lmbEl = div('lmbh');
    lmbCv = mouseCanvas(false);
    // HOLD on the left of the mouse, what it does on the right: as in the controls list.
    const say = div('say', 'Снять отпечаток');
    lmbEl.append(wordCanvas('HOLD', 4), lmbCv, say);
    document.body.append(lmbEl);
  }
  if (show !== lmbShown.on) lmbEl.classList.toggle('on', show);
  if (down !== lmbShown.down) { const f = mouseCanvas(down); const g = lmbCv!.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, f.width, f.height); g.drawImage(f, 0, 0); }
  lmbShown = { on: show, down };
}
function liftHint() {
  lmbLifts++;
  localStorage.setItem(LMB_STORE, String(lmbLifts));
}

// ---- the torn paper: its sheet with the words in ink, its scraps, the mouse hints ----

/** Canvas units per art px on a torn sheet: the hand's ink is twice as fine as the paper's pixels. */
const INK = 2;
/** One wheel step, degrees; a scrap within one step of straight falls in. */
const TURN = 15;
/** How near its place a scrap must be let go to fall in, art px. */
const SNAP = 8;
const norm = (a: number) => { const r = ((a % 360) + 540) % 360 - 180; return r === -180 ? 180 : r; };
/** Where the hand writes on each sheet (art px): the first line's baseline, the step, the margins. On the notepad page these are its printed rules. */
const RULED: Record<'note' | 'a4', { first: number; step: number; left: number; right: number; bottom: number }> = {
  note: { first: 28, step: 9, left: 14, right: 101, bottom: 166 },
  a4: { first: 20, step: 9, left: 9, right: 95, bottom: 150 },
};
/** The hands papers are written in, by `writer`: the usual one, and those told from it at a glance (staged.ts). */
const PLAIN = "'Segoe Print', 'Ink Free', 'Bradley Hand', cursive";
const SCRIPTS = [
  { font: PLAIN, weight: 400, size: 1, slant: 0 },
  { font: `Caveat, ${PLAIN}`, weight: 700, size: 1.25, slant: -14 },
  { font: `Caveat, ${PLAIN}`, weight: 700, size: 1.1, slant: 10 },
  { font: PLAIN, weight: 700, size: 0.85, slant: -8 },
];
const INKED = new WeakMap<Doc, HTMLCanvasElement>();
/** The whole sheet as it was before it was torn: Pixellab's paper, and the words written on it in pen. */
function inkedSheet(doc: Doc): HTMLCanvasElement {
  const got = INKED.get(doc);
  if (got) return got;
  const kind = doc.paper === 'note' ? 'note' : 'a4';
  const im = IMG[`sheet-${kind}`];
  const ready = im.complete && im.naturalWidth > 0;
  const w = ready ? im.naturalWidth : kind === 'note' ? 106 : 104, h = ready ? im.naturalHeight : kind === 'note' ? 172 : 157;
  const c = document.createElement('canvas');
  c.width = w * INK; c.height = h * INK;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  if (ready) g.drawImage(im, 0, 0, c.width, c.height);
  else { g.fillStyle = '#f4efe6'; g.fillRect(0, 0, c.width, c.height); }
  // The words: laid out on the lines in a handwriting face, then made hard-edged ink pixels.
  const R = RULED[kind];
  const ink = document.createElement('canvas');
  ink.width = c.width; ink.height = c.height;
  const k = ink.getContext('2d')!;
  const px = Math.round(R.step * INK * (doc.caps ? 0.78 : 1.05));
  const own = SCRIPTS[doc.writer ?? 0];
  const face = (scale = 1) => doc.caps ? `700 ${Math.round(px * scale)}px 'Segoe UI', Arial, sans-serif` : `${own.weight} ${Math.round(px * scale * own.size)}px ${own.font}`;
  k.fillStyle = '#000';
  k.textBaseline = 'alphabetic';
  const L = R.left * INK, Rt = R.right * INK;
  const ROWS = Math.floor((R.bottom - R.first) / R.step) + 1;
  type Ln = { text: string; align: 'left' | 'center' | 'right'; scale: number; rows: number };
  /** Words wrapped to the width; a blank paragraph is an empty line. `rows` — how many ruled lines one line of it takes. */
  const wrap = (text: string, align: Ln['align'], scale: number, rows = 1): Ln[] => {
    k.font = face(scale);
    const out: Ln[] = [];
    for (const para of (doc.caps ? text.toUpperCase() : text).split('\n')) {
      if (!para.trim()) { out.push({ text: '', align, scale, rows: 1 }); continue; }
      let cur = '';
      for (const word of para.split(/\s+/)) {
        const next = cur ? `${cur} ${word}` : word;
        if (k.measureText(next).width > Rt - L && cur) { out.push({ text: cur, align, scale, rows }); cur = word; } else cur = next;
      }
      if (cur) out.push({ text: cur, align, scale, rows });
    }
    return out;
  };
  const head: Ln[] = [];
  for (const m of doc.meta ?? []) head.push(...wrap(m, 'right', 0.8));
  if (doc.meta?.length) head.push({ text: '', align: 'left', scale: 1, rows: 1 });
  if (doc.to) head.push(...wrap(doc.to, 'left', 1));
  if (doc.title) head.push(...wrap(doc.title, 'center', 1.1), { text: '', align: 'left', scale: 1, rows: 1 });
  const rowsOf = (ls: Ln[]) => ls.reduce((a, l) => a + l.rows, 0);
  // The words fill the page, whatever their length: a short note is scrawled big, across two or three
  // ruled lines a line, so every scrap of it carries some of them; a long one keeps to the rules.
  let body: Ln[] = [], sign: Ln[] = [];
  for (const m of [3, 2.5, 2, 1.5, 1]) {
    const sc = m === 1 ? 1 : 0.55 * m + 0.35;
    const r = Math.ceil(m);
    body = wrap(doc.body, 'left', sc, r);
    sign = doc.sign ? wrap(doc.sign, 'right', Math.min(sc, 1.4), Math.min(r, 2)) : [];
    if (rowsOf(head) + rowsOf(body) + rowsOf(sign) + (sign.length ? 1 : 0) <= ROWS) break;
  }
  // What is left over is spread between the lines, and the signature goes to the foot of the page.
  const spare = Math.max(0, ROWS - rowsOf(head) - rowsOf(body) - rowsOf(sign));
  const loose = body.length > 1 && spare - (sign.length ? 1 : 0) >= body.length - 1;
  let line = 0;
  const draw = (l: Ln) => {
    line += l.rows;
    if (!l.text || R.first + (line - 1) * R.step > R.bottom) return;
    k.font = face(l.scale);
    const wd = k.measureText(l.text).width;
    const x = l.align === 'center' ? (L + Rt - wd) / 2 : l.align === 'right' ? Rt - wd : L;
    k.fillText(l.text, x, (R.first + (line - 1) * R.step) * INK - Math.round(INK * 1.5));
  };
  head.forEach(draw);
  body.forEach((l, i) => { draw(l); if (loose && i < body.length - 1 && l.text) line++; });
  if (sign.length) { line = Math.max(line + 1, ROWS - rowsOf(sign)); sign.forEach(draw); }
  // Hard edges: a pixel is ink or paper. The pen's blue, a shade lighter where it ran thin.
  const id = k.getImageData(0, 0, ink.width, ink.height), a = id.data;
  const pen = doc.caps ? [38, 38, 44] : [30, 48, 128];
  for (let i = 0; i < a.length; i += 4) {
    const on = a[i + 3] >= 110;
    const thin = a[i + 3] < 190;
    a[i] = pen[0] + (thin ? 18 : 0); a[i + 1] = pen[1] + (thin ? 18 : 0); a[i + 2] = pen[2] + (thin ? 24 : 0);
    a[i + 3] = on ? 255 : 0;
  }
  k.putImageData(id, 0, 0);
  g.drawImage(ink, 0, 0);
  if (ready && document.fonts.status === 'loaded') INKED.set(doc, c);
  return c;
}

/** One scrap: the sheet cut to its outline, a white rim of torn fibres along the tears, a crease or two from the bin. */
function scrapCanvas(sheet: HTMLCanvasElement, cut: { pts: [number, number][]; cx: number; cy: number }, i: number) {
  const c = document.createElement('canvas');
  c.width = sheet.width; c.height = sheet.height;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const W = sheet.width / INK, H = sheet.height / INK;
  let n = (i * 2654435761 + 97) >>> 0;
  const rnd = () => ((n = (n * 1103515245 + 12345) >>> 0) / 4294967296);
  g.save();
  g.beginPath();
  cut.pts.forEach(([x, y], j) => (j ? g.lineTo(x * INK, y * INK) : g.moveTo(x * INK, y * INK)));
  g.closePath();
  g.clip();
  g.drawImage(sheet, 0, 0);
  /** One art px, on the art grid. */
  const dot = (x: number, y: number, col: string) => { g.fillStyle = col; g.fillRect(Math.floor(x) * INK, Math.floor(y) * INK, INK, INK); };
  // Creases: crumpled in a fist and thrown away — a fold line, dark on one side and lit on the other.
  for (let f = 0; f < 1; f++) {
    const ang = rnd() * Math.PI, len = 60;
    const dx = Math.cos(ang), dy = Math.sin(ang), ox = cut.cx + (rnd() - 0.5) * 10, oy = cut.cy + (rnd() - 0.5) * 10;
    for (let t = -len; t < len; t += 1) {
      const x = ox + dx * t, y = oy + dy * t;
      dot(x, y, 'rgba(70,60,50,0.07)');
      dot(x - dy, y + dx, 'rgba(255,255,255,0.18)');
    }
  }
  // The torn edges: paper fibres show white where it was ripped. Not on the sheet's own straight edges.
  const onBorder = ([x, y]: [number, number]) => x < 0.5 || y < 0.5 || x > W - 0.5 || y > H - 0.5;
  // Where the pen went, the ink runs right to the tear: no white rim over the words.
  const px = sheet.getContext('2d')!.getImageData(0, 0, sheet.width, sheet.height).data;
  const inked = (x: number, y: number) => {
    for (let sy = 0; sy < INK; sy++) for (let sx = 0; sx < INK; sx++) {
      const i = ((Math.floor(y) * INK + sy) * sheet.width + Math.floor(x) * INK + sx) * 4;
      if (px[i + 2] - px[i] > 60 && px[i + 1] < 120) return true;
    }
    return false;
  };
  const P = cut.pts;
  for (let j = 0; j < P.length; j++) {
    const a = P[j], b = P[(j + 1) % P.length];
    if (onBorder(a) && onBorder(b)) continue;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t <= len; t += 0.5) {
      const x = a[0] + ((b[0] - a[0]) * t) / len, y = a[1] + ((b[1] - a[1]) * t) / len;
      // A step in toward the middle, so the rim sits on the scrap.
      const ix = x + Math.sign(cut.cx - x) * 0.6, iy = y + Math.sign(cut.cy - y) * 0.6;
      if (rnd() < 0.85 && !inked(ix, iy)) dot(ix, iy, '#fffdf6');
    }
  }
  g.restore();
  return c;
}

/** HOLD + left button to move a scrap, the wheel to turn it: shown under the table until three scraps are laid in, then both go. */
const TORN_STORE = 'city.learned.torn';
const tornHints = (() => {
  const NEED = 3;
  let placed = Number(JSON.parse(localStorage.getItem(TORN_STORE) ?? '{}').placed ?? 0);
  let box: HTMLDivElement | null = null;
  let mouse: HTMLCanvasElement | null = null;
  const row = (parts: HTMLElement[], say: string) => {
    const r = div('trow');
    r.append(...parts, div('say', say));
    return r;
  };
  return {
    el() {
      box = div('tornh');
      mouse = mouseCanvas(false);
      box.append(row([wordCanvas('HOLD', 4), mouse], 'Перенести'), row([mouseCanvas(false, 3, 'wheel')], 'Повернуть'));
      if (placed >= NEED) box.classList.add('gone');
      return box;
    },
    down(on: boolean) {
      if (!mouse) return;
      const f = mouseCanvas(on), g = mouse.getContext('2d')!;
      // The canvas still carries the scale it was drawn at: draw the new one pixel for pixel.
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, mouse.width, mouse.height);
      g.drawImage(f, 0, 0);
    },
    /** A scrap laid in its place. After the third the hands know it: both hints fade out together. */
    placed() {
      placed++;
      localStorage.setItem(TORN_STORE, JSON.stringify({ placed }));
      const b = box;
      if (placed === NEED && b) { b.classList.add('fade'); setTimeout(() => b.classList.add('gone'), 600); }
    },
  };
})();

/** The scraps of a torn sheet (art px): each one's outline and its middle. The tears go jagged through a grid of nodes, shared by neighbours. */
function tearLines(seedOf: Item, w: number, h: number, cols: number, rows: number) {
  let n = (seedOf.name.length * 7919 + Math.round(w * 31 + h)) >>> 0;
  const rnd = () => ((n = (n * 1103515245 + 12345) >>> 0) / 4294967296);
  const node: [number, number][][] = [];
  for (let i = 0; i <= cols; i++) {
    node.push([]);
    for (let j = 0; j <= rows; j++) {
      const inX = i > 0 && i < cols, inY = j > 0 && j < rows;
      node[i].push([(i * w) / cols + (inX ? (rnd() - 0.5) * w * 0.12 : 0), (j * h) / rows + (inY ? (rnd() - 0.5) * h * 0.1 : 0)]);
    }
  }
  const edges = new Map<string, [number, number][]>();
  /** The jagged line from node a to node b (inner points only), the same for both scraps beside it. */
  const edge = (a: [number, number], b: [number, number], border: boolean) => {
    const k = `${a}|${b}`, rk = `${b}|${a}`;
    if (edges.has(k)) return edges.get(k)!;
    if (edges.has(rk)) return [...edges.get(rk)!].reverse();
    const pts: [number, number][] = [];
    if (!border) {
      const steps = 6, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      for (let t = 1; t < steps; t++) { const j = (rnd() - 0.5) * 3.2; pts.push([a[0] + (dx * t) / steps - (dy / len) * j, a[1] + (dy * t) / steps + (dx / len) * j]); }
    }
    edges.set(k, pts);
    return pts;
  };
  const out: { pts: [number, number][]; cx: number; cy: number }[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const A = node[i][j], B = node[i + 1][j], C = node[i + 1][j + 1], D = node[i][j + 1];
    const pts: [number, number][] = [A, ...edge(A, B, j === 0), B, ...edge(B, C, i + 1 === cols), C, ...edge(C, D, j + 1 === rows), D, ...edge(D, A, i === 0)];
    out.push({ pts, cx: pts.reduce((a, p) => a + p[0], 0) / pts.length, cy: pts.reduce((a, p) => a + p[1], 0) / pts.length });
  }
  return out;
}

/** A garment in its owner's colour and in the light of where it hangs; a print with the two of them on it. */
function dressed(d: Item, im: CanvasImageSource): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
  [c.width, c.height] = SIZE[d.art];
  g.drawImage(im, 0, 0);
  if (d.faces) {
    const [x0, y0, x1, y1] = WINDOW[d.art]!, w = x1 - x0, tall = Math.round(w * 0.8);
    g.beginPath(); g.rect(x0, y0, w, y1 - y0); g.clip();
    g.fillStyle = '#2a2440'; g.fillRect(x0, y0, w, y1 - y0);
    d.faces.forEach((p, i) => g.drawImage(faceCanvas(p.genome, undefined, true), i ? x1 - Math.round(tall * 0.92) : x0 - Math.round(tall * 0.1), y1 - tall + (i ? 0 : 1), tall, tall));
    return c;
  }
  const a = g.getImageData(0, 0, c.width, c.height), px = a.data, onHook = d.art.startsWith('w-') && d.y < 30;
  const n = d.dye ? parseInt(d.dye.slice(1), 16) : 0, rgb = [n >> 16, (n >> 8) & 255, n & 255];
  for (let i = 0; i < px.length; i += 4) {
    if (d.dye) { const lum = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / (d.art.startsWith('h-') ? 80 : 118); for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, rgb[k] * lum); }
    else if (/^s-(heels|sneakers)|^h-(suit|trousers|overalls)/.test(d.art)) for (let k = 0; k < 3; k++) px[i + k] *= [0.72, 0.64, 0.6][k];
    // On the rack the lamp is on the right, the night on the left.
    if (onHook) { const t = Math.min(1, Math.max(0, (d.x + ((i / 4) % c.width) - 60) / 110)); for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, px[i + k] * ([0.82, 0.92, 1.12][k] * (1 - t) + [1.3, 0.96, 0.68][k] * t)); }
  }
  g.putImageData(a, 0, 0);
  return c;
}

/** The picture a thing is drawn with on its furniture, at the furniture's scale and turned as it lies. A till receipt is drawn from its own print. */
const SKINS = new WeakMap<Item, { c: HTMLCanvasElement; a: ImageData }>();
function skinOf(d: Item) {
  let got = SKINS.get(d);
  if (got) return got;
  const raw: HTMLCanvasElement | HTMLImageElement = d.art === 'receipt' && d.doc?.rc ? receiptSprite(d.doc.rc) : IMG[d.art];
  if (raw instanceof HTMLImageElement && !(raw.complete && raw.naturalWidth)) return null;
  const base = d.dye || d.faces || /^[hsw]-/.test(d.art) ? dressed(d, raw) : raw;
  const k = d.k ?? 1, rot = d.rot ?? 0;
  const [w, h] = footprint(d.art, k, rot);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  // Smaller and turned, then the edge made hard again, so it stays a pixel sprite and not a blur.
  g.imageSmoothingEnabled = k !== 1 || rot !== 0;
  g.imageSmoothingQuality = 'high';
  g.translate(w / 2, h / 2);
  g.rotate((rot * Math.PI) / 180);
  g.scale(k, k);
  g.drawImage(base, -base.width / 2, -base.height / 2);
  const a = g.getImageData(0, 0, w, h);
  for (let i = 3; i < a.data.length; i += 4) a.data[i] = a.data[i] > 110 ? 255 : 0;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.putImageData(a, 0, 0);
  got = { c, a };
  SKINS.set(d, got);
  return got;
}
export function skin(d: Item): CanvasImageSource { return skinOf(d)?.c ?? IMG[d.art]; }
function alphaFor(d: Item) { return skinOf(d)?.a ?? null; }

const RC_SPRITES = new WeakMap<Receipt, HTMLCanvasElement>();
/**
 * A till receipt lying on the furniture, 21×70 art px: the same strip as it opens — torn zigzag ends, the shop's name
 * in bold, the address, dashed rules, one pair of lines per thing bought, the bold total, the thank-you line and the barcode.
 */
function receiptSprite(r: Receipt): HTMLCanvasElement {
  let c = RC_SPRITES.get(r);
  if (c) return c;
  const w = 21, h = 70;
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, col: string, n = 1) => { g.fillStyle = col; g.fillRect(x, y, n, 1); };
  const LINE = '#232842', PAPER = '#c9d0de', SHADE = '#aab3c6', INK = '#4c536c', FAINT = '#8890a6';
  // The strip with its zigzag torn ends, outlined.
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const top = y === 1 && x % 2 === 0, bot = y === h - 2 && x % 2 === 1;
    if (top || bot) continue;
    px(x, y, x === 1 || x === w - 2 || (y >= h - 4 && x > w - 6) ? SHADE : PAPER);
  }
  const id = g.getImageData(0, 0, w, h);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && id.data[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) px(x, y, LINE);
  // The print, top to bottom.
  const L = 3, Rr = w - 4;
  let y = 4;
  const centre = (len: number, col: string) => px(Math.round((w - len) / 2), y, col, len);
  const rule = () => { for (let x = L; x <= Rr; x += 2) px(x, y, FAINT); y += 2; };
  const pair = (a: number, b: number, col = INK) => { px(L, y, col, a); px(Rr - b + 1, y, col, b); };
  centre(Math.min(13, Math.max(7, r.shop.length)), INK); y++; centre(Math.min(13, Math.max(7, r.shop.length)), INK); y += 2;
  if (r.address) { centre(11, FAINT); y += 2; }
  rule();
  pair(6, 5); y += 2; pair(7, 5); y += 2;
  rule();
  const room = h - 22 - y; // what the goods may take: the total, thanks and barcode keep the foot
  const per = Math.max(2, Math.min(4, Math.floor(room / Math.max(1, r.rows.length))));
  for (const row of r.rows.slice(0, Math.floor(room / per))) {
    pair(Math.min(12, Math.max(4, row.n.length)), 0); if (per >= 3) { y++; pair(4, 4, FAINT); }
    y += per - (per >= 3 ? 1 : 0);
  }
  rule();
  pair(6, 6); y++; pair(6, 6); y += 2;
  pair(5, 4, FAINT); y += 2;
  rule();
  y = Math.max(y, h - 15);
  centre(11, INK); y += 2;
  // The barcode, from the same digits as the one that opens.
  const digits = (r.reg + r.no).replace(/\D/g, '');
  let x = 4;
  for (let i = 0; x < w - 4; i++) { const k = +digits[i % digits.length]; if (k % 3 !== 0) for (let yy = y; yy < y + 6; yy++) px(x, yy, LINE); x += k % 2 ? 1 : 2; }
  RC_SPRITES.set(r, c);
  return c;
}
