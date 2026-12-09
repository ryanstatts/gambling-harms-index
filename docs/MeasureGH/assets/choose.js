const BASE='/MeasureGH/';let CATALOG=[];let activeTranslationLanguage='';
async function loadCatalog(){if(CATALOG.length)return CATALOG;CATALOG=await fetch(BASE+'assets/catalog.json',{cache:'no-cache'}).then(r=>r.json());return CATALOG}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function typeLabel(o){if(o.screeningRole==='Introductory questions')return 'Introductory question';if(o.screeningRole==='Population survey probes')return 'Population survey probe';return {'Instruments':'Instrument','Assessments & monitoring approaches':'Assessment / monitoring approach','Indicators & metrics':'Indicator / metric'}[o.approach]||o.approach||'Measurement option'}
function card(o){
 const href=o.href||`${BASE}measure/${o.slug}/`;
 const isFamily=o.entityType==='group',groupedIndicator=o.groupKind==='indicator_group';
 const scopeLabel=o.measurementScope==='GAMBLING_FOCUSED'?'Gambling-focused':o.measurementScope==='BROADER'?'Broader measure':'';
 const impact=o.academicImpact;
 const citations=impact?`<div class="result-attribute"><strong>Citations:</strong> <span title="${esc([impact.database,impact.retrievedDate?`retrieved ${impact.retrievedDate}`:''].filter(Boolean).join(' · '))}">${impact.count==null?'Not available':Number(impact.count).toLocaleString('en-GB')}</span>${impact.attributedForm&&impact.count!=null?` <span class="result-attribution">(${esc(impact.attributedForm)})</span>`:''}</div>`:'';
 return `<a class="result-card" data-citations="${impact?.count??''}" href="${esc(href)}"><h2>${isFamily?`<span class="family-marker">${groupedIndicator?'Group':'Family'}</span> `:''}${esc(o.name)}${o.acronym?` <span class="small-note">(${esc(o.acronym)})</span>`:''}</h2><p>${esc(o.primaryConstruct||o.subtype||o.approach)}</p><div class="result-meta"><div class="result-attribute"><strong>Collection:</strong> ${esc(scopeLabel)}</div><div class="result-attribute"><strong>Type:</strong> ${isFamily?`Related ${groupedIndicator?'indicators':'measures'} (${(o.memberOptions||[]).length} options)` :esc(typeLabel(o))}</div>${citations}${activeTranslationLanguage&&(o.translationLanguages||[]).includes(activeTranslationLanguage)?`<div class="result-attribute"><strong>Translation:</strong> ${esc(activeTranslationLanguage)}</div>`:''}</div></a>`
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
// Count only selections that the Clear filters action actually clears.
function showClearState(button,count){
 if(!button)return;
 button.classList.toggle('has-filters',count>0);
 button.textContent=count?`Clear filters (${count} active)`:'Clear filters';
}
function savedVisible(value){return Number.isSafeInteger(value)&&value>=60?Math.min(value,600):60;}
function translationChoices(all){return [...new Set(exactFormOptions(all).flatMap(o=>o.translationLanguages||[]))].sort((a,b)=>a.localeCompare(b,'en'));}
function languageMatches(o,lang){return !lang||(o.translationLanguages||[]).includes(lang);}
function drawLanguages(select,languages,forms,lang){
 if(!select)return;
 const counts=new Map();for(const o of forms)for(const l of o.translationLanguages||[])counts.set(l,(counts.get(l)||0)+1);
 select.innerHTML='<option value="">Any language</option>'+languages.map(l=>`<option value="${esc(l)}">${esc(l)} (${counts.get(l)||0})</option>`).join('');
 select.value=languages.includes(lang)?lang:'';
}
function updateLanguageURL(lang,scope){
 if(typeof history==='undefined'||typeof location.href!=='string')return;
 try{const url=new URL(location.href);if(lang){url.searchParams.set('language',lang);url.searchParams.set('scope',scope)}else if(url.searchParams.has('language')){url.searchParams.delete('language');url.searchParams.set('scope',scope)}else return;
 if(url.href!==location.href)history.replaceState(history.state,'',url.href)}catch(e){}
}

const selected={topic:new Set(),approach:new Set(),source:new Set(),population:new Set(),recall:new Set()};
const labels={topic:'Any topic',approach:'Any way to measure',source:'Any information source',population:'Any population or setting',recall:'Any recall or observation period'};
let options={
 topic:[],
 approach:[{value:'Instruments',label:'Instruments — questionnaires, scales and tasks'},{value:'Assessments & monitoring approaches',label:'Assessments & monitoring approaches'},{value:'Indicators & metrics',label:'Indicators & metrics'}],
 source:['The person themselves','An affected other or proxy','A clinician or practitioner','Behaviour or task performance','Records or existing data','Participants or stakeholders'].map(v=>({value:v,label:v})),
 population:['Adults','Children and young people','People who gamble','Affected others / family','General population / community','Treatment / support settings','Services, systems or places'].map(v=>({value:v,label:v})),
 recall:['Current / no retrospective recall','Up to 1 week','2–4 weeks','1–3 months','4–6 months','12 months','Lifetime','Varies / configurable','No fixed period / not applicable'].map(v=>({value:v,label:v}))};
function valsFor(o,key){if(key==='topic')return o.topicIds||[];if(key==='approach')return [o.approach].filter(Boolean);if(key==='source')return o.sourceTags||[];if(key==='population')return o.populationTags||[];if(key==='recall')return o.recallTags||[];return []}
function displayLabel(key,value){const x=options[key].find(o=>o.value===value);return x?x.label:value}
function matches(o,key){const wanted=[...selected[key]];return !wanted.length||wanted.some(v=>valsFor(o,key).includes(v))}
(async()=>{
 const all=(await loadCatalog()).filter(o=>o.chooser!==false);
 const taxonomy=await fetch('/MeasureGH/assets/discovery-taxonomy.json').then(r=>r.json());
 const saved=readDiscoveryState('choose'),params=new URLSearchParams(location.search);
 const language=document.querySelector('#chooseLanguage'),languages=translationChoices(all);
 const initialLanguage=saved?.language??params.get('language')??'';
 let lang=languages.includes(initialLanguage)?initialLanguage:'';
 const initialScope=saved?.scope??params.get('scope');
 const scope=document.querySelector('#chooseScope');scope.value=['GAMBLING_FOCUSED','BROADER','ALL'].includes(initialScope)?initialScope:'GAMBLING_FOCUSED';
 const results=document.querySelector('#chooseResults'),count=document.querySelector('#chooseCount'),more=document.querySelector('#chooseMore'),sort=document.querySelector('#chooseSort');let visible=savedVisible(saved?.visible);
 if(sort)sort.value=saved?.sort==='most-cited'?'most-cited':'default';
 function activeOptions(){return displayOptions(all,scope.value,false)}
 function refreshOptions(){
  const eligible=exactFormOptions(all).filter(o=>scope.value==='ALL'||o.measurementScope===scope.value);
  const available=new Set(eligible.flatMap(o=>o.topicIds||[]));
  options.topic=taxonomy.topics.filter(t=>available.has(t.id)&&(scope.value==='ALL'||t.scope===scope.value)).map(t=>({value:t.id,label:t.label}));
  for(const t of [...selected.topic])if(!available.has(t))selected.topic.delete(t);
 }
 function drawOptions(key){const box=document.querySelector(`details[data-key="${key}"] .option-list`);box.innerHTML=options[key].map(o=>`<label class="check-option"><input type="checkbox" value="${esc(o.value)}" ${selected[key].has(o.value)?'checked':''}><span>${esc(o.label)}</span></label>`).join('')}
 function drawSelected(key){const holder=document.querySelector(`[data-selected="${key}"]`),detail=document.querySelector(`details[data-key="${key}"]`),summary=detail.querySelector('summary'),vals=[...selected[key]];holder.innerHTML=vals.map(v=>`<button type="button" class="choice-chip" data-remove="${esc(key)}" data-value="${esc(v)}">${esc(displayLabel(key,v))}</button>`).join('');summary.textContent=vals.length===1?displayLabel(key,vals[0]):(vals.length?`${vals.length} selected`:labels[key])}
 function render(reset=false){
  if(reset)visible=60;
  const narrowed=Boolean(lang)||Object.values(selected).some(s=>s.size>0);
  showClearState(document.querySelector('#resetFilters'),Number(Boolean(lang))+Object.values(selected).reduce((n,s)=>n+s.size,0));
  activeTranslationLanguage=lang;
  const facetMatches=o=>Object.keys(selected).every(k=>matches(o,k));
  drawLanguages(language,languages,exactFormOptions(all).filter(o=>(scope.value==='ALL'||o.measurementScope===scope.value)&&facetMatches(o)),lang);
  let rows=displayOptions(all,scope.value,narrowed).filter(o=>facetMatches(o)&&languageMatches(o,lang));
  rows=orderedCollectionRows(rows,scope.value,sort?.value==='most-cited');
  count.textContent=`${rows.length} option${rows.length===1?'':'s'} match`;
  const shown=pageRows(rows,scope.value,visible),cards=groupedCards(shown,scope.value);
  results.innerHTML=cards?(scope.value==='ALL'?cards:`<div class="result-grid">${cards}</div>`):'<p class="empty">No matching options. Try changing the collection or removing a filter.</p>';
  more.hidden=shown.length>=rows.length;more.textContent=`Show more results (${shown.length} of ${rows.length})`;
  saveDiscoveryState('choose',{scope:scope.value,sort:sort?.value,visible,language:lang,selected:Object.fromEntries(Object.entries(selected).map(([k,v])=>[k,[...v]]))});
  updateLanguageURL(lang,scope.value);
 }
 for(const key of Object.keys(options)){if(key==='topic')continue;const available=new Set(all.flatMap(o=>valsFor(o,key)));options[key]=options[key].filter(o=>available.has(o.value))}
 refreshOptions();
 for(const key of Object.keys(selected)){const values=saved?.selected?.[key];if(Array.isArray(values))for(const v of values)if(options[key].some(o=>o.value===v))selected[key].add(v)}
 more.addEventListener('click',()=>{visible+=60;render()});
 for(const key of Object.keys(selected)){
  drawOptions(key);drawSelected(key);
  const detail=document.querySelector(`details[data-key="${key}"]`);
  detail.addEventListener('change',e=>{const cb=e.target.closest('input[type="checkbox"]');if(!cb)return;cb.checked?selected[key].add(cb.value):selected[key].delete(cb.value);drawSelected(key);render(true)})
 }
 document.querySelector('#chooserFilters').addEventListener('click',e=>{const b=e.target.closest('button[data-remove]');if(!b)return;const key=b.dataset.remove;selected[key].delete(b.dataset.value);drawOptions(key);drawSelected(key);render(true)});
 scope.addEventListener('change',()=>{refreshOptions();drawOptions('topic');drawSelected('topic');render(true)});
 sort?.addEventListener('change',()=>render(true));
 language?.addEventListener('change',()=>{lang=language.value;render(true)});
 document.querySelector('#resetFilters').addEventListener('click',()=>{lang='';for(const k of Object.keys(selected)){selected[k].clear();drawOptions(k);drawSelected(k)}render(true)});
 render();
})();
// Viewport-aware multi-selects. Keep native details/summary and checkbox semantics.
function initChooserDropdowns(){
 const sidebar=document.querySelector('#chooserFilters');
 const details=[...sidebar.querySelectorAll('details.multi-select')];
 const EDGE=8,GAP=6,MAX_HEIGHT=300,STICKY_TOP=30;
 let active=null,frame=0;
 function viewport(){
  const v=window.visualViewport;
  return {left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||document.documentElement.clientWidth,height:v?.height||document.documentElement.clientHeight};
 }
 function close(detail,restoreFocus=false){
  if(!detail)return;
  if(restoreFocus)detail.querySelector('summary').focus({preventScroll:true});
  detail.open=false;
  detail.classList.remove('dropdown-positioned');
  if(active===detail)active=null;
 }
 function layout(){
  const v=viewport(),bottom=v.top+v.height,right=v.left+v.width;
  // A sticky sidebar taller than the screen makes its lower controls unreachable.
  sidebar.classList.toggle('fits-viewport',sidebar.getBoundingClientRect().height<=v.height-STICKY_TOP-EDGE);
  if(!active||!active.open)return;
  const summary=active.querySelector('summary'),panel=active.querySelector('.multi-panel'),r=summary.getBoundingClientRect();
  if(r.bottom<=v.top||r.top>=bottom||r.right<=v.left||r.left>=right){close(active,panel.contains(document.activeElement));return;}
  const width=Math.min(r.width+2,v.width-2*EDGE);
  const left=Math.max(v.left+EDGE,Math.min(r.left-1,right-EDGE-width));
  panel.style.width=`${Math.max(1,width)}px`;
  const desired=Math.min(MAX_HEIGHT,panel.scrollHeight+2);
  const below=Math.max(0,bottom-EDGE-r.bottom-GAP),above=Math.max(0,r.top-v.top-EDGE-GAP);
  const upwards=below<desired&&above>below;
  const maxHeight=Math.min(MAX_HEIGHT,upwards?above:below);
  panel.style.maxHeight=`${Math.max(0,maxHeight)}px`;
  const height=panel.getBoundingClientRect().height;
  panel.style.left=`${left}px`;
  panel.style.top=`${upwards?Math.max(v.top+EDGE,r.top-GAP-height):r.bottom+GAP}px`;
  active.classList.add('dropdown-positioned');
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;layout()});}
 sidebar.classList.add('viewport-dropdowns');
 for(const detail of details){
  detail.addEventListener('toggle',()=>{
   if(detail.open){if(active&&active!==detail)close(active);active=detail;layout();}
   else {detail.classList.remove('dropdown-positioned');if(active===detail)active=null;schedule();}
  });
  detail.addEventListener('keydown',e=>{if(e.key==='Escape'&&detail.open){e.preventDefault();e.stopPropagation();close(detail,true);}});
  detail.addEventListener('focusout',e=>{if(detail.open&&e.relatedTarget&&!detail.contains(e.relatedTarget))close(detail);});
 }
 document.addEventListener('pointerdown',e=>{if(active&&!active.contains(e.target))close(active);});
 window.addEventListener('scroll',schedule,{passive:true,capture:true});
 window.addEventListener('resize',schedule,{passive:true});
 window.visualViewport?.addEventListener('resize',schedule,{passive:true});
 window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(schedule);
  observer.observe(sidebar);
  for(const detail of details){observer.observe(detail.querySelector('summary'));observer.observe(detail.querySelector('.option-list'));}
 }
 layout();
}
// The regression-test harness uses a minimal DOM without browser layout.
if(typeof window!=='undefined')initChooserDropdowns();
