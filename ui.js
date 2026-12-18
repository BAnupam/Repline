
'use strict';
const $=s=>document.querySelector(s), main=$('#screen'), dock=$('#dock'), sheet=$('#sheet');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=n=>icons[n]||'', pic=(i,c='')=>'<span aria-hidden="true" class="pic '+c+'">'+(i?I(({4:'dumbbell',5:'biceps-flexed',6:'activity'})[i]||'utensils'):esc(data.name.trim().slice(0,1).toUpperCase()))+'</span>';
// Brand supplied by the build.
const btn=(a,html,c='',label='')=>`<button type="button" data-do="${a}" class="${c}" ${label?'aria-label="'+esc(label)+'"':''}>${html}</button>`;
const circle=(a,i,label,extra='')=>btn(a,I(i),'circle '+extra,label);
const cta=(a,text,i,c='primary fill')=>btn(a,(i?I(i):'')+esc(text),c);
const block=(text,action='',link='')=>`<div class="section"><h2>${text}</h2>${action?btn(action,link,'link'):''}</div>`;
const fmt=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:1});
const range=n=>Array.from({length:n},(_,i)=>i);
const track=(n,t,color='var(--ink)')=>`<div class="track"><i style="width:${Math.max(0,Math.min(100,n/t*100))}%;background:${color}"></i></div>`;
const field=(name,title,value='',type='text',opts='')=>`<label>${title}<input type="${type}" name="${name}" value="${esc(value)}" ${opts}></label>`;
const number=(key,label,v,max=9999,min=0,step='.1')=>field(key,label,v,'number',`inputmode="decimal" min="${min}" step="${step}" max="${max}" required`);
const select=(key,title,items,value)=>`<label>${title}<select name="${key}">${items.map(v=>`<option ${v===value?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const form=(key,body,action)=>`<form data-save="${key}" class="stack">${body}<button class="primary fill">${action}</button></form>`;
const row=(action,title,sub,art='',end=I('chevron-right'))=>btn(action,`${art}<span class="flex"><h3>${esc(title)}</h3>${sub?'<small>'+esc(sub)+'</small>':''}</span>${end}`,'line');
const glyph=n=>'<span class="glyph">'+I(n)+'</span>';
const sections=[['today','house','Today'],['train','dumbbell','Train'],['quick','plus','Log'],['fuel','apple','Fuel'],['progress','chart-no-axes-column','Progress']];
const base=new Date();base.setHours(12,0,0,0);
const date=n=>{const d=new Date(base);d.setDate(d.getDate()+n);return d};
const short=(n,ops={day:'numeric',month:'short'})=>date(n).toLocaleDateString('en-GB',ops);
const dayName=n=>n===0?'Today':n===-1?'Yesterday':short(n,{weekday:'long'});
const dict=['Dumbbell row','Bench press','Shoulder press','Lat pulldown','Biceps curl','Triceps extension','Squat','Deadlift','Lunge','Leg press','Calf raise','Push-up','Pull-up','Hip thrust','Lateral raise','Cable row','Plank','Chest fly','Leg curl'];
const exercise=(name,i)=>({name,sets:range(3).map(()=>({kg:[24,50,16,45,12,15][i%6],reps:i%2?8:10,done:false}))});
const template=(name,ids,photo)=>({name,photo,ex:ids.map((id,i)=>exercise(dict[id],i))});
const meal=(name,slot,kcal,p,c,f,img)=>({name,slot,kcal,p,c,f,img});
const slots=['Breakfast','Lunch','Dinner','Snack'];
const usual=[meal('Blueberry oats','Breakfast',480,25,68,12,1),meal('Chicken rice bowl','Lunch',720,53,84,19,2),meal('Greek yogurt','Snack',180,18,15,5),meal('Dal & rice','Dinner',530,20,87,11),meal('Banana','Snack',105,1,27,0)];
const paths=[['Sage','Balance','Two days each of training, nutrition and recovery',2],['Atlas','Strength','Strength sessions on three days',3],['Nova','Mobility','Mobility sessions on three days',3],['Dash','Endurance','Cardio sessions on three days',3],['Cleo','Nutrition','Meals logged on five days',5],['Luna','Recovery','Recovery check-ins on five days',5]];
const clone=o=>JSON.parse(JSON.stringify(o));
function seed(){
 const data={quest:0,display:'crew',credits:[['-1','-4','-6'],[],[],[],[]],goals:[2400,150,270,75,2.5,8],days:{},name:'Alex',routines:[template('Upper body',[0,1,2,3,4,5],4),template('Leg day',[6,7,8,9,10],3),template('Full body',[6,1,7,2,15],6)],ever:[0,1,3,4,5],paused:null};
 for(let n=-27;n<=0;n++){
   const k=-n,d=data.days[n]={food:[],workouts:[],water:0};
   if([7,11,18,22,25].includes(k))continue;
   if(k%6!==3)d.food=clone(k?[...usual.slice(0,4)]:usual.slice(0,3));
   if(k%5!==3||k<7){d.sleep=[7.5,7,8.25,6,7.75,7.1,6.45][k%7];d.energy=[4,3,5,3][k%4];d.water=k?2:1.5}
   if([1,4,6,8,12,15,21,23,26].includes(k))d.workouts.push({name:k%2?'Leg day':'Upper body',type:'Strength',minutes:42+k,sets:15,volume:3250+k*90});
   if([2,9].includes(k))d.workouts.push({name:'Outdoor run',type:'Cardio',minutes:32});
   if([5,19].includes(k))d.workouts.push({name:'Stretch & release',type:'Mobility',minutes:20});
 }
 data.archiveXP=825-Object.values(data.days).reduce((sum,d)=>sum+count(d),0);
 return data;
}
const plural=(n,unit)=>n+' '+unit+(n===1?'':'s');
let data=seed(),day=0,page='today',active=null,exIndex=0,restAt=0,trainView=0,progressView=0,undo=null,toastTimer,month=0,editing=null,photo='',draft=null;
const get=n=>data.days[n]??={food:[],workouts:[],water:0}, D=()=>get(day);
const totals=d=>['kcal','p','c','f'].map(key=>d.food.reduce((sum,item)=>sum+item[key],0));
function count(d){return Number(d.food.length>0)+Number(d.workouts.length>0)+Number(d.sleep!=null)}
const times=(min,max)=>range(max-min+1).map(i=>get(i+min));
// LEVEL_MODULE
function habitCounts(journal){
 const days=Object.entries(journal.days).filter(([n])=>n>=-27&&n<=0).map(([,d])=>d),movement=days.filter(d=>d.workouts.length).length,nutrition=days.filter(d=>d.food.length).length,recovery=days.filter(d=>d.sleep!=null).length;
 return [Math.min(movement,nutrition,recovery),...['Strength','Mobility','Cardio'].map(kind=>days.filter(d=>d.workouts.some(w=>w.type===kind)).length),nutrition,recovery];
}
function roster(){
 const ns=habitCounts(data);
 return paths.map(([name,role,rule,goal],i)=>{
 const n=data.paused?.[i]??ns[i],live=n>=goal;
 if(live&&!data.ever.includes(i))data.ever.push(i);
 return {name,role,rule,goal,n,live,i,state:live?'Active':data.ever.includes(i)?'Resting':'Discover'};
 });
}
function clock(seconds){return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')}
function notify(message,restore=null){
 clearTimeout(toastTimer);undo=restore;
 const n=$('#notice');n.innerHTML=esc(message)+(restore?btn('undo','Undo'):'');n.className='show';
 toastTimer=setTimeout(()=>n.className='',3700);
}
function show(title,html){
 sheet.innerHTML=`<div class="between sheettop"><h2>${esc(title)}</h2>${circle('close','x','Close')}</div>${html}`;
 if(!sheet.open)sheet.showModal();sheet.scrollTop=0;
}
function go(key){sheet.close();page=key;render(true)}
function backbar(title,back){return `<div class="bar">${circle(back,'chevron-left','Back')}<h3>${title}</h3><span style="width:40px"></span></div>`}
const dateBtn=()=>btn('calendar',short(day,{weekday:'short',day:'numeric',month:'short'})+I('chevron-down'),'todaydate row');
function top(title,action='profile',icon='settings-2'){return `<div class="bar"><h1>${title}</h1>${circle(action,icon,'Preferences')}</div>`}
function week(){
 const first=day-(date(day).getDay()+6)%7;
 return '<div class="week">'+range(7).map(i=>{
 const n=first+i;
 return btn('day:'+n,`<span>${short(n,{weekday:'short'})}</span><b>${date(n).getDate()}</b><em></em>`,'day '+(day===n?'selected ':'')+(n>0?'future':count(get(n))?'tracked':''),short(n,{weekday:'long',month:'long',day:'numeric'}));
 }).join('')+'</div>';
}
function hero(){
 const r=active||data.routines[0],done=active&&logged().length;
 return btn(active?'resume':'routine:0',`<div class="fill"><div class="kicker">${I('dumbbell')}${active?'In progress':'Up next'}</div><h2>${esc(r.name)}</h2><span class="meta">${plural(r.ex.length,'exercise')} <span>·</span> ${active?plural(done,'set')+' logged':Math.ceil(r.ex.reduce((n,e)=>n+e.sets.length,0)*2.5)+' min'}</span></div><span class="start row">${I('play')}${active?'Resume workout':'Start workout'}</span>`,'hero');
}
function sleepTime(s){
 if(s==null)return '—';
 const m=Math.round(s*60);return Math.floor(m/60)+'<span>h</span> '+String(m%60).padStart(2,'0')+'<span>m</span>';
}
const tilehead=(i,name,c)=>`<div class="tilehead"><div class="row"><span style="color:${c}">${I(i)}</span><h3>${name}</h3></div>${I('arrow-up-right')}</div>`;
function water(){
 return `<div class="water card"><span class="circle">${I('droplet')}</span>
 ${btn('checkin',`<span class="between"><h3>Water</h3><small>${fmt(D().water)} / ${data.goals[4]} L</small></span>${track(D().water,data.goals[4],'var(--sea)')}`,'flex')}
 ${circle('water','plus','Add 250 ml water')}</div>`;
}
function tiles(){
 const [cal]=totals(D()),t=data.goals[0],sleeps=times(day-6,day).map(d=>d.sleep||0);
 return `<div class="two">
 ${btn('fuel',tilehead('flame','Nutrition','#ed6e42')+`<div class="num">${fmt(cal)} <span>kcal</span></div><div><div class="stripes">${range(22).map(i=>'<i class="'+(i<Math.round(22*cal/t)?'lit':'')+'"></i>').join('')}</div><small class="caption">${fmt(Math.abs(t-cal))} kcal ${cal>t?'over target':'remaining'}</small></div>`,'card tile')}
 ${btn('checkin',tilehead('moon','Sleep','#7d6bd2')+`<div class="num">${sleepTime(D().sleep)}</div><div><div class="bars" style="height:29px">${sleeps.map(s=>'<i style="height:'+Math.max(6,Math.min(100,s/9*100))+'%"></i>').join('')}</div><small class="caption">${D().sleep==null?'Log sleep':'Goal '+data.goals[5]+' h · Last 7 nights'}</small></div>`,'card tile')}
 </div>${water()}`;
}
function home(){
 const d=D();
 return `<div class="bar">${logo}<div class="row">${circle('coach','sparkles','Ask Coach','flat')}${btn('profile',pic(0,'round'),'','Profile')}</div></div>
 <div class="between"><h1>${dayName(day)}</h1>${dateBtn()}</div>${day===0?levelPanel(true):''}${week()}
 ${day===0&&(active||!d.workouts.length)?hero():`<div class="card"><div class="between"><h3>${d.workouts.length?'Training logged':'Training'}</h3>${circle('movement','plus','Add movement')}</div>${workoutRows(day)||'<small>No workout logged.</small>'}</div>`}
 ${block('Daily overview','checkin',D().sleep==null?'Check in':'Edit check-in')}${tiles()}
 ${block('Activity','history','See all '+I('chevron-right'))}
 <div class="card lines">${activityRows(day)||empty('Nothing logged on this date.')}</div>
 ${block('Consistency','roster','View roster '+I('chevron-right'))}
 ${summary()}`;
}
function empty(s){return '<p class="muted" style="padding:17px 0">'+esc(s)+'</p>'}
function workoutRows(n){
 return get(n).workouts.map((w,i)=>row('work:'+n+':'+i,w.name,w.type+' · '+w.minutes+' min'+(w.sets?' · '+plural(w.sets,'set'):''),glyph(w.type==='Strength'?'dumbbell':'activity'))).join('');
}
function activityRows(n){
 const d=get(n);
 return workoutRows(n)+d.food.map((m,i)=>row('mealedit:'+n+':'+i,m.name,m.slot+' · '+fmt(m.kcal)+' kcal',glyph(m.img===1?'coffee':m.img===2?'salad':'utensils'))).join('')+
 (d.sleep!=null?row('recovery:'+n,'Recovery',fmt(d.sleep)+' h sleep · Energy '+d.energy+'/5',glyph('moon')):'');
}
function calendar(){
 const first=new Date(base.getFullYear(),base.getMonth()+month,1,12),len=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 const start=Math.round((first-base)/86400000);
 show('Journal date',`<div class="between">${circle('prevMonth','chevron-left','Previous month')}<h3>${first.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h3>${circle('nextMonth','chevron-right','Next month')}</div>
 <div class="calendar space">${'MTWTFSS'.split('').map(x=>'<small>'+x+'</small>').join('')}${'<i></i>'.repeat((first.getDay()+6)%7)}
 ${range(len).map(i=>btn('day:'+(start+i),i+1,'cal '+(start+i===day?'selected':count(data.days[start+i]||{food:[],workouts:[]})?'hit':''))).join('')}</div>
 <small class="space">Green marks a logged day.</small>${cta('day:0','Back to today',null,'primary fill space')}`);
}
function quick(){
 show('Quick log',`<div class="card lines">${row(active?'resume':'train',active?'Resume workout':'Start workout',active?active.name:'Choose a routine',glyph('dumbbell'))}${row('movement','Log activity','Record a finished session',glyph('activity'))}${row('meal','Add meal','Recent foods, photo or manual',glyph('utensils'))}${row('water','Water','Add 250 ml',glyph('droplet'))}${row('checkin','Check in','Sleep, hydration and energy',glyph('moon'))}</div><p class="muted space">Journal date · ${short(day)}</p>`);
}
function checkin(){
 const d=D();
 show('Recovery',form('recovery',`<div class="muted">${dayName(day)}, ${short(day)}</div><div class="two">${number('sleep','Sleep · hours',d.sleep??'',24)}${number('water','Water · litres',d.water,20,0,.01)}</div>
 <label>Energy</label><div class="row">${range(5).map(i=>`<label class="energy"><input type="radio" name="energy" value="${i+1}" ${(d.energy||3)===i+1?'checked':''}><span>${i+1}</span></label>`).join('')}</div>
 <div class="between"><small>Low</small><small>High</small></div><label>Notes<textarea rows="3" name="notes" placeholder="How do you feel?">${esc(d.notes)}</textarea></label>`,'Save check-in'));
}
const tabs=(views,v,key)=>'<div class="pills">'+views.map((name,i)=>btn(key+':'+i,name,'tab '+(v===i?'active':''))).join('')+'</div>';
function training(){
 const loggedDays=times(-6,0).filter(d=>d.workouts.length).length;
 return top('Train','profile')+tabs(['Routines','History'],trainView,'trainTab')+(trainView?historyRows(true):
 (active?hero():`<div class="card"><div class="between"><div><small>Last 7 days</small><div class="num cozy">${loggedDays} <span>training days</span></div></div><div class="bars" style="width:42%">${times(-6,0).map(d=>`<i style="background:${d.workouts.length?'var(--strong)':'var(--soft)'};height:${Math.min(100,12+d.workouts.reduce((s,w)=>s+w.minutes,0)*1.6)}%"></i>`).join('')}</div></div></div>`)+
 block('Your routines','newRoutine',I('plus')+' New')+
 '<div class="stack">'+data.routines.map((r,i)=>btn('routine:'+i,`${pic(r.photo)}<div class="flex"><h3>${esc(r.name)}</h3><small>${r.ex.length} exercises · ${r.ex.reduce((s,e)=>s+e.sets.length,0)} sets</small></div><span class="circle">${I('chevron-right')}</span>`,'line card routine')).join('')+'</div>'+
 cta('blank','Freestyle workout','plus','primary fill more')+cta('movement','Log completed activity','history','soft fill space'));
}
function historyRows(onlyWork=false){
 return Object.keys(data.days).map(Number).sort((a,b)=>b-a).map(n=>{
 const rows=onlyWork?workoutRows(n):activityRows(n);
 return rows?block(dayName(n)+' · '+short(n))+'<div class="card lines">'+rows+'</div>':'';
 }).join('')||empty('Your journal is empty.');
}
function routine(i){
 const r=data.routines[i];
 show(r.name,`<div class="between"><small>${r.ex.length} exercises</small>${btn('editRoutine:'+i,I('pencil')+' Edit routine','link')}</div>
 <div class="card lines space">${r.ex.map((e,k)=>`<div class="line"><small>${String(k+1).padStart(2,'0')}</small><h3 class="flex">${esc(e.name)}</h3><small>${e.sets.length} × ${e.sets[0].reps} reps</small></div>`).join('')}</div>
 ${cta('begin:'+i,active?'Resume active workout':'Start workout','play','primary fill space')}`);
}
function routineEdit(){
 show(draft.index<0?'New routine':'Edit routine',`<div class="stack"><label>Routine name<input id="routineTitle" maxlength="45" value="${esc(draft.name)}" placeholder="e.g. Push day"></label>
 ${draft.ex.map((e,i)=>`<div class="between"><h3 class="flex">${esc(e.name)}</h3>${circle('fewer:'+i,'minus','Remove set')}<b>${e.sets.length} sets</b>${circle('extra:'+i,'plus','Add set')}${circle('removeEx:'+i,'x','Remove exercise','flat')}</div>`).join('')}
 ${cta('pick','Add exercise','plus','soft fill')}${cta('saveRoutine','Save routine')}${draft.index>=0?cta('removeRoutine','Delete routine',null,'link bad'):''}
 </div>`);
}
function chooseExercise(){
 show('Add exercise',`<input id="searchEx" type="search" placeholder="Find an exercise" aria-label="Search exercises"><div class="card lines space">${dict.map((e,i)=>row('pickEx:'+i,e,'',glyph('dumbbell'),I('plus'))).join('')}</div>${cta('customEx','Create custom exercise','plus','soft fill space')}`);
}
function start(r){
 if(!active){active={...clone(r),started:Date.now()};exIndex=0;restAt=0}
 go('session');if(!active.ex.length)chooseExercise();
}
const logged=()=>active.ex.flatMap(e=>e.sets.filter(s=>s.done));
const elapsed=()=>Math.max(0,Math.floor((Date.now()-active.started)/1000));
const volume=()=>logged().reduce((a,s)=>a+s.reps*s.kg,0);
function session(){
 const e=active.ex[exIndex],sets=active.ex.reduce((s,e)=>s+e.sets.length,0);
 return `<div class="bar">${circle('train','chevron-down','Minimise workout')}<h3>${esc(active.name)}</h3>${btn('finish','Finish','primary sm')}</div>
 <div class="between"><div class="row smallgap">${I('timer')}<b id="elapsed">${clock(elapsed())}</b></div><small>${logged().length} / ${sets} sets · ${fmt(volume())} kg</small></div>
 <div style="margin:12px 0 22px">${track(logged().length,sets||1,'#7da341')}</div>
 ${e?`<div class="between">${btn('switch','Exercise '+(exIndex+1)+' of '+active.ex.length+I('chevron-down'),'link')}<div class="row">${circle('previous','chevron-left','Previous exercise')}${circle('next','chevron-right','Next exercise')}</div></div>
 <div class="between space"><h1 style="font-size:29px">${esc(e.name)}</h1>${circle('exerciseOptions','ellipsis','Exercise options')}</div>
 <div class="stack card space"><div class="setrow"><small>Set</small><small>kg</small><small>Reps</small><small>Done</small></div>
 ${e.sets.map((s,i)=>`<div class="setrow ${s.done?'done':''}"><b>${i+1}</b>${['kg','reps'].map(k=>`<input aria-label="Set ${i+1} ${k}" type="number" step="${k==='kg'?'.1':'1'}" inputmode="decimal" min="${k==='kg'?0:1}" data-set="${i}" data-key="${k}" value="${s[k]}" ${s.done?'disabled':''}>`).join('')}${circle('set:'+i,'check',s.done?'Undo set '+(i+1):'Log set '+(i+1))}</div>`).join('')}
 ${cta('addSet','Add set','plus','soft fill')}</div>
 <div class="between space">${btn('pick',I('plus')+' Add exercise','link')}${btn('switch','All exercises '+I('arrow-right'),'link')}</div>
 ${restAt?`<div class="card lime timer between space"><div><small>Rest time</small><h2 id="rest">${clock(Math.floor((Date.now()-restAt)/1000))}</h2></div>${cta('restDone','End rest',null,'primary sm')}</div>`:''}`:
 cta('pick','Add your first exercise','plus')}${cta('discard','Discard workout',null,'link bad more')}`;
}
function finish(){
 if(!logged().length)return show('No sets logged',cta('close','Continue training')+cta('discard','Discard workout',null,'soft fill space'));
 show('Finish workout?',`<div class="card stack"><h2>${esc(active.name)}</h2><div class="between"><strong>${clock(elapsed())}</strong><strong>${plural(logged().length,'set')}</strong><strong>${fmt(volume())} kg</strong></div><small>Only checked sets will be saved.</small></div>${cta('commit','Save workout','check','primary fill space')}${cta('close','Keep training',null,'soft fill space')}`);
}
function workoutInfo(n,i,just=false){
 const w=get(n).workouts[i];
 show(just?'Workout saved':w.name,`<div class="stack"><div class="exercise">${pic(w.type==='Strength'?4:w.type==='Cardio'?6:5)}<div><span>${short(n)} · ${w.type}</span><h2>${esc(w.name)}</h2></div></div>
 <div class="card stack"><div class="between"><b>${w.minutes} min</b>${w.sets?`<b>${plural(w.sets,'set')}</b><b>${fmt(w.volume)} kg</b>`:''}</div>
 ${(w.ex||[]).map(e=>`<div><h3>${esc(e.name)}</h3><small>${e.sets.map(s=>s.kg+' kg × '+s.reps).join(' · ')}</small></div>`).join('')}</div>
 ${w.ex?cta('saveAs:'+n+':'+i,'Save as routine','bookmark','soft fill'):''}
 ${cta('today','Back to Today')}${btn('deleteWork:'+n+':'+i,'Delete session','link bad')}</div>`);
}
function movement(type='Strength'){
 show('Log activity',form('movement',`<small>${dayName(day)}, ${short(day)}</small>${select('type','Activity',['Strength','Cardio','Mobility'],type)}${field('name','Session name','','text','placeholder="e.g. Morning walk" maxlength="55"')}${number('minutes','Duration · min',30,1440,1,1)}`,'Save activity'));
}
const macroNames=['Protein','Carbs','Fat'],colors=['#87a354','#d6a455','#9990db'];
function macros(d){
 const [kcal,...mac]=totals(d),g=data.goals;
 return `<div class="card"><div class="between"><div><small>Calories logged</small><div class="num big" style="margin:6px 0">${fmt(kcal)} <span>kcal</span></div><small>of ${fmt(g[0])} kcal</small></div>
 <div class="ring" style="--percent:${Math.min(100,kcal/g[0]*100)}%"><div><b>${fmt(Math.abs(g[0]-kcal))}</b><small>${kcal>g[0]?'over':'left'}</small></div></div></div>
 <div class="macro">${mac.map((v,i)=>`<div><small>${macroNames[i]}</small><strong>${fmt(v)}g</strong> <span class="smaller">/ ${g[i+1]}</span>${track(v,g[i+1],colors[i])}</div>`).join('')}</div></div>`;
}
function fuel(){
 return `<div class="bar"><h1>Fuel</h1>${dateBtn()}</div>${macros(D())}${water()}${block('Meals','meal',I('plus')+' Log meal')}
 <div class="stack">${slots.map((slot,k)=>{
 const entries=D().food.map((m,i)=>({...m,i})).filter(m=>m.slot===slot);
 return `<div class="card"><div class="between"><h3>${slot}</h3><small class="flex">${fmt(entries.reduce((s,m)=>s+m.kcal,0))} kcal</small>${circle('meal:'+k,'plus','Add to '+slot,'flat')}</div>
 ${entries.map(m=>row('mealedit:'+day+':'+m.i,m.name,fmt(m.kcal)+' kcal · '+m.p+' g protein',glyph(m.img===1?'coffee':m.img===2?'salad':'utensils'))).join('')}</div>`;
 }).join('')}</div>`;
}
function addMeal(k){
 editing=null;photo='';const slot=slots[k]||'Snack';
 show('Log meal',`<div class="two">${cta('manual:'+slots.indexOf(slot),'Manual','pencil','soft')}${cta('estimate:'+slots.indexOf(slot),'Estimate','camera','soft')}</div>
 ${block('Usual meals')}<div class="card lines">${usual.map((m,j)=>row('usual:'+j+':'+(k??slots.indexOf(m.slot)),m.name,m.kcal+' kcal',glyph(m.img===1?'coffee':m.img===2?'salad':'utensils'),I('plus'))).join('')}</div>`);
}
function estimate(k){
 show('Estimate a meal',form('estimate:'+k,`<small>Prototype estimate using sample foods. Your photo stays in this browser and is not analysed.</small>
 <label>Photo (optional)<input id="foodPhoto" accept="image/*" type="file"></label><img hidden id="thumb" alt="Meal preview" style="width:100%;max-height:150px;object-fit:contain">
 <label>What did you eat?<textarea name="description" placeholder="Chicken and rice" maxlength="100"></textarea></label>`,'Review sample estimate'));
}
function review(m={},demo=false){
 show(editing?'Edit meal':demo?'Review estimate':'Meal details',form('food',`${demo?'<p class="muted">Illustrative values only. Adjust before saving.</p>':''}${photo?'<img src="'+photo+'" alt="Meal" style="height:95px;max-width:100%;border-radius:16px">':''}
 ${field('name','Food',m.name,'text','maxlength="80" required')}${select('slot','Meal',slots,m.slot)}<div class="two">${['kcal','p','c','f'].map((v,i)=>number(v,['Calories · kcal','Protein · g','Carbs · g','Fat · g'][i],m[v]??'')).join('')}</div><input name="img" type="hidden" value="${m.img||''}">`,editing?'Save changes':'Log meal')+(editing?'<div class="between space">'+btn('repeatMeal','Repeat today','link')+btn('deleteMeal','Delete meal','link bad')+'</div>':''));
}
function summary(){
 const days=times(-27,0),n=days.filter(count).length;
 return `<div class="card stack"><div class="between"><div><small>Last 28 days</small><div class="num">${n}<span>days logged</span></div></div>${btn('history',I('calendar-days'),'circle','View journal history')}</div>
 <div class="heat" aria-label="${n} days with journal entries">${days.map((d,i)=>`<i title="${short(i-27)} · ${plural(count(d),'area')}" data-count="${count(d)}"></i>`).join('')}</div>
 <div class="between"><small>${short(-27)}</small><small>Shade = habits logged</small><small>Today</small></div></div>`;
}
function progress(){
 const live=roster(),week=times(-6,0),sleep=week.filter(d=>d.sleep!=null),now=week.flatMap(d=>d.workouts);
 return top('Progress','profile')+tabs(['Overview','Roster','Quests'],progressView,'progressTab')+(progressView===2?collection():progressView?
 `<h2>Your roster</h2><p class="muted" style="margin:7px 0 17px">${data.paused?'Roster paused. Your entries still count in the journal.':'The past 28 days decide who is active. Tap a persona to see the details.'}</p>
 <div class="two">${live.map(p=>btn('person:'+p.i,`${modelPic(p.i)}<span class="tag">${p.state}</span><h3>${p.name}</h3><small>${p.role} · ${p.live?plural(p.n,'day'):plural(p.goal-p.n,'day')+' left'}</small>`,'person')).join('')}</div>
 ${cta('pauseRoster',data.paused?'Resume roster':'Pause roster',data.paused?'play':'pause','soft fill more')}`:
 levelPanel(false)+summary()+block('Last 7 days')+`<div class="two"><div class="card stack"><h3>Training</h3><div class="num">${now.length}<span>sessions</span></div><small>${now.reduce((a,b)=>a+b.minutes,0)} minutes</small></div><div class="card stack"><h3>Avg. sleep</h3><div class="num cozy">${sleepTime(sleep.length?sleep.reduce((a,b)=>a+b.sleep,0)/sleep.length:null)}</div><small>${sleep.length} nights logged</small></div></div>
 ${block('Active roster','roster','See all '+I('chevron-right'))}<div class="strip">${live.filter(p=>p.live).map(p=>btn('person:'+p.i,modelPic(p.i)+'<small>'+p.name+'</small>')).join('')||empty('Log your habits to bring someone into your roster.')}</div>
 ${block('Weekly focus','focus','Change')}<div class="card stack"><h3>${data.focus||'Training'}</h3>${focusBar()}</div>
 ${cta('coach','Ask Coach','sparkles','soft fill space')}`);
}
function focusBar(){
 const days=times(-6,0),n=days.filter(d=>data.focus==='Meals'?d.food.length:data.focus==='Recovery'?d.sleep!=null:d.workouts.length).length;
 return track(n,data.goal||4,'var(--strong)')+'<small>'+n+' of '+(data.goal||4)+' days · Last 7 days</small>';
}
function welcome(){
 main.innerHTML=`<div class="welcome"><div class="welcomephoto">${logo}${sculpture(String(score().level),roster().filter(p=>p.live).map(p=>p.i))}</div><div class="welcomebody"><span class="kicker">Repline</span><h1>Your day in motion.</h1><p>Keep your training, meals and recovery together in a daily journal.</p>
 ${cta('setup','Set up your journal','arrow-right','primary fill more')}
 ${cta('today','Explore sample journal',null,'soft fill space')}</div></div>`;dock.hidden=true;
}
function profile(){
 return backbar('Profile','backProfile')+`<div class="between card">${pic(0)}<div class="flex"><h2>${esc(data.name)}</h2><small>Sample journal</small></div>${circle('targets','pencil','Edit profile')}</div>
 ${block('Preferences')}<div class="card lines">${row('appearance','Appearance','Light, dark and accent colours',glyph('sun'))}${row('targets','Daily targets',fmt(data.goals[0])+' kcal · '+data.goals[1]+' g protein',glyph('target'))}
 ${row('choosePath','Gear path',quests[data.quest][0],glyph('trophy'))}${row('focus','Weekly focus',data.focus||'Training',glyph('flag'))}${row('widgets','Widget previews','Home screen layouts',glyph('layers-3'))}${row('coach','Coach','Journal insights',glyph('sparkles'))}</div>
 ${block('Journal')}<div class="card lines">${row('history','History','Workouts, meals and recovery',glyph('history'))}
 ${row('services','Connected services','Health Connect and Hevy',glyph('cloud'))}${row('export','Export journal','Download a JSON copy',glyph('download'))}${row('reset','Reset demo','Restore original sample entries',glyph('rotate-ccw'))}</div>
 <p class="muted space center">Interactive mockup · Sample data resets on refresh.</p>`;
}
function widgets(){
 const d=get(0),days=times(-27,0);
 show('Widget previews',`<div class="widgetbg stack">
 <div class="card">${levelPanel(false)}</div>
 <div class="two"><div class="card stack"><b>Nutrition</b><div class="num cozy">${fmt(totals(d)[0])}</div><small>of ${data.goals[0]} kcal</small>${track(totals(d)[0],data.goals[0],'#ef8755')}</div><div class="card stack"><b>Consistency</b><h2>${days.filter(count).length} days</h2><div class="heat" style="gap:3px">${days.map(x=>'<i data-count="'+count(x)+'"></i>').join('')}</div></div></div></div><p class="muted space">Preview only · Today’s journal</p>`);
}
function coach(){
 const d=get(0),summary=totals(d);
 show('Coach',`<div class="stack"><div class="card stack"><div class="row">${glyph('sparkles')}<h3>Today so far</h3></div><p>You’ve logged ${d.food.length} meals, ${fmt(summary[1])} g of protein and ${d.water} L of water. ${active?'You have a workout in progress.':d.workouts.length+' workouts completed today.'}</p></div>
 <small>Choose a question for a local summary. No messages or journal data leave this demo.</small>
 ${['How much have I trained?','How has my sleep changed?','How close am I to my meal targets?'].map((x,i)=>btn('ask:'+i,x+I('arrow-up-right'),'line card ask')).join('')}<div id="answer" aria-live="polite"></div></div>`);
}
function calendarJump(n){if(n>0){if(sheet.open){const old=sheet.querySelector('.futureHint');if(!old)sheet.insertAdjacentHTML('beforeend','<p class="muted space futureHint">Choose today or an earlier date.</p>')}else notify('Choose today or an earlier date');return}day=n;go(page==='fuel'?'fuel':'today')}
function snapshot(){return clone(data)}
function saveDay(text,old){sheet.close();
 const prize=credit(old);
 const before=score(old),after=score(),previous=old.paused??habitCounts(old),joined=roster().filter(p=>p.live&&previous[p.i]<p.goal);
 if(after.level>before.level)text='Level up! Level '+after.level;
 else if(after.xp>before.xp)text+=' · +1 XP';
 if(prize&&data.display==='gear')text+=' · '+prize+' earned';
 else if(joined.length)text+=' · '+joined.map(p=>p.name).join(' & ')+' joined';
 render(after.level>before.level&&page==='today');
 if(after.level>before.level)main.querySelector('.levelStage')?.classList.add('levelUp');
 notify(text,()=>{data=old;render()})}
let profileFrom='today';
function render(reset=false){
 const content={today:home,train:training,fuel,progress,profile,session,history:()=>backbar('Journal history',profileFrom)+historyRows()};
 if(!content[page]||page==='session'&&!active)page='today';
 main.innerHTML=content[page]();
 if(reset){main.scrollTop=0;main.classList.remove('enter');void main.offsetHeight;main.classList.add('enter')}
 fitLevel();
 dock.hidden=page==='session';
 dock.innerHTML=sections.map(([key,icon,name])=>btn(key,I(icon)+(key==='quick'?'':'<span>'+name+'</span>'),key==='quick'?'add':'dockitem '+(page===key?'on':''),key==='quick'?'Quick log':name)).join('');
}
function action(key){
 if(key!=='undo')$('#notice').className='';
 const [a,v,t]=key.split(':'),i=Number(v),j=Number(t);
 if(['today','progress','train','fuel'].includes(a)){if(a==='today')day=0;if(a==='progress')progressView=0;if(a==='train')trainView=0;go(a);return}
 if(a==='close')return sheet.close();
 switch(a){
 case 'display':data.display=i?'gear':'crew';render(true);break;
 case 'showGear':data.display='gear';day=0;go('today');break;
 case 'quests':progressView=2;go('progress');break;
 case 'choosePath':choosePath();break;
 case 'inspect':inspectPath(i);break;
 case 'item':viewItem(i);break;
 case 'appearance':show('Appearance',appearance()+cta('close','Done','check','primary fill more'));break;
 case 'setup':show('Your journal',form('setup',field('name','Display name','','text','required maxlength="30" placeholder="Your name"')+select('focus','First weekly focus',['Training','Meals','Recovery'],'Training')+number('goal','Days per week',3,7,1,1)+'<small>Start with an empty demo journal. Entries reset on refresh.</small>','Create journal'));break;
 case 'profile':case 'history':profileFrom=page;go(a);break;
 case 'backProfile':go(profileFrom==='profile'?'today':profileFrom);break;
 case 'level':levelDetails();break;
 case 'task':day=0;go('today');action(t?v+':'+t:v);break;
 case 'quick':quick();break;
 case 'day':calendarJump(i);break;
 case 'calendar':month=(date(day).getFullYear()-base.getFullYear())*12+date(day).getMonth()-base.getMonth();calendar();break;
 case 'prevMonth':month--;calendar();break;
 case 'nextMonth':if(month<0){month++;calendar()}break;
 case 'water':{const old=snapshot();if(D().water>=20){sheet.close();notify('Check your water entry');break}D().water=Math.round((D().water+.25)*100)/100;saveDay('Added 250 ml',old);break}
 case 'recovery':day=i;checkin();break;
 case 'checkin':checkin();break;
 case 'undo':if(undo){undo();undo=null;$('#notice').className=''}break;
 case 'roster':progressView=1;go('progress');break;
 case 'progressTab':progressView=i;render(true);break;
 case 'trainTab':trainView=i;render(true);break;
 case 'movement':movement(v);break;
 case 'routine':routine(i);break;
 case 'begin':start(data.routines[i]);break;
 case 'blank':start({name:'Freestyle',ex:[],photo:4});break;
 case 'resume':go('session');break;
 case 'editRoutine':draft={...clone(data.routines[i]),index:i};routineEdit();break;
 case 'newRoutine':draft={name:'',index:-1,photo:4,ex:[]};routineEdit();break;
 case 'pick':chooseExercise();break;
 case 'customEx':show('Custom exercise',form('custom',field('name','Name','','text','required maxlength="50"'),'Add exercise'));break;
 case 'pickEx':addExercise(dict[i]);break;
 case 'fewer':case 'extra':case 'removeEx':{
 const e=draft.ex[i];if(a==='extra')e.sets.push({...e.sets[0]});else if(a==='removeEx')draft.ex.splice(i,1);else if(e.sets.length>1)e.sets.pop();
 routineEdit();break}
 case 'saveRoutine':{
 if(!draft.name.trim()||!draft.ex.length){sheet.querySelector('.validation')?.remove();sheet.insertAdjacentHTML('beforeend','<p class="bad validation">Name the routine and add an exercise.</p>');break}
 const {index,...r}=draft;if(index>=0)data.routines[index]=r;else data.routines.push(r);draft=null;trainView=0;go('train');notify('Routine saved');break}
 case 'removeRoutine':{
 if(data.routines.length===1){sheet.insertAdjacentHTML('beforeend','<p class="muted">Keep one routine for your next workout.</p>');break}
 const old=snapshot();data.routines.splice(draft.index,1);saveDay('Routine removed',old);break}
 case 'switch':show('Workout order',`<div class="card lines">${active.ex.map((e,k)=>row('jump:'+k,e.name,e.sets.filter(s=>s.done).length+' of '+e.sets.length+' sets',glyph('dumbbell'))).join('')}</div>${cta('pick','Add exercise','plus','soft fill space')}`);break;
 case 'jump':exIndex=i;go('session');break;
 case 'previous':case 'next':exIndex=(exIndex+(a==='next'?1:-1)+active.ex.length)%active.ex.length;render();break;
 case 'exerciseOptions':show('Exercise options',cta('switch','Switch exercise')+cta('removeLast','Remove last unlogged set',null,'soft fill space')+cta('removeCurrent','Remove exercise',null,'soft fill space'));break;
 case 'removeCurrent':if(active.ex[exIndex].sets.some(s=>s.done)){sheet.close();notify('Undo logged sets first');break}active.ex.splice(exIndex,1);exIndex=0;go('session');break;
 case 'removeLast':{const s=active.ex[exIndex].sets;const k=s.findLastIndex(x=>!x.done);if(s.length>1&&k>=0)s.splice(k,1);sheet.close();render();break}
 case 'set':{const s=active.ex[exIndex].sets[i];if(!s.done&&(!(s.kg>=0)||!Number.isInteger(s.reps)||s.reps<=0)){notify('Enter weight and whole reps');break}
 s.done=!s.done;restAt=s.done?Date.now():0;render();break}
 case 'addSet':{const sets=active.ex[exIndex].sets;sets.push({...sets.at(-1),done:false});render();break}
 case 'restDone':restAt=0;render();break;
 case 'finish':finish();break;
 case 'discard':show('Discard this workout?',cta('close','Keep training')+cta('discardYes','Discard workout',null,'soft fill space'));break;
 case 'discardYes':active=null;restAt=0;go('train');break;
 case 'commit':{
 const w={name:active.name,minutes:Math.max(1,Math.round(elapsed()/60)),volume:volume(),sets:logged().length,type:'Strength',ex:active.ex.map(e=>({...e,sets:e.sets.filter(s=>s.done)})).filter(e=>e.sets.length)};
 const before=score(),old=snapshot();day=0;D().workouts.unshift(w);const prize=credit(old);active=null;restAt=0;roster();go('today');workoutInfo(0,0,true);if(score().xp>before.xp)sheet.querySelector('h2').textContent=score().level>before.level?'Level up! Level '+score().level:'Workout saved · +1 XP';if(prize&&data.display==='gear')sheet.querySelector('.sheettop').insertAdjacentHTML('afterend','<h3>'+prize+' earned</h3>');break}
 case 'work':workoutInfo(i,j);break;
 case 'deleteWork':{const old=snapshot();get(i).workouts.splice(j,1);saveDay('Session removed',old);break}
 case 'saveAs':{const w=get(i).workouts[j];draft={name:w.name,ex:clone(w.ex),index:-1,photo:4};draft.ex.forEach(e=>e.sets.forEach(s=>s.done=false));routineEdit();break}
 case 'meal':addMeal(v==null?undefined:i);break;
 case 'manual':review({slot:slots[i]});break;
 case 'usual':review({...usual[i],slot:slots[j]});break;
 case 'estimate':estimate(i);break;
 case 'mealedit':editing=[i,j];photo='';review(get(i).food[j]);break;
 case 'repeatMeal':{const old=snapshot();get(0).food.push(clone(get(editing[0]).food[editing[1]]));day=0;saveDay('Meal added to today',old);break}
 case 'deleteMeal':{const old=snapshot();get(editing[0]).food.splice(editing[1],1);saveDay('Meal removed',old);break}
 case 'person':{
 const p=roster()[i];show(p.name,`<div class="stack"><div class="solo">${sculpture('',[i])}</div><h2>${p.role}</h2><div class="between"><span class="tag good">${p.state}</span><strong>${p.live?plural(p.n,'day')+' logged':p.n+' / '+p.goal+' days'}</strong></div>${track(p.n,p.goal)}<p>${p.rule} in the last 28 days. Each date counts once per habit.</p><p class="muted">Once earned, a persona stays in your collection. A resting persona returns when you reach its target again.</p>${cta(i===4?'meal':i===5?'checkin':i===2?'movement:Mobility':i===3?'movement:Cardio':'movement',i===4?'Log meal':i===5?'Check in':'Log activity')}</div>`);break}
 case 'pauseRoster':data.paused=data.paused?null:roster().map(p=>p.n);render();notify(data.paused?'Roster paused':'Roster resumed');break;
 case 'focus':show('Weekly focus',form('focus',select('area','Area',['Training','Meals','Recovery'],data.focus)+number('goal','Days per week',data.goal||4,7,1,1),'Save focus'));break;
 case 'targets':show('Profile and targets',form('targets',field('name','Display name',data.name,'text','required maxlength="30"')+'<div class="two">'+['Calories','Protein · g','Carbs · g','Fat · g','Water · L','Sleep · h'].map((x,k)=>number('g'+k,x,data.goals[k],k>3?24:9999,.1)).join('')+'</div>','Save changes'));break;
 case 'widgets':widgets();break;
 case 'coach':coach();break;
 case 'ask':{const days=times(-6,0),work=days.flatMap(d=>d.workouts),rest=days.filter(d=>d.sleep!=null),cal=totals(get(0))[0];$('#answer').innerHTML='<div class="card">'+[work.length+' sessions in the last seven days, totalling '+work.reduce((a,w)=>a+w.minutes,0)+' minutes.',rest.length?'Your average was '+fmt(rest.reduce((a,b)=>a+b.sleep,0)/rest.length)+' hours across '+rest.length+' nights.':'No nights logged.',fmt(cal)+' kcal logged against your target of '+fmt(data.goals[0])+' kcal.'][i]+'</div>';break}
 case 'services':show('Connected services','<div class="card stack"><h3>Health Connect</h3><p class="muted">Share completed workouts and recorded meals with Android.</p><h3>Hevy</h3><p class="muted">Bring in your training history from a CSV export.</p></div><p class="space muted">Service connections are unavailable in this design preview.</p>');break;
 case 'export':{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({date:short(0,{year:'numeric',month:'long',day:'numeric'}),...data},null,2)],{type:'application/json'}));a.download='Repline-demo.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break}
 case 'reset':show('Reset sample data?',cta('resetYes','Reset demo')+cta('close','Cancel',null,'soft fill space'));break;
 case 'resetYes':data=seed();active=null;day=0;go('today');break;
 }
}
function addExercise(name){const e=exercise(name,0);if(page==='session'){active.ex.push(e);exIndex=active.ex.length-1;go('session')}else{draft.ex.push(e);routineEdit()}}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(b){action(b.dataset.do);return}
 if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)sheet.close()}
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='routineTitle')draft.name=el.value;
 if(el.id==='searchEx')sheet.querySelectorAll('.line').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(el.value.toLowerCase()));
 if(el.dataset.set!==undefined)active.ex[exIndex].sets[el.dataset.set][el.dataset.key]=el.valueAsNumber;
 if(el.id==='foodPhoto'&&el.files[0]){photo=URL.createObjectURL(el.files[0]);$('#thumb').src=photo;$('#thumb').hidden=false}
});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,o=Object.fromEntries(new FormData(f)),[key,v]=f.dataset.save.split(':'),old=snapshot();
 if(key==='path'){data.quest=quests.findIndex(q=>q[0]===o.quest);sheet.close();render();notify(o.quest+' path selected');return}
 if(key==='setup'){data=seed();data.credits=quests.map(()=>[]);data.days={};data.archiveXP=0;data.ever=[];data.goal=+o.goal;data.name=o.name;data.focus=o.focus;go('today');notify('Welcome, '+data.name);return}
 if(key==='custom'){if(o.name.trim())addExercise(o.name.trim());return}
 if(key==='estimate'){const m=usual.find(x=>o.description.toLowerCase().includes(x.name.split(' ').at(-1).toLowerCase()))||usual[1];review({...m,name:o.description||m.name,slot:slots[v]},true);return}
 if(key==='food'){
 const m=meal(o.name,o.slot,+o.kcal,+o.p,+o.c,+o.f,+o.img);if(editing)get(editing[0]).food[editing[1]]=m;else D().food.push(m);
 saveDay(editing?'Meal updated':'Meal logged',old);return
 }
 if(key==='movement'){D().workouts.unshift({name:o.name.trim()||o.type,type:o.type,minutes:+o.minutes});saveDay('Activity logged',old);return}
 if(key==='recovery'){Object.assign(D(),{sleep:+o.sleep,energy:+o.energy,water:+o.water,notes:o.notes});saveDay('Check-in saved',old);return}
 if(key==='targets'){data.name=o.name;data.goals=range(6).map(k=>+o['g'+k]);saveDay('Preferences saved',old)}
 if(key==='focus'){data.goal=+o.goal;data.focus=o.area;saveDay('Focus updated',old)}
});
setInterval(()=>{if($('#elapsed')&&active)$('#elapsed').textContent=clock(elapsed());if($('#rest')&&restAt)$('#rest').textContent=clock(Math.floor((Date.now()-restAt)/1000))},1000);
const initial=location.hash.slice(1);
if(initial==='welcome'){render();welcome()}else if(initial==='session')start(data.routines[0]);else if(initial==='roster'){progressView=1;go('progress')}else if(['checkin','widgets','coach','meal','appearance'].includes(initial)){render();action(initial)}else go(initial||'today');
