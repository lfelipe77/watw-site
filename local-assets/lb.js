(function(){
'use strict';
var D=document,H=D.documentElement,PT=(H.lang||'').toLowerCase().indexOf('pt')===0;
var page=D.body.getAttribute('data-page')||'';
var EMAIL='we@weautomatetheworld.com';
var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
var BEAT=625; // ms per beat (96 BPM)
function $(s,c){return (c||D).querySelector(s)}function $$(s,c){return Array.prototype.slice.call((c||D).querySelectorAll(s))}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

/* reveal on scroll */
var io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12}):null;
$$('.reveal').forEach(function(el){io?io.observe(el):el.classList.add('in')});

/* flow progress line */
var flow=$('.flow');
if(flow){var tk=false;var upd=function(){tk=false;var r=flow.getBoundingClientRect(),h=innerHeight;flow.style.setProperty('--p',Math.max(0,Math.min(1,(h*.7-r.top)/r.height)).toFixed(3))};
 addEventListener('scroll',function(){if(!tk){tk=true;requestAnimationFrame(upd)}},{passive:true});upd()}

/* sticky CTA after hero, hidden over the closing form */
var st=$('.sticky'),hero=$('.hero'),cl=$('.closing');
if(st&&io){var vis={h:true,c:false};st.classList.add('hide');var o2=new IntersectionObserver(function(es){es.forEach(function(e){if(e.target===hero)vis.h=e.isIntersecting;else vis.c=e.isIntersecting});st.classList.toggle('hide',vis.h||vis.c)});if(hero)o2.observe(hero);if(cl)o2.observe(cl)}

/* counters */
function count(el){var to=parseFloat(el.getAttribute('data-to')),suf=el.getAttribute('data-suf')||'',pre=el.getAttribute('data-pre')||'',dec=(el.getAttribute('data-to').split('.')[1]||'').length;
 if(rm){el.textContent=pre+to.toFixed(dec)+suf;return}var t0=null,dur=1400;function f(t){if(!t0)t0=t;var p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=pre+(to*e).toFixed(dec)+suf;if(p<1)requestAnimationFrame(f)}requestAnimationFrame(f)}
var cio=io?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){count(e.target);cio.unobserve(e.target)}})},{threshold:.5}):null;
$$('[data-to]').forEach(function(el){cio?cio.observe(el):count(el)});

/* ---------- phone conversation player ---------- */
function Phone(root){this.r=root;this.msgs=$('.msgs',root);this.call=$('.callscr',root);this.tok=0;this.stage=root.closest('.stage');this.clock=this.stage&&$('.clock b',this.stage)}
Phone.prototype.play=function(script){var self=this,tok=++this.tok;
 function alive(){return tok===self.tok}
 function add(cls,html){var d=D.createElement('div');d.className=cls;d.innerHTML=html;self.msgs.appendChild(d);while(self.msgs.children.length>9)self.msgs.removeChild(self.msgs.firstChild);return d}
 function float(id,html){if(!self.stage)return;var f=$('.float.'+id,self.stage);if(!f)return;f.innerHTML=html;f.classList.add('on')}
 function hideFloats(){if(self.stage)$$('.float',self.stage).forEach(function(f){f.classList.remove('on')})}
 (async function(){
  while(alive()){
   self.msgs.innerHTML='';hideFloats();
   for(var i=0;i<script.length&&alive();i++){var s=script[i],k=s[0];
    if(k==='call'){self.call.className='callscr on';$('b',self.call).textContent=s[1];$('small',self.call).textContent=s[2]||(PT?'Chamando...':'Calling...');await sleep(rm?600:2600)}
    else if(k==='miss'){self.call.className='callscr on miss';$('small',self.call).textContent=PT?'Chamada não atendida':'Missed call';$('.ring',self.call).innerHTML='&#10006;';await sleep(1200);self.call.className='callscr';$('.ring',self.call).innerHTML='&#9742;';await sleep(400)}
    else if(k==='clock'){if(self.clock)self.clock.textContent=s[1]}
    else if(k==='sys'){add('bub sys',esc(s[1]));await sleep(500)}
    else if(k==='ok'){add('bub ok',esc(s[1]));await sleep(900)}
    else if(k==='type'){var t=add('typing'+(s[1]==='in'?' l':''),'<i></i><i></i><i></i>');await sleep(rm?200:(s[2]||1300));if(t.parentNode)t.parentNode.removeChild(t)}
    else if(k==='in'||k==='out'){add('bub '+k,esc(s[1])+(s[2]?'<small>'+esc(s[2])+'</small>':''));await sleep(rm?400:(s[3]||1500))}
    else if(k==='float'){float(s[1],s[2]);await sleep(s[3]||600)}
    else if(k==='wait'){await sleep(s[1])}
   }
   if(!alive())return;await sleep(4200);
  }
 })();
};
var players=[];
$$('.phone[data-script]').forEach(function(p){var ph=new Phone(p);players.push(ph);var sc=JSON.parse(p.getAttribute('data-script'));
 if(io){var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){ph.play(sc);o.disconnect()}})},{threshold:.25});o.observe(p)}else ph.play(sc);
 p._ph=ph});
