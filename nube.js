/* Intercambio por Dropbox. Lo que sube va cifrado (AES-256-GCM, clave derivada con PBKDF2-SHA256); mismo formato que nube_cifrar en PHP */
var Nube=(function(){'use strict';
var KEY='krea-nube',IT=600000;
function b64(u){var s='',i;for(i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return btoa(s);}
function un64(t){return Uint8Array.from(atob(t),function(c){return c.charCodeAt(0);});}
function utf(t){return new TextEncoder().encode(t);}
function key(pass,salt){return crypto.subtle.importKey('raw',utf(pass.normalize('NFC')),'PBKDF2',false,['deriveKey']).then(function(k){return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:salt,iterations:IT},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);});}
function seal(pass,text){var s=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 return key(pass,s).then(function(k){return crypto.subtle.encrypt({name:'AES-GCM',iv:iv},k,utf(text));}).then(function(c){c=new Uint8Array(c);var o=new Uint8Array(28+c.length);o.set(s);o.set(iv,16);o.set(c,28);return'KREAC1.'+b64(o);});}
function unseal(pass,t){t=String(t).trim();if(t.slice(0,7)!=='KREAC1.')return Promise.reject(new Error('El fichero de la nube no es de Krea.'));
 var o;try{o=un64(t.slice(7));}catch(e){return Promise.reject(new Error('El fichero de la nube está dañado.'));}
 return key(pass,o.slice(0,16)).then(function(k){return crypto.subtle.decrypt({name:'AES-GCM',iv:o.slice(16,28)},k,o.slice(28));}).then(function(p){return new TextDecoder().decode(p);},function(){throw new Error('La clave de cifrado no coincide, o el fichero está dañado.');});}
function conf(c){try{if(c===null)localStorage.removeItem(KEY);else if(c)localStorage.setItem(KEY,JSON.stringify(c));return JSON.parse(localStorage.getItem(KEY));}catch(e){return null;}}
/* Dropbox: permiso limitado a su propia carpeta de aplicación, sin clave secreta (OAuth con PKCE). APP es la «App key», que es pública */
var APP='rzomvynjpid0w2o',API='https://api.dropboxapi.com',CON='https://content.dropboxapi.com',PEND=KEY+'-permiso';
function url64(u){return b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function http(u,o){o.method='POST';o.credentials='omit';o.cache='no-store';o.signal=AbortSignal.timeout(20000);
 return fetch(u,o).catch(function(e){throw new Error(e.name==='TimeoutError'?'Dropbox no responde.':'No hay conexión con Dropbox.');});}
/* El verificador se guarda hasta terminar: el móvil puede cerrar la pantalla mientras se da el permiso */
function link(){var v=url64(crypto.getRandomValues(new Uint8Array(48)));localStorage.setItem(PEND,v);
 return crypto.subtle.digest('SHA-256',utf(v)).then(function(h){return'https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:APP,response_type:'code',code_challenge:url64(new Uint8Array(h)),code_challenge_method:'S256',token_access_type:'offline'});});}
function token(p){p.client_id=APP;return http(API+'/oauth2/token',{body:new URLSearchParams(p)}).then(function(r){return r.json().catch(function(){return{};}).then(function(d){
  if(r.ok&&d.access_token)return d;throw new Error(d.error==='invalid_grant'?(p.code?'Dropbox no acepta ese código. Pide otro: cada uno sirve una sola vez.':'Dropbox ha retirado el permiso. Vuelve a conectar.'):'Dropbox ha respondido con el error '+r.status+'.');});});}
function connect(code){var v=localStorage.getItem(PEND);if(!v)return Promise.reject(new Error('Primero abre Dropbox desde el botón y pide el código.'));
 return token({grant_type:'authorization_code',code:code,code_verifier:v}).then(function(d){if(!d.refresh_token)throw new Error('Dropbox no ha dado un permiso duradero.');localStorage.removeItem(PEND);return d.refresh_token;});}
function client(c){var tok=null,till=0;
 function auth(){return tok&&Date.now()<till?Promise.resolve(tok):token({grant_type:'refresh_token',refresh_token:c.ref}).then(function(d){tok=d.access_token;till=Date.now()+((d.expires_in||600)-60)*1000;return tok;});}
 function call(u,h,b){return auth().then(function(t){h.Authorization='Bearer '+t;return http(u,{headers:h,body:b});}).then(function(r){if(r.ok)return r;return r.text().then(function(x){
   var e=new Error(r.status===401&&/missing_scope/.test(x)?'A la aplicación de Dropbox le faltan permisos. Márcalos en «Permissions» y vuelve a conectar.':r.status===401?'Dropbox ha retirado el permiso. Vuelve a conectar.':/insufficient_space/.test(x)?'Tu Dropbox está lleno.':/not_found/.test(x)?'El fichero no está en Dropbox.':'Dropbox ha respondido con el error '+r.status+'.');throw e;});});}
 function rpc(p,a){return call(API+'/2/files/'+p,{'Content-Type':'application/json'},JSON.stringify(a)).then(function(r){return r.json();});}
 return{
  put:function(n,t){return call(CON+'/2/files/upload',{'Content-Type':'application/octet-stream','Dropbox-API-Arg':JSON.stringify({path:'/'+n,mode:'overwrite',mute:true})},t);},
  get:function(n){return call(CON+'/2/files/download',{'Dropbox-API-Arg':JSON.stringify({path:'/'+n})}).then(function(r){return r.text();});},
  list:function(){var a=[];function add(d){d.entries.forEach(function(x){if(x['.tag']==='file')a.push(x.name);});return d.has_more?rpc('list_folder/continue',{cursor:d.cursor}).then(add):a;}return rpc('list_folder',{path:''}).then(add);},
  del:function(n){return rpc('delete_v2',{path:'/'+n});}};}
/* Crea un fichero propio, lo lee, lo compara y lo borra. No toca nada más */
function test(c,step){var k=client(c),n='prueba-'+Date.now()+'.krea',t='Prueba de Krea: ñ € '+Math.random(),up=false;
 step('Subiendo un fichero cifrado…');
 return seal(c.key,t).then(function(s){return k.put(n,s);}).then(function(){up=true;step('Leyéndolo…');return k.list();}).then(function(l){if(l.indexOf(n)<0)throw new Error('El fichero subido no aparece en la carpeta.');return k.get(n);}).then(function(s){return unseal(c.key,s);}).then(function(x){if(x!==t)throw new Error('Lo leído no coincide con lo subido.');step('Borrándolo…');return k.del(n);}).then(function(){up=false;},function(e){if(!up)throw e;return k.del(n).then(function(){throw e;},function(){throw e;});});}
return{app:function(){return APP;},link:link,connect:connect,conf:conf,client:client,test:test,seal:seal,unseal:unseal};})();
