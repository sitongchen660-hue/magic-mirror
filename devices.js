// Device access is per interaction. Only the colour name, never pixels, reaches the dialogue.
window.installMirrorDevices = function ({show, whisper, askColor, fill}) {
  const el = id => document.getElementById(id);
  const media = navigator.mediaDevices;
  const stopTracks = stream => stream?.getTracks().forEach(track=>track.stop());
  const closet = el('wardrobe'), preview = el('reflection'), camera = el('camera');
  const info = el('cameraNote'), sample = el('observed'), dyes = el('swatches');
  const colors = {红:'#B94051',橙:'#EA8946',黄:'#F5D37C',绿:'#58A081',蓝:'#7398D8',紫:'#AD86DB',粉:'#EEA5C1',黑:'#24212C',白:'#F7F3EA',灰:'#9695A1',棕:'#855744'};
  for (const [name,hex] of Object.entries(colors)) {
    const button=document.createElement('button');
    button.textContent=name+'色';
    button.type='button';
    button.style.setProperty('--dye',hex);
    button.addEventListener('click',()=>chooseColor(name));
    dyes.append(button);
  }
  function chooseColor(name) {
    closet.close();
    endCamera();
    askColor('我穿了'+name+'色，怎么搭？');
  }
  function nearest(r,g,b) {
    const light = Math.max(r,g,b), dark = Math.min(r,g,b), range = light-dark;
    if (light<51) return '黑';
    if (range < 15 || range/light < .135) return light>197?'白':'灰';
    let hue = (light===r ? (g-b)/range : light===g ? 2+(b-r)/range : 4+(r-g)/range);
    hue=(hue*60+360)%360;
    if (hue>=329 || hue<13) return light>170 && dark/light>.43 ? '粉' : '红';
    if (hue<48 && light<160) return '棕';
    if (hue<41) return '橙';
    if (hue<69) return '黄';
    if (hue<173) return '绿';
    if (hue<253) return '蓝';
    return hue<318 ? '紫':'粉';
  }
  let swatch='', cameraTimer=0, cameraVersion=0;
  const pixels = document.createElement('canvas');
  pixels.width=pixels.height=12;
  const brush = pixels.getContext('2d',{willReadFrequently:true});
  function readColor() {
    if (!preview.videoWidth || preview.readyState<2 || !brush) return;
    const w=preview.videoWidth,h=preview.videoHeight, size=Math.min(w,h)*.085;
    brush.drawImage(preview,(w-size)/2,(h-size)/2,size,size,0,0,12,12);
    const data = brush.getImageData(0,0,12,12).data;
    const channels=[0,0,0];
    for (let i=0;i<data.length;i+=4) for (let c=0;c<3;c++) channels[c]+=data[i+c]/144;
    swatch=nearest(...channels);
    sample.textContent=swatch+'色';
    camera.disabled=false;
  }
  function endCamera() {
    cameraVersion++;
    clearInterval(cameraTimer);
    stopTracks(preview.srcObject); preview.srcObject=null;
    brush?.clearRect(0,0,12,12);
    sample.textContent=swatch='';
    camera.disabled=false; camera.textContent='用镜头取色';
    preview.parentElement.hidden=true; dyes.hidden=false;
  }
  el('wear').addEventListener('click',()=>{
    info.textContent='只在浏览器里取色，不保存或上传画面。';
    camera.hidden=!media?.getUserMedia || !brush;
    show(closet);
  });
  camera.addEventListener('click',async()=>{
    if (swatch) return chooseColor(swatch);
    camera.disabled=true;
    const request=++cameraVersion;
    info.textContent='请允许使用镜头，或直接选一个颜色。';
    try {
      const stream = await media.getUserMedia({video:{facingMode:'user', width:{ideal:640}},audio:false});
      if (request!==cameraVersion || !closet.open) return stopTracks(stream);
      preview.srcObject=stream;
      preview.parentElement.hidden=false; dyes.hidden=true;
      camera.textContent='用这个颜色搭一套';
      info.textContent='让衣料填满圆圈，确认后立即关闭镜头。灯光会影响取色。';
      await preview.play();
      if (request!==cameraVersion) return;
      readColor(); cameraTimer=setInterval(readColor,220);
      stream.getVideoTracks()[0].onended=()=>{ if (request===cameraVersion) endCamera(); };
    } catch (_) {
      if (request!==cameraVersion) return;
      endCamera(); info.textContent='镜头没有打开，直接选色也能试穿搭。';
    }
  });
  closet.addEventListener('close',endCamera);

  // Match the original project's local Whisper format. Never silently fall back to cloud speech.
  const mic=el('micDialog'), record=el('record'), status=el('micState');
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition;
  const hasLocal=!!(whisper && window.MediaRecorder && window.OfflineAudioContext && media?.getUserMedia);
  let session=0, timer=0, stream=null, capture=null, request=null, speech=null;
  async function wave(blob) {
    const decoder=new OfflineAudioContext(1,16000,16000);
    const decoded=await decoder.decodeAudioData(await blob.arrayBuffer());
    const audio=decoded.getChannelData(0).subarray(0,16*16000);
    const buffer=new ArrayBuffer(44+audio.length*2);
    const view=new DataView(buffer);
    function chars(at,text) { for (let i=0;i<text.length;i++)view.setUint8(at+i,text.charCodeAt(i)); }
    chars(0,'RIFF'); view.setUint32(4,buffer.byteLength-8,true); chars(8,'WAVEfmt ');
    view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
    view.setUint32(24,16000,true); view.setUint32(28,32000,true); view.setUint16(32,2,true);
    view.setUint16(34,16,true); chars(36,'data'); view.setUint32(40,buffer.byteLength-44,true);
    for (let i=0;i<audio.length;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,audio[i]))*32767,true);
    return buffer;
  }
  function stopMic() {
    session++; clearTimeout(timer);
    if (capture?.state==='recording') capture.stop();
    speech?.abort(); request?.abort(); stopTracks(stream);
    capture=speech=request=stream=null;
    record.textContent='开始说话'; record.disabled=false;
  }
  function finish(id,text) {
    if (id!==session || !mic.open) return;
    stopMic();
    if (!text?.trim()) { status.textContent='没听清，可以再说一遍，或者直接打字。';return; }
    mic.close(); fill(text.trim());
  }
  function failed(id, event) {
    if (id!==session) return;
    stopMic();
    // 浏览器识别的错误码各有含义：国内 Chrome 连不上识别服务时报 network，不是权限问题。
    const code = event && event.error;
    status.textContent = code==='network' ? '连不上浏览器的语音识别服务（国内网络常见）。可以直接打字，或在 iPhone 的 Safari 里再试。'
      : code==='not-allowed'||code==='service-not-allowed' ? '麦克风权限没有打开。在浏览器设置里允许后重试，或直接打字。'
      : code==='audio-capture' ? '没有找到可用的麦克风，可以直接打字。'
      : code==='no-speech' ? '没听到声音，靠近一点再说一遍，或直接打字。'
      : '这次没能完成听写。可以再说一遍，或直接打字。';
  }
  async function localRecord(id) {
    const sound=await media.getUserMedia({audio:{channelCount:1,echoCancellation:true},video:false});
    if (id!==session || !mic.open) return stopTracks(sound);
    stream=sound;
    const chunks=[];
    const recorder=capture=new MediaRecorder(sound);
    recorder.ondataavailable=event=>chunks.push(event.data);
    recorder.onerror=()=>failed(id);
    recorder.onstop=async()=>{
      if (session!==id) return;
      clearTimeout(timer);stopTracks(sound);
      status.textContent='正在本机听写…'; record.disabled=true;
      try {
        const body=await wave(new Blob(chunks,{type:recorder.mimeType}));
        if (id!==session) return;
        request=new AbortController();
        const res=await fetch('/mirror/transcribe',{method:'POST',headers:{'Content-Type':'audio/wav'},body,signal:request.signal});
        if (!res.ok) throw new Error();
        finish(id,(await res.json()).text);
      } catch (_) { failed(id); }
    };
    recorder.start(); timer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},15000);
    record.disabled=false; record.textContent='说完了';
    status.textContent='我在听。说完点一下，最长 15 秒。';
  }
  function browserRecord(id) {
    const recognizer=speech=new Recognition();
    recognizer.lang='zh-CN'; recognizer.continuous=false; recognizer.interimResults=false;
    recognizer.onresult=event=>finish(id,event.results[0][0].transcript);
    recognizer.onerror=event=>failed(id,event);
    recognizer.onend=()=>finish(id,'');
    recognizer.start(); timer=setTimeout(()=>recognizer.stop(),15000);
    record.disabled=false; record.textContent='说完了'; status.textContent='我在听…';
  }
  el('speak').addEventListener('click',()=>{
    el('micPolicy').textContent=hasLocal ?
      '录音交给这台电脑上的 Whisper 转成文字，处理后删除临时音频。确认文字再发送。' :
      Recognition ? '浏览器可能会把语音发送到它的识别服务。听写后先核对文字，再点发送。' :
        '当前浏览器不支持听写。可以用键盘上的语音输入，或直接打字。';
    record.hidden=!hasLocal&&!Recognition; status.textContent=''; show(mic);
  });
  record.addEventListener('click',async()=>{
    record.disabled=true;
    if (capture?.state==='recording') return capture.stop();
    if (speech) return speech.stop();
    const id=++session;
    status.textContent='等待麦克风权限…';
    try { if (hasLocal) await localRecord(id); else browserRecord(id); } catch (_) { failed(id); }
  });
  mic.addEventListener('close',stopMic);
  function shutdown() {
    stopMic();endCamera();
    if(mic.open)mic.close();
    if(closet.open)closet.close();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)shutdown();});
  window.addEventListener('pagehide',shutdown);
};
