(() => {
  'use strict';
  const dialog = document.getElementById('storybook');
  if (!dialog || !dialog.showModal) return;
  const wand = document.getElementById('storyEnter');
  const target = document.getElementById('storyGlass');
  const stage = dialog.querySelector('.spell-stage');
  const sound = document.getElementById('storySound');
  const hint = document.getElementById('storyDescription');
  const prompt = hint.textContent;
  const canvas = document.getElementById('spellDust');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const noFx = () => reduced.matches || document.documentElement.classList.contains('effects-off');
  const seenKey = 'mirror-storybook-v3';
  let audio, opener, drag, geometry, opening = false;
  let timers = [], motes = [], sparks = [], trail = [], frame, previous;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const random = n => Math.random() * n;

  // Audio starts only after a gesture and can be reused on replay.
  function prepareAudio() {
    if (sound.getAttribute('aria-pressed') !== 'true' || noFx()) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = audio || new Context();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      return audio;
    } catch (_) {}
  }
  function chime(notes) {
    const ac = prepareAudio();
    if (!ac) return;
    notes.forEach((hz, index) => {
      const oscillator = ac.createOscillator(), gain = ac.createGain();
      const at = ac.currentTime + index * .095;
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(.052, at + .018);
      gain.gain.exponentialRampToValueAtTime(.00001, at + 1.45);
      oscillator.connect(gain).connect(ac.destination);
      oscillator.start(at);
      oscillator.stop(at + 1.5);
    });
  }
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(on));
    try { localStorage.setItem('mirror-chime', on ? 'on' : 'off'); } catch (_) {}
    if (on) chime([880,1318]);
    else if (audio) audio.suspend().catch(() => {});
  });

  // Measure untransformed positions once. Both the cursor and the wand tip can hit the glass.
  function measure() {
    const rect = stage.getBoundingClientRect();
    geometry = {
      x:rect.left + rect.width / 2, y:rect.top + rect.height * .48,
      rx:rect.width * .38, ry:rect.height * .36,
      tipX:rect.left + wand.offsetLeft, tipY:rect.top + wand.offsetTop
    };
    const scale = Math.min(devicePixelRatio || 1, 1.75);
    const w = dialog.clientWidth, h = dialog.clientHeight;
    if (!ctx) return;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    motes = Array.from({length:Math.min(85, Math.round(w / 16))}, (_, i) => ({
      x:random(w), y:random(h), r:.6 + random(1.35), seed:random(6.28), star:i % 6 === 0
    }));
  }
  function sparkle(x,y,r,star) {
    ctx.beginPath();
    if (star) {
      ctx.moveTo(x,y-r*1.5);
      ctx.quadraticCurveTo(x+r*.12,y-r*.14,x+r,y);
      ctx.quadraticCurveTo(x+r*.12,y+r*.14,x,y+r*1.5);
      ctx.quadraticCurveTo(x-r*.12,y+r*.14,x-r,y);
      ctx.quadraticCurveTo(x-r*.12,y-r*.14,x,y-r*1.5);
    } else ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  function scatter(x, y, count, speed) {
    if (noFx()) return;
    for (let i=0; i<count; i++) {
      const angle = random(2*Math.PI), v = speed * (.18+random(.82));
      sparks.push({x,y, vx:Math.cos(angle)*v, vy:Math.sin(angle)*v, life:1,
        duration:.34+random(.74), star:i%4===0, r:1+random(2.2)});
    }
    if (sparks.length > 230) sparks.splice(0,sparks.length-230);
  }
  function draw(t) {
    frame = 0;
    if (!dialog.open || document.hidden || noFx() || !ctx) return;
    frame = requestAnimationFrame(draw);
    const dt = Math.min(.05,(t-previous)/1000 || 0);
    previous = t;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#f5d5ff';
    for (const p of motes) {
      const a = t*.001 + p.seed;
      ctx.globalAlpha = .45 + .4*Math.sin(a*p.r);
      sparkle(p.x+13*Math.sin(a*.55),p.y+20*Math.cos(a*.67),p.star ? p.r*2.35 : p.r,p.star);
    }
    if (trail.length) {
      trail = trail.filter(p => t-p.time<360);
      ctx.strokeStyle='#ffe6ff';
      for (let i=1; i<trail.length; i++) {
        const p=trail[i], last=trail[i-1];
        ctx.lineWidth = Math.max(.15,3*(1-(t-p.time)/360));
        ctx.globalAlpha = Math.min(1,ctx.lineWidth/3);
        ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke();
      }
    }
    sparks = sparks.filter(p => {
      p.life -= dt/p.duration;
      if (p.life<=0) return false;
      p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 60*dt;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.star ? '#ffefc5' : '#e6aeff';
      sparkle(p.x,p.y,p.r*p.life*(p.star ? 2.5 : 1),p.star);
      return true;
    });
  }
  function updateFx() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (dialog.open && !noFx() && !document.hidden && ctx) frame = requestAnimationFrame(draw);
    else if (ctx) ctx.clearRect(0,0,canvas.width,canvas.height);
    sound.hidden = noFx();
  }
  document.addEventListener('visibilitychange', updateFx);
  reduced.addEventListener?.('change', updateFx);
  function place(dx,dy) {
    wand.style.setProperty('--x', dx+'px');
    wand.style.setProperty('--y', dy+'px');
  }
  function release() {
    const held = drag;
    drag = null;
    if (held && wand.hasPointerCapture(held.id)) wand.releasePointerCapture(held.id);
    dialog.classList.remove('is-dragging');
    target.removeAttribute('style');
    place(0,0);
    hint.textContent = prompt;
  }
  function awaken() {
    if (!dialog.open || opening) return;
    opening = true;
    clearTimers();
    release();
    if (noFx()) { finish(); return; }
    const g = geometry;
    place(g.x-g.tipX,g.y-g.tipY);
    hint.textContent = '「你来啦。」';
    dialog.classList.add('is-awake');
    chime([523.25,783.99,1046.5,1318.51,1567.98]);
    later(() => scatter(g.x,g.y,140,Math.min(g.ry*4,720)), 215);
    later(() => dialog.classList.add('is-opening'), 920);
    later(finish, 1500);
  }
  function move(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy) < 6) return;
    drag.moved = true;
    const g = geometry, x = g.tipX + dx, y = g.tipY + dy;
    const dist = (px,py) => Math.hypot((px-g.x)/g.rx,(py-g.y)/g.ry);
    const distance = Math.min(dist(x,y),dist(event.clientX,event.clientY));
    place(dx,dy);
    target.style.setProperty('--mx', (50+50*(x-g.x)/g.rx)+'%');
    target.style.setProperty('--my', (50+50*(y-g.y)/g.ry)+'%');
    target.style.setProperty('--magic', Math.max(0,1-distance/3).toFixed(2));
    if (!noFx()) {
      trail.push({x,y,time:performance.now()});
      scatter(x,y,4,80);
    }
    if (distance<=1) awaken();
  }
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Tab') dialog.classList.add('keyboard-nav');
  });
  wand.addEventListener('pointerdown', event => {
    if (opening || drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    prepareAudio();
    drag = {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    wand.setPointerCapture(event.pointerId);
    dialog.classList.add('is-dragging');
    hint.textContent = '让杖尖碰一碰镜面';
  });
  wand.addEventListener('pointermove', move);
  wand.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.id) return;
    move(event);
    if (!drag) return;
    if (drag.moved) release();
    else awaken();
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    wand.addEventListener(type,event => { if (drag?.id === event.pointerId) release(); });
  }
  // A pointer click can also follow a missed drag. Only accept non-pointer activation here.
  wand.addEventListener('click', event => { if (!event.detail) awaken(); });
  target.addEventListener('click', awaken);
  window.addEventListener('resize', () => {
    if (!dialog.open || opening) return;
    if (drag) release();
    measure();
  });
  window.addEventListener('blur', () => { if (drag) release(); });

  // Early pointer motion should still have a visible effect before a user picks up the wand.
  let lastGlint = 0;
  dialog.addEventListener('pointermove', event => {
    if (opening || drag || event.pointerType !== 'mouse' || noFx()) return;
    const now = performance.now();
    if (now - lastGlint < 43) return;
    lastGlint = now;
    const g = geometry;
    if (Math.hypot(event.clientX-g.tipX,event.clientY-g.tipY) < g.rx * .95) {
      scatter(event.clientX,event.clientY,2,34);
    }
  }, {passive:true});

  function openStory(event) {
    if (dialog.open) return;
    opener = event?.currentTarget || null;
    document.getElementById('demoVideo')?.pause();
    clearTimers();
    opening = false;
    document.body.classList.add('storybook-open');
    dialog.classList.toggle('keyboard-nav', !!event && event.detail === 0);
    dialog.showModal();
    wand.focus({preventScroll:true});
    measure();
    updateFx();
  }
  function finish() {
    clearTimers();
    dialog.close();
  }
  dialog.addEventListener('close', () => {
    clearTimers();
    release();
    dialog.classList.remove('is-awake','is-opening');
    document.body.classList.remove('storybook-open');
    sparks = []; trail = [];
    updateFx();
    try { sessionStorage.setItem(seenKey,'seen'); } catch (_) {}
    if (opening) {
      // A replay from the journal lands at the physical mirror as well.
      if (location.hash && location.hash !== '#top') {
        try { history.replaceState(history.state, '', '#top'); } catch (_) {}
      }
      window.scrollTo({top:0,behavior:'instant'});
      (document.querySelector('main h1') || document.getElementById('demo-title'))?.focus({preventScroll:true});
    } else if (opener) opener.focus({preventScroll:true});
    opening = false;
  });
  document.getElementById('storySkip').addEventListener('click',finish);
  document.querySelectorAll('[data-replay]').forEach(button => button.addEventListener('click',openStory));
  let seen = false;
  try { seen = sessionStorage.getItem(seenKey) === 'seen'; } catch (_) {}
  try { sound.setAttribute('aria-pressed', String(localStorage.getItem('mirror-chime') !== 'off')); } catch (_) {}
  const preview = new URLSearchParams(location.search).get('fx');
  if (!location.hash && (!seen || preview === 'open' || preview === 'knock')) {
    openStory();
    if (preview === 'knock') later(awaken,2600);
  }
})();
