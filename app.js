(function(){
'use strict';
var VER=11,CAT=null,STK=null,DATA={exp:'',at:'',label:'',orders:[]};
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
function load(){try{var r=localStorage.getItem(KEY);if(r){var o=JSON.parse(r);if(o&&o.notes)S=o;if(S.data)DATA=S.data;}var t=localStorage.getItem(KEY+'-cat');if(t)CAT=JSON.parse(t);t=localStorage.getItem(KEY+'-stk');if(t)STK=JSON.parse(t);localStorage.setItem(KEY+'-t','1');store=localStorage.getItem(KEY+'-t')==='1';}catch(e){store=false;storeErr=e.name||'error';}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));store=true;}catch(e){store=false;storeErr=e.name||'error';}}
function unsent(){return S.notes.filter(function(n){return!n.sent;});}

/* Estado de un encargo = datos de la tablet + lo anotado en el móvil */
function state(o){var s={l:o.l.map(function(x){return{t:x.t,q:x.q,nm:x.nm,ord:x.ord,rec:x.rec,mar:x.mar,del:x.del};}),d:o.d.map(function(x){return{t:x.t,s:x.s};}),paid:o.paid};
 S.notes.forEach(function(n){if(n.o!==o.n)return;
  if(ACT[n.k])n.u.forEach(function(u){if(s.l[u[0]])s.l[u[0]][ACT[n.k][2]]+=u[1];});
  if(n.k==='cob')s.paid+=n.eur;
  if(n.k==='dti')n.d.forEach(function(u){if(s.d[u[0]])s.d[u[0]].s=n.s;});});
 s.l.forEach(function(x){if(x.nm)x.mar=Math.max(x.mar,x.rec);x.mar=Math.max(x.mar,x.del);x.rec=Math.max(x.rec,x.mar);x.ord=Math.max(x.ord,x.rec);});
 s.pend=Math.max(0,Math.round((o.total-s.paid)*100)/100);
 return s;}
function sum(s,f){return s.l.reduce(function(a,x){return a+x[f];},0);}
function order(n){return DATA.orders.filter(function(o){return o.n===n;})[0];}
function money(o,g){return eur(g*o.base/o.total)+' sin IVA ('+eur(g)+' con IVA)';}

/* Precio de una prenda, sin y con IVA; si la línea lleva varias, también su total */
function ovat(o,b){return eur(b)+' sin IVA ('+eur(o.base?b*o.total/o.base:b)+' con IVA)';}
function lprice(o,L,q){if(typeof L.pu!=='number')return null;if(!L.pu&&!L.pt)return $('div',{cls:'price',text:L.rp?'Reposición, sin cargo':'Sin cargo'});
 return $('div',{cls:'price'},$('div',{text:(q>1?'Cada una: ':'')+ovat(o,L.pu)}),q>1?$('div',{text:'Total: '+ovat(o,L.pt)}):null);}

/* Encargo de varias familias. Mismas reglas que fam_groups en la tablet, contando lo anotado aquí */
function same(a,b){return(a||'').toLowerCase()===(b||'').toLowerCase();}
function fams(o,t){var F=o.fam||[],cnt={};F.forEach(function(f){f.l.forEach(function(x){cnt[x.i]=(cnt[x.i]||0)+1;});});
 return F.map(function(f){var r={w:f.w,b:f.b,g:f.g,u:0,del:0,l:[]},p=f.p;
  S.notes.forEach(function(n){if(n.o===o.n&&n.k==='cob'&&f.w&&same(n.w,f.w))p+=n.eur;});
  f.l.forEach(function(x){var L=t.l[x.i],a=x.a;S.notes.forEach(function(n){if(n.o===o.n&&n.k==='ent'&&f.w&&same(n.w,f.w))n.u.forEach(function(u){if(u[0]===x.i)a+=u[1];});});
   var d=!L||L.del>=L.q?x.n:Math.min(x.n,cnt[x.i]===1?L.del:a);r.u+=x.n;r.del+=d;r.l.push({i:x.i,n:x.n,del:d,pt:x.pt,t:L?L.t:x.t});});
  r.pend=Math.max(0,Math.min(t.pend,Math.round((f.g-p)*100)/100));return r;});}
function famOf(o,t,w){return w?fams(o,t).filter(function(f){return f.w&&same(f.w,w);})[0]:null;}

function describe(n){var o=n.o&&order(n.o),h=n.o?n.o+' · '+(n.c||'')+(n.w?' · '+n.w:'')+'\n':'',d=es(n.date);
 if(ACT[n.k])return h+ACT[n.k][1]+' ('+d+'): '+n.u.map(function(u){return u[1]+' × '+u[2];}).join('; ')+(n.x?'\nNota: '+n.x:'');
 if(n.k==='cob')return h+'Cobrado ('+d+'): '+(o?money(o,n.eur):eur(n.eur))+', '+n.m+(n.x?'\nNota: '+n.x:'');
 if(n.k==='dti')return h+'DTI '+n.s+' ('+d+'): '+n.d.map(function(u){return u[1];}).join('; ')+(n.x?'\nNota: '+n.x:'');
 if(n.k==='new')return'NUEVO ENCARGO: '+n.c+(n.tel?' · '+n.tel:'')+(n.l||[]).map(function(l){return'\n'+lineTxt(l);}).join('')+(n.l&&n.l.length?'\nPrendas: '+both(lineSum(n.l)):'')+(n.x?'\n'+n.x:'')+(n.imp?'\nPrecio acordado: '+eur(n.imp)+' '+n.iva:'')+(n.sen?'\nSeñal cobrada: '+eur(n.sen)+' con IVA, '+n.m:'')+(n.due?'\nPara el '+es(n.due):'');
 return'SIN ENCARGO EN LA LISTA ('+d+'): '+n.c+'\n'+n.x;}

/* Código que leerá la tablet: base64 con suma de comprobación, para saber si WhatsApp lo ha cortado o cambiado */
function crc(s){var a=1,b=0,i;for(i=0;i<s.length;i++){a=(a+s.charCodeAt(i))%65521;b=(b+a)%65521;}return((b*65536+a)>>>0).toString(16);}
function pack(notes){var b=btoa(unescape(encodeURIComponent(JSON.stringify({v:1,exp:DATA.exp,notes:notes}))));return'[KREA1:'+crc(b)+':'+b+']';}
function message(ns){return'KREA MÓVIL · '+ns.length+(ns.length===1?' anotación':' anotaciones')+'\n\n'+ns.map(function(n,i){return(i+1)+'. '+describe(n);}).join('\n\n')+'\n\nNo borres esta línea, la lee la tablet:\n'+pack(bare(ns));}

function add(n){n.id=Date.now().toString(36)+Math.random().toString(36).slice(2,8);n.at=new Date().toISOString();S.notes.push(n);save();sync();}
function go(v,m,b){view=v;msg=m||'';bad=b||'';render();window.scrollTo(0,0);}
function back(v){return $('button',{text:'← Volver',on:function(){go(v||{v:'home'});}});}
function field(l,e){return $('label',{},l,e);}
function dateIn(){return $('input',{type:'date',value:today(),max:today()});}
function err(f,t){var e=f.querySelector('.err');if(!e){e=$('p',{cls:'warn err',role:'alert'});f.appendChild(e);}e.textContent=t;e.scrollIntoView({block:'center'});}

function home(){
 if(S.data&&S.data.min>VER)app.appendChild($('p',{cls:'warn',text:'La tablet usa una versión más nueva que esta pantalla. Con cobertura, cierra Krea y ábrela dos veces para actualizarla.'}));
 app.appendChild($('div',{cls:'two'},$('button',{cls:'p',text:'Nuevo encargo',on:function(){go({v:'new'});}}),$('button',{text:'No está en la lista',on:function(){go({v:'free'});}})));
 if(STK)app.appendChild($('button',{cls:'wide',style:'margin-top:8px',text:'Stock',on:function(){go({v:'stock'});}}));
 if(DATA.todo)app.appendChild(tiles());
 var s=$('input',{type:'search',placeholder:'Buscar cliente o número',value:q,'aria-label':'Buscar encargo'}),list=$('div',{style:'margin-top:12px'});
 s.style.marginTop='12px';s.oninput=function(){q=s.value;fill();};
 function fill(){list.textContent='';var k=q.toLowerCase().trim(),c=0;DATA.orders.forEach(function(o){if(k&&(o.n+' '+o.c).toLowerCase().indexOf(k)<0)return;c++;var t=state(o),u=sum(t,'q');
  list.appendChild($('button',{cls:'ord',on:function(){go({v:'ord',n:o.n});}},$('strong',{text:o.c}),$('span',{cls:'muted',text:o.n+' · Entrega '+o.due}),$('span',{text:'Entregadas '+sum(t,'del')+' de '+u}),$('span',{text:t.pend>0?'Por cobrar: '+money(o,t.pend):'Cobrado'})));});
  if(!c)list.appendChild($('p',{cls:'muted',text:!S.data?(linked()?'La tablet todavía no ha subido sus encargos. Puedes anotar igual.':'Todavía no has cargado los encargos de la tablet. Puedes anotar igual.'):'Ningún encargo coincide. Puedes apuntarlo en «No está en la lista».'}));}
 fill();app.appendChild(s);app.appendChild(list);
 app.appendChild($('button',{cls:'wide',text:linked()?'Conexión y ficheros':S.data?'Cargar otro fichero':'Cargar encargos',on:function(){go({v:'load'});}}));}

