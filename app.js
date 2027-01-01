(function(){
'use strict';
var VER=1,DATA={exp:'',at:'',label:'',orders:[]};
var KEY='krea-movil',PAY=['Efectivo','Bizum','Tarjeta','Transferencia','Otro'];
var ACT={ped:['Prendas pedidas','Pedidas','ord'],rec:['Prendas recibidas','Recibidas','rec'],mar:['Prendas marcadas','Marcadas','mar'],ent:['Entregar prendas','Entregadas','del']};
var app=document.getElementById('app'),bar=document.getElementById('bar');
var S={notes:[],draft:{},data:null},store=false,storeErr='',view={v:'home'},msg='',bad='',q='';

function $(t,a){var e=document.createElement(t),i;a=a||{};for(i in a){if(i==='on')e.onclick=a[i];else if(i==='text')e.textContent=a[i];else if(i==='cls')e.className=a[i];else if(i in e&&i!=='list')e[i]=a[i];else e.setAttribute(i,a[i]);}
 for(i=2;i<arguments.length;i++)if(arguments[i]!=null)e.appendChild(typeof arguments[i]==='string'?document.createTextNode(arguments[i]):arguments[i]);return e;}
function pad(n){return(n<10?'0':'')+n;}
function today(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function es(d){return d?d.split('-').reverse().join('/'):'';}
function eur(x){var p=(Math.round(x*100)/100).toFixed(2).split('.');return p[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+p[1]+' €';}
function num(s){s=String(s).replace(/[€\s]/g,'');if(s.indexOf(',')>=0)s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return /^\d+(\.\d+)?$/.test(s)?Math.round(parseFloat(s)*100)/100:0;}
function dec(x){return x.toFixed(2).replace('.',',');}
function load(){try{var r=localStorage.getItem(KEY);if(r){var o=JSON.parse(r);if(o&&o.notes)S=o;if(S.data)DATA=S.data;}localStorage.setItem(KEY+'-t','1');store=localStorage.getItem(KEY+'-t')==='1';}catch(e){store=false;storeErr=e.name||'error';}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));store=true;}catch(e){store=false;storeErr=e.name||'error';}}
function unsent(){return S.notes.filter(function(n){return!n.sent;});}

/* Estado de un encargo = datos de la tablet + lo anotado en el móvil */
function state(o){var s={l:o.l.map(function(x){return{t:x.t,q:x.q,ord:x.ord,rec:x.rec,mar:x.mar,del:x.del};}),d:o.d.map(function(x){return{t:x.t,s:x.s};}),paid:o.paid};
 S.notes.forEach(function(n){if(n.o!==o.n)return;
  if(ACT[n.k])n.u.forEach(function(u){if(s.l[u[0]])s.l[u[0]][ACT[n.k][2]]+=u[1];});
  if(n.k==='cob')s.paid+=n.eur;
  if(n.k==='dti')n.d.forEach(function(u){if(s.d[u[0]])s.d[u[0]].s=n.s;});});
 s.l.forEach(function(x){x.mar=Math.max(x.mar,x.del);x.rec=Math.max(x.rec,x.mar);x.ord=Math.max(x.ord,x.rec);});
 s.pend=Math.max(0,Math.round((o.total-s.paid)*100)/100);
 return s;}
function sum(s,f){return s.l.reduce(function(a,x){return a+x[f];},0);}
function order(n){return DATA.orders.filter(function(o){return o.n===n;})[0];}
function money(o,g){return eur(g*o.base/o.total)+' sin IVA ('+eur(g)+' con IVA)';}

function describe(n){var o=n.o&&order(n.o),h=n.o?n.o+' · '+(n.c||'')+'\n':'',d=es(n.date);
 if(ACT[n.k])return h+ACT[n.k][1]+' ('+d+'): '+n.u.map(function(u){return u[1]+' × '+u[2];}).join('; ')+(n.x?'\nNota: '+n.x:'');
 if(n.k==='cob')return h+'Cobrado ('+d+'): '+(o?money(o,n.eur):eur(n.eur))+', '+n.m+(n.x?'\nNota: '+n.x:'');
 if(n.k==='dti')return h+'DTI '+n.s+' ('+d+'): '+n.d.map(function(u){return u[1];}).join('; ')+(n.x?'\nNota: '+n.x:'');
 if(n.k==='new')return'NUEVO ENCARGO: '+n.c+(n.tel?' · '+n.tel:'')+'\n'+n.x+(n.imp?'\nImporte hablado: '+n.imp+' '+n.iva:'')+(n.sen?'\nSeñal cobrada: '+n.sen+' con IVA, '+n.m:'')+(n.due?'\nPara el '+es(n.due):'');
 return'SIN ENCARGO EN LA LISTA ('+d+'): '+n.c+'\n'+n.x;}

/* Código que leerá la tablet: base64 con suma de comprobación, para saber si WhatsApp lo ha cortado o cambiado */
function crc(s){var a=1,b=0,i;for(i=0;i<s.length;i++){a=(a+s.charCodeAt(i))%65521;b=(b+a)%65521;}return((b*65536+a)>>>0).toString(16);}
function pack(notes){var b=btoa(unescape(encodeURIComponent(JSON.stringify({v:1,exp:DATA.exp,notes:notes}))));return'[KREA1:'+crc(b)+':'+b+']';}
function message(ns){return'KREA MÓVIL · '+ns.length+(ns.length===1?' anotación':' anotaciones')+'\n\n'+ns.map(function(n,i){return(i+1)+'. '+describe(n);}).join('\n\n')+'\n\nNo borres esta línea, la lee la tablet:\n'+pack(ns.map(function(n){var c=JSON.parse(JSON.stringify(n));delete c.sent;return c;}));}

function add(n){n.id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);n.at=new Date().toISOString();S.notes.push(n);save();}
function go(v,m,b){view=v;msg=m||'';bad=b||'';render();window.scrollTo(0,0);}
function back(v){return $('button',{text:'← Volver',on:function(){go(v||{v:'home'});}});}
function field(l,e){return $('label',{},l,e);}
function dateIn(){return $('input',{type:'date',value:today(),max:today()});}
function err(f,t){var e=f.querySelector('.err');if(!e){e=$('p',{cls:'warn err',role:'alert'});f.appendChild(e);}e.textContent=t;e.scrollIntoView({block:'center'});}

