import {startSilhuetta} from './silhuetta/engine.js';
import {shell} from './silhuetta/shell.js';
import {Appearance} from './silhuetta/legacy-appearance.js';
import {createSuite} from './silhuetta/suite.js';

// Isolated DOM component, not an iframe. The Retomar document owns the appearance,
// navigation, installation and animated background. Keep the Silhuetta schema unchanged.
export function createSilhuettaUI({icon,onHome,onNavigate=()=>{},onBack=()=>false,onAppearance=()=>{},motion=()=>true}={}){
  let host,shadow,engine,active=false,pendingRoute,ready=false,syncStatus;
  const syncButton=()=>document.querySelector('.header-tools [data-action="silhuetta-sync"]');
  function refreshSyncButton(status=syncStatus){
    syncStatus=status;if(!active||!status)return;
    const button=syncButton();if(!button)return;
    button.dataset.syncState=status.kind;
    button.setAttribute('aria-label',status.label);
    button.setAttribute('aria-busy',String(status.kind==='syncing'));
  }
  function createNavigation({captureScreen,normalizeScreen,applyRoute,mayLeave}){
    let current,applying=false,parentRoute=null,settingsParent=null;
    const point=()=>({x:0,y:Math.max(0,window.scrollY||0)});
    const update=()=>{if(current&&!applying)current={...current,screen:normalizeScreen(captureScreen()),scroll:point()}};
    function show(route,options={}){
      applying=true;current=route;
      try{applyRoute(route,options)}finally{applying=false}
      update();
    }
    function navigate(screen,{layer=null,replace=false,guard=true}={}){
      update();const next={screen:normalizeScreen(screen),layer,scroll:layer?point():{x:0,y:0}};
      if(guard&&!mayLeave(current,next))return;
      if(current.layer===layer&&JSON.stringify(current.screen)===JSON.stringify(next.screen)){update();return}
      if(screen.view==='settings'&&current.screen.view!=='settings'){
        settingsParent=structuredClone(current);
        next.scroll=point();
      }
      if(layer&&!current.layer)parentRoute=structuredClone(current);
      show(next,{navigating:true});if(ready)onNavigate({replace});
    }
    function close({skipGuard=false,after=null,previewRoute=null}={}){
      if(!current?.layer){after?.();return}
      const target=previewRoute||parentRoute||{...current,layer:null};
      if(!skipGuard&&!mayLeave(current,target))return;
      const consume=!!parentRoute;parentRoute=null;show({...target,layer:null});
      if(ready&&consume&&onBack(after))return;
      if(ready)onNavigate({replace:true});after?.();
    }
    return {
      closeSettings(leaving=false){
        const previous=settingsParent;settingsParent=null;
        show(previous||{screen:normalizeScreen({view:'dashboard'}),scroll:{x:0,y:0},layer:null});
        if(ready&&!leaving&&(!previous||!onBack()))onNavigate({replace:true});
      },
      start(){current={screen:normalizeScreen(captureScreen()),layer:null,scroll:{x:0,y:0}};show(current,{initial:true})},
      remember:update,navigate,open:(layer,screen=captureScreen())=>navigate(screen,{layer}),close,
      capture(){update();return structuredClone(current)},
      canRestore(route){return !route?.screen||mayLeave(current,{screen:normalizeScreen(route.screen),layer:route.layer||null})},
      clearLayer(){if(current)current={...current,layer:null}},
      restore(route){if(!route?.screen)return;parentRoute=null;const next={screen:normalizeScreen(route.screen),layer:['sync','editor','goals','calendar'].includes(route.layer)?route.layer:null,scroll:{x:0,y:Number(route.scroll?.y)||0}};if(JSON.stringify(current)!==JSON.stringify(next))show(next,{traversing:true});},
      get layer(){return current?.layer},get applying(){return applying},get moving(){return false}
    };
  }
  // Shadow DOM stylesheets can load again whenever the host is reattached.
  function attachStyled(container){
    const links=[...shadow.querySelectorAll('link[rel="stylesheet"]')];
    const notice=document.createElement('div');
    notice.setAttribute('role','status');
    notice.textContent='Carregando Silhuetta…';
    host.style.display='none';
    // An error response can still create an empty or inaccessible sheet.
    function loaded(link){
      try{return Boolean(link.sheet?.cssRules.length)}catch{return false}
    }
    function reveal(){
      if(!active||host.parentNode!==container||!links.every(loaded))return;
      notice.remove();
      host.style.removeProperty('display');
    }
    function failed(){
      if(!active||host.parentNode!==container)return;
      const retry=document.createElement('button');
      retry.type='button';
      retry.className='btn secondary';
      retry.textContent='Tentar carregar o Silhuetta novamente';
      retry.onclick=()=>{
        host.remove();
        for(const link of links)if(!loaded(link))link.replaceWith(link.cloneNode());
        attachStyled(container);
      };
      notice.replaceChildren(retry);
    }
    for(const link of links){
      link.onload=()=>loaded(link)?reveal():failed();
      link.onerror=failed;
    }
    container.replaceChildren(notice,host);
    reveal();
  }
  function initialize(){
    host=document.createElement('section');host.className='retomar-silhuetta';host.setAttribute('aria-label','Silhuetta');
    shadow=host.attachShadow({mode:'open'});
    const url=new URL('../silhuetta/',import.meta.url);
    shadow.innerHTML='<link rel="stylesheet" href="'+new URL('layout.css',url).href+'"><link rel="stylesheet" href="'+new URL('retomar.css',url).href+'">'+shell;
    const surface=shadow.querySelector('.silh-surface');
    const gear=shadow.querySelector('.silh-icon');
    if(icon)gear.innerHTML=icon('gear');
    gear.setAttribute('aria-haspopup','dialog');
    const localDocument={
      querySelector:selector=>shadow.querySelector(selector),
      querySelectorAll:selector=>shadow.querySelectorAll(selector),
      getElementById:id=>shadow.getElementById(id),
      createElement:(...args)=>document.createElement(...args),
      addEventListener(type,listener,opts){(type==='visibilitychange'?document:shadow).addEventListener(type,listener,opts)},
      body:surface,documentElement:surface,
      get activeElement(){return shadow.activeElement||surface},
      get hidden(){return document.hidden||!active},
      get readyState(){return 'complete'},
      get title(){return document.title},
      set title(_){}
    };
    // Native events retain browser capabilities, while scroll changes are limited to the active guide.
    const localWindow=new Proxy(window,{get(target,prop){
      if(prop==='scrollTo')return (...args)=>{if(active)window.scrollTo(...args)};
      const value=Reflect.get(target,prop,target);
      return typeof value==='function'?value.bind(target):value;
    }});
    const RetomarSuite=createSuite(localDocument,localWindow);
    engine=startSilhuetta({icon,onHome,onModal:open=>host.toggleAttribute('data-modal',open),document:localDocument,window:localWindow,RetomarSuite,Appearance,createSilhuetaNavigation:createNavigation,isActive:()=>active,motion,onAppearance,onSyncStatus:refreshSyncButton,onSyncClose:()=>syncButton()?.focus({preventScroll:true})});
    ready=true;
  }
  return {
    mount(container){if(!container)return;active=true;if(!host)initialize();attachStyled(container);
      if(pendingRoute){engine.restore(pendingRoute);pendingRoute=null;}engine.reactivate();refreshSyncButton();},
    unmount(){active=false;if(host?.isConnected)host.remove()},
    openSync(){if(active&&engine)engine.openSync()},
    startMeasurement(){if(active&&engine)engine.startMeasurement()},
    canLeave(){if(!active||!engine)return true;if(!engine.canLeave())return false;engine.discardDrafts();return true},
    canRestore(route){return !engine||engine.canRestore(route)},
    modalOpen(){return !!(active&&engine?.modalOpen())},
    capture(){return engine?.capture()||pendingRoute||null},
    restore(route){if(active&&engine)engine.restore(route);else pendingRoute=route;},
    get active(){return active},
  };
}
