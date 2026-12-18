import {themeCSS,tokens,logo,icon} from './design/brand.mjs';
await import('./studio/build.mjs');
import {readFileSync as read,writeFileSync as write} from 'node:fs';
const text=p=>read(p,'utf8'), uri=(p,m='image/png')=>'data:'+m+';base64,'+read(p).toString('base64');
const lib='node_modules/lucide-static', font='node_modules/@fontsource-variable/dm-sans';
const names='house dumbbell plus apple chart-no-axes-column calendar-days chevron-down chevron-left chevron-right arrow-up-right arrow-right clock-3 play flame moon droplet check x settings-2 bell circle-help utensils pencil trash-2 search more-horizontal timer pause rotate-ccw trophy sprout activity heart-pulse camera scan-line sparkles sun minus glass-water arrow-left history bookmark star user target circle-check calendar-range bike biceps-flexed scale trending-up info book-open clipboard-list repeat list-filter sliders-horizontal download upload cloud cloud-off lock-keyhole coffee salad beef sandwich hand-heart message-circle send alarm-clock circle-plus refresh-cw ellipsis circle-dot calendar-check-2 flag zap waves bed moon-star chevrons-up-down circle-play chart-spline image chevron-up alarm-clock-check award layers-3'.split(' ');
const icons={};
for(const name of names){
  try{icons[name]=text(lib+'/icons/'+name+'.svg').slice(text(lib+'/icons/'+name+'.svg').indexOf('<svg'))}catch{console.log(name)}
}
const css=themeCSS+text('ui.css').replace('CASTURL',uri('design/original.png')).replace('FONTURL',uri(font+'/files/dm-sans-latin-wght-normal.woff2','font/woff2'));
const appearanceCSS=text('design/appearance.css');
const common='const icons='+JSON.stringify(icons)+',tokens='+JSON.stringify(tokens)+',logo='+JSON.stringify(logo)+';\n'+text('design/appearance.js')+'\n';
const art=Object.fromEntries(Array.from({length:25},(_,i)=>{const key=i<10?i:'p'+i;return [key,uri('assets/studio/'+key+'.png')]}));
const script=common+JSON.parse(text('studio/scene.json')).source+';\nconst art='+JSON.stringify(art)+';\n'+text('ui.js').replace('// LEVEL_MODULE',()=>text('level.js')+'\n'+text('quests.js'));
new Function(script);
write('index.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f7f8f5"><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}"><link rel="apple-touch-icon" href="${uri('design/brand/icon-180.png')}"><title>Repline — Daily journal</title><style>${css}${appearanceCSS}</style></head><body>
<div id="app"><main id="screen"></main><nav aria-label="Main" id="dock"></nav><dialog id="sheet"></dialog><div id="notice" role="status"></div></div>
<script>(()=>{
${script}
})();</script><!--${text(font+'/LICENSE')}\n${text(lib+'/LICENSE')}--></body></html>`);


write('design/index.html',text('design/guide.html').replace('STYLES',()=>css.replace(/background:url\(data:image\/png;base64,[^)]+\)/,'background:none')+appearanceCSS).replace('BRAND',()=>logo).replace('COMMON',()=>common).replace('METER','').replace('</html>','<!--'+text(font+'/LICENSE')+'\n'+text(lib+'/LICENSE')+'--></html>'));
