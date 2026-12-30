const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { gsap, ScrollTrigger } = window;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hover = matchMedia('(hover:hover)').matches;
let paused = reduced;
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

/* ---------- 3D scene, only running while a transparent section is on screen ---------- */
let world = null;
import('./world.js').then(({ createWorld }) => {
  world = createWorld($('#world'), { reduced });
  const inView = new Set();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)));
    world.state.visible = inView.size > 0;
    if (inView.has($('#end'))) world.state.mode = 'end';
    else if (inView.size) world.state.mode = 'start';
    if (reduced) world.state.end = 1;
    world.wake();
  });
  [$('#top'), $('.mani'), $('#end')].forEach((el) => io.observe(el));
  if (reduced) return;
  ScrollTrigger.create({ trigger: '#top', start: 'top top', endTrigger: '.mani', end: 'bottom bottom', scrub: true, onUpdate: (s) => { world.state.dissolve = Math.min(1, s.progress * 1.5); } });
  ScrollTrigger.create({ trigger: '#end', start: 'top 75%', end: 'bottom bottom', onUpdate: (s) => { world.state.end = s.progress; }, onRefresh: (s) => { world.state.end = s.progress; } });
}).catch((e) => { console.warn('3D scene unavailable, showing the static logo.', e); document.documentElement.classList.add('no-gl'); });

/* ---------- Navigation ---------- */
const nav = $('#nav'), menu = $('.menu');
const setMenu = (open) => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : ''; };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
$('#links').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
matchMedia('(min-width:901px)').addEventListener('change', () => setMenu(false));
const onScroll = () => nav.classList.toggle('solid', scrollY > innerHeight * 0.7);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const links = $$('#links a:not(.btn)');
const spy = new IntersectionObserver((es) => es.forEach((e) => {
  const a = links.find((l) => l.hash === '#' + e.target.id);
  if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
}), { rootMargin: '-50% 0px -50% 0px' });
links.forEach((a) => spy.observe($(a.hash)));
const near = new Set(), fabIo = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? near.add(e.target) : near.delete(e.target))); $('#fab').classList.toggle('off', near.size > 0); });
fabIo.observe($('#contact')); if (innerWidth <= 900) fabIo.observe($('.hero .acts')); fabIo.observe($('#end'));

/* ---------- Manifesto: words light up with scroll ---------- */
if (!reduced) {
  const p = $('#mani'), words = p.textContent.split(' ');
  p.innerHTML = words.map((w) => `<span>${w}</span>`).join(' ');
  gsap.to(p.children, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.mani', start: 'top 35%', end: '75% bottom', scrub: true } });
  gsap.to('.hero-tx', { yPercent: -35, opacity: 0, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom 25%', scrub: true } });
}

/* ---------- Service panels: depth on scroll and pointer ---------- */
const panels = $$('.panel');
const placePanels = () => panels.forEach((p) => {
  const top = Math.min(0, innerHeight - p.offsetHeight);
  p.style.setProperty('--top', top + 'px');
  $('.panel-in', p).style.transformOrigin = `50% ${-top}px`;
});
if (!reduced) { placePanels(); ScrollTrigger.addEventListener('refreshInit', placePanels); }
if (!reduced) panels.forEach((panel, i) => {
  const vis = $('.vis', panel);
  ScrollTrigger.create({ trigger: panel, start: 'top bottom', end: 'top top', onUpdate: (s) => {
    vis.style.setProperty('--s', s.progress.toFixed(3));
    // Touch screens have no pointer to follow, so scrolling turns the models instead
    if (!hover) { vis.style.setProperty('--mx', (0.9 - s.progress * 1.1).toFixed(3)); vis.style.setProperty('--my', (0.6 - s.progress * 0.8).toFixed(3)); }
  } });
  if (hover) panel.addEventListener('pointermove', (e) => {
    if (paused) return;
    vis.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(3));
    vis.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(3));
  });
  const next = panels[i + 1];
  if (next) gsap.to($('.panel-in', panel), { scale: 0.88, rotateX: 7, ease: 'none', scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: true } });
});

