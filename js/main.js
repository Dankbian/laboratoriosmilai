/* ---------------- Navegación ---------------- */
const header=document.getElementById('header');
addEventListener('scroll',()=>header.classList.toggle('scrolled',scrollY>20),{passive:true});
document.getElementById('burger').onclick=()=>document.getElementById('nav').classList.toggle('open');
document.querySelector('#dd > button').onclick=e=>{ if(innerWidth<=900) document.getElementById('dd').classList.toggle('open'); };

/* ---------------- Palabra rotativa ---------------- */
(()=>{
  const words=['agua','alimentos','industria agropecuaria','suelos','residuos peligrosos'];
  const box=document.getElementById('rot'); if(!box) return; let i=0;
  const fit=()=>{const w=box.querySelector('.w'); w.style.fontSize=''; const av=box.clientWidth, ww=w.scrollWidth; if(ww>av) w.style.fontSize=(av/ww)+'em';};
  addEventListener('resize',fit); document.fonts&&document.fonts.ready.then(fit);
  setInterval(()=>{
    const old=box.querySelector('.w'); old.classList.add('out');
    setTimeout(()=>{
      i=(i+1)%words.length; old.textContent=words[i]; fit();
      old.classList.remove('out'); old.classList.add('in');
      requestAnimationFrame(()=>requestAnimationFrame(()=>old.classList.remove('in')));
    },420);
  },2800);
})();

/* ---------------- Reveal + contadores ---------------- */
(()=>{
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(!e.isIntersecting) return;
    const el=e.target; el.classList.add('on'); io.unobserve(el);
    el.querySelectorAll('[data-count]').forEach(n=>{
      const to=+n.dataset.count; if(!to) return; const t0=performance.now(), d=1400;
      const f=t=>{const p=Math.min(1,(t-t0)/d); n.textContent=Math.round(to*(1-Math.pow(1-p,3))); if(p<1) requestAnimationFrame(f)};
      requestAnimationFrame(f);
    });
  }),{threshold:.15});
  document.querySelectorAll('.rv').forEach((el,k)=>{el.style.transitionDelay=(k%3)*90+'ms'; io.observe(el)});
})();

/* =================================================================
   ESTANQUE KOI
   Dos koi kohaku (blanco con manchas rojas) nadan en círculo alrededor
   del logo, en fases opuestas. Se dibujan en <canvas>:
   - el cuerpo se curva siguiendo la trayectoria y ondula al nadar
     (la onda crece hacia la cola);
   - cola en forma de mariposa, aletas pectorales en abanico que remolean
     y aletas pélvicas pequeñas;
   - las manchas rojas se recortan dentro de la silueta.
   El agua es una ecuación de onda en una malla de baja resolución:
   al hacer clic (o arrastrar) caen gotas y las ondas se propagan.
   ================================================================= */
