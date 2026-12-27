/* Color preferences travel with the regular encrypted backup. */

const fields=[
 ['accent','Destaque'],['secondary','Cor secundária'],['background','Fundo do aplicativo'],
 ['surface','Cartões e formulários'],['navigation','Menus e barra inferior'],['border','Bordas'],
 ['chartPrimary','Primeira linha dos gráficos'],['chartSecondary','Segunda linha dos gráficos']
];
const defaults={accent:'#b9507f',secondary:'#8c75c5',background:'#fcfafd',surface:'#ffffff',navigation:'#ffffff',border:'#e9e2e9',chartPrimary:'#c77aa5',chartSecondary:'#8c75c5'};
const hex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
function clean(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const colors=Object.fromEntries(fields.map(([key])=>[key,hex(value[key])?value[key].toLowerCase():defaults[key]]));
 return fields.every(([key])=>colors[key]===defaults[key])?null:colors;
}
export const Appearance={defaults,fields,hex,clean};
