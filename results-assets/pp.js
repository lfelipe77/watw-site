(function(){'use strict';
var sc=document.getElementById('sc');if(!sc)return;
var PT=sc.getAttribute('data-lang')==='pt',CUR=sc.getAttribute('data-cur');
function v(id){var x=parseFloat(document.getElementById(id).value);return isFinite(x)&&x>0?x:0}
function money(n){var s=Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,PT?'.':',');return CUR+s}
function num(n){return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,PT?'.':',')}
var out={};
function calc(){
 var man=v('sc-manual')*52,ops=v('sc-ops')*52,cost=(man+ops)*v('sc-rate'),leak=v('sc-leads')*Math.min(100,v('sc-close'))/100*v('sc-value')*12;
 var g=+document.getElementById('sc-g1').value+ +document.getElementById('sc-g2').value+ +document.getElementById('sc-g3').value+ +document.getElementById('sc-g4').value;
 document.getElementById('o-manual').textContent=num(man);document.getElementById('o-ops').textContent=num(ops);
 document.getElementById('o-cost').textContent=money(cost);document.getElementById('o-leak').textContent=money(leak);document.getElementById('o-score').textContent=g;
 var fit,hours=man+ops;
 if(g>=15&&(leak>0||hours>=500))fit=PT?'Bom encaixe para conversar: há espaço claro para ganhar horas e receita.':'Strong fit for a conversation: clear room to win back hours and revenue.';
 else if(g>=10&&(leak>0||hours>=300))fit=PT?'Provável encaixe: vale mapear melhor no diagnóstico.':'Likely fit: worth mapping properly in discovery.';
 else fit=PT?'Ainda cedo: talvez o melhor seja começar menor ou esperar.':'Early: it may be better to start smaller or wait.';
 document.getElementById('o-fit').textContent=fit;
 out={man:man,ops:ops,cost:cost,leak:leak,g:g,fit:fit}}
sc.addEventListener('input',calc);sc.addEventListener('change',calc);calc();
var b=document.getElementById('sc-copy');
if(b)b.addEventListener('click',function(){
 var t=(PT?'Diagnóstico WATW\nHoras manuais/ano: ':'WATW discovery scorecard\nManual hours/year: ')+num(out.man)+(PT?'\nHoras de operação/ano: ':'\nOperations hours/year: ')+num(out.ops)+(PT?'\nCusto anual: ':'\nYearly cost: ')+money(out.cost)+(PT?'\nReceita vazando/ano: ':'\nRevenue leaking/year: ')+money(out.leak)+(PT?'\nCrescimento (de 20): ':'\nGrowth (of 20): ')+out.g+'\n'+out.fit;
 var done=function(){b.textContent=PT?'Copiado':'Copied'};
 try{navigator.clipboard.writeText(t).then(done,done)}catch(e){done()}});
})();
