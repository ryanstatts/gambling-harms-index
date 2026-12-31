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

const TOPIC_GUIDES=[{"slug": "gambling-related-harm", "title": "Measuring gambling-related harm", "description": "How gambling-harm measurement has evolved, influential measures, newer approaches and what reviews tell us.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-harm", "displayTitle": "Gambling-related harm", "tone": "harm", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"TriangleAlert\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/></svg></span>"}, {"slug": "gambling-problems-and-disorder", "title": "Measuring gambling problems and disorder", "description": "How gambling problems and disorder are identified, from population screens to clinical assessment.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-disorder", "displayTitle": "Gambling problems and disorder", "tone": "assessment", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"ClipboardList\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"M12 11h4\"/><path d=\"M12 16h4\"/><path d=\"M8 11h.01\"/><path d=\"M8 16h.01\"/></svg></span>"}, {"slug": "brief-screening-and-identification", "title": "Brief screening and identification of gambling harms", "description": "Introductory questions, brief screeners and survey probes for identifying gambling-related problems and harm.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-brief-screening", "displayTitle": "Brief screening and identification", "tone": "assessment", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"ListChecks\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M13 5h8\"/><path d=\"M13 12h8\"/><path d=\"M13 19h8\"/><path d=\"m3 17 2 2 4-4\"/><path d=\"m3 7 2 2 4-4\"/></svg></span>"}, {"slug": "gambling-urges-craving-and-control", "title": "Measuring gambling urges, craving and control", "description": "Understanding immediate urges, multidimensional craving and confidence in resisting gambling.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-urges", "displayTitle": "Gambling urges, craving and control", "tone": "psychological", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"Gauge\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m12 14 4-4\"/><path d=\"M3.34 19a10 10 0 1 1 17.32 0\"/></svg></span>"}, {"slug": "gambling-beliefs-cognitions-and-motives", "title": "Measuring gambling beliefs, cognitions and motives", "description": "What people believe about gambling, what they expect and the reasons they gamble.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-beliefs", "displayTitle": "Gambling beliefs, cognitions and motives", "tone": "psychological", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"Brain\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M12 18V5\"/><path d=\"M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4\"/><path d=\"M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5\"/><path d=\"M17.997 5.125a4 4 0 0 1 2.526 5.77\"/><path d=\"M18 18a4 4 0 0 0 2-7.464\"/><path d=\"M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517\"/><path d=\"M6 18a4 4 0 0 1-2-7.464\"/><path d=\"M6.003 5.125a4 4 0 0 0-2.526 5.77\"/></svg></span>"}, {"slug": "gambling-behaviour-and-expenditure", "title": "Measuring gambling behaviour and expenditure", "description": "Measuring frequency, spending and gambling patterns using surveys, diaries and transactions.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-behaviour", "displayTitle": "Gambling behaviour and expenditure", "tone": "expenditure", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"PoundSterling\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M18 7c0-5.333-8-5.333-8 0\"/><path d=\"M10 7v14\"/><path d=\"M6 21h12\"/><path d=\"M6 13h10\"/></svg></span>"}, {"slug": "gambling-harms-to-affected-others", "title": "Measuring gambling harms to affected others", "description": "Measuring the consequences of another person’s gambling for family, friends and other affected people.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-affected", "displayTitle": "Gambling harms to affected others", "tone": "harm", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"UsersRound\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M18 21a8 8 0 0 0-16 0\"/><circle cx=\"10\" cy=\"8\" r=\"5\"/><path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\"/></svg></span>"}, {"slug": "gambling-recovery-and-treatment-outcomes", "title": "Measuring recovery and treatment outcomes", "description": "Tracking symptom improvement, reduced harm, wellbeing and personally meaningful recovery.", "scope": "GAMBLING_FOCUSED", "topic_id": "gf-recovery", "displayTitle": "Recovery and treatment outcomes", "tone": "wellbeing", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"HeartHandshake\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762\"/></svg></span>"}, {"slug": "broader-health-wellbeing-and-quality-of-life", "title": "Measuring broader health, wellbeing and quality of life", "description": "Assessing health, wellbeing, quality of life and health utility in gambling research and evaluation.", "scope": "BROADER", "topic_id": "br-wellbeing", "displayTitle": "Broader health, wellbeing and quality of life", "tone": "wellbeing", "iconHtml": "<span class=\"topic-visual-icon\" aria-hidden=\"true\" data-icon=\"HeartPulse\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/><path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\"/></svg></span>"}];
const EDITORIAL_FEATURES={"family/gambling-behaviour-indicators": ["gambling-behaviour-and-expenditure"], "family/gambling-spending-loss-indicators": ["gambling-behaviour-and-expenditure"], "measure/adult-social-care-gambling-introductory-questions": ["brief-screening-and-identification"], "measure/affected-other-past-year-harm-single-item": ["brief-screening-and-identification"], "measure/bags": ["brief-screening-and-identification"], "measure/bbgs": ["gambling-problems-and-disorder", "brief-screening-and-identification"], "measure/bgmi": ["gambling-beliefs-cognitions-and-motives"], "measure/bpgs": ["brief-screening-and-identification"], "measure/bpgs-2": ["brief-screening-and-identification"], "measure/bpgs-3": ["brief-screening-and-identification"], "measure/bpgs-4": ["brief-screening-and-identification"], "measure/btdgmo": ["gambling-behaviour-and-expenditure"], "measure/core-10": ["gambling-recovery-and-treatment-outcomes", "broader-health-wellbeing-and-quality-of-life"], "measure/dghs-7": ["gambling-related-harm"], "measure/dsm5gddc": ["gambling-problems-and-disorder"], "measure/eq-5d": ["broader-health-wellbeing-and-quality-of-life"], "measure/finnish-ao-harm-checklist-2015": ["gambling-harms-to-affected-others"], "measure/finnish-ao-harm-checklist-2019": ["gambling-harms-to-affected-others"], "measure/finnish-cso-exposure-probe": ["brief-screening-and-identification"], "measure/fmi": ["gambling-harms-to-affected-others"], "measure/fs": ["broader-health-wellbeing-and-quality-of-life"], "measure/g-sas": ["gambling-urges-craving-and-control", "gambling-recovery-and-treatment-outcomes"], "measure/g-tlfb": ["gambling-behaviour-and-expenditure", "gambling-recovery-and-treatment-outcomes"], "measure/gabs": ["gambling-beliefs-cognitions-and-motives"], "measure/gacs": ["gambling-urges-craving-and-control"], "measure/gamcare-introductory-gambling-questions": ["brief-screening-and-identification"], "measure/gamtoms": ["gambling-recovery-and-treatment-outcomes"], "measure/gast-g": ["brief-screening-and-identification"], "measure/gb-tss-ao-personal-impact-probe": ["brief-screening-and-identification", "gambling-harms-to-affected-others"], "measure/gbq": ["gambling-beliefs-cognitions-and-motives"], "measure/gdit": ["gambling-problems-and-disorder"], "measure/geps": ["gambling-behaviour-and-expenditure"], "measure/gfa-r": ["gambling-beliefs-cognitions-and-motives"], "measure/gfs-b": ["gambling-recovery-and-treatment-outcomes"], "measure/gfs-sr": ["gambling-recovery-and-treatment-outcomes"], "measure/ghc": ["gambling-related-harm"], "measure/ghm-ghm-16": ["gambling-related-harm"], "measure/ghs-10": ["gambling-related-harm"], "measure/ghs-10-ao": ["gambling-harms-to-affected-others"], "measure/ghs-20": ["gambling-related-harm"], "measure/ghs-20-ao": ["gambling-harms-to-affected-others"], "measure/ghsi-10": ["gambling-related-harm"], "measure/ghsi-3": ["gambling-related-harm", "brief-screening-and-identification"], "measure/ghsi-7": ["gambling-related-harm"], "measure/ghsi-ao-10": ["gambling-harms-to-affected-others"], "measure/ghsi-ao-7": ["gambling-harms-to-affected-others"], "measure/ghsi-recovery": ["gambling-recovery-and-treatment-outcomes"], "measure/gmq": ["gambling-beliefs-cognitions-and-motives"], "measure/goes": ["gambling-beliefs-cognitions-and-motives"], "measure/gqols": ["gambling-recovery-and-treatment-outcomes", "broader-health-wellbeing-and-quality-of-life"], "measure/grcs": ["gambling-beliefs-cognitions-and-motives"], "measure/grseq": ["gambling-urges-craving-and-control"], "measure/gseq": ["gambling-urges-craving-and-control"], "measure/gsgb-close-person-gambling-gateway": ["brief-screening-and-identification"], "measure/gus": ["gambling-urges-craving-and-control"], "measure/icecap-a": ["gambling-recovery-and-treatment-outcomes", "broader-health-wellbeing-and-quality-of-life"], "measure/ipsos-gambleaware-ever-harm": ["gambling-related-harm"], "measure/k10": ["broader-health-wellbeing-and-quality-of-life"], "measure/lie-bet": ["brief-screening-and-identification"], "measure/mgq": ["gambling-beliefs-cognitions-and-motives"], "measure/nice-direct-gambling-concern-question": ["brief-screening-and-identification"], "measure/nlclip": ["brief-screening-and-identification"], "measure/nmlg": ["gambling-behaviour-and-expenditure"], "measure/nods": ["gambling-problems-and-disorder"], "measure/nods-clip": ["gambling-problems-and-disorder", "brief-screening-and-identification"], "measure/nods-clip2": ["brief-screening-and-identification"], "measure/nods-gd": ["gambling-problems-and-disorder"], "measure/nods-perc": ["brief-screening-and-identification"], "measure/nsc-desire": ["gambling-urges-craving-and-control"], "measure/nsw-legacy-harm-question": ["gambling-related-harm", "gambling-recovery-and-treatment-outcomes"], "measure/ois": ["brief-screening-and-identification"], "measure/partner-relative-regular-gambling-exposure": ["brief-screening-and-identification"], "measure/pct-income-lost": ["gambling-behaviour-and-expenditure"], "measure/pg-fim-fm": ["gambling-harms-to-affected-others"], "measure/pg-sois": ["gambling-harms-to-affected-others"], "measure/pg-vac-pgvac": ["gambling-urges-craving-and-control"], "measure/pg-ybocs": ["gambling-urges-craving-and-control"], "measure/pgsi": ["gambling-problems-and-disorder"], "measure/pgsi-sf-pgsi-mini-screen": ["gambling-problems-and-disorder", "brief-screening-and-identification"], "measure/pwi-a": ["broader-health-wellbeing-and-quality-of-life"], "measure/rigd": ["gambling-recovery-and-treatment-outcomes"], "measure/sci-gd": ["gambling-problems-and-disorder"], "measure/sf-12": ["broader-health-wellbeing-and-quality-of-life"], "measure/sf-36": ["broader-health-wellbeing-and-quality-of-life"], "measure/sf-6dv2-hus": ["broader-health-wellbeing-and-quality-of-life"], "measure/sghs-cso": ["gambling-harms-to-affected-others"], "measure/sogs": ["gambling-problems-and-disorder"], "measure/swelogs-ao-exposure-probe": ["brief-screening-and-identification"], "measure/swls": ["broader-health-wellbeing-and-quality-of-life"], "measure/thomas-family-inclusive-gambling-enquiry": ["brief-screening-and-identification"], "measure/whoqol-bref": ["broader-health-wellbeing-and-quality-of-life"]};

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
// Explore full-text search is derived from rendered, public exact-form pages.
// Compare keeps its existing name/acronym/topic lookup and eligibility rules.
let PUBLIC_SEARCH=new Map();
function fullNorm(value){return String(value??'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ')}
async function loadPublicSearch(all){
 const data=await fetch(assetURL('public-search.json'),{cache:'default'}).then(r=>{if(!r.ok)throw Error('Full-text index unavailable');return r.json()});
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid public index');
 const forms=exactFormOptions(all);
 if(forms.some(o=>typeof data[o.slug]!=='string'||!data[o.slug]))throw Error('Incomplete public index');
 PUBLIC_SEARCH=new Map(forms.map(o=>[o.slug,fullNorm(data[o.slug])]));
}
function publicWord(hay,word){
 // Short words and acronyms require whole-token matching (with a simple plural allowance for four-letter words). Longer words may
 // match within a word (sleep/sleeping, Parkinson/Parkinsonian).
 return word.length>=5?hay.includes(word):wholePhrase(hay,word)||((word.length===4)&&wholePhrase(hay,word+'s'));
}
function discoveryScore(o,query){
 const q=fullNorm(query);if(!q)return 0;
 const named=searchScore(o,query);if(named>=35)return named;
 const words=q.split(' ');
 const meta=fullNorm(searchText(o));
 const page=PUBLIC_SEARCH.get(o.slug)||'';
 if(wholePhrase(meta,q))return 32;
 if(wholePhrase(page,q))return 30;
 if(words.length>1&&words.every(w=>publicWord(meta,w)))return 28;
 if(words.every(w=>publicWord(meta,w)||publicWord(page,w)))return words.length>1?22:18;
 return named;
}

 const paperRole={Original:'Original development/validation publication',
  'Probable original':'Original development/validation publication (?)',
  'Key validation':'Key validation publication',Foundational:'Foundational publication'};
 const impactHelp='How often other publications have cited the selected paper. A higher count does not mean the measure is better or that more studies used it. Counts can differ between databases.';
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