function home(){
 if(S.data&&S.data.min>VER)app.appendChild($('p',{cls:'warn',text:'La tablet usa una versión más nueva que esta pantalla. Con cobertura, cierra Krea y ábrela dos veces para actualizarla.'}));
 app.appendChild($('div',{cls:'two'},$('button',{cls:'p',text:'Nuevo encargo',on:function(){go({v:'new'});}}),$('button',{text:'No está en la lista',on:function(){go({v:'free'});}})));
 var s=$('input',{type:'search',placeholder:'Buscar cliente o número',value:q,'aria-label':'Buscar encargo'}),list=$('div',{style:'margin-top:12px'});
 s.style.marginTop='12px';s.oninput=function(){q=s.value;fill();};
 function fill(){list.textContent='';var k=q.toLowerCase().trim(),c=0;DATA.orders.forEach(function(o){if(k&&(o.n+' '+o.c).toLowerCase().indexOf(k)<0)return;c++;var t=state(o),u=sum(t,'q');
  list.appendChild($('button',{cls:'ord',on:function(){go({v:'ord',n:o.n});}},$('strong',{text:o.c}),$('span',{cls:'muted',text:o.n+' · Entrega '+o.due}),$('span',{text:'Entregadas '+sum(t,'del')+' de '+u}),$('span',{text:t.pend>0?'Por cobrar: '+money(o,t.pend):'Cobrado'})));});
  if(!c)list.appendChild($('p',{cls:'muted',text:!S.data?'Todavía no has cargado los encargos de la tablet. Puedes anotar igual.':'Ningún encargo coincide. Puedes apuntarlo en «No está en la lista».'}));}
 fill();app.appendChild(s);app.appendChild(list);
 app.appendChild($('button',{cls:'wide',text:S.data?'Cargar otro fichero':'Cargar encargos',on:function(){go({v:'load'});}}));}

