const menu=document.querySelector('#menu'),sidebar=document.querySelector('#sidebar');
menu?.addEventListener('click',()=>sidebar.classList.toggle('open'));
const search=document.querySelector('#search');
search?.addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();document.querySelectorAll('.domain-card,.case').forEach(el=>{el.hidden=!!q&&!el.textContent.toLowerCase().includes(q)})});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search?.focus()}});