/* ---------- Technology sphere ---------- */
{
  const orb = $('#orb'), items = $$('.groups li').map((li) => {
    const el = document.createElement('div'), img = $('img', li).cloneNode();
    img.loading = 'eager'; img.removeAttribute('width'); img.removeAttribute('height'); el.append(img); orb.append(el);
    return { el, cat: li.closest('details').dataset.cat, k: 1 };
  });
  // Shuffled so each group is spread over the whole sphere
  const n = items.length;
  items.forEach((it, i) => {
    const j = (i * 29) % n, y = 1 - (j + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = j * 2.39996;
    it.p = [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  let ry = 0.4, rx = -0.25, vy = 0.0032, drag = null, cat = null, on = false, raf = 0;
  const draw = () => {
    const R = orb.clientWidth * 0.43, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    for (const it of items) {
      const [x, y, z] = it.p, x1 = x * cy + z * sy, z1 = z * cy - x * sy, y1 = y * cx - z1 * sx, z2 = z1 * cx + y * sx;
      const hit = cat === null || it.cat === cat;
      it.k += ((cat === null ? 1 : hit ? 1.4 : 0.55) - it.k) * (reduced ? 1 : 0.12);
      it.el.style.transform = `translate3d(${(x1 * R).toFixed(1)}px,${(y1 * R).toFixed(1)}px,0) scale(${((0.62 + 0.42 * (z2 + 1) / 2) * it.k).toFixed(3)})`;
      it.el.style.zIndex = Math.round(z2 * 100) + 101 + (cat !== null && hit ? 200 : 0);
      it.el.style.opacity = hit ? (cat === null ? 0.7 + 0.3 * (z2 + 1) / 2 : 1) : 0.16;
    }
  };
  const tick = () => {
    raf = 0;
    if (!drag && !paused) { ry += vy; vy += (0.0032 - vy) * 0.03; }
    draw();
    if (on) raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) raf = requestAnimationFrame(tick); }).observe(orb);
  orb.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; orb.setPointerCapture(e.pointerId); });
  orb.addEventListener('pointermove', (e) => {
    if (!drag) return;
    vy = (e.clientX - drag.x) * 0.006; ry += vy; rx = Math.max(-1.2, Math.min(1.2, rx - (e.clientY - drag.y) * 0.005));
    drag = { x: e.clientX, y: e.clientY };
  });
  ['pointerup', 'pointercancel'].forEach((t) => orb.addEventListener(t, () => { drag = null; }));
  $$('.groups details').forEach((d) => d.addEventListener('toggle', () => {
    const open = $('.groups details[open]'); cat = open ? open.dataset.cat : null;
  }));
}