(()=>{
  const pond=document.getElementById('pond');
  if(!pond) return;            // sólo en el index
  const cv=document.getElementById('koiCanvas');
  const off=document.getElementById('waterCanvas');   // malla del agua; el navegador la escala
  const ctx=cv.getContext('2d');
  const logo=document.getElementById('pondLogo');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU=Math.PI*2;
  const RED='#EE0F1C', WHITE='#FFFDFB';

  // Manchas rojas de cada koi, en coordenadas del cuerpo (largo = 1):
  // [x desde la nariz, desplazamiento lateral, radio a lo largo, radio a lo ancho, semilla]
  const KOI=[
    { phase:0, wob:1,
      patches:[[0.16,0.0,0.075,0.07,1],[0.38,0.035,0.10,0.085,2],[0.58,-0.03,0.085,0.075,3],[0.74,0.01,0.05,0.04,4]] },
    { phase:Math.PI, wob:-1,
      patches:[[0.17,0.015,0.065,0.06,5],[0.33,-0.04,0.075,0.08,6],[0.50,0.03,0.11,0.08,7],[0.70,-0.01,0.06,0.045,8]] }
  ];

  let W=0,H=0,dpr=1,cx=0,cy=0,logoSize=300,R=240,L=220;

  /* ---------- agua: malla y ecuación de onda ---------- */
  const CELL=4;
  let gw=0,gh=0,cur,prev,damp,img,octx,waterOn=false;
  function allocWater(){
    gw=Math.ceil(W/CELL)+2; gh=Math.ceil(H/CELL)+2;
    cur=new Float32Array(gw*gh); prev=new Float32Array(gw*gh); damp=new Float32Array(gw*gh);
    // bordes que absorben las ondas (sin rebotes en las orillas del lienzo)
    for(let y=0;y<gh;y++) for(let x=0;x<gw;x++){
      const e=Math.min(x,y,gw-1-x,gh-1-y), s=Math.min(1,e/14);
      damp[y*gw+x]=0.99*(0.86+0.14*s*s*(3-2*s));
    }
    off.width=gw; off.height=gh;
    off.style.width=gw*CELL+'px'; off.style.height=gh*CELL+'px';
    off.style.left=off.style.top=-CELL+'px';
    octx=off.getContext('2d'); img=octx.createImageData(gw,gh);
    waterOn=false;
  }
  function drop(x,y,amp,rad){
    const gx=x/CELL+1, gy=y/CELL+1, r=Math.ceil(rad);
    for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++){
      const X=Math.round(gx)+i, Y=Math.round(gy)+j;
      if(X<1||Y<1||X>=gw-1||Y>=gh-1) continue;
      const d=Math.hypot(i,j)/rad; if(d>1) continue;
      cur[Y*gw+X]+=amp*0.5*(1+Math.cos(Math.PI*d));
    }
    waterOn=true;
  }
  function stepWater(){
    let energy=0;
    for(let y=1;y<gh-1;y++){
      let k=y*gw+1;
      for(let x=1;x<gw-1;x++,k++){
        const n=(cur[k-1]+cur[k+1]+cur[k-gw]+cur[k+gw])*0.5-prev[k];
        const v=n*damp[k]; prev[k]=v; energy+=v<0?-v:v;
      }
    }
    const t=cur; cur=prev; prev=t;
    if(energy<gw*gh*0.0004){ cur.fill(0); prev.fill(0); waterOn=false; octx.clearRect(0,0,gw,gh); }
  }
  function drawWater(){
    const d=img.data;
    for(let y=1;y<gh-1;y++){
      let k=y*gw+1, p=k*4;
      for(let x=1;x<gw-1;x++,k++,p+=4){
        const s=(cur[k-1]-cur[k+1])*0.7+(cur[k-gw]-cur[k+gw])*0.9;   // luz desde arriba a la izquierda
        if(s>0){ d[p]=255;d[p+1]=255;d[p+2]=255; d[p+3]=Math.min(220,s*40); }
        else   { d[p]=40; d[p+1]=70; d[p+2]=100; d[p+3]=Math.min(120,-s*26); }
      }
    }
    octx.putImageData(img,0,0);
  }

  /* ---------- tamaño y posición ---------- */
  function layout(){
    W=pond.clientWidth; H=pond.clientHeight;
    dpr=Math.min(2,window.devicePixelRatio||1);
    cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
    cv.style.width=W+'px'; cv.style.height=H+'px';
    if(W<=900){ cx=W/2; cy=H*0.5; logoSize=Math.min(180,W*0.42,H*0.4); }
    else{ cx=W*0.68; cy=H*0.53; logoSize=Math.min(320,W*0.22,H*0.38); }
    R=logoSize*0.8; L=logoSize*0.74;
    logo.style.width=logo.style.height=logoSize+'px';
    logo.style.left=cx+'px'; logo.style.top=cy+'px';
    allocWater();
  }

  /* ---------- trayectoria: un círculo que "respira" ---------- */
  function path(k,th){
    const s=KOI[k].wob;
    const r=R*(1+s*0.09*Math.sin(2*th)+0.03*Math.sin(5*th+k));
    return [cx+Math.cos(th)*r, cy+Math.sin(th)*r*0.92];
  }

  /* ---------- geometría del koi ---------- */
  const halfW=x=>{                     // medio ancho del cuerpo (en largos)
    if(x<0.105){ const q=(0.105-x)/0.105; return 0.1*Math.sqrt(Math.max(0,1-q*q)); }
    if(x<0.36) return 0.1+0.025*(x-0.105)/0.255;
    return 0.125+(0.028-0.125)*Math.min(1,(x-0.36)/0.47);
  };
  const OMEGA=0.16;                    // rad/s alrededor del logo
  // Punto del lomo a la distancia x de la nariz: [px,py, nx,ny (izquierda), tx,ty (hacia la cola)]
  function spine(f,x){
    const th=f.th - x*L/R;
    const a=path(f.k,th), b=path(f.k,th-0.004);
    let tx=b[0]-a[0], ty=b[1]-a[1]; const m=Math.hypot(tx,ty)||1; tx/=m; ty/=m;
    const nx=-ty, ny=tx;
    // onda de nado: pequeña en la cabeza, grande en la cola
    const U=f.amp*(0.02+0.075*x*x)*Math.sin(TAU*0.95*x-f.tail)*L;
    return [a[0]+nx*U, a[1]+ny*U, nx, ny, tx, ty];
  }
  const at=(s,x,y)=>[s[0]+s[2]*y*L, s[1]+s[3]*y*L];

  function bodyPath(f){
    const n=34, left=[], right=[];
    for(let i=0;i<=n;i++){
      const x=0.86*i/n, s=spine(f,x), w=halfW(x)*0.95;
      left.push(at(s,x,w)); right.push(at(s,x,-w));
    }
    const pts=left.concat(right.reverse());
    const p=new Path2D(); p.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++){
      const a=pts[i], b=pts[(i+1)%pts.length];
      p.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);
    }
    p.closePath(); return p;
  }
  function tailPath(f){
    // cola de mariposa: dos lóbulos y una muesca al centro
    const n=12, left=[], right=[], U=0.44;
    for(let i=0;i<=n;i++){
      const u=-0.03+(U+0.03)*i/n, s=spine(f,0.8+u), w=0.024+0.4*Math.max(u,0)*(1-0.35*u/U);
      left.push(at(s,0,w)); right.push(at(s,0,-w));
    }
    const notch=spine(f,0.8+U*0.62), mid=spine(f,0.8+U*0.9);
    const p=new Path2D(); p.moveTo(left[0][0],left[0][1]);
    for(let i=1;i<left.length;i++) p.lineTo(left[i][0],left[i][1]);
    p.quadraticCurveTo(...at(mid,0,0.05), notch[0],notch[1]);
    p.quadraticCurveTo(...at(mid,0,-0.05), right[n][0],right[n][1]);
    for(let i=n-1;i>=0;i--) p.lineTo(right[i][0],right[i][1]);
    p.closePath(); return {p,left,right};
  }
  // aleta en abanico: cápsula desigual desde la raíz
  function finPath(f,x,y,ang,len,r0,r1){
    const s=spine(f,x), root=at(s,x,y);
    const dx=s[4]*Math.cos(ang)+s[2]*Math.sin(ang), dy=s[5]*Math.cos(ang)+s[3]*Math.sin(ang);
    const tip=[root[0]+dx*len*L, root[1]+dy*len*L];
    const a=Math.atan2(dy,dx), p=new Path2D();
    p.arc(root[0],root[1],r0*L,a+Math.PI/2,a-Math.PI/2);
    p.arc(tip[0],tip[1],r1*L,a-Math.PI/2,a+Math.PI/2);
    p.closePath(); return {p,root,tip};
  }
  function blob(f,[x,y,rx,ry,seed]){
    const s=spine(f,x), c=at(s,x,y), p=new Path2D(), n=28;
    for(let i=0;i<=n;i++){
      const a=TAU*i/n, k=1+0.14*Math.sin(3*a+seed*1.7)+0.08*Math.sin(5*a+seed);
      const u=Math.cos(a)*rx*k*L, v=Math.sin(a)*ry*k*L;
      const X=c[0]+s[4]*u+s[2]*v, Y=c[1]+s[5]*u+s[3]*v;
      i?p.lineTo(X,Y):p.moveTo(X,Y);
    }
    p.closePath(); return p;
  }

  // sombra en el fondo del estanque: se dibuja una sola vez por pez con la silueta completa
  // (la silueta se pinta fuera del lienzo y sólo su sombra cae dentro)
  function dropShadow(parts){
    const sil=new Path2D(); for(const p of parts) sil.addPath(p);
    const FAR=10000;
    ctx.save();
    ctx.shadowColor='rgba(20,30,40,.18)'; ctx.shadowBlur=9*dpr;
    ctx.shadowOffsetX=(FAR+L*0.07)*dpr; ctx.shadowOffsetY=L*0.09*dpr;
    ctx.translate(-FAR,0); ctx.fillStyle='#000'; ctx.fill(sil);
    ctx.restore();
  }
  const FIN='rgba(255,246,243,.9)', FIN_EDGE='rgba(160,60,60,.18)';

  function drawFin(fp,rays){
    ctx.fillStyle=FIN; ctx.fill(fp.p);
    ctx.save(); ctx.clip(fp.p);
    ctx.strokeStyle='rgba(200,90,90,.18)'; ctx.lineWidth=Math.max(0.6,L*0.004);
    for(let i=0;i<rays;i++){                 // radios de la aleta
      const t=(i+0.5)/rays-0.5;
      ctx.beginPath(); ctx.moveTo(fp.root[0],fp.root[1]);
      const dx=fp.tip[0]-fp.root[0], dy=fp.tip[1]-fp.root[1];
      ctx.lineTo(fp.tip[0]-dy*t*0.9, fp.tip[1]+dx*t*0.9); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle=FIN_EDGE; ctx.lineWidth=1; ctx.stroke(fp.p);
  }

  function drawKoi(f){
    const tp=tailPath(f), body=bodyPath(f);
    const pel=[1,-1].map(sd=>finPath(f,0.52,0.04*sd,0.6*sd,0.1,0.012,0.032));
    const pec=[1,-1].map(sd=>finPath(f,0.24,0.07*sd,(0.95+0.3*Math.sin(f.fin+(sd>0?0:0.7)))*sd,0.17,0.016,0.058));
    dropShadow([tp.p,body,...pel.map(x=>x.p),...pec.map(x=>x.p)]);
    // cola
    ctx.fillStyle=FIN; ctx.fill(tp.p);
    ctx.save(); ctx.clip(tp.p);
    ctx.strokeStyle='rgba(200,90,90,.16)'; ctx.lineWidth=Math.max(0.6,L*0.004);
    const base=spine(f,0.8);
    for(const side of [tp.left,tp.right]) for(let i=2;i<side.length;i++){
      ctx.beginPath(); ctx.moveTo(base[0],base[1]); ctx.lineTo(side[i][0],side[i][1]); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle=FIN_EDGE; ctx.lineWidth=1; ctx.stroke(tp.p);
    // aletas pélvicas y pectorales (remolean a destiempo)
    pel.forEach(p=>drawFin(p,4));
    pec.forEach(p=>drawFin(p,7));
    // cuerpo
    ctx.fillStyle=WHITE; ctx.fill(body);
    ctx.save(); ctx.clip(body);
    ctx.fillStyle=RED;
    for(const pt of KOI[f.k].patches) ctx.fill(blob(f,pt));
    // volumen: bordes un poco más oscuros y brillo sobre el lomo
    ctx.strokeStyle='rgba(90,20,20,.13)'; ctx.lineWidth=L*0.07; ctx.stroke(body);
    ctx.strokeStyle='rgba(90,20,20,.08)'; ctx.lineWidth=L*0.13; ctx.stroke(body);
    ctx.beginPath();
    for(let i=0;i<=16;i++){ const s=spine(f,0.08+0.62*i/16); i?ctx.lineTo(s[0],s[1]):ctx.moveTo(s[0],s[1]); }
    ctx.lineCap='round'; ctx.strokeStyle='rgba(255,255,255,.28)'; ctx.lineWidth=L*0.05; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle='rgba(120,40,40,.14)'; ctx.lineWidth=1; ctx.stroke(body);
    // ojos
    ctx.fillStyle='#141418';
    for(const sd of [1,-1]){ const s=spine(f,0.09), e=at(s,0.09,0.068*sd); ctx.beginPath(); ctx.arc(e[0],e[1],L*0.018,0,TAU); ctx.fill(); }
  }

  /* ---------- bucle ---------- */
  const fish=KOI.map((k,i)=>({k:i,th:0,tail:0,fin:0,amp:1}));
  let start=performance.now(), visible=true, last=start;
  function frame(now){
    const T=(reduce?6000:now-start)/1000;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);
    fish.forEach((f,i)=>{
      f.th=OMEGA*T+KOI[i].phase;
      f.tail=TAU*1.25*T+i*Math.PI;          // golpe de cola ~1.25 Hz
      f.fin=TAU*0.55*T+i*1.7;
      f.amp=0.95;
      drawKoi(f);
    });
    if(waterOn){ stepWater(); if(waterOn) drawWater(); }
    if(!reduce && visible) requestAnimationFrame(frame);
  }

  layout();
  let rs=0; addEventListener('resize',()=>{ cancelAnimationFrame(rs); rs=requestAnimationFrame(()=>{ layout(); if(reduce) frame(performance.now()); }); });
  if(!reduce){
    new IntersectionObserver(es=>{
      const v=es[0].isIntersecting;
      if(v&&!visible){ visible=true; requestAnimationFrame(frame); } else visible=v;
    }).observe(pond);
    // gotas al tocar el agua, y una estela al arrastrar
    let down=false, lx=0, ly=0;
    const pos=e=>{ const r=pond.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
    pond.addEventListener('pointerdown',e=>{
      if(e.target.closest('a,button')) return;
      down=true; [lx,ly]=pos(e); drop(lx,ly,20,3.4);
    });
    pond.addEventListener('pointermove',e=>{
      if(!down) return; const [x,y]=pos(e);
      if(Math.hypot(x-lx,y-ly)>14){ drop(x,y,5,2.2); lx=x; ly=y; }
    });
    addEventListener('pointerup',()=>down=false);
  }
  requestAnimationFrame(frame);
})();