function formAccessCell(o){
   const link=o.formAccess;
   return link&&/^https?:\/\//i.test(link.url)?'<a class="compare-form-link" href="'+esc(link.url)+'" target="_blank" rel="noopener">'+esc(link.label)+' ↗</a>':'—';
 }
function comparisonTable(os){
   const fields=[['Collection','measurementScope'],['Approach','approach'],['Type','subtype'],['Length / structure','lengthLabel'],['Primary outcome / construct','primaryConstruct'],['Population / setting','population'],['Information source','respondent'],['Intended use','intendedUse'],['Recall / window','recall'],['Administration','administration'],['Scoring / output / derivation','output'],['Questionnaire / form','formAccess'],['Access / licence','accessLicence'],['Academic impact','academicImpact']];
   return `<p class="compare-swipe-hint">Comparison describes differences; it does not establish score equivalence, validity or permission to administer. Check the individual evidence and access notes. Scroll the table sideways to view every column.</p><div class="compare-scroll" tabindex="0" role="region" aria-label="Scrollable comparison table"><table class="compare-table"><thead><tr><th scope="col">Feature</th>${os.map(o=>`<th scope="col"><a href="${esc(o.href)}">${esc(o.name)}</a></th>`).join('')}</tr></thead><tbody>${fields.map(([lab,k])=>`<tr><th scope="row">${lab}</th>${os.map(o=>`<td>${k==='academicImpact'?impactCell(o):k==='formAccess'?formAccessCell(o):esc(k==='measurementScope'?(o[k]==='GAMBLING_FOCUSED'?'Gambling-focused measures':'Broader measures used in gambling research'):(o[k]||'—'))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/* Unified discovery: exact-form search/facets, family browse, and a shared shortlist. */
(async()=>{
 const $=s=>document.querySelector(s);
 const q=$('#q'),sort=$('#exploreSort'),language=$('#exploreLanguage'),results=$('#results'),more=$('#exploreMore');
 const params=new URLSearchParams(location.search);
 q.value=params.get('q')||'';
 const disclosure=$('#discoveryFilters'),discoveryPanel=$('.discovery-panel'),searchField=$('#discoverySearch');
 const saved=history.state?.measureGHUnified;
 let quickMode=params.get('quick')==='1';
 function updateDisclosureLabel(){ $('#discoveryFilterToggleText').textContent=disclosure.open?'Hide filters':'Show filters'; }
 disclosure.open=typeof saved?.filtersOpen==='boolean'?saved.filtersOpen:!quickMode;
 if(quickMode)discoveryPanel.insertBefore(searchField,$('#resultOverview'));
 updateDisclosureLabel();
 function updateSearchHeading(){
   const term=q.value.trim(),panel=$('#activeSearchSummary'),heading=$('#activeSearchText');
   const label=term?'Searching for '+term:'';
   if(heading.textContent!==label)heading.textContent=label;
   panel.hidden=!term;
 }
 updateSearchHeading();
 const [all,taxonomy]=await Promise.all([loadCatalog(),fetch(assetURL('discovery-taxonomy.json'),{cache:'default'}).then(r=>{if(!r.ok)throw Error('Taxonomy unavailable');return r.json()})]);
 let indexState='idle';
 function ensureSearchIndex(){
   if(indexState!=='idle')return;
   indexState='loading';
   loadPublicSearch(all).then(()=>{indexState='ready'},e=>{indexState='failed';console.warn('Full-text search unavailable',e)}).then(()=>{if(q.value.trim())render(false)});
 }
 const forms=exactFormOptions(all);
 const bySlug=new Map(forms.filter(o=>o.entityType==='measure'&&o.compareSelectable===true&&o.measureId).map(o=>[o.slug,o]));
 const shortlist=window.MeasureGHShortlist;
 const scopes=['GAMBLING_FOCUSED','BROADER','ALL'];
 const keys=['topic','approach','population','perspective','recall','length','setting','source'];
 const identityKeys=['population','perspective','recall','length','setting','source'];
 const facetLabels={population:'Any age group',perspective:'Any perspective',recall:'Any time period',length:'Any length',setting:'Any setting',source:'Any information source'};
 const choices={
  approach:['Instruments','Assessments & monitoring approaches','Indicators & metrics'],
  population:['Adults','Children and adolescents'],
  perspective:['People who gamble','Affected others','Reporting on another person','General / other groups','Service or population-level outcomes'],
  recall:['Current / immediate','Up to 1 week','2–4 weeks / about 1 month','1–3 months (over 1 month)','4–6 months','7–12 months (past year)','More than 12 months','Lifetime','Earlier life / childhood','Varies / configurable','No fixed period / not applicable'],
  length:['1 item','2–3 items','4–5 items','6–10 items','11–20 items','21–50 items','51+ items','Variable / branching'],
  setting:['General population / community','Clinical / treatment','Support / community services','Education / student settings','Research','Services, systems or places'],
  source:['Self-report','Proxy / informant report','Clinician / practitioner assessment','Behaviour / task performance','Records / existing data','Observer / evaluator rating']
 };
 const valsFor=(o,k)=>k==='topic'?(o.topicIds||[]):k==='approach'?[o.approach]:(o[k+'Tags']||[]);
 // Keep the audited length choices in a stable order; never make the dropdown silently empty.
 // Reject old/incomplete catalogue schemas instead of treating missing item counts as zero.
 const lengthAvailable=forms.length>0&&forms.every(o=>Array.isArray(o.lengthTags))&&forms.some(o=>o.lengthTags.length>0);
 for(const k of Object.keys(choices)){if(k==='length')continue;const present=new Set(forms.flatMap(o=>valsFor(o,k)));choices[k]=choices[k].filter(v=>present.has(v))}
 if(!lengthAvailable)choices.length=[];
 const topics=taxonomy.topics;
 const topicLabel=id=>topics.find(t=>t.id===id)?.label||id;
 const languages=translationChoices(all);
 const validSorts=['default','featured','most-cited','alphabetical'];
 let scope=scopes.includes(params.get('scope'))?params.get('scope'):'GAMBLING_FOCUSED';
 let selected=Object.fromEntries(keys.map(k=>[k,new Set(params.getAll(k).filter(v=>k==='topic'?topics.some(t=>t.id===v&&(scope==='ALL'||t.scope===scope)):choices[k].includes(v)))]));
 // The empty approach set means all types, not zero types. This keeps the
 // default grouped browsing state and makes selecting every type equivalent to Clear.
 const normaliseApproach=()=>{if(selected.approach.size===choices.approach.length)selected.approach.clear()};
 normaliseApproach();
 let lang=languages.includes(params.get('language'))?params.get('language'):'';
 sort.value=validSorts.includes(params.get('sort'))?params.get('sort'):'default';
 let visible=Number.isInteger(saved?.visible)?Math.min(600,Math.max(24,saved.visible)):24;
 let compareOpen=params.get('view')==='compare';
 let chosen=(saved?shortlist.read():params.has('compare')?params.getAll('compare').flatMap(s=>s.split(',')):shortlist.read()).filter(s=>bySlug.has(s));
 chosen=[...new Set(chosen)].slice(0,4);

 function syncURL(){
   const u=new URL(location.href);for(const k of ['scope','q','quick','language','sort','compare','view',...keys])u.searchParams.delete(k);
   if(scope!=='GAMBLING_FOCUSED')u.searchParams.set('scope',scope);
   if(q.value.trim())u.searchParams.set('q',q.value.trim());
   if(quickMode)u.searchParams.set('quick','1');
   keys.forEach(k=>selected[k].forEach(v=>u.searchParams.append(k,v)));
   if(lang)u.searchParams.set('language',lang);
   if(sort.value!=='default')u.searchParams.set('sort',sort.value);
   chosen.forEach(s=>u.searchParams.append('compare',s));if(compareOpen)u.searchParams.set('view','compare');
   try{history.replaceState({...history.state,measureGHUnified:{visible,scrollY:window.scrollY,filtersOpen:disclosure.open}},'',u);shortlist.remember()}catch{}
 }
 function saveScroll(){try{history.replaceState({...history.state,measureGHUnified:{visible,scrollY:window.scrollY,filtersOpen:disclosure.open}},'')}catch{}}
 window.addEventListener('pagehide',saveScroll);
 disclosure.addEventListener('toggle',()=>{updateDisclosureLabel();saveScroll()});
 function clearKeyword(){
   q.value='';
   if(quickMode){
     quickMode=false;disclosure.open=true;discoveryPanel.insertBefore($('#resultOverview'),searchField);discoveryPanel.insertBefore(disclosure,searchField);updateDisclosureLabel();
   }
 }
 const match=(o,k)=>!selected[k].size||valsFor(o,k).some(v=>selected[k].has(v));
 const inScope=(o,sc=scope)=>sc==='ALL'||o.measurementScope===sc;
 const filtersMatch=(o,skip='')=>{
   // Reference frameworks remain browsable, but exact public variants do
   // not inherit the old chooser gate. Each active facet must match this form.
   if(o.facetEligible===false&&identityKeys.some(k=>k!==skip&&selected[k].size))return false;
   return keys.every(k=>k===skip||match(o,k))&&(skip==='language'||languageMatches(o,lang));
 };
 function updateFacetChips(){
   const pieces=[];
   if(q.value.trim()&&!quickMode)pieces.push(['q','',q.value.trim()]);
   keys.forEach(k=>selected[k].forEach(v=>pieces.push([k,v,k==='topic'?topicLabel(v):v])));
   if(lang)pieces.push(['language',lang,lang]);
   $('#activeFilters').innerHTML=pieces.map(([k,v,label])=>`<button type="button" class="choice-chip" data-remove="${esc(k)}" data-value="${esc(v)}" aria-label="Remove filter: ${esc(label)}">${esc(label)} <span aria-hidden="true">×</span></button>`).join('');
   showClearState($('#resetExplore'),pieces.length+Number(quickMode&&Boolean(q.value.trim())));
   for(const k of [...keys,'language','q']){
     const active=k==='language'?Boolean(lang):k==='q'?Boolean(q.value.trim()):selected[k].size>0;
     $('#clearFacet-'+k).hidden=!active||(quickMode&&k==='q');
     if(k==='language')language.dataset.active=String(active);
     else if(k==='q')q.dataset.active=String(active);
     else if(k==='approach')$('#approachOptions').dataset.active=String(active);
     else if(k!=='topic')$(`details[data-key="${k}"]`).dataset.active=String(active);
   }
   const activeFacetCount=keys.reduce((n,k)=>n+selected[k].size,0)+Number(Boolean(lang));
   const activeCount=activeFacetCount+Number(Boolean(q.value.trim()));
   $('#filterStatus').hidden=quickMode&&!activeFacetCount;
   const scopeLabel=scope==='ALL'?'All measures':scope==='BROADER'?'Broader measures':'Gambling-focused measures';
   $('#discoveryFilterState').textContent=scopeLabel+(activeCount?' · '+activeCount+' selection'+(activeCount===1?'':'s')+' active':'');
   const extraCount=identityKeys.reduce((n,k)=>n+selected[k].size,0)+Number(Boolean(lang));
   $('#extraFilterSummary').textContent='More filters'+(extraCount?' ('+extraCount+' active)':'');
 }
 function updateFacets(score,term){
   syncCollections();
   const topicCandidates=forms.filter(o=>inScope(o)&&filtersMatch(o,'topic')&&(!term||score(o)>0));
   const counts=new Map();for(const o of topicCandidates)for(const t of o.topicIds||[])counts.set(t,(counts.get(t)||0)+1);
   $('#topicOptions').innerHTML=topics.filter(t=>scope==='ALL'||scope===t.scope).map(t=>{
     const active=selected.topic.has(t.id),n=counts.get(t.id)||0;
     return `<button type="button" data-topic="${esc(t.id)}" aria-pressed="${active}" ${!n&&!active?'disabled':''}><span>${esc(t.label)}</span><span class="topic-count" aria-label="${n} matching forms">${n}</span></button>`;
   }).join('');
   // Keep actual native checkboxes visible and selected in the unrestricted state.
   for(const input of document.querySelectorAll('#approachOptions input[data-approach]')){
     input.checked=!selected.approach.size||selected.approach.has(input.value);
     input.disabled=input.checked&&selected.approach.size===1;
   }
   for(const [k,values] of Object.entries(choices)){
     if(k==='approach')continue;
     const detail=$(`details[data-key="${k}"]`),summary=detail.querySelector('summary');
     if(k==='length'&&!lengthAvailable){
       summary.textContent='Item counts unavailable';
       summary.setAttribute('aria-label','Number of items: unavailable');
       detail.querySelector('.option-list').innerHTML='<p class="facet-empty" role="status">Item counts could not be loaded. Reload the page or use the latest complete website download.</p>';
       continue;
     }
     const vals=[...selected[k]];
     summary.textContent=vals.length===1?vals[0]:vals.length?vals.length+' selected':facetLabels[k];
     summary.setAttribute('aria-label',detail.closest('.facet-field').querySelector('h2').textContent+': '+summary.textContent);
     summary.removeAttribute('aria-labelledby');
     const fieldCandidates=forms.filter(o=>inScope(o)&&filtersMatch(o,k)&&(!term||score(o)>0)&&(!identityKeys.includes(k)||o.facetEligible!==false));
     const fieldCounts=new Map();for(const o of fieldCandidates)for(const v of valsFor(o,k))fieldCounts.set(v,(fieldCounts.get(v)||0)+1);
     detail.querySelector('.option-list').innerHTML=values.map(v=>`<label class="check-option"><input type="checkbox" value="${esc(v)}" ${selected[k].has(v)?'checked':''}><span>${esc(v)} <span class="small-note">(${fieldCounts.get(v)||0})</span></span></label>`).join('');
   }
   drawLanguages(language,languages,forms.filter(o=>inScope(o)&&filtersMatch(o,'language')&&(!term||score(o)>0)),lang);
 }
 // Routes distinguish families from individual, independently reviewed forms.
 const featuredGuides=new Map(TOPIC_GUIDES.map(g=>[g.slug,g]));
 const routeKey=o=>String(o.href||'').slice(BASE.length).replace(/\/$/,'');
 const directFeatures=o=>EDITORIAL_FEATURES[routeKey(o)]||[];
 function featureInfo(o){
   const own=directFeatures(o);
   const members=o.entityType==='group'?(o.matchingMembers||o.memberOptions||[]).filter(m=>directFeatures(m).length):[];
   const guides=[...new Set([...own,...members.flatMap(directFeatures)])].map(id=>featuredGuides.get(id)).filter(Boolean);
   return {kind:own.length?'direct':members.length?'contains':'',guides,members};
 }
 const featured=o=>Boolean(featureInfo(o).kind);
 function featureBadge(info){
   if(!info.kind)return '';
   const label=info.kind==='direct'?'Featured in topic summary':'Includes featured measures';
   const link=(g,text)=>`<a class="featured-badge" href="${esc(BASE+'topics/'+g.slug+'/')}" title="${esc('Read topic summary: '+g.title)}" aria-label="${esc(label+': '+g.title)}">${esc(text)} <span aria-hidden="true">→</span></a>`;
   if(info.guides.length)return `<div class="featured-links"><span class="featured-label">${info.kind==='direct'?'Featured in topic summaries:':'Includes featured measures in:'}</span>${info.guides.map(g=>link(g,g.title)).join('')}</div>`;
   return '';
 }
 function wrappedCard(o,family=false){
   const group=o.entityType==='group';
   const info=featureInfo(o);
   const html=family?familyCard(o):card(o);
   const translationLink=!group&&!family&&activeTranslationLanguage&&(o.translationLanguages||[]).includes(activeTranslationLanguage)?
     '<a class="result-translation-link" href="'+esc(o.href+'#translations')+'">View translation evidence →</a>':'';
   const compareButton=f=>`<button type="button" class="compare-toggle" data-compare="${esc(f.slug)}" aria-label="Add ${esc(f.name)} to comparison" aria-pressed="false">＋ Compare</button>`;
   let add=bySlug.has(o.slug)&&!group?`<div class="result-action">${compareButton(o)}</div>`:'';
   if(group&&!family){
     const members=(o.memberOptions||[]).filter(m=>bySlug.has(m.slug)&&inScope(m));
     if(members.length)add=`<details class="family-compare-options"><summary>Compare individual forms (${members.length})</summary><div class="family-compare-list">${members.map(m=>`<div class="family-compare-row"><a href="${esc(m.href)}">${esc(m.acronym||m.name)}${directFeatures(m).length?'<span class="member-featured">Featured</span>':''}</a>${compareButton(m)}</div>`).join('')}</div></details>`;
   }
   return `<article class="discovery-result${info.kind?' featured-result':''}" data-featured="${info.kind}">${featureBadge(info)}${html}${translationLink}${add}</article>`;
 }
 // All collections share one ranked grid. Separate collection sections would
 // put lower-ranking results ahead of exact matches or featured measures in
 // the other collection. The card retains the existing collection label.
 function renderRows(rows){return rows.length?`<div class="result-grid">${rows.map(o=>wrappedCard(o)).join('')}</div>`:''}
 const alphabetical=(a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||String(a.href).localeCompare(String(b.href),'en');
 const citationCount=o=>o?.academicImpact?.count==null?-1:Number(o.academicImpact.count);
 const citations=(a,b)=>citationCount(b)-citationCount(a)||alphabetical(a,b);
 const featureOrder=(a,b)=>Number(featured(b))-Number(featured(a))||citations(a,b);
 function updateSortUI(term){
   const hasTerm=Boolean(term),option=$('#explicitFeaturedOption');
   $('#defaultSortOption').textContent=hasTerm?'Relevance':'Featured first';
   option.hidden=!hasTerm;option.disabled=!hasTerm;
   if(!hasTerm&&sort.value==='featured')sort.value='default';
   $('#sortExplanation').textContent=sort.value==='most-cited'?'Citation counts, highest first; unavailable counts last.':sort.value==='alphabetical'?'Measure names, A–Z.':sort.value==='featured'||!hasTerm?'Featured measures first, then others; each by citation count, with unavailable counts last.': 'Direct names first, then the main form of an exact family name or acronym; featured status and citations break ties.';
 }
 function order(rows,score,term){
   const compare=sort.value==='most-cited'?citations:sort.value==='alphabetical'?alphabetical:sort.value==='featured'||!term?featureOrder:(a,b)=>score(b)-score(a)||featureOrder(a,b);
   return rows.sort(compare);
 }
 function computeSearch(term){
   const scores=new Map(term?forms.map(o=>[o.measureId,discoveryScore(o,term)]):[]);
   // Preserve the previous family-name lookup: an exact family-name hit
   // also makes its own exact member forms discoverable.
   if(term){
     for(const g of all.filter(o=>o.entityType==='group'&&searchScore(o,term)>=72)){
       for(const f of g.memberOptions||[])if(!scores.get(f.measureId))scores.set(f.measureId,71);
     }
     // Exact names still score 120. An exact family name or parenthetical
     // acronym gives its already designated main form 119, above derivatives.
     const query=searchNorm(term);
     for(const g of all.filter(o=>o.entityType==='group'&&o.defaultFormId)){
       const acronym=String(g.name||'').match(/\(([^()]*)\)\s*$/);
       const aliases=acronym?acronym[1].split(/[/,;]/).map(searchNorm):[];
       if(searchNorm(g.name)===query||aliases.includes(query)){
         scores.set(g.defaultFormId,Math.max(119,scores.get(g.defaultFormId)||0));
       }
     }
   }
   return o=>scores.get(o.measureId)||0;
 }
 // Only direct topic selections or recognisable, specific topic-name searches
 // trigger a guide. Do not treat arbitrary keywords in measure descriptions as
 // evidence that a user needs one particular editorial summary.
 const guideAliases={
   'gf-harm':['gambling harm','gambling related harm','harm from gambling'],
   'gf-disorder':['gambling disorder','problem gambling','gambling problems'],
   'gf-brief-screening':['brief screening','gambling screening','gambling harm screening'],
   'gf-behaviour':['gambling behaviour','gambling spending','gambling expenditure'],
   'gf-urges':['gambling urge','gambling urges','gambling craving','gambling control'],
   'gf-beliefs':['gambling beliefs','gambling cognitions','gambling motives'],
   'gf-recovery':['gambling recovery','gambling treatment outcomes','recovery and treatment outcomes'],
   'gf-affected':['affected others','gambling affected others','gambling harm to affected others'],
   'br-wellbeing':['wellbeing','well being','quality of life','health and wellbeing','health related quality of life']
 };
 const guideKey=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\bharms\b/g,'harm').replace(/^measuring /,'');
 function renderGuides(term){
   const query=guideKey(term);
   const direct=TOPIC_GUIDES.filter(g=>{
     if(scope!=='ALL'&&g.scope!==scope)return false;
     if(selected.topic.size)return selected.topic.has(g.topic_id);
     return query&&[g.title,topicLabel(g.topic_id),...(guideAliases[g.topic_id]||[])].some(label=>guideKey(label)===query);
   });
   const affected=TOPIC_GUIDES.find(g=>g.topic_id==='gf-affected');
   const guides=[...direct];
   if(selected.perspective.has('Affected others')&&direct.some(g=>g.topic_id==='gf-harm')&&affected&&!guides.includes(affected))guides.push(affected);
   const panel=$('#topicGuides');
   const html=guides.length?`<p class="topic-guide-label">${guides.length===1?'Related topic summary':'Related topic summaries'}</p><div class="topic-guide-list">${guides.map(g=>`<a class="topic-guide-link topic-tone-${esc(g.tone)}" href="${esc(BASE+'topics/'+g.slug+'/')}">${g.iconHtml}<span class="topic-guide-copy"><strong>${esc(g.displayTitle)}</strong><span class="guide-description">${esc(g.description)}</span><span class="guide-cta">Read topic summary →</span></span></a>`).join('')}</div>`:'';
   if(panel.innerHTML!==html)panel.innerHTML=html;
   panel.hidden=!guides.length;
 }
 function render(reset=false){
   if(reset)visible=24;
   const term=q.value.trim();
   if(term&&(indexState==='idle'||indexState==='loading')){
     syncCollections();ensureSearchIndex();
     updateSearchHeading();updateSortUI(term);updateFacetChips();renderGuides(term);
     $('#count').textContent='Searching…';
     $('#overviewCount').textContent='Searching…';$('#overviewExact').textContent='';
     $('#resultDetail').textContent='Loading full-text search.';
     $('#viewResults').disabled=true;more.hidden=true;
     $('#lifetimeNote').hidden=!selected.recall.has('Lifetime');
     results.innerHTML='<p class="empty" role="status">Searching the measure descriptions and evidence…</p>';
     syncURL();renderShortlist(false);return;
   }
   const score=computeSearch(term);
   updateSearchHeading();updateSortUI(term);updateFacets(score,term);updateFacetChips();renderGuides(term);
   activeTranslationLanguage=lang;
   const narrowed=Boolean(term||lang||keys.some(k=>selected[k].size));
   let rows=displayOptions(all,scope,narrowed).filter(o=>filtersMatch(o)&&(!term||score(o)>0));
   rows=order(rows,score,term);
   let familyRows=[];
   if(term){
     familyRows=all.filter(o=>o.entityType==='group').map(g=>{
       const matched=(g.memberOptions||[]).filter(f=>inScope(f)&&filtersMatch(f)&&score(f)>0);
       return matched.length?{...g,matchingCount:matched.length,matchingMembers:matched}:null;
     }).filter(Boolean).sort((a,b)=>searchScore(b,term)-searchScore(a,term)||Number(featured(b))-Number(featured(a))||alphabetical(a,b));
   }
   let fallback=[];
   if((term||lang)&&scope!=='ALL')fallback=order(forms.filter(o=>!inScope(o)&&filtersMatch(o)&&(!term||score(o)>0)),score,term);
   const shown=rows.slice(0,visible),groupCount=rows.filter(o=>o.entityType==='group').length;
   $('#count').textContent=`${rows.length} matching ${groupCount?(rows.length===1?'option':'options'):(rows.length===1?'measure or form':'measures or forms')}`;
   // A browse card may represent several exact forms; count unique form IDs,
   // not summed family membership (a form can appear in more than one group).
   const representedCount=groupCount?exactFormOptions(rows).filter(o=>inScope(o)).length:rows.length;
   $('#overviewCount').textContent=$('#count').textContent;
   $('#overviewExact').textContent=groupCount?representedCount+' individual measures and forms':'';
   $('#viewResults').disabled=false;
   $('#lifetimeNote').hidden=!selected.recall.has('Lifetime');
   $('#resultDetail').textContent=[groupCount?`${representedCount} individual measures and forms represented (related forms grouped)`:'',`Showing ${shown.length} of ${rows.length}`,familyRows.length?`${familyRows.length} related families below`:'',indexState==='failed'&&term?'Full-text search temporarily unavailable; results use names and catalogue information only.':''].filter(Boolean).join(' · ');
   const familySection=familyRows.length?`<section class="collection-results family-search-results"><h3>Related measure families (${familyRows.length})</h3><p class="small-note">Open a family to see its forms and differences.</p><div class="result-grid">${familyRows.map(g=>wrappedCard(g,true)).join('')}</div></section>`:'';
   results.innerHTML=renderRows(shown)||( '<div class="empty"><strong>No matching options in this collection.</strong><p>Try removing a filter or changing the collection. This does not establish that no such measure exists.</p></div>');
   results.innerHTML+=familySection;
   if(fallback.length)results.innerHTML+=`<section class="collection-results related-collection"><h3>Matches in the other collection (${fallback.length})</h3><p class="small-note">Outside your selected collection. <button class="quiet-button" type="button" data-all-collections>View both collections</button></p>${renderRows(fallback.slice(0,12))}</section>`;
   more.hidden=shown.length>=rows.length;
   more.textContent=`Show more results (${shown.length} of ${rows.length})`;
   syncURL();renderShortlist(false);
 }
 function renderShortlist(updateTable=true){
   const full=chosen.length>=4;
   for(const b of document.querySelectorAll('[data-compare]')){
     const yes=chosen.includes(b.dataset.compare),name=bySlug.get(b.dataset.compare).name;
     b.setAttribute('aria-pressed',String(yes));b.setAttribute('aria-label',(yes?'Remove ':'Add ')+name+(yes?' from comparison':' to comparison'));
     b.textContent=yes?'✓ Added':'＋ Compare';b.disabled=full&&!yes;b.title=full&&!yes?'Shortlist is full':'';
   }
   const tray=$('#comparisonTray');tray.hidden=!chosen.length;
   document.body.classList.toggle('with-shortlist',chosen.length>0);
   $('#selectedCount').textContent=`${chosen.length} of 4 selected`;
   $('#selectedList').innerHTML=chosen.map(s=>{const o=bySlug.get(s);return `<div class="tray-item"><span>${esc(o.acronym||o.name)}</span><button type="button" data-remove-compare="${esc(s)}" aria-label="Remove ${esc(o.name)} from shortlist">×</button></div>`}).join('');
   $('#trayNote').textContent=full?'Shortlist full. Remove an option to add another.':chosen.length===1?'Select another measure to compare.':'';
   $('#showComparison').disabled=chosen.length<2;$('#showComparison').textContent=`Compare ${chosen.length} measure${chosen.length===1?'':'s'}`;
   $('#comparisonPanel').hidden=!compareOpen;
   if(updateTable||compareOpen)$('#compareArea').innerHTML=chosen.length<2?'<p class="empty">Select at least two eligible measures from the results below.</p>':comparisonTable(chosen.map(s=>bySlug.get(s)));
   document.documentElement.style.setProperty('--tray-height',tray.offsetHeight+'px');
 }
 function changeShortlist(next){shortlist.write(next)}
 // Persist a validated deep link before listeners are registered.
 shortlist.write(chosen);
 window.addEventListener('measuregh-shortlist',()=>{chosen=shortlist.read().filter(s=>bySlug.has(s));syncURL();renderShortlist()});
 window.addEventListener('pageshow',e=>{if(e.persisted){chosen=shortlist.read().filter(s=>bySlug.has(s));syncURL();renderShortlist()}});
 function changeScope(next){scope=next;for(const t of selected.topic)if(scope!=='ALL'&&topics.find(x=>x.id===t)?.scope!==scope)selected.topic.delete(t);render(true)}
 function syncCollections(){
   for(const box of document.querySelectorAll('[data-scope]')){
     box.checked=scope==='ALL'||box.dataset.scope===scope;
     box.disabled=box.checked&&scope!=='ALL';
   }
 }
 $('#scopeOptions').addEventListener('change',()=>{
   const picked=[...document.querySelectorAll('[data-scope]')].filter(b=>b.checked);
   if(!picked.length){syncCollections();return}
   changeScope(picked.length===2?'ALL':picked[0].dataset.scope);
 });
 $('#approachOptions').addEventListener('change',e=>{
   const input=e.target.closest('input[data-approach]');if(!input||!choices.approach.includes(input.value))return;
   const next=new Set(selected.approach.size?selected.approach:choices.approach);
   input.checked?next.add(input.value):next.delete(input.value);
   if(!next.size){input.checked=true;return}
   selected.approach=next;normaliseApproach();render(true);
 });
 $('#topicOptions').addEventListener('click',e=>{const b=e.target.closest('[data-topic]');if(!b||b.disabled)return;const id=b.dataset.topic;selected.topic.has(id)?selected.topic.delete(id):selected.topic.add(id);render(true);document.querySelector(`[data-topic="${CSS.escape(id)}"]`)?.focus()});
 $('.discovery-panel').addEventListener('click',e=>{
   const b=e.target.closest('[data-clear-facet]');if(!b||b.hidden)return;
   const k=b.dataset.clearFacet;
   if(k==='q')clearKeyword();
   else if(k==='language')lang='';
   else if(keys.includes(k))selected[k].clear();
   else return;
   render(true);
   if(k==='q')q.focus();
   else if(k==='language')language.focus();
   else if(k==='topic')$('#topicOptions button:not(:disabled)')?.focus();
   else if(k==='approach')$('#approachOptions input:not(:disabled)')?.focus();
   else $(`details[data-key="${k}"]`).querySelector('summary').focus();
 });
 $('.discovery-panel').addEventListener('change',e=>{const input=e.target.closest('details[data-key] input[type="checkbox"]');if(!input)return;const k=input.closest('details[data-key]').dataset.key,v=input.value;input.checked?selected[k].add(v):selected[k].delete(v);render(true);const option=[...document.querySelectorAll(`details[data-key="${k}"] input`)].find(b=>b.value===v);option?.focus()});
 document.querySelectorAll('.multi-select').forEach(d=>{d.addEventListener('toggle',()=>{if(d.open)document.querySelectorAll('.multi-select[open]').forEach(other=>{if(other!==d)other.open=false})});d.addEventListener('keydown',e=>{if(e.key==='Escape'&&d.open){d.open=false;d.querySelector('summary').focus()}})});
 $('#activeFilters').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(!b)return;const k=b.dataset.remove;if(k==='q')clearKeyword();else if(k==='language')lang='';else selected[k].delete(b.dataset.value);render(true);$('#resetExplore').focus()});
 $('#clearKeywordSearch').addEventListener('click',()=>{clearKeyword();render(true);$('.page-title').focus()});
 q.addEventListener('input',()=>render(true));sort.addEventListener('change',()=>render(true));language.addEventListener('change',()=>{lang=language.value;render(true)});
 $('#viewResults').addEventListener('click',()=>{$('#count').focus({preventScroll:true});$('.result-section').scrollIntoView({block:'start',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?'instant':'smooth'})});
 $('#resetExplore').addEventListener('click',()=>{clearKeyword();lang='';keys.forEach(k=>selected[k].clear());render(true)});
 more.addEventListener('click',()=>{visible+=24;render()});
 results.addEventListener('click',e=>{const b=e.target.closest('[data-compare]');if(b&&!b.disabled){const s=b.dataset.compare;changeShortlist(chosen.includes(s)?chosen.filter(x=>x!==s):[...chosen,s]);return}if(e.target.closest('[data-all-collections]'))changeScope('ALL')});
 $('#selectedList').addEventListener('click',e=>{const b=e.target.closest('[data-remove-compare]');if(b)changeShortlist(chosen.filter(s=>s!==b.dataset.removeCompare))});
 $('#clearComparison').addEventListener('click',()=>{compareOpen=false;changeShortlist([]);$('#count').focus()});
 $('#showComparison').addEventListener('click',()=>{if(chosen.length<2)return;compareOpen=true;syncURL();renderShortlist();$('#comparisonHeading').focus();$('#comparisonPanel').scrollIntoView({block:'start',behavior:'smooth'})});
 $('#closeComparison').addEventListener('click',()=>{compareOpen=false;syncURL();renderShortlist();$('#count').focus();$('.result-section').scrollIntoView({block:'start',behavior:'smooth'})});
 if(lang||identityKeys.some(k=>selected[k].size))$('#extraFilters').open=true;
 render();
 if(saved?.scrollY)requestAnimationFrame(()=>window.scrollTo(0,saved.scrollY));
 else if(compareOpen)requestAnimationFrame(()=>$('#comparisonPanel').scrollIntoView({block:'start',behavior:'instant'}));
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>document.documentElement.style.setProperty('--tray-height',$('#comparisonTray').offsetHeight+'px')).observe($('#comparisonTray'));
})().catch(e=>{console.error('Catalogue could not load',e);document.querySelector('#count').textContent='Measures could not be loaded. Please reload this page.';const list=document.querySelector('details[data-key="length"] .option-list');if(list)list.innerHTML='<p class="facet-empty" role="status">Item counts could not be loaded. Reload the page or use the latest complete website download.</p>' });

// Accessible contextual help, independent of filter selection.
;(function(){
 if(!document.querySelectorAll)return;
 const buttons=[...document.querySelectorAll('.facet-help-button')];
 if(!buttons.length)return;
 let active=null,pinned=false,closeTimer;
 const popup=b=>document.getElementById(b.getAttribute('aria-controls'));
 function close(){clearTimeout(closeTimer);if(active){popup(active).hidden=true;active.setAttribute('aria-expanded','false');active=null;}pinned=false;}
 function position(){if(!active)return;const el=popup(active),r=active.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
   if(r.bottom<0||r.top>window.innerHeight){close();return;}
   el.style.left=Math.max(12,Math.min(r.left,window.innerWidth-w-12))+'px';
   el.style.top=Math.max(12,Math.min(r.bottom+7+h<=window.innerHeight-12?r.bottom+7:r.top-h-7,window.innerHeight-h-12))+'px';
 }
 function show(b,pin=false){clearTimeout(closeTimer);if(active!==b){close();active=b;popup(b).hidden=false;b.setAttribute('aria-expanded','true');}pinned=pin||pinned;position();}
 function schedule(){if(!pinned)closeTimer=setTimeout(()=>{if(!pinned)close();},170);}
 for(const b of buttons){
   const el=popup(b);
   b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(b);});
   b.addEventListener('pointerleave',schedule);
   el.addEventListener('pointerenter',()=>clearTimeout(closeTimer));
   el.addEventListener('pointerleave',schedule);
   b.addEventListener('focus',()=>show(b));
   b.addEventListener('blur',()=>{if(active===b&&!pinned)schedule();});
   b.addEventListener('click',e=>{e.stopPropagation();if(active===b&&pinned)close();else show(b,true);});
 }
 document.addEventListener('pointerdown',e=>{if(active&&!active.contains(e.target)&&!popup(active).contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){const b=active;close();if(document.activeElement!==b){b.focus();close();}e.stopPropagation();}});
 window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
})();
