(()=>{
 'use strict';
 // Use the Vrindavan reveal pattern: whole readable text blocks, y24 -> y0,
 // opacity0 -> opacity1, 650ms, once. Preserve Hindi/Kashi shaping and React nodes.
 const query=['.hero-copy > h1','.hero-copy > p','.hero-copy > span','.invitation-copy > p','.invitation-copy > h2','.invitation-person-name','.invitation-lineage','.countdown-inner > h2','.countdown-grid > div','.event-overlay > h3','.event-overlay > .event-meta','.story-heading-region > p','.story-heading-region > h2','.story-panel-copy > p','.social-hashtag-static','.rsvp-card > h2','.rsvp-card > p','.rsvp-card > button'].join(',');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),seen=new WeakSet();
 const io='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;entry.target.classList.add('ls-fade-up-visible');io.unobserve(entry.target)}},{threshold:.12,rootMargin:'0px 0px -6% 0px'}):null;
 function start(){const root=document.getElementById('root');if(!root)return;let pending=0;
 const scan=()=>{pending=0;for(const el of root.querySelectorAll(query)){if(seen.has(el)||!el.textContent.trim())continue;seen.add(el);el.classList.add('ls-fade-up');const index=[...el.parentElement.children].filter(e=>e.matches(query)).indexOf(el);el.style.setProperty('--fade-up-delay',Math.min(Math.max(index,0),4)*70+'ms');if(reduced.matches||!io)el.classList.add('ls-fade-up-visible');else io.observe(el)}};
 new MutationObserver(()=>{if(!pending)pending=requestAnimationFrame(scan)}).observe(root,{childList:true,subtree:true,characterData:true});
 reduced.addEventListener('change',()=>{if(reduced.matches)root.querySelectorAll('.ls-fade-up').forEach(el=>{el.classList.add('ls-fade-up-visible');io?.unobserve(el)})});scan();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