/* ---------------- Carrusel de fotos (Nosotros) ---------------- */
(()=>{
  const box=document.getElementById('slider'); if(!box) return;
  const imgs=[...box.querySelectorAll('.slides img')], dots=document.getElementById('sDots'), now=document.getElementById('sNow');
  const DUR=5000, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let k=0, timer;
  imgs.forEach((_,j)=>{const d=document.createElement('i'); d.onclick=()=>go(j); dots.appendChild(d)});
  const ds=[...dots.children];
  function go(j){
    imgs[k].classList.remove('on'); k=(j+imgs.length)%imgs.length; imgs[k].classList.add('on');
    now.textContent=String(k+1).padStart(2,'0');
    ds.forEach((d,n)=>{d.classList.remove('run'); d.classList.toggle('done',n<k)});
    void ds[k].offsetWidth; // reinicia la animación de la barra
    if(!reduce){ ds[k].style.setProperty('--dur',DUR+'ms'); ds[k].classList.add('run'); }
    clearTimeout(timer); if(!reduce) timer=setTimeout(()=>go(k+1),DUR);
  }
  document.getElementById('sPrev').onclick=()=>go(k-1);
  document.getElementById('sNext').onclick=()=>go(k+1);
  go(0);
})();

/* ---------------- Línea de tiempo "Cómo trabajamos" (Nosotros) ----------------
   Clic (o flechas del teclado) en un paso: se activa su ícono y su tarjeta,
   y la barra roja se desliza bajo el paso. Avanza sola cada 6 s mientras
   está en pantalla, hasta que el visitante elige un paso. */
