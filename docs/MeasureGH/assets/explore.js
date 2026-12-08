const BASE='/MeasureGH/';let CATALOG=[];
async function loadCatalog(){if(CATALOG.length)return CATALOG;CATALOG=await fetch(BASE+'assets/catalog.json').then(r=>r.json());return CATALOG}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function typeLabel(o){return {'Instruments':'Instrument','Assessments & monitoring approaches':'Assessment / monitoring approach','Indicators & metrics':'Indicator / metric'}[o.approach]||o.approach||'Measurement option'}
function card(o){
 const href=o.href||`${BASE}measure/${o.slug}/`;
 const isFamily=o.entityType==='group',groupedIndicator=o.groupKind==='indicator_group';
 const scopeLabel=o.measurementScope==='GAMBLING_FOCUSED'?'Gambling-focused':o.measurementScope==='BROADER'?'Broader measure':'';
 const impact=o.academicImpact;
 const citations=impact?`<div class="result-attribute"><strong>Citations:</strong> <span title="${esc([impact.database,impact.retrievedDate?`retrieved ${impact.retrievedDate}`:''].filter(Boolean).join(' · '))}">${impact.count==null?'Not available':Number(impact.count).toLocaleString('en-GB')}</span>${impact.attributedForm&&impact.count!=null?` <span class="result-attribution">(${esc(impact.attributedForm)})</span>`:''}</div>`:'';
 return `<a class="result-card" data-citations="${impact?.count??''}" href="${esc(href)}"><h2>${isFamily?`<span class="family-marker">${groupedIndicator?'Group':'Family'}</span> `:''}${esc(o.name)}${o.acronym?` <span class="small-note">(${esc(o.acronym)})</span>`:''}</h2><p>${esc(o.primaryConstruct||o.subtype||o.approach)}</p><div class="result-meta"><div class="result-attribute"><strong>Collection:</strong> ${esc(scopeLabel)}</div><div class="result-attribute"><strong>Type:</strong> ${isFamily?`Related ${groupedIndicator?'indicators':'measures'} (${(o.memberOptions||[]).length} options)` :esc(typeLabel(o))}</div>${citations}</div></a>`
}
function familyCard(o){
 const n=o.matchingCount||(o.memberOptions||[]).length,groupedIndicator=o.groupKind==='indicator_group';
 const scopeLabel=o.measurementScope==='MIXED'?'Cross-collection family':o.measurementScope==='GAMBLING_FOCUSED'?'Gambling-focused':'Broader measures';
 return `<a class="result-card family-result-card" href="${esc(o.href)}"><h2><span class="family-marker">${groupedIndicator?'Group':'Family'}</span> ${esc(o.name)}</h2><p>${esc(n)} related option${n===1?'':'s'} in this collection or topic</p><div class="result-meta"><div class="result-attribute"><strong>Collection:</strong> ${esc(scopeLabel)}</div><div class="result-attribute"><strong>Type:</strong> ${groupedIndicator?'Grouped indicators':'Measure family'}</div></div></a>`;
}
function sortMostCited(rows){return [...rows].sort((a,b)=>{const ac=a.academicImpact?.count,bc=b.academicImpact?.count;if(ac==null)return bc==null?0:1;if(bc==null)return -1;return bc-ac})}
// Narrowed views resolve family matches to exact forms; never attribute a
// default form's citations or topic tags to a different matching variant.
function exactFormOptions(rows){const out=[],seen=new Set();for(const o of rows){const options=o.entityType==='group'?(o.memberOptions||[]):[o];for(const item of options){const key=item.measureId||item.href;if(!key||seen.has(key))continue;seen.add(key);out.push(item)}}return out}
// Word-aware search: exact forms/acronyms outrank family aliases, which outrank concepts.
// In particular, searching "GHS" must not rank "GHSI" or "UGHS" as a prefix hit.
function searchNorm(value){return String(value??'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')}
function wholePhrase(hay,needle){return Boolean(needle) && (` ${hay} `).includes(` ${needle} `)}
function searchScore(o,query){
 const q=searchNorm(query);if(!q)return 0;
 const name=searchNorm(o.name),acro=searchNorm(o.acronym),family=searchNorm(o.familyName);
 const names=[name,acro],alias=(o.searchTerms||[]).map(searchNorm).filter(Boolean);
 if(names.some(x=>x===q))return 120;
 if(names.some(x=>x.startsWith(q+' ')))return 110;
 if(names.some(x=>wholePhrase(x,q)))return 100;
 if(alias.some(x=>x===q))return 95;
 if(alias.some(x=>x.startsWith(q+' ')||wholePhrase(x,q)))return 88;
 if(family===q||family.startsWith(q+' '))return 78;
 if(wholePhrase(family,q))return 72;
 const topicAliases=(o.topicTags||[]).includes('Gambling-related harm')?['gambling harms','gambling harm']:[];
 const other=[o.primaryConstruct,o.subtype,o.intendedUse,...(o.constructs||[]),...(o.topicTags||[]),...topicAliases].map(searchNorm).filter(Boolean);
 if(other.some(x=>x===q||x.startsWith(q+' ')))return 45;
 if(other.some(x=>wholePhrase(x,q)))return 35;
 // Longer free-text queries can match within descriptive fields without
 // accidentally treating short acronyms as fragments of unrelated words.
 if(q.length>=5 && [...names,...alias,family,...other].some(x=>x.includes(q)))return 12;
 return 0;
}
function searchText(o){const tags=o.topicTags||[];const aliases=tags.includes('Gambling-related harm')?['gambling harms','gambling harm']:[];return [o.name,o.acronym,o.primaryConstruct,o.subtype,o.intendedUse,...(o.constructs||[]),...(o.searchTerms||[]),...tags,...aliases].filter(Boolean).join(' ').toLowerCase()}
// Mixed families are resolved to exact forms even with no search or facet selection.
// A homogeneous family can still present a coherent landing card.
function displayOptions(all,scope,narrowed){
 const out=[],seen=new Set();const add=o=>{const key=o.entityType==='measure'?`m:${o.measureId}`:`g:${o.href}`;if(!seen.has(key)){seen.add(key);out.push(o)}};
 if(narrowed){exactFormOptions(all).filter(o=>scope==='ALL'||o.measurementScope===scope).forEach(add);return out}
 for(const o of all){
  if(o.entityType!=='group'){if(scope==='ALL'||o.measurementScope===scope)add(o);continue}
  if(o.measurementScope!=='MIXED'&&(scope==='ALL'||o.measurementScope===scope))add(o);
  else (o.memberOptions||[]).filter(m=>scope==='ALL'||m.measurementScope===scope).forEach(add);
 }
 return out;
}
function orderedCollectionRows(rows,scope,mostCited){
 if(scope!=='ALL')return mostCited?sortMostCited(rows):rows;
 const grouped=['GAMBLING_FOCUSED','BROADER'].map(s=>rows.filter(o=>o.measurementScope===s));
 return grouped.flatMap(a=>mostCited?sortMostCited(a):a);
}
function pageRows(rows,scope,visible){
 if(scope!=='ALL')return rows.slice(0,visible);
 const g=rows.filter(o=>o.measurementScope==='GAMBLING_FOCUSED'),b=rows.filter(o=>o.measurementScope==='BROADER');
 const left=Math.min(g.length,Math.ceil(visible/2)),right=Math.min(b.length,Math.floor(visible/2));
 const spare=visible-left-right;
 const addG=Math.min(spare,g.length-left),addB=Math.min(spare-addG,b.length-right);
 return [...g.slice(0,left+addG),...b.slice(0,right+addB)];
}
function groupedCards(rows,scope){
 if(scope!=='ALL')return rows.map(card).join('');
 return ['GAMBLING_FOCUSED','BROADER'].map((s,i)=>{const arr=rows.filter(x=>x.measurementScope===s);
  return arr.length?`<section class="collection-results"><h2>${s==='GAMBLING_FOCUSED'?'Gambling-focused measures':'Broader measures used in gambling research'}</h2><div class="result-grid">${arr.map(card).join('')}</div></section>`:''
 }).join('');
}

