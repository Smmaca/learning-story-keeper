const $ = id => document.getElementById(id);
let book = null, url = null;

const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'error' : 'soft'; if (bad) $('status').scrollIntoView({ block: 'center' }); };

async function load(getFiles) {
  $('options').hidden = $('done').hidden = true;
  say('Reading the export…');
  try {
    book = await Builder.open(await getFiles());
    $('title').value = book.first ? `${Builder.possessive(book.first)} learning stories` : 'Learning stories';
    $('list').replaceChildren(...book.stories.map((s, i) => {
      const li = document.createElement('li'), label = document.createElement('label'), box = document.createElement('input'), text = document.createElement('span'), name = document.createElement('b'), meta = document.createElement('small');
      box.type = 'checkbox'; box.checked = true; box.value = i; box.dataset.kind = s.kind;
      name.textContent = s.title;
      const date = new Date(s.date.y, s.date.m - 1, s.date.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      meta.textContent = [date, s.by, s.photos ? Builder.plural(s.photos, 'photo') : 'no photos', s.kind === 'notice' && 'notice'].filter(Boolean).join(' · ');
      text.append(name, meta); label.append(box, text); li.append(label);
      return li;
    }));
    $('notices').hidden = !book.stories.some(s => s.kind === 'notice');
    $('options').hidden = false;
    count();
  } catch (e) { say(e.message, true); }
}

const boxes = () => [...$('list').querySelectorAll('input')];
function count() {
  const on = boxes().filter(b => b.checked), photos = on.reduce((n, b) => n + book.stories[b.value].photos, 0);
  say(`${on.length} of ${Builder.plural(book.stories.length, 'story', 'stories')} chosen, with ${Builder.plural(photos, 'photo')}.`);
  $('make').disabled = !on.length;
}
const tick = f => { boxes().forEach(b => { b.checked = f(b); }); count(); };
$('all').onclick = () => tick(() => true);
$('none').onclick = () => tick(() => false);
$('notices').onclick = () => tick(b => b.checked && b.dataset.kind !== 'notice');
$('list').onchange = count;

const fromFolder = list => new Map([...list].map(f => [f.webkitRelativePath || f.name, { blob: async () => f }]));
$('zip').onchange = e => { const f = e.target.files[0]; if (f) load(() => Builder.readZip(f)); e.target.value = ''; };
$('folder').onchange = e => { const l = [...e.target.files]; if (l.length) load(async () => fromFolder(l)); e.target.value = ''; };
for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('over', t === 'dragover'); });
addEventListener('drop', e => {
  const f = e.dataTransfer.files[0];
  if (!f) return;
  if (!/\.zip$/i.test(f.name)) return say('To use a folder, press “Choose a folder” instead of dropping it.', true);
  load(() => Builder.readZip(f));
});

async function makeCover(blob) {
  try {
    const img = await createImageBitmap(blob), side = Math.min(img.width, img.height), out = Math.min(560, side);
    const c = document.createElement('canvas'); c.width = c.height = out;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out, out);
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out); img.close();
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
  } catch { return null; }
}

$('options').onsubmit = async e => {
  e.preventDefault();
  const chosen = boxes().filter(b => b.checked).map(b => book.stories[b.value]), bar = $('bar'), title = $('title').value.trim() || 'Learning stories';
  $('make').disabled = true; $('done').hidden = true; bar.hidden = false; bar.value = 0; bar.max = chosen.length + 1;
  say('Making the website…');
  try {
    const { entries, missing } = await Builder.build(book, chosen, { title, place: $('place').value.trim(), fonts: $('fonts').checked, assets: ASSETS, makeCover, progress: n => { bar.value = n; } });
    const folder = Builder.slugify(title) || 'learning-stories', zip = await Builder.writeZip(entries, folder);
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(zip);
    $('save').href = url; $('save').download = `${folder}.zip`; $('save').textContent = `Save ${folder}.zip (${Math.max(1, Math.round(zip.size / 1e6))} MB)`;
    const photos = entries.filter(x => x.path.startsWith('photos/')).length;
    $('summary').textContent = `${Builder.plural(chosen.length, 'story', 'stories')} and ${Builder.plural(photos, 'photo')}.` + (missing.length ? ` ${Builder.plural(missing.length, 'photo or file', 'photos or files')} couldn’t be found in the export.` : '');
    say(''); $('done').hidden = false; $('done').focus();
  } catch (err) { say(err.message, true); }
  bar.hidden = true; $('make').disabled = false;
};
