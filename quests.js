const quests=[
 ['Strength','Strength','Dumbbell','Kettlebell','Barbell'],
 ['Agility','Cardio','Speed cone','Hurdle','Agility ladder'],
 ['Recovery','Recovery','Sleep mask','Foam roller','Massage gun'],
 ['Nutrition','Meal','Bento box','Shaker','Harvest plate'],
 ['Mobility','Mobility','Mat','Yoga blocks','Studio mat']
];
const goals=[1,4,9],loot=id=>quests[Math.floor(id/3)][2+id%3];
const categorySelect=()=>select('quest','Gear path',quests.map(q=>q[0]),quests[data.quest][0]);
function qualifies(day,i){
 const kind=quests[i][1];
 return !!day&&(kind==='Meal'?day.food.length>0:kind==='Recovery'?day.sleep!=null:day.workouts.some(w=>w.type===kind));
}
function credit(old){
 const i=data.quest,days=data.credits[i],was=days.length;
 data.credits=data.credits.map((dates,j)=>dates.filter(n=>qualifies(data.days[n],j)));
 for(const [n,d] of Object.entries(data.days)){
  if(qualifies(d,i)&&!qualifies(old.days[n],i)&&!data.credits[i].includes(n))data.credits[i].push(n);
 }
 const milestone=goals.indexOf(data.credits[i].length);
 return milestone>=0&&data.credits[i].length>was?quests[i][milestone+2]:'';
}
function equipped(i=data.quest){
 return goals.flatMap((g,j)=>data.credits[i].length>=g?[10+i*3+j]:[]);
}
function questStrip(){
 const i=data.quest,q=quests[i],n=data.credits[i].length,k=equipped().length;
 const text=k===3?'Collection complete':q[k+2]+' · '+n+' / '+goals[k]+' days';
 return '<div class="questStrip">'+btn('quests',I('trophy')+'<span>'+q[0]+' quest<small>'+text+'</small></span>','row')+tabs(['Crew','Gear'],data.display==='gear'?1:0,'display')+'</div>';
}
function collection(){
 const i=data.quest,q=quests[i],n=data.credits[i].length,k=equipped().length;
 const counted=data.credits[i].includes('0'),already=qualifies(get(0),i);
 const act=i===2?'checkin':i===3?'meal':'movement:'+q[1];
 return `<div class="between"><h2>${q[0]} quest</h2>${btn('choosePath','Change path','link')}</div>
 <p class="muted space">Log ${['strength workouts','cardio sessions','recovery check-ins','meals','mobility sessions'][i]} on separate days. Only your selected path earns gear.</p>
 <div class="gearGrid">${goals.map((g,j)=>gearButton(i,j)).join('')}</div>
 <div class="stack card"><h3>${k===3?'All three items earned':(goals[k]-n)+' more '+(goals[k]-n===1?'day':'days')+' for '+q[k+2]}</h3>
 ${track(n,goals[k]||9)}
 <small>${plural(n,'day')} logged · ${counted?'Today counted':already?'Already logged before switching. Start tomorrow.':'Today open'}</small>
 ${k===3?cta('choosePath','Choose another path','arrow-right'):!already?cta('task:'+act,'Log '+q[1].toLowerCase(),'plus'):''}
 ${cta('showGear','See gear on Today','house','soft fill')}</div>
 ${block('Collection')}<div class="card lines">${quests.map(([name],j)=>row('inspect:'+j,name,equipped(j).length+' of 3 earned',glyph(['dumbbell','activity','moon','apple','sprout'][j]))).join('')}</div>`;
}
function gearButton(i,j){
 const earned=data.credits[i].length>=goals[j],id=3*i+j;
 return btn('item:'+id,modelPic(id+10)+'<b>'+loot(id)+'</b><small>'+(earned?'Earned':I('lock-keyhole')+' '+plural(goals[j],'day'))+'</small>',earned?'':'locked');
}
function choosePath(){
 show('Gear path',form('path',categorySelect()+'<p>Select one path to earn gear. Progress on other paths is saved. Earlier entries won’t unlock new items when you switch.</p><small>Your level, weekly focus and crew are separate.</small>','Save path'));
}
function inspectPath(i){
 show(quests[i][0],'<div class="gearGrid">'+goals.map((_,j)=>gearButton(i,j)).join('')+'</div>'+cta('choosePath','Change path','arrow-right'));
}
function viewItem(id){
 const i=Math.floor(id/3),j=id%3,n=data.credits[i].length;
 show(loot(id),'<div class="stack">'+(n>=goals[j]?'<div class="solo">'+sculpture('',[10+id])+'</div><h3>Earned · '+quests[i][0]+'</h3>':'<h3>'+quests[i][0]+' · Locked</h3>'+track(n,goals[j])+'<p>'+n+' / '+goals[j]+' days logged. Earn this item by logging '+quests[i][1].toLowerCase()+' entries on separate days with this path selected.</p>')+cta('inspect:'+i,'Back to collection','arrow-left','soft fill')+'</div>');
}
