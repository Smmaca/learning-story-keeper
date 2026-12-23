// Turns an Educa export into a static site. No dependencies, nothing leaves the computer.
// Used by the page (index.html) and by the tests in Node.
const Builder = (() => {
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  // Fonts Educa's editor offers. Loaded from Google Fonts only on pages that use them.
  const FONTS = { 'Kalam': 'Kalam:wght@400;700', 'Bubblegum Sans': 'Bubblegum+Sans', 'Happy Monkey': 'Happy+Monkey',
    'Comic Neue': 'Comic+Neue:wght@400;700', 'Courgette': 'Courgette', 'Chewy': 'Chewy', 'Open Sans': 'Open+Sans:wght@400;700',
    'Poppins': 'Poppins:wght@400;700' };
  const SITE_FONT = 'Bricolage+Grotesque:wght@400;600;700';

  // ---------- text helpers ----------
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
  const unesc = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return NAMED[e] ?? m;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  });
  const tidy = s => s.split(/\s+/).filter(Boolean).join(' ');
  const plain = html => tidy(unesc(html.replace(/<(?:\/p|\/h\d|\/li|br)[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')));
  const plural = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
  const possessive = n => n + (/s$/i.test(n) ? '’' : '’s');
  const pad = n => String(n).padStart(2, '0');
  const slugify = s => s.replace(/['’]/g, '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const longDate = d => `${d.d} ${MONTHS[d.m - 1]} ${d.y}`;
  const ext = p => (/\.([a-z0-9]{1,5})$/i.exec(p)?.[1] || 'bin').toLowerCase().replace('jpeg', 'jpg');

  // ---------- reading the export ----------
  // Educa writes 23/12/2026 in New Zealand and 12/23/2026 in the US. Decide from the whole file.
  const STAMP = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?)?/i;
  function monthFirst(stamps) {
    const p = stamps.map(s => STAMP.exec(s)).filter(Boolean);
    return !p.some(m => +m[1] > 12) && p.some(m => +m[2] > 12);
  }
  function readDate(s, us) {
    const m = STAMP.exec(s);
    if (!m) throw new Error(`Couldn’t read the date “${s}” in this export.`);
    let h = +(m[4] || 0);
    if (m[7]) h = h % 12 + (/p/i.test(m[7]) ? 12 : 0);
    const [d, mo] = us ? [+m[2], +m[1]] : [+m[1], +m[2]];
    return { y: +m[3], m: mo, d, sort: `${m[3]}-${pad(mo)}-${pad(d)} ${pad(h)}:${m[5] || '00'}:${m[6] || '00'}` };
  }

  // Posts keep their own markup. Only things that could run code or load other pages are dropped.
  const clean = html => html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|svg)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:script|style|iframe|object|embed|form|svg|link|meta|base)\b[^>]*>/gi, '')
    .replace(/<[a-z][^>]*>/gi, t => t.replace(/[\s/]on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(["']?)\s*(?:javascript|vbscript|data:text)[^"'>\s]*\2/gi, ''));

  function parse(html) {
    const parts = html.split('<div class="export-message">').slice(1);
    if (!parts.length) throw new Error('This doesn’t look like an Educa learning story export.');
    const raw = parts.map(p => {
      const body0 = p.slice(p.indexOf('</span>') + 7).split('<div class="storysplitterimg">')[0];
      const [body, ...com] = body0.split('<div class="commentcontainer">');
      const made = /Created on:\s*<b>([\s\S]*?)<\/b>\s*by\s*<b>([\s\S]*?)<\/b>/.exec(p);
      if (!made) throw new Error('One of the stories has no date, so this export can’t be read.');
      return { title: plain(/<h2>([\s\S]*?)<\/h2>/.exec(p)?.[1] || '') || 'Untitled', stamp: made[1], by: plain(made[2]), body: clean(body),
        com: [...com.join('').matchAll(/<div class="comment">([\s\S]*?)Written By ([\s\S]*?) (\d+\/\d+\/\d+[ \d:]*(?:[ap]m)?)/gi)] };
    });
    const us = monthFirst(raw.flatMap(r => [r.stamp, ...r.com.map(c => c[3])]));
    const child = plain(/<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1] || '').replace(/\s*['’]s?\s+Learning Stor(?:y|ies)$/i, '');
    const first = child.split(' ')[0] || '';
    const named = first && new RegExp(`(^|[^\\p{L}])${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}])`, 'iu');
    const used = new Set();
    const stories = raw.map(r => {
      const date = readDate(r.stamp, us);
      const photos = [...r.body.matchAll(/<img\b[^>]*?\ssrc\s*=\s*"([^"]*)"/gi)].length;
      const base = `${date.sort.slice(0, 10)}-${slugify(r.title)}`.replace(/-$/, '').slice(0, 90);
      let slug = base; for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
      used.add(slug);
      return { title: r.title, by: r.by, body: r.body, date, slug, photos,
        kind: named && named.test(r.title) ? 'child' : photos < 2 ? 'notice' : 'group',
        comments: r.com.map(c => ({ text: plain(c[1]), who: plain(c[2]), date: readDate(c[3], us) })) };
    }).sort((a, b) => a.date.sort < b.date.sort ? 1 : a.date.sort > b.date.sort ? -1 : 0);
    return { child, first, stories };
  }

  // Finds the exported page among the files: { path -> { blob(): Promise<Blob>, crc? } }
  async function open(files) {
    const pages = [...files.keys()].filter(p => /\.html?$/i.test(p) && !/(^|\/)(\.|__MACOSX)/.test(p)).sort((a, b) => a.split('/').length - b.split('/').length);
    for (const p of pages) {
      const text = await (await files.get(p).blob()).text();
      if (text.includes('<div class="export-message">')) return { ...parse(text), files, base: p.slice(0, p.lastIndexOf('/') + 1) };
    }
    throw new Error('Couldn’t find the learning stories page in there. Choose the zip exactly as Educa sent it, or the whole unzipped folder.');
  }

  // Width and height from the file's own header, so pages don't jump while photos load.
  async function dimensions(blob) {
    const v = new DataView(await blob.slice(0, 262144).arrayBuffer()), n = v.byteLength;
    try {
      if (v.getUint32(0) === 0x89504e47) return [v.getUint32(16), v.getUint32(20)];
      if (v.getUint32(0) === 0x47494638) return [v.getUint16(6, true), v.getUint16(8, true)];
      if (v.getUint16(0) !== 0xffd8) return null;
      let turned = false;
      for (let i = 2; i + 9 < n;) {
        const mark = v.getUint16(i), len = v.getUint16(i + 2);
        if (mark === 0xffe1 && v.getUint32(i + 4) === 0x45786966) {
          const t = i + 10, le = v.getUint16(t) === 0x4949, dir = t + v.getUint32(t + 4, le);
          for (let k = 0, c = v.getUint16(dir, le); k < c; k++) if (v.getUint16(dir + 2 + k * 12, le) === 0x112) turned = v.getUint16(dir + 10 + k * 12, le) > 4;
        }
        if (mark >= 0xffc0 && mark <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(mark)) {
          const h = v.getUint16(i + 5), w = v.getUint16(i + 7);
          return turned ? [h, w] : [w, h];
        }
        i += 2 + len;
      }
    } catch { /* odd or cut-off file: leave the size out */ }
    return null;
  }

  // ---------- pages ----------
  function page(o, title, body, root, posts = '') {
    let fonts = '';
    if (o.fonts) {
      const fam = [SITE_FONT, ...Object.keys(FONTS).filter(f => new RegExp(`font-family:[^;"]*${f}`).test(posts)).map(f => FONTS[f])];
      fonts = `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fam.map(f => 'family=' + f).join('&amp;')}&amp;display=swap">\n`;
    }
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${esc(title)}</title>
<link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml">
${fonts}<link rel="stylesheet" href="${root}assets/style.css">
</head>
<body>
${body}
<script src="${root}assets/site.js"></script>
</body>
</html>
`;
  }

  function indexPage(o, stories, child) {
    const months = [];
    for (const s of stories) {
      const k = s.date.sort.slice(0, 7);
      if (months.at(-1)?.k !== k) months.push({ k, y: s.date.y, m: s.date.m, list: [] });
      months.at(-1).list.push(s);
    }
    const count = k => stories.filter(s => s.kind === k).length;
    const kinds = [['child', `About ${child}`], ['group', 'Group stories'], ['notice', 'Notices']].map(([k, l]) => [k, l, count(k)]).filter(k => k[2]);
    const button = (k, l, n, on) => `<button type="button" data-show="${k}" aria-pressed="${on}">${esc(l)} <span>${n}</span></button>`;
    const filters = kinds.length > 1 ? button('all', 'All stories', stories.length, true) + kinds.map(k => button(...k, false)).join('') : '';
    const years = [...new Set(months.map(m => m.y))];
    const jump = years.length === 1
      ? months.map(m => `<a href="#m-${m.k}">${MONTHS[m.m - 1].slice(0, 3)}</a>`)
      : years.map(y => { const l = months.filter(m => m.y === y); return `<a href="#m-${l[0].k}" data-alt="#m-${l.at(-1).k}">${y}</a>`; });
    const card = s => {
      const cover = s.cover ? `<img src="${s.cover}" alt="" loading="lazy" width="560" height="560">` : `<span class="excerpt" aria-hidden="true">${esc(s.text.slice(0, 260))}</span>`;
      return `<li class="card" data-kind="${s.kind}"><a href="stories/${s.slug}.html"><span class="cover">${cover}${s.kind === 'child' ? `<span class="tag">About ${esc(child)}</span>` : ''}</span>`
        + `<span class="name">${esc(s.title)}</span><span class="meta">${s.date.d} ${MONTHS[s.date.m - 1].slice(0, 3)} · ${esc(s.by)}${s.photos ? ' · ' + plural(s.photos, 'photo') : ''}</span></a></li>`;
    };
    const a = stories.at(-1).date, z = stories[0].date, name = d => MONTHS[d.m - 1];
    const span = a.y !== z.y ? `${name(a)} ${a.y} to ${name(z)} ${z.y}` : a.m !== z.m ? `${name(a)} to ${name(z)} ${z.y}` : `${name(a)} ${a.y}`;
    return page(o, o.title, `<header class="top"><div class="wrap">
<h1>${esc(o.title)}</h1>
<p>${plural(stories.length, 'story', 'stories')} and ${plural(stories.reduce((n, s) => n + s.photos, 0), 'photo')}${o.place ? ` from ${esc(o.place)}` : ''}, ${span}</p>
</div></header>
<div class="tools"><div class="wrap">
<div class="filters" role="group" aria-label="Show">${filters}</div>
<button type="button" class="order">Oldest first</button>
<nav class="jump" aria-label="Jump to ${years.length === 1 ? 'month' : 'year'}">${jump.join('')}</nav>
</div></div>
<main class="wrap" id="stories">
${months.map(m => `<section class="month" id="m-${m.k}"><h2>${MONTHS[m.m - 1]} ${m.y}</h2><ul class="cards">\n${m.list.map(card).join('\n')}\n</ul></section>`).join('\n')}
</main>`, '');
  }

  function storyPage(o, s, newer, older) {
    const link = (t, label, cls) => t ? `<a class="${cls}" href="${t.slug}.html"><span>${label}</span><b>${esc(t.title)}</b></a>` : '';
    const comments = s.comments.length ? `<section class="comments"><h2>Comments</h2>${s.comments.map(c => `<div class="comment"><p>${esc(c.text)}</p><p class="who">${esc(c.who)}, ${longDate(c.date)}</p></div>`).join('')}</section>` : '';
    return page(o, `${s.title} · ${o.title}`, `<div class="bar"><div class="wrap narrow"><a href="../index.html">← All stories</a><span>${esc(o.title)}</span></div></div>
<main class="wrap narrow">
<header class="head">
<h1>${esc(s.title)}</h1>
<p>${longDate(s.date)} by ${esc(s.by)}${s.photos ? ' · ' + plural(s.photos, 'photo') : ''}</p>
</header>
<article class="post">
${s.html}
</article>
${comments}
<nav class="more" aria-label="More stories">${link(older, 'Earlier', 'older')}${link(newer, 'Later', 'newer')}</nav>
</main>`, '../', s.html);
  }

  // o: { title, place, fonts, assets: {name: text}, makeCover(blob) -> Blob|null, progress(done, total) }
  // Returns { entries: [{ path, blob, crc? }], missing: [paths] }
  async function build(book, chosen, o) {
    if (!chosen.length) throw new Error('Choose at least one story.');
    const entries = [], missing = [], stories = chosen.map(s => ({ ...s }));
    const text = (path, t) => entries.push({ path, blob: new Blob([t]) });
    const find = src => { let p = book.base + src.replace(/^\.\//, ''); if (!book.files.has(p)) try { p = decodeURIComponent(p); } catch {} return book.files.get(p); };
    for (const [i, s] of stories.entries()) {
      let html = '', at = 0, n = 0, extra = 0, photos = 0;
      const total = s.photos;
      for (const m of s.body.matchAll(/<img\b[^>]*>|<a\b[^>]*?\shref="([^"]*)"[^>]*>[\s\S]*?<\/a>|<(?:video|audio|source)\b[^>]*?\ssrc="([^"]*)"[^>]*>/gi)) {
        html += s.body.slice(at, m.index); at = m.index + m[0].length;
        const isImg = /^<img/i.test(m[0]), src = unesc(isImg ? /\ssrc\s*=\s*"([^"]*)"/i.exec(m[0])?.[1] || '' : m[1] ?? m[2]);
        if (isImg) n++;
        if (/^(https?:|mailto:|tel:|#)/i.test(src) || !src) { html += m[0]; if (isImg && src) missing.push(src); continue; }
        const file = find(src);
        if (!file) { missing.push(src); html += isImg ? '<span class="gone">Photo missing from the export</span>' : m[0].replace(/<[^>]+>/g, ''); continue; }
        const blob = await file.blob();
        if (isImg) {
          photos++;
          const path = `photos/${s.slug}/${pad(n)}.${ext(src)}`, size = await dimensions(blob);
          entries.push({ path, blob, crc: file.crc });
          if (!s.cover) { const c = await o.makeCover(blob); s.cover = c ? `covers/${s.slug}.jpg` : path; if (c) entries.push({ path: s.cover, blob: c }); }
          const width = /style="[^"]*?(?<![-\w])width:\s*([\d.]+%)/i.exec(m[0])?.[1] || '46%';
          html += `<a class="photo" style="width:${width}" href="../${path}"><img src="../${path}"${size ? ` width="${size[0]}" height="${size[1]}"` : ''} loading="lazy" alt="Photo ${n} of ${total}"></a>`;
        } else {
          const path = `files/${s.slug}${extra++ ? '-' + extra : ''}.${ext(src)}`;
          entries.push({ path, blob, crc: file.crc });
          html += m[1] !== undefined ? `<a class="file" href="../${path}">Open attachment (${ext(src).toUpperCase()})</a>` : m[0].replace(m[2], '../' + path);
        }
      }
      s.html = (html + s.body.slice(at)).trim();
      s.photos = photos;
      s.text = plain(s.html.replace(/<a class="(?:photo|file)"[\s\S]*?<\/a>/g, ''));
      o.progress?.(i + 1, stories.length);
    }
    stories.forEach((s, i) => text(`stories/${s.slug}.html`, storyPage(o, s, stories[i - 1], stories[i + 1])));
    text('index.html', indexPage(o, stories, book.first));
    text('robots.txt', 'User-agent: *\nDisallow: /\n');
    for (const [name, t] of Object.entries(o.assets)) text(`assets/${name}`, t);
    return { entries, missing };
  }

  // ---------- zip ----------
  const LIMIT = 0xffffffff;
  async function readZip(file) {
    const tail = new DataView(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer());
    let e = tail.byteLength - 22;
    while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('That file isn’t a zip, or it didn’t finish downloading.');
    const count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
    if (count === 0xffff || start === LIMIT) throw new Error('This zip is too big to read directly. Unzip it first, then choose the folder.');
    const dir = new DataView(await file.slice(start, start + size).arrayBuffer()), files = new Map();
    for (let i = 0, p = 0; i < count; i++) {
      if (dir.getUint32(p, true) !== 0x02014b50) throw new Error('This zip is damaged. Try downloading it again.');
      const method = dir.getUint16(p + 10, true), crc = dir.getUint32(p + 16, true), packed = dir.getUint32(p + 20, true);
      const nl = dir.getUint16(p + 28, true), skip = dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true), off = dir.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(dir.buffer, dir.byteOffset + p + 46, nl));
      p += 46 + nl + skip;
      if (name.endsWith('/')) continue;
      files.set(name, { crc, async blob() {
        const h = new DataView(await file.slice(off, off + 30).arrayBuffer());
        const from = off + 30 + h.getUint16(26, true) + h.getUint16(28, true), data = file.slice(from, from + packed);
        if (method === 0) return data;
        if (method !== 8) throw new Error(`Can’t unpack ${name}. Unzip the export first, then choose the folder.`);
        return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
      } });
    }
    return files;
  }

  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  async function crc32(blob) {
    let c = 0xffffffff;
    for (const b of new Uint8Array(await blob.arrayBuffer())) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // Photos are already compressed, so everything is stored as is.
  async function writeZip(entries, folder) {
    const out = [], dir = []; let at = 0;
    const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
    for (const e of entries) {
      const name = new TextEncoder().encode(`${folder}/${e.path}`), crc = e.crc ?? await crc32(e.blob), size = e.blob.size;
      const head = (sig, central) => {
        const v = new DataView(new ArrayBuffer(central ? 46 : 30)); let p = 0;
        const w2 = x => { v.setUint16(p, x, true); p += 2; }, w4 = x => { v.setUint32(p, x, true); p += 4; };
        w4(sig); if (central) w2(20); w2(20); w2(0x800); w2(0); w2(time); w2(date); w4(crc); w4(size); w4(size); w2(name.length); w2(0);
        if (central) { w2(0); w2(0); w2(0); w4(0); w4(at); }
        return v;
      };
      dir.push(head(0x02014b50, true), name); out.push(head(0x04034b50, false), name, e.blob);
      at += 30 + name.length + size;
      if (at > LIMIT) throw new Error('The site would be over 4 GB. Choose fewer stories and make it in two goes.');
    }
    const d = new Blob(dir), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, d.size, true); end.setUint32(16, at, true);
    return new Blob([...out, d, end], { type: 'application/zip' });
  }

  return { parse, open, build, readZip, writeZip, dimensions, slugify, possessive, plural };
})();
if (typeof module !== 'undefined') module.exports = Builder;