/* Fichero de la tablet: texto JSON. Se comprueba entero antes de sustituir lo que hay */
function parseFile(t){var d;try{d=JSON.parse(String(t).replace(/^\uFEFF/,'').trim());}catch(e){throw new Error('Este fichero no es de la tablet, o ha llegado cortado.');}
 var N=function(x){return typeof x==='number'&&isFinite(x)&&x>=0;},T=function(x){return typeof x==='string';};
 if(!d||d.krea!==1||!T(d.exp)||!/^\d{4}-\d\d-\d\d$/.test(d.at)||!T(d.label)||!Array.isArray(d.orders))throw new Error('Este fichero no es una exportación de encargos de la tablet.');
 d.orders.forEach(function(o){if(!o||!T(o.n)||!T(o.c)||!T(o.due)||!N(o.total)||!N(o.base)||!N(o.paid)||!Array.isArray(o.l)||!Array.isArray(o.d)||!o.l.every(function(x){return x&&T(x.t)&&N(x.q)&&N(x.ord)&&N(x.rec)&&N(x.mar)&&N(x.del);})||!o.d.every(function(x){return x&&T(x.t)&&['no','pedido','recibido'].indexOf(x.s)>=0;}))throw new Error('El fichero está dañado. Vuelve a exportarlo en la tablet.');});
 if(d.pay!==undefined&&(!Array.isArray(d.pay)||!d.pay.length||!d.pay.every(T)))throw new Error('El fichero está dañado. Vuelve a exportarlo en la tablet.');
 return d;}
function take(t){var d;try{d=parseFile(t);}catch(e){return go({v:'load'},'',e.message);}
 if(S.data&&(S.data.stamp||0)>(d.stamp||0))return go({v:'load'},'','Ese fichero es más antiguo que el que ya tienes ('+S.data.label+'). No lo he cargado.');
 var ap=Array.isArray(d.applied)?d.applied:[];S.notes=S.notes.filter(function(n){return ap.indexOf(n.id)<0;}); /* lo ya importado en la tablet viene sumado: fuera de aquí */
 S.data=d;DATA=d;save();q='';go({v:'home'},'Cargados '+d.orders.length+' encargos del '+d.label+'.');}
function vNube(){var c=Nube.conf()||{},card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Conectar con Dropbox'}));app.appendChild(back({v:'load'}));app.appendChild(card);
 if(!Nube.app()){card.appendChild($('p',{text:'Todavía no está preparado: falta la «App key» de Dropbox.'}));return;}
 var st=$('p',{cls:'muted',role:'status'});
 function run(n,b){st.textContent='Conectando…';b.disabled=true;var o=card.querySelector('.err');if(o)o.remove();
  (n.ref?Promise.resolve(n.ref):Nube.connect(n.code)).then(function(r){n={ref:r,key:n.key};Nube.conf(n);return Nube.test(n,function(t){st.textContent=t;});}).then(function(){n.ok=1;Nube.conf(n);go({v:'nube'},'Conexión correcta: el fichero de prueba se ha subido cifrado, leído y borrado.');},function(e){if(Nube.conf()&&!c.ref)go({v:'nube'},'',e.message);else{b.disabled=false;st.textContent='';err(card,e.message);}});}
 if(c.ref){card.appendChild($('p',{text:c.ok?'Este móvil está conectado a la carpeta de Krea en tu Dropbox.':'El permiso está dado, pero la prueba no ha terminado bien.'}));
  var b1=$('button',{cls:'p wide',text:'Probar otra vez',on:function(){run({ref:c.ref,key:c.key},b1);}});card.appendChild(b1);card.appendChild(st);
  app.appendChild($('button',{cls:'wide',text:'Olvidar esta conexión',on:function(){Nube.conf(null);go({v:'nube'},'Conexión olvidada en este móvil. Para anular el permiso, quita la aplicación en los ajustes de Dropbox.');}}));return;}
 var k=$('input',{type:'text',autocomplete:'off',autocapitalize:'none',spellcheck:false}),q=$('input',{type:'text',autocomplete:'off',autocapitalize:'none',spellcheck:false});
 card.appendChild($('p',{text:'1. Abre Dropbox, acepta y copia el código que te da.'}));
 card.appendChild($('button',{cls:'wide',text:'Abrir Dropbox',on:function(){var w=window.open('','_blank');Nube.link().then(function(u){if(w){w.opener=null;w.location=u;}else location.href=u;});}}));
 card.appendChild(field('2. Pega aquí el código',q));card.appendChild(field('3. Clave de cifrado: invéntala, 12 letras o más. Pondrás la misma en la tablet',k));
 var b=$('button',{cls:'p wide',style:'margin-top:14px',text:'Conectar y probar',on:function(){var n={code:q.value.trim(),key:k.value.trim()};if(!n.code)return err(card,'Pega el código de Dropbox.');if(n.key.length<12)return err(card,'La clave de cifrado necesita al menos 12 letras.');run(n,b);}});
 card.appendChild(b);card.appendChild(st);}
