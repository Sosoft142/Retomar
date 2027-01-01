// Keep the document as the scrolling element for history, shortcuts and drag-to-scroll.
export function bindPageScroll(){
  if(!window.ResizeObserver||!window.PointerEvent||!window.CSS?.supports('scrollbar-width','none'))return;
  const desktop=window.matchMedia('(min-width: 951px) and (any-pointer: fine) and (forced-colors: none)');
  const root=document.documentElement;
  const rail=document.createElement('div');
  rail.className='page-rail';
  rail.tabIndex=0;
  rail.setAttribute('role','scrollbar');
  rail.setAttribute('aria-controls','app');
  rail.setAttribute('aria-label','Rolagem da página');
  rail.setAttribute('aria-orientation','vertical');
  rail.setAttribute('aria-valuemin','0');
  rail.setAttribute('aria-valuemax','100');
  const thumb=document.createElement('span');
  rail.append(thumb);
  let limit=0,travel=0,drag=null;
  function position(){
    const ratio=limit?Math.max(0,Math.min(1,window.scrollY/limit)):0;
    thumb.style.transform='translateY('+ratio*travel+'px)';
    rail.setAttribute('aria-valuenow',String(Math.round(ratio*100)));
  }
  function measure(){
    const height=root.clientHeight;
    limit=Math.max(0,root.scrollHeight-height);
    rail.hidden=!limit;
    const track=rail.clientHeight;
    const size=Math.min(track,Math.max(40,Math.round(track*height/(height+limit))));
    travel=track-size;
    thumb.style.height=size+'px';
    position();
  }
  function move(event){
    if(drag?.id!==event.pointerId||!travel)return;
    window.scrollTo(0,(event.clientY-drag.origin)*limit/travel);
  }
  rail.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary||!travel)return;
    const box=thumb.getBoundingClientRect();
    const grab=event.clientY>=box.top&&event.clientY<=box.bottom?event.clientY-box.top:box.height/2;
    drag={id:event.pointerId,origin:rail.getBoundingClientRect().top+grab};
    rail.setPointerCapture(event.pointerId);
    move(event);
  });
  rail.addEventListener('pointermove',move);
  rail.addEventListener('lostpointercapture',()=>{drag=null});
  rail.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    const page=root.clientHeight*.9;
    const delta={ArrowDown:40,ArrowUp:-40,PageDown:page,PageUp:-page,Home:-limit,End:limit}[event.key];
    if(delta==null)return;
    event.preventDefault();window.scrollBy(0,delta);
  });
  const observer=new ResizeObserver(measure);
  function enable(){
    root.classList.toggle('page-scroll',desktop.matches);
    if(desktop.matches){
      document.body.append(rail);
      observer.observe(document.body);observer.observe(root);
      window.addEventListener('resize',measure);
      window.addEventListener('scroll',position,{passive:true});
      measure();
    }else{
      observer.disconnect();rail.remove();drag=null;
      window.removeEventListener('resize',measure);
      window.removeEventListener('scroll',position);
    }
  }
  desktop.addEventListener('change',enable);enable();
}
