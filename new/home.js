(function(){'use strict';
var PT=document.documentElement.lang==='pt-BR',$=function(s){return document.querySelector(s)};
function L(en,pt){return PT?pt:en}
/* Hero: a train-graph of one request moving through the company. x = working hours from Monday 9:00, rows = stages.
   hand/agent = [arrive, leave] in hours for each stage. Illustrative values. */
var P=[
 {n:L('Quote request','Pedido de orçamento'),s:L(['Request arrives','Details checked','Price prepared','A person approves','Quote sent','Follow-up logged'],['Pedido chega','Dados conferidos','Preço preparado','Uma pessoa aprova','Orçamento enviado','Retorno registrado']),
  hand:[[0,3],[3.4,5],[7,8],[8.2,12],[12.5,16],[16.4,16.4]],agent:[[0,.05],[.1,.12],[.2,.22],[.25,1.5],[1.55,1.6],[1.65,1.65]]},
 {n:L('Order to dispatch','Pedido até a expedição'),s:L(['Order arrives','Stock and address checked','Entered in the ERP','A person releases it','Carrier booked','Customer told'],['Pedido chega','Estoque e endereço','Lançado no ERP','Uma pessoa libera','Coleta agendada','Cliente avisado']),
  hand:[[0,2],[3,6],[6.6,9],[9.3,10.5],[11,14],[14.2,14.2]],agent:[[0,.05],[.1,.15],[.2,.25],[.3,1],[1.1,1.15],[1.2,1.2]]},
 {n:L('Supplier invoice','Nota de fornecedor'),s:L(['Invoice arrives','Read and typed in','Matched to the order','A person approves','Posted to finance','Filed'],['Nota chega','Lida e digitada','Comparada ao pedido','Uma pessoa aprova','Lançada no financeiro','Arquivada']),
  hand:[[0,5],[5.3,9.5],[10.4,11],[11,17],[17.2,20],[20.1,20.1]],agent:[[0,.05],[.1,.12],[.18,.2],[.25,3],[3.05,3.1],[3.15,3.15]]},
 {n:L('IT access request','Pedido de acesso à TI'),s:L(['Request arrives','Rules checked','Accounts prepared','A manager approves','Access given','Logged'],['Pedido chega','Regras conferidas','Contas preparadas','Um gestor aprova','Acesso liberado','Registrado']),
  hand:[[0,4],[4.3,6],[7,9],[9,13],[13.4,15],[15.2,15.2]],agent:[[0,.05],[.1,.12],[.2,.25],[.3,2],[2.05,2.1],[2.15,2.15]]}];
var D=L(['Monday','Tuesday','Wednesday'],['Segunda','Terça','Quarta']),cur=0,tabs=$('#tabs'),chart=$('#chart');
function clock(h){var d=Math.floor(h/9),m=Math.round((9+h-d*9)*60/5)*5;return D[d]+' '+Math.floor(m/60)+(PT?'h':':')+String(m%60).padStart(2,'0')}
function draw(anim){
 var p=P[cur],W=chart.clientWidth;if(!W)return;
 var sm=W<700,lab=sm?0:215,rh=sm?56:50,top=30,x0=lab+(sm?4:10),x1=W-(sm?8:14),max=21,nar=W<900,H=top+rh*5+(sm?72:nar?62:40);
 var X=function(h){return x0+(x1-x0)*h/max},Y=function(i){return top+(sm?22:14)+i*rh},o='';
 for(var d=0;d<3;d++){o+='<line x1="'+X(d*9)+'" x2="'+X(d*9)+'" y1="'+top+'" y2="'+H+'" stroke="#5d4069"/><text class="t" x="'+(X(d*9)+(d||!sm?6:0))+'" y="18">'+(sm&&d===2?D[d].slice(0,3):D[d])+'</text>'}
 p.s.forEach(function(s,i){var person=i===3;
  o+='<line x1="'+(sm?0:0)+'" x2="'+W+'" y1="'+Y(i)+'" y2="'+Y(i)+'" stroke="'+(person?'#ff7a59':'#5d4069')+'" stroke-opacity="'+(person?.55:1)+'"/>';
  if(!sm)o+='<text class="'+(person?'s':'')+'" x="0" y="'+(Y(i)-8)+'"'+(person?' style="fill:#fff"':'')+'>'+s+'</text>'});
 function path(a){return a.map(function(q,i){return (i?'L':'M')+X(q[0]).toFixed(1)+' '+Y(i)+'L'+X(q[1]).toFixed(1)+' '+Y(i)}).join('')}
 var eh=p.hand[5][0],ea=p.agent[5][0];
 o+='<g id="lines"><path d="'+path(p.hand)+'" fill="none" stroke="#cdb9d8" stroke-width="3" stroke-linejoin="round"/><path d="'+path(p.agent)+'" fill="none" stroke="#ff7a59" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>';
 o+='<circle cx="'+X(eh)+'" cy="'+Y(5)+'" r="6" fill="#cdb9d8"/><circle cx="'+X(ea)+'" cy="'+Y(5)+'" r="7" fill="#ff7a59"/></g>';
 if(sm)p.s.forEach(function(s,i){var a=X(Math.max(i<4?p.agent[i][1]:p.agent[i][0],i===3?0:p.agent[i][1]))+12;
  o+='<text class="'+(i===3?'s':'')+'" x="'+a+'" y="'+(Y(i)-8)+'" style="paint-order:stroke;stroke:#2a1433;stroke-width:6px;'+(i===3?'fill:#fff':'')+'">'+s+'</text>'});
 o+='<text class="s" x="'+(X(ea)+ (sm?0:0))+'" y="'+(Y(5)+26)+'" style="fill:#ff9b82">'+L('With agents: ','Com agentes: ')+clock(ea).replace(/^(\S{3})\S*/,sm?'$1':'$&')+'</text>';
 o+='<text class="s" x="'+Math.min(X(eh)+8,W)+'" y="'+(Y(5)+(nar?48:26))+'" text-anchor="end" style="fill:#e6d8ee">'+L('By hand: ','À mão: ')+clock(eh).replace(/^(\S{3})\S*/,sm?'$1':'$&')+'</text>';
 chart.innerHTML='<svg height="'+H+'" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+o+'</svg>';
 chart.setAttribute('aria-label',p.n+'. '+p.s.join(', ')+'. '+L('Finished by hand: ','Concluído à mão: ')+clock(eh)+'. '+L('Finished with agents: ','Concluído com agentes: ')+clock(ea)+'.');
 var g=$('#lines');if(anim&&g.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)g.animate([{clipPath:'inset(-10px 100% -10px -10px)'},{clipPath:'inset(-10px -10px -10px -10px)'}],{duration:900,easing:'cubic-bezier(.3,0,.2,1)'});
}
P.forEach(function(p,i){var b=document.createElement('button');b.type='button';b.textContent=p.n;b.setAttribute('aria-pressed',i===0);b.onclick=function(){cur=i;[].forEach.call(tabs.children,function(c,j){c.setAttribute('aria-pressed',j===i)});draw(true)};tabs.appendChild(b)});
var lastW=0,ro=new ResizeObserver(function(){if(chart.clientWidth!==lastW){lastW=chart.clientWidth;draw(false)}});ro.observe(chart);
/* Sales example */
var w='';for(var i=0;i<38;i++)w+='<i style="height:'+Math.round(6+22*Math.abs(Math.sin(i*1.3)*Math.cos(i*.37)))+'px"></i>';$('#wave').innerHTML=w;
var dt=$('#dtext'),orig=dt.textContent,dr=$('#draft');
$('#edit').onclick=function(){dt.contentEditable='true';dt.focus()};
$('#send').onclick=function(){dt.contentEditable='false';dr.classList.add('sent');$('#after').hidden=false;$('#again').focus({preventScroll:true})};
$('#again').onclick=function(){dt.textContent=orig;dr.classList.remove('sent');$('#after').hidden=true;$('#send').focus({preventScroll:true})};
/* Lead form -> /api/lead, then the calendar */
var f=$('#lead'),err=$('#err'),CAL='https://calendar.google.com/calendar/appointments/schedules/AcZssZ06G3KqwIqTNTi139_QxZj6cE35l8unEhnXguoGL85nBLJlh_3exrjpjTQyLtTg2ak0YJHaFz9t?gv=true';
f.addEventListener('submit',function(e){e.preventDefault();
 var d=new FormData(f),v=function(k){return String(d.get(k)||'').trim()},bad=function(m,id){err.textContent=m;err.hidden=false;$(id).focus()};err.hidden=true;
 if(!v('nome'))return bad(L('Please add your name.','Escreva seu nome.'),'#f-nome');
 if(!v('escritorio'))return bad(L('Please add your company.','Escreva o nome da empresa.'),'#f-emp');
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email')))return bad(L('That email looks incomplete.','Esse e-mail parece incompleto.'),'#f-mail');
 if(!$('#f-ok').checked)return bad(L('Please tick the box so we can reply.','Marque a caixa para podermos responder.'),'#f-ok');
 var b=f.querySelector('[type=submit]');b.disabled=true;b.textContent=L('Sending...','Enviando...');
 function done(ok){var pv=/pages\.dev$|^localhost$/.test(location.hostname);
  f.innerHTML='<div class="done" tabindex="-1"><h3>'+(ok?L('Received. Now pick a time.','Recebido. Agora escolha um horário.'):pv?L('Preview copy: nothing was saved','Cópia de teste: nada foi salvo'):L('We could not save your message','Não conseguimos salvar sua mensagem'))+'</h3><p>'+(ok||pv?L('Choose 20 minutes that suit you. It is a Google Meet call.','Escolha 20 minutos que funcionem para você. A conversa é pelo Google Meet.'):L('Please pick a time below or write to we@weautomatetheworld.com.','Escolha um horário abaixo ou escreva para we@weautomatetheworld.com.'))+'</p><iframe src="'+CAL+'" title="'+L('Calendar','Agenda')+'"></iframe><a href="'+(PT?'/agendar':'/book')+'" target="_blank" rel="noopener">'+L('Open the calendar in a new tab','Abrir a agenda em nova aba')+'</a></div>';f.firstChild.focus()}
 fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nome:v('nome'),escritorio:v('escritorio'),whatsapp:'',email:v('email'),tipo:v('tipo'),carteira:'',obs:v('obs'),site:v('site'),pagina:(PT?'BR: ':'US: ')+'home 2027',url:location.href,ref:document.referrer})}).then(function(r){done(r.ok)}).catch(function(){done(false)});
});
})();