(()=>{
  const tl=document.getElementById('tl'); if(!tl) return;
  const stepper=tl.querySelector('.tl-stepper');
  const steps=[...tl.querySelectorAll('.tl-step')], slides=[...tl.querySelectorAll('.tl-slide')];
  const marker=document.createElement('div'); marker.className='tl-marker'; stepper.appendChild(marker);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let k=0, auto=!reduce, timer, visible=false;
  function place(){
    const t=steps[k].querySelector('.tl-step-title'), sr=stepper.getBoundingClientRect(), r=t.getBoundingClientRect();
    marker.style.setProperty('--x',(r.left-sr.left)+'px');
    marker.style.setProperty('--y',(r.top-sr.top)+'px');
    marker.style.setProperty('--w',r.width+'px');
  }
  function go(j,user){
    k=(j+steps.length)%steps.length;
    steps.forEach((s,n)=>{s.classList.toggle('is-active',n===k); s.setAttribute('aria-selected',n===k); s.tabIndex=n===k?0:-1});
    slides.forEach((s,n)=>s.classList.toggle('is-active',n===k));
    place();
    if(user){ auto=false; clearTimeout(timer); } else schedule();
  }
  function schedule(){ clearTimeout(timer); if(auto&&visible) timer=setTimeout(()=>go(k+1),6000); }
  steps.forEach((s,n)=>{
    s.addEventListener('click',()=>go(n,true));
    s.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){ e.preventDefault(); go(k+(e.key==='ArrowRight'?1:-1),true); steps[k].focus(); }
    });
  });
  new IntersectionObserver(([e])=>{ visible=e.isIntersecting; visible?schedule():clearTimeout(timer); },{threshold:.4}).observe(tl);
  addEventListener('resize',place);
  document.fonts&&document.fonts.ready.then(place);
  go(0);
})();