/* tabs switch the sample phone */
$$('.tabs').forEach(function(tb){var target=D.getElementById(tb.getAttribute('data-phone'));if(!target)return;var data=JSON.parse(D.getElementById(tb.getAttribute('data-scripts')).textContent);
 $$('button',tb).forEach(function(b){b.addEventListener('click',function(){$$('button',tb).forEach(function(x){x.setAttribute('aria-selected','false')});b.setAttribute('aria-selected','true');var s=data[b.getAttribute('data-k')];var who=$('.who',target);if(who&&s.who){$('b',who).textContent=s.who;$('.av',who).textContent=s.av||s.who.charAt(0)}target._ph.play(s.steps);var n=D.getElementById(tb.getAttribute('data-note'));if(n&&s.note)n.textContent=s.note})})});

/* live clock in stage */
$$('.clock[data-live]').forEach(function(c){});

/* ---------- review reply demo ---------- */
$$('.rstage[data-reviews]').forEach(function(rs){var list=JSON.parse(rs.getAttribute('data-reviews'));var card=$('.rcard',rs),rep=$('.rreply span',rs),chips=$$('.rstate span',rs),sms=$('.rsms',rs),posted=$('.posted',rs);
 function chip(n){chips.forEach(function(c,i){c.classList.toggle('on',i===n)})}
 function bub(cls,t){var d=D.createElement('div');d.className='bub '+cls;d.textContent=t;sms.appendChild(d);while(sms.children.length>4)sms.removeChild(sms.firstChild)}
 var started=false;function go(){if(started)return;started=true;(async function(){var i=0;while(true){var r=list[i%list.length];i++;
  posted.classList.remove('on');sms.innerHTML='';rep.textContent='';
  $('.rav',card).textContent=r.name.charAt(0);$('.rh b',card).textContent=r.name;$('.rh small',card).textContent=r.when;
  $('.stars',card).innerHTML='&#9733;'.repeat(r.stars)+'<span class="off">'+'&#9733;'.repeat(5-r.stars)+'</span>';$('.rt',card).textContent=r.text;
  chip(0);await sleep(1600);chip(1);
  var full=r.reply;if(rm){rep.textContent=full}else{for(var c=0;c<=full.length;c+=2){rep.textContent=full.slice(0,c);await sleep(22)}}
  await sleep(600);chip(2);bub('in',r.sms);await sleep(2000);bub('out',r.ans);await sleep(1000);chip(3);await sleep(900);chip(4);posted.classList.add('on');await sleep(4200)}})()}
 if(io){var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){go();o.disconnect()}},{threshold:.3});o.observe(rs)}else go()});

/* ---------- calculator ---------- */
$$('.calc').forEach(function(c){var segs=$$('.seg button',c),f=function(n){return c.querySelector('[name='+n+']')};var cur={};
 var money=function(v){return (PT?'R$ ':'$')+Math.round(v).toLocaleString(PT?'pt-BR':'en-US')};
 function preset(b){segs.forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});cur={lead:+b.dataset.lead,conv:+b.dataset.conv};f('missed').value=b.dataset.missed;f('ticket').value=b.dataset.ticket;$('[data-o=src]',c).innerHTML=b.dataset.src;calc()}
 function calc(){var calls=+f('calls').value,miss=+f('missed').value/100,tk=+f('ticket').value;
  $('[data-o=calls]',c).textContent=calls;$('[data-o=missed]',c).textContent=Math.round(miss*100)+'%';$('[data-o=ticket]',c).textContent=money(tk);
  var m=calls*miss,jobs=m*cur.lead*cur.conv,lost=jobs*tk,back=lost/3;
  $('[data-o=m]',c).textContent=Math.round(m);$('[data-o=jobs]',c).textContent=jobs.toFixed(1);$('[data-o=lost]',c).textContent=money(lost);$('[data-o=year]',c).textContent=money(lost*12);$('[data-o=back]',c).textContent=money(back);
  $('[data-o=lead]',c).textContent=Math.round(cur.lead*100)+'%';$('[data-o=conv]',c).textContent=Math.round(cur.conv*100)+'%'}
 segs.forEach(function(b){b.addEventListener('click',function(){preset(b)})});$$('input[type=range]',c).forEach(function(r){r.addEventListener('input',calc)});preset(segs[0])});

