const $=id=>document.getElementById(id);
const cards=[...document.querySelectorAll('article')];
const filters=document.querySelector('.filters');
const list=document.querySelector('.rows');
function filter(button){
 const name=button.dataset.filter;
 const heading=$('list-title');
 for(const card of cards) card.hidden=name!=='All'&&card.dataset.status!==name;
 for(const btn of filters.querySelectorAll('button')) btn.setAttribute('aria-pressed',String(btn===button));
 heading.replaceChildren(button.querySelector('span').textContent+' ');
 const n=document.createElement('span');
 n.textContent=String(cards.filter(c=>!c.hidden).length);
 heading.append(n);
}
for(const btn of filters.querySelectorAll('button'))btn.onclick=()=>filter(btn);
filters.hidden=false;
// Reveal the existing ballot before native hash navigation, including repeat clicks.
$('emote-jump')?.addEventListener('click',event=>{
 if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.defaultPrevented)return;
 if($('big-shot-celebrations').hidden)filter(filters.querySelector('[data-filter="All"]'));
});
function followLink(){
 const card=cards.find(c=>c.id===location.hash.slice(1));
 if(!card)return;
 if(card.hidden)filter(filters.querySelector('[data-filter="All"]'));
 card.scrollIntoView({block:'start'});
}
addEventListener('hashchange',followLink);
followLink();