function vLoad(){app.appendChild(back());var card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Cargar encargos'}),$('p',{text:'En WhatsApp, mantén pulsado el fichero de la tablet, toca «Compartir» y elige «Krea». O búscalo aquí:'}));
 var f=$('input',{type:'file','aria-label':'Fichero de la tablet'});f.onchange=function(){if(!f.files[0])return;var r=new FileReader();r.onload=function(){take(r.result);};r.onerror=function(){go({v:'load'},'','No he podido leer el fichero.');};r.readAsText(f.files[0]);};
 card.appendChild(f);app.appendChild(card);
 app.appendChild($('button',{cls:'wide',style:'margin-bottom:12px',text:'Conectar con Dropbox (prueba)',on:function(){go({v:'nube'});}}));
 if(S.data||S.notes.length){var n=unsent().length,b=$('button',{cls:'wide',text:'Borrar los encargos de este móvil',on:function(){if(b.dataset.ok){S={notes:[],draft:{},data:null};DATA={exp:'',at:'',label:'',orders:[]};save();return go({v:'home'},'Borrado. La tablet no cambia.');}b.dataset.ok=1;b.textContent=n?'Se perderán '+n+' sin enviar. Pulsa otra vez para borrar':'Pulsa otra vez para borrar';}});app.appendChild(b);}
 app.appendChild($('p',{cls:'muted',text:'Los encargos se guardan solo en este móvil. Versión '+VER+'.'}));}

function vOrder(o){var t=state(o),u=sum(t,'q');
 app.appendChild(back());
 var c=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:o.c}),$('p',{cls:'muted',style:'margin:0 0 8px',text:o.n+' · Entrega '+o.due}),$('p',{style:'margin:0 0 12px'},$('b',{text:t.pend>0?'Por cobrar: '+money(o,t.pend):'Cobrado'})));
 var g=$('div',{cls:'two'});
 function b(text,left,v,p){g.appendChild($('button',{cls:p?'p':'',disabled:left<=0,on:function(){go(v);}},text+(left>0&&v.v!=='cob'?' ('+left+')':'')));}
 b('Entregar',u-sum(t,'del'),{v:'act',n:o.n,k:'ent'},1);b('Cobrar',t.pend,{v:'cob',n:o.n},1);
 b('Pedidas',u-sum(t,'ord'),{v:'act',n:o.n,k:'ped'});b('Recibidas',u-sum(t,'rec'),{v:'act',n:o.n,k:'rec'});b('Marcadas',u-sum(t,'mar'),{v:'act',n:o.n,k:'mar'});
 b('DTI pedido',t.d.filter(function(x){return x.s==='no';}).length,{v:'dti',n:o.n,s:'pedido'});b('DTI recibido',t.d.filter(function(x){return x.s!=='recibido';}).length,{v:'dti',n:o.n,s:'recibido'});
 c.appendChild(g);app.appendChild(c);
 c=$('div',{cls:'card'},$('h2',{text:'Prendas y DTI'}));
 t.l.forEach(function(x){c.appendChild($('div',{cls:'row'},$('div',{},$('b',{text:x.q+' × '+x.t}),$('div',{cls:'muted',text:'Pedidas '+x.ord+' · Recibidas '+x.rec+' · Marcadas '+x.mar+' · Entregadas '+x.del}))));});
 t.d.forEach(function(x){c.appendChild($('div',{cls:'row'},$('div',{},$('b',{text:'DTI: '+x.t}),$('div',{cls:'muted',text:x.s==='no'?'Sin pedir':x.s==='pedido'?'Pedido':'Recibido'}))));});
 app.appendChild(c);}

