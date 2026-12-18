const root=document.documentElement;
function preference(key){
 try{return localStorage.getItem(key)}catch{return null}
}
function setTheme(mode,accent){
 root.dataset.mode=Object.hasOwn(tokens.mode,mode)?mode:tokens.defaults.mode;
 root.dataset.accent=Object.hasOwn(tokens.accent,accent)?accent:tokens.defaults.accent;
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',tokens.mode[root.dataset.mode].bg);
 document.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(root.dataset[b.dataset.choice]===b.value)));
}
const capitalize=s=>s[0].toUpperCase()+s.slice(1);
function appearance(){
 const choice=(k,id,body)=>'<button type="button" data-choice="'+k+'" value="'+id+'" aria-pressed="'+(root.dataset[k]===id)+'">'+body+capitalize(id)+'</button>';
 return '<div class="appearance"><div class="modeSelect" role="group" aria-label="Theme">'+['light','dark'].map(k=>choice('mode',k,I(k==='light'?'sun':'moon'))).join('')+'</div><h3>Accent colour</h3><div class="swatches" role="group" aria-label="Accent colour">'+Object.entries(tokens.accent).map(([k,v])=>choice('accent',k,'<span style="background:'+v+'">'+I('check')+'</span>')).join('')+'</div><small role="status">Saved on this device.</small></div>';
}
setTheme(preference('og-theme'),preference('og-accent'));
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-choice]');
 if(!b)return;
 const mode=b.dataset.choice==='mode';
 setTheme(mode?b.value:root.dataset.mode,mode?root.dataset.accent:b.value);
 try{localStorage.setItem(mode?'og-theme':'og-accent',b.value)}catch{b.closest('.appearance').querySelector('small').textContent='Storage unavailable. Changes last until refresh.'}
});
window.addEventListener('storage',e=>{if(['og-theme','og-accent',null].includes(e.key))setTheme(preference('og-theme'),preference('og-accent'))});
