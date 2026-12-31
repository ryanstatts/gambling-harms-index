(()=>{
 const menu=document.querySelector('.menu-toggle'),nav=document.querySelector('#main-navigation');
 const toggle=document.querySelector('#globalSearchToggle'),panel=document.querySelector('#globalSearchPanel'),form=document.querySelector('#globalSearchForm'),input=document.querySelector('#globalSearchInput');
 if(!menu||!nav||!toggle||!panel||!form||!input)return;
 const closeMenu=()=>{nav.classList.remove('is-open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open menu')};
 const closeSearch=(focus=false)=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Search measures');toggle.title='Search measures';if(focus)toggle.focus()};
 const openSearch=()=>{closeMenu();panel.hidden=false;toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Close search');toggle.title='Close search';const current=document.querySelector('#q');if(current)input.value=current.value;input.focus();input.select()};
 menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';closeSearch();nav.classList.toggle('is-open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu')});
 toggle.addEventListener('click',()=>{if(panel.hidden)openSearch();else closeSearch(true)});
 document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(!panel.hidden){closeSearch(true);e.preventDefault()}
    else if(menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus()}
 });
 document.addEventListener('click',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))closeSearch()});
 nav.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});
 form.addEventListener('submit',e=>{input.value=input.value.trim();if(!input.value){e.preventDefault();input.reportValidity();input.focus()}});
 window.addEventListener('resize',()=>{if(window.innerWidth>780)closeMenu()});
 window.addEventListener('pageshow',e=>{if(e.persisted){closeSearch();closeMenu()}});
})();

;(()=>{
 const details=document.querySelector('details#translations');
 if(!details)return;
 const open=()=>{if(location.hash==='#translations'){details.open=true;details.scrollIntoView({block:'start'})}};
 window.addEventListener('hashchange',open);
 document.querySelectorAll('a[href="#translations"]').forEach(a=>a.addEventListener('click',()=>{details.open=true}));
 if(location.hash==='#translations')requestAnimationFrame(open);
})();