/* Fichero de la tablet: texto JSON. Se comprueba entero antes de sustituir lo que hay */
function parseFile(t){var d;try{d=JSON.parse(String(t).replace(/^\uFEFF/,'').trim());}catch(e){throw new Error('Este fichero no es de la tablet, o ha llegado cortado.');}
 var N=function(x){return typeof x==='number'&&isFinite(x)&&x>=0;},T=function(x){return typeof x==='string';};
 if(!d||d.krea!==1||!T(d.exp)||!/^\d{4}-\d\d-\d\d$/.test(d.at)||!T(d.label)||!Array.isArray(d.orders))throw new Error('Este fichero no es una exportación de encargos de la tablet.');
 d.orders.forEach(function(o){if(!o||!T(o.n)||!T(o.c)||!T(o.due)||!N(o.total)||!N(o.base)||!N(o.paid)||!Array.isArray(o.l)||!Array.isArray(o.d)||!o.l.every(function(x){return x&&T(x.t)&&N(x.q)&&N(x.ord)&&N(x.rec)&&N(x.mar)&&N(x.del);})||!o.d.every(function(x){return x&&T(x.t)&&['no','pedido','recibido'].indexOf(x.s)>=0;}))throw new Error('El fichero está dañado. Vuelve a exportarlo en la tablet.');});
 if(d.pay!==undefined&&(!Array.isArray(d.pay)||!d.pay.length||!d.pay.every(T)))throw new Error('El fichero está dañado. Vuelve a exportarlo en la tablet.');
 return d;}
/* Devuelve el motivo si no se puede usar. Lo ya importado en la tablet viene sumado: fuera de aquí */
function accept(t){var d;try{d=parseFile(t);}catch(e){return e.message;}
 if(S.data&&(S.data.stamp||0)>(d.stamp||0))return'Ese fichero es más antiguo que el que ya tienes ('+S.data.label+'). No lo he cargado.';
 var ap=Array.isArray(d.applied)?d.applied:[];S.notes=S.notes.filter(function(n){return ap.indexOf(n.id)<0;});
 S.data=d;DATA=d;save();return'';}
function take(t){var e=accept(t);if(e)return go({v:'load'},'',e);q='';go({v:'home'},'Cargados '+DATA.orders.length+' encargos del '+DATA.label+'.');sync();}
function acceptCat(t){var d=JSON.parse(t);if(!d||d.krea!==2||!Array.isArray(d.cat)||!d.marks||!d.pos)throw new Error('El catálogo de la tablet no se entiende.');CAT=d;localStorage.setItem(KEY+'-cat',t);}
function acceptStk(t){var d=JSON.parse(t);if(!d||d.krea!==3||!Array.isArray(d.stock))throw new Error('El stock de la tablet no se entiende.');STK=d;localStorage.setItem(KEY+'-stk',t);}

/* Dropbox: sube lo anotado (siempre la lista entera: se puede quitar algo hasta que la tablet lo aplique) y baja encargos y catálogo si han cambiado */
var busy=null,again=false,net='';
function linked(){var c=Nube.conf();return c&&c.ok?c:null;}
function ids(){return S.notes.map(function(n){return n.id;}).join();}
function bare(ns){return ns.map(function(n){var c=JSON.parse(JSON.stringify(n));delete c.sent;return c;});}
function sync(){var c=linked();if(!c)return Promise.resolve();if(busy){again=true;return busy;}
 var k=Nube.client(c),R=S.rev=S.rev||{},tag=c.ref.slice(-12),errs=[];
 if(S.link!==tag){S.link=tag;S.up=null;R=S.rev={};}
 if(!S.dev)S.dev=Math.random().toString(36).slice(2,10);
 net='Conectando con Dropbox…';head();
 function bad(e){errs.push(e.message);}
 function push(){var now=ids(),ns=bare(S.notes);if(S.up===now)return Promise.resolve();return Nube.seal(c.key,JSON.stringify({v:1,ver:VER,notes:ns})).then(function(t){return k.put('notas-'+S.dev+'.krea',t);}).then(function(){S.up=now;ns.forEach(function(n){S.notes.forEach(function(m){if(m.id===n.id)m.sent=1;});});save();});}
 function pull(l,n,f){if(!l[n]||R[n]===l[n])return;return k.get(n).then(function(t){return Nube.unseal(c.key,t);}).then(function(t){f(t);R[n]=l[n];save();});}
 busy=push().catch(bad).then(function(){return k.revs();}).then(function(l){return Promise.resolve(pull(l,'encargos.krea',function(t){var e=accept(t);if(e)throw new Error(e);})).catch(bad).then(function(){return pull(l,'stock.krea',acceptStk);}).catch(bad).then(function(){return pull(l,'catalogo.krea',acceptCat);});}).catch(bad).then(function(){
  busy=null;var d=new Date();net=errs.length?errs[0]:'al día '+pad(d.getHours())+':'+pad(d.getMinutes());
  if(/^(home|ord|fam|send|cat|stock)$/.test(view.v)&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''))render();else head();
  if(again){again=false;return sync();}});
 return busy;}
function head(){var w=document.getElementById('when');w.textContent=(S.data?'Datos de la tablet: '+DATA.label:'Sin encargos cargados')+(linked()&&net?' · '+net:'');}
function vNube(){var c=Nube.conf()||{},card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Conectar con Dropbox'}));app.appendChild(back({v:'load'}));app.appendChild(card);
 if(!Nube.app()){card.appendChild($('p',{text:'Todavía no está preparado: falta la «App key» de Dropbox.'}));return;}
 var st=$('p',{cls:'muted',role:'status'});
 function run(n,b){st.textContent='Conectando…';b.disabled=true;var o=card.querySelector('.err');if(o)o.remove();
  (n.ref?Promise.resolve(n.ref):Nube.connect(n.code)).then(function(r){n={ref:r,key:n.key};Nube.conf(n);return Nube.test(n,function(t){st.textContent=t;});}).then(function(){n.ok=1;Nube.conf(n);S.up=null;S.rev={};go({v:'nube'},'Conexión correcta: el fichero de prueba se ha subido cifrado, leído y borrado.');sync();},function(e){if(Nube.conf()&&!c.ref)go({v:'nube'},'',e.message);else{b.disabled=false;st.textContent='';err(card,e.message);}});}
 if(c.ref){card.appendChild($('p',{text:c.ok?'Este móvil está conectado a la carpeta de Krea en tu Dropbox.':'El permiso está dado, pero la prueba no ha terminado bien.'}));
  var b1=$('button',{cls:'p wide',text:'Probar otra vez',on:function(){run({ref:c.ref,key:c.key},b1);}});card.appendChild(b1);card.appendChild(st);
  app.appendChild($('button',{cls:'wide',text:'Olvidar esta conexión',on:function(){Nube.conf(null);go({v:'nube'},'Conexión olvidada en este móvil. Para anular el permiso, quita la aplicación en los ajustes de Dropbox.');}}));return;}
 var k=$('input',{type:'text',autocomplete:'off',autocapitalize:'none',spellcheck:false}),q=$('input',{type:'text',autocomplete:'off',autocapitalize:'none',spellcheck:false});
 card.appendChild($('p',{text:'1. Abre Dropbox, acepta y copia el código que te da.'}));
 card.appendChild($('button',{cls:'wide',text:'Abrir Dropbox',on:function(){var w=window.open('','_blank');Nube.link().then(function(u){if(w){w.opener=null;w.location=u;}else location.href=u;});}}));
 card.appendChild(field('2. Pega aquí el código',q));card.appendChild(field('3. Clave de cifrado: invéntala, 12 letras o más. Pondrás la misma en la tablet',k));
 var b=$('button',{cls:'p wide',style:'margin-top:14px',text:'Conectar y probar',on:function(){var n={code:q.value.trim(),key:k.value.trim()};if(!n.code)return err(card,'Pega el código de Dropbox.');if(n.key.length<12)return err(card,'La clave de cifrado necesita al menos 12 letras.');run(n,b);}});
 card.appendChild(b);card.appendChild(st);}
