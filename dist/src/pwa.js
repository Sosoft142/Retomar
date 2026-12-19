// O navegador oferece a instalação; aceitar o convite não confirma o WebAPK.
export function createInstallation({target=window,onChange=()=>{}}={}){
  const display=target.matchMedia('(display-mode: standalone)');
  let deferred=null,phase='waiting',epoch=0;
  const standalone=()=>display.matches||target.navigator.standalone===true;
  const messages={
    waiting:'Instale pelo menu do navegador. Consulte as instruções abaixo.',
    ready:'Instale para acessar diretamente pelo seu dispositivo.',
    prompting:'Confirme ou cancele a instalação na janela do navegador.',
    requested:'Instalação solicitada. Aguarde o ícone aparecer na lista de aplicativos.',
    dismissed:'Instalação cancelada. Você pode consultar as instruções ou tentar novamente quando o navegador permitir.',
    error:'Não foi possível iniciar a instalação. Consulte as instruções ou tente novamente.'
  };
  function snapshot(){const hidden=standalone(),enabled=!hidden&&phase==='ready'&&!!deferred;return {hidden,phase,label:hidden?'Aplicativo instalado':phase==='prompting'?'Aguardando confirmação…':enabled?'Instalar aplicativo':'Como instalar',message:hidden?'Você está usando o aplicativo instalado.':messages[phase],enabled,guide:!hidden&&!enabled&&phase!=='prompting'};}
  const notify=()=>onChange(snapshot());
  function offered(event){event.preventDefault();epoch++;deferred=event;phase='ready';notify();}
  function requested(){epoch++;deferred=null;phase='requested';notify();}
  function modeChanged(){epoch++;deferred=null;phase='waiting';notify();}
  target.addEventListener('beforeinstallprompt',offered);
  target.addEventListener('appinstalled',requested);
  if(display.addEventListener)display.addEventListener('change',modeChanged);else display.addListener?.(modeChanged);
  return {snapshot,async install(){
    if(!snapshot().enabled)return;
    const prompt=deferred,attempt=++epoch;deferred=null;phase='prompting';notify();
    try{await prompt.prompt();const choice=await prompt.userChoice;if(attempt===epoch&&phase==='prompting')phase=choice.outcome==='accepted'?'requested':'dismissed';}
    catch{if(attempt===epoch&&phase==='prompting')phase='error';}
    if(attempt===epoch)notify();
  },dispose(){epoch++;deferred=null;target.removeEventListener('beforeinstallprompt',offered);target.removeEventListener('appinstalled',requested);if(display.removeEventListener)display.removeEventListener('change',modeChanged);else display.removeListener?.(modeChanged);}};
}

export function installationGuide(navigator){
  const ua=navigator.userAgent||'',ios=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios)return '<strong>iPhone ou iPad</strong><ol><li>Abra esta página no Safari.</li><li>Toque em Compartilhar.</li><li>Escolha Adicionar à Tela de Início e confirme.</li></ol>';
  if(/Android/i.test(ua))return '<strong>Android</strong><ol><li>Abra esta página no navegador do aparelho, como o Chrome.</li><li>No menu de três pontos, escolha Instalar app ou Adicionar à tela inicial.</li><li>Confirme a instalação.</li></ol>';
  return '<strong>Computador</strong><ol><li>Abra a página em um navegador compatível, como Chrome ou Edge.</li><li>Procure o ícone de instalação na barra de endereço ou a opção de instalar no menu do navegador.</li><li>Confirme a instalação.</li></ol>';
}