function vAct(o,k){var t=state(o),f=ACT[k][2],card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:ACT[k][0]}),$('p',{cls:'muted',text:o.c+'. '+(k==='ped'?'Salen todas las que faltan.':'Salen las que ya estaban '+{rec:'pedidas',mar:'recibidas',ent:'marcadas'}[k]+' en la tablet.')+' Corrige lo que no cuadre.'})),val=[],outs=[],lefts=[],prev={rec:'ord',mar:'rec',ent:'mar'}[k];
 t.l.forEach(function(x,i){var left=x.q-x[f];if(left<=0)return;val[i]=prev?Math.min(left,Math.max(0,x[prev]-x[f])):left;var out=$('output',{text:String(val[i])});outs[i]=out;lefts[i]=left;
  function st(d){return function(){val[i]=Math.min(left,Math.max(0,val[i]+d));out.textContent=val[i];};}
  card.appendChild($('div',{cls:'row'},$('div',{cls:'step'},$('button',{text:'−','aria-label':'Una menos',on:st(-1)}),out,$('button',{text:'+','aria-label':'Una más',on:st(1)})),$('div',{text:x.t})));});
 if(prev)card.appendChild($('button',{cls:'wide',text:'Poner todas las que faltan',on:function(){lefts.forEach(function(v,i){val[i]=v;outs[i].textContent=v;});}}));
 var d=dateIn(),x=$('input',{maxLength:200});card.appendChild(field('Fecha',d));card.appendChild(field('Nota (opcional)',x));
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar',on:function(){var u=[];val.forEach(function(v,i){if(v>0)u.push([i,v,o.l[i].t]);});if(!u.length)return err(card,'Pon al menos una prenda.');
  add({k:k,o:o.n,c:o.c,u:u,date:d.value||today(),x:x.value.trim()});go({v:'ord',n:o.n},'Anotado: '+ACT[k][1].toLowerCase()+' '+u.reduce(function(a,b){return a+b[1];},0)+'.');}}));
 app.appendChild(back({v:'ord',n:o.n}));app.appendChild(card);}

function vDti(o,s){var t=state(o),card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'DTI '+s}),$('p',{cls:'muted',text:o.c})),ch=[];
 t.d.forEach(function(x,i){if(s==='pedido'?x.s!=='no':x.s==='recibido')return;var b=$('input',{type:'checkbox',checked:true});ch.push([i,b]);var r=$('label',{cls:'row',style:'margin:0;color:inherit'},b,$('div',{text:x.t}));card.appendChild(r);});
 var d=dateIn(),x=$('input',{maxLength:200});card.appendChild(field('Fecha',d));card.appendChild(field('Nota (opcional)',x));
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar',on:function(){var u=ch.filter(function(c){return c[1].checked;}).map(function(c){return[c[0],o.d[c[0]].t];});if(!u.length)return err(card,'Marca al menos un DTI.');add({k:'dti',o:o.n,c:o.c,d:u,s:s,date:d.value||today(),x:x.value.trim()});go({v:'ord',n:o.n},'Anotado: DTI '+s+'.');}}));
 app.appendChild(back({v:'ord',n:o.n}));app.appendChild(card);}

