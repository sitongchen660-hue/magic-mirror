/* A self-contained, branching script for the mirror. No network, DOM, camera or storage access. */
(function () {
  'use strict';

  // Only explicit commands change the voice. “太温柔了” and “夸夸我” are ordinary turns.
  const voices = [
    ['gentle', /温柔上身|温柔模式|温柔版|温柔一点|切换到?温柔/, '温柔上身，慢慢说，我在。'],
    ['sharp', /毒舌上身|毒舌模式|毒舌版|毒舌一点|切换到?毒舌|损友模式/, '毒舌上身。敢照镜子，就要敢听实话。'],
    ['praise', /夸夸上身|夸夸模式|夸夸版|夸我模式|彩虹屁|切换到?夸夸/, '夸夸模式就位，准备好被夸了吗？']
  ];
  const starters = ['谁是世界上最美的人？', '明天答辩穿什么？', '来猜谜'];
  const detours = ['夸夸我', '讲个冷笑话', '抽一张幸运色'];
  // The five jokes from the classroom version, rotated without replacement.
  const jokes = [
    '手机跟我比谁更重要，它输了。手机只能帮你自拍，我还能让你自省。',
    '全家最会讲冷笑话的是冰箱，它肚子里装的全是冷知识。',
    '蚊子现在都不爱咬大学生了，天天熬夜，血是苦的。',
    '口罩平时话很少，它就怕自己说漏了嘴。',
    '胶带的人生格言，能糊弄过去的，就别撕破脸。'
  ];
  // Question, answer, alternatives, hint.
  const riddles = [
    ['我住在框里，学你眨眼。你一转身，我就只肯给你看背影。我是谁？', '镜子', '照片', '影子', '没开灯的时候，你很难在我身上看清自己。'],
    ['我没有嘴，你喊一句，我就还你一句。在空山里最容易找到我。', '回声', '山风', '倒影', '你叫自己的名字，我也会叫你的名字。'],
    ['越是拿走我的东西，我就变得越大。我是什么？', '坑', '口袋', '气球', '拿一把小铲子，在沙滩上试试。'],
    ['白天跟你跑，路灯下变长，关了灯就悄悄溜走。', '影子', '月亮', '烟雾', '它贴在地上，跟着你的脚走。'],
    ['穿过玻璃不打碎它，落进湖里不打湿自己。我是什么？', '光', '雨滴', '石子', '在窗边伸出手，你能把它挡住。'],
    ['我有许多齿，却从来不咬人。每天早上，我从发梢出发。', '梳子', '拉链', '皇冠', '遇见头发打结时，我得慢一点走。']
  ];
  const colors = {
    红:'#AF304B', 橙:'#EA8E48', 黄:'#EDC554', 绿:'#4D8566', 蓝:'#537FC2', 紫:'#9675C9',
    粉:'#EEA1B8', 黑:'#252331', 白:'#F7F4EF', 灰:'#A2A5AC', 棕:'#85543F', 米白:'#F0E4CC',
    藏蓝:'#243656', 浅灰:'#D2D1D8', 深棕:'#563B33', 雾蓝:'#94AFC8', 奶黄:'#FAE4A3',
    浅卡其:'#C9AE8C', 酒红:'#762F49', 墨绿:'#204B42', 银灰:'#BCBFCD'
  };
  // Two outfits per base colour. The order also determines the swatches shown in the mirror.
  const pairs = {
    红:[['藏蓝','白'],['米白','深棕']], 橙:[['米白','深棕'],['藏蓝','白']],
    黄:[['雾蓝','白'],['深棕','米白']], 绿:[['米白','棕'],['灰','白']],
    蓝:[['白','棕'],['浅灰','酒红']], 紫:[['浅灰','白'],['米白','深棕']],
    粉:[['灰','白'],['藏蓝','米白']], 黑:[['浅灰','酒红'],['米白','黑']],
    白:[['藏蓝','棕'],['浅卡其','墨绿']], 灰:[['黑','酒红'],['白','雾蓝']],
    棕:[['米白','黑'],['雾蓝','白']], 米白:[['棕','白'],['藏蓝','酒红']],
    藏蓝:[['米白','深棕'],['浅灰','白']], 浅灰:[['藏蓝','白'],['黑','酒红']],
    深棕:[['浅卡其','米白'],['浅灰','白']], 雾蓝:[['白','棕'],['浅灰','酒红']],
    奶黄:[['藏蓝','白'],['棕','米白']], 浅卡其:[['白','棕'],['藏蓝','白']],
    酒红:[['灰','白'],['米白','黑']], 墨绿:[['米白','棕'],['灰','黑']],
    银灰:[['藏蓝','白'],['黑','酒红']]
  };
  const colorTokens = Object.keys(colors).sort((a,b) => b.length-a.length).join('|');
  const colorPattern = new RegExp('(' + colorTokens + ')(?:色|上衣|外套|衬衫|衣服|裙|卫衣|毛衣|T恤|大衣|针织|风衣|短袖|长袖|$)', 'i');
  const occasions = [
    [/答辩|面试|汇报|演讲|上台|正式|通勤|上班/, 'formal'],
    [/约会|见面|拍照|聚会|浪漫/, 'date'],
    [/上课|逛街|休闲|出游|日常|出门|随意/, 'casual']
  ];

  window.createMirrorOracle = function () {
    let state;
    function reset() {
      state = { voice:'gentle', last:'', quiz:null, bags:{}, color:null, occasion:'casual', weather:'', outfit:0 };
    }
    reset();

    function draw(name, entries) {
      let bag = state.bags[name];
      if (!bag || !bag.remaining.length) {
        const previous = bag && bag.last;
        bag = {remaining:entries.slice(), last:previous};
        state.bags[name] = bag;
      }
      let i = Math.floor(Math.random()*bag.remaining.length);
      if (bag.remaining[i] === bag.last && bag.remaining.length>1) i=(i+1)%bag.remaining.length;
      bag.last = bag.remaining.splice(i,1)[0];
      return bag.last;
    }

    function line(gentle, sharp, praise) {
      return state.voice === 'sharp' ? sharp : state.voice === 'praise' ? praise : gentle;
    }
    function answer(topic, reply, choices, mood='calm') {
      state.last = topic;
      if (topic !== 'quiz') state.quiz=null;
      return {reply, choices:choices.slice(), mood};
    }
    function askRiddle() {
      const [question, correct, a, b, hint] = draw('riddles',riddles);
      const options = [a,b];
      options.splice(Math.floor(Math.random()*3),0,correct);
      state.quiz = {options,correct,hint};
      return answer('quiz', question, options, 'thought');
    }
    function guess(text) {
      const q = state.quiz;
      const picked = q.options.find(option => text === option || text === '是'+option || text === '我猜是'+option);
      const next = ['再来一题','猜拳','抽一张幸运色'];
      if (picked === q.correct || text === '我猜'+q.correct) {
        return answer('solved',line('猜对了！就是','镜面还没蒙上雾，就被你猜穿了。是','你抓住了线索！答案就是')+'「'+q.correct+'」。',next,'joy');
      }
      if (/答案|揭晓|猜不出|不知道|放弃/.test(text)) {
        return answer('solved','谜底是「'+q.correct+'」。下次我可以先给你一点提示。',next,'wink');
      }
      if (picked || /提示|线索|我猜/.test(text)) {
        if (picked) q.options = q.options.filter(option => option !== picked);
        return answer('quiz',(picked ? '再试试。' : '偷偷告诉你，')+q.hint,[...q.options.slice(0,2),'揭晓答案'].slice(0,3),'thought');
      }
      return null;
    }

    function outfit(text, color, occasion, weather) {
      if (occasion) state.occasion = occasion;
      if (weather) state.weather = weather;
      if (color) state.color = color;
      const formal = state.occasion === 'formal', date = state.occasion === 'date';
      const base = state.color || (formal ? '白' : date ? '粉' : '雾蓝');
      const change = /换一套|换一种|另一套|不喜欢|再来一套|再搭/.test(text);
      state.outfit = change ? 1-state.outfit : 0;
      const [lower, accent] = pairs[base][state.outfit];
      const top = {cold:'针织衫', hot:'短袖', wet:'防雨外套'}[state.weather] || (formal ? '衬衫' : '上衣');
      const bottom = formal ? '直筒裤' : state.outfit ? '阔腿裤' : '长裤';
      const extra = {cold:'出门再加一件挡风外套。',hot:'面料挑轻薄透气的。',wet:'记得挑双防滑的鞋。'}[state.weather]
        || (formal ? '穿好后抬手试试翻页的动作。' : date ? '让包的颜色和鞋子呼应。' : '把袖口挽一折，露出手腕。');
      const lead = change ? line('换个搭法。','上一套下班。','知道不喜欢什么也很有用。')
        : formal ? line('上台，试试这套。','答辩靠内容，衣柜就别加戏了。','上台前先想好穿搭，很周到。')
        : line(date ? '约会可以这样穿。' : '试试这样。','衣柜先别开会了。','这个搭配可以有个小亮点。');
      const reply = lead+base+'色'+top+'配'+lower+'色'+bottom+'，用'+accent+'色鞋收尾。'+extra;
      const result = answer('outfit',reply,['换一套', state.weather==='cold' ? '天气很热' : '有点冷', formal ? '上课怎么搭' : '答辩怎么搭'],'joy');
      result.palette = [base,lower,accent].map(name => colors[name]);
      return result;
    }

    function ask(raw, persona) {
      if (['gentle','sharp','praise'].includes(persona)) state.voice=persona;
      const text=String(raw || '').normalize('NFKC').replace(/[\s，。！、？!?.,~～“”「」]/g,'').replace(/^(魔镜){1,2}/,'');
      const again=/^(再来|再来一个|再来一题|再来一次|换一个|再来一局|继续)$/.test(text);
      const command = text.length <= 10 && voices.find(item => item[1].test(text));
      if (command) {
        state.voice=command[0];
        const choices={sharp:['给我打个分','我又拖延了','讲个冷笑话'],praise:['夸夸我','我有点累','明天答辩穿什么？'],gentle:starters};
        return {...answer('voice',command[2],choices[state.voice],state.voice==='sharp'?'wink':'joy'),persona:state.voice};
      }
      if (/作者|谁做的|谁做了你|怎么做出来|怎么做的|怎么实现|vibe.?coding|陈思彤/i.test(text)) {
        return answer('creator','是陈思彤和室友把我装起来的。她用 Claude Code 改我的软件，再站回镜子前，一句句试。下面的手记记着我闹过的笑话。',['谁最美？','给我打个分','来猜谜'],'wink');
      }
      if (!text || /^(你好|嗨|哈喽|你好呀|你好啊|听得到吗|听得见吗|hi|hello|在吗|早安|晚上好|早上好|打个招呼)$/i.test(text)) {
        return answer('hello',line('你好呀，今天想和我聊点什么？','镜面擦亮了，实话也准备好了。先聊什么？','欢迎回来。愿意给自己留一点聊天的时间，真好。'),starters,'joy');
      }
      if (/^(谢谢你?)?(再见|拜拜|结束对话|晚安|休息吧|下次见|回头见|bye)$/i.test(text)) {
        const bye=line('那就下次见。出门前，记得朝镜子里的人笑一下。','好，今天先放过衣柜。下次见！','谢谢你来找我说话。希望你带着一点好心情离开。');
        reset();
        return answer('bye',bye,['魔镜魔镜','抽一张幸运色'],'calm');
      }
      if (/^(多谢|谢谢你?|谢啦|谢谢你啦|感谢)(魔镜)?$/.test(text)) {
        return answer('thanks',line('不客气，被你需要的感觉很好。','口头谢礼收到。再来一局猜拳算利息？','你还专门停下来道了声谢，真暖心。'),['猜拳','抽一张幸运色','再见'],'joy');
      }
      if (/谁/.test(text) && /最美|最漂亮|最帅|最好看/.test(text)) {
        return answer('beauty','美的标准没有统一答案。我把童话里那张排行榜收起来了。今天想为哪个场合打扮？',['上台答辩','出门约会','日常上课'],'wink');
      }
      if (/打.{0,3}分|评分|几分|分数|排名|谁更|谁比较|睿评|外貌|颜值|美不美|丑不丑|漂亮吗|好看吗|美吗|帅吗|好不好看/.test(text)) {
        return answer('rating',line('我不给长相打分。你可以告诉我今天穿了什么颜色，我们围着它搭一套。','打分业务早就关门了。搭衣服的窗口还开着，想留哪件上衣？','你值得比一个分数更具体的回答。挑一件你喜欢的上衣，让它做主角吧。'),['紫色上衣','白色衬衫','奶黄外套'],'wink');
      }
      if (state.quiz) {
        const turn=guess(text);
        if (turn) return turn;
      }
      if (/猜谜|谜语|脑筋急转弯|出题|再来一题/.test(text) || (again && ['solved','quiz'].includes(state.last))) return askRiddle();
      if (/^(石头|剪刀|布|我出石头|我出剪刀|我出布)$/.test(text)) {
        const hands=['石头','剪刀','布'];
        const yours=hands.indexOf(text.replace('我出','')), mine=Math.floor(Math.random()*3);
        const result=mine===yours?'平局！再试一次？':(mine+1)%3===yours?'这局我赢了。你想扳回来吗？':'你赢了！连魔镜都没猜到你的下一手。';
        return answer('hand','我出'+hands[mine]+'，你出'+hands[yours]+'。'+result,['再来一局','来猜谜','讲个冷笑话'],'wink');
      }
      if (/猜拳|石头剪刀布|再来一局/.test(text) || (again && state.last==='hand')) {
        return answer('hand','剪刀、石头、布！我藏好手了。你出什么？',['石头','剪刀','布'],'wink');
      }
      if (/笑话|逗我|开心一下/.test(text) || (again && state.last==='joke')) {
        return answer('joke',draw('jokes',jokes),['再来一个','来猜谜','夸夸我'],'wink');
      }
      if (/好累|有点累|太累|累了|疲惫|累死|不开心|难过|压力|烦躁|好烦|伤心|委屈|心情不好|好困|没精神|安慰|抱抱|^累$/.test(text)) {
        return answer('rest',line('那就先在镜子前停一会儿。今天哪件事可以明天再做？','这张待办清单怎么还学会自己繁殖了？先放下一件，我陪你歇一会儿。','能说出自己累了，说明你有留心自己的感受。今天允许自己慢一点。'),['给我一句咒语','讲个冷笑话','明天再做吧'],'calm');
      }
      if (/明天再做|拖延|作业|截止|赶工|不想学|不想上班|ddl/i.test(text)) {
        return answer('work',line('可以先写下明天开始的第一步。比如「打开文档，写下标题」，然后合上电脑。','截止日期不会自己挪窝。今晚先写一行，明天就不用和空白页对视。','肯把卡住的地方说出来，已经是个开始。把下一步写成一句话留给明天吧。'),['夸夸我','讲个冷笑话','晚安'],'calm');
      }
      if (/夸|鼓励|加油|自信|给我力量/.test(text) || (again && state.last==='praise')) {
        const options = [
          line('你知道自己想听一句好话，还能直接开口要。这份坦率我很喜欢。','让别人猜心思的戏码终于停演了。想听夸奖就直说，痛快！','我喜欢你主动来要一句夸奖。知道怎样让自己开心一点，是很实在的本事。'),
          line('你愿意停下来，给自己留一句鼓励。愿你下次也肯把这份耐心留给自己。','连给自己加油都能找到外援，这招可比一个人闷头硬扛聪明。','今天你为自己做了一件小事，主动来听一句温柔的话。我喜欢这份主动。')
        ];
        const reply=state.last==='rest' ? '你刚才说累了，现在又主动给自己找一点鼓励。我喜欢你这样照顾自己。' : draw('praise'+state.voice,options);
        return answer('praise',reply,['再夸一句','抽一张幸运色','毒舌上身'],'joy');
      }
      if (/咒语|施法|许愿|魔法|抽签|祝福/.test(text) || (again && state.last==='spell')) {
        return answer('spell',draw('spells',[
          '跟我念，星星慢一点，月亮晚一点，给今天的我留一小段空白。',
          '咒语只有四个字，先试试看。念完以后，从最小的一步开始。',
          '让明天的风，先把好消息吹到你的窗台。现在，轻轻眨一下眼。'
        ]),['再来一个','抽一张幸运色','来猜谜'],'joy');
      }
      if (/几点|报时|时间|几号|日期|星期|周几/.test(text)) {
        const now=new Date();
        const time=now.getHours()+'点'+String(now.getMinutes()).padStart(2,'0')+'分';
        const date=(now.getMonth()+1)+'月'+now.getDate()+'日，星期'+'日一二三四五六'[now.getDay()];
        return answer('time',line('按你设备上的钟，','魔镜兼职报时，工资至今没结。设备上是','懂得给自己留意时间。按设备上的钟，')+date+'，'+time+'。',['抽一张幸运色','今天穿什么？','来猜谜'],'thought');
      }
      if (/幸运色|抽个颜色|抽颜色|抽一张|换个颜色/.test(text) || (again && state.last==='draw')) {
        const base=draw('lucky',['紫','雾蓝','奶黄','墨绿','粉','酒红','浅卡其','银灰']);
        state.color=base;
        const names=[base,...pairs[base][0]];
        const result=answer('draw','抽中了'+base+'色。试试用一枚发夹、一双袜子，或者一条围巾，把它带进今天。',['用它搭一套','换个颜色','给我一句咒语'],'joy');
        result.palette=names.map(name=>colors[name]);
        return result;
      }
      if (/怎么看|能看|看得到|看到我|看我|照一照|我今天状态|我的状态|我看起来|我穿了什么|我穿的什么|我穿的颜色/.test(text)) {
        return answer('see','我这里读到的是文字。告诉我一件衣服的颜色，就能试一套搭配。',['红色上衣','黑色上衣','蓝色上衣'],'thought');
      }
      const color=(text.match(colorPattern)||[])[1];
      const match=occasions.find(item=>item[0].test(text));
      const weather=/天冷|好冷|很冷|有点冷|偏冷|降温|保暖|凉快|好凉|冷了|^冷$/.test(text) ? 'cold'
        : /很热|好热|偏热|天热|有点热|升温|炎热|^热$/.test(text) ? 'hot'
        : /^(下雨|会下雨|雨天|下雨了|外面下雨|要下雨|正在下雨)$/.test(text) ? 'wet' : '';
      if (!weather && /天气|几度|气温|冷不冷|会下雨|下雨吗|带伞|预报/.test(text)) {
        return answer('weather',line('我查不到实时天气。你那边冷、热，还是在下雨？我能按你说的天气搭一套。','天气预报还没搬进镜子里。你报冷暖，我管搭配。','出门前先想好冷暖，很周到。我没有实时预报，你那边天气怎么样？'),['有点冷','天气很热','正在下雨'],'thought');
      }
      if (/紧张|害怕|焦虑|怕忘词|上台怎么说/.test(text)) {
        return answer('nerves',line('先把开头那句说给我听。开场只要说清楚你做了什么，为什么想做它。','别让大脑提前彩排一百场翻车。先把第一句说顺，再翻下一页。','你在认真准备这件事。先对着镜子讲一遍开场，讲给一个人听就好。'),['答辩怎么搭','给我一句咒语','夸夸我'],'calm');
      }
      if (color || match || weather || /穿|搭配|怎么搭|搭一套|造型|衣服|衣柜|换一套|另一套|不喜欢|换一种|再搭/.test(text) || (again && state.last==='outfit')) {
        return outfit(text,color,match && match[1],weather);
      }
      if (/你是谁|你叫什么|你会|玩法|能干|怎么玩|游戏|功能|帮助|菜单|换个话题/.test(text)) {
        return answer('guide','我是被魔法棒叫醒的镜子。说「毒舌上身」能换口气，告诉我衣服的颜色能试穿搭，也可以来猜谜。',['毒舌上身','抽一张幸运色','来猜谜'],'wink');
      }
      return answer('other',line('这句我还没排练过。想换个话题，还是试试用「紫色上衣」考考我的搭配？','这题超出了我的台本。考穿搭、接冷笑话、猜谜，这三门我有备课。','这个问题挺新鲜，我的小剧本还接不上。我们换一道题试试？'),draw('fallback',[starters,detours]),'thought');
    }
    return {ask,reset};
  };
})();
