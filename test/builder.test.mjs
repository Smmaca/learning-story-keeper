import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../src/builder.js');

const png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==', 'base64')]);
const story = (title, date, by, body, com = '') => `<div class="export-message"><h2>${title}</h2>\n<span class="creation">Created on:<b>${date}</b>by<b>${by}</b></span> \n<div class="messagebox">${body}</div>${com}\n<div class="storysplitterimg"></div>\n</div class="export-message">`;
const wrap = (name, ...s) => `<html><body><div id="container"><h1>${name} 's Learning Story</h1>${s.join('')}</div></body></html>`;
const img = (f, style = 'width: 46%;') => `<img src="sites/x/story/${f}" alt="" style="${style}">`;
const files = (html, ...names) => new Map([['Export/page.html', { blob: async () => new Blob([html]) }], ...names.map(n => [`Export/sites/x/story/${n}`, { blob: async () => png }])]);
const opts = { title: 'Site', place: '', fonts: true, assets: { 'site.js': 'x' }, makeCover: async () => null };
const text = async (r, p) => (await r.entries.find(e => e.path === p).blob.text());

test('sorts stories, tells kinds apart and names the child', () => {
  const b = B.parse(wrap('Mia  Rose Tan', story('Mia&#39;s day', '3/02/2025 9:00:00 am', 'A', img('1.png')), story('Miami trip', '14/03/2026 12:05:00 pm', 'B', img('1.png') + img('2.png')), story('Closed', '14/03/2026 12:05:00 am', 'C', '<p>Hi</p>')));
  assert.equal(b.first, 'Mia');
  assert.deepEqual(b.stories.map(s => [s.title, s.kind]), [['Miami trip', 'group'], ['Closed', 'notice'], ["Mia's day", 'child']]);
});
test('reads US dates when the file shows the month comes first', () => {
  const b = B.parse(wrap('Mia Tan', story('One', '2/3/2026 1:00:00 pm', 'A', ''), story('Two', '2/28/2026 1:00:00 pm', 'A', '')));
  assert.deepEqual(b.stories.map(s => s.slug), ['2026-02-28-two', '2026-02-03-one']);
});
test('stories with the same or no usable title get their own pages', () => {
  const b = B.parse(wrap('Mia Tan', ...['Daily Log', 'Daily Log', '🎨', '🎨'].map(t => story(t, '1/02/2026 1:00:00 pm', 'A', ''))));
  assert.equal(new Set(b.stories.map(s => s.slug)).size, 4);
});
test('keeps the styling, drops anything that runs code', async () => {
  const body = `<p style="color: rgb(255, 0, 0); font-family: Kalam, cursive;" onclick="bad()">Red &amp; bold</p><script>bad()</script><a href="javascript:bad()">x</a><iframe src="https://evil.example"></iframe>`;
  const b = await B.open(files(wrap('Mia Tan', story('T', '1/02/2026 1:00:00 pm', 'A', body))));
  const p = await text(await B.build(b, b.stories, opts), 'stories/2026-02-01-t.html');
  assert.match(p, /<p style="color: rgb\(255, 0, 0\); font-family: Kalam, cursive;">Red &amp; bold<\/p>/);
  assert.match(p, /family=Kalam/);
  assert.doesNotMatch(p, /bad\(\)|evil/);
});
test('photos, attachments, video, comments and missing photos', async () => {
  const body = `<p>${img('a.png', 'width: 30%;')}${img('lost.png')}</p><a href="sites/x/story/n.pdf">n.pdf</a><video src="sites/x/story/v.mp4"></video>`;
  const com = '<div class="commentcontainer">Comments:</div class="commentcontainer"><div class="comment"><p>Lovely &lt;3</p>Written By Pat O&#39;Neil 2/02/2026 10:41:02 am</div class="comment"><div class="comment"><p>Yes</p>Written By Sam 3/02/2026 10:41:02 am</div class="comment">';
  const b = await B.open(files(wrap('Mia Tan', story('T', '1/02/2026 1:00:00 pm', 'A', body, com)), 'a.png', 'n.pdf', 'v.mp4'));
  const r = await B.build(b, b.stories, opts), p = await text(r, 'stories/2026-02-01-t.html');
  assert.deepEqual(r.missing, ['sites/x/story/lost.png']);
  assert.match(p, /style="width:30%" href="\.\.\/photos\/2026-02-01-t\/01\.png"><img [^>]*width="3" height="2"/);
  assert.match(p, /Open attachment \(PDF\)/); assert.match(p, /<video src="\.\.\/files\/2026-02-01-t-2\.mp4"/);
  assert.match(p, /Lovely &lt;3.*Pat O&#39;Neil, 2 February 2026.*Sam, 3 February/s);
  for (const [, u] of p.matchAll(/(?:href|src)="\.\.\/([^"]+)"/g)) assert.ok(u.startsWith('assets/') || r.entries.some(e => e.path === u), u);
});
test('several years get year links, one year gets month links', async () => {
  const mk = async (...d) => { const b = await B.open(files(wrap('Mia Tan', ...d.map(x => story('T', x, 'A', '<p>Hi</p>'))))); return text(await B.build(b, b.stories, { ...opts, fonts: false }), 'index.html'); };
  const two = await mk('13/01/2025 1:00:00 pm', '1/05/2025 1:00:00 pm', '1/02/2026 1:00:00 pm');
  assert.match(two, /<a href="#m-2025-05" data-alt="#m-2025-01">2025<\/a>/); assert.match(two, /January 2025 to February 2026/); assert.doesNotMatch(two, /googleapis/);
  assert.match(await mk('13/01/2025 1:00:00 pm', '1/05/2025 1:00:00 pm'), /<a href="#m-2025-05">May<\/a>/);
});
test('zip written can be read back', async () => {
  const z = await B.writeZip([{ path: 'a/é.txt', blob: new Blob(['hello']) }, { path: 'b.png', blob: png }], 'site');
  const f = await B.readZip(z);
  assert.equal(await (await f.get('site/a/é.txt').blob()).text(), 'hello'); assert.equal(f.get('site/a/é.txt').crc, 0x3610a686); assert.equal(f.size, 2);
});
test('clear errors for the wrong file', async () => {
  await assert.rejects(B.readZip(new Blob(['nope'])), /isn’t a zip/);
  await assert.rejects(B.open(files('<html>hi</html>')), /Couldn’t find/);
});