/* ---------- beat: visual pulse always, music only when the visitor turns it on ---------- */
function kick(){H.classList.add('k');setTimeout(function(){H.classList.remove('k')},110)}
var visT=null;function visStart(){if(rm||visT)return;visT=setInterval(function(){if(!actx||actx.state!=='running')kick()},BEAT*2)}visStart();
var actx=null,master=null,nextT=0,step=0,schedT=null;
var chords=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]];
function mtof(m){return 440*Math.pow(2,(m-69)/12)}
function env(g,t,a,d,v){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)}
var noiseBuf=null;function noise(){if(noiseBuf)return noiseBuf;var b=actx.createBuffer(1,actx.sampleRate*.5,actx.sampleRate),d=b.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;return noiseBuf=b}
function playStep(s,t){var bar=Math.floor(s/16)%4,st=s%16;
 if(st===0||st===8||st===11){var o=actx.createOscillator(),g=actx.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(42,t+.18);env(g,t,.003,.32,st===11?.45:.9);o.connect(g).connect(master);o.start(t);o.stop(t+.4);var dl=(t-actx.currentTime)*1000;setTimeout(kick,Math.max(0,dl))}
 if(st===4||st===12){var n=actx.createBufferSource(),f=actx.createBiquadFilter(),g2=actx.createGain();n.buffer=noise();f.type='bandpass';f.frequency.value=1800;env(g2,t,.002,.16,.35);n.connect(f).connect(g2).connect(master);n.start(t);n.stop(t+.2)}
 if(st%2===0){var h=actx.createBufferSource(),hf=actx.createBiquadFilter(),hg=actx.createGain();h.buffer=noise();hf.type='highpass';hf.frequency.value=7000;env(hg,t,.001,.05,st%4===2?.16:.08);h.connect(hf).connect(hg).connect(master);h.start(t);h.stop(t+.08)}
 if(st===0){chords[bar].forEach(function(m){var o=actx.createOscillator(),g=actx.createGain(),lp=actx.createBiquadFilter();o.type='triangle';o.frequency.value=mtof(m);lp.type='lowpass';lp.frequency.value=1200;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.045,t+.4);g.gain.linearRampToValueAtTime(0,t+BEAT*4/1000);o.connect(lp).connect(g).connect(master);o.start(t);o.stop(t+BEAT*4/1000+.05)});
  var b=actx.createOscillator(),bg=actx.createGain();b.type='sine';b.frequency.value=mtof(chords[bar][0]-24);env(bg,t,.01,.9,.35);b.connect(bg).connect(master);b.start(t);b.stop(t+1)}
 if(st===8){var b2=actx.createOscillator(),bg2=actx.createGain();b2.type='sine';b2.frequency.value=mtof(chords[bar][0]-24);env(bg2,t,.01,.5,.25);b2.connect(bg2).connect(master);b2.start(t);b2.stop(t+.6)}}
function sched(){var sp=BEAT/4/1000;while(nextT<actx.currentTime+.12){playStep(step,nextT);nextT+=sp;step++}}
$$('.beatbtn').forEach(function(btn){btn.addEventListener('click',function(){var on=btn.getAttribute('aria-pressed')!=='true';btn.setAttribute('aria-pressed',String(on));$('span.l',btn).textContent=on?(PT?'Batida ligada':'Beat on'):(PT?'Ligar a batida':'Play the beat');
 if(on){try{if(!actx){var AC=window.AudioContext||window.webkitAudioContext;actx=new AC();master=actx.createGain();master.gain.value=.22;var comp=actx.createDynamicsCompressor();master.connect(comp).connect(actx.destination)}actx.resume();nextT=actx.currentTime+.05;step=0;schedT=setInterval(sched,25)}catch(e){btn.setAttribute('aria-pressed','false')}}
 else{clearInterval(schedT);if(actx)actx.suspend()}})});
D.addEventListener('visibilitychange',function(){if(D.hidden&&actx&&actx.state==='running'){clearInterval(schedT);actx.suspend();$$('.beatbtn').forEach(function(b){b.setAttribute('aria-pressed','false');$('span.l',b).textContent=PT?'Ligar a batida':'Play the beat'})}});

