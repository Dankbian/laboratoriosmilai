/* ---------------- Navegación ---------------- */
const header=document.getElementById('header');
addEventListener('scroll',()=>header.classList.toggle('scrolled',scrollY>20),{passive:true});
document.getElementById('burger').onclick=()=>document.getElementById('nav').classList.toggle('open');
document.querySelector('#dd > button').onclick=e=>{ if(innerWidth<=900) document.getElementById('dd').classList.toggle('open'); };

/* ---------------- Palabra rotativa ---------------- */
(()=>{
  const words=['agua','alimentos','industria agropecuaria','suelos','residuos peligrosos'];
  const box=document.getElementById('rot'); let i=0;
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
   Cada koi es una cadena de 15 círculos ("koiCoil") que siguen a la
   cabeza a lo largo de una trayectoria paramétrica:
   el koi rojo y el koi tinta nadan en círculo alrededor del logo, en
   fases opuestas (como un yin‑yang que se persigue).
   ================================================================= */
(()=>{
  const hero=document.getElementById('hero');
  const pond=document.getElementById('pond');
  const layer=document.getElementById('koiLayer');
  const logo=document.getElementById('pondLogo');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N=15;
  // grosor de cada segmento, de la cabeza (0) a la cola (14)
  const SCALE=[1.35,1.7,1.92,2.02,2.05,2.02,1.95,1.82,1.65,1.45,1.25,1.05,.9,.78,.68];

  const R='#F2000F', K='#17171B';
  const species=[
    { // Rojo — color de la marca
      name:'aka', body:Array(N).fill(R), hi:'rgba(255,255,255,.95)', fin:'rgba(242,0,15,.55)',
      shadow:'rgba(0,0,0,.22)', depth:1, phase:0, eye:'#111'
    },
    { // Tinta (sumi) con cabeza roja (tancho)
      name:'sumi', body:[R,K,K,K,K,K,K,K,K,K,K,K,K,K,K], hi:'rgba(255,255,255,.55)', fin:'rgba(23,23,27,.45)',
      shadow:'rgba(0,0,0,.22)', depth:1, phase:Math.PI, eye:'#fff'
    }
  ];

  let W0=0,H0=0,cx=0,cy=0,orbitR=0,coil=14,logoSize=300;

  function layout(){
    W0=pond.clientWidth; H0=pond.clientHeight;
    const mobile=W0<=900;
    if(mobile){
      cx=W0/2; cy=H0*0.5;
      logoSize=Math.min(180,W0*0.42,H0*0.4);
    }else{
      cx=W0*0.68; cy=H0*0.53;
      logoSize=Math.min(320,Math.min(W0*0.22,H0*0.38));
    }
    orbitR=logoSize*0.86;
    coil=Math.max(9,logoSize/15);
    logo.style.width=logo.style.height=logoSize+'px';
    logo.style.left=cx+'px'; logo.style.top=cy+'px';
    koi.forEach(k=>k.el.style.setProperty('--s',coil+'px'));
  }

  // Trayectorias. t en radianes; devuelve {x,y}
  function P(sp,t){
    // círculo que "respira" para que los dos peces se crucen y se alejen
    const wob = sp.name==='aka' ? Math.sin(2*t)*0.10 + Math.sin(5*t)*0.03
                                : -Math.sin(2*t)*0.10 + Math.sin(3*t+1)*0.035;
    const r=orbitR*(1+wob);
    return {x:cx+Math.cos(t)*r, y:cy+Math.sin(t)*r*0.92};
  }

  const koi=species.map(sp=>{
    const el=document.createElement('div'); el.className='koi koi-'+sp.name;
    el.style.filter=`drop-shadow(${coil*1.6*sp.depth}px ${coil*1.9*sp.depth}px ${4*sp.depth}px ${sp.shadow})`;
    el.style.zIndex=2;
    const segs=[];
    for(let i=N-1;i>=0;i--){ // la cola se pinta primero, la cabeza encima
      const c=document.createElement('div'); c.className='c';
      const col=sp.body[i];
      c.style.background=col;
      c.style.boxShadow=`calc(var(--s) / -2) calc(var(--s) / -10) 0 ${sp.hi} inset`;
      if(i===3){ ['l','r'].forEach(s=>{const f=document.createElement('i');f.className='fin '+s;f.style.background=sp.fin;c.appendChild(f)}); }
      if(i===10){ ['l','r'].forEach(s=>{const f=document.createElement('i');f.className='fin '+s;f.style.background=sp.fin;f.style.transform='scale(.6)';f.style.animationDuration='1300ms';c.appendChild(f)}); }
      if(i===N-1){ const t=document.createElement('i'); t.className='tail'; t.style.background=sp.fin; c.appendChild(t); }
      if(i===0){ ['a','b'].forEach(s=>{const e=document.createElement('i');e.className='eye '+s;e.style.background=sp.eye;c.appendChild(e)}); }
      el.appendChild(c); segs[i]=c;
    }
    layer.appendChild(el);
    return {sp,el,segs};
  });

  layout();
  addEventListener('resize',layout);

  // velocidad angular aproximada para que la velocidad lineal sea constante
  const ORBIT_SPEED=0.20;   // rad/s
  const LAG_PX=0.3;         // separación entre segmentos (en "coils")

  let start=performance.now();
  function frame(now){
    const T=(reduce?4000:now-start)/1000;
    koi.forEach(k=>{
      const sp=k.sp;
      const dt=(coil*LAG_PX)/(orbitR*ORBIT_SPEED);   // retraso temporal entre segmentos
      for(let i=0;i<N;i++){
        const t=(T-i*dt)*ORBIT_SPEED + sp.phase;
        const a=P(sp,t), b=P(sp,t-0.002);
        const ang=Math.atan2(a.y-b.y,a.x-b.x);
        k.segs[i].style.transform=`translate(${a.x}px,${a.y}px) rotate(${ang}rad) scale(${SCALE[i]})`;
      }
    });
    if(!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---- ondas en el agua ---- */
  function ripple(x,y,size,red){
    const r=document.createElement('span'); r.className='ripple'+(red?' red':'');
    r.style.left=x+'px'; r.style.top=y+'px'; r.style.width=r.style.height=size+'px';
    document.getElementById('pond').appendChild(r);
    setTimeout(()=>r.remove(),4600);
  }
  if(!reduce){
    // el logo emite ondas suaves, como una gota sobre el estanque
    const drop=()=>{ ripple(cx,cy,logoSize*2.6,true); setTimeout(()=>ripple(cx,cy,logoSize*2.1,false),500); };
    drop(); setInterval(drop,5200);
    pond.addEventListener('pointerdown',e=>{
      if(e.target.closest('a,button')) return;
      const r=pond.getBoundingClientRect();
      const x=e.clientX-r.left,y=e.clientY-r.top;
      ripple(x,y,160,false); setTimeout(()=>ripple(x,y,110,true),180);
    });
  }
})();