function vLoad(){app.appendChild(back());var card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Cargar un fichero'}),$('p',{text:(linked()?'Con Dropbox no hace falta. Si falla: en':'En')+' WhatsApp, mantén pulsado el fichero de la tablet, toca «Compartir» y elige «Krea». O búscalo aquí:'}));
 var f=$('input',{type:'file','aria-label':'Fichero de la tablet'});f.onchange=function(){if(!f.files[0])return;var r=new FileReader();r.onload=function(){take(r.result);};r.onerror=function(){go({v:'load'},'','No he podido leer el fichero.');};r.readAsText(f.files[0]);};
 card.appendChild(f);app.appendChild(card);
 app.appendChild($('button',{cls:'wide',style:'margin-bottom:12px',text:linked()?'Conexión con Dropbox':'Conectar con Dropbox',on:function(){go({v:'nube'});}}));
 if(S.data||S.notes.length){var n=unsent().length,b=$('button',{cls:'wide',text:'Borrar los encargos de este móvil',on:function(){if(b.dataset.ok){S={notes:[],draft:{},data:null};DATA={exp:'',at:'',label:'',orders:[]};CAT=STK=null;localStorage.removeItem(KEY+'-cat');localStorage.removeItem(KEY+'-stk');Nube.conf(null);net='';save();return go({v:'home'},'Borrado, también la conexión con Dropbox. La tablet no cambia.');}b.dataset.ok=1;b.textContent=n?'Se perderán '+n+' sin enviar. Pulsa otra vez para borrar':'Pulsa otra vez para borrar';}});app.appendChild(b);}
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
 var F=fams(o,t);if(F.length){c=$('div',{cls:'card'},$('h2',{text:'Por familias'}));
  F.forEach(function(f){var k=[$('strong',{text:f.w||'Sin asignar'}),$('span',{cls:'muted',text:'Entregadas '+f.del+' de '+f.u}),$('span',{text:'Total: '+eur(f.b)+' sin IVA ('+eur(f.g)+' con IVA)'})];
   if(f.w)k.push($('span',{text:f.pend>0?'Por cobrar: '+money(o,f.pend):'Cobrado'}));
   var e=f.w?$('button',{cls:'ord',on:function(){go({v:'fam',n:o.n,w:f.w});}}):$('div',{cls:'row fam'});k.forEach(function(x){e.appendChild(x);});c.appendChild(e);
   if(f.w&&(f.del<f.u||f.pend>0)){e.style.marginBottom='8px';c.appendChild($('div',{cls:'two',style:'margin-bottom:18px'},$('button',{disabled:f.del>=f.u,'aria-label':'Entregar a '+f.w,text:'Entregar'+(f.del<f.u?' ('+(f.u-f.del)+')':''),on:function(){go({v:'act',n:o.n,k:'ent',w:f.w});}}),$('button',{cls:'p',disabled:f.pend<=0,'aria-label':'Cobrar a '+f.w,text:'Cobrar',on:function(){go({v:'cob',n:o.n,w:f.w});}})));}});
  if(o.fx)c.appendChild($('div',{cls:'row fam'},$('strong',{text:'Aparte'}),$('span',{cls:'muted',text:'Descuentos, transporte y otros, sin repartir'}),$('span',{text:eur(o.fx[0])+' sin IVA ('+eur(o.fx[1])+' con IVA)'})));
  app.appendChild(c);}
 c=$('div',{cls:'card'},$('h2',{text:'Prendas y DTI'}));
 t.l.forEach(function(x,i){c.appendChild($('div',{cls:'row'},$('div',{},$('b',{text:x.q+' × '+x.t}),lprice(o,o.l[i],x.q),$('div',{cls:'muted',text:'Pedidas '+x.ord+' · Recibidas '+x.rec+' · Marcadas '+x.mar+' · Entregadas '+x.del}))));});
 (o.ex||[]).forEach(function(x){c.appendChild($('div',{cls:'row'},$('div',{},$('b',{text:x.t}),$('div',{cls:'price',text:ovat(o,x.pt)}))));});
 t.d.forEach(function(x){c.appendChild($('div',{cls:'row'},$('div',{},$('b',{text:'DTI: '+x.t}),$('div',{cls:'muted',text:x.s==='no'?'Sin pedir':x.s==='pedido'?'Pedido':'Recibido'}))));});
 app.appendChild(c);}

/* En un encargo de varias familias, a quién se cobra o se entrega. Cambiarlo vuelve a abrir la pantalla con lo suyo */
function famSel(o,t,F,card,v){var L=fams(o,t).filter(function(f){return f.w&&(v.v==='cob'?f.pend>0:f.del<f.u)||F&&same(f.w,F.w);});if(!L.length)return;
 var s=$('select');s.appendChild($('option',{value:'',text:'Todo el encargo, sin decir familia'}));
 L.forEach(function(f){s.appendChild($('option',{value:f.w,text:f.w+' · '+(v.v==='cob'?'faltan '+eur(f.pend)+' con IVA':(f.u-f.del)+' por entregar')}));});
 s.value=F?F.w:'';s.onchange=function(){var x={n:o.n,v:v.v};if(v.k)x.k=v.k;if(s.value)x.w=s.value;go(x);};card.appendChild(field(v.v==='cob'?'De quién es el cobro':'Para quién es',s));}
function vFam(o,w){var t=state(o),f=famOf(o,t,w);if(!f)return vOrder(o);app.appendChild(back({v:'ord',n:o.n}));
 var c=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:f.w}),$('p',{cls:'muted',style:'margin:0 0 8px',text:o.c+' · '+o.n}),$('p',{style:'margin:0'},'Total: '+eur(f.b)+' sin IVA ('+eur(f.g)+' con IVA)'),$('p',{style:'margin:0 0 12px'},$('b',{text:f.pend>0?'Por cobrar: '+money(o,f.pend):'Cobrado'})));
 c.appendChild($('div',{cls:'two'},$('button',{cls:'p',disabled:f.del>=f.u,text:'Entregar'+(f.del<f.u?' ('+(f.u-f.del)+')':''),on:function(){go({v:'act',n:o.n,k:'ent',w:f.w});}}),$('button',{cls:'p',disabled:f.pend<=0,text:'Cobrar',on:function(){go({v:'cob',n:o.n,w:f.w});}})));app.appendChild(c);
 c=$('div',{cls:'card'},$('h2',{text:'Sus prendas'}));
 f.l.forEach(function(x){var L=o.l[x.i],P=L?{pu:L.pu,pt:x.pt,rp:L.rp}:{pu:x.pt,pt:x.pt};c.appendChild($('div',{cls:'row'},$('div',{},$('b',{text:(x.n?x.n+' × ':'Errónea: ')+x.t}),lprice(o,P,x.n),x.n?$('div',{cls:'muted',text:'Entregadas '+x.del+' de '+x.n}):null)));});
 app.appendChild(c);}

/* «Por hacer»: lo pendiente de todos los encargos, con las reglas de «Por pedir» de la tablet y contando lo ya anotado aquí */
var TODO={ped:['Prendas por pedir','pedidas'],rec:['Prendas por recibir','recibidas'],mar:['Prendas para marcar','marcadas'],dp:['DTI por pedir','pedidos'],dr:['DTI por recibir','recibidos'],ent:['Listas para entregar','']};
function todo(){var T={ped:[],rec:[],mar:[],dp:[],dr:[],ent:[],esp:[],blq:[],dis:[],sub:[]};
 DATA.orders.forEach(function(o){if(o.z)return;var s=state(o),e=0;
  s.l.forEach(function(x,i){var L=o.l[i],n=x.q-x.ord,w=L.w||'';function put(k,n,y){if(n>0)T[k].push({o:o,i:i,x:L,n:n,y:y});}
   if(/DTI/.test(w)){var ds=s.d.filter(function(d,j){return L.dk.indexOf(o.d[j].k)>=0;});w=ds.every(function(d){return d.s==='recibido';})?'':ds.some(function(d){return d.s==='no';})?'Falta pedir el DTI':'Falta el DTI (pedido)';}
   put(L.h?'esp':'ped',n);put('rec',x.ord-x.rec);if(!x.nm)put(w?'blq':'mar',x.rec-x.mar,w);e+=Math.max(0,x.mar-x.del);});
  s.d.forEach(function(d,j){var D=o.d[j];if(!D.p||d.s==='recibido')return;T[d.s==='pedido'?'dr':D.p==='dis'?'dis':D.p==='esp'?'esp':'dp'].push({o:o,i:j,d:D});});
  (o.sb||[]).forEach(function(t){T.sub.push({o:o,d:{t:t}});});
  if(e)T.ent.push({o:o,n:e,all:e===sum(s,'q')-sum(s,'del'),pend:s.pend});});
 return T;}
