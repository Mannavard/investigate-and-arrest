/** How the recording's windows look, in the game's own plates and type. */
import { P } from '../frame';
export const CSS = `
body:not(.tape-up) .scan { display: none !important; }
body.tape-wait .scan:is(#bar, #side) > * { visibility: hidden; }
body.tape-up :is(#bannerWrap, #hud, #mini, #hint, #keys, #toast, #doorplate, #menu, #seed) { display: none !important; }
#tape { position: fixed; inset: 0; z-index: 20; cursor: crosshair; image-rendering: pixelated; }
.scan { position: fixed; z-index: 22; isolation: isolate; box-sizing: border-box; font: calc(var(--u) * 3.875)/calc(var(--u) * 9) 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; user-select: none; }
.scan [hidden], .scan[hidden] { display: none !important; }
.scan .am { color: ${P.glow}; } .scan .ash { color: ${P.ash}; }
.scan small, .scan .sm { font-size: calc(var(--u) * 3.2); }
.scan canvas { display: block; image-rendering: pixelated; }
.scan .ft { display: flex; justify-content: flex-end; gap: calc(var(--u) * 7); margin: 0 var(--u) var(--u); padding: 0 calc(var(--u) * 7); background: #17142a; color: ${P.ash}; font-size: calc(var(--u) * 3.4); line-height: var(--keys); white-space: nowrap; }
.scan .ft div { display: flex; align-items: center; gap: calc(var(--u) * 2.5); }
.scan .press { cursor: pointer; } .scan .press:hover { color: ${P.glow}; }

#bar { left: calc(var(--u) * 5); bottom: calc(var(--u) * 5); }
#bar .top { padding: calc(var(--u) * 2) calc(var(--u) * 7) 0; white-space: nowrap; }
#bar .play { width: calc(var(--u) * 7); height: calc(var(--u) * 7); }
#bar .rule { padding: 0 calc(var(--u) * 7); cursor: crosshair; touch-action: none; }
#bar .row { display: flex; align-items: center; gap: calc(var(--u) * 3); padding: var(--u) calc(var(--u) * 7) calc(var(--u) * 3); }
#bar #lane { flex: 1; min-width: 0; height: calc(var(--u) * 13); touch-action: none; }
#bar .ft { gap: calc(var(--u) * 4.5); padding: 0 calc(var(--u) * 5); }
#bar input { width: calc(var(--u) * 19); box-sizing: border-box; padding: 0; font: inherit; line-height: calc(var(--u) * 9); letter-spacing: inherit; text-align: center; color: ${P.glow}; background: ${P.ink}; border: 0; outline: 0; box-shadow: 0 0 0 1px ${P.slate}; user-select: text; }
#bar input:focus { box-shadow: 0 0 0 var(--u) ${P.amber}; }

#side { right: calc(var(--u) * 5); top: calc(var(--u) * 5); bottom: calc(var(--u) * 5); width: calc(var(--u) * 118); display: flex; flex-direction: column; }
#side > * { flex: none; }
#side .in { padding: 0 calc(var(--u) * 5); }
#name { padding: calc(var(--u) * 2) calc(var(--u) * 5) 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#eyes { margin: calc(var(--u) * 1.5) calc(var(--u) * 5) calc(var(--u) * 2); cursor: pointer; box-shadow: 0 0 0 var(--u) ${P.ink}; }
#signs { display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u) * 1.5) calc(var(--u) * 3); padding: 0 calc(var(--u) * 5); position: relative; font-size: calc(var(--u) * 3.3); }
#signs .f { display: flex; gap: calc(var(--u) * 2); padding: 0 calc(var(--u) * 2); background: ${P.ink}; color: ${P.steel}; cursor: pointer; white-space: nowrap; overflow: hidden; line-height: calc(var(--u) * 8.5); }
#signs .f b { font-weight: normal; color: ${P.ash}; } #signs .f.on b { color: ${P.glow}; } #signs .f:hover, #signs .f.open { box-shadow: 0 0 0 1px ${P.steel}; }
#signs .wide { grid-column: 1 / 3; display: flex; justify-content: space-between; color: ${P.ash}; line-height: calc(var(--u) * 8.5); }
#pick { position: absolute; z-index: 3; left: calc(var(--u) * 5); right: calc(var(--u) * 5); background: ${P.ink}; box-shadow: 0 0 0 var(--u) ${P.slate}; padding: calc(var(--u) * 1.5) 0; }
#pick div { display: flex; align-items: center; gap: calc(var(--u) * 2.5); padding: 0 calc(var(--u) * 3); cursor: pointer; line-height: calc(var(--u) * 8.5); color: #d9d0c4; }
#pick div:hover { background: ${P.dusk}; color: ${P.glow}; } #pick i { width: calc(var(--u) * 5); height: calc(var(--u) * 5); } #pick span { margin-left: auto; color: ${P.amber}; font-size: calc(var(--u) * 3); }
#side #goal { flex: 1; min-height: 0; display: flex; flex-direction: column; margin: calc(var(--u) * 2) calc(var(--u) * 5) 0; font-size: calc(var(--u) * 3.4); line-height: calc(var(--u) * 7.5); }
#goal .who { display: flex; gap: calc(var(--u) * 3); align-items: center; padding: calc(var(--u) * 2); background: #2f2618; }
#goal .t { flex: 1; min-width: 0; } #goal .x { align-self: start; padding: 0 calc(var(--u) * 2); }
#goal .turn { display: flex; justify-content: space-between; align-items: center; min-height: calc(var(--u) * 16); font-size: calc(var(--u) * 3.1); color: #d9d0c4; border-bottom: var(--u) solid ${P.dusk}; white-space: nowrap; }
#goal .turn > div { display: flex; align-items: center; gap: calc(var(--u) * 1.5); }
#goal .steps { flex: 1; min-height: 0; overflow-y: auto; padding: calc(var(--u) * 2) 0; scrollbar-width: thin; scrollbar-color: ${P.slate} transparent; }
#goal .steps a { color: ${P.glow}; cursor: pointer; margin-right: calc(var(--u) * 3); white-space: nowrap; } #goal .steps a:hover { color: #fff; }
#goal .step { display: flex; gap: calc(var(--u) * 3); padding: calc(var(--u) * 1) calc(var(--u) * 2); color: #d9d0c4; } #goal .step b { font-weight: normal; color: ${P.ash}; }
#goal .step.on { background: ${P.dusk}; } #goal .step.on b { color: ${P.glow}; }
#tabs { display: flex; justify-content: space-between; margin: calc(var(--u) * 3) calc(var(--u) * 5) 0; border-bottom: var(--u) solid ${P.dusk}; font-size: calc(var(--u) * 3.4); white-space: nowrap; }
#tabs span { cursor: pointer; color: ${P.ash}; margin-bottom: calc(var(--u) * -1); } #tabs span:hover { color: ${P.bone}; } #tabs .on { color: ${P.glow}; border-bottom: var(--u) solid ${P.amber}; }
#side #list { flex: 1; min-height: 0; overflow-y: auto; padding: calc(var(--u) * 3) calc(var(--u) * 5); scrollbar-width: thin; scrollbar-color: ${P.slate} transparent; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: calc(var(--u) * 2); }
.card { position: relative; cursor: pointer; text-align: center; font-size: calc(var(--u) * 3); line-height: calc(var(--u) * 7); color: ${P.ash}; }
.card canvas { width: 100%; height: auto; box-shadow: inset 0 0 0 1px ${P.slate}; }
.card .pic { box-shadow: 0 0 0 1px ${P.steel}; } .card:hover .pic, .card.on .pic { box-shadow: 0 0 0 var(--u) ${P.amber}; } .card:hover, .card.on { color: ${P.glow}; }
.card.wait { visibility: hidden; }
.fly { position: fixed; z-index: 40; pointer-events: none; image-rendering: pixelated; box-shadow: 0 0 0 var(--u) ${P.amber}; }
.card.off .pic { opacity: .45; } .card.landed .pic { animation: landed .7s ease-out; }
@keyframes landed { from { box-shadow: 0 0 0 var(--u) ${P.amber}; } to { box-shadow: 0 0 0 1px ${P.steel}; } }
.line { display: flex; gap: calc(var(--u) * 3); margin-bottom: calc(var(--u) * 3); cursor: pointer; font-size: calc(var(--u) * 3.3); line-height: calc(var(--u) * 7); color: ${P.ash}; }
.line .pic { flex: none; width: calc(var(--u) * 21); height: calc(var(--u) * 21); box-shadow: 0 0 0 1px ${P.steel}; } .line:hover .pic { box-shadow: 0 0 0 var(--u) ${P.amber}; } .line b { font-weight: normal; color: ${P.glow}; }
.empty { color: ${P.steel}; font-size: calc(var(--u) * 3.4); line-height: calc(var(--u) * 8); text-wrap: balance; }
#under { display: flex; justify-content: space-between; padding: 0 calc(var(--u) * 5) var(--u); font-size: calc(var(--u) * 3.3); color: ${P.ash}; min-height: calc(var(--u) * 9); white-space: nowrap; }
#side .ft { justify-content: space-between; padding: 0 calc(var(--u) * 4); gap: 0; font-size: calc(var(--u) * 3.1); } #side .ft div { gap: calc(var(--u) * 1.5); }

#win { z-index: 24; }
#win .two { display: flex; gap: calc(var(--u) * 7); padding: calc(var(--u) * 7); }
#win .pic { flex: none; box-shadow: 0 0 0 var(--u) ${P.steel}, 0 0 0 calc(var(--u) * 2) ${P.ink}; }
#win .words { width: calc(var(--u) * 80); }
#win .words p { margin: 0 0 calc(var(--u) * 2.5); line-height: calc(var(--u) * 7.5); font-size: calc(var(--u) * 3.6); color: #d9d0c4; text-wrap: balance; }
#win .words .nm { font-size: calc(var(--u) * 3.875); color: ${P.glow}; }
#win .ft { justify-content: space-between; }
#tip, #sign, .way { padding: 0 calc(var(--u) * 5); font-size: calc(var(--u) * 3.4); line-height: calc(var(--u) * 11); white-space: nowrap; color: ${P.ash}; }
#tip, #sign { pointer-events: none; } #tip { z-index: 30; }
#goal .none { padding: 0 calc(var(--u) * 2) calc(var(--u) * 2); }
#goal .doors { flex: none; padding: calc(var(--u) * 2) calc(var(--u) * 2) calc(var(--u) * 3); border-top: var(--u) solid ${P.dusk}; line-height: calc(var(--u) * 7); text-wrap: pretty; } #goal .door { display: flex; justify-content: space-between; gap: calc(var(--u) * 3); line-height: calc(var(--u) * 9); color: #d9d0c4; } #goal .door > span + span { color: ${P.amber}; } #goal .door:hover > span { color: ${P.glow}; }
#teach { left: calc(var(--u) * 5); top: calc(var(--u) * 5); padding: 0 calc(var(--u) * 5); display: flex; align-items: center; gap: calc(var(--u) * 3); line-height: calc(var(--u) * 15); font-size: calc(var(--u) * 3.6); white-space: nowrap; pointer-events: none; }
.way { cursor: pointer; padding: 0 calc(var(--u) * 3); } .way:hover, .way.lit { color: ${P.glow}; } .way.lit { box-shadow: 0 0 0 var(--u) ${P.amber}; }
`;
