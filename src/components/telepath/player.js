import recording from './audio.json';

const { cues, peaks, total } = recording;
const clips = { ...recording.clips };
for (const cue of cues) {
  clips['cue' + cue.id] = {
    label: 'Cue ' + String(cue.id).padStart(2, '0') + ' · ' + cue.v,
    parts: [[cue.a, cue.b]]
  };
}
const byId=id=>document.getElementById(id);
const all=s=>Array.from(document.querySelectorAll(s));
const pad=n=>String(n).padStart(2,'0');
function time(t){const c=Math.round(t*100);return pad(Math.floor(c/6000))+':'+pad(Math.floor(c/100)%60)+'.'+pad(c%100)}
const wave=byId('wave'), paint=wave.getContext('2d'), scrub=byId('scrub'), deck=document.querySelector('.deck'), dock=byId('dock');
const captionGroups=all('.captions'), buttons=all('[data-key]'), overlay=byId('rows');
byId('dockRate').innerHTML=byId('rate').innerHTML;
scrub.max=total;
let ctx, src, amplifier, startAt=0, offset=0, rate=1, key='full', ix=0, t=0, state='idle', looping=false, cc=true, job=0, anim, last='', lastDock=false, pcm={}, lastUser=0;
const active=()=>state==='playing'||state==='loading';
const clip=()=>clips[key].parts[ix];
const external=()=>clip()[2]==='other';
function position(){return state==='playing'?Math.min(clip()[1],offset+Math.max(0,ctx.currentTime-startAt)*rate):t}
// Keep each recording off the network until the reader plays it.
const files = { track: '/audio/telepath/voices.flac', other: '/audio/telepath/reach.flac' };
function decoded(id) {
  if (!pcm[id]) {
    pcm[id] = fetch(files[id]).then(response => {
      if (!response.ok) throw new Error('Audio unavailable: ' + response.status);
      return response.arrayBuffer();
    }).then(data => ctx.decodeAudioData(data)).catch(error => {
      delete pcm[id];
      throw error;
    });
  }
  return pcm[id];
}
function size(){
 const k=Math.min(devicePixelRatio||1,3);
 wave.width=Math.round(wave.clientWidth*k);wave.height=Math.round(wave.clientHeight*k);
 last='';display(t);draw(t);dockState();
}
function draw(x){
 const w=wave.width,h=wave.height,p=external()?0:x/total;
 const scale=Math.max(1,w/Math.max(1,wave.clientWidth));
 paint.clearRect(0,0,w,h);
 if(key!=='full'){
   for(const [a,b,id] of clips[key].parts){
    if(id==='other')continue;
    paint.fillStyle='#59406e';paint.fillRect(w*a/total,0,w*(b-a)/total,h);
   }
 }
 paint.fillStyle='#533d6b';
 for(let i=0;i<=90;i+=15)paint.fillRect(w*i/total,0,scale,h);
 const n=Math.max(1,Math.floor(w/(2.2*scale)));
 for(let j=0;j<n;j++){
   const a=Math.floor(j*peaks.length/n),b=Math.max(a+1,Math.floor((j+1)*peaks.length/n));
   let peak=0;for(let i=a;i<b;i++)peak=Math.max(peak,peaks[i]);
   const len=Math.max(1.3*scale,.95*h*peak/255);
   paint.fillStyle=j/n<p?'#f7c452':'#cdb8e9';
   paint.fillRect(j*w/n,(h-len)*.5,w/n*.65,len);
 }
 byId('playhead').style.left=(100*p)+'%';
 byId('playhead').hidden=external();
 if(!dragging)scrub.value=total*p;
 scrub.setAttribute('aria-valuetext',time(total*p));
}
function syncLabel(){
 const spec=clips[key],n=spec.parts.length;
 let name=spec.label;
 if(key==='ab')name=external()?'Reach for the Dead':'Telepath';
 if(n>1)name+=' · '+(ix+1)+'/'+n;
 if(key==='full'&&state==='playing'&&t<3.34)name='First voice at 00:03.34';
 if(key==='full'&&t>=74&&state!=='ended')name='End of speech · silent tail';
 if(state==='ended')name='End · '+spec.label;
 if(state==='loading')name='Loading audio…';
 if(byId('mode').textContent!==name){
   byId('mode').textContent=name;byId('dockName').textContent=name;
 }
 byId('of').hidden=external();
}
function display(x){
 const list=external()?[]:cues.filter(c=>c.a<=x&&x<c.b);
 const sig=list.map(c=>c.id).join('-')+'|'+(state==='idle')+'|'+external()+'|'+cc+'|'+(state==='playing');
 if(sig===last)return;last=sig;
 const liveRows=[list.find(c=>['V1','FX'].includes(c.v)),list.find(c=>['V2','V3'].includes(c.v))];
 const labels=liveRows.map((c,i)=>c?.v||(i?'V2':'V1'));
 const words=liveRows.map((c,i)=>c?.t||(state==='idle'?(i?'Second voice':'Counting voice'):''));
 if(external()){labels[0]='A';labels[1]='';words[0]='Reach for the Dead';words[1]=''}
 for(const group of captionGroups){
  group.classList.toggle('idle',state==='idle');group.classList.toggle('off',!cc);
  for(const [i,row] of Array.from(group.children).entries()){
   const [label,word]=row.children;
   label.textContent=labels[i];label.style.visibility=labels[i]&&cc?'':'hidden';
   word.textContent=words[i];word.style.fontSize='';
   if(words[i]&&row.clientHeight){
    let s=parseFloat(getComputedStyle(word).fontSize);
    while((word.scrollHeight>row.clientHeight-2||word.scrollWidth>word.clientWidth+1)&&s>11)word.style.fontSize=(--s)+'px';
   }
  }
 }
 const ids=new Set(list.map(c=>'line'+c.id));
 for(const b of overlay.querySelectorAll('.active'))if(!ids.has(b.id))b.classList.remove('active');
 for(const id of ids)byId(id)?.classList.add('active');
 if(list.length&&byId('transcript').open&&state==='playing'&&performance.now()-lastUser>2400&&key==='full'){
   const b=byId('line'+list[0].id);
   if(b){
    const y=b.getBoundingClientRect().top-overlay.getBoundingClientRect().top;
    if(y<0||y+b.offsetHeight>overlay.clientHeight)overlay.scrollTop+=y-overlay.clientHeight*.35;
   }
 }
}
function render(){
 byId('now').textContent=byId('dockNow').textContent=time(t);
 syncLabel();display(t);draw(t);
}
function ui(){
 const on=active();
 const verb=on?'Pause':state==='paused'?'Resume':state==='ended'?'Replay':'Play';
 for(const id of ['transport','dockPlay']){
   const b=byId(id);b.classList.toggle('running',on);b.title=verb;b.setAttribute('aria-label',verb+' '+clips[key].label);
 }
 byId('transport').querySelector('span').textContent=verb;
 for(const b of buttons){
   const inUse=b.dataset.key===key&&on;b.classList.toggle('running',inUse);
   b.classList.toggle('compare',on&&key==='fives'&&b.dataset.key==='five'+(ix+1));
   b.setAttribute('aria-pressed',String(inUse));
 }
 for(const id of ['rate','dockRate'])byId(id).value=String(rate);
 for(const id of ['loop','dockLoop'])byId(id).setAttribute('aria-pressed',String(looping));
 for(const id of ['cc','dockCC'])byId(id).setAttribute('aria-pressed',String(cc));
 byId('status').textContent=clips[key].label+' · '+state;
 render();dockState();
}
function dockState(){
 const b=deck.getBoundingClientRect(),atTop=b.top+deck.clientHeight*.59;
 const show=(active()||state==='paused')&&(atTop<15||atTop>innerHeight-35);
 if(show===lastDock)return;lastDock=show;dock.hidden=!show;
 document.body.style.paddingBottom=show?'148px':'';
 if(show){last='';display(t)}
}
function tick(){
 if(state!=='playing')return;
 t=position();render();anim=requestAnimationFrame(tick);
}
function halt(){
 job++;cancelAnimationFrame(anim);
 if(src){src.onended=null;try{src.stop()}catch{}src.disconnect();src=null}
 if(amplifier){amplifier.disconnect();amplifier=null}
}
function endOfSegment(){
 t=clip()[1];
 if(ix+1<clips[key].parts.length||looping){
    ix=(ix+1)%clips[key].parts.length;start(clip()[0],.21);
 }else{
    halt();state='ended';ui();
 }
}
async function start(at,wait=0){
 halt();const who=job;
 const [a,b,file='track']=clip();
 t=offset=at>=b-.0001?a:Math.max(a,at);
 state='loading';ui();
 try{
  if(!byId('downgrade').hidden){byId('native').pause();byId('downgrade').hidden=true}
  if(!ctx)ctx=new(window.AudioContext||window.webkitAudioContext)();
  const resumed=ctx.resume();
  if(key==='ab' && file==='other')decoded('track').catch(()=>{});
  const [buf]=await Promise.all([decoded(file),resumed]);
  if(who!==job)return;
  src=ctx.createBufferSource();amplifier=ctx.createGain();
  src.buffer=buf;src.playbackRate.value=rate;
  let gain=6.7;
  if((key.startsWith('cue')||key==='ab'||key==='end')&&key!=='full'){
    let max=0;
    for(let i=0;i<buf.numberOfChannels;i++){
      const channel=buf.getChannelData(i);
      for(let j=Math.floor(a*buf.sampleRate);j<Math.min(channel.length,Math.ceil(b*buf.sampleRate));j++)max=Math.max(max,Math.abs(channel[j]));
    }
    gain=Math.min(155,.77/Math.max(.0001,max));
  }
  const len=Math.min(b,buf.duration)-offset;
  if(len<=0){endOfSegment();return}
  const dt=len/rate;startAt=ctx.currentTime+wait;
  const fade=Math.min(dt*.2,.005);
  amplifier.gain.setValueAtTime(0,startAt);
  amplifier.gain.linearRampToValueAtTime(gain,startAt+fade);
  amplifier.gain.setValueAtTime(gain,startAt+dt-fade);
  amplifier.gain.linearRampToValueAtTime(0,startAt+dt);
  src.connect(amplifier).connect(ctx.destination);
  src.onended=()=>{if(who===job)endOfSegment()};
  src.start(startAt,offset,len);
  state='playing';ui();tick();
 }catch(err){
   if(who!==job)return;
   halt();state='idle';ui();
   byId('notice').textContent='This clip could not be played. Try again or use the audio control below for the full recording.';
   byId('downgrade').hidden=false;byId('native').src=files.track;
   byId('downgrade').scrollIntoView({block:'center'});
 }
}
function pause(){
 t=position();halt();state='paused';ui();
}
function toggle(){
 if(active())return pause();
 if(state==='ended'){ix=0;t=clip()[0]}
 start(t);
}
function select(name){
 key=name;ix=0;start(clip()[0]);
}
function seekTo(x,play){
 halt();key='full';ix=0;t=Math.min(total,Math.max(0,x));
 if(play&&t<total)start(t);
 else{state=t>=total?'ended':'paused';ui()}
}
let dragging=false,wasPlaying=false;
scrub.addEventListener('pointerdown',()=>{wasPlaying=active();dragging=true;if(wasPlaying)pause()});
scrub.addEventListener('input',()=>{
 if(!dragging){const play=active();seekTo(+scrub.value,play);return}
 seekTo(+scrub.value,false);
});
function endDrag(e){
 if(!dragging)return;
 dragging=false;
 seekTo(+scrub.value,e.type!=='pointercancel'||wasPlaying);
}
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);
for(const id of ['transport','dockPlay'])byId(id).onclick=toggle;
byId('reset').onclick=()=>select('full');
byId('close').onclick=()=>{halt();state='idle';key='full';ix=0;t=0;ui()};
byId('dockCC').onclick=byId('cc').onclick=()=>{cc=!cc;ui()};
for(const id of ['loop','dockLoop'])byId(id).onclick=()=>{looping=!looping;ui()};
for(const id of ['rate','dockRate'])byId(id).onchange=e=>{
 const play=active(),here=position();rate=+e.target.value;
 if(play)start(here);else ui();
};
for(const b of buttons)b.onclick=()=>{
 const next=b.dataset.key;
 if(key===next&&active())pause();
 else if(key===next&&state==='paused')start(t);
 else select(next);
};
for(const ev of ['wheel','touchstart','keydown'])overlay.addEventListener(ev,()=>lastUser=performance.now(),{passive:true});
window.addEventListener('resize',size);
window.addEventListener('scroll',dockState,{passive:true});
window.addEventListener('pagehide',()=>{if(active())pause()});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
 if(e.key==='Escape'&&state!=='idle'){byId('close').click();return}
 if(e.code==='Space'&&document.activeElement===document.body&&(active()||state==='paused'||deck.getBoundingClientRect().top<innerHeight&&deck.getBoundingClientRect().bottom>0)){
  e.preventDefault();toggle();
 }
});
// The shared entry layout renders the deck as plain text.
const dek = document.querySelector('.entry-header .dek');
const title = 'Tomorrow’s Harvest';
if (dek?.textContent.includes(title)) {
  const [before, after] = dek.textContent.split(title);
  const album = document.createElement('em');
  album.textContent = title;
  dek.replaceChildren(before, album, after);
}
size();ui();
