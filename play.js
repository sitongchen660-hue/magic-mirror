// The local story works in a file tab. AI is opt-in, only via our loopback server.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const hero = byId('top'), glass = byId('mirrorWake'), stage = byId('mirrorStage');
  const form = byId('say'), input = byId('ask'), send = byId('send');
  const answer = byId('answer'), question = byId('myWords'), choices = byId('choices');
  const matches = byId('matches'), sound = byId('readAloud'), note = byId('playNote');
  const mode = byId('chatMode'), memory = byId('memory');
  const script = window.createMirrorOracle();
  const names = {gentle:'温柔',sharp:'毒舌',praise:'夸夸'};
  const voices = Array.from(document.querySelectorAll('[data-voice]'));
  const starters = ['谁最美？','明天答辩穿什么？','来猜谜'];
  const turns = [], messages = [];
  let persona = 'gentle', cloud = false, pending = null, speaking = false, chattering, lastSpeech;
  const motion = () => !document.documentElement.classList.contains('effects-off');
  const aloud = window.speechSynthesis;
  const server = location.hostname === '127.0.0.1' && location.protocol === 'http:';
  const bridge = server && document.querySelector('meta[name="mirror-service"]')
    ? fetch('/mirror/status').then(r => r.ok ? r.json() : {}).catch(() => ({})) : Promise.resolve({});
  const announce = message => { note.hidden = !message; note.textContent = message; };
  const starter = {
    gentle:'听到啦。\n今天，想聊点什么？',
    sharp:'毒舌上身。\n敢听点实话吗？',
    praise:'夸夸模式就位。\n准备好被夸了吗？'
  };
  function tools(text) {
    send.title = text;
    send.setAttribute('aria-label',text);
    form.classList.toggle('waiting',!!pending);
    byId('talk').setAttribute('aria-busy',String(!!pending));
    stage.classList.toggle('thinking',!!pending);
  }
  function flip(photo) {
    glass.setAttribute('aria-pressed', String(photo));
    const label = photo ? '回到魔镜' : '翻到实物';
    glass.setAttribute('aria-label',label);
    byId('flipGlass').querySelector('span').textContent = label;
  }
  function turnMirror() { flip(glass.getAttribute('aria-pressed') !== 'true'); }
  glass.addEventListener('click',turnMirror);
  byId('flipGlass').addEventListener('click',turnMirror);
  function shine(mood) {
    flip(false);
    const sparkles = glass.querySelector('.glitter');
    sparkles.replaceChildren();
    stage.dataset.mood = mood || 'calm';
    if (!motion()) return;
    const radius = glass.clientWidth * .5;
    for (let i=0;i<14;i++) {
      const star = document.createElement('b');
      const angle = i/14 * Math.PI*2;
      star.style.setProperty('--dx',Math.cos(angle)*radius*(.7+Math.random()*.3)+'px');
      star.style.setProperty('--dy',Math.sin(angle)*radius*(1+Math.random()*.4)+'px');
      star.textContent = i%3 ? '✦' : '⋆';
      star.style.animationDelay = i*.026+'s';
      star.onanimationend = () => star.remove();
      sparkles.append(star);
    }
  }
  hero.addEventListener('pointermove',event => {
    if (!motion() || event.pointerType !== 'mouse') return;
    const r=glass.getBoundingClientRect();
    const x=event.clientX-(r.left+r.width*.5), y=event.clientY-(r.top+r.height*.47);
    const scale=Math.max(100,Math.hypot(x,y));
    glass.style.setProperty('--look-x',3*x/scale+'px');
    glass.style.setProperty('--look-y',2.2*y/scale+'px');
  },{passive:true});
  hero.addEventListener('pointerleave',()=> {
    glass.style.removeProperty('--look-x'); glass.style.removeProperty('--look-y');
  });
  function silence() {
    clearTimeout(chattering);
    stage.classList.remove('speaking');
    if (lastSpeech) { lastSpeech=null; aloud.cancel(); }
  }
  function mute() {
    silence();
    speaking=false;
    sound.setAttribute('aria-pressed','false');
    sound.title='朗读回答';
  }
  function pickVoice() {
    const list = aloud.getVoices();
    return list.find(v=>v.localService && /^zh[-_]CN/i.test(v.lang)) ||
      list.find(v=>v.localService && /^zh/i.test(v.lang)) ||
      list.find(v=>/^zh/i.test(v.lang)) || null;
  }
  function speak(text) {
    silence();
    stage.classList.add('speaking');
    chattering = setTimeout(() => stage.classList.remove('speaking'),Math.min(6000,Math.max(1300,text.length*96)));
    if (!speaking || document.hidden || byId('storybook').open) return;
    const voice = pickVoice();
    if (!voice) { announce('朗读的声音还没准备好，先读文字；声音就绪后会接着读。'); return; }
    const line = new SpeechSynthesisUtterance(text);
    line.voice=voice; line.lang=voice.lang; line.rate=persona==='sharp'?1.1:1;
    line.pitch=persona==='praise'?1.15:1;
    line.onstart = () => {
      if (lastSpeech!==line) return;
      clearTimeout(chattering); stage.classList.add('speaking');
    };
    line.onend = line.onerror = event => {
      if (lastSpeech!==line) return;
      lastSpeech=null; stage.classList.remove('speaking');
      if (event.type==='error') { mute(); announce('朗读暂时不可用，可以继续用文字玩。'); }
    };
    lastSpeech=line;
    aloud.speak(line);
  }
  if (!aloud || !window.SpeechSynthesisUtterance) sound.hidden=true;
  else {
    aloud.getVoices();
    // 声音列表在部分浏览器里是异步加载的；加载好后若仍开着朗读，就把当前回答读出来。
    if (aloud.addEventListener) aloud.addEventListener('voiceschanged',() => {
      if (speaking && !lastSpeech && !pending && !document.hidden && !byId('storybook').open) speak(answer.textContent);
    });
  }
  // iOS Safari 只允许在用户手势里发起第一次朗读：发送前先同步"解锁"（无声）。
  function primeSpeech() {
    if (!speaking || !aloud || document.hidden) return;
    try { const warm = new SpeechSynthesisUtterance(' '); warm.volume = 0; aloud.speak(warm); } catch (_) {}
  }
  sound.addEventListener('click',()=>{
    announce('');
    if (speaking) return mute();
    speaking=true;
    sound.setAttribute('aria-pressed','true'); sound.title='停止朗读';
    if (!pending) speak(answer.textContent);
  });
  function selectPersona(next) {
    if (!Object.hasOwn(names,next)) return;
    if (persona!==next) messages.length=0;
    persona=next; hero.dataset.persona=next;
    voices.forEach(button=>button.setAttribute('aria-pressed', String(button.dataset.voice===next)));
  }
  function suggest(options, followLocal = false) {
    const focused = choices.contains(document.activeElement);
    choices.replaceChildren();
    for (const text of options.slice(0,3)) {
      const button=document.createElement('button');
      button.type='button'; button.textContent=text;
      button.addEventListener('click',()=>ask(text==='谁最美？'?'谁是世界上最美的人？':text, followLocal));
      choices.append(button);
    }
    if (focused) choices.firstChild?.focus({preventScroll:true});
  }
  function paint(text, options, palette, greeting=false, source) {
    answer.className=greeting?'greeting':text.length<23?'brief':text.length>86?'long':'';
    answer.textContent=text; answer.scrollTop=0;
    if (motion() && answer.animate) answer.animate([{opacity:.25,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:335,easing:'ease-out'});
    suggest(options, source==='本地' && cloud && !!turns.at(-1)?.branch);
    byId('whyAnswer').hidden = greeting || !/打.{0,3}分|评分|最美|几分|颜值|排名/.test(question.textContent);
    matches.replaceChildren();
    for (const color of palette||[]) {
      if (!/^#[0-9a-f]{6}$/i.test(color)) continue;
      const swatch=document.createElement('span');
      swatch.setAttribute('role','listitem'); swatch.setAttribute('aria-label',color);
      swatch.style.backgroundColor=color; swatch.title=color;
      matches.append(swatch);
    }
    matches.hidden=!matches.childElementCount;
  }
  function start() {
    question.textContent='魔镜魔镜，听得到吗？';
    paint(starter[persona],starters,null,true);
    stage.dataset.mood='calm';
  }
  function cancel(restore=true) {
    if (!pending) return;
    pending.abort(); pending=null; tools('发送');
    if (restore) {
      const last=turns[turns.length-1];
      if (!last) start();
      else { question.textContent=last.q; paint(last.reply,last.choices,last.palette,false,last.source); }
    }
  }
  function receive(q,result,source) {
    pending=null; tools('发送');
    if (result.persona) selectPersona(result.persona);
    question.textContent=q;
    question.scrollTop=0;
    turns.push({...result,q,source,persona});
    if (turns.length>60) turns.shift();
    paint(result.reply,result.choices,result.palette,false,source);
    shine(result.mood); speak(result.reply);
    const rect=answer.getBoundingClientRect();
    if (rect.top<byId('nav').offsetHeight || rect.top>innerHeight-70) {
      byId('talk').scrollIntoView({block:'center',behavior:motion()?'smooth':'instant'});
    }
  }
  function isLocalCommand(text) {
    return /^(?:切换)?(?:毒舌|温柔|夸夸)(?:上身|模式|版|一点)?[！。!？?]*$/.test(text) ||
      /^(?:魔镜[，, ]*){0,2}(?:现在)?(?:几点了?|谁是世界上最美的人|来猜谜|猜拳|抽一张幸运色)[？?。]*$/.test(text);
  }
  async function ask(raw, localOnly=false) {
    const text=raw.trim().slice(0,240);
    if (!text) { input.focus(); return; }
    cancel(false); silence(); announce(''); flip(false); primeSpeech();
    if (document.activeElement===input && matchMedia('(max-width:760px)').matches) input.blur();
    byId('demoVideo').pause();
    const controller = new AbortController();
    pending=controller; tools('停止回答');
    question.textContent=text; matches.hidden=true;
    byId('whyAnswer').hidden=true;
    answer.className='brief waiting'; answer.textContent='让我想一想…';
    let result,source='本地';
    if (cloud && !localOnly && !isLocalCommand(text)) {
      const outgoing = messages.slice(-10).concat({role:'user',content:text});
      try {
        const res=await fetch('/mirror/chat',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({persona,messages:outgoing}),signal:controller.signal});
        if (!res.ok) throw new Error();
        const data=await res.json();
        if (typeof data.text!=='string'||!data.text.trim()) throw new Error();
        if (controller.signal.aborted) return;
        messages.push(outgoing.at(-1),{role:'assistant',content:data.text});
        if (messages.length>10) messages.splice(0,2);
        source='AI';
        result={reply:data.text,choices:['再具体一点','换个思路','夸夸我'],mood:persona==='praise'?'joy':'calm'};
      } catch (_) {
        if (controller.signal.aborted) return;
        announce('AI 暂时没接通，这句由本地剧本回答。');
      }
    } else if (motion()) {
      await new Promise(resolve=>setTimeout(resolve,295));
    }
    if (pending!==controller) return;
    if (!result) {
      result=script.ask(text,persona);
      result.branch=localOnly || /猜谜|谜语|猜拳|幸运色/.test(text);
    }
    receive(text,result,source);
  }
  byId('whyAnswer').addEventListener('click',()=>byId('rev-rating').click());
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const text=input.value.trim();
    if (!text && pending) { cancel(); return; }
    if (!text) { input.focus(); return; }
    input.value=''; ask(text);
  });
  send.addEventListener('click',event=>{
    if (pending) {event.preventDefault();cancel();}
  });
  voices.forEach(button=>button.addEventListener('click',()=>{
    cancel(false); announce(''); silence();
    const next=button.dataset.voice;
    const prompt=names[next]+'上身';
    selectPersona(next);
    receive(prompt,{reply:starter[next].replace('\n',''),choices:next==='sharp'?['讲个冷笑话','给我打个分','来猜谜']:next==='praise'?['夸夸我','我有点累','明天答辩穿什么？']:starters,mood:next==='sharp'?'wink':next==='praise'?'joy':'calm'},'本地');
  }));
  function show(box) { cancel(); silence(); byId('demoVideo').pause(); if (typeof box.showModal==='function') box.showModal(); else box.setAttribute('open',''); }
  function hide(box) { if (typeof box.close==='function') box.close(); else box.removeAttribute('open'); }
  document.querySelectorAll('.play-box').forEach(dialog=>{
    dialog.querySelector('.dismiss').addEventListener('click',()=>hide(dialog));
    dialog.addEventListener('click',e=>{if(e.target===dialog)hide(dialog);});
  });
  byId('memories').addEventListener('click',()=>{
    const past=byId('past'); past.replaceChildren();
    if (!turns.length) past.textContent='还没有对话，先问我一句吧。';
    for (const turn of turns) {
      const li=document.createElement('li');
      const q=document.createElement('small'), a=document.createElement('p');
      q.textContent=turn.q+'　·　'+names[turn.persona]+' / '+turn.source;
      a.textContent=turn.reply;
      li.append(q,a); past.append(li);
    }
    byId('clearTurns').disabled=!turns.length&&!pending;
    show(memory); past.scrollTop=past.scrollHeight;
  });
  byId('clearTurns').addEventListener('click',()=>{
    cancel(false); silence(); announce(''); input.value=''; script.reset();
    messages.length=turns.length=0; byId('past').replaceChildren(); hide(memory);
    selectPersona('gentle'); flip(false); start();
  });
  function switchMode(next) {
    cancel(false); messages.length=0; script.reset(); cloud=next;
    hide(byId('modeDialog')); mode.classList.toggle('live',cloud);
    mode.querySelector('span').textContent=cloud?'AI 自由聊':'本地剧本';
    start();
    if (cloud) suggest(['我有点累','夸夸我','明天答辩穿什么？']);
    announce(cloud?'已开启 AI，接下来发送的对话会交给模型。':'已切回本地剧本。');
  }
  bridge.then(status=>{
    if (status.ready || location.protocol==='file:') {
      byId('aiOffer').hidden=false;
      byId('useModel').hidden=!status.ready;
      byId('localLink').hidden=!!status.ready;
      byId('aiNote').textContent=status.ready
        ?'开启后，发送的问题与最近五轮 AI 对话会交给原工程配置的云端模型，可能产生接口费用。此前的本地对话、配色画面和录音不会发送给模型。'
        :'在原工程所在的 Mac 上运行网站目录里的「启动魔镜.command」，再进入本机试玩页。';
      mode.querySelector('span').textContent='本地剧本 · 切换 AI';
    }
    if (status.ready && new URLSearchParams(location.search).get('play')==='ai' && !byId('storybook').open) show(byId('modeDialog'));
    window.installMirrorDevices({show,whisper:!!status.whisper,askColor:text=>ask(text,true),fill:text=>{
      input.value=text.slice(0,240); input.focus(); announce('请确认听写内容，再点发送。');
    }});
  });
  mode.addEventListener('click',()=>show(byId('modeDialog')));
  byId('useLocal').addEventListener('click',()=>switchMode(false));
  byId('useModel').addEventListener('click',()=>switchMode(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
  byId('demoVideo').addEventListener('play',silence);
  document.querySelectorAll('[data-replay]').forEach(button=>button.addEventListener('click',()=>{cancel();silence();}));
  window.addEventListener('pagehide',()=>{silence();cancel();});
  start();
})();
