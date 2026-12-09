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
// The source of truth is the generated, workbook-synchronised catalogue.
// No hand-maintained prototype list; pagination is display-only, never exclusion.
(async()=>{
 const catalogue=await loadCatalog();
 // Compare individual approved forms, including those accessible via family pages.
 // Do not allow a family as a scored item; preserve approved exclusions for
 // reference frameworks and non-independent grouped indicators.
 const byId=new Map();
 for(const entry of catalogue){
   const forms=entry.entityType==='group'?(entry.memberOptions||[]):[entry];
   for(const form of forms)if(form.entityType==='measure'&&form.compareSelectable===true&&form.measureId){
     const existing=byId.get(form.measureId);
     if(!existing||(!existing.familyName&&form.familyName))byId.set(form.measureId,form);
   }
 }
 const all=[...byId.values()].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base'}));
 const search=document.querySelector('#compareSearch'),pick=document.querySelector('#pickResults'),
   count=document.querySelector('#compareCount'),more=document.querySelector('#compareMore'),
   familyBox=document.querySelector('#compareFamilies'),sel=document.querySelector('#selectedList'),
   selectedCount=document.querySelector('#selectedCount'),area=document.querySelector('#compareArea');
 const PAGE_SIZE=25,MAX_SELECTED=4;
 const paperRole={Original:'Original development/validation publication',
  'Probable original':'Original development/validation publication (?)',
  'Key validation':'Key validation publication',Foundational:'Foundational publication'};
 const impactHelp='Citations to the selected development, validation or foundational publication. Citation counts indicate academic reach, not measurement quality or the number of studies using the instrument. Coverage differs between citation databases.';
 function impactCell(o){
   const a=o.academicImpact;
   if(!a?.publication)return '—';
   const role=paperRole[a.role]||'Selected publication', link=a.url||a.lookupUrl;
   const count=a.count==null?'Not available':`${Number(a.count).toLocaleString('en-GB')} citation${a.count===1?'':'s'}`;
   let brief=a.publication;
   if(brief.length>135){
     const m=brief.match(/\((\d{4})\)\.\s*(.*)/);
     if(m){const first=brief.slice(0,m.index).split(';')[0].trim();const author=first.includes(',')?first.split(',')[0]:first.split(' ').at(-1);brief=`${author} (${m[1]}). ${m[2].slice(0,95)}${m[2].length>95?'…':''}`}
     else brief=brief.slice(0,130)+'…';
   }
   const pub=link?`<a href="${esc(link)}" title="${esc(a.publication)}" target="_blank" rel="noopener">${esc(brief)}</a>`:esc(brief);
   const uncertainty=a.role==='Probable original'?' title="Original attribution is provisional; the publication may not be the earliest development source."':'';
   const src=[a.database,a.retrievedDate?`retrieved ${a.retrievedDate}`:''].filter(Boolean).join(' · ');
   return `<strong title="${esc(impactHelp)}">${esc(count)}</strong><span class="impact-subnote"${uncertainty}>${esc(role)} · ${pub}</span>${src?`<span class="impact-subnote">${esc(src)}</span>`:''}`;
 }

 let visible=PAGE_SIZE,chosen=[];
 const bySlug=new Map(all.map(o=>[o.slug,o]));
 function picker(){
   const t=search.value.trim();
   const rows=all.filter(o=>!chosen.includes(o.slug)&&(!t||searchScore(o,t)>0));
   if(t)rows.sort((a,b)=>searchScore(b,t)-searchScore(a,t)||a.name.localeCompare(b.name));
   const shown=Math.min(visible,rows.length);
   count.textContent=`${rows.length} available option${rows.length===1?'':'s'}${t?' match':''} · showing ${shown} of ${rows.length}`;
   const full=chosen.length>=MAX_SELECTED;
   pick.innerHTML=rows.slice(0,visible).map(o=>`<button type="button" class="pick-item" data-s="${esc(o.slug)}" ${full?'disabled':''} aria-label="Add ${esc(o.name)} to comparison"><strong>${esc(o.name)}</strong>${o.acronym?` <span class="small-note">(${esc(o.acronym)})</span>`:''}<br><span class="small-note">${esc(o.primaryConstruct||o.subtype||o.approach)}${o.measurementScope==='GAMBLING_FOCUSED'?' · Gambling-focused':' · Broader'}${o.familyName?`<br>Family: ${esc(o.familyName)}`:''}</span></button>`).join('') || `<p class="empty">${t?'No matching options. Try another search.':'No further options to add.'}</p>`;
   more.hidden=shown>=rows.length;
   more.textContent=`Show ${Math.min(PAGE_SIZE,rows.length-shown)} more (${shown} of ${rows.length})`;
   // Family names participate in exact-form lookup above. Never send a user
   // away from Compare to resolve a family: the corresponding buttons are here.
   familyBox.innerHTML='';
 }
 function render(){
   selectedCount.textContent=`${chosen.length} of ${MAX_SELECTED}`;
   sel.innerHTML=chosen.map(s=>{const o=bySlug.get(s);return `<div class="selected-chip"><span>${esc(o.name)}</span><button type="button" data-r="${esc(s)}" aria-label="Remove ${esc(o.name)}">×</button></div>`}).join('');
   if(chosen.length<2){area.innerHTML='<p class="empty">Choose two or more options to compare.</p>';picker();return}
   const os=chosen.map(s=>bySlug.get(s));
   const fields=[['Collection','measurementScope'],['Approach','approach'],['Type','subtype'],['Primary outcome / construct','primaryConstruct'],['Population / setting','population'],['Information source','respondent'],['Intended use','intendedUse'],['Recall / window','recall'],['Administration','administration'],['Scoring / output / derivation','output'],['Access / licence','accessLicence'],['Academic impact','academicImpact']];
   area.innerHTML=`<p class="compare-swipe-hint">Comparison describes differences; it does not establish score equivalence, validity or permission to administer. Check the individual evidence and access notes. Scroll the table sideways to view every column.</p><table class="compare-table"><thead><tr><th scope="col">Feature</th>${os.map(o=>`<th scope="col"><a href="${esc(o.href)}">${esc(o.name)}</a></th>`).join('')}</tr></thead><tbody>${fields.map(([lab,k])=>`<tr><th scope="row">${lab}</th>${os.map(o=>`<td>${k==='academicImpact'?impactCell(o):esc(k==='measurementScope'?(o[k]==='GAMBLING_FOCUSED'?'Gambling-focused measures':'Broader measures used in gambling research'):(o[k]||'—'))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
   picker();
 }
 pick.addEventListener('click',e=>{
   const b=e.target.closest('button[data-s]');if(!b||b.disabled||chosen.length>=MAX_SELECTED)return;
   const slug=b.dataset.s;if(!bySlug.has(slug)||chosen.includes(slug))return;
   chosen.push(slug);search.value='';visible=PAGE_SIZE;render();
 });
 sel.addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(!b)return;chosen=chosen.filter(x=>x!==b.dataset.r);render()});
 search.addEventListener('input',()=>{visible=PAGE_SIZE;picker()});
 more.addEventListener('click',()=>{const priorHeight=pick.scrollHeight||0;visible+=PAGE_SIZE;picker();if(priorHeight)pick.scrollTop=Math.max(0,priorHeight-(pick.clientHeight||0)+8)});
 render();
})().catch(e=>{
 console.error('Compare catalogue could not load',e);
 const el=document.querySelector('#compareCount');
 if(el)el.textContent='Comparison options could not be loaded. Please reload this page.';
});
