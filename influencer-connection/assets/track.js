/* Influencer Connection: consent + first-party click attribution (LGPD).
   - Nothing is written until the visitor chooses. "Essential only" stores just that choice.
   - With "Accept tracking", a first-party cookie `ic_attr` remembers the creator code and UTM tags
     from the landing URL for 30 days (last click wins). No third-party scripts, no fingerprinting.
   - Landing URL format for creators: /influencer-connection/?c=CREATORCODE&utm_campaign=...
   - window.ICTrack.attribution() returns the stored click (or null) for forms and, later, checkout. */
(function(){
 var KEY='ic_consent', COOKIE='ic_attr', DAYS=30;
 var PARAMS=['c','ref','utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
 function getConsent(){try{return localStorage.getItem(KEY)}catch(e){return null}}
 function saveConsent(v){try{localStorage.setItem(KEY,v)}catch(e){}}
 function readCookie(){var m=document.cookie.match(/(?:^|;\s*)ic_attr=([^;]*)/);if(!m)return null;try{return JSON.parse(decodeURIComponent(m[1]))}catch(e){return null}}
 function writeCookie(o){document.cookie=COOKIE+'='+encodeURIComponent(JSON.stringify(o))+';max-age='+(DAYS*86400)+';path=/;SameSite=Lax'+(location.protocol==='https:'?';Secure':'')}
 function clearCookie(){document.cookie=COOKIE+'=;max-age=0;path=/;SameSite=Lax'}
 function fromUrl(){
  var q=new URLSearchParams(location.search),o={},any=false;
  PARAMS.forEach(function(k){var v=q.get(k);if(v){o[k]=v.slice(0,80);any=true}});
  if(!any)return null;
  if(!o.c&&o.ref)o.c=o.ref;delete o.ref;
  o.t=new Date().toISOString();
  o.id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2);
  return o;
 }
 var landing=fromUrl();
 function apply(){
  var c=getConsent();
  if(c==='all'){if(landing)writeCookie(landing)}
  else clearCookie();
 }
 function choose(v){saveConsent(v);apply();hide();document.dispatchEvent(new CustomEvent('ic:consent',{detail:v}))}
 var box;
 function show(){if(box)box.hidden=false}
 function hide(){if(box)box.hidden=true}
 window.ICTrack={
  consent:getConsent,
  attribution:function(){return getConsent()==='all'?readCookie():null},
  open:show
 };
 document.addEventListener('DOMContentLoaded',function(){
  box=document.getElementById('consent');
  if(!box)return;
  box.querySelectorAll('[data-consent]').forEach(function(b){b.addEventListener('click',function(){choose(b.getAttribute('data-consent'))})});
  var s=document.getElementById('cookieSettings');if(s)s.addEventListener('click',show);
  if(!getConsent())show();else apply();
 });
})();