function units(a){return a.reduce(function(t,r){return t+(r.n||1);},0);}
function who(r){return r.o.c+' · '+r.o.n;}
function tiles(){var T=todo(),g=$('div',{cls:'two'});Object.keys(TODO).forEach(function(k){var n=k==='ent'?units(T.ent):units(T[k]);g.appendChild($('button',{cls:'tile',on:function(){go({v:'todo',k:k});}},$('b',{text:String(n)}),' '+TODO[k][0]));});
 return $('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Por hacer'}),g);}
function only(card,t,a,f){if(!a.length)return;card.appendChild($('h3',{text:t}));a.forEach(function(r){card.appendChild($('div',{cls:'row'},$('div',{},(r.x?r.n+' × '+r.x.t:'DTI: '+r.d.t),$('div',{cls:'muted',text:who(r)+(f&&r.y?' · '+r.y:'')}))));});}
/* Mensaje de WhatsApp a Texsol, igual que el de la tablet. Las marcas, el saludo y la firma llegan con los encargos: aquí no hay datos suyos */
function texsol(ls){var X=DATA.tex,body='',tot=0,miss=[];Object.keys(X.b).forEach(function(b){var by={},a;
  ls.forEach(function(l){if(l.r.x.b!==b)return;var t=l.r.x.tx;if(!t){miss.push(l);return;}var k=t.slice(0,3).join('|');(by[k]=by[k]||{t:t,q:0}).q+=l.v;});
  a=Object.keys(by).map(function(k){return by[k];});if(!a.length)return;function c(x,y){return x<y?-1:x>y?1:0;}
  a.sort(function(x,y){return c(x.t[0],y.t[0])||c(x.t[1],y.t[1])||x.t[3]-y.t[3]||x.t[2].localeCompare(y.t[2],'es',{numeric:true});});
  body+='\n*'+X.b[b]+'*\n'+a.map(function(x){tot+=x.q;return'- '+x.t[0]+' · '+x.t[1]+' · '+x.t[2]+': '+x.q+(x.q===1?' ud.':' uds.')+'\n';}).join('');});
 return{n:tot,miss:miss,text:tot?X.h+body+'\nTotal: '+tot+(tot===1?' prenda':' prendas')+'\n\n'+X.f:''};}
function texBox(get){var box=$('div'),open=false;function draw(){box.textContent='';if(!open){box.appendChild($('button',{cls:'wide',style:'margin-top:8px',text:'Mensaje de WhatsApp a Texsol',on:function(){open=true;draw();box.scrollIntoView({block:'start'});}}));return;}
  var g=get(),m=texsol(g.ls),st=$('p',{cls:'muted',role:'status'});box.appendChild($('h3',{text:'Mensaje para Texsol'+(m.n?' · '+m.n+(m.n===1?' prenda':' prendas'):'')}));
  box.appendChild($('p',{cls:'muted',text:g.all?'Van todas las pendientes de Roly, JHK y TH Clothes. Si marcas algunas, irán solo esas.':'Van solo las que has marcado.'}));
  if(m.miss.length)box.appendChild($('p',{cls:'warn',text:'No van en el mensaje, les falta la talla o el color exactos: '+m.miss.map(function(l){return l.v+' × '+l.r.x.t+' ('+l.r.o.c+')';}).join('; ')+'. No las anotes como pedidas.'}));
  if(!m.n){box.appendChild($('p',{text:'No hay ninguna prenda completa que pedir a Texsol.'}));return;}
  var ta=$('textarea',{value:m.text,rows:Math.min(18,m.text.split('\n').length+2),'aria-label':'Mensaje para Texsol'});box.appendChild(ta);
  function old(){ta.focus();ta.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}st.textContent=ok?'Copiado. Pégalo en WhatsApp.':'No me deja copiar. Mantén pulsado el texto y elige «Seleccionar todo» y «Copiar».';}
  box.appendChild($('div',{cls:'two',style:'margin-top:8px'},$('button',{text:'Copiar mensaje',on:function(){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ta.value).then(function(){st.textContent='Copiado. Pégalo en WhatsApp.';},old);else old();}}),$('button',{text:'Abrir WhatsApp',on:function(){window.open('https://wa.me/?text='+encodeURIComponent(ta.value),'_blank');}})));
  box.appendChild(st);box.appendChild($('p',{cls:'muted',text:'El mensaje no anota nada. Cuando lo hayas enviado, marca las prendas y pulsa «Anotar pedidas». No incluye la reposición de stock.'}));}
 draw();return{el:box,draw:function(){if(open)draw();}};}
function vTodo(k){var T=todo(),R=T[k],card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:TODO[k][0]})),dti=k==='dp'||k==='dr',pick=[],btn,tex=null,keep=S.draft['t-'+k]||{};function key(r){return r.o.n+'|'+(dti?r.d.k:r.x.k);}app.appendChild(back());app.appendChild(card);
 if(!R.length)card.appendChild($('p',{cls:'muted',text:'No hay nada pendiente aquí.'}));
 if(k==='ent'){R.forEach(function(r){card.appendChild($('button',{cls:'ord',on:function(){go({v:'act',n:r.o.n,k:'ent'});}},$('strong',{text:r.o.c}),$('span',{cls:'muted',text:r.o.n+' · Entrega '+r.o.due}),$('span',{text:r.n+(r.n===1?' prenda lista':' prendas listas')+(r.all?', encargo completo':', el resto todavía no')}),$('span',{text:r.pend>0?'Por cobrar: '+money(r.o,r.pend):'Cobrado'})));});return;}
 function count(){var n=pick.reduce(function(a,p){return a+(p.c.checked?p.v:0);},0);btn.textContent='Anotar '+TODO[k][1]+' ('+n+')';btn.disabled=!n;
  var d={};pick.forEach(function(p){if(p.c.checked)d[key(p.r)]=p.v;});if(n)S.draft['t-'+k]=d;else delete S.draft['t-'+k];save();if(tex)tex.draw();}
 var by={};R.slice().sort(function(a,b){return dti?0:a.x.t.localeCompare(b.x.t);}).forEach(function(r){var b=dti?'':r.x.b||'Otros';(by[b]=by[b]||[]).push(r);});
 Object.keys(by).sort().forEach(function(b){var mine=[];card.appendChild($('div',{cls:'grp'},$('button',{text:'Todas',on:function(){var on=!mine.every(function(p){return p.c.checked;});mine.forEach(function(p){p.c.checked=on;p.st.hidden=!on||p.r.n<2;});count();}}),$('h3',{text:(b?b+' · ':'')+units(by[b])+(dti?' DTI':units(by[b])===1?' prenda':' prendas')})));
  by[b].forEach(function(r){var c=$('input',{type:'checkbox'}),out=$('output',{text:String(r.n||1)}),p={r:r,c:c,v:r.n||1};
   function st(d){return function(){p.v=Math.min(r.n,Math.max(1,p.v+d));out.textContent=p.v;count();};}
   p.st=$('div',{cls:'step',hidden:true},$('button',{text:'−','aria-label':'Una menos',on:st(-1)}),out,$('button',{text:'+','aria-label':'Una más',on:st(1)}));
   c.onchange=function(){p.st.hidden=!c.checked||!(r.n>1);count();};if(keep[key(r)]){c.checked=true;p.v=Math.min(r.n||1,keep[key(r)]);out.textContent=p.v;p.st.hidden=!(r.n>1);}mine.push(p);pick.push(p);
   card.appendChild($('div',{cls:'pick'},$('label',{cls:'row'},c,$('div',{},$('b',{text:dti?r.d.t:r.n+' × '+r.x.t}),$('div',{cls:'muted',text:who(r)+(k==='mar'&&r.x.rs?' · '+(r.x.rs>=r.n?'del stock':r.x.rs+' del stock'):'')}))),p.st));});});
 if(R.length){var d=dateIn();btn=$('button',{cls:'p wide',style:'margin-top:14px',on:function(){var os=[],n=0;
   pick.forEach(function(p){if(!p.c.checked)return;n+=p.v;var g=os.filter(function(x){return x.o===p.r.o;})[0];if(!g)os.push(g={o:p.r.o,u:[]});g.u.push(dti?[p.r.i,p.r.d.t,p.r.d.k]:[p.r.i,p.v,p.r.x.t,p.r.x.k]);});
   os.forEach(function(g){var m={o:g.o.n,c:g.o.c,date:d.value||today(),x:''};if(dti){m.k='dti';m.d=g.u;m.s=k==='dp'?'pedido':'recibido';}else{m.k=k;m.u=g.u;}add(m);});
   delete S.draft['t-'+k];save();go({v:'todo',k:k},'Anotado: '+n+' '+TODO[k][1]+', en '+os.length+(os.length===1?' encargo.':' encargos.'));}});  if(k==='ped'&&DATA.tex&&R.some(function(r){return DATA.tex.b[r.x.b];})){tex=texBox(function(){var c=pick.filter(function(p){return p.c.checked;});return{all:!c.length,ls:(c.length?c:pick).map(function(p){return{r:p.r,v:c.length?p.v:p.r.n};})};});card.appendChild(tex.el);}card.appendChild(field('Fecha',d));card.appendChild(btn);count();}
 if(k==='ped')only(card,'En espera, no pedir aún',T.esp.filter(function(r){return r.x;}));
 if(k==='mar'){only(card,'Recibidas, pero todavía no se pueden marcar',T.blq,1);}
 if(k==='dp'){only(card,'Sin diseño aprobado: no pedir aún',T.dis);only(card,'En espera, no pedir aún',T.esp.filter(function(r){return r.d;}));only(card,'Por imprimir aquí (se anota en la tablet)',T.sub);}
 if(DATA.acc)card.appendChild($('p',{cls:'muted',style:'margin-top:12px',text:'Los presupuestos aceptados que aún no son encargo solo salen en la tablet.'}));}

