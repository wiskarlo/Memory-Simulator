const ALGOS=['First Fit','Best Fit','Worst Fit'];
const $=id=>document.getElementById(id);
let config=null, state=null, log=[], stopped=false;

/* ---------- core logic ---------- */
const fresh=parts=>ALGOS.map(()=>({parts:parts.map(s=>({size:s,pid:null,used:0})),ok:0,fail:0,extFail:0}));
const positiveInt=v=>Number.isInteger(Number(v))&&Number(v)>0;

function pick(parts,size,algo){
  const fits=parts.map((p,i)=>({...p,i})).filter(p=>p.pid===null&&p.size>=size);
  if(!fits.length) return -1;
  if(algo===1) fits.sort((a,b)=>a.size-b.size||a.i-b.i);   // Best Fit: smallest hole
  if(algo===2) fits.sort((a,b)=>b.size-a.size||a.i-b.i);   // Worst Fit: largest hole
  return fits[0].i;                                        // First Fit: first hole
}
function allocate(st,pid,size){
  return st.map((m,a)=>{
    const i=pick(m.parts,size,a);
    if(i>=0){Object.assign(m.parts[i],{pid,used:size});m.ok++;
      return {ok:true,msg:`Placed in partition ${i+1} (${m.parts[i].size} KB). Internal fragmentation: ${m.parts[i].size-size} KB.`};}
    m.fail++;
    const s=stats(m), biggest=Math.max(...m.parts.map(p=>p.size));
    let why;
    if(size>biggest) why=`${size} KB is larger than the biggest partition (${biggest} KB).`;
    else if(!s.available) why='Every partition is occupied.';
    else why=`No free partition can hold ${size} KB. The largest free one is ${s.largest} KB.`;
    if(s.available>=size){m.extFail++;why+=` ${s.available} KB is free in total, but a process can’t span partitions.`;}
    return {ok:false,msg:why};
  });
}
function deallocate(st,pid){
  return st.map(m=>{
    const i=m.parts.findIndex(p=>p.pid===pid);
    if(i<0) return {ok:false,msg:`P${pid} isn’t in this memory.`};
    Object.assign(m.parts[i],{pid:null,used:0});
    return {ok:true,msg:`P${pid} removed. Partition ${i+1} is available again.`};
  });
}
function stats(m){
  const free=m.parts.filter(p=>p.pid===null), busy=m.parts.filter(p=>p.pid!==null);
  const available=free.reduce((t,p)=>t+p.size,0), largest=Math.max(0,...free.map(p=>p.size));
  return {ok:m.ok,fail:m.fail,available,largest,
    allocated:busy.reduce((t,p)=>t+p.used,0),
    internal:busy.reduce((t,p)=>t+p.size-p.used,0),
    external:available-largest, extFail:m.extFail};
}

/* ---------- interface ---------- */
function popup(title,html,buttons=[['Close']]){
  $('popTitle').textContent=title; $('popBody').innerHTML=html; $('popBtns').innerHTML='';
  buttons.forEach(([text,fn,cls])=>{
    const b=document.createElement('button'); b.textContent=text; b.className=cls||'';
    if(fn) b.addEventListener('click',fn);
    $('popBtns').append(b);
  });
  if(!$('pop').open) $('pop').showModal();
}
const card=(title,msg,color)=>`<div class="card" style="--c:var(--${color})"><b>${title}</b><br>${msg}</div>`;

function show(tab){
  ['setup','sim','compare','tests'].forEach(t=>$(t).hidden=t!==tab);
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab));
}
function sizeInputs(){
  const n=Number($('count').value);
  if(!positiveInt(n)||n>20){$('sizes').innerHTML='';$('sum').textContent='Enter 1 to 20 partitions.';return;}
  const old=[...$('sizes').querySelectorAll('input')].map(i=>i.value), def=[400,50,250,300];
  $('sizes').innerHTML=Array.from({length:n},(_,i)=>`<label>Partition ${i+1}<input type="number" value="${old[i]??def[i]??100}"></label>`).join('');
  updateSum();
}
function updateSum(){
  const t=[...$('sizes').querySelectorAll('input')].reduce((a,i)=>a+Number(i.value),0);
  $('sum').textContent=`Partitions use ${t} of ${Number($('total').value)} KB.`;
}
function initialize(){
  const total=Number($('total').value), parts=[...$('sizes').querySelectorAll('input')].map(i=>Number(i.value));
  const used=parts.reduce((a,b)=>a+b,0);
  let err='';
  if(!positiveInt(total)) err='Total memory must be a whole number above 0.';
  else if(!parts.length) err='Enter 1 to 20 partitions.';
  else if(!parts.every(positiveInt)) err='Every partition size must be a whole number above 0.';
  else if(used>total) err=`Partitions add up to ${used} KB, which exceeds ${total} KB of memory.`;
  if(err) return popup('Check your setup',card('Not initialized',err,'frag'));
  config={total,parts}; restart(); show('sim');
}
function restart(){state=fresh(config.parts);log=[];stopped=false;$('pid').value=1;$('size').value='';render();}