/* ---------- Trends: vertical scroll moves the track sideways ---------- */
gsap.matchMedia().add('(min-height:600px) and (prefers-reduced-motion: no-preference)', () => {
  const track = $('#track'), dist = () => track.scrollWidth - innerWidth;
  track.removeAttribute('tabindex');
  const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.track-pin', pin: true, start: 'top top', end: () => '+=' + dist(), scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 } });
  gsap.fromTo('.t-stat strong', { xPercent: 22 }, { xPercent: -6, ease: 'none', scrollTrigger: { trigger: '.t-stat', containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
  // Keep keyboard focus visible while the track is moved by scroll
  const onFocus = (e) => {
    const st = tw.scrollTrigger, card = e.target.closest('.t');
    if (card) scrollTo({ top: st.start + Math.min(dist(), Math.max(0, card.offsetLeft - innerWidth * 0.3)), behavior: 'instant' });
  };
  track.addEventListener('focusin', onFocus);
  return () => { track.removeEventListener('focusin', onFocus); track.setAttribute('tabindex', '0'); };
});

/* ---------- Process loop ---------- */
{
  const path = $('#inf'), len = path.getTotalLength(), runner = $('#runner'), steps = $$('.steps li'), at = [0.1, 0.25, 0.4, 0.6, 0.75, 0.9];
  const anchor = [[0, -34, 'middle'], [38, 9, 'start'], [0, 56, 'middle'], [0, -34, 'middle'], [-38, 9, 'end'], [0, 56, 'middle']];
  $('#stops').innerHTML = at.map((f, i) => {
    const p = path.getPointAtLength(f * len), [dx, dy, a] = anchor[i];
    return `<circle cx="${p.x}" cy="${p.y}" r="9"/><text x="${p.x + dx}" y="${p.y + dy}" text-anchor="${a}">${$('h3', steps[i]).textContent}</text>`;
  }).join('');
  const set = (f) => {
    const p = path.getPointAtLength(f * len), q = path.getPointAtLength(Math.min(len, f * len + 2));
    path.style.strokeDashoffset = len * (1 - f);
    runner.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - p.y, q.x - p.x) * 57.3})`);
    steps.forEach((s, i) => s.classList.toggle('on', f >= at[i]));
  };
  if (reduced) steps.forEach((s) => s.classList.add('on'));
  else {
    path.style.strokeDasharray = len; runner.style.opacity = 1; set(0);
    ScrollTrigger.create({ trigger: '.inf', start: 'top 80%', endTrigger: '.steps', end: 'bottom 85%', onUpdate: (s) => set(s.progress), onRefresh: (s) => set(s.progress) });
  }
}

/* ---------- Work and portrait: tilt and parallax ---------- */
if (!reduced) {
  $$('.proj').forEach((p) => {
    const shot = $('.shot', p), img = $('.shot > img', p);
    if (hover) {
      p.addEventListener('pointermove', (e) => {
        if (paused) return;
        const r = p.getBoundingClientRect();
        shot.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 12 + 'deg');
        shot.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 9 + 'deg');
      });
      p.addEventListener('pointerleave', () => { shot.style.setProperty('--rx', '0deg'); shot.style.setProperty('--ry', '0deg'); });
    } else ScrollTrigger.create({ trigger: p, start: 'top bottom', end: 'bottom top', onUpdate: (s) => shot.style.setProperty('--rx', ((0.5 - s.progress) * 22).toFixed(2) + 'deg') });
    if (!p.classList.contains('ikku')) gsap.fromTo(img, { scale: 1.12, yPercent: 0, transformOrigin: '50% 0' }, { scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'center center', scrub: true } });
  });
  $$('.face b').forEach((b, i) => gsap.fromTo(b, { y: 90 + i * 50, rotation: 50 }, { y: -50 - i * 36, rotation: -10, ease: 'none', scrollTrigger: { trigger: '.face', start: 'top bottom', end: 'bottom top', scrub: true } }));
}

/* ---------- Motion switch ---------- */
const switches = $$('[data-motion]');
if (reduced) switches.forEach((b) => { b.hidden = true; });
switches.forEach((b) => b.addEventListener('click', () => {
  paused = !paused;
  document.body.classList.toggle('paused', paused);
  if (world) world.state.paused = paused;
  switches.forEach((s) => { s.setAttribute('aria-pressed', paused); });
}));

/* ---------- Contact form: hands the message to WhatsApp or the mail app ---------- */
{
  const form = $('#form'), msgs = { name: 'Enter your name so we know who to reply to.', msg: 'Add a line about what you need.' };
  const check = (f) => {
    const bad = !f.value.trim();
    f.setAttribute('aria-invalid', bad); $('#e-' + f.name).textContent = bad ? msgs[f.name] : '';
    return !bad;
  };
  const req = [form.elements.name, form.elements.msg];
  req.forEach((f) => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = req.filter((f) => !check(f));
    if (bad.length) { bad[0].focus(); return; }
    const v = (n) => form.elements[n].value.trim(), text = `Hello Ainfinity Technologies,\n\nI'm ${v('name')}. I need: ${v('type')}.\n\n${v('msg')}`;
    if (e.submitter && e.submitter.value === 'mail') {
      location.href = `mailto:ainfinitytechnologiesindia@gmail.com?subject=${encodeURIComponent('Project enquiry: ' + v('type'))}&body=${encodeURIComponent(text)}`;
      $('#note').textContent = 'Your email app should open with the message ready to send.';
    } else {
      window.open('https://wa.me/919995659488?text=' + encodeURIComponent(text), '_blank', 'noopener');
      $('#note').textContent = 'WhatsApp should open in a new tab. Press send there to reach us.';
    }
  });
}
$('#yr').textContent = new Date().getFullYear();
document.fonts.ready.then(() => ScrollTrigger.refresh());
addEventListener('load', () => ScrollTrigger.refresh());