function vAct(o,k,w){var t=state(o),F=famOf(o,t,w),B=F?{v:'fam',n:o.n,w:F.w}:{v:'ord',n:o.n},f=ACT[k][2],card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:ACT[k][0]}),$('p',{cls:'muted',text:o.c+(F?' · '+F.w:'')+'. '+(k==='ped'?'Salen todas las que faltan.':'Salen las que ya estaban '+{rec:'pedidas',mar:'recibidas',ent:'marcadas'}[k]+' en la tablet.')+' Corrige lo que no cuadre.'})),val=[],outs=[],lefts=[],prev={rec:'ord',mar:'rec',ent:'mar'}[k];
 if(k==='ent')famSel(o,t,F,card,{v:'act',k:k});
 t.l.forEach(function(x,i){var left=x.q-x[f];if(F){var y=F.l.filter(function(z){return z.i===i;})[0];left=y?Math.min(left,y.n-y.del):0;}if(left<=0)return;val[i]=prev?Math.min(left,Math.max(0,x[prev]-x[f])):left;var out=$('output',{text:String(val[i])});outs[i]=out;lefts[i]=left;
  function st(d){return function(){val[i]=Math.min(left,Math.max(0,val[i]+d));out.textContent=val[i];};}
  card.appendChild($('div',{cls:'row'},$('div',{cls:'step'},$('button',{text:'−','aria-label':'Una menos',on:st(-1)}),out,$('button',{text:'+','aria-label':'Una más',on:st(1)})),$('div',{text:x.t},k==='ent'?lprice(o,o.l[i],1):null)));});
 if(prev)card.appendChild($('button',{cls:'wide',text:'Poner todas las que faltan',on:function(){lefts.forEach(function(v,i){val[i]=v;outs[i].textContent=v;});}}));
 var d=dateIn(),x=$('input',{maxLength:200});card.appendChild(field('Fecha',d));card.appendChild(field('Nota (opcional)',x));
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar',on:function(){var u=[];val.forEach(function(v,i){if(v>0)u.push([i,v,o.l[i].t,o.l[i].k]);});if(!u.length)return err(card,'Pon al menos una prenda.');
  var N={k:k,o:o.n,c:o.c,u:u,date:d.value||today(),x:x.value.trim()};if(F)N.w=F.w;add(N);go(B,'Anotado: '+ACT[k][1].toLowerCase()+' '+u.reduce(function(a,b){return a+b[1];},0)+'.');}}));
 app.appendChild(back(B));app.appendChild(card);}

function vDti(o,s){var t=state(o),card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'DTI '+s}),$('p',{cls:'muted',text:o.c})),ch=[];
 t.d.forEach(function(x,i){if(s==='pedido'?x.s!=='no':x.s==='recibido')return;var b=$('input',{type:'checkbox',checked:true});ch.push([i,b]);var r=$('label',{cls:'row',style:'margin:0;color:inherit'},b,$('div',{text:x.t}));card.appendChild(r);});
 var d=dateIn(),x=$('input',{maxLength:200});card.appendChild(field('Fecha',d));card.appendChild(field('Nota (opcional)',x));
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar',on:function(){var u=ch.filter(function(c){return c[1].checked;}).map(function(c){return[c[0],o.d[c[0]].t,o.d[c[0]].k];});if(!u.length)return err(card,'Marca al menos un DTI.');add({k:'dti',o:o.n,c:o.c,d:u,s:s,date:d.value||today(),x:x.value.trim()});go({v:'ord',n:o.n},'Anotado: DTI '+s+'.');}}));
 app.appendChild(back({v:'ord',n:o.n}));app.appendChild(card);}

function sel(a){var s=$('select');a.forEach(function(p){s.appendChild($('option',{text:p,value:p}));});return s;}
function paySel(){return sel(DATA.pay||PAY);}
function vCob(o,w0){var t=state(o),F=famOf(o,t,w0),B=F?{v:'fam',n:o.n,w:F.w}:{v:'ord',n:o.n},E=F?F.pend:t.pend,r=o.base/o.total,card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Cobrar'}),$('p',{cls:'muted',text:o.c+(F?' · '+F.w:'')+'. Pendiente: '+money(o,E)}));
 famSel(o,t,F,card,{v:'cob'});
 var n=$('input',{inputMode:'decimal',value:dec(E*r)}),g=$('input',{inputMode:'decimal',value:dec(E)}),w=$('p',{cls:'warn',hidden:true,style:'margin-top:10px'}),d=dateIn(),m=paySel(),x=$('input',{maxLength:200});
 function chk(){w.hidden=num(g.value)<=E+.004;w.textContent='Es más de lo pendiente. Puedes anotarlo, pero revísalo en la tablet.';}
 n.oninput=function(){var v=num(n.value);g.value=v?dec(Math.abs(Math.round(E*r*100)/100-v)<.001?E:v/r):'';chk();};g.oninput=function(){var v=num(g.value);n.value=v?dec(v*r):'';chk();};
 card.appendChild($('div',{cls:'two'},field('Sin IVA',n),field('Total con IVA',g)));card.appendChild(w);card.appendChild(field('Forma de pago',m));card.appendChild(field('Fecha',d));card.appendChild(field('Nota (opcional)',x));
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar cobro',on:function(){var v=num(g.value);if(v<=0)return err(card,'Escribe el importe cobrado.');var N={k:'cob',o:o.n,c:o.c,eur:v,m:m.value,date:d.value||today(),x:x.value.trim()};if(F)N.w=F.w;add(N);go(B,'Anotado: cobrados '+eur(v)+' con IVA.');}}));
 app.appendChild(back(B));app.appendChild(card);}