function sel(a){var s=$('select');a.forEach(function(p){s.appendChild($('option',{text:p,value:p}));});return s;}
function paySel(){return sel(DATA.pay||PAY);}
function vCob(o){var t=state(o),r=o.base/o.total,card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Cobrar'}),$('p',{cls:'muted',text:o.c+'. Pendiente: '+money(o,t.pend)}));
 var n=$('input',{inputMode:'decimal',value:dec(t.pend*r)}),g=$('input',{inputMode:'decimal',value:dec(t.pend)}),w=$('p',{cls:'warn',hidden:true,style:'margin-top:10px'}),d=dateIn(),m=paySel(),x=$('input',{maxLength:200});
 function chk(){w.hidden=num(g.value)<=t.pend+.004;w.textContent='Es más de lo pendiente. Puedes anotarlo, pero revísalo en la tablet.';}
 n.oninput=function(){var v=num(n.value);g.value=v?dec(Math.abs(Math.round(t.pend*r*100)/100-v)<.001?t.pend:v/r):'';chk();};g.oninput=function(){var v=num(g.value);n.value=v?dec(v*r):'';chk();};
 card.appendChild($('div',{cls:'two'},field('Sin IVA',n),field('Total con IVA',g)));card.appendChild(w);card.appendChild(field('Forma de pago',m));card.appendChild(field('Fecha',d));card.appendChild(field('Nota (opcional)',x));
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar cobro',on:function(){var v=num(g.value);if(v<=0)return err(card,'Escribe el importe cobrado.');add({k:'cob',o:o.n,c:o.c,eur:v,m:m.value,date:d.value||today(),x:x.value.trim()});go({v:'ord',n:o.n},'Anotado: cobrados '+eur(v)+' con IVA.');}}));
 app.appendChild(back({v:'ord',n:o.n}));app.appendChild(card);}

/* Los borradores se guardan letra a letra: si el móvil cierra la página, no se pierden */
function draftForm(id,title,hint,fs,done){var D=S.draft[id]=S.draft[id]||{},E={},card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:title}),$('p',{cls:'muted',text:hint}));
 fs.forEach(function(f){var e=f[2]==='area'?$('textarea',{maxLength:3000}):f[2]==='pay'?paySel():f[2]==='iva'?sel(['— elige —','sin IVA','con IVA']):$('input',{type:f[2]==='tel'||f[2]==='date'?f[2]:'text',maxLength:150});if(f[2]==='eur')e.inputMode='decimal';if(D[f[0]])e.value=D[f[0]];else if(f[3])e.value=f[3];e.oninput=e.onchange=function(){D[f[0]]=e.value;save();};E[f[0]]=e;card.appendChild(field(f[1],e));});
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar',on:function(){var v={},k;for(k in E)v[k]=E[k].value.trim();if(!v.c||!v.x)return err(card,'Pon al menos el cliente y qué hay que anotar.');if(v.imp&&v.iva&&v.iva.charAt(0)==='—')return err(card,'Di si el importe hablado es con o sin IVA.');if(!v.imp)delete v.iva;delete S.draft[id];done(v);}}));
 app.appendChild(back());app.appendChild(card);}
function vNew(){draftForm('new','Nuevo encargo','Apuntes para completarlo luego en la tablet.',[['c','Cliente'],['tel','Teléfono','tel'],['x','Prendas, tallas, colores y diseño','area'],['imp','Importe hablado','eur'],['iva','Ese importe es','iva'],['sen','Señal cobrada, total con IVA','eur'],['m','Forma de pago de la señal','pay'],['due','Fecha de entrega','date']],function(v){v.k='new';v.date=today();add(v);go({v:'home'},'Encargo nuevo anotado: '+v.c+'.');});}
function vFree(){draftForm('free','No está en la lista','Para un encargo que la tablet no había exportado. En la tablet dirás a cuál corresponde.',[['c','Cliente'],['x','Qué has hecho (entregado, cobrado, recibido…)','area'],['date','Fecha','date',today()]],function(v){v.k='free';v.date=v.date||today();add(v);go({v:'home'},'Anotado para '+v.c+'.');});}