function readDiscoveryState(view){
 const state=typeof history!=='undefined'?history.state?.measureGHDiscovery:null;
 return state?.view===view?state:null;
}
function saveDiscoveryState(view,state){
 if(typeof history==='undefined')return;
 try{history.replaceState({...history.state,measureGHDiscovery:{view,...state}},'')}catch(e){/* Filtering still works if browser history is restricted. */}
}
function savedVisible(value){return Number.isSafeInteger(value)&&value>=60?Math.min(value,600):60;}

(async()=>{
 const all=await loadCatalog();const taxonomy=await fetch('/MeasureGH/assets/discovery-taxonomy.json').then(r=>r.json());
 const approaches=['All',...new Set(all.map(o=>o.approach).filter(Boolean))];
 const filters=document.querySelector('#filters'),q=document.querySelector('#q'),topic=document.querySelector('#exploreTopic'),scope=document.querySelector('#exploreScope');
 const results=document.querySelector('#results'),count=document.querySelector('#count');
 const params=new URLSearchParams(location.search);
 const saved=readDiscoveryState('explore');
 const initialApproach=saved?.approach??params.get('approach');
 let active=approaches.includes(initialApproach)?initialApproach:'All',visible=savedVisible(saved?.visible);
 const more=document.querySelector('#exploreMore'),sort=document.querySelector('#exploreSort');
 const initialScope=saved?.scope??params.get('scope');
 scope.value=['GAMBLING_FOCUSED','BROADER','ALL'].includes(initialScope)?initialScope:'GAMBLING_FOCUSED';
 q.value=saved?.q??params.get('q')??'';
 if(sort)sort.value=saved?.sort==='most-cited'?'most-cited':'default';
 function refillTopics(prev=topic.value){
  const available=new Set(exactFormOptions(all).filter(o=>scope.value==='ALL'||o.measurementScope===scope.value).flatMap(o=>o.topicIds||[]));
  topic.innerHTML='<option value="">All topics</option>';
  for(const t of taxonomy.topics.filter(t=>available.has(t.id)&&(scope.value==='ALL'||t.scope===scope.value))){const option=document.createElement('option');option.value=t.id;option.textContent=t.label;topic.appendChild(option)}
  topic.value=available.has(prev)?prev:'';
 }
 function drawApproaches(){filters.innerHTML=approaches.map(a=>`<button class="filter-btn ${a===active?'active':''}" data-a="${esc(a)}" aria-pressed="${a===active?'true':'false'}">${esc(a)}</button>`).join('')}
 drawApproaches();
 function render(reset=false){
  if(reset)visible=60;
  const term=q.value.trim(),chosenTopic=topic.value;
  const narrowed=Boolean(term||chosenTopic),allForms=exactFormOptions(all);
  let rows=displayOptions(all,scope.value,narrowed).filter(o=>
    (active==='All'||o.approach===active)&&(!chosenTopic||(o.topicIds||[]).includes(chosenTopic))&&
    (!term||searchScore(o,term)>0));
  // A typed family name returns its landing page AND the exact child forms.
  // Family cards use the actual scoped member set, never inherited topic tags.
  let familyRows=[];
  if(term){
   familyRows=all.filter(o=>o.entityType==='group').map(o=>{
     const scoped=(o.memberOptions||[]).filter(m=>(scope.value==='ALL'||m.measurementScope===scope.value)&&
       (active==='All'||m.approach===active)&&(!chosenTopic||(m.topicIds||[]).includes(chosenTopic)));
     const found=scoped.some(m=>searchScore(m,term)>0)||searchScore(o,term)>0;
     return scoped.length&&found?{...o,matchingCount:scoped.length}:null;
   }).filter(Boolean).sort((a,b)=>searchScore(b,term)-searchScore(a,term)||a.name.localeCompare(b.name));
   // When the family name is matched, members must be found even if the form
   // does not itself repeat the family's abbreviation in its scientific name.
   const familyIds=new Set(familyRows.filter(o=>searchScore(o,term)>=72).flatMap(o=>(o.memberOptions||[])
     .filter(m=>(scope.value==='ALL'||m.measurementScope===scope.value)&&
       (active==='All'||m.approach===active)&&(!chosenTopic||(m.topicIds||[]).includes(chosenTopic)))
     .map(m=>m.measureId)));
   const byId=new Map(rows.map(o=>[o.measureId,o]));
   for(const o of allForms)if(familyIds.has(o.measureId)&&!byId.has(o.measureId))byId.set(o.measureId,o);
   rows=[...byId.values()];
   if(sort?.value!=='most-cited')rows.sort((a,b)=>searchScore(b,term)-searchScore(a,term)||a.name.localeCompare(b.name));
  }
  if(!term){rows.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base'}));rows=orderedCollectionRows(rows,scope.value,false)}
  if(sort?.value==='most-cited')rows=orderedCollectionRows(rows,scope.value,true);
  let fallback=[];
  if(term.length>=3&&scope.value!=='ALL'){
   const exact=allForms.filter(o=>o.measurementScope!==scope.value&&(!chosenTopic||(o.topicIds||[]).includes(chosenTopic))&&
    [o.name,o.acronym].some(v=>v&&searchScore({...o,searchTerms:[],familyName:'',constructs:[],topicTags:[],intendedUse:''},term)>0));
   fallback=exact.filter(o=>!rows.some(r=>r.measureId===o.measureId));
  }
  count.textContent=term?`${rows.length} measures or forms · ${familyRows.length} related families${fallback.length?` · ${fallback.length} named matches in the other collection`:''}`
    :`${rows.length} options${fallback.length?` · ${fallback.length} named matches in the other collection`:''}`;
  const visibleRows=pageRows(rows,scope.value,visible);
  const cardsHTML=groupedCards(visibleRows,scope.value);
  const formsHTML=cardsHTML?(scope.value==='ALL'?cardsHTML:`<div class="result-grid">${cardsHTML}</div>`):'';
  const familyHTML=familyRows.length?`<section class="collection-results family-search-results"><h2>Measure families and groups (${familyRows.length})</h2><p class="small-note">Families bring together related forms. Select a specific form below for details.</p><div class="result-grid">${familyRows.map(familyCard).join('')}</div></section>`:'';
  results.innerHTML=familyHTML+(formsHTML?(term?'<h2 class="form-results-heading">Individual measures and forms</h2>':'')+formsHTML:'') ||
   '<p class="empty">No matching options in this collection. Try the other collection or All measures.</p>';
  if(fallback.length){results.innerHTML+=`<section class="collection-results related-collection"><h2>Named matches in the other collection</h2><p class="small-note">These are outside your selected collection.</p><div class="result-grid">${fallback.slice(0,12).map(card).join('')}</div></section>`}
  more.hidden=visibleRows.length>=rows.length;
  more.textContent=`Show more results (${visibleRows.length} of ${rows.length})`;
  saveDiscoveryState('explore',{scope:scope.value,q:q.value,topic:topic.value,approach:active,sort:sort?.value,visible});
 }
 more.addEventListener('click',()=>{visible+=60;render()});
 filters.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;active=b.dataset.a;filters.querySelectorAll('button').forEach(x=>(x.classList.toggle('active',x===b),x.setAttribute('aria-pressed',String(x===b))));render(true)});
 q.addEventListener('input',()=>render(true));
 scope.addEventListener('change',()=>{refillTopics();render(true)});
 topic.addEventListener('change',()=>render(true));sort?.addEventListener('change',()=>render(true));
 document.querySelector('#resetExplore')?.addEventListener('click',()=>{q.value='';topic.value='';active='All';drawApproaches();render(true)});
 refillTopics(saved?.topic??params.get('topic')??'');render();
})();