/* Los borradores se guardan letra a letra: si el móvil cierra la página, no se pierden */
function draftForm(id,title,hint,fs,done,extra){var D=S.draft[id]=S.draft[id]||{},E={},card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:title}),$('p',{cls:'muted',text:hint}));
 fs.forEach(function(f){if(f[0]==='x'&&extra)card.appendChild(extra(D));var e=f[2]==='area'?$('textarea',{maxLength:3000}):f[2]==='pay'?paySel():f[2]==='iva'?sel(['— elige —','sin IVA','con IVA']):$('input',{type:f[2]==='tel'||f[2]==='date'?f[2]:'text',maxLength:150});if(f[2]==='eur')e.inputMode='decimal';if(D[f[0]])e.value=D[f[0]];else if(f[3])e.value=f[3];e.oninput=e.onchange=function(){D[f[0]]=e.value;save();};E[f[0]]=e;card.appendChild(field(f[1],e));});
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:'Anotar',on:function(){var v={},bad0='',k;for(k in E)v[k]=E[k].value.trim();if(D.l&&D.l.length)v.l=D.l;if(!v.c||!(v.x||v.l))return err(card,'Pon al menos el cliente y qué hay que anotar.');['imp','sen'].forEach(function(f){if(v[f]){v[f]=num(v[f]);if(!v[f])bad0=f;}});if(bad0)return err(card,bad0==='imp'?'No entiendo el precio acordado.':'No entiendo el importe de la señal.');if(v.imp&&v.iva&&v.iva.charAt(0)==='—')return err(card,'Di si el precio acordado es con o sin IVA.');if(!v.imp)delete v.iva;delete S.draft[id];done(v);}}));
 app.appendChild(back());app.appendChild(card);}
function vNew(){draftForm('new','Nuevo encargo',CAT?'Elige prendas del catálogo, escribe lo que sea, o las dos cosas.':'Apuntes para completarlo luego en la tablet.',[['c','Cliente'],['tel','Teléfono','tel'],['x',CAT?'Notas: diseño, prendas que no estén en el catálogo…':'Prendas, tallas, colores y diseño','area'],['imp',CAT?'Precio acordado, si es otro':'Importe hablado','eur'],['iva','Ese importe es','iva'],['sen','Señal cobrada, total con IVA','eur'],['m','Forma de pago de la señal','pay'],['due','Fecha de entrega','date']],function(v){v.k='new';v.date=today();add(v);go({v:'home'},'Encargo nuevo anotado: '+v.c+'.');},CAT&&newLines);}

/* Precio de venta: la misma cuenta que hace la tablet (Engine.php), con importes que ya llevan el margen */
function r2(x){return Math.round(x*100)/100;}
function psy(t){var c=Math.floor(t*100+1e-7),e=Math.floor(c/100),f=c%100;return f<25?((e-1)*100+99)/100:f<75?(e*100+49)/100:(e*100+99)/100;}
function band(g){var s=g.split('|')[1];return/^(3XL|4XL|5XL)$/.test(s)?s:(/KIDS/.test(s)||s==='NIÑO')?'KIDS':'BASE';}
function unit(p,g,q,mk){var M=CAT.marks[p.b],fx=0,cap=false,film=0,ms=[];
 mk.forEach(function(m){var P=CAT.pos[m[0]];if(P.c){if(!cap){fx+=CAT.cap;cap=true;}return;}if(P.x!==null){fx+=P.x;return;}film+=M.f[m[1]];ms.push(M.m[m[0]]);});
 ms.sort(function(a,b){return b-a;});var mm=ms.reduce(function(a,x,i){return a+(i?x*CAT.ex:x);},0);
 function G(g){return Math.max.apply(null,p.p[g].map(function(t){if(t[0]===null)return t[1];var i=Math.floor(q/t[2])*t[2];return(i*t[1]+(q-i)*t[0])/q;}));}
 var s=band(g),b;if(CAT.sur&&s!=='BASE'&&s in CAT.sur){b=Object.keys(p.p).filter(function(x){return x.split('|')[0]===g.split('|')[0]&&band(x)==='BASE';})[0];if(b)return r2(psy(G(b)+film+mm)+fx+CAT.sur[s]);}
 return r2(psy(G(g)+film+mm)+fx);}
function own(n,u,of){var b=[0],k;for(k=1;k<=n;k++){b[k]=b[k-1]+u;of.forEach(function(o){if(o[0]<=k)b[k]=Math.min(b[k],b[k-o[0]]+o[1]);});}return r2(b[n]);}
/* Pone precio a las filas [género, talla, color, unidades, precio] de una línea y devuelve su total sin IVA */
function price(p,l){var q=l.r.reduce(function(a,x){return a+x[3];},0),t=0;
 if(p.o){var us=l.r.map(function(x){return p.p[x[0]+'|'][0][0];}),same=us.every(function(u){return u===us[0];}),tot=same?own(q,us[0],p.o):0,acc=0;
  l.r.forEach(function(x,i){var y=!same?r2(x[3]*us[i]):i===l.r.length-1?r2(tot-acc):r2(tot*x[3]/q);acc+=y;x[4]=r2(y/x[3]);t+=y;});}
 else l.r.forEach(function(x){x[4]=unit(p,(p.a&&p.a[x[0]+'|'+x[1]+'|'+x[2]])||group(p,x[0],x[1]),q,l.mk);t+=r2(x[4]*x[3]);});
 l.t=r2(t);return l.t;}
function group(p,g,s){return Object.keys(p.s).filter(function(k){return k.split('|')[0]===g&&p.s[k].indexOf(s)>=0;})[0];}
function prod(i){return CAT&&CAT.cat.filter(function(p){return p.i===i;})[0];}
function both(x){return eur(x)+' sin IVA ('+eur(r2(x+r2(x*(CAT?CAT.vat:.21))))+' con IVA)';}
function lineSum(l){return r2(l.reduce(function(a,x){return a+x.t;},0));}
function lineTxt(l){return l.n+': '+l.r.map(function(x){return x[3]+' × '+([x[0],x[1],x[2]].filter(Boolean).join(' · ')||'única')+' a '+eur(x[4]);}).join('; ')+(l.mt?' · '+l.mt:l.nm?' · sin marcaje':'');}
function newLines(D){var w=$('div',{style:'margin-top:14px'});D.l=D.l||[];
 D.l.forEach(function(l,i){w.appendChild($('div',{cls:'note'},$('button',{text:'Cambiar',on:function(){D.e=JSON.parse(JSON.stringify(l));D.ei=i;save();go({v:'line'});}}),$('div',{text:lineTxt(l)+'\n'+both(l.t)})));});
 w.appendChild($('button',{cls:'wide',text:D.l.length?'Añadir otra prenda':'Añadir prenda del catálogo',on:function(){if(D.e&&D.ei<0&&D.e.r.length)return go({v:'line'});go({v:'cat'});}}));
 if(D.l.length)w.appendChild($('p',{style:'margin:10px 0 0'},$('b',{text:'Total: '+both(lineSum(D.l))})));
 w.appendChild($('p',{cls:'muted',style:'margin:6px 0 0',text:'Precios de la tablet del '+CAT.label+'.'}));return w;}
function flat(t){return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function vCat(){var s=$('input',{type:'search',placeholder:'Nombre o referencia','aria-label':'Buscar prenda'}),list=$('div',{style:'margin-top:12px'}),free={},t0=told();if(STK)STK.stock.forEach(function(x){var k=flat(x.r);free[k]=(free[k]||0)+Math.max(0,x.a-(t0.get(x)||0));});app.appendChild(back({v:'new'}));
 app.appendChild($('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Elegir prenda'}),s,list));
 function fill(){var k=flat(s.value).split(/\s+/).filter(Boolean),c=0;list.textContent='';if(!k.length)return list.appendChild($('p',{cls:'muted',text:'Escribe parte del nombre o la referencia. Hay '+CAT.cat.length+' prendas.'}));
  CAT.cat.some(function(p){var t=flat(p.n+' '+p.r);if(!k.every(function(x){return t.indexOf(x)>=0;}))return false;if(++c>30){list.appendChild($('p',{cls:'muted',text:'Hay más. Escribe algo más para afinar.'}));return true;}
   list.appendChild($('button',{cls:'ord',on:function(){var D=S.draft.new=S.draft.new||{};D.e={i:p.i,n:p.n+' (ref. '+p.r+')',tech:p.o?'':'DTI',mk:[],r:[]};D.ei=-1;save();go({v:'line'});}},$('strong',{text:p.n}),$('span',{cls:'muted',text:'ref. '+p.r+(free[flat(p.r)]?' · '+free[flat(p.r)]+' en stock':'')})));});
  if(!c)list.appendChild($('p',{cls:'muted',text:'Ninguna coincide. Puedes escribirla en las notas del encargo.'}));}
 s.oninput=fill;fill();setTimeout(function(){s.focus();},0);}
