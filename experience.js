/* Local presentation effects and excerpts from the recorded demonstration. */
(function () {
  'use strict';
  var root = document.documentElement;
  var hero = document.querySelector('.hero');
  var stage = document.getElementById('mirrorStage');
  var effectsButton = document.getElementById('effectsToggle');
  var systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(pointer: fine)');
  var effectsWanted = true;
  try { effectsWanted = localStorage.getItem('mirror-effects') !== 'off'; } catch (_) {}
  var motion = effectsWanted && !systemMotion.matches;
  function playChapter(chapter) {
    window.dispatchEvent(new CustomEvent('mirror:playchapter', {detail:chapter}));
  }
  document.querySelectorAll('[data-chapter]').forEach(function (button) {
    button.addEventListener('click',function () { playChapter(Number(button.dataset.chapter)); });
  });

  // All decorative animation can be switched off, including the prologue.
  function applyMotion() {
    motion = effectsWanted && !systemMotion.matches;
    root.classList.toggle('effects-off', !motion);
    effectsButton.setAttribute('aria-pressed', String(motion));
    effectsButton.textContent = motion ? '动效开' : '动效关';
    effectsButton.disabled = systemMotion.matches;
    effectsButton.title = systemMotion.matches ? '已遵循系统的减少动态效果设置' : '切换页面动态效果';
    if (!motion) {
      if (stage) { stage.style.removeProperty('--rx'); stage.style.removeProperty('--ry'); }
    }
    updateAnimation();
  }
  effectsButton.addEventListener('click', function () {
    effectsWanted = !motion;
    try { localStorage.setItem('mirror-effects', effectsWanted ? 'on' : 'off'); } catch (_) {}
    applyMotion();
  });
  if (systemMotion.addEventListener) systemMotion.addEventListener('change', applyMotion);

  // A bounded, low-density particle field; stops when offscreen or backgrounded.
  var canvas = document.getElementById('mirrorDust');
  var ctx = canvas && canvas.getContext('2d');
  var width = 0, height = 0, particles = [], frame = 0, last = 0;
  var heroVisible = true;
  var prologue = document.getElementById('storybook');
  if (prologue) new MutationObserver(updateAnimation).observe(prologue, {attributes:true,attributeFilter:['open']});
  function resize() {
    if (!ctx || !hero) return;
    width = hero.clientWidth; height = hero.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particles = Array.from({ length: width < 700 ? 22 : 44 }, function () {
      return { x: Math.random() * width, y: Math.random() * height, r: Math.random() * 1.2 + .4, speed: Math.random() * 7 + 3, phase: Math.random() * Math.PI * 2 };
    });
  }
  function draw(time) {
    frame = 0;
    if (!motion || !heroVisible || document.hidden || !ctx) return;
    var dt = last ? Math.min((time - last) / 1000, .05) : 0;
    last = time;
    ctx.clearRect(0, 0, width, height);
    particles.forEach(function (p) {
      p.y -= p.speed * dt;
      if (p.y < -5) p.y = height + 5;
      var alpha = .15 + (Math.sin(time / 1700 + p.phase) + 1) * .18;
      ctx.fillStyle = 'rgba(224,187,255,' + alpha + ')';
      ctx.beginPath(); ctx.arc(p.x + Math.sin(time / 5000 + p.phase) * 16, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    frame = window.requestAnimationFrame(draw);
  }
  function updateAnimation() {
    if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
    last = 0;
    if (ctx && motion && heroVisible && (!prologue || !prologue.open) && !document.hidden) frame = window.requestAnimationFrame(draw);
    else if (ctx) ctx.clearRect(0, 0, width, height);
  }
  if (hero && 'IntersectionObserver' in window) new IntersectionObserver(function (entries) {
    heroVisible = entries[0].isIntersecting; updateAnimation();
  }).observe(hero);
  document.addEventListener('visibilitychange', updateAnimation);
  window.addEventListener('resize', resize, { passive: true });
  resize();
  applyMotion();

  var pointerFrame = 0;
  if (hero) hero.addEventListener('pointermove', function (event) {
    if (!motion || !finePointer.matches || pointerFrame) return;
    pointerFrame = window.requestAnimationFrame(function () {
      pointerFrame = 0;
      var box = hero.getBoundingClientRect();
      hero.style.setProperty('--light-x', (event.clientX - box.left) + 'px');
      hero.style.setProperty('--light-y', (event.clientY - box.top) + 'px');
    });
  }, { passive: true });
  if (stage) stage.addEventListener('pointermove', function (event) {
    if (!motion || !finePointer.matches) return;
    var box = stage.getBoundingClientRect();
    stage.style.setProperty('--ry', ((event.clientX - box.left) / box.width - .5) * 8 + 'deg');
    stage.style.setProperty('--rx', -((event.clientY - box.top) / box.height - .5) * 6 + 'deg');
  }, { passive: true });
  if (stage) stage.addEventListener('pointerleave', function () { stage.style.setProperty('--ry', '0deg'); stage.style.setProperty('--rx', '0deg'); });

  // Keep earlier shared links reachable, including the nested timeline and changelog.
  function openLinkedEntry() {
    var anchor = document.getElementById(location.hash.slice(1));
    if (!anchor) return;
    var entry = anchor.closest('details.entry');
    if (!entry) return;
    entry.open = true;
    if (anchor.tagName === 'DETAILS') anchor.open = true;
    anchor.scrollIntoView({behavior:'instant'});
  }
  document.querySelectorAll('.fold-note').forEach(function (button) {
    button.hidden = false;
    button.addEventListener('click',function () {
      var entry = button.closest('details.entry');
      entry.open = false;
      entry.querySelector('summary').focus({preventScroll:true});
      entry.scrollIntoView({block:'start',behavior:motion ? 'smooth' : 'instant'});
    });
  });
  window.addEventListener('hashchange',openLinkedEntry);
  document.querySelectorAll('a[href="#credits"]').forEach(function (link) {
    link.addEventListener('click',function () { document.getElementById('credits').open = true; });
  });
  openLinkedEntry();

  var progress = document.getElementById('readingProgress');
  var back = document.getElementById('backToMirror');
  var scrollFrame = 0;
  function scrollUpdate() {
    scrollFrame = 0;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0) + ')';
    back.hidden = window.scrollY < 700;
  }
  window.addEventListener('scroll', function () { if (!scrollFrame) scrollFrame = window.requestAnimationFrame(scrollUpdate); }, { passive: true });
  window.addEventListener('resize', scrollUpdate, { passive: true });
  document.addEventListener('toggle', scrollUpdate, true);
  scrollUpdate();
})();
