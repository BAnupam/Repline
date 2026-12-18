const tier=14;
function score(journal=data){
 const xp=journal.archiveXP+Object.values(journal.days).reduce((s,d)=>s+count(d),0);
 return {xp,level:1+Math.floor(xp/tier),earned:xp%tier};
}
const illustration=i=>'<span class="original" aria-hidden="true" style="--frame:'+i*20+'%"></span>';
const modelPic=i=>i<6?'<span class="pic model printed">'+illustration(i)+'</span>':'<span class="pic model"><img alt="" src="'+art['p'+i]+'"></span>';
function sculpture(label,cast){
 const digits=[...label].map(i=>'<img alt="" src="'+art[i]+'">').join('');
 const team=cast.filter(i=>i<6),items=cast.filter(i=>i>=10);
 if(!label&&team.length)return '<div class="portrait" role="img" aria-label="'+paths[team[0]][0]+'">'+illustration(team[0])+'</div>';
 const lineup=team.map((id,j)=>{
   const offset=j-(team.length-1)/2;
   const depth=Math.abs(offset);
   return '<span class="companion" style="--offset:'+offset+';--depth:'+depth+';--scale:'+([1,.99,.95,1,.94,.93][id])+'">'+illustration(id)+'</span>';
 }).join('');
 const people=items.map(i=>'<img alt="" src="'+art['p'+i]+'">').join('');
 return `<div class="sculpture" role="img" aria-label="${label?'Level '+label+' · ':''}${cast.map(i=>i>=10?loot(i-10):paths[i][0]).join(', ')}">
 <div class="still"><div class="digits">${digits}</div><div class="lineup">${people}</div></div>
 <canvas data-number="${label}" data-cast="${items.join(',')}"></canvas><div class="companions" style="--total:${team.length}">${lineup}</div></div>`;
}
function levelPanel(full){
 const {level,earned}=score(),team=roster(),ids=[1,3,4,5,2,0].filter(i=>team[i].live);
 const title=data.paused?'Roster paused':ids.length?ids.length+' active':'View roster';
 const meter=range(tier).map(i=>'<i class="'+(i<earned?'got':'')+'"></i>').join('');
 return (full?'<div class="levelStage">'+sculpture(String(level),data.display==='gear'?equipped():ids)+'</div>':'')+
 `<div class="levelPanel">
 <div class="between">${btn('level',I('zap')+'Level '+level+I('circle-help'),'rank row','Level '+level+' details')}${btn(data.display==='gear'?'quests':'roster',(data.display==='gear'?(equipped().length?equipped().length+' earned':'Start quest'):title)+I('arrow-up-right'),'squad row')}</div>
 ${btn('level','<span class="segments">'+meter+'</span><small class="between"><strong>'+earned+' / '+tier+' XP</strong><span>'+(tier-earned)+' XP to level '+(level+1)+'</span></small>','fill')}
 </div>`+(full&&data.display==='gear'?questStrip():'');
}
function levelDetails(){
 const {level,xp,earned}=score(),d=get(0);
 const tasks=[['movement','Log a workout','dumbbell',d.workouts.length],['meal','Log a meal','utensils',d.food.length],['checkin','Check in on recovery','moon',d.sleep!=null]];
 show('Level '+level,`<div class="stack"><h2>${tier-earned} XP to level ${level+1}</h2>${track(earned,tier)}
 <small>${fmt(xp)} total XP${data.archiveXP?' including '+data.archiveXP+' from earlier sample history':''}</small>
 <p>Earn 1 XP per area each day. Every ${tier} XP raises your level. Personal targets and roster status have no effect on XP.</p>
 <h3>Today · ${count(d)} of 3 XP</h3><div class="card lines">${tasks.map(([a,title,icon,done])=>row('task:'+a,title,done?'1 XP earned':'+1 XP',glyph(icon),I(done?'circle-check':'plus'))).join('')}</div>
 <small>Only the first entry in each area counts. Removing the last entry for that day also removes its XP.</small>${cta('roster','View roster','arrow-right','soft fill')}</div>`);
}
function fitLevel(){
 const wrap=main.querySelector('.levelStage');
 if(!wrap)return;
 const top=wrap.getBoundingClientRect().top-main.getBoundingClientRect().top;
 const full=Math.min(590,Math.max(285,main.clientHeight-(main.clientHeight<690?294:321)-Math.max(0,parseFloat(getComputedStyle(main).paddingTop)-25)));
 wrap.style.height=full+'px';
 wrap.firstElementChild.style.height=Math.round(Math.max(Math.min(full,wrap.clientWidth*.78),full+Math.min(0,top)))+'px';
}
main.addEventListener('scroll',fitLevel,{passive:true});
new ResizeObserver(fitLevel).observe(main);
