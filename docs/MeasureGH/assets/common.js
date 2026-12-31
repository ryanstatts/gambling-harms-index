const BASE='/MeasureGH/';const RELEASE='V5.7.19';let CATALOG=[];let activeTranslationLanguage='';
const assetURL=name=>BASE+'assets/'+name+'?v='+RELEASE;
async function loadCatalog(){if(CATALOG.length)return CATALOG;CATALOG=await fetch(assetURL('catalog.json'),{cache:'default'}).then(r=>{if(!r.ok)throw Error('Catalogue unavailable');return r.json()});return CATALOG}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
function typeLabel(o){if(o.screeningRole==='Introductory questions')return 'Introductory question';if(o.screeningRole==='Population survey probes')return 'Population survey probe';return {'Instruments':'Instrument','Assessments & monitoring approaches':'Assessment / monitoring approach','Indicators & metrics':'Indicator / metric'}[o.approach]||o.approach||'Measurement option'}
function card(o){
 const href=o.href||`${BASE}measure/${o.slug}/`;
 const isFamily=o.entityType==='group',groupedIndicator=o.groupKind==='indicator_group';
 const scopeLabel=o.measurementScope==='GAMBLING_FOCUSED'?'Gambling-focused':o.measurementScope==='BROADER'?'Broader measure':'';
 const impact=o.academicImpact;
 const citations=impact?`<div class="result-attribute"><strong>Citations:</strong> <span title="${esc([impact.database,impact.retrievedDate?`retrieved ${impact.retrievedDate}`:''].filter(Boolean).join(' · '))}">${impact.count==null?'Not available':Number(impact.count).toLocaleString('en-GB')}</span>${impact.attributedForm&&impact.count!=null?` <span class="result-attribution">(${esc(impact.attributedForm)})</span>`:''}</div>`:'';
 return `<a class="result-card" data-citations="${impact?.count??''}" href="${esc(href)}"><h2>${isFamily?`<span class="family-marker">${groupedIndicator?'Group':'Family'}</span> `:''}${esc(o.name)}${o.acronym?` <span class="small-note">(${esc(o.acronym)})</span>`:''}</h2><p>${esc(o.primaryConstruct||o.subtype||o.approach)}</p><div class="result-meta"><div class="result-attribute"><strong>Collection:</strong> ${esc(scopeLabel)}</div><div class="result-attribute"><strong>Type:</strong> ${isFamily?`Related ${groupedIndicator?'indicators':'measures'} (${(o.memberOptions||[]).length} options)` :esc(typeLabel(o))}</div>${!isFamily&&o.lengthLabel?`<div class="result-attribute"><strong>Length:</strong> ${esc(o.lengthLabel)}</div>`:''}${citations}${activeTranslationLanguage&&(o.translationLanguages||[]).includes(activeTranslationLanguage)?`<div class="result-attribute"><strong>Documented translation:</strong> ${esc(activeTranslationLanguage)}</div>`:''}</div></a>`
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
