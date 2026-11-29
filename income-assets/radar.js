/* Live licitação radar: calls /api/radar (PNCP public search) and renders scored tenders. */
(function(){
'use strict';
var D=document,root=D.getElementById('radar');if(!root)return;
var sel=root.querySelector('[name=setor]'),uf=root.querySelector('[name=uf]'),q=root.querySelector('[name=q]'),list=root.querySelector('.list'),meta=root.querySelector('.meta'),chips=[].slice.call(root.querySelectorAll('.chips button'));
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function cls(n){return n>=70?'':n>=50?'mid':'low'}
function cap(s){s=String(s||'');return s.charAt(0)+s.slice(1).toLowerCase()}
function card(it){
 var why=(it['prós']||[]).slice(0,3).map(function(p){return '<span>'+esc(p)+'</span>'}).join('')+(it.contras||[]).slice(0,2).map(function(c){return '<span class="c">'+esc(c)+'</span>'}).join('');
 var obj=it.objeto.length>220?it.objeto.slice(0,217)+'...':it.objeto;
 return '<article class="tcard"><div class="nota '+cls(it.nota)+'">'+it.nota+'<small>nota</small></div><div><h3>'+esc(cap(obj))+'</h3><div class="where">'+esc(cap(it.orgao))+' · '+esc(it.cidade)+'/'+esc(it.uf)+' · '+esc(it.veredito)+'</div><div class="why">'+why+'</div><div class="act"><a href="'+esc(it.link)+'" target="_blank" rel="noopener">Ver edital no PNCP</a>'+(it.sistema?'<a href="'+esc(it.sistema)+'" target="_blank" rel="noopener nofollow">Sistema de disputa</a>':'')+'</div></div></article>'}
var tok=0;
function run(){
 var t=++tok,p=new URLSearchParams();
 var qq=(q&&q.value.trim())||'';if(qq)p.set('q',qq);else p.set('setor',sel.value);
 if(uf.value)p.set('uf',uf.value);p.set('n','24');
 list.innerHTML='<div class="skel"></div><div class="skel"></div><div class="skel"></div>';meta.textContent='Buscando no PNCP agora...';
 fetch('/api/radar?'+p).then(function(r){return r.json()}).then(function(j){if(t!==tok)return;
  if(!j.ok){meta.textContent='O PNCP não respondeu agora. Tente de novo em um minuto.';list.innerHTML='';return}
  var its=j.items||[];var hot=its.filter(function(i){return i.nota>=70}).length;
  meta.innerHTML='<b>'+j.total.toLocaleString('pt-BR')+'</b> editais abertos com esse termo'+(j.uf?' em '+esc(j.uf):' no Brasil')+'. Mostrando os '+its.length+' mais recentes, ordenados pela nota. <b>'+hot+'</b> com nota 70+.';
  list.innerHTML=its.length?its.map(card).join(''):'<div class="empty">Nenhum edital aberto agora para esse filtro. Tente outro estado ou outro termo.</div>';
 }).catch(function(){if(t!==tok)return;meta.textContent='Sem conexão com o PNCP agora. Tente de novo.';list.innerHTML=''})}
chips.forEach(function(b){b.addEventListener('click',function(){chips.forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});sel.value=b.getAttribute('data-k');if(q)q.value='';run()})});
sel.addEventListener('change',function(){chips.forEach(function(x){x.setAttribute('aria-pressed',String(x.getAttribute('data-k')===sel.value))});if(q)q.value='';run()});
uf.addEventListener('change',run);
root.querySelector('form').addEventListener('submit',function(e){e.preventDefault();run()});
var io='IntersectionObserver' in window?new IntersectionObserver(function(es){if(es[0].isIntersecting){run();io.disconnect()}},{rootMargin:'200px'}):null;io?io.observe(root):run();
})();
