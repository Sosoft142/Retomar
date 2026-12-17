// Cards de tarefa e área podem ser arrastados pelo corpo; os controles internos continuam clicáveis.
export function bindDrag(root,{onDrop,onMove,onAnnounce=()=>{}}){
  root._dragCleanup?.();let candidate=null,active=null,timer,frame,ghost,highlight,suppressUntil=0;
  const clearHighlight=()=>{highlight?.classList.remove('drop-before','drop-after','drop-zone-active');highlight=null};
  function cleanup(){clearTimeout(timer);cancelAnimationFrame(frame);clearHighlight();active?.source.classList.remove('is-dragging');ghost?.remove();ghost=null;candidate=null;active=null;document.documentElement.classList.remove('drag-active')}
  function destination(x,y){const el=document.elementFromPoint(x,y);if(!el)return null;
    if(active.type==='area'){const target=el.closest('[data-drag-area]');if(!target||target.dataset.dragArea===active.id)return null;const rect=target.getBoundingClientRect();const pos=y>rect.top+rect.height*.8?'after':y<rect.top+rect.height*.2?'before':x>rect.left+rect.width/2?'after':'before';return {node:target,type:'area',id:target.dataset.dragArea,position:pos}}
    const tab=el.closest('[data-drag-area]');if(tab)return {node:tab,type:'area',id:tab.dataset.dragArea,position:'inside'};
    let target=el.closest('[data-drag-item]');const parentZone=el.closest('[data-drop-parent]');
    if(parentZone&&(!target||!target.dataset.parentId)){if(parentZone.dataset.dropParent===active.id)return null;return {node:parentZone,type:'parent',id:parentZone.dataset.dropParent,position:'inside'}}
    if(target?.dataset.parentId&&!active.parentId)target=target.closest('[data-root-item]')||target;
    if(target&&target.dataset.dragItem!==active.id){const r=target.getBoundingClientRect();return {node:target,type:'item',id:target.dataset.dragItem,position:y>r.top+r.height/2?'after':'before'}}
    const zone=el.closest('[data-drop-priority],[data-drop-area]');if(zone)return {node:zone,type:zone.dataset.dropPriority?'priority':'area',id:zone.dataset.dropPriority||zone.dataset.dropArea,position:'inside'};return null;
  }
  function setTarget(next){const previous=active.target;active.target=next;if(previous?.node===next?.node&&previous?.position===next?.position)return;clearHighlight();if(next){highlight=next.node;highlight.classList.add(next.position==='inside'?'drop-zone-active':'drop-'+next.position)}}
  function track(stamp=performance.now()){if(!active)return;const margin=75,direction=active.y<margin?-1:active.y>innerHeight-margin?1:0,elapsed=Math.min(32,Math.max(0,stamp-(active.lastFrame??stamp-16)));active.lastFrame=stamp;if(direction && active.moved){window.scrollBy(0,direction*elapsed*.6);setTarget(destination(active.x,active.y))}frame=requestAnimationFrame(track)}
  function createPreview(){
    const source=active.source;
    if(active.type!=='item'||!source.matches('[data-drag-surface]')){
      const label=document.createElement('div');
      label.className='drag-ghost';label.textContent=active.label;
      document.body.append(label);return label;
    }
    const rect=source.getBoundingClientRect(),copy=source.cloneNode(true);
    copy.classList.remove('is-dragging');copy.classList.add('card-preview');
    copy.removeAttribute('id');copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    copy.inert=true;copy.setAttribute('aria-hidden','true');
    copy.style.width=rect.width+'px';
    copy.style.marginLeft=(rect.left-active.x)+'px';copy.style.marginTop=(rect.top-active.y)+'px';
    // Keep the original grid and typography selectors while painting above the list.
    if(copy.showPopover)copy.setAttribute('popover','manual');
    source.after(copy);copy.showPopover?.();
    return copy;
  }
  function begin(){if(!candidate)return;active=candidate;candidate=null;active.source.classList.add('is-dragging');document.documentElement.classList.add('drag-active');ghost=createPreview();ghost.style.left=active.x+'px';ghost.style.top=active.y+'px';onAnnounce('Movendo '+active.label);try{active.handle.setPointerCapture(active.pointerId)}catch{}track()}
  function down(e){if(e.isPrimary===false){cleanup();return}if(e.button!==0)return;const handle=e.target.closest('[data-drag-handle]');const area=e.target.closest('[data-drag-area]');const surface=e.target.closest('[data-drag-surface]');const interactive=e.target.closest('button,a,input,textarea,select,summary,[contenteditable="true"]');
    // A click edits the field. Only movement past the mouse threshold lifts the task.
    const holdButton=interactive?.matches('button')&&(e.pointerType==='touch'||(e.pointerType==='mouse'&&surface?.hasAttribute('data-drag-item')));
    const source=handle?.closest('[data-drag-item],[data-drag-area]')||(interactive&&!holdButton?null:area||surface);if(!source||!root.contains(source))return;cleanup();candidate={handle:handle||source,source,pointerId:e.pointerId,pointerType:e.pointerType,type:source.dataset.dragArea?'area':'item',id:source.dataset.dragArea||source.dataset.dragItem,parentId:source.dataset.parentId||'',label:source.dataset.dragLabel||handle?.getAttribute('aria-label')||'Item',x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};if(e.pointerType!=='mouse')timer=setTimeout(begin,300)}
  function move(e){if(candidate&&candidate.pointerId!==e.pointerId)return;if(candidate){const distance=Math.hypot(e.clientX-candidate.startX,e.clientY-candidate.startY);if(candidate.pointerType==='mouse'&&distance>4)begin();else if(distance>12){cleanup();return}}if(!active||active.pointerId!==e.pointerId)return;e.preventDefault();active.moved ||= e.clientX!==active.startX || e.clientY!==active.startY;active.x=e.clientX;active.y=e.clientY;ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';setTarget(destination(e.clientX,e.clientY))}
  // Pointer capture keeps events on the card, but Chrome still pans unless touchmove is canceled.
  function touchMove(event){
    if(active?.pointerType==='touch' && event.touches.length===1 && event.cancelable)event.preventDefault();
  }
  root.addEventListener('touchmove',touchMove,{passive:false});
  function up(e){if((active||candidate)&&e.pointerId!==(active||candidate).pointerId)return;if(!active){cleanup();return}const data={type:active.type,id:active.id,target:active.target};suppressUntil=Date.now()+500;cleanup();if(data.target)onDrop(data);else onAnnounce('Movimento cancelado.')}
  function click(e){if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}}
  function key(e){const handle=e.target.closest('[data-drag-handle]');const surface=e.altKey?e.target.closest('[data-drag-surface],[data-drag-area]'):null;const target=handle||surface;if(!target)return;if((e.altKey||handle?.matches('button'))&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const source=target.closest('[data-drag-item],[data-drag-area]');onMove({type:source.dataset.dragArea?'area':'item',id:source.dataset.dragArea||source.dataset.dragItem,delta:['ArrowUp','ArrowLeft'].includes(e.key)?-1:1})}else if(e.key==='Escape')cleanup()}
  const context=e=>{if(active||candidate||e.target.closest('[data-drag-handle]')||(e.target.closest('[data-drag-area],[data-drag-surface]')&&!e.target.closest('button,a,input,textarea,select,summary,[contenteditable="true"]')))e.preventDefault()};
  root.addEventListener('contextmenu',context);root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move);root.addEventListener('pointerup',up);root.addEventListener('pointercancel',cleanup);root.addEventListener('click',click,true);root.addEventListener('keydown',key);window.addEventListener('blur',cleanup);
  root._dragCleanup=()=>{cleanup();root.removeEventListener('touchmove',touchMove);root.removeEventListener('contextmenu',context);root.removeEventListener('pointerdown',down);root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',up);root.removeEventListener('pointercancel',cleanup);root.removeEventListener('click',click,true);root.removeEventListener('keydown',key);window.removeEventListener('blur',cleanup)};
}