/* =========================================================
   CONTACTO: formulario + matraces (GSAP)
   ========================================================= */
(function(){
  const form=document.getElementById('cForm');
  if(!form) return;
  const terms=document.getElementById('fTerms');
  const btns=form.querySelectorAll('.btn-grid');
  const done=document.getElementById('cDone');
  const fields=[...form.querySelectorAll('input:not([type=checkbox]),select,textarea')];

  const sync=()=>btns.forEach(b=>b.disabled=!terms.checked);
  terms.addEventListener('change',sync); sync();
  fields.forEach(f=>f.addEventListener('input',()=>{ if(f.checkValidity()) f.classList.remove('bad'); }));

  /* ---- Matraces ---- */
  const g=window.gsap;
  const she=document.getElementById('flaskShe'), he=document.getElementById('flaskHe');
  const heart=document.querySelector('.lab-heart');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isOnAction=false;
  const parts=f=>({el:f,eyes:f.querySelectorAll('.eye-l,.eye-r'),mouth:f.querySelector('.mouth'),open:f.querySelector('.mouth-open'),bub:f.querySelectorAll('.bubbles rect')});
  const P=g&&she&&he?[parts(she),parts(he)]:[];
  if(P.length){ g.set([she,he],{transformOrigin:'50% 100%'}); P.forEach(p=>g.set([...p.eyes,p.open],{transformOrigin:'50% 50%'})); }

  function bubbles(tl,p,at){
    p.bub.forEach((b,i)=>{
      const x=16+Math.random()*18, sz=.6+Math.random()*.9;
      tl.fromTo(b,{attr:{x,y:44,width:sz,height:sz},opacity:1},
        {attr:{x:x+Math.random()*2-1,y:31+Math.random()*6},opacity:0,duration:.9+Math.random()*.6,ease:'power1.out'},at+i*.06);
    });
  }
  function look(){
    if(!P.length||isOnAction||reduce) return;
    isOnAction=true;
    const tl=g.timeline({onComplete:()=>{isOnAction=false;}});
    P.forEach((p,i)=>{
      const d=i*.12;
      tl.to(p.el,{scaleY:.88,scaleX:1.06,duration:.14,ease:'power2.in'},d)
        .to(p.el,{y:-22,scaleY:1.08,scaleX:.95,duration:.26,ease:'power2.out'},d+.14)
        .to(p.el,{y:0,scaleY:1,scaleX:1,duration:.5,ease:'bounce.out'},d+.4)
        .to(p.eyes,{scale:1.6,duration:.18},d+.1)
        .set(p.mouth,{opacity:0},d+.1).set(p.open,{opacity:1,scale:1.2},d+.1)
        .to(p.eyes,{scaleY:.15,duration:.08,yoyo:true,repeat:1},d+.95)
        .to(p.eyes,{scale:1,duration:.25},d+1.15)
        .set(p.open,{opacity:0},d+1.15).set(p.mouth,{opacity:1},d+1.15);
      bubbles(tl,p,d+.2);
    });
  }
  function kiss(){
    if(!P.length||reduce) return;
    P.forEach(p=>g.killTweensOf([p.el,p.eyes,p.mouth,p.open,p.bub])); g.killTweensOf(heart); g.set(P.map(p=>p.el),{y:0,scaleX:1,scaleY:1}); isOnAction=true;
    const [s,h]=P;
    const tl=g.timeline({onComplete:()=>{isOnAction=false;}});
    tl.to(s.el,{x:10,rotation:14,duration:.45,ease:'back.out(2)'},0)
      .to(h.el,{x:-10,rotation:-14,duration:.45,ease:'back.out(2)'},0)
      .to([s.eyes,h.eyes],{scaleY:.12,duration:.15},.25)
      .set([s.mouth,h.mouth],{opacity:0},.3).set([s.open,h.open],{opacity:1,scale:.6},.3)
      .fromTo(heart,{opacity:0,scale:0,y:10},{opacity:1,scale:1.25,y:-14,duration:.5,ease:'back.out(3)'},.45)
      .to(heart,{scale:1,duration:.25,yoyo:true,repeat:3},.95)
      .to(heart,{opacity:0,y:-40,duration:.6},2)
      .to([s.el,h.el],{x:0,rotation:0,duration:.6,ease:'elastic.out(1,.5)'},2.1)
      .to([s.eyes,h.eyes],{scaleY:1,duration:.2},2.1)
      .set([s.open,h.open],{opacity:0},2.1).set([s.mouth,h.mouth],{opacity:1},2.1);
    bubbles(tl,s,.4); bubbles(tl,h,.5);
  }
  [she,he].forEach(f=>{ if(!f) return;
    f.addEventListener('click',look);
    f.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();look();} });
  });
  fields.forEach(f=>f.addEventListener('input',look));

  /* ---- Envío (demo: no se manda nada) ---- */
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const bad=fields.filter(f=>!f.checkValidity());
    fields.forEach(f=>f.classList.toggle('bad',bad.includes(f)));
    if(bad.length){ bad[0].focus(); return; }
    const n=document.getElementById('fNombre').value.trim().split(/\s+/)[0];
    document.getElementById('cName').textContent=n?', '+n:'';
    done.hidden=false;
    kiss();
  });
  form.addEventListener('reset',()=>{ fields.forEach(f=>f.classList.remove('bad')); setTimeout(sync); });
  document.getElementById('cAgain').addEventListener('click',()=>{ form.reset(); done.hidden=true; });
})();

