/* Native article disclosures do not require JS; enhance bulk actions,
   direct section links and printing without changing the article text. */
(() => {
  'use strict';
  const article=document.querySelector('.topic-article');
  if(!article)return;
  const sections=[...article.querySelectorAll('.topic-reading-section')];
  const controls=article.querySelector('.topic-reading-tools');
  if(!sections.length||!controls)return;
  const expandAll=controls.querySelector('[data-topic-open-all]');
  const collapseAll=controls.querySelector('[data-topic-close-all]');
  const setAll=open=>sections.forEach(s=>{s.open=open;});
  expandAll.addEventListener('click',()=>setAll(true));
  collapseAll.addEventListener('click',()=>setAll(false));
  controls.hidden=false;

  function openFragment(){
    if(!location.hash||location.hash==='#')return;
    let id;
    try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
    const target=document.getElementById(id);
    if(!target||!article.contains(target))return;
    const section=target.closest('.topic-reading-section');
    if(!section)return;
    section.open=true;
    requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
  }
  window.addEventListener('hashchange',openFragment);
  openFragment();

  // Some browsers suppress closed details content when printing. Open
  // every section for the print job, then restore the reader's exact state.
  let beforePrint=null;
  window.addEventListener('beforeprint',()=>{
    if(beforePrint===null)beforePrint=sections.map(s=>s.open);
    setAll(true);
  });
  window.addEventListener('afterprint',()=>{
    if(beforePrint!==null){
      sections.forEach((s,i)=>{s.open=beforePrint[i];});
      beforePrint=null;
    }
  });
})();