function vSend(){var ns=unsent(),again=false;app.appendChild(back());
 if(!ns.length&&view.again){ns=S.notes;again=true;}
 var card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:again?'Volver a enviar':'Enviar a la tablet'}));
 if(!ns.length)card.appendChild($('p',{text:'No hay nada pendiente de enviar.'}));
 ns.forEach(function(n){card.appendChild($('div',{cls:'note'},n.sent?null:$('button',{text:'Quitar',on:function(){S.notes=S.notes.filter(function(x){return x!==n;});save();go({v:'send'},'Anotación quitada.');}}),$('div',{text:describe(n)})));});
 if(ns.length){var txt=message(ns),ta=$('textarea',{value:txt,readOnly:true,'aria-label':'Mensaje para la tablet'}),st=$('p',{cls:'muted',role:'status'});
  card.appendChild($('button',{cls:'p wide',style:'margin-top:8px',text:'Enviar por WhatsApp',on:function(){window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');st.textContent='Elige tu propio chat y pulsa enviar. Si no se ha abierto WhatsApp, copia el mensaje.';}}));
  var g=$('div',{cls:'two',style:'margin-top:8px'});
  g.appendChild($('button',{text:'Copiar mensaje',on:function(){function old(){ta.focus();ta.select();ta.setSelectionRange(0,txt.length);var ok=false;try{ok=document.execCommand('copy');}catch(e){}st.textContent=ok?'Copiado. Pégalo en WhatsApp.':'No me deja copiar. Mantén pulsado el texto de abajo y elige «Seleccionar todo» y «Copiar».';}
   if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(function(){st.textContent='Copiado. Pégalo en WhatsApp.';},old);else old();}}));
  g.appendChild($('button',{text:'Compartir…',disabled:!navigator.share,on:function(){navigator.share({text:txt}).then(function(){st.textContent='Compartido.';},function(e){st.textContent=e.name==='AbortError'?'No se ha compartido.':'Este móvil no deja compartir desde aquí ('+e.name+').';});}}));
  card.appendChild(g);card.appendChild(st);card.appendChild(ta);
  if(!again)card.appendChild($('button',{cls:'wide',style:'margin-top:12px',text:'Ya lo he enviado',on:function(){ns.forEach(function(n){n.sent=1;});save();go({v:'home'},'Marcado como enviado. Se conserva por si tienes que repetirlo.');}}));}
 if(!ns.length&&S.notes.length)card.appendChild($('button',{text:'Volver a enviar las '+S.notes.length+' anteriores',on:function(){go({v:'send',again:1});}}));
 app.appendChild(card);}

function render(){app.textContent='';document.getElementById('when').textContent=S.data?'Datos de la tablet: '+DATA.label:'Sin encargos cargados';
 if(msg)app.appendChild($('p',{cls:'ok',role:'status',text:msg}));
 if(bad)app.appendChild($('p',{cls:'warn',role:'alert',text:bad}));
 if(!store)app.appendChild($('p',{cls:'warn',text:'Aquí no se puede guardar. Envía lo anotado antes de cerrar o se perderá.'}));
 if(S.data&&today()!==DATA.at&&view.v==='home')app.appendChild($('p',{cls:'warn',text:'Estos datos son del '+DATA.label+'. Lo que hayas cambiado después en la tablet no sale aquí, pero puedes anotar igual.'}));
 var o=view.n&&order(view.n);
 if(view.v==='ord')vOrder(o);else if(view.v==='act')vAct(o,view.k);else if(view.v==='dti')vDti(o,view.s);else if(view.v==='cob')vCob(o);else if(view.v==='new')vNew();else if(view.v==='free')vFree();else if(view.v==='send')vSend();else if(view.v==='load')vLoad();else if(view.v==='nube')vNube();else home();
 var n=unsent().length;bar.hidden=view.v!=='home'&&view.v!=='ord';bar.firstChild.textContent='';
 bar.firstChild.appendChild($('button',{cls:(n?'p ':'')+'wide',disabled:!S.notes.length,text:n?'Enviar a la tablet ('+n+')':'Nada pendiente de enviar',on:function(){go({v:'send'});}}));}

load();save();
window.addEventListener('beforeunload',function(e){if(!store&&unsent().length){e.preventDefault();e.returnValue='';}});
render();
/* Icono en el móvil: funciona sin cobertura y recibe el fichero desde «Compartir» */
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
if(/[?&]recibido=/.test(location.search)){history.replaceState(null,'','./');
 caches.open('krea-buzon').then(function(c){return c.match('fichero').then(function(r){return r?r.text().then(function(t){return c.delete('fichero').then(function(){take(t);});}):go({v:'load'},'','No ha llegado ningún fichero. Prueba a buscarlo aquí.');});}).catch(function(){go({v:'load'},'','No he podido leer el fichero. Prueba a buscarlo aquí.');});}
})();
