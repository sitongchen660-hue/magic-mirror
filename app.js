/* 魔镜魔镜 · 作品展示页
 * 纯原生 JS，无依赖。只做四件事：进场显示、演示章节联动、图表与提交记录的渲染、导航状态。
 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var el = function (tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var fmtTime = function (s) { return Math.floor(s / 60) + ':' + pad(Math.floor(s % 60)); };

  /* ───────── 1. 演示章节：点击跳转，播放时高亮 ───────── */
  var CHAPTERS = [
    { t: 0, title: '唤醒', note: '烟雾聚成一张脸，大约 4 秒后开口问好',
      turns: [{ q: '魔镜魔镜。', a: '你好主人，今天有什么要找本魔镜讨论的？' }] },
    { t: 10.3, title: '童话问句', note: '这是提前写好的回答，换了性格也一样',
      turns: [{ q: '魔镜魔镜，谁是世界上最美丽的女人？', a: '美的标准没有统一答案，我不再做主观评判。我可以读取环境与你的状态数据，可视化展示、为你推荐适配的穿搭。' }] },
    { t: 28.5, title: '实时天气', note: '问到天气才查询腾讯天气，镜面左侧同步浮现天气卡',
      turns: [{ q: '今天合肥天气怎么样？', a: '今天合肥雾转阴，气温 12 到 20 度，湿度 68%，东风 4–5 级，当前有霾。出门戴件薄外套就行，不用戴雨具。' }] },
    { t: 46.6, title: '说新闻', note: '把头条热搜交给模型，请它用聊天的语气讲出来',
      turns: [{ q: '最近有什么新闻？', a: '近期有这几条值得关注的新闻：……（当天的头条热搜，一条一句讲清，末尾问你感兴趣哪条）' }] },
    { t: 72, title: '视觉端详', note: '把一帧画面和问题一起交给多模态模型，这一轮等了约 10 秒',
      turns: [{ q: '我今天看起来状态怎么样？', a: '状态挺好的。你扎了双麻花辫，配这件奶黄色的绒绒外套，整个人的气色显得干净又柔和，很有少女感。要是想再亮一点，可以换件浅米色或燕麦色的内搭，和外套同色系会更显温柔。' }] },
    { t: 102, title: '穿搭建议', note: '它把摄像头看到的衣服和明天的天气一起考虑了进去',
      turns: [{ q: '我该穿什么衣服？明天降温我该怎么搭？', a: '明天降雨转小雨，13 到 19 度，确实要保暖。你身上这件奶黄色绒绒外套就是很好的底子，里面加件白色或燕麦色的高领打底，既同色系，又挡风。下面配深色直筒牛仔裤，再带把伞就齐了。' }] },
    { t: 132, title: '求打分', note: '我在提示词里写了，拒绝打分后要给出具体建议',
      turns: [{ q: '那给我的造型打个分吧。', a: '打分这件事本魔镜不干。不过你这身奶黄色外套，配双麻花辫，清爽又舒服。明天降温，加件白色高领打底，会更保暖，也更有层次。' }] },
    { t: 161, title: '毒舌上身', note: '口令切换性格，预先合成的第一句台词可以马上播放',
      turns: [
        { q: '毒舌上身。', a: '毒舌上身。敢照镜子，就要敢听实话。' },
        { q: '毒舌点评下合肥这天气。', a: '合肥的天气比你的化妆步骤还离谱，早上雾蒙蒙，中午霾乎乎，晚上还要飘点雨，一丝一丝。你以为穿对了外套就能拿捏它，它分分钟教你做人。' },
        { q: '讲个冷笑话。', a: '为什么柯南永远都长不大？因为真相只有一个——就是它被打了一针 APTX4869。' }
      ] },
    { t: 207, title: '夸夸上身', note: '切换到夸夸模式，第二轮看过画面后约 8 秒开口',
      turns: [
        { q: '夸夸上身。', a: '夸夸模式就位，准备好被夸了吗？' },
        { q: '那你说说我今天看起来怎么样？', a: '今天的你，把头发分成两条辫子，配上这件奶黄色的翻领外套，显得干净清爽，很衬你的肤色。想让整体更精神一点的话，可以选一件白色或燕麦色的内搭，和外套同色系，层次感会更好。' }
      ] },
    { t: 245.5, title: '报时', note: '每轮对话都读一次本地时钟，报时不用联网',
      turns: [{ q: '现在几点了？', a: '现在是 2026 年 11 月 3 日，星期二，下午 2 点 45 分。' }] },
    { t: 258.5, title: '收场', note: '烟雾散去，回到黑镜',
      turns: [{ q: '谢谢你，魔镜。', a: '不客气，被你需要的感觉很好。' }] }
  ];

  var video = $('#demoVideo');
  var chipsEl = $('#chips');
  var listEl = $('#scriptList');
  var sceneText = $('#sceneText');
  var sceneHeading = $('#sceneHeading');
  var playNotice = $('#playNotice');
  var chips = [];
  var scenes = [];
  var activeIndex = -1;
  var pendingIndex = null;

  function scrollBehavior() {
    return reduceMotion || document.documentElement.classList.contains('effects-off') ? 'instant' : 'smooth';
  }

  // 窄屏只移动横排目录，播放过程中不改变页面的阅读位置。
  function centerChapter(button) {
    if (chipsEl.scrollWidth <= chipsEl.clientWidth) return;
    chipsEl.scrollTo({
      left: button.offsetLeft - (chipsEl.clientWidth - button.offsetWidth) / 2,
      behavior: scrollBehavior()
    });
  }

  function setActive(index) {
    if (index === activeIndex) return;
    activeIndex = index;
    chips.forEach(function (button, i) {
      button.classList.toggle('is-past', i < index);
      if (i === index) button.setAttribute('aria-current', 'time');
      else button.removeAttribute('aria-current');
      scenes[i].classList.toggle('is-active', i === index);
    });
    sceneHeading.textContent = '第 ' + pad(index + 1) + ' 幕　' + CHAPTERS[index].title;
    sceneText.replaceChildren($('.reel-lines', scenes[index]).cloneNode(true));
    centerChapter(chips[index]);
  }

  function seekTo(index) {
    var chapter = CHAPTERS[index];
    if (!chapter) return;
    setActive(index);
    playNotice.hidden = true;
    // 首次加载期间如果连点几幕，只跳到最后选中的那一幕。
    if (video.readyState >= 1) video.currentTime = chapter.t;
    else pendingIndex = index;
    var playing = video.play();
    if (playing) playing.catch(function (error) {
      if (error.name === 'AbortError' || index !== activeIndex) return;
      playNotice.textContent = error.name === 'NotAllowedError'
        ? '已选好这一幕，请点视频上的播放键。'
        : '视频暂时无法播放，可以展开下方的对话稿。';
      playNotice.hidden = false;
    });
    var rect = video.getBoundingClientRect();
    var narrow = window.matchMedia('(max-width:679px)').matches;
    var navHeight = nav ? nav.offsetHeight : 0;
    if (rect.top < navHeight || rect.bottom > window.innerHeight - (narrow ? 152 : 0)) {
      video.scrollIntoView({ behavior: scrollBehavior(), block: narrow ? 'start' : 'center' });
    }
  }

  function syncActive() {
    if (pendingIndex !== null) return;
    var index = 0;
    while (index + 1 < CHAPTERS.length && video.currentTime >= CHAPTERS[index + 1].t) index++;
    setActive(index);
  }

  function renderChapters() {
    CHAPTERS.forEach(function (chapter, index) {
      var chapterButton = el('button', 'reel-chapter');
      chapterButton.type = 'button';
      chapterButton.setAttribute('aria-controls', 'demoVideo');
      chapterButton.setAttribute('aria-label', '播放 ' + fmtTime(chapter.t) + ' ' + chapter.title);
      chapterButton.appendChild(el('span', 'reel-time', fmtTime(chapter.t)));
      chapterButton.appendChild(el('span', 'reel-name', chapter.title));
      chapterButton.addEventListener('click', function () { seekTo(index); });
      chipsEl.appendChild(chapterButton);
      chips.push(chapterButton);

      var scene = el('li');
      var replay = chapterButton.cloneNode(true);
      replay.addEventListener('click', function () { seekTo(index); });
      scene.appendChild(replay);
      var lines = el('div', 'reel-lines');
      chapter.turns.forEach(function (turn) {
        var q = el('p', 'reel-question');
        q.appendChild(el('b', null, '我'));
        q.appendChild(el('span', null, turn.q));
        lines.appendChild(q);
        var a = el('p', 'reel-answer');
        a.appendChild(el('b', null, '魔镜'));
        a.appendChild(el('span', null, turn.a));
        lines.appendChild(a);
      });
      if (chapter.note) lines.appendChild(el('p', 'reel-note', chapter.note));
      scene.appendChild(lines);
      listEl.appendChild(scene);
      scenes.push(scene);
    });
    setActive(0);
  }

  if (video && chipsEl && listEl && sceneText && sceneHeading) {
    renderChapters();
    window.addEventListener('mirror:playchapter', function (event) {
      if (Number.isInteger(event.detail)) seekTo(event.detail);
    });
    video.addEventListener('loadedmetadata', function () {
      if (pendingIndex === null) return;
      video.currentTime = CHAPTERS[pendingIndex].t;
      pendingIndex = null;
    });
    video.addEventListener('playing', function () { playNotice.hidden = true; });
    video.addEventListener('timeupdate', syncActive);
    video.addEventListener('seeked', syncActive);
    video.addEventListener('ended', syncActive);
  }

  /* ───────── 2. 进场显示 ───────── */
  var revealTargets = $$('.reveal');
  function showAll() { revealTargets.forEach(function (node) { node.classList.add('is-in'); }); }
  function reveal(node) {
    if (node.classList.contains('is-in')) return;
    node.classList.add('is-in');
    if (node.querySelector) countUp(node);
  }

  if (!('IntersectionObserver' in window) || reduceMotion) {
    showAll();
  } else {
    var io = new IntersectionObserver(function (entries) {
      var batch = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var node = entry.target;
        node.style.setProperty('--rd', (batch * 0.07) + 's');
        batch += 1;
        io.unobserve(node);
        reveal(node);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    revealTargets.forEach(function (node) { io.observe(node); });

    // 保险：个别内嵌浏览器不派发 IntersectionObserver。已经在视口里却还没显示的，补上。
    var pending = revealTargets.slice();
    var queued = false;
    function sweep() {
      queued = false;
      var vh = window.innerHeight;
      pending = pending.filter(function (node) {
        var rect = node.getBoundingClientRect();
        if (rect.height > 0 && rect.top < vh - 24 && rect.bottom > 0) { reveal(node); return false; }
        return true;
      });
    }
    function queueSweep() {
      if (queued || !pending.length) return;
      queued = true;
      window.requestAnimationFrame(sweep);
    }
    window.addEventListener('scroll', queueSweep, { passive: true });
    window.addEventListener('resize', queueSweep);
    window.addEventListener('load', function () { window.setTimeout(queueSweep, 900); });
  }

  /* ───────── 3. 数字滚动 ───────── */
  var counted = [];
  function countUp(scope) {
    $$('.num[data-count]', scope).concat(scope.matches && scope.matches('.num[data-count]') ? [scope] : []).forEach(function (node) {
      if (counted.indexOf(node) >= 0) return;
      counted.push(node);
      var target = parseFloat(node.getAttribute('data-count'));
      var decimals = parseInt(node.getAttribute('data-decimals') || '0', 10);
      if (reduceMotion || document.documentElement.classList.contains('effects-off')) { node.textContent = target.toFixed(decimals); return; }
      var start = null;
      var duration = 1100;
      function tick(ts) {
        if (start === null) start = ts;
        var p = Math.min(1, (ts - start) / duration);
        var eased = 1 - Math.pow(1 - p, 3);
        node.textContent = (target * eased).toFixed(decimals);
        if (p < 1) window.requestAnimationFrame(tick);
      }
      node.textContent = (0).toFixed(decimals);
      window.requestAnimationFrame(tick);
    });
  }
  if (reduceMotion || !('IntersectionObserver' in window)) {
    $$('.num[data-count]').forEach(function (node) {
      node.textContent = parseFloat(node.getAttribute('data-count')).toFixed(parseInt(node.getAttribute('data-decimals') || '0', 10));
    });
  }

  /* ───────── 4. 导航 ───────── */
  var nav = $('#nav');
  var toggle = $('#navToggle');
  var navLinks = $$('.nav-links a');
  function onScroll() { if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.querySelector('.sr-only').textContent = open ? '关闭菜单' : '打开菜单';
    });
  }

  function hideNav() {
    if (!nav.classList.contains('is-open')) return;
    toggle.click();
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) { hideNav(); toggle.focus(); }
  });
  document.addEventListener('click', function (event) {
    if (!toggle.contains(event.target)) hideNav();
  });

  // 当前章节以视口 40% 处为准。在页尾高亮最后一节。
  var spySections = navLinks.map(function (link) { return { link: link, node: $(link.getAttribute('href')) }; }).filter(function (item) { return item.node; });
  function updateSpy() {
    var line = window.innerHeight * 0.4;
    var current = null;
    spySections.forEach(function (item) {
      var rect = item.node.getBoundingClientRect();
      if (rect.top <= line && rect.bottom > line) current = item;
    });
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      current = spySections[spySections.length - 1];
    }
    navLinks.forEach(function (link) {
      var on = current !== null && link === current.link;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', updateSpy, { passive: true });
  window.addEventListener('resize', updateSpy);
  document.addEventListener('toggle', updateSpy, true);
  updateSpy();

  /* ───────── 5. 时间线与提交记录 ───────── */
  var commits = Array.isArray(window.MM_COMMITS) ? window.MM_COMMITS : [];
  var MILESTONES = {
    'v2': '三套人设', 'v5': '魔镜之眼：能看', 'v9': '逐句开口', 'v12': '天气卡 + 声波环',
    'v13': '语音打断', 'v16': '合成并发池', 'v17': '拼音口型', 'v23.4': '本地识别',
    'v23.6': '不审判写进提示词', 'v23.10': '双通道竞速'
  };

  function renderTimeline() {
    var tl = $('#timeline');
    if (!tl || !commits.length) return;
    var total = commits.length;
    tl.style.setProperty('--total', total);

    // 按天分组，标出每天的起点
    var days = [];
    commits.forEach(function (commit, i) {
      var day = commit.date.slice(5, 10);
      var last = days[days.length - 1];
      if (!last || last.day !== day) days.push({ day: day, start: i, count: 1 });
      else last.count += 1;
    });
    var head = el('div', 'tl-head');
    var ticks = el('div', 'tl-ticks');
    days.forEach(function (day, i) {
      var label = el('div', 'tl-day');
      label.style.setProperty('--start', day.start);
      label.appendChild(el('b', null, day.day.replace('-', '/')));
      label.appendChild(el('small', null, day.count + ' 次提交'));
      head.appendChild(label);
      if (i > 0) {
        var sep = el('span', 'tl-sep');
        sep.style.left = 'calc(' + day.start + ' / ' + total + ' * 100%)';
        ticks.appendChild(sep);
      }
    });

    var miles = [];
    commits.forEach(function (commit, i) {
      var tick = el('span', 'tick' + (commit.version ? ' is-ver' : ''));
      tick.style.setProperty('--k', i);
      tick.title = commit.version + ' ' + commit.date.slice(5) + ' · ' + commit.subject;
      tick.appendChild(el('i'));
      ticks.appendChild(tick);
      if (MILESTONES[commit.version]) {
        var mile = el('span', 'tl-mile');
        mile.style.left = ((i + 0.5) / total * 100) + '%';
        mile.appendChild(el('b', null, commit.version));
        mile.appendChild(document.createTextNode(MILESTONES[commit.version]));
        ticks.appendChild(mile);
        miles.push({ node: mile, index: i });
      }
    });
    tl.appendChild(head);
    tl.appendChild(ticks);

    // 标签防重叠：从左到右贪心分配到三条行；贴边的标签对齐到容器内侧
    function placeMilestones() {
      var width = ticks.clientWidth;
      if (!width) return;
      var slot = width / total;
      var rightEdge = [-Infinity, -Infinity, -Infinity, -Infinity];
      miles.forEach(function (item) {
        var node = item.node;
        node.style.setProperty('--row', 0);
        var w = node.offsetWidth;
        var center = (item.index + 0.5) * slot;
        var left = Math.min(Math.max(center, w / 2 + 2), width - w / 2 - 2);
        var row = 0;
        while (row < 3 && left - w / 2 < rightEdge[row] + 14) row += 1;
        rightEdge[row] = left + w / 2;
        node.style.setProperty('--row', row);
        node.style.left = left + 'px';
        node.style.transform = 'translateX(-50%)';
      });
    }
    placeMilestones();
    window.addEventListener('resize', placeMilestones);
    var historyEntry = tl.closest('details');
    if (historyEntry) historyEntry.addEventListener('toggle', placeMilestones);
  }

  function renderChangelog() {
    var list = $('#commitList');
    if (!list || !commits.length) return;
    commits.forEach(function (commit) {
      var item = el('li', 'commit ' + (commit.version ? 'is-ver' : 'is-doc'));
      var details = el('details');
      var summary = el('summary');
      var date = commit.date.slice(5);
      summary.appendChild(el('span', commit.version ? 'commit-ver' : 'commit-ver-empty', commit.version || '文档'));
      summary.appendChild(el('span', 'commit-date', date));
      summary.appendChild(el('span', 'commit-subject', commit.subject));
      details.appendChild(summary);
      if (commit.body) details.appendChild(el('div', 'commit-body', commit.body));
      item.appendChild(details);
      list.appendChild(item);
    });
    var only = $('#onlyVersions');
    function applyFilter() {
      var on = !only || only.checked;
      $$('.commit', list).forEach(function (node) { node.classList.toggle('is-hidden', on && node.classList.contains('is-doc')); });
    }
    if (only) only.addEventListener('change', applyFilter);
    applyFilter();
  }
  renderTimeline();
  renderChangelog();

  /* ───────── 6. 图片放大 ───────── */
  var lightbox = $('#lightbox');
  var lightboxImg = $('#lightboxImg');
  $$('[data-lightbox]').forEach(function (button) {
    button.addEventListener('click', function () {
      if (!lightbox || !lightbox.showModal) { window.open(button.getAttribute('data-lightbox')); return; }
      lightboxImg.src = button.getAttribute('data-lightbox');
      lightboxImg.alt = $('img', button).alt;
      lightbox.showModal();
    });
  });
  if (lightbox) {
    var close = $('#lightboxClose');
    if (close) close.addEventListener('click', function () { lightbox.close(); lightboxImg.removeAttribute('src'); });
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox) { lightbox.close(); lightboxImg.removeAttribute('src'); }
    });
    lightbox.addEventListener('close', function () { lightboxImg.removeAttribute('src'); }); // Esc 关闭
  }
})();