function mapHTML(m,a){
  const smallest=Math.min(...config.parts);
  const scale=Math.min(Math.max(480/config.total,22/smallest),1600/config.total);   // px per KB
  const seg=(cls,kb,text)=>kb?`<span class="${cls}" style="height:${kb*scale}px">${kb*scale>=14?text:''}</span>`:'';
  const blocks=m.parts.map((p,i)=>`<button type="button" class="block" style="height:${p.size*scale}px" data-a="${a}" data-i="${i}" aria-label="Partition ${i+1}, ${p.size} KB, ${p.pid===null?'available':'process '+p.pid}">${
    p.pid===null?seg('free',p.size,`Free · ${p.size} KB`)
    :seg('used',p.used,`P${p.pid} · ${p.used} of ${p.size} KB`)+seg('frag',p.size-p.used,`Wasted ${p.size-p.used} KB`)}</button>`).join('');
  const rest=config.total-config.parts.reduce((x,y)=>x+y,0);
  const s=stats(m);
  return `<div class="panel"><h3>${ALGOS[a]}</h3><div class="mem">${blocks}${rest?`<div class="unused" style="height:${rest*scale}px" title="Unpartitioned: ${rest} KB"></div>`:''}</div>
  <dl class="stats"><dt>Allocated</dt><dd>${s.allocated} KB</dd><dt>Available</dt><dd>${s.available} KB</dd><dt>Internal fragmentation</dt><dd>${s.internal} KB</dd><dt>External indicator</dt><dd>${s.external} KB</dd></dl></div>`;
}
function render(){
  $('empty').hidden=!!state; $('live').hidden=!state;
  if(!state){$('compare').innerHTML='<div class="panel"><h2>Nothing to compare yet</h2><p>Initialize memory in the Setup tab first.</p></div>';return;}
  $('maps').innerHTML=state.map(mapHTML).join('');
  ['run','stop','mode','pid','size'].forEach(id=>$(id).disabled=stopped);
  $('compare').innerHTML=compareHTML();
}
function compareHTML(){
  const s=state.map(stats);
  const rows=[['Successful allocations','ok',1],['Failed allocations','fail',-1],['Total allocated memory (KB)','allocated',1],['Total available memory (KB)','available',0],['Internal fragmentation (KB)','internal',-1],['External fragmentation indicator (KB)','external',-1],['Failures despite enough total free memory','extFail',-1]];
  const table=rows.map(([name,k,dir])=>{
    const v=s.map(x=>x[k]), best=dir>0?Math.max(...v):Math.min(...v), differ=new Set(v).size>1;
    return `<tr><th>${name}</th>${v.map(x=>`<td class="${dir&&differ&&x===best?'best':''}">${x}</td>`).join('')}</tr>`;}).join('');
  // Rank: most successes, then most memory in use, then least internal fragmentation
  const score=x=>[x.ok,x.allocated,-x.internal];
  const cmp=(a,b)=>score(b).map((v,i)=>v-score(a)[i]).find(d=>d)||0;
  const top=[...s].sort(cmp)[0], win=ALGOS.filter((_,i)=>!cmp(s[i],top));
  const verdict=!log.length?'Allocate some processes to see how the algorithms differ.':win.length===3?'All three algorithms are tied so far.':`${win.join(' and ')} ${win.length>1?'are':'is'} ahead, ranked by successful allocations, then memory in use, then least internal fragmentation.`;
  const max=Math.max(1,...s.map(x=>x.internal));
  return `<div class="panel"><h2>Algorithm comparison</h2><p>${verdict}</p><div class="scroll"><table><tr><th>Metric</th>${ALGOS.map(a=>`<th>${a}</th>`).join('')}</tr>${table}</table></div>
  <p>The external indicator is free memory outside the largest free partition. It shows how scattered free space is.</p></div>
  <div class="panel"><h3>Internal fragmentation</h3>${s.map((x,i)=>`${ALGOS[i]}: ${x.internal} KB<div class="bar" style="width:${x.internal/max*100}%"></div>`).join('')}</div>
  <div class="panel scroll"><h3>Operation history</h3>${log.length?`<table><tr><th>Operation</th>${ALGOS.map(a=>`<th>${a}</th>`).join('')}</tr>${log.map(l=>`<tr><td>${l.op}</td>${l.res.map(r=>`<td>${r.ok?'Done':'Not done'}</td>`).join('')}</tr>`).join('')}</table>`:'<p>No operations yet.</p>'}</div>`;
}

