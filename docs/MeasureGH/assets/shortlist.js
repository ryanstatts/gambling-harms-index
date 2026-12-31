/* Shared, session-scoped shortlist; no scientific eligibility inferred here. */
(()=>{
 const BASE='/MeasureGH/';
 const KEY='measuregh.shortlist.v570',LAST='measuregh.explore.v570';
 let memory=[];
 const clean=values=>[...new Set((Array.isArray(values)?values:[]).filter(s=>typeof s==='string'&&/^[a-z0-9-]+$/.test(s)))].slice(0,4);
 function read(){try{return clean(JSON.parse(sessionStorage.getItem(KEY)||'[]'))}catch{return memory.slice()}}
 function write(values){memory=clean(values);try{sessionStorage.setItem(KEY,JSON.stringify(memory))}catch{}window.dispatchEvent(new CustomEvent('measuregh-shortlist',{detail:memory.slice()}));return memory.slice()}
 function lastURL(){try{const u=new URL(sessionStorage.getItem(LAST)||BASE+'explore/',location.origin);if(u.origin===location.origin&&u.pathname===BASE+'explore/')return u}catch{}return new URL(BASE+'explore/',location.origin)}
 function remember(){try{sessionStorage.setItem(LAST,location.href)}catch{}}
 function comparisonURL(){const u=lastURL();u.searchParams.delete('compare');for(const s of read())u.searchParams.append('compare',s);u.searchParams.set('view','compare');return u.pathname+u.search}
 window.MeasureGHShortlist={read,write,remember,comparisonURL};
 function detailButtons(){
   const chosen=read(),full=chosen.length>=4;
   document.querySelectorAll('[data-detail-compare]').forEach(b=>{const on=chosen.includes(b.dataset.detailCompare);b.setAttribute('aria-pressed',String(on));b.textContent=on?'✓ Added to comparison':'＋ Add to comparison';b.disabled=full&&!on;b.title=full&&!on?'Remove a measure from your shortlist first':''});
   document.querySelectorAll('[data-detail-open-compare]').forEach(b=>{b.textContent=chosen.length?'View shortlist ('+chosen.length+'/4)':'Explore & compare';b.hidden=!chosen.length});
 }
 document.addEventListener('click',e=>{
   const b=e.target.closest('[data-detail-compare]');
   if(b){const chosen=read(),s=b.dataset.detailCompare;if(chosen.includes(s))write(chosen.filter(x=>x!==s));else if(chosen.length<4)write([...chosen,s]);return}
   const open=e.target.closest('[data-detail-open-compare]');if(open)location.assign(comparisonURL());
 });
 window.addEventListener('measuregh-shortlist',detailButtons);window.addEventListener('pageshow',detailButtons);
 detailButtons();
})();
