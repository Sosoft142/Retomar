import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {bindDrag} from '../dist/src/drag.js';

test('alças preservam rolagem, arraste por mouse/toque e alternativa por teclado',async t=>{
  const dom=new JSDOM('<main id="root"><article data-drag-item="a" data-drag-label="Primeira"><p>Conteúdo</p><button data-drag-handle>Mover</button></article><article data-drag-item="b"><button data-drag-handle>Mover</button></article><article data-drag-item="c" data-drag-surface tabindex="0" data-drag-label="Card C"><p>Conteúdo livre</p><button data-action="edit">Editar</button></article><article data-drag-area="area-a" data-drag-label="Área A"><p>Conteúdo da área</p><button data-action="edit-area">Editar</button></article><article data-drag-area="area-b" data-drag-label="Área B"></article></main>'),w=dom.window;
  const originals=new Map(),scheduled=new Map(),frames=new Map();let timer=0,frameId=0;w.scrollBy=()=>{};
  for(const [key,value] of Object.entries({window:w,document:w.document,innerHeight:900,requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId;},cancelAnimationFrame:id=>frames.delete(id),setTimeout:(fn,ms)=>{scheduled.set(++timer,{fn,ms});return timer;},clearTimeout:id=>scheduled.delete(id)})){
    originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  }
  const root=w.document.querySelector('#root'),a=root.querySelector('[data-drag-item="a"]'),b=root.querySelector('[data-drag-item="b"]'),card=root.querySelector('[data-drag-item="c"]'),handle=a.querySelector('[data-drag-handle]'),areaA=root.querySelector('[data-drag-area="area-a"]'),areaB=root.querySelector('[data-drag-area="area-b"]'),drops=[],moves=[];
  b.getBoundingClientRect=()=>({top:200,height:100});areaB.getBoundingClientRect=()=>({top:200,height:100,left:0,width:300});w.document.elementFromPoint=()=>b;
  const pointer=(node,type,pointerType='mouse',x=10,y=10,extra={})=>{const e=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{button:0,pointerId:1,pointerType,clientX:x,clientY:y,...extra});node.dispatchEvent(e);return e;};
  const hold=()=>{const pending=[...scheduled.values()];scheduled.clear();assert.equal(pending.length,1);assert.equal(pending[0].ms,300);pending[0].fn();};
  try{
    bindDrag(root,{onDrop:data=>drops.push(data),onMove:data=>moves.push(data)});
    await t.test('movimentos sobre título/conteúdo não iniciam arraste nem cancelam gesto',()=>{
      const text=a.querySelector('p');pointer(text,'pointerdown','touch');const e=pointer(text,'pointermove','touch',10,260);pointer(text,'pointerup','touch',10,260);assert.equal(e.defaultPrevented,false);assert.equal(scheduled.size,0);assert.equal(drops.length,0);assert.equal(root.querySelector('.is-dragging'),null);
    });
    await t.test('mouse move a partir da alça e informa destino correto',()=>{
      pointer(handle,'pointerdown');pointer(root,'pointermove','mouse',20,260);assert.equal(a.classList.contains('is-dragging'),true);pointer(root,'pointerup','mouse',20,260);assert.deepEqual(drops.pop(),{type:'item',id:'a',target:{node:b,type:'item',id:'b',position:'after'}});assert.equal(w.document.querySelector('.drag-ghost'),null);
    });
    await t.test('barra recolhida aceita destino de subitem com mouse e toque, sem mover para si',()=>{
      const zone=w.document.createElement('div');zone.dataset.dropParent='b';zone.setAttribute('data-drop-collapsed','');zone.innerHTML='<button>2 subitens</button>';b.append(zone);
      w.document.elementFromPoint=()=>zone.firstElementChild;
      pointer(handle,'pointerdown');pointer(root,'pointermove','mouse',20,250);assert.ok(zone.classList.contains('drop-zone-active'));
      pointer(root,'pointerup','mouse',20,250);assert.deepEqual(drops.pop(),{type:'item',id:'a',target:{node:zone,type:'parent',id:'b',position:'inside'}});
      pointer(handle,'pointerdown','touch');hold();pointer(root,'pointermove','touch',20,250);pointer(root,'pointerup','touch',20,250);assert.equal(drops.pop().target.id,'b');
      zone.dataset.dropParent='a';pointer(handle,'pointerdown');pointer(root,'pointermove','mouse',20,250);assert.equal(zone.classList.contains('drop-zone-active'),false);pointer(root,'pointerup','mouse',20,250);assert.equal(drops.length,0);
      zone.remove();w.document.elementFromPoint=()=>b;
    });
    await t.test('card de tarefa inicia pelo corpo, preserva controles e aceita teclado',()=>{
      pointer(card.querySelector('p'),'pointerdown','mouse',10,500);pointer(root,'pointermove','mouse',20,260);assert.equal(card.classList.contains('is-dragging'),true);pointer(root,'pointerup','mouse',20,260);assert.equal(drops.pop().id,'c');
      pointer(card.querySelector('p'),'pointerdown','touch',10,500);hold();pointer(root,'pointermove','touch',20,260);pointer(root,'pointerup','touch',20,260);assert.equal(drops.pop().id,'c');
      pointer(card.querySelector('button'),'pointerdown','touch');assert.equal(scheduled.size,1);pointer(card.querySelector('button'),'pointerup','touch');card.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',altKey:true,bubbles:true,cancelable:true}));assert.deepEqual(moves.at(-1),{type:'item',id:'c',delta:1});
    });
    await t.test('arrastar com o mouse a partir de um botão da tarefa não exige uma alça',()=>{
      const button=card.querySelector('button');
      pointer(button,'pointerdown','mouse',10,500);pointer(button,'pointerup','mouse',10,500);
      assert.equal(drops.length,0);
      pointer(button,'pointerdown','mouse',10,500);pointer(root,'pointermove','mouse',20,260);
      assert.ok(card.classList.contains('is-dragging'));
      pointer(root,'pointerup','mouse',20,260);assert.equal(drops.pop().id,'c');
    });
    await t.test('card de área inicia arraste por mouse e toque no corpo, e preserva toque curto nos botões internos',()=>{
      w.document.elementFromPoint=()=>areaB;pointer(areaA.querySelector('p'),'pointerdown','mouse',10,500);pointer(root,'pointermove','mouse',20,260);assert.equal(areaA.classList.contains('is-dragging'),true);pointer(root,'pointerup','mouse',20,260);assert.deepEqual(drops.pop(),{type:'area',id:'area-a',target:{node:areaB,type:'area',id:'area-b',position:'before'}});
      pointer(areaA.querySelector('p'),'pointerdown','touch',10,500);hold();pointer(root,'pointermove','touch',20,260);pointer(root,'pointerup','touch',20,260);assert.deepEqual(drops.pop(),{type:'area',id:'area-a',target:{node:areaB,type:'area',id:'area-b',position:'before'}});
      pointer(areaA.querySelector('button'),'pointerdown','touch');assert.equal(scheduled.size,1);pointer(areaA.querySelector('button'),'pointerup','touch');assert.equal(drops.length,0);w.document.elementFromPoint=()=>b;
    });
    await t.test('deslocar o dedo antes da espera cancela a intenção de arrastar',()=>{
      pointer(handle,'pointerdown','touch');assert.equal(scheduled.size,1);pointer(root,'pointermove','touch',10,30);assert.equal(scheduled.size,0);pointer(root,'pointerup','touch');assert.equal(drops.length,0);assert.equal(w.document.querySelector('.drag-ghost'),null);
    });
    await t.test('pressão longa sobre botão do card também permite reordenar',()=>{
      const button=card.querySelector('button');
      pointer(button,'pointerdown','touch');hold();
      pointer(button,'pointermove','touch',20,220);pointer(button,'pointerup','touch');
      assert.equal(drops.pop().target.id,'b');
      const click=new w.MouseEvent('click',{bubbles:true,cancelable:true});
      button.dispatchEvent(click);assert.equal(click.defaultPrevented,true);
    });
    await t.test('somente o arraste ativo bloqueia a rolagem nativa por toque',()=>{
      const touchMove=()=>pointer(card,'touchmove','touch',20,220,{touches:[{}]}).defaultPrevented;
      const scroll=[];w.scrollBy=(x,y)=>scroll.push(y);
      pointer(card,'pointerdown','touch',20,30);
      assert.equal(touchMove(),false);
      hold();
      assert.deepEqual(scroll,[]);
      assert.equal(touchMove(),true);
      pointer(card,'pointermove','touch',20,220);
      pointer(card,'pointerup','touch',20,220);
      assert.equal(drops.pop().target.id,'b');
      assert.equal(touchMove(),false);
    });
    await t.test('segurar e arrastar por toque conclui uma vez e bloqueia clique acidental',()=>{
      pointer(handle,'pointerdown','touch');hold();const e=pointer(root,'pointermove','touch',20,220);assert.equal(e.defaultPrevented,true);pointer(root,'pointerup','touch',20,220);assert.equal(drops.length,1);assert.equal(drops.pop().target.position,'before');const click=new w.MouseEvent('click',{bubbles:true,cancelable:true});handle.dispatchEvent(click);assert.equal(click.defaultPrevented,true);
    });
    await t.test('setas oferecem alternativa e Escape/blur cancelam sem mover',()=>{
      handle.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));assert.deepEqual(moves.at(-1),{type:'item',id:'a',delta:1});
      for(const cancel of ['Escape','blur']){pointer(handle,'pointerdown','touch');hold();if(cancel==='Escape')handle.dispatchEvent(new w.KeyboardEvent('keydown',{key:cancel,bubbles:true}));else w.dispatchEvent(new w.Event('blur'));assert.equal(w.document.querySelector('.drag-ghost'),null);assert.equal(drops.length,0);}
    });
    await t.test('outro ponteiro não move ou encerra arraste; segundo dedo cancela',()=>{
      pointer(handle,'pointerdown','touch');hold();pointer(root,'pointermove','touch',20,220);
      pointer(root,'pointermove','touch',20,270,{pointerId:2});pointer(root,'pointerup','touch',20,270,{pointerId:2});assert.ok(w.document.querySelector('.drag-ghost'));
      pointer(root,'pointerdown','touch',20,270,{pointerId:2,isPrimary:false});assert.equal(w.document.querySelector('.drag-ghost'),null);pointer(root,'pointerup','touch',20,220);assert.equal(drops.length,0);assert.equal(frames.size,0);
    });
    await t.test('rolagem nas bordas atualiza destino e usa tempo decorrido entre quadros',()=>{
      const c=w.document.createElement('article');c.dataset.dragItem='c';root.append(c);c.getBoundingClientRect=()=>({top:800,height:100});let hit=b;const scroll=[];w.document.elementFromPoint=()=>hit;w.scrollBy=(x,y)=>scroll.push(y);
      pointer(handle,'pointerdown','mouse',20,500);pointer(root,'pointermove','mouse',20,880);assert.ok(b.classList.contains('drop-after'));hit=c;
      const step=stamp=>{const next=frames.entries().next().value;assert.ok(next);frames.delete(next[0]);next[1](stamp);};
      const stamp=performance.now()+100;step(stamp);step(stamp+10);assert.equal(scroll.at(-1),6);assert.equal(b.classList.contains('drop-after'),false);assert.ok(c.classList.contains('drop-after'));
      step(stamp+1010);assert.equal(scroll.at(-1),19.2);pointer(root,'pointerup','mouse',20,880);assert.equal(drops.pop().target.id,'c');assert.equal(frames.size,0);c.remove();
    });
  }finally{
    root._dragCleanup?.();dom.window.close();
    for(const [key,descriptor] of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
