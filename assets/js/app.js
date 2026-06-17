/* =========================================================================
   MARKET MASTERY OS™  —  Engine
   Pure vanilla JS. No dependencies. Runs fully offline.
   ========================================================================= */
(() => {
'use strict';
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const fmt  = n => n.toLocaleString('en-IN', {maximumFractionDigits:2, minimumFractionDigits:2});
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));

/* ---------------------------------------------------------------- Loader */
window.addEventListener('load', () => {
  setTimeout(() => $('#loader')?.classList.add('gone'), 1500);
});

/* ------------------------------------------------------------ Toast util */
let toastT;
function toast(msg){
  const t = $('#toast'); if(!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(()=>t.classList.remove('show'), 3200);
}

/* ----------------------------------------------------- Nav / scrollbar */
const nav = $('#nav');
const sb  = $('#scrollbar');
function onScroll(){
  const y = window.scrollY;
  nav.classList.toggle('solid', y > 40);
  const h = document.documentElement.scrollHeight - innerHeight;
  sb.style.width = (h>0 ? (y/h)*100 : 0) + '%';
}
addEventListener('scroll', onScroll, {passive:true}); onScroll();

$('#burger')?.addEventListener('click', () => $('#navLinks').classList.toggle('open'));
$$('#navLinks a').forEach(a => a.addEventListener('click', () => $('#navLinks').classList.remove('open')));

/* ----------------------------------------------------- Reveal on scroll */
const io = new IntersectionObserver((es) => {
  es.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
}, {threshold:.12});
$$('.reveal').forEach(el => io.observe(el));

/* ===================================================================
   AMBIENT SOUND  (WebAudio — generated, no asset files)
   =================================================================== */
const Sound = (() => {
  let ctx, master, on=false, nodes=[];
  function build(){
    ctx = new (window.AudioContext||window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    // low drone
    const drone = ctx.createOscillator(); drone.type='sine'; drone.frequency.value=55;
    const dg = ctx.createGain(); dg.gain.value=.12; drone.connect(dg).connect(master); drone.start();
    // shimmering pad
    const pad = ctx.createOscillator(); pad.type='triangle'; pad.frequency.value=110;
    const pg = ctx.createGain(); pg.gain.value=.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value=.08;
    const lfg = ctx.createGain(); lfg.gain.value=30; lfo.connect(lfg).connect(pad.frequency); lfo.start();
    pad.connect(pg).connect(master); pad.start();
    // filtered noise = "trading floor air"
    const buf = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate);
    const d = buf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*.5;
    const noise = ctx.createBufferSource(); noise.buffer=buf; noise.loop=true;
    const flt = ctx.createBiquadFilter(); flt.type='lowpass'; flt.frequency.value=420;
    const ng = ctx.createGain(); ng.gain.value=.04; noise.connect(flt).connect(ng).connect(master); noise.start();
    nodes=[drone,pad,lfo,noise];
  }
  function blip(freq=660){
    if(!on||!ctx) return;
    const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=freq;
    const g=ctx.createGain(); g.gain.value=0;
    o.connect(g).connect(master);
    const t=ctx.currentTime;
    g.gain.linearRampToValueAtTime(.12, t+.01);
    g.gain.exponentialRampToValueAtTime(.001, t+.25);
    o.start(t); o.stop(t+.26);
  }
  function toggle(){
    if(!ctx) build();
    if(ctx.state==='suspended') ctx.resume();
    on=!on;
    master.gain.linearRampToValueAtTime(on?.5:0, ctx.currentTime+.6);
    return on;
  }
  return {toggle, blip, get on(){return on;}};
})();

$('#soundToggle')?.addEventListener('click', e => {
  const btn=e.currentTarget;
  const state=Sound.toggle();
  btn.classList.toggle('on', state);
  toast(state ? '🔊 Trading floor ambience ON' : '🔇 Ambience muted');
});

/* ===================================================================
   HERO — 3D-ish Trading Floor canvas (floating candlesticks + parallax)
   =================================================================== */
(function floor(){
  const cv = $('#floorCanvas'); if(!cv) return;
  const ctx = cv.getContext('2d');
  let W,H,DPR, sticks=[], mx=0, my=0, tmx=0, tmy=0;
  function size(){
    DPR=Math.min(devicePixelRatio||1,2);
    W=cv.clientWidth; H=cv.clientHeight;
    cv.width=W*DPR; cv.height=H*DPR; ctx.setTransform(DPR,0,0,DPR,0,0);
  }
  function seed(){
    sticks=[];
    const N = innerWidth<700 ? 26 : 52;
    for(let i=0;i<N;i++){
      const z = rand(.3,1);
      sticks.push({
        x: rand(0,W), y: rand(0,H), z,
        w: rand(5,11)*z, h: rand(26,90)*z,
        wick: rand(14,40)*z,
        up: Math.random()>.45,
        vy: rand(.1,.5)*z,
        ph: rand(0,Math.PI*2)
      });
    }
  }
  function resize(){ size(); seed(); }
  addEventListener('resize', resize);
  size(); seed();

  addEventListener('mousemove', e => { tmx=(e.clientX/innerWidth-.5); tmy=(e.clientY/innerHeight-.5); });
  addEventListener('deviceorientation', e => {
    if(e.gamma!=null){ tmx=clamp(e.gamma/45,-1,1)*.6; tmy=clamp(e.beta/45,-1,1)*.6; }
  });

  function draw(t){
    mx += (tmx-mx)*.05; my += (tmy-my)*.05;
    ctx.clearRect(0,0,W,H);
    // subtle floor grid
    ctx.strokeStyle='rgba(255,255,255,.03)'; ctx.lineWidth=1;
    const gx=70;
    for(let x=(mx*40)%gx; x<W; x+=gx){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
    for(let y=(my*40)%gx; y<H; y+=gx){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

    sticks.forEach(s => {
      s.y -= s.vy; if(s.y < -60) s.y = H+60;
      const px = s.x + mx*120*s.z;
      const py = s.y + my*80*s.z;
      const bob = Math.sin(t*.001 + s.ph)*4*s.z;
      const col = s.up ? '0,230,168' : '255,77,109';
      const a = .10 + s.z*.5;
      ctx.save();
      ctx.translate(px, py+bob);
      // glow
      ctx.shadowColor = `rgba(${col},${a*.8})`; ctx.shadowBlur = 14*s.z;
      // wick
      ctx.strokeStyle=`rgba(${col},${a})`; ctx.lineWidth=Math.max(1,1.4*s.z);
      ctx.beginPath(); ctx.moveTo(0,-s.h/2-s.wick); ctx.lineTo(0,s.h/2+s.wick); ctx.stroke();
      // body
      ctx.fillStyle=`rgba(${col},${a})`;
      ctx.fillRect(-s.w/2, -s.h/2, s.w, s.h);
      ctx.restore();
    });
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();

/* ===================================================================
   LIVE LED TICKER WALL  (simulated feed + sparklines)
   =================================================================== */
const Market = (() => {
  const inst = {
    NIFTY:   {price:23218.4, base:23218.4, vol:18,  hist:[]},
    BANKNIFTY:{price:50140.9, base:50140.9, vol:42, hist:[]},
    GOLD:    {price:72340,    base:72340,   vol:55,  hist:[]},
    USDINR:  {price:83.42,    base:83.42,   vol:.04, hist:[]}
  };
  Object.values(inst).forEach(i => { for(let k=0;k<40;k++) i.hist.push(i.price); });

  function step(){
    Object.values(inst).forEach(i => {
      const drift=(i.base-i.price)*0.002;
      i.price += (Math.random()-0.5)*i.vol + drift;
      i.hist.push(i.price); if(i.hist.length>48) i.hist.shift();
    });
  }
  return {inst, step};
})();

(function ledWall(){
  const wall=$('#ledWall'); if(!wall) return;
  const cfg=[
    {k:'NIFTY',      label:'NIFTY 50',  dp:2},
    {k:'BANKNIFTY',  label:'BANK NIFTY',dp:2},
    {k:'GOLD',       label:'GOLD ₹/10g',dp:0},
    {k:'USDINR',     label:'USD / INR', dp:2}
  ];
  wall.innerHTML = cfg.map(c=>`
    <div class="led" data-k="${c.k}">
      <div class="sym"><span>${c.label}</span><span class="state">●</span></div>
      <div class="price mono">--</div>
      <div class="chg mono">--</div>
      <canvas class="spark" width="220" height="38"></canvas>
    </div>`).join('');

  function spark(cv, hist, up){
    const ctx=cv.getContext('2d'), w=cv.width, h=cv.height;
    ctx.clearRect(0,0,w,h);
    const mn=Math.min(...hist), mx=Math.max(...hist), r=(mx-mn)||1;
    ctx.beginPath();
    hist.forEach((v,i)=>{ const x=i/(hist.length-1)*w, y=h-((v-mn)/r)*(h-6)-3; i?ctx.lineTo(x,y):ctx.moveTo(x,y); });
    const col=up?'#00e6a8':'#ff4d6d';
    ctx.strokeStyle=col; ctx.lineWidth=1.8; ctx.shadowColor=col; ctx.shadowBlur=6; ctx.stroke();
    // area
    ctx.lineTo(w,h); ctx.lineTo(0,h); ctx.closePath();
    const g=ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0, up?'rgba(0,230,168,.25)':'rgba(255,77,109,.25)'); g.addColorStop(1,'transparent');
    ctx.shadowBlur=0; ctx.fillStyle=g; ctx.fill();
  }
  function render(){
    cfg.forEach(c=>{
      const i=Market.inst[c.k];
      const el=wall.querySelector(`[data-k="${c.k}"]`);
      const chg=i.price-i.base, pct=chg/i.base*100, up=chg>=0;
      const pEl=el.querySelector('.price');
      pEl.textContent=fmt(i.price);
      pEl.className='price mono '+(up?'up':'down');
      el.querySelector('.chg').className='chg mono '+(up?'up':'down');
      el.querySelector('.chg').textContent=`${up?'▲':'▼'} ${fmt(Math.abs(chg))}  (${up?'+':'-'}${Math.abs(pct).toFixed(2)}%)`;
      el.querySelector('.state').style.color=up?'#00e6a8':'#ff4d6d';
      spark(el.querySelector('.spark'), i.hist, up);
    });
  }
  setInterval(()=>{ Market.step(); render(); if(Math.random()>.85) Sound.blip(rand(500,900)); }, 1100);
  render();
})();

/* ===================================================================
   AI PERSONALITY QUIZ
   =================================================================== */
(function quiz(){
  const root=$('#quiz'); if(!root) return;
  const steps=$$('.quiz-step',root);
  const bar=$('.quiz-progress i',root);
  const answers={};
  let cur=0;

  function show(i){
    steps.forEach((s,k)=>s.classList.toggle('active',k===i));
    bar.style.width=((i)/(steps.length-1))*100+'%';
    cur=i;
  }
  // option selects
  $$('.opt',root).forEach(o=>o.addEventListener('click',()=>{
    const step=o.closest('.quiz-step'); const key=step.dataset.key;
    $$('.opt',step).forEach(x=>x.classList.remove('sel'));
    o.classList.add('sel'); answers[key]=o.dataset.v;
    Sound.blip(720);
    setTimeout(()=>{ cur<steps.length-1 ? show(cur+1) : finish(); }, 260);
  }));
  // text/number step (age + profession) via next buttons
  $$('[data-next]',root).forEach(b=>b.addEventListener('click',()=>{
    const step=b.closest('.quiz-step');
    $$('input',step).forEach(inp=>{ if(inp.name) answers[inp.name]=inp.value; });
    cur<steps.length-1 ? show(cur+1) : finish();
  }));
  $$('[data-back]',root).forEach(b=>b.addEventListener('click',()=>show(Math.max(0,cur-1))));

  const personas={
    impulsive:{emoji:'⚡',name:'The Impulsive Trader',
      desc:'You feel the market in your gut and act fast — your edge is courage, your risk is overtrading. We channel that energy into a rule-based system so every trade is intentional.',
      path:['Risk Management Bootcamp','Discipline OS','Price Action']},
    explorer:{emoji:'🧭',name:'The Beginner Explorer',
      desc:'You are curious and coachable — the perfect starting point. We build your foundation brick by brick so markets stop feeling like chaos and start feeling like a language.',
      path:['Market Foundations','Chart Reading','Trend Analysis']},
    analyst:{emoji:'📊',name:'The Data Analyst',
      desc:'You crave structure, logic and proof. You will thrive on backtested setups, probabilities and clean execution checklists that turn analysis into income.',
      path:['Price Action','Professional Trading','Options Mastery']},
    risktaker:{emoji:'🔥',name:'The Risk Taker',
      desc:'You are built for the fast lane. We give you the position-sizing and options framework to chase asymmetric reward — without blowing the account.',
      path:['Options Mastery','Risk Management Bootcamp','Professional Trading']}
  };
  function decide(){
    const c=answers.challenge, t=answers.experience;
    if(c==='overtrade'||c==='discipline') return 'impulsive';
    if(c==='strategy' && t!=='never') return 'analyst';
    if(c==='fear'||t==='never') return 'explorer';
    return 'risktaker';
  }
  function finish(){
    const p=personas[decide()];
    const res=$('.quiz-result',root);
    steps.forEach(s=>s.classList.remove('active'));
    bar.style.width='100%';
    $('.persona-badge',res).textContent=p.emoji;
    $('.persona-name',res).textContent=p.name;
    $('.persona-desc',res).textContent=p.desc;
    $('.persona-path',res).innerHTML=p.path.map((x,i)=>`<span class="path-chip"><b>${String(i+1).padStart(2,'0')}</b> ${x}</span>`).join('');
    res.classList.add('show');
    Sound.blip(880);
    toast('🧠 Trading personality decoded');
  }
  $('.quiz-restart',root)?.addEventListener('click',()=>{
    $('.quiz-result',root).classList.remove('show');
    Object.keys(answers).forEach(k=>delete answers[k]);
    $$('.opt.sel',root).forEach(o=>o.classList.remove('sel'));
    show(0);
  });
  show(0);
})();

/* ===================================================================
   LEARNING MAP — progressive unlock on view
   =================================================================== */
(function map(){
  const zones=$$('.zone'); if(!zones.length) return;
  const mio=new IntersectionObserver(es=>{
    es.forEach(e=>{
      if(e.isIntersecting){
        const z=e.target, prog=+z.dataset.prog||0;
        setTimeout(()=>{ const b=$('.zbar i',z); if(b) b.style.width=prog+'%'; }, 200);
        mio.unobserve(z);
      }
    });
  },{threshold:.4});
  zones.forEach(z=>{
    mio.observe(z);
    z.addEventListener('click',()=>{
      if(z.classList.contains('locked')){ toast('🔒 Complete the previous zone to unlock'); return; }
      toast('🗺️ '+$('h3',z).textContent+' — preview unlocked');
      Sound.blip(640);
    });
  });
})();

/* ===================================================================
   MARKET SIMULATOR — draw support/resistance + AI feedback
   =================================================================== */
(function simulator(){
  const cv=$('#simChart'); if(!cv) return;
  const ctx=cv.getContext('2d');
  const fb=$('#simFeedback');
  let DPR,W,H, candles=[], lines=[], mode='support', dragY=null;

  function size(){
    DPR=Math.min(devicePixelRatio||1,2);
    W=cv.clientWidth; H=cv.clientHeight;
    cv.width=W*DPR; cv.height=H*DPR; ctx.setTransform(DPR,0,0,DPR,0,0);
  }
  function gen(){
    candles=[]; let p=100;
    for(let i=0;i<60;i++){
      const o=p, c=o+rand(-4,4.2), hi=Math.max(o,c)+rand(0,3), lo=Math.min(o,c)-rand(0,3);
      candles.push({o,c,hi,lo}); p=c;
    }
  }
  function bounds(){
    let mn=Infinity,mx=-Infinity;
    candles.forEach(k=>{ mn=Math.min(mn,k.lo); mx=Math.max(mx,k.hi); });
    const pad=(mx-mn)*.1; return {mn:mn-pad,mx:mx+pad};
  }
  function yOf(v,b){ return H - ((v-b.mn)/(b.mx-b.mn))*(H-20) - 10; }
  function vOf(y,b){ return b.mn + ((H-y-10)/(H-20))*(b.mx-b.mn); }

  function draw(){
    size();
    const b=bounds(); ctx.clearRect(0,0,W,H);
    // grid
    ctx.strokeStyle='rgba(255,255,255,.04)'; ctx.lineWidth=1;
    for(let g=0;g<=4;g++){ const y=g/4*H; ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke(); }
    const cw=W/candles.length;
    candles.forEach((k,i)=>{
      const x=i*cw+cw/2, up=k.c>=k.o, col=up?'#00e6a8':'#ff4d6d';
      ctx.strokeStyle=col; ctx.fillStyle=col; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(x,yOf(k.hi,b)); ctx.lineTo(x,yOf(k.lo,b)); ctx.stroke();
      const yo=yOf(k.o,b), yc=yOf(k.c,b);
      ctx.fillRect(x-cw*.3, Math.min(yo,yc), cw*.6, Math.max(2,Math.abs(yc-yo)));
    });
    // user lines
    lines.forEach(l=>{
      const y=yOf(l.v,b);
      ctx.strokeStyle=l.type==='support'?'rgba(0,230,168,.9)':l.type==='resistance'?'rgba(255,77,109,.9)':'rgba(52,211,255,.9)';
      ctx.lineWidth=1.6; ctx.setLineDash(l.type==='trend'?[]:[7,5]);
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle=ctx.strokeStyle; ctx.font='11px JetBrains Mono, monospace';
      ctx.fillText(l.type.toUpperCase()+' '+l.v.toFixed(1), 8, y-6);
    });
    if(dragY!=null){
      ctx.strokeStyle='rgba(255,255,255,.4)'; ctx.setLineDash([4,4]);
      ctx.beginPath(); ctx.moveTo(0,dragY); ctx.lineTo(W,dragY); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function evaluate(l){
    const b=bounds(); const lows=candles.map(k=>k.lo), highs=candles.map(k=>k.hi);
    const near=arr=>arr.filter(v=>Math.abs(v-l.v)/(b.mx-b.mn)<.035).length;
    let msg, good=false;
    if(l.type==='support'){
      const hits=near(lows);
      good=hits>=3; msg=good?`Strong support — price respected this zone ~${hits}× with clean wicks below. Watch for a bounce + volume confirmation before longs.`:`That level only held ${hits} time(s). True support needs 2–3 clear touches. Try a level where wicks repeatedly bottomed out.`;
    } else if(l.type==='resistance'){
      const hits=near(highs);
      good=hits>=3; msg=good?`Clean resistance — sellers stepped in here ${hits}×. A decisive close above flips this to support (breakout setup).`:`Only ${hits} rejection(s) here. Resistance is strongest where price topped out multiple times. Re-mark the ceiling.`;
    } else {
      good=true; msg=`Trendline noted. Connect at least 2 swing points and treat the 3rd touch as your entry trigger with a stop just beyond the line.`;
    }
    bubble(msg, good);
  }
  function bubble(text, good){
    const d=document.createElement('div');
    d.className='ai-msg'+(good?' good':'');
    d.innerHTML=`<div class="who">🤖 AJIT AI · ANALYSIS</div>${text}`;
    fb.appendChild(d); fb.scrollTop=fb.scrollHeight;
    Sound.blip(good?880:420);
  }
  // interaction
  function localY(e){ const r=cv.getBoundingClientRect(); return (e.touches?e.touches[0].clientY:e.clientY)-r.top; }
  cv.addEventListener('pointerdown',e=>{ dragY=localY(e); draw(); });
  cv.addEventListener('pointermove',e=>{ if(dragY!=null){ dragY=localY(e); draw(); } });
  function place(e){
    if(dragY==null) return;
    const b=bounds(); const l={type:mode, v:vOf(dragY,b)};
    lines.push(l); dragY=null; draw(); evaluate(l);
  }
  cv.addEventListener('pointerup',place);
  cv.addEventListener('pointerleave',()=>{ if(dragY!=null){dragY=null;draw();} });

  $$('#simTools .tool').forEach(t=>t.addEventListener('click',()=>{
    if(t.dataset.act==='clear'){ lines=[]; draw(); fb.innerHTML=''; bubble('Canvas cleared. Pick a tool and click-drag a horizontal line onto the chart.',false); return; }
    if(t.dataset.act==='new'){ gen(); lines=[]; draw(); fb.innerHTML=''; bubble('Fresh chart loaded. Identify the key levels.',false); return; }
    $$('#simTools .tool[data-mode]').forEach(x=>x.classList.remove('active'));
    t.classList.add('active'); mode=t.dataset.mode;
  }));
  addEventListener('resize',draw);
  gen(); draw();
  bubble('Welcome to the live simulator. Select Support, Resistance or Trend, then click-drag a line onto the chart. I’ll grade it instantly.',false);
})();

/* ===================================================================
   CHART PATTERN LAB — gamified pattern recognition
   =================================================================== */
(function patternLab(){
  const cv=$('#patChart'); if(!cv) return;
  const ctx=cv.getContext('2d');
  const optsEl=$('#patOpts'), scoreEl=$('#patScore'), streakEl=$('#patStreak'), rateEl=$('#patRate');
  let DPR,W,H, score=0, streak=0, total=0, answer, answered=false;

  const PATTERNS={
    'Double Top':    pts=>headShape(pts,[[.18,.7],[.32,.25],[.46,.55],[.6,.25],[.82,.78]]),
    'Double Bottom': pts=>headShape(pts,[[.18,.3],[.32,.75],[.46,.45],[.6,.75],[.82,.22]]),
    'Head & Shoulders':pts=>headShape(pts,[[.12,.6],[.26,.35],[.4,.6],[.5,.18],[.6,.6],[.74,.35],[.88,.62]]),
    'Ascending Triangle':pts=>headShape(pts,[[.1,.7],[.28,.35],[.42,.65],[.58,.35],[.72,.6],[.88,.35]]),
    'Bull Flag':     pts=>headShape(pts,[[.1,.85],[.34,.2],[.46,.4],[.58,.3],[.7,.48],[.88,.15]]),
    'Falling Wedge': pts=>headShape(pts,[[.1,.25],[.28,.6],[.42,.4],[.58,.66],[.72,.5],[.88,.7]])
  };
  const NAMES=Object.keys(PATTERNS);

  function headShape(_, anchors){
    // build a noisy candle series passing through anchor points (x%, y% from top)
    const series=[]; const N=46;
    for(let i=0;i<N;i++){
      const t=i/(N-1);
      // interpolate anchors
      let seg=0; while(seg<anchors.length-1 && t>anchors[seg+1][0]) seg++;
      const a=anchors[seg], b=anchors[Math.min(seg+1,anchors.length-1)];
      const lt=(t-a[0])/((b[0]-a[0])||1);
      const y=a[1]+(b[1]-a[1])*clamp(lt,0,1);
      series.push(y+rand(-.025,.025));
    }
    return series;
  }
  function size(){ DPR=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0); }
  function render(series){
    size(); ctx.clearRect(0,0,W,H);
    ctx.strokeStyle='rgba(255,255,255,.04)';
    for(let g=0;g<=4;g++){const y=g/4*H;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    const cw=W/series.length;
    for(let i=1;i<series.length;i++){
      const o=series[i-1]*H, c=series[i]*H, up=c<o;
      const x=i*cw+cw/2, col=up?'#00e6a8':'#ff4d6d';
      const hi=Math.min(o,c)-rand(2,8), lo=Math.max(o,c)+rand(2,8);
      ctx.strokeStyle=col; ctx.fillStyle=col; ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x,hi);ctx.lineTo(x,lo);ctx.stroke();
      ctx.fillRect(x-cw*.3,Math.min(o,c),cw*.6,Math.max(2,Math.abs(c-o)));
    }
  }
  function next(){
    answered=false;
    answer=NAMES[Math.floor(Math.random()*NAMES.length)];
    render(PATTERNS[answer]());
    // 4 options incl answer
    const set=new Set([answer]); while(set.size<4) set.add(NAMES[Math.floor(Math.random()*NAMES.length)]);
    const arr=[...set].sort(()=>Math.random()-.5);
    optsEl.innerHTML=arr.map(n=>`<button class="pattern-opt" data-n="${n}">${n}</button>`).join('');
    $$('.pattern-opt',optsEl).forEach(b=>b.addEventListener('click',()=>guess(b)));
  }
  function guess(b){
    if(answered) return; answered=true; total++;
    const ok=b.dataset.n===answer;
    if(ok){ b.classList.add('correct'); score+=10; streak++; Sound.blip(900); toast('✅ Correct: '+answer); }
    else{
      b.classList.add('wrong'); streak=0; Sound.blip(380);
      $$('.pattern-opt',optsEl).forEach(x=>{ if(x.dataset.n===answer) x.classList.add('correct'); });
      toast('❌ It was '+answer);
    }
    scoreEl.textContent=score; streakEl.textContent=streak;
    const rate=Math.round(score/(total*10)*100);
    rateEl.textContent=rate+'%';
    // skill rating bars
    const stars=$$('#patSkill i');
    const lvl=clamp(Math.round(rate/20),0,5);
    stars.forEach((s,i)=>s.classList.toggle('on',i<lvl));
    setTimeout(next,1300);
  }
  $('#patNext')?.addEventListener('click',()=>{ if(answered) next(); });
  addEventListener('resize',()=>{ if(answer) render(PATTERNS[answer]()); });
  next();
})();

/* ===================================================================
   TRADER IQ TEST
   =================================================================== */
(function iq(){
  const root=$('#iqtest'); if(!root) return;
  const Q=[
    {q:'A stock breaks above resistance on huge volume. The textbook play is:',a:['Short it immediately','Treat the old resistance as new support','Ignore — breakouts always fail','Sell everything'],c:1,cat:'Price Action'},
    {q:'You risk ₹1,000 to make ₹3,000. Your risk-to-reward ratio is:',a:['1:1','3:1','1:3','Undefined'],c:2,cat:'Risk'},
    {q:'A long lower wick (hammer) at a support zone usually signals:',a:['Strong selling','Buyers absorbing the dip','No information','Guaranteed reversal'],c:1,cat:'Candlesticks'},
    {q:'In options, “Theta” primarily measures sensitivity to:',a:['Volatility','Time decay','Interest rates','Price direction'],c:1,cat:'F&O'},
    {q:'The #1 reason most retail traders blow up their accounts is:',a:['Bad indicators','Poor risk management','Slow internet','Wrong broker'],c:1,cat:'Psychology'},
    {q:'A “Golden Cross” is when the:',a:['50-DMA crosses above the 200-DMA','Price hits an all-time high','RSI hits 70','Volume doubles'],c:0,cat:'Trend'},
    {q:'Position sizing should be based primarily on:',a:['A gut feeling','Your defined risk per trade','The tip you received','Yesterday’s profit'],c:1,cat:'Risk'},
    {q:'Higher highs and higher lows define a:',a:['Downtrend','Uptrend','Range','Reversal'],c:1,cat:'Trend'},
    {q:'Buying a Call option gives you the right to:',a:['Sell at strike','Buy at strike','Nothing','Short the stock'],c:1,cat:'F&O'},
    {q:'When fearful after a loss, the disciplined trader:',a:['Doubles the next size to recover','Follows the trading plan & rules','Stops using stops','Trades on revenge'],c:1,cat:'Psychology'}
  ];
  const intro=$('.iq-intro',root), quizEl=$('.iq-quiz',root), resEl=$('.iq-result',root);
  const qText=$('#iqQ'), qOpts=$('#iqOpts'), qNum=$('#iqNum'), qTimer=$('#iqTimer'), qBar=$('.quiz-progress i',root);
  let idx=0, score=0, cats={}, timer, sec=600;

  $('#iqStart')?.addEventListener('click',()=>{
    intro.style.display='none'; quizEl.style.display='block';
    idx=0;score=0;cats={};sec=600; tick(); start();
  });
  function start(){ clearInterval(timer); timer=setInterval(()=>{ sec--; tick(); if(sec<=0) finish(); },1000); }
  function tick(){ const m=String(Math.floor(sec/60)).padStart(2,'0'),s=String(sec%60).padStart(2,'0'); qTimer.textContent=`${m}:${s}`; }
  function render(){
    const q=Q[idx];
    qNum.textContent=`Q${idx+1} / ${Q.length}`;
    qText.textContent=q.q;
    qBar.style.width=(idx/Q.length)*100+'%';
    qOpts.innerHTML=q.a.map((a,i)=>`<button class="opt" data-i="${i}"><span class="ico">${String.fromCharCode(65+i)}</span>${a}</button>`).join('');
    $$('.opt',qOpts).forEach(b=>b.addEventListener('click',()=>pick(+b.dataset.i,q)));
  }
  function pick(i,q){
    if(i===q.c){ score++; cats[q.cat]=(cats[q.cat]||0)+1; Sound.blip(820);} else Sound.blip(400);
    idx++; idx<Q.length ? render() : finish();
  }
  function finish(){
    clearInterval(timer);
    quizEl.style.display='none'; resEl.classList.add('show');
    const pct=Math.round(score/Q.length*100);
    let level= pct>=80?'Advanced': pct>=50?'Intermediate':'Beginner';
    $('#iqLevel').textContent=level;
    $('#iqScoreLine').textContent=`You scored ${score}/${Q.length} (${pct}%)`;
    // category bars
    const catList=['Price Action','Risk','Candlesticks','F&O','Psychology','Trend'];
    const max={'Price Action':1,'Risk':2,'Candlesticks':1,'F&O':2,'Psychology':2,'Trend':2};
    $('#iqBars').innerHTML=catList.map(c=>{
      const v=Math.round(((cats[c]||0)/max[c])*100);
      return `<div class="iq-bar"><div class="lbl"><span>${c}</span><span>${v}%</span></div><div class="track"><i data-w="${v}"></i></div></div>`;
    }).join('');
    requestAnimationFrame(()=>$$('#iqBars .track i').forEach(i=>i.style.width=i.dataset.w+'%'));
    Sound.blip(900);
    toast('🎯 IQ assessment complete — '+level);
  }
  $('#iqEmailBtn')?.addEventListener('click',()=>{
    const v=$('#iqEmail').value.trim();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)){ toast('Please enter a valid email'); return; }
    toast('📧 Full report + learning plan sent to '+v);
    $('#iqEmail').value='';
  });
})();

/* ===================================================================
   DIGITAL TWIN — Ajit AI chat
   =================================================================== */
(function twin(){
  const log=$('#chatLog'), input=$('#chatInput'), send=$('#chatSend'); if(!log) return;
  const KB=[
    {k:['support','resistance'],a:'Support is a price floor where buyers repeatedly step in; resistance is the ceiling where sellers take over. The pro move: wait for price to *test* the level, watch the candle reaction (a rejection wick or strong close), and trade the bounce or the breakout — never guess in the middle. Once resistance breaks cleanly, it often flips into support.'},
    {k:['option chain','option','optionchain'],a:'The option chain lists all Calls (left) and Puts (right) across strikes. I read it for three things: Open Interest (where the big money is parked = support/resistance), changes in OI (fresh positions vs unwinding), and IV (how expensive options are). High Call OI above price acts as resistance; high Put OI below acts as support.'},
    {k:['start','begin','module','first','where'],a:'Start with Zone 1 — Market Foundations — even if you’ve traded before. It rewires how you *see* price. Then Chart Reading → Trend Analysis → Price Action. Take the AI Personality Quiz above and I’ll lock in a path tailored to you in 60 seconds.'},
    {k:['risk','stop loss','stoploss','money management'],a:'Rule #1: never risk more than 1–2% of capital on a single trade. Decide your stop *before* you enter, size the position from that stop (not from greed), and let winners run at a 1:2 or 1:3 reward. Survival first, profit second — the market pays the patient.'},
    {k:['candlestick','candle','pattern'],a:'Candlesticks are the market’s emotions on a chart. The four I’d master first: Hammer & Shooting Star (reversals at extremes), Engulfing (momentum shift), and Doji (indecision). Context is everything — the same candle means different things at support vs mid-range. Try the Pattern Lab above to drill it.'},
    {k:['banknifty','bank nifty','nifty','index'],a:'Index trading (Nifty/BankNifty) is where most of our students focus because of liquidity and clean technicals. BankNifty moves fast — great for options but unforgiving without strict stops. We teach a defined intraday framework so you trade the index, not your emotions.'},
    {k:['price','cost','fee','enroll','join'],a:'The full Market Mastery OS is ₹9,999 today — that includes the simulator, AI coach, pattern lab, certification and bonuses worth ₹2,50,000+. Scroll to the Investment Dashboard to see the breakdown, or tap Enroll Now to lock your seat.'},
    {k:['psychology','discipline','fear','greed','emotion'],a:'90% of trading is psychology. Fear and greed are the account-killers. The fix isn’t willpower — it’s *systems*: a written plan, fixed risk, a checklist before every entry, and a journal after. When the rules decide, emotions can’t. That’s exactly what the Discipline OS module builds.'}
  ];
  function reply(q){
    const t=q.toLowerCase();
    const hit=KB.find(e=>e.k.some(k=>t.includes(k)));
    return hit ? hit.a : 'Great question. In short: every answer in trading comes back to *structure* — define your bias, your levels, your risk, then execute without emotion. Inside Market Mastery OS I break this exact topic down step-by-step with live charts. Want me to point you to the right zone? Ask “where do I start”.';
  }
  function add(text, who){
    const b=document.createElement('div'); b.className='bubble '+who; b.textContent=text;
    log.appendChild(b); log.scrollTop=log.scrollHeight; return b;
  }
  function ask(q){
    if(!q.trim()) return;
    add(q,'me'); input.value='';
    const typing=document.createElement('div'); typing.className='bubble bot typing';
    typing.innerHTML='<span></span><span></span><span></span>'; log.appendChild(typing); log.scrollTop=log.scrollHeight;
    Sound.blip(640);
    setTimeout(()=>{ typing.remove(); add(reply(q),'bot'); Sound.blip(760); }, 900+Math.random()*600);
  }
  send?.addEventListener('click',()=>ask(input.value));
  input?.addEventListener('keydown',e=>{ if(e.key==='Enter') ask(input.value); });
  $$('.chat-suggest button').forEach(b=>b.addEventListener('click',()=>ask(b.textContent)));
  add('Namaste 👋 I’m Ajit’s AI twin — trained on 15+ years of market experience. Ask me anything about charts, options, risk or where to begin.','bot');
})();

/* ===================================================================
   COMMAND CENTER — animated rings + bars
   =================================================================== */
(function dash(){
  const sec=$('#command'); if(!sec) return;
  function ring(cv,val,col){
    const ctx=cv.getContext('2d'),DPR=Math.min(devicePixelRatio||1,2);
    cv.width=92*DPR;cv.height=92*DPR;ctx.scale(DPR,DPR);
    const cx=46,cy=46,r=38; let cur=0;
    (function anim(){
      cur+=(val-cur)*.08;
      ctx.clearRect(0,0,92,92);
      ctx.lineWidth=8;ctx.lineCap='round';
      ctx.strokeStyle='rgba(255,255,255,.07)';
      ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
      const g=ctx.createLinearGradient(0,0,92,92);g.addColorStop(0,col[0]);g.addColorStop(1,col[1]);
      ctx.strokeStyle=g;ctx.shadowColor=col[0];ctx.shadowBlur=10;
      ctx.beginPath();ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+(cur/100)*Math.PI*2);ctx.stroke();
      if(Math.abs(val-cur)>.4) requestAnimationFrame(anim);
    })();
  }
  const dio=new IntersectionObserver(es=>{
    es.forEach(e=>{
      if(!e.isIntersecting) return;
      $$('.ring',sec).forEach(c=>{
        ring(c,+c.dataset.val,(c.dataset.col||'#00e6a8,#34d3ff').split(','));
        const num=c.parentElement.querySelector('.ring-num');
        if(num){ let v=0,tgt=+c.dataset.val; const t=setInterval(()=>{v+=2;if(v>=tgt){v=tgt;clearInterval(t);}num.textContent=v+'%';},20); }
      });
      $$('.bars-mini .tr i',sec).forEach(i=>{ i.style.background=i.dataset.col||'linear-gradient(90deg,#00e6a8,#34d3ff)'; i.style.width=i.dataset.w+'%'; const vl=i.closest('.row').querySelector('.vl'); if(vl) vl.textContent=i.dataset.w+'%'; });
      dio.disconnect();
    });
  },{threshold:.3});
  dio.observe(sec);
})();

/* ===================================================================
   CERTIFICATION reveal already via .reveal — add hover blip
   =================================================================== */
$$('.cert').forEach(c=>c.addEventListener('mouseenter',()=>Sound.blip(700)));

/* ===================================================================
   ENROLLMENT — animated value count + countdown
   =================================================================== */
(function enroll(){
  const sec=$('#enroll'); if(!sec) return;
  const eio=new IntersectionObserver(es=>{
    es.forEach(e=>{
      if(!e.isIntersecting) return;
      $$('[data-count]',sec).forEach(el=>{
        const tgt=+el.dataset.count; let v=0; const dur=1400, t0=performance.now();
        (function step(now){
          const p=clamp((now-t0)/dur,0,1), e2=1-Math.pow(1-p,3);
          v=Math.round(tgt*e2);
          el.textContent='₹'+v.toLocaleString('en-IN');
          if(p<1) requestAnimationFrame(step);
        })(t0);
      });
      eio.disconnect();
    });
  },{threshold:.3});
  eio.observe(sec);

  // countdown (resets daily-ish from now)
  const boxes={d:$('#cdD'),h:$('#cdH'),m:$('#cdM'),s:$('#cdS')};
  if(boxes.h){
    let end=Date.now()+ (1000*60*60*23 + 1000*60*45);
    setInterval(()=>{
      let diff=Math.max(0,end-Date.now());
      const d=Math.floor(diff/86400000); diff-=d*86400000;
      const h=Math.floor(diff/3600000); diff-=h*3600000;
      const m=Math.floor(diff/60000); diff-=m*60000;
      const s=Math.floor(diff/1000);
      if(boxes.d) boxes.d.textContent=String(d).padStart(2,'0');
      boxes.h.textContent=String(h).padStart(2,'0');
      boxes.m.textContent=String(m).padStart(2,'0');
      boxes.s.textContent=String(s).padStart(2,'0');
    },1000);
  }
})();

/* ===================================================================
   COMMUNITY — live leaderboard ticking
   =================================================================== */
(function community(){
  const board=$('#leaderboard'); if(!board) return;
  const names=['Rajesh K.','Priya M.','Arjun S.','Sneha R.','Vikram P.','Aditya N.','Kavya I.','Rohan D.','Meera V.','Ankit B.'];
  const tags=['Market Master','Options Specialist','Strategy Builder','Chart Analyst','Strategy Builder','Options Specialist','Chart Analyst','Market Master','Strategy Builder','Chart Analyst'];
  let data=names.map((n,i)=>({n, tag:tags[i], pts: 9800 - i*420 + Math.floor(rand(0,180)), init:n.split(' ').map(x=>x[0]).join('')}));
  function render(){
    data.sort((a,b)=>b.pts-a.pts);
    board.innerHTML=data.slice(0,8).map((p,i)=>{
      const cls=i===0?'g':i===1?'s':i===2?'b':'';
      return `<div class="lb-row">
        <div class="rank ${cls}">${i<3?['🥇','🥈','🥉'][i]:i+1}</div>
        <div class="who"><div class="pic">${p.init}</div><div><div>${p.n}</div><small>${p.tag}</small></div></div>
        <div class="badge-mini">Lvl ${Math.min(5,Math.ceil((8-i)/1.6))}</div>
        <div class="pts">${p.pts.toLocaleString('en-IN')} XP</div>
      </div>`;
    }).join('');
  }
  render();
  setInterval(()=>{
    const p=data[Math.floor(rand(0,data.length))]; p.pts+=Math.floor(rand(5,60)); render();
  }, 2600);
})();

/* ===================================================================
   Misc CTA buttons → toast (no backend)
   =================================================================== */
$$('[data-cta]').forEach(b=>b.addEventListener('click',e=>{
  if(b.tagName==='A' && b.getAttribute('href')?.startsWith('#')) return;
  e.preventDefault();
  toast('🚀 Seat reservation flow — connect your payment gateway here');
  Sound.blip(880);
}));

})();
