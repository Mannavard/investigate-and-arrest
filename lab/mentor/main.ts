/**
 * The first case's opening with the mentor, over and over: the real game on a town of its own, begun at the call.
 * What was tried here is in the game now (src/city/mentor.ts). `?seed=` another town (11: a house). The night in
 * play is safe: with a seed in the address nothing of it is opened.
 */
const url = new URL(location.href);
if (!url.searchParams.has('seed')) url.searchParams.set('seed', '11');
url.searchParams.set('case', '1');
url.searchParams.set('intro', '0');
history.replaceState(null, '', url);
document.getElementById('again')!.addEventListener('click', () => location.reload());
await import('../../src/city/main');
export {};