/* Stock: la tablet manda lo libre; aquí se resta además lo de los encargos nuevos anotados en este móvil */
function last(s){var x=flat(s.split('·').pop()).trim();return{xxl:'2xl',xxxl:'3xl'}[x]||x;}
function stkOf(ref,g,s,c){if(!STK)return null;var m=STK.stock.filter(function(x){return flat(x.r)===flat(ref)&&flat(x.c)===flat(c);}),w=flat([g,s].filter(Boolean).join(' · ')),e=m.filter(function(x){return flat(x.s)===w;});
 if(e.length)return e[0];e=m.filter(function(x){return last(x.s)===last(w);});return e.length===1?e[0]:null;}
function refOf(i){return i.slice(i.indexOf(':')+1);}
function told(skip){var m=new Map(),D=S.draft.new||{};function add(ls,k){(ls||[]).forEach(function(l,i){if(i!==k)l.r.forEach(function(r){var x=stkOf(refOf(l.i),r[0],r[1],r[2]);if(x)m.set(x,(m.get(x)||0)+r[3]);});});}
 S.notes.forEach(function(o){if(o.k==='new')add(o.l);});add(D.l,skip);return m;}
function stkTxt(l,x,ei){if(!STK||!x[2]&&prod(l.i).k.length)return'';var s=stkOf(refOf(l.i),x[0],x[1],x[2]);if(!s)return' · Sin stock';
 var f=Math.max(0,s.a-(told(ei).get(s)||0)),q=l.r.reduce(function(a,r){return a+(stkOf(refOf(l.i),r[0],r[1],r[2])===s?r[3]:0);},0);return f<=0?' · Sin stock libre':' · Stock: '+f+(f===1?' libre':' libres')+(q>f?', faltan '+(q-f):'');}
/* Medidas de la ficha del fabricante: las de una talla y la tabla completa */
function cm(x){return String(x).replace('.',',');}
function sizeTxt(p,x){if(!p.d)return'';var a=p.dx[x[0]+'|'+x[1]];if(!a)return'Sin medida propia para esta talla: mira la tabla';var m=p.d[a[0]].m,l=m.Largo&&m.Largo[a[1]];return'Ancho '+cm(m.Ancho[a[1]])+(l!=null?' × largo '+cm(l):'')+' cm';}
function sizeTab(p){var d=$('details',{},$('summary',{text:'Medidas de la prenda (cm)'}));p.d.forEach(function(t){var ks=Object.keys(t.m),h=$('tr',{},$('th',{text:'Talla'})),b=$('table',{},h);ks.forEach(function(k){h.appendChild($('th',{text:k}));});
  t.t.forEach(function(s,i){var r=$('tr',{},$('th',{text:s}));ks.forEach(function(k){r.appendChild($('td',{text:t.m[k][i]==null?'–':cm(t.m[k][i])}));});b.appendChild(r);});if(t.l)d.appendChild($('h3',{text:t.l}));d.appendChild(b);});
 d.appendChild($('p',{cls:'muted',text:'Prenda en plano, según el fabricante.'+(p.dw?' El ancho es el de la cintura.':'')+' El hueco para estampar es menor.'}));return d;}
function vStock(){var s=$('input',{type:'search',placeholder:'Prenda, referencia, talla o color',value:view.q||'','aria-label':'Buscar en el stock'}),list=$('div',{style:'margin-top:12px'});app.appendChild(back());
 app.appendChild($('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Stock'}),$('p',{cls:'muted',text:'De la tablet, del '+STK.label+'. Libre es lo que no está reservado ni lo pide otro encargo.'}),s,list));
 function fill(){view.q=s.value;var k=flat(s.value).split(/\s+/).filter(Boolean),by={},c=0,t0=told();list.textContent='';
  STK.stock.forEach(function(x){var t=flat(x.n+' '+x.r+' '+x.c),z=flat(x.s).split(/[^a-z0-9\/]+/);if(!k.every(function(w){return t.indexOf(w)>=0||z.indexOf(w)>=0;}))return;var id=x.r+'|'+x.n;(by[id]=by[id]||[]).push(x);});
  Object.keys(by).forEach(function(id){var b=by[id],tot=0,box=$('div'),col=null;c++;
   b.slice().sort(function(a,z){return a.c.localeCompare(z.c);}).forEach(function(x){var t=t0.get(x)||0,f=Math.max(0,x.a-t),why=[];tot+=f;if(x.v)why.push(x.v+(x.v===1?' reservada':' reservadas'));if(x.w)why.push(x.w+(x.w===1?' la pide':' las piden')+' encargos sin reservar');if(t)why.push(t+(t===1?' anotada':' anotadas')+' en este móvil');
    if(x.c!==col){col=x.c;box.appendChild($('h3',{text:col||'Sin color'}));}
    box.appendChild($('div',{cls:'row'},$('b',{cls:'sn',text:String(f)}),$('div',{},x.s||'Talla única',why.length?$('div',{cls:'muted',text:why.join(' · ')}):null)));});
   list.appendChild($('details',{open:!!k.length&&Object.keys(by).length<=3},$('summary',{text:b[0].n+(b[0].r?' (ref. '+b[0].r+')':'')+': '+tot+(tot===1?' libre':' libres')}),box));});
  if(!c)list.appendChild($('p',{cls:'muted',text:STK.stock.length?'Nada en stock coincide.':'La tablet no tiene stock anotado.'}));}
 s.oninput=fill;fill();}