/* =========================================================
   BLOG: filtros por tema y copiar enlace
   ========================================================= */
(function(){
  const grid=document.getElementById('bGrid');
  if(grid){
    const btns=[...document.querySelectorAll('.b-filters .chip')];
    const cards=[...grid.querySelectorAll('.post')];
    const count=document.getElementById('bCount'), empty=document.getElementById('bEmpty');
    btns.forEach(b=>b.addEventListener('click',()=>{
      const f=b.dataset.f; let n=0;
      btns.forEach(x=>{const on=x===b; x.classList.toggle('is-on',on); x.setAttribute('aria-pressed',on);});
      cards.forEach(c=>{
        const show=f==='all'||c.dataset.cat===f;
        c.classList.toggle('is-hidden',!show);
        c.classList.remove('pop');
        if(show){ n++; c.classList.add('on'); void c.offsetWidth; c.classList.add('pop'); }
      });
      count.textContent=n; empty.hidden=n>0;
    }));
  }
  document.querySelectorAll('.b-copy').forEach(b=>b.addEventListener('click',()=>{
    const done=()=>{ b.textContent='¡Copiado!'; b.classList.add('ok'); setTimeout(()=>{b.textContent='Copiar enlace'; b.classList.remove('ok');},1800); };
    if(navigator.clipboard) navigator.clipboard.writeText(b.dataset.url).then(done,done); else done();
  }));
})();
