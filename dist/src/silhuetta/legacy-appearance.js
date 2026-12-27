/* Color preferences travel with the regular encrypted backup. */

const fields=[
 ['accent','Destaque'],['secondary','Cor secundária'],['background','Fundo do aplicativo'],
 ['surface','Cartões e formulários'],['navigation','Menus e barra inferior'],['border','Bordas'],
 ['chartPrimary','Primeira linha dos gráficos'],['chartSecondary','Segunda linha dos gráficos']
];
const defaults={accent:'#b9507f',secondary:'#8c75c5',background:'#fcfafd',surface:'#ffffff',navigation:'#ffffff',border:'#e9e2e9',chartPrimary:'#c77aa5',chartSecondary:'#8c75c5'};
const hex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const rgb=color=>color.slice(1).match(/../g).map(value=>parseInt(value,16));
function mix(a,b,weight){
 const other=rgb(b);
 return '#'+rgb(a).map((value,index)=>Math.round(value*(1-weight)+other[index]*weight).toString(16).padStart(2,'0')).join('');
}
function luminance(color){
 return rgb(color).map(value=>{value/=255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function textOn(background,preferred='#41384a'){
 if(contrast(background,preferred)>=4.5)return preferred;
 return contrast(background,'#ffffff')>contrast(background,'#17131b')?'#ffffff':'#17131b';
}
const palettes=[
 ['original','Silhuetta original',defaults],
 ...[
  ['teal','Turquesa','#067f79','#2563eb'],['blue','Azul vivo','#205bd7','#7c3aed'],
  ['purple','Violeta','#7532d5','#c026d3'],['wine','Rosa','#c52c78','#8b3fd3'],
  ['green','Verde','#15803d','#0d9488'],['ochre','Dourado','#99700a','#b45309'],
  ['coral','Coral','#cd3653','#e15528'],['cyan','Ciano','#087d99','#2563eb'],
  ['indigo','Índigo','#4f46e5','#9333ea'],['fuchsia','Fúcsia','#ad26bb','#db2777'],
  ['orange','Laranja','#b94d08','#c0265b'],['lime','Lima','#4d7c0f','#16875a'],
  ['slate','Grafite','#475569','#0f766e']
 ].map(([id,label,accent,secondary])=>[id,label,{...defaults,accent,secondary,background:mix(accent,'#ffffff',.97),border:mix(accent,'#ffffff',.83),chartPrimary:accent,chartSecondary:secondary}])
];
function clean(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const colors=Object.fromEntries(fields.map(([key])=>[key,hex(value[key])?value[key].toLowerCase():defaults[key]]));
 return fields.every(([key])=>colors[key]===defaults[key])?null:colors;
}
function selected(value){
 if(!value)return 'original';
 const colors=clean(value)||defaults;
 return palettes.find(([, ,palette])=>fields.every(([key])=>colors[key]===palette[key]))?.[0]||'custom';
}
function palette(id){return id==='original'?null:palettes.find(([key])=>key===id)?.[2];}

export const Appearance={defaults,fields,hex,clean,palette,updateControls:()=>{}};
