// Main page: filter by kind, flip the order. The choice is kept in the address so Back returns to it.
const list = document.getElementById('stories');
if (list) {
  const buttons = [...document.querySelectorAll('[data-show]')], order = document.querySelector('.order');
  const jump = document.querySelector('.jump');
  const q = new URLSearchParams(location.search);
  let show = buttons.some(b => b.dataset.show === q.get('show')) ? q.get('show') : 'all', oldest = false;
  const flip = el => el.append(...[...el.children].reverse());
  const turn = () => {
    oldest = !oldest;
    flip(list); flip(jump); list.querySelectorAll('.cards').forEach(flip);
    // Year links point at whichever end of the year now comes first.
    jump.querySelectorAll('[data-alt]').forEach(l => { const h = l.getAttribute('href'); l.setAttribute('href', l.dataset.alt); l.dataset.alt = h; });
    order.textContent = oldest ? 'Newest first' : 'Oldest first';
  };
  const apply = () => {
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.show === show));
    list.classList.toggle('flat', show !== 'all');
    jump.hidden = show !== 'all';
    list.querySelectorAll('.month').forEach(m => {
      let any = false;
      m.querySelectorAll('.card').forEach(c => { c.hidden = show !== 'all' && c.dataset.kind !== show; any ||= !c.hidden; });
      m.hidden = !any;
    });
  };
  const save = () => {
    const p = new URLSearchParams();
    if (show !== 'all') p.set('show', show);
    if (oldest) p.set('order', 'oldest');
    try { history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '')); } catch {}
  };
  buttons.forEach(b => b.onclick = () => { show = b.dataset.show; apply(); save(); });
  order.onclick = () => { turn(); save(); };
  if (q.get('order') === 'oldest') turn();
  apply();
}

// Story pages: open photos full screen. Without JavaScript the links simply open the photo.
const photos = [...document.querySelectorAll('.photo')];
if (photos.length) {
  const v = document.createElement('dialog');
  v.className = 'viewer'; v.setAttribute('aria-label', 'Photo viewer');
  v.innerHTML = `<header><span aria-live="polite"></span><a download>Download</a><button type="button" class="close">Close</button></header>
    <div class="stage"><button type="button" class="prev" aria-label="Previous photo">←</button><img alt=""><button type="button" class="next" aria-label="Next photo">→</button></div>`;
  document.body.append(v);
  const $ = s => v.querySelector(s), img = $('img');
  let at = 0, x = null;
  const go = n => {
    at = (n + photos.length) % photos.length;
    img.src = photos[at].href; img.alt = $('span').textContent = `Photo ${at + 1} of ${photos.length}`;
    $('a').href = photos[at].href;
    new Image().src = photos[(at + 1) % photos.length].href;
  };
  photos.forEach((p, i) => p.onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(i); v.showModal(); });
  $('.prev').hidden = $('.next').hidden = photos.length < 2;
  $('.prev').onclick = () => go(at - 1); $('.next').onclick = () => go(at + 1); $('.close').onclick = () => v.close();
  v.onkeydown = e => { if (e.key === 'ArrowLeft') go(at - 1); if (e.key === 'ArrowRight') go(at + 1); };
  v.onclose = () => { photos[at].scrollIntoView({ block: 'nearest', behavior: 'instant' }); photos[at].focus({ preventScroll: true }); };
  v.onpointerdown = e => x = e.isPrimary && e.pointerType === 'touch' ? e.clientX : null;
  v.onpointerup = e => { if (x !== null && Math.abs(e.clientX - x) > 50) go(at + (e.clientX < x ? 1 : -1)); x = null; };
}
