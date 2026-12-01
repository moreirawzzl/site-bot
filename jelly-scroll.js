/* Jelly scroll — visual spring only. Native scrolling remains in control. */
(()=>{
  const main=document.querySelector('main');
  if(!main||typeof requestAnimationFrame!=='function')return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const desktop=matchMedia('(hover: hover) and (pointer: fine)');
  let frame=0,lastY=window.scrollY,lastTime=0,impulse=0,position=0,velocity=0,active=false;
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const allowed=()=>desktop.matches&&!motion.matches&&!document.hidden&&!document.querySelector('dialog[open]')&&!main.contains(document.activeElement);
  function reset(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;position=0;velocity=0;impulse=0;lastTime=0;active=false;
    lastY=window.scrollY;
    main.classList.remove('jelly-scrolling');
    main.style.removeProperty('--jelly-skew');
    main.style.removeProperty('--jelly-stretch');
    main.style.removeProperty('--jelly-offset');
  }
  function tick(now){
    frame=0;
    if(!allowed()){reset();return;}
    const dt=clamp((now-(lastTime||now-16.67))/16.67,.5,2);
    lastTime=now;
    // A damped spring follows scrolling speed, overshoots, then settles.
    impulse*=Math.pow(.66,dt);
    velocity+=(impulse-position)*.12*dt;
    velocity*=Math.pow(.73,dt);
    position=clamp(position+velocity*dt,-1,1);
    if(Math.abs(position)<.002&&Math.abs(velocity)<.002&&Math.abs(impulse)<.002){reset();return;}
    if(!active){main.classList.add('jelly-scrolling');active=true;}
    main.style.setProperty('--jelly-skew',(position*1.15).toFixed(3)+'deg');
    main.style.setProperty('--jelly-stretch',(1+Math.abs(position)*.009).toFixed(5));
    main.style.setProperty('--jelly-offset',(position*-8).toFixed(2)+'px');
    frame=requestAnimationFrame(tick);
  }
  function onScroll(){
    const y=window.scrollY,delta=y-lastY;lastY=y;
    if(!allowed()){reset();return;}
    if(Math.abs(delta)<.5)return;
    impulse=clamp(impulse+delta/130,-1,1);
    if(!frame){lastTime=0;frame=requestAnimationFrame(tick);}
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',reset,{passive:true});
  window.addEventListener('pagehide',reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('focusin',reset);
  motion.addEventListener('change',reset);
  desktop.addEventListener('change',reset);
})();