function operate(e){
  e.preventDefault();
  if(stopped) return;
  const isAlloc=$('mode').value==='a', pid=Number($('pid').value), size=Number($('size').value);
  const reject=m=>popup('Input rejected',card('Nothing changed',m,'frag'));
  if(!positiveInt(pid)) return reject('Process number must be a whole number above 0.');
  if(isAlloc&&!positiveInt(size)) return reject('Process size must be a whole number above 0 KB.');
  const exists=state.some(m=>m.parts.some(p=>p.pid===pid));
  if(isAlloc&&exists) return reject(`P${pid} is already in memory. Deallocate it first or use another number.`);
  if(!isAlloc&&!exists) return reject(`P${pid} isn’t allocated in any memory.`);
  const res=isAlloc?allocate(state,pid,size):deallocate(state,pid);
  const op=isAlloc?`Allocate P${pid} (${size} KB)`:`Deallocate P${pid}`;
  log.push({op,res}); render();
  popup(op,res.map((r,i)=>card(ALGOS[i],r.msg,r.ok?'free':'frag')).join(''));
  if(isAlloc){$('pid').value=pid+1;$('size').value='';}
}

function runTests(){
  const base=()=>fresh([400,50,250,300]);
  const tests=[
    ['TC01','Process smaller than available memory','Successful allocation',()=>allocate(base(),1,100).every(r=>r.ok)],
    ['TC02','Process larger than any block','Allocation fails',()=>allocate(base(),1,500).every(r=>!r.ok)],
    ['TC03','Process equal to partition size','Successful allocation',()=>{const s=base();return allocate(s,1,250).every(r=>r.ok)&&stats(s[1]).internal===0}],
    ['TC04','Zero or negative size','Input rejected',()=>!positiveInt(0)&&!positiveInt(-5)],
    ['TC05','Deallocate a process','Memory becomes available',()=>{const s=base();allocate(s,1,100);deallocate(s,1);return s.every(m=>stats(m).available===1000)}],
    ['TC06','Reset simulation','Initial configuration returns',()=>{const s=base();allocate(s,1,100);return JSON.stringify(base())!==JSON.stringify(s)&&base().every(m=>m.parts.every(p=>p.pid===null)&&!m.ok)}]
  ];
  $('results').innerHTML=`<table><tr><th>Test</th><th>Description</th><th>Expected</th><th>Result</th></tr>${tests.map(([id,d,x,f])=>{const ok=f();return `<tr><td>${id}</td><td>${d}</td><td>${x}</td><td class="${ok?'best':''}">${ok?'Passed':'Failed'}</td></tr>`}).join('')}</table>`;
}

/* ---------- events ---------- */
$('tabs').addEventListener('click',e=>e.target.dataset.tab&&show(e.target.dataset.tab));
$('count').addEventListener('input',sizeInputs);
$('setup').addEventListener('input',e=>e.target.id!=='count'&&updateSum());
$('init').addEventListener('click',initialize);
$('op').addEventListener('submit',operate);
$('mode').addEventListener('change',()=>{const a=$('mode').value==='a';$('sizeBox').hidden=!a;$('run').textContent=a?'Allocate':'Deallocate';});
$('reset').addEventListener('click',()=>popup('Reset simulation?','<p>All processes, counts and history will be cleared. Your partition sizes stay.</p>',[['Cancel'],['Reset',restart,'danger']]));
$('stop').addEventListener('click',()=>popup('Stop simulation?','<p>You can review the results afterwards. Reset starts again.</p>',[['Keep going'],['Stop',()=>{stopped=true;render();show('compare');},'danger']]));
$('maps').addEventListener('click',e=>{
  const b=e.target.closest('.block'); if(!b) return;
  const p=state[b.dataset.a].parts[b.dataset.i];
  popup(`${ALGOS[b.dataset.a]}, partition ${+b.dataset.i+1}`,p.pid===null
    ?card('Available',`${p.size} KB free`,'free')
    :card(`Process P${p.pid}`,`Partition: ${p.size} KB<br>Process: ${p.used} KB<br>Internal fragmentation: ${p.size-p.used} KB`,'used'));
});
$('test').addEventListener('click',runTests);
sizeInputs(); render(); show('setup');
