/* LigaVolt shared: Volt AI agent (ElevenLabs, voice only), lead forms, contact block, scroll reveal */
// ====== Edite aqui: contatos do site ======
const LIGAVOLT_CONTATO={
  whatsapp:"",                    // DDI+DDD+número, só dígitos (ex.: "5547999999999"). Vazio = mostra "número a definir"
  email:"contato@ligavolt.com"    // criar no Cloudflare Email Routing (encaminha para o seu Gmail)
};
// ====== Parceiros mostrados no site público ======
// false = some do site tudo que tem data-parceiro="blev" (seção "Escola parceira" e o card no Ecossistema)
const MOSTRAR_PARCEIRO_BLEV=true;
if(!MOSTRAR_PARCEIRO_BLEV)document.querySelectorAll('[data-parceiro="blev"]').forEach(e=>e.remove());
(()=>{
const AGENT="agent_4001m8qqb83hfb1tm8h1xcpax6nn",SDK="/talk-ai-assets/elevenlabs-client.iife.js?v=1",AGENDAR="/agendar";
const $=id=>document.getElementById(id);
const BOT='<svg viewBox="18 0 84 142" aria-hidden="true"><g class="lvbob"><line x1="60" y1="10" x2="60" y2="26" stroke="#9fb3c8" stroke-width="3"/><circle cx="60" cy="9" r="6" fill="#2ad4ff" class="lvpulse"/><rect x="22" y="40" width="8" height="16" rx="4" fill="#e3262f"/><rect x="90" y="40" width="8" height="16" rx="4" fill="#e3262f"/><rect x="28" y="24" width="64" height="48" rx="18" fill="#f4f7fb"/><rect x="36" y="34" width="48" height="26" rx="12" fill="#0b1630"/><g class="lveyes"><rect x="46" y="41" width="8" height="11" rx="4" fill="#2ad4ff"/><rect x="66" y="41" width="8" height="11" rx="4" fill="#2ad4ff"/></g><path d="M53 55q7 4 14 0" stroke="#2ad4ff" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="22" y="80" width="12" height="30" rx="6" fill="#dfe6ee"/><rect x="86" y="50" width="12" height="34" rx="6" fill="#dfe6ee"/><rect x="36" y="76" width="48" height="44" rx="14" fill="#f4f7fb"/><rect x="36" y="100" width="48" height="20" rx="10" fill="#dfe6ee"/><path d="M63 83l-9 15h7l-3 11 10-16h-7z" fill="#e3262f"/><rect x="44" y="118" width="12" height="20" rx="5" fill="#c9d1db"/><rect x="64" y="118" width="12" height="20" rx="5" fill="#c9d1db"/></g></svg>';
const css=`.lvbot{display:flex;align-items:center;gap:8px;background:rgba(42,212,255,.1);border:1px solid rgba(42,212,255,.35);color:#eaf1f8;border-radius:999px;padding:4px 14px 4px 4px;font:800 14px Archivo,sans-serif;cursor:pointer;white-space:nowrap}
.lvbot:hover{background:rgba(42,212,255,.2)}.lvbot .av{width:38px;height:38px;border-radius:50%;background:#0b1630;display:grid;place-items:center;overflow:hidden}.lvbot .av svg{width:30px;height:46px;margin-top:10px}
@media(max-width:520px){.lvbot:not(.float) span:last-child{display:none}.lvbot{padding:4px}}
.lvbot.float{position:fixed;right:16px;bottom:16px;z-index:60;box-shadow:0 12px 40px -12px rgba(0,0,0,.8);background:#0b1630}
.lvbob{animation:lvbob 3s ease-in-out infinite}.lvpulse{animation:lvp 1.6s ease-in-out infinite}.lveyes{animation:lveye 4s infinite;transform-origin:60px 46px}
@keyframes lvbob{50%{transform:translateY(-3px)}}@keyframes lvp{50%{opacity:.35}}@keyframes lveye{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
.lvpanel{position:fixed;right:16px;bottom:16px;z-index:80;width:min(380px,calc(100% - 32px));background:#0b1426;border:1px solid #1d2b42;border-radius:20px;padding:16px;box-shadow:0 30px 80px -20px #000;color:#eaf1f8;font:15px/1.45 Archivo,sans-serif}
.lvpanel .top{display:flex;gap:10px;align-items:center}.lvpanel .top svg{width:40px;height:62px}.lvpanel .st{font-size:13px;color:#9aabbf}
.lvlog{max-height:260px;overflow:auto;display:grid;gap:8px;margin:12px 0}.lvlog div{background:#132036;border-radius:12px;padding:8px 12px}.lvlog div.u{background:rgba(42,212,255,.16);justify-self:end}
.lvrow{display:flex;flex-wrap:wrap;gap:8px}.lvrow button,.lvrow a{font:700 14px Archivo,sans-serif;border-radius:999px;padding:9px 16px;border:0;cursor:pointer;text-decoration:none}
.lvrow .end{background:#e3262f;color:#fff}.lvrow .gh{background:transparent;color:#eaf1f8;box-shadow:inset 0 0 0 1.5px #1d2b42}
.lvtxt{display:flex;gap:8px;margin-bottom:10px}.lvtxt input{flex:1;font:inherit;color:inherit;background:#05080f;border:1px solid #1d2b42;border-radius:10px;padding:9px 12px}.lvtxt button{font:700 14px Archivo;border:0;border-radius:10px;background:#2ad4ff;color:#04121c;padding:0 14px}`;
const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
const slot=$("voltSlot");const b=document.createElement("button");b.type="button";b.className="lvbot"+(slot?"":" float");
b.setAttribute("aria-label","Converse com o Volt, consultor de IA da LigaVolt");b.innerHTML=`<span class="av">${BOT}</span><span id="lvSay">Fale com o Volt</span>`;
(slot||document.body).appendChild(b);
const p=document.createElement("div");p.className="lvpanel";p.hidden=true;p.setAttribute("role","dialog");p.setAttribute("aria-label","Conversa com o Volt");
p.innerHTML=`<div class="top">${BOT}<div><b>Volt · consultor LigaVolt</b><div class="st" id="lvSt">Conectando…</div></div></div><div class="lvlog" id="lvLog" aria-live="polite"></div><form class="lvtxt" id="lvTxt" hidden><input id="lvIn" placeholder="Escreva aqui" autocomplete="off"><button>Enviar</button></form><div class="lvrow"><button type="button" class="end" id="lvEnd">Encerrar</button><button type="button" class="gh" id="lvTB" hidden>Conversar por texto</button><a class="gh" href="${AGENDAR}" target="_blank" rel="noopener">Agendar com o Felipe</a></div>`;
document.body.appendChild(p);
let conv=null,sdkP=null,textMode=false;
const say=t=>{$("lvSay").textContent=t},stt=t=>{$("lvSt").textContent=t};
const log=(t,u)=>{const d=document.createElement("div");if(u)d.className="u";d.textContent=t;$("lvLog").appendChild(d);$("lvLog").scrollTop=1e6};
const loadSdk=()=>window.ElevenLabsClient?Promise.resolve():(sdkP||(sdkP=new Promise((res,rej)=>{const s=document.createElement("script");s.src=SDK;s.onload=res;s.onerror=()=>{sdkP=null;rej(new Error("sdk"))};document.head.appendChild(s)})));
function start(text){
  if(conv)return;textMode=!!text;p.hidden=false;$("lvLog").innerHTML="";$("lvTxt").hidden=!textMode;$("lvTB").hidden=true;stt("Conectando…");say("Conectando…");
  loadSdk().then(()=>ElevenLabsClient.Conversation.startSession({agentId:AGENT,connectionType:textMode?"websocket":"webrtc",overrides:{conversation:{textOnly:textMode}},
    onConnect:()=>{stt(textMode?"Conversa por texto":"Ouvindo… pode falar");say("Estou ouvindo!")},
    onDisconnect:()=>{conv=null;stt("Conversa encerrada");say("Fale com o Volt")},
    onModeChange:o=>{if(!conv)return;const sp=o.mode==="speaking";stt(sp?"Volt falando…":(textMode?"Sua vez":"Ouvindo… pode falar"))},
    onMessage:m=>{const t=String(m.message||"").trim();if(t)log(t,m.source==="user"||m.role==="user")},
    onError:e=>{window.console&&console.warn("volt",e)}}))
  .then(c=>{conv=c;const sg=window.ligaSeg;if(sg&&c&&c.sendContextualUpdate){try{c.sendContextualUpdate("Perfil escolhido pelo visitante no site: "+sg+". Pule a pergunta de perfil e vá direto ao caminho certo.")}catch(e){}}})
  .catch(err=>{conv=null;say("Fale com o Volt");const denied=/permission|denied|NotAllowed|microphone/i.test(String(err&&(err.message||err.name||err)));
    if(denied){stt("Sem acesso ao microfone");log("Não consegui usar o microfone. Quer conversar por texto?");$("lvTB").hidden=false}
    else{stt("Não foi possível conectar aqui");log("O Volt funciona no site publicado. Você também pode agendar direto com o Felipe.")}});
}
$("lvEnd").onclick=()=>{if(conv){try{conv.endSession()}catch(e){}}conv=null;p.hidden=true;say("Fale com o Volt")};
$("lvTB").onclick=()=>start(true);
$("lvTxt").onsubmit=e=>{e.preventDefault();const v=$("lvIn").value.trim();if(!v||!conv)return;try{conv.sendUserMessage(v)}catch(x){}log(v,1);$("lvIn").value=""};
b.onclick=()=>start(false);
document.querySelectorAll("[data-volt]").forEach(el=>el.addEventListener("click",e=>{e.preventDefault();if(el.dataset.volt)window.ligaSeg=el.dataset.volt;start(false)}));
window.LV={volt:start};

// lead forms: <form class="lf" data-tipo="...">
document.querySelectorAll("form.lf").forEach(f=>f.addEventListener("submit",ev=>{
  ev.preventDefault();const g=n=>(f.querySelector(`[name=${n}]`)||{}).value||"";const ok=f.querySelector(".ok");ok.hidden=false;
  const nome=g("nome").trim(),tel=g("tel").trim();
  if(!nome){ok.textContent="Escreva seu nome para continuarmos.";return}
  if(!tel){ok.textContent="Deixe seu WhatsApp para o Felipe te retornar.";return}
  ok.textContent="Enviando…";
  fetch("/api/lead",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({site:g("site"),nome,escritorio:g("perfil")||f.dataset.tipo,whatsapp:tel,tipo:"LigaVolt",obs:g("msg"),pagina:"LigaVolt "+(f.dataset.tipo||"hub"),url:location.href,ref:window.ligaSeg||""})})
   .then(r=>r.json()).then(j=>{if(j&&j.ok){ok.textContent="Recebido! O Felipe te chama no WhatsApp em até 1 dia útil.";f.reset()}else throw 0})
   .catch(()=>{ok.innerHTML=`Não consegui enviar daqui. <a href="${AGENDAR}" target="_blank" rel="noopener" style="color:#2ad4ff">Agende direto com o Felipe</a>.`});
}));

// contact block
const C=LIGAVOLT_CONTATO;
document.querySelectorAll("[data-contact]").forEach(el=>{
  const wa=C.whatsapp?`<a href="https://wa.me/${C.whatsapp}" target="_blank" rel="noopener">WhatsApp: +${C.whatsapp.replace(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/,"$1 $2 $3-$4")}</a>`:`WhatsApp: <small>número a definir</small>`;
  el.innerHTML=`<div>💬 ${wa}</div><div>✉️ <a href="mailto:${C.email}">${C.email}</a></div>`;
});

// reveal
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll(".rv").forEach(el=>io.observe(el));
})();