function opts(s,a,v){a.forEach(function(x){s.appendChild($('option',{value:x[0],text:x[1]}));});if(v!==undefined)s.value=v;return s;}
function vLine(){var D=S.draft.new||{},l=D.e,p=l&&prod(l.i);if(!p)return go({v:'new'},'',l?'Esa prenda ya no está en el catálogo de la tablet.':'');
 var card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:l.n})),rows=$('div'),marks=$('div'),tot=$('p',{style:'margin:14px 0 0',role:'status'}),sz=[],gs={};
 Object.keys(p.s).forEach(function(k){gs[k.split('|')[0]]=1;});var multi=Object.keys(gs).length>1;
 Object.keys(p.s).forEach(function(k){var g=k.split('|')[0];p.s[k].forEach(function(s){sz.push([g,s,[s||(p.o?'':'Talla única'),multi||p.o?g:''].filter(Boolean).join(' · ')||'Única']);});});
 var col=p.k.length>1?[['','— color —']].concat(p.k.map(function(c){return[c,c];})):p.k.map(function(c){return[c,c];});
 function calc(){save();var w=card.querySelector('.err');if(w)w.remove();if(!l.r.length||l.mk.some(function(m){return!m[1];}))return;price(p,l);save();
  tot.textContent='';tot.appendChild($('b',{text:'Total: '+both(l.t)}));l.r.forEach(function(x,i){var o=rows.children[i]&&rows.children[i].querySelector('.pu');if(o)o.textContent=eur(x[4])+' cada una sin IVA'+stkTxt(l,x,D.ei);});}
 function addRow(){var x=l.r[l.r.length-1];l.r.push(x?[x[0],x[1],x[2],1,0]:[sz[0][0],sz[0][1],col.length===1?col[0][0]:'',1,0]);}
 if(!l.r.length)addRow();
 function drawRows(){rows.textContent='';l.r.forEach(function(x,i){
   var a=opts($('select',{'aria-label':'Talla'}),sz.map(function(s,n){return[n,s[2]];}),sz.findIndex(function(s){return s[0]===x[0]&&s[1]===x[1];})),b=col.length?opts($('select',{'aria-label':'Color'}),col,x[2]):null,o=$('output',{text:String(x[3])});
   a.onchange=function(){var s=sz[a.value];x[0]=s[0];x[1]=s[1];var z=rows.children[i].querySelector('.sz');if(z)z.textContent=sizeTxt(p,x);calc();};if(b)b.onchange=function(){x[2]=b.value;calc();};
   function st(d){return function(){x[3]=Math.min(9999,Math.max(1,x[3]+d));o.textContent=x[3];calc();};}
   rows.appendChild($('div',{cls:'lrow'},$('div',{cls:'two'},a,b),$('div',{cls:'lq'},$('div',{cls:'step'},$('button',{text:'−','aria-label':'Una menos',on:st(-1)}),o,$('button',{text:'+','aria-label':'Una más',on:st(1)})),$('button',{text:'+10',on:st(10)}),l.r.length>1?$('button',{text:'Quitar',on:function(){l.r.splice(i,1);drawRows();calc();}}):null),$('div',{cls:'muted pu'}),p.d?$('div',{cls:'muted sz',text:sizeTxt(p,x)}):null));});}
 var P=Object.keys(CAT.pos).filter(function(k){return!!CAT.pos[k].c===!!p.c;}),Z=Object.keys(CAT.sizes).filter(function(k){return!!CAT.sizes[k].c===!!p.c;});
 function drawMarks(){marks.textContent='';if(p.o){if(p.m)marks.appendChild($('p',{cls:'muted',text:'Marcaje incluido: '+p.m}));return;}
  l.mk.forEach(function(m,i){var free=P.filter(function(k){return k===m[0]||!l.mk.some(function(y){return y[0]===k;});}),a=opts($('select',{'aria-label':'Posición del marcaje'}),free.map(function(k){return[k,CAT.pos[k].l];}),m[0]),z=p.c?null:opts($('select',{'aria-label':'Tamaño del marcaje'}),Z.map(function(k){return[k,CAT.sizes[k].l];}),m[1]);
   a.onchange=function(){m[0]=a.value;if(p.c)m[1]=CAT.pos[a.value].c;drawMarks();calc();};if(z)z.onchange=function(){m[1]=z.value;calc();};
   marks.appendChild($('div',{cls:'lrow mk'},a,z,$('button',{text:'Quitar marcaje',on:function(){l.mk.splice(i,1);drawMarks();calc();}})));});
  if(l.mk.length<Math.min(6,P.length))marks.appendChild($('button',{cls:'wide',text:l.mk.length?'Añadir otro marcaje':'Añadir marcaje',on:function(){var k=P.filter(function(k){return!l.mk.some(function(y){return y[0]===k;});})[0];l.mk.push([k,p.c?CAT.pos[k].c:'M' in CAT.sizes?'M':Z[0]]);l.nm=0;drawMarks();calc();}}));
  if(!l.mk.length){var c=$('input',{type:'checkbox',checked:!!l.nm});c.onchange=function(){l.nm=c.checked?1:0;save();};marks.appendChild($('label',{cls:'row',style:'margin:6px 0 0;color:inherit'},c,$('div',{text:'Va sin marcaje'})));}
  else{var t=opts($('select'),Object.keys(CAT.tech).map(function(k){return[k,CAT.tech[k]];}),l.tech);t.onchange=function(){l.tech=t.value;save();};marks.appendChild(field('Técnica',t));}}
 drawRows();drawMarks();
 card.appendChild(rows);card.appendChild($('button',{cls:'wide',text:'Añadir otra talla o color',on:function(){addRow();drawRows();calc();}}));
 if(p.d)card.appendChild(sizeTab(p));card.appendChild($('h2',{style:'margin-top:18px',text:'Marcajes'}));card.appendChild(marks);card.appendChild(tot);
 card.appendChild($('button',{cls:'p wide',style:'margin-top:14px',text:D.ei>=0?'Guardar cambios':'Añadir al encargo',on:function(){
  if(col.length>1&&l.r.some(function(x){return!x[2];}))return err(card,'Elige el color de cada fila.');
  if(!p.o&&!l.mk.length&&!l.nm)return err(card,'Añade un marcaje o marca «Va sin marcaje».');
  l.mt=l.mk.map(function(m){return CAT.pos[m[0]].l+(p.c?'':' '+CAT.sizes[m[1]].l);}).join(', ');price(p,l);D.l=D.l||[];if(D.ei>=0)D.l[D.ei]=l;else D.l.push(l);delete D.e;delete D.ei;save();go({v:'new'},D.l.length===1?'Prenda añadida.':'Prendas actualizadas.');}}));
 if(D.ei>=0)card.appendChild($('button',{cls:'wide',style:'margin-top:8px',text:'Quitar esta prenda',on:function(){D.l.splice(D.ei,1);delete D.e;delete D.ei;save();go({v:'new'},'Prenda quitada.');}}));
 app.appendChild($('button',{text:'← Volver',on:function(){if(D.ei>=0){delete D.e;delete D.ei;save();}go({v:D.ei===undefined?'new':'cat'});}}));app.appendChild(card);calc();}
function vFree(){draftForm('free','No está en la lista','Para un encargo que la tablet no había exportado. En la tablet dirás a cuál corresponde.',[['c','Cliente'],['x','Qué has hecho (entregado, cobrado, recibido…)','area'],['date','Fecha','date',today()]],function(v){v.k='free';v.date=v.date||today();add(v);go({v:'home'},'Anotado para '+v.c+'.');});}

function vCloud(){app.appendChild(back());var card=$('div',{cls:'card',style:'margin-top:12px'},$('h2',{text:'Anotado para la tablet'}));
 card.appendChild($('p',{cls:'muted',text:!S.notes.length?'No hay nada pendiente.':unsent().length?'Lo que falta se sube solo en cuanto haya cobertura.':'Todo está en Dropbox. Desaparece de aquí cuando lo aplicas en la tablet.'}));
 S.notes.forEach(function(n){card.appendChild($('div',{cls:'note'},$('button',{text:'Quitar',on:function(){S.notes=S.notes.filter(function(x){return x!==n;});save();go({v:'send'},'Anotación quitada.');sync();}}),$('div',{text:describe(n)+(n.sent?'':'\n(sin subir todavía)')})));});
 card.appendChild($('button',{cls:'p wide',style:'margin-top:8px',text:'Sincronizar ahora',on:function(){sync();}}));
 if(S.notes.length)card.appendChild($('button',{cls:'wide',style:'margin-top:8px',text:'Mandarlo por WhatsApp',on:function(){go({v:'send',wa:1,again:1});}}));
 app.appendChild(card);}
function vSend(){if(linked()&&!view.wa)return vCloud();var ns=unsent(),again=false;app.appendChild(back());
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

function render(){app.textContent='';head();
 if(msg)app.appendChild($('p',{cls:'ok',role:'status',text:msg}));
 if(bad)app.appendChild($('p',{cls:'warn',role:'alert',text:bad}));
 if(!store)app.appendChild($('p',{cls:'warn',text:'Aquí no se puede guardar. Envía lo anotado antes de cerrar o se perderá.'}));
 if(S.data&&today()!==DATA.at&&view.v==='home')app.appendChild($('p',{cls:'warn',text:'Estos datos son del '+DATA.label+'. Lo que hayas cambiado después en la tablet no sale aquí, pero puedes anotar igual.'}));
 var o=view.n&&order(view.n);if(view.n&&!o)view={v:'home'}; /* la tablet lo ha cerrado mientras tanto */
 if(view.v==='ord')vOrder(o);else if(view.v==='todo')vTodo(view.k);else if(view.v==='act')vAct(o,view.k,view.w);else if(view.v==='dti')vDti(o,view.s);else if(view.v==='cob')vCob(o,view.w);else if(view.v==='fam')vFam(o,view.w);else if(view.v==='new')vNew();else if(view.v==='free')vFree();else if(view.v==='send')vSend();else if(view.v==='load')vLoad();else if(view.v==='nube')vNube();else if(view.v==='cat'&&CAT)vCat();else if(view.v==='line'&&CAT)vLine();else if(view.v==='stock'&&STK)vStock();else home();
 var n=unsent().length;bar.hidden=view.v!=='home'&&view.v!=='ord';bar.firstChild.textContent='';
 bar.firstChild.appendChild($('button',{cls:(n?'p ':'')+'wide',disabled:!S.notes.length,text:linked()?(n?'Sin subir todavía ('+n+')':S.notes.length?'En Dropbox, por aplicar en la tablet ('+S.notes.length+')':'Nada pendiente'):n?'Enviar a la tablet ('+n+')':'Nada pendiente de enviar',on:function(){go({v:'send'});}}));}

load();save();
window.addEventListener('beforeunload',function(e){if(!store&&unsent().length){e.preventDefault();e.returnValue='';}});
render();sync();
document.addEventListener('visibilitychange',function(){if(!document.hidden)sync();});window.addEventListener('online',function(){sync();});
/* Icono en el móvil: funciona sin cobertura y recibe el fichero desde «Compartir» */
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
if(/[?&]recibido=/.test(location.search)){history.replaceState(null,'','./');
 caches.open('krea-buzon').then(function(c){return c.match('fichero').then(function(r){return r?r.text().then(function(t){return c.delete('fichero').then(function(){take(t);});}):go({v:'load'},'','No ha llegado ningún fichero. Prueba a buscarlo aquí.');});}).catch(function(){go({v:'load'},'','No he podido leer el fichero. Prueba a buscarlo aquí.');});}
})();
