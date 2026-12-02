(function(){
var root=document.documentElement;
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- language: English first, Portuguese toggle ---------- */
function lang(){return root.getAttribute('data-lang')}
function setLang(l){
 root.setAttribute('data-lang',l);root.lang=l==='pt'?'pt-BR':'en';
 var b=document.getElementById('langBtn');
 if(b){b.textContent=l==='pt'?'EN':'PT';b.setAttribute('aria-label',l==='pt'?'Switch to English':'Mudar para português')}
 try{localStorage.setItem('ic_lang',l)}catch(e){}
 calc();
}
var saved=null;try{saved=localStorage.getItem('ic_lang')}catch(e){}
if(new URLSearchParams(location.search).get('lang')==='pt')saved='pt';
document.getElementById('langBtn').addEventListener('click',function(){setLang(lang()==='pt'?'en':'pt')});

function num(n){return Math.round(n).toLocaleString(lang()==='pt'?'pt-BR':'en-US')}
function brl(n){return 'R$'+Math.round(n).toLocaleString('pt-BR')}

/* ---------- hero: example campaign animation ---------- */
var vcount=document.getElementById('vcount'),vbar=document.getElementById('vbar'),hit=document.getElementById('hit'),scount=document.getElementById('scount');
var steps=[].slice.call(document.querySelectorAll('#steps li'));
var TARGET=100000,PEAK=118400,SALES=37;
function stepTo(n){steps.forEach(function(s,i){s.classList.toggle('done',i<n)})}
function finalFrame(){vcount.textContent=num(PEAK);vbar.style.width='100%';scount.textContent=SALES;hit.classList.add('on');stepTo(4)}
function run(){
 if(RM){finalFrame();return}
 hit.classList.remove('on');vbar.style.width='0';vcount.textContent='0';scount.textContent='0';stepTo(1);
 setTimeout(function(){stepTo(2)},700);
 setTimeout(function(){
  stepTo(3);var t0=performance.now(),D=5200,shown=false;
  (function tick(now){
   var p=Math.min(1,(now-t0)/D),e=1-Math.pow(1-p,2.2),v=PEAK*e;
   vcount.textContent=num(v);vbar.style.width=Math.min(100,v/TARGET*100)+'%';
   scount.textContent=Math.floor(SALES*e);
   if(!shown&&v>=TARGET){shown=true;hit.classList.add('on')}
   if(p<1)requestAnimationFrame(tick);
   else{setTimeout(function(){stepTo(4)},700);setTimeout(run,4200)}
  })(t0);
 },1500);
}

/* ---------- payout calculator ---------- */
var $=function(id){return document.getElementById(id)};
function calc(){
 if(!$('budget'))return;
 var B=+$('budget').value,bp=+$('base').value/100,P=+$('pred').value,A=+$('act').value;
 var base=B*bp,pool=B-base,f=A>=P?1:(A>=P/2?(A-P/2)/(P/2):0),bonus=pool*f,back=pool-bonus;
 $('oBudget').textContent=brl(B);$('oBase').textContent=Math.round(bp*100)+'% · '+brl(base);
 $('oPred').textContent=num(P);$('oAct').textContent=num(A);
 $('rCreator').textContent=brl(base+bonus);$('rBrand').textContent=brl(back);
 $('sBase').style.width=(base/B*100)+'%';$('sBonus').style.width=(bonus/B*100)+'%';$('sBack').style.width=(back/B*100)+'%';
 var pct=Math.round(f*100),pt=lang()==='pt';
 $('rText').textContent=pt
  ?(f===1?'Bateu a previsão: bônus inteiro liberado.':f>0?'Chegou a '+Math.round(A/P*100)+'% da previsão: '+pct+'% do bônus liberado, o resto volta para a marca.':'Abaixo da metade da previsão: só a base é paga, o bônus volta para a marca.')
  :(f===1?'Prediction hit: the full bonus is released.':f>0?'Reached '+Math.round(A/P*100)+'% of the prediction: '+pct+'% of the bonus is released, the rest goes back to the brand.':'Under half the prediction: only the base is paid, the bonus goes back to the brand.');
}
['budget','base','pred','act'].forEach(function(id){var el=$(id);if(el)el.addEventListener('input',calc)});

/* ---------- role buttons preselect the form ---------- */
var form=$('joinForm');
function syncRole(){var r=form.querySelector('[name=tipo]:checked').value;form.setAttribute('data-role',r)}
form.querySelectorAll('[name=tipo]').forEach(function(r){r.addEventListener('change',syncRole)});
document.querySelectorAll('[data-role]').forEach(function(a){if(a.tagName!=='A')return;a.addEventListener('click',function(){var r=form.querySelector('[name=tipo][value='+a.getAttribute('data-role')+']');if(r){r.checked=true;syncRole()}})});

/* ---------- lead form -> /api/lead (label: Influencer Connection) ---------- */
form.addEventListener('submit',function(e){
 e.preventDefault();
 var pt=lang()==='pt',err=form.querySelector('.err'),btn=form.querySelector('button[type=submit]');
 function fail(en,p){err.textContent=pt?p:en;err.hidden=false}
 err.hidden=true;
 var d=new FormData(form),v=function(k){return (d.get(k)||'').toString().trim()};
 var role=v('tipo');
 if(!v('nome')||!v('escritorio'))return fail(role==='brand'?'Please enter your name and company.':'Please enter your name and @handle.',role==='brand'?'Informe seu nome e a empresa.':'Informe seu nome e seu @.');
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email')))return fail('Please enter a valid email.','Informe um e-mail válido.');
 if(!form.querySelector('[name=consent]').checked)return fail('Please tick the box so we can contact you.','Marque a caixa para podermos falar com você.');
 var a=window.ICTrack&&ICTrack.attribution(),attr=a?('Attribution: creator='+(a.c||'-')+' campaign='+(a.utm_campaign||'-')+' source='+(a.utm_source||'-')+' click='+a.id+' at='+a.t):'Attribution: none (no tracking consent or direct visit)';
 var payload={nome:v('nome'),escritorio:v('escritorio'),whatsapp:v('whatsapp'),email:v('email'),tipo:role,
  carteira:role==='brand'?v('carteira'):v('carteira_c'),obs:'INFLUENCER CONNECTION WAITLIST ('+role+', '+(pt?'PT':'EN')+'). '+attr,
  site:v('site'),pagina:'Influencer Connection: '+role,url:location.href,ref:document.referrer};
 btn.disabled=true;btn.textContent=pt?'Enviando...':'Sending...';
 function done(ok){
  var preview=/pages\.dev$/.test(location.hostname);
  var h=ok?(pt?'Você está na lista.':'You are on the list.'):(preview?(pt?'Modo prévia':'Preview mode'):(pt?'Quase lá.':'Almost there.'));
  var p=ok?(pt?'Vamos falar com você pessoalmente assim que abrirmos a sua vaga.':'We will contact you personally as soon as your spot opens.')
   :(preview?(pt?'Nesta cópia de teste o envio de leads fica desligado. No site oficial seu pedido é salvo.':'Saving leads is switched off on this test copy. On the live site your request is saved.')
   :(pt?'Não conseguimos registrar agora. Escreva para we@weautomatetheworld.com.':'We could not record it just now. Please email we@weautomatetheworld.com.'));
  form.classList.add('sent');
  form.innerHTML='<div class="okmark" aria-hidden="true">'+(ok?'&#10003;':'&#9993;')+'</div><h3>'+h+'</h3><p class="small">'+p+'</p>';
 }
 fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(r){done(r.ok)}).catch(function(){done(false)});
});

/* ---------- reveal on scroll ---------- */
if('IntersectionObserver' in window&&!RM){
 var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{rootMargin:'0px 0px -10% 0px'});
 document.querySelectorAll('.band:not(.hero) .wrap > *').forEach(function(el){el.classList.add('rv');io.observe(el)});
}

setLang(saved==='pt'?'pt':'en');
syncRole();
run();
})();