/* ---------- lead form -> /api/lead ---------- */
var T=PT?{name:'Escreva seu nome e o nome da empresa.',contact:'Deixe um WhatsApp ou e-mail para a gente responder.',mail:'Esse e-mail parece incompleto.',consent:'Marque a caixa para podermos responder.',sending:'Enviando...',ok:'Recebido. Agora escolha um horário.',okp:'Escolha um horário abaixo e a conversa fica marcada. Nada foi cobrado.',prev:'Modo de teste',prevp:'Nesta cópia de teste o envio fica desligado. No site oficial seu pedido é salvo. Escolha um horário abaixo.',fail:'Falta um passo.',failp:'Não conseguimos registrar agora. Mande um e-mail que a gente responde.',mailb:'Mandar e-mail',cal:'Marque sua conversa',calp:'Escolha 20 minutos que funcionem para você. Google Meet, sem compromisso.',open:'Abrir a agenda em nova aba',hi:'Olá, sou ',from:' da ',saw:'. Vi a página "',talk:'" no site da WATW e quero conversar.',cal_t:'Marque sua conversa',book:'/agendar'}
 :{name:'Please enter your name and business.',contact:'Please enter a valid email.',mail:'Please enter a valid email.',consent:'Please tick the box so we can reply to you.',sending:'Sending...',ok:'Request received. Now pick a time.',okp:'Choose a slot below and the call is booked. No payment has been taken.',prev:'Preview mode',prevp:'Preview mode: saving leads is switched off on this test copy. On the live site your request is saved. Pick a time below.',fail:'One more step.',failp:'We could not record it just now. Please email us and we will reply.',mailb:'Email WATW',cal:'Schedule your call',calp:'Pick a 20-minute time that suits you. Google Meet, no commitment.',open:'Open the calendar in a new tab',hi:'Hi, I am ',from:' from ',saw:'. I saw "',talk:'" on the WATW site and would like to talk.',book:'/book'};
var CAL='https://calendar.google.com/calendar/appointments/schedules/AcZssZ06G3KqwIqTNTi139_QxZj6cE35l8unEhnXguoGL85nBLJlh_3exrjpjTQyLtTg2ak0YJHaFz9t?gv=true';
$$('form.lead-form').forEach(function(f){var err=$('.err',f),btn=$('button[type=submit]',f);
 function fail(m){err.textContent=m;err.hidden=false}
 f.addEventListener('submit',function(e){e.preventDefault();err.hidden=true;var d=new FormData(f),v=function(k){return (d.get(k)||'').toString().trim()};
  if(!v('nome')||!v('escritorio'))return fail(T.name);
  var okMail=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'));
  if(PT){if(!okMail&&v('whatsapp').replace(/\D/g,'').length<10)return fail(T.contact);if(v('email')&&!okMail)return fail(T.mail)}else if(!okMail)return fail(T.contact);
  if(!$('[name=consent]',f).checked)return fail(T.consent);
  var payload={nome:v('nome'),escritorio:v('escritorio'),whatsapp:v('whatsapp'),email:v('email'),tipo:v('tipo'),carteira:v('carteira'),obs:(PT?'PEDIDO DE CONVERSA (negócio local). ':'CALL REQUEST (local business). ')+v('obs'),site:v('site'),pagina:(PT?'BR: local · ':'US: local · ')+page,url:location.href,ref:D.referrer};
  btn.disabled=true;btn.textContent=T.sending;
  function done(ok){var body=T.hi+v('nome')+T.from+v('escritorio')+T.saw+page+T.talk;var prev=/pages\.dev$/.test(location.hostname);
   f.classList.add('sent');setTimeout(function(){try{f.scrollIntoView({behavior:'smooth',block:'start'})}catch(x){}},50);
   f.innerHTML='<div class="ok" aria-hidden="true">'+(ok?'&#10003;':'&#9993;')+'</div><h3>'+(ok?T.ok:(prev?T.prev:T.fail))+'</h3><p>'+(ok?T.okp:(prev?T.prevp:T.failp))+'</p><div class="cta-row" style="justify-content:center"><a class="btn btn-ghost" href="mailto:'+EMAIL+'?subject='+encodeURIComponent((PT?'Pedido de conversa: ':'Call request: ')+page)+'&body='+encodeURIComponent(body)+'">'+T.mailb+'</a></div><div class="cal-embed"><h3>'+T.cal+'</h3><p>'+T.calp+'</p><iframe src="'+CAL+'" title="'+T.cal+'" loading="lazy" style="width:100%;height:680px;border:0;border-radius:12px;background:#fff"></iframe><a class="btn btn-go" target="_blank" rel="noopener" href="'+T.book+'">'+T.open+'</a></div>';
   if(window.gtag)try{gtag('event','generate_lead',{page:page})}catch(x){}}
  fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(r){done(r.ok)}).catch(function(){done(false)});
 });
});
var y=D.getElementById('yr');if(y)y.textContent=new Date().getFullYear();
})();
