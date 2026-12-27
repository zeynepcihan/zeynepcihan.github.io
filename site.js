{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const reel = $('#reel'), reelBtn = $('#reelBtn'), tc = $('#tc'), now = $('#now');
const nav = $('.tl'), clips = $$('.track a'), head = $('#head'), bands = $$('.band');

/* Zaman çizelgesi: üstte açılış videosunu, aşağı inince sayfadaki yeri gösterir */
let last = -1, touched = 0;
for (const e of ['pointerdown', 'wheel', 'touchmove']) nav.addEventListener(e, () => touched = Date.now(), { passive: true });
function setHead(i, f) {
  const c = clips[i];
  head.style.transform = `translateX(${c.offsetLeft + f * c.offsetWidth}px)`;
  if (i === last) return;
  last = i;
  clips.forEach((a, n) => n === i && !inHero() ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  if (Date.now() - touched > 4000) nav.scrollTo({ left: c.offsetLeft - (nav.clientWidth - c.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
}
const inHero = () => bands[0].getBoundingClientRect().top > nav.offsetHeight + 90;
const two = n => String(Math.floor(n)).padStart(2, '0');
function tick() {
  const n = clips.length;
  if (inHero()) {
    const t = reel.currentTime, p = Math.min(.9999, t / (reel.duration || 1)) * n, i = Math.floor(p);
    setHead(i, p - i);
    tc.textContent = `00:${two(t / 60)}:${two(t % 60)}:${two(t % 1 * 30)}`;
    now.textContent = clips[i].dataset.n;
  } else {
    const y = nav.offsetHeight + 90;
    let i = bands.findLastIndex(b => b.getBoundingClientRect().top <= y);
    if (i < 0) i = 0;
    const r = bands[i].getBoundingClientRect();
    setHead(i, Math.max(0, Math.min(1, (y - r.top) / r.height)));
  }
}
let raf = 0;
const loop = () => { tick(); raf = !reel.paused && inHero() ? requestAnimationFrame(loop) : 0; };
const wake = () => { raf ||= requestAnimationFrame(loop); };
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', wake);
for (const e of ['play', 'pause', 'seeked', 'loadedmetadata']) reel.addEventListener(e, () => {
  reelBtn.classList.toggle('on', !reel.paused);
  reelBtn.setAttribute('aria-label', reel.paused ? 'Özeti oynat' : 'Özeti durdur');
  wake();
});
let userPaused = calm.matches;
reelBtn.onclick = () => { userPaused = !reel.paused; reel.paused ? reel.play() : reel.pause(); };
const heroIO = new IntersectionObserver(([e]) => { e.isIntersecting && !userPaused ? reel.play().catch(() => {}) : reel.pause(); });
heroIO.observe(reel);
document.fonts?.ready.then(wake);
wake();

/* Şeritler: oklar ve kartlardaki sessiz ön izleme */
for (const b of bands) {
  const s = $('.strip', b), [l, r] = $$('.arr button', b);
  const upd = () => { l.disabled = s.scrollLeft < 8; r.disabled = s.scrollLeft > s.scrollWidth - s.clientWidth - 8; };
  const go = d => s.scrollBy({ left: d * s.clientWidth * .75, behavior: calm.matches ? 'auto' : 'smooth' });
  l.onclick = () => go(-1); r.onclick = () => go(1);
  const all = $('.all', b);
  all.onclick = () => {
    const open = s.classList.toggle('open');
    all.setAttribute('aria-expanded', open); all.textContent = open ? 'Daha az göster' : `Hepsini gör (${all.dataset.n})`;
    $('.arr', b).style.visibility = open ? 'hidden' : '';
    if (!open) b.scrollIntoView({ behavior: 'auto' });
    upd(); wake();
  };
  s.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
}
function peek(c, on) {
  let v = $('video', c);
  if (on && !v && !calm.matches) {
    v = Object.assign(document.createElement('video'), { src: `v/${c.dataset.i}.mp4`, muted: true, loop: true, playsInline: true });
    v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
    $('img', c).after(v); v.play().catch(() => {});
  } else if (!on && v) { v.removeAttribute('src'); v.load(); v.remove(); }
}
const vids = $$('.card:not([data-g],[data-w])');
if (matchMedia('(hover:hover)').matches) for (const c of vids) {
  c.addEventListener('pointerenter', () => peek(c, true)); c.addEventListener('pointerleave', () => peek(c, false));
} else {
  const io = new IntersectionObserver(es => es.forEach(e => peek(e.target, e.intersectionRatio > .85)), { threshold: [.5, .86] });
  vids.forEach(c => io.observe(c));
}

/* Oynatıcı */
const dlg = $('#dlg'), stage = $('#stage'), cap = $('#cap'), prev = $('.prev', dlg), next = $('.next', dlg);
let list = [], at = 0, hls = null;
function clear() { hls?.destroy(); hls = null; const v = $('video', stage); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } stage.replaceChildren(); }
function fail(t) { const p = document.createElement('p'); p.textContent = t; stage.append(p); }
function show(n, seen) {
  clear(); at = n;
  const c = list[at], id = c.dataset.i, sec = c.closest('.band');
  stage.style.setProperty('--r', c.dataset.r);
  cap.textContent = `${$('h2', sec).textContent}, ${at + 1} / ${list.length}`;
  prev.disabled = at === 0; next.disabled = at === list.length - 1;
  if (c.dataset.g) { const im = new Image(); im.src = `g/${id}.webp`; im.alt = c.getAttribute('aria-label'); im.draggable = false; stage.append(im); return; }
  if (c.dataset.w && !seen) {
    const p = document.createElement('p'), b = document.createElement('button');
    p.className = 'warn'; p.textContent = 'Bu kısa film intihar temalı bir sahne içerir.';
    b.className = 'btn'; b.type = 'button'; b.textContent = 'Yine de izle'; b.onclick = () => show(n, true);
    p.append(b); stage.append(p); return;
  }
  const v = document.createElement('video'), src = `m/${id}/i.m3u8`;
  v.controls = v.playsInline = true; v.disablePictureInPicture = v.disableRemotePlayback = true;
  v.setAttribute('controlslist', 'nodownload noremoteplayback noplaybackrate');
  v.poster = `p/${id}.webp`; v.setAttribute('aria-label', c.getAttribute('aria-label'));
  stage.append(v);
  if (location.protocol === 'file:') return fail('Videolar internet adresinde ya da "Siteyi Ac" dosyasıyla açıldığında oynar.');
  if (window.Hls?.isSupported()) {
    hls = new Hls({ maxBufferLength: 20 }); hls.loadSource(src); hls.attachMedia(v);
    hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) fail('Video yüklenemedi. Sayfayı yenileyip tekrar deneyin.'); });
  } else if (v.canPlayType('application/vnd.apple.mpegurl')) v.src = src;
  else return fail('Video yüklenemedi. Sayfayı yenileyip tekrar deneyin.');
  v.play().catch(() => {});
}
for (const c of $$('.card')) c.addEventListener('click', () => {
  peek(c, false); reel.pause();
  list = $$('.card', c.closest('.band')); dlg.showModal(); show(list.indexOf(c));
});
prev.onclick = () => at > 0 && show(at - 1);
next.onclick = () => at < list.length - 1 && show(at + 1);
$('.close', dlg).onclick = () => dlg.close();
dlg.addEventListener('close', () => { if (dlg.open) return; const c = list[at]; clear(); c?.focus({ preventScroll: true }); c?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!userPaused && inHero()) reel.play().catch(() => {}); });
dlg.addEventListener('keydown', e => {
  if (e.target.tagName === 'VIDEO') return;
  if (e.key === 'ArrowRight') next.click(); if (e.key === 'ArrowLeft') prev.click();
});
if (!('closedBy' in HTMLDialogElement.prototype)) dlg.addEventListener('click', e => {
  if (e.target !== dlg) return;
  const r = dlg.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
});

/* E-posta adresini kopyala */
const copy = $('#copy');
copy.onclick = async () => {
  try { await navigator.clipboard.writeText(copy.dataset.t); copy.textContent = 'Kopyalandı'; }
  catch { copy.textContent = 'Kopyalanamadı, adresi elle seçin'; }
  setTimeout(() => copy.textContent = 'Adresi kopyala', 2500);
};

/* İndirmeyi zorlaştır: sağ tık ve sürükleme medya üzerinde kapalı */
for (const ev of ['contextmenu', 'dragstart']) document.addEventListener(ev, e => { if (e.target.closest?.('.card,#stage,.monitor')) e.preventDefault(); });
}
