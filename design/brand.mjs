import {Resvg} from '@resvg/resvg-js';
import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync('design/'+p,'utf8'), save=(p,data)=>writeFileSync('design/brand/'+p,data);
export const tokens=JSON.parse(read('tokens.json')),mark=read('brand/mark.svg').trim();
const {ink}=tokens.mode.light,accent=tokens.accent.peach;
export const icon=mark.replace('<path', '<rect width="64" height="64" rx="15" fill="'+ink+'"/><path fill="'+accent+'" transform="translate(9.5 9) scale(.72)"');
save('icon.svg',icon);
save('reverse.svg',mark.replace(ink,tokens.mode.dark.ink));
for(const size of [180,512,1024])save('icon-'+size+'.png',new Resvg(icon,{fitTo:{mode:'width',value:size}}).render().asPng());
export const logo='<span class="brand">'+mark.replace(ink,'currentColor').replace('aria-label="Repline"','aria-hidden="true"')+'Repline</span>';
const wordmark=mark.replace('0 0 64 64','0 0 258 68').replace('</svg>','<text x="70" y="51" font-family="Arial" font-weight="bold" font-size="57" letter-spacing="-3">Repline</text></svg>');
const outlined=new Resvg(wordmark).toString();
save('lockup.svg',outlined);
save('lockup-light.svg',outlined.replaceAll(ink,tokens.mode.dark.ink));
const vars=o=>Object.entries(o).map(([k,v])=>'--'+k+':'+v+';').join('');
export const themeCSS=':root{'+vars(tokens.mode.light)+vars({accent,'on-accent':tokens.onAccent})+'color-scheme:light}'+
 ':root[data-mode="dark"]{'+vars(tokens.mode.dark)+'color-scheme:dark}'+Object.entries(tokens.accent).map(([k,v])=>':root[data-accent="'+k+'"]{--accent:'+v+'}').join('');
writeFileSync('design/tokens.css',themeCSS);
