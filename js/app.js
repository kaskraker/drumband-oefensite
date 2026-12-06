(function(){
'use strict';
var DATA = window.DATA;
var $ = function(s){return document.querySelector(s)};
var each = function(sel, fn){Array.prototype.forEach.call(document.querySelectorAll(sel), fn)};
var esc = function(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var enc = function(p){return p.split('/').map(encodeURIComponent).join('/')};
var stem = function(p){return p.split('/').pop().replace(/\.[^.]+$/,'')};
var store = {get:function(k,d){try{var v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}}, set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
var ICON_DL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
var ICON_DL_S = ICON_DL.replace(/width="22" height="22"/,'width="18" height="18"');

var level = store.get('level','gevorderd'); if(level!=='starter' && level!=='gevorderd') level='gevorderd';
var inLevel = function(x){return x.levels.indexOf(level)>-1};
var partsOf = function(p){return p.parts.filter(function(x){return !x.levels || inLevel(x)})};
var video = {bpm:110, letter:'intro', loop:true};
var current = {oef:false, piece:null, part:null, single:false, basics:false, view:''};
var inlineMount = null;

function findPiece(id){return DATA.pieces.filter(function(p){return p.id===id})[0]}

/* ---------- pagina's ---------- */
function dlLink(file, label){
  return '<a class="dl" href="'+enc(file)+'" download="'+esc(label)+'.pdf" aria-label="Download '+esc(label)+'">'+ICON_DL+'</a>';
}

function oefenPage(){
  var tiles = function(list, cls){return '<div class="pcards">'+list.map(function(p){
    return '<a class="pcard '+cls+'" href="#'+p.id+'">'+(p.tag?'<span class="ptag">'+esc(p.tag)+'</span>':'')+
      '<h3>'+esc(p.title)+'</h3>'+(p.parts.length>3?'<span class="pcount">'+p.parts.length+' partijen</span>':'<span class="pcount">'+p.parts.map(function(x){return esc(x.name)}).join(' · ')+'</span>')+'<span class="parrow" aria-hidden="true">→</span></a>'}).join('')+'</div>'};
  var by = function(st){return DATA.pieces.filter(function(p){return p.status===st && inLevel(p)})};
  var xmas = by('kerstconcert'), now = by('actueel'), cls = by('classic'), arch = by('archief');
  var h = '<a class="back" href="#">← Info</a><div class="piece-head"><h1>Oefenen</h1></div>';
  if(xmas.length) h += '<section class="block"><h2>Voor het kerstconcert</h2>'+tiles(xmas,'feature')+'</section>';
  if(now.length) h += '<section class="block"><h2>Nu aan de beurt</h2>'+tiles(now,'')+'</section>';
  if(cls.length) h += '<section class="block"><h2>Classics</h2>'+tiles(cls,'')+'</section>';
  var groups = {}, order = [];
  DATA.oefeningen.filter(inLevel).forEach(function(d){ if(!groups[d.group]){groups[d.group]=[];order.push(d.group)} groups[d.group].push(d) });
  if(order.length){
    h += '<section class="block"><h2>Oefeningen</h2>';
    if(level==='starter') h += '<p class="groupname">Voor je begint</p><ul class="list"><li><a class="open" style="display:block;text-decoration:none" href="#basics">De basics</a></li></ul>';
    order.forEach(function(g){
      h += '<p class="groupname">'+esc(g)+'</p><ul class="list">'+groups[g].map(function(d){
        return '<li><button type="button" class="open" data-go="oefeningen/'+stem(d.file)+'">'+esc(d.title)+'</button>'+dlLink(d.file,d.title)+'</li>'}).join('')+'</ul>';
    });
    h += '</section>';
  }
  if(arch.length) h += '<section class="block archive"><h2>Archief</h2><ul class="list">'+arch.map(function(p){
    return '<li><a class="open" style="display:block;text-decoration:none" href="#'+p.id+'">'+esc(p.title)+'</a></li>'}).join('')+'</ul></section>';
  return h;
}


function home(){
  var h = '', today = new Date().toISOString().slice(0,10);
  (DATA.meldingen||[]).forEach(function(m){
    if((m.level && m.level!==level) || (m.tot && today>m.tot)) return;
    h += '<a class="notice" href="#'+esc(m.piece)+'"><span>'+esc(m.label)+' <b>'+esc(m.tekst)+'</b></span><u>'+esc(m.knop)+' →</u></a>';
  });
  var ag = (DATA.agenda||[]).filter(function(a){ return a.datum>=today && (a.voor==='allen' || a.voor===level) });
  if(ag.length){
    var MND = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
    var row = function(a){ var dt = a.datum.split('-');
      return '<li><div class="ag-date"><b>'+(+dt[2])+'</b><span>'+MND[+dt[1]-1]+'</span></div><div class="ag-txt"><strong>'+esc(a.titel)+'</strong>'+
        (a.voor!=='allen'?'<em>Enkel '+(a.voor==='gevorderd'?'gevorderden':'starters')+'</em>':'')+(a.tekst?'<p>'+esc(a.tekst)+'</p>':'')+'</div></li>' };
    h += '<section class="block"><h2>Agenda</h2>'+(DATA.agendaNota?'<p class="ag-nota">'+esc(DATA.agendaNota)+'</p>':'')+'<ul class="agenda">'+ag.slice(0,4).map(row).join('')+'</ul>'+
      (ag.length>4?'<details class="agmore"><summary>Rest van de agenda ('+(ag.length-4)+')</summary><ul class="agenda">'+ag.slice(4).map(row).join('')+'</ul></details>':'')+'</section>';
  }
  h += '<a class="cta" href="#oefenen"><span><small>Aan de slag</small><b>Naar het oefenen</b></span><i aria-hidden="true">→</i></a>';
  return h;
}

/* ---------- de basics (starters) ---------- */
function basicsPage(){
  return '<a class="back" href="#oefenen">← Terug</a><div class="piece-head"><h1>De basics</h1></div>'+window.BASICS_HTML;
}

function wireBasics(){
  var go = $('#rl-go'); if(!go) return;
  go.onclick = toggle;
  each('[data-pat]', function(b){b.onclick=function(){
    each('[data-pat]', function(x){x.setAttribute('aria-pressed', String(x===b))});
    b.dataset.pat.split('').forEach(function(ch,i){ $('#rl').children[i].textContent = ch });
  }});
  each('[data-rlbpm]', function(b){b.onclick=function(){ setBpm(+b.dataset.rlbpm); start(); }});
  syncRl();
}
function syncRl(){
  var go = $('#rl-go'); if(!go) return;
  go.textContent = M.running ? 'Stop' : 'Start'; go.classList.toggle('on', M.running);
  each('[data-rlbpm]', function(b){ b.setAttribute('aria-pressed', String(+b.dataset.rlbpm===M.bpm)) });
  if(!M.running) each('#rl b', function(d){d.classList.remove('on')});
}

/* stap 1: instrument kiezen */
function choosePage(p){
  return '<a class="back" href="#oefenen">← Terug</a><div class="piece-head"><h1>'+esc(p.title)+'</h1></div>'+
    '<section class="sec"><h2>Kies je instrument</h2><div class="picks">'+partsOf(p).map(function(x){
      return '<a class="pick" href="#'+p.id+'/'+stem(x.file)+'">'+esc(x.name)+'</a>'}).join('')+'</div></section>';
}

/* stap 2: video en partituur voor dat instrument */
function instrumentPage(p, part, single){
  var h = '<a class="back" href="#'+(single?'oefenen':p.id)+'">← '+(single?'Terug':esc(p.title))+'</a>'+
    '<div class="piece-head"><h1>'+esc(p.title)+'</h1>'+(single?'':'<p class="inst">'+esc(part.name)+'</p>')+'</div>';
  if(part.listen) h += '<section class="sec"><h2>Luister mee</h2><div class="lesson"><audio class="aud" controls preload="metadata" src="'+enc(part.listen)+'"></audio></div></section>';
  if(part.videos) h += videoSection(part);
  h += '<section class="sec"><h2>Partituur</h2>'+
    '<div class="scorewrap">'+(hasPlayer(p, part)?'<div id="pl-bar" class="vmini inline stuck mx pl" role="group" aria-label="Afspelen"></div><div id="pl-set" class="pl-set mx pl"></div>':'<div id="mini-slot"></div>')+'<div class="scorebody">'+
    '<a class="dlfab" href="'+enc(part.file)+'" download="'+esc(p.title+' - '+part.name)+'.pdf" title="PDF downloaden" aria-label="Partituur downloaden als PDF">'+ICON_DL_S+'<span>PDF</span></a>'+
    '<div id="inline-pdf" class="inline-pdf"></div></div></div></section>';
  return h;
}

/* bij 0.5x/0.75x de versie met 60 beelden per seconde (vloeiender), als die bestaat */
/* alle tempo's: 65 en 110 zijn de opnames zelf; de rest is daarvan afgeleid (vertraagd of versneld) */
var TEMPOS = {33:{t:'traag',s:'-x50'}, 49:{t:'traag',s:'-x75'}, 65:{t:'traag',s:''}, 83:{t:'traag',s:'-b83'}, 110:{t:'snel',s:''}};
function videoUrl(L, bpm){
  var d = TEMPOS[bpm]; return L.video[d.t].replace(/\.mp4$/, d.s+'.mp4');
}
function hasPlayer(p, part){ return !!(p.score && part.voice && window.Player) }
var player = null;
function videoSection(part){
  var letters = part.videos.letters;
  var L = letters.filter(function(l){return l.letter===video.letter})[0] || letters[0];
  video.letter = L.letter; video.cur = L;
  var has = function(bpm){ return !!L.video[TEMPOS[bpm].t] };
  if(!TEMPOS[video.bpm] || !has(video.bpm)) video.bpm = has(110) ? 110 : 65;
  var extra = [33,49,83].filter(has), isMain = (video.bpm===65 || video.bpm===110);
  var src = videoUrl(L, video.bpm);
  return '<section class="sec"><h2>Oefenvideo</h2><div class="lesson">'+
   '<div class="ctl"><div class="seg" role="group" aria-label="Tempo">'+
      '<button type="button" data-bpm-main="65" aria-pressed="'+(video.bpm===65)+'"'+(has(65)?'':' disabled')+'>Traag 65</button>'+
      '<button type="button" data-bpm-main="110" aria-pressed="'+(video.bpm===110)+'"'+(has(110)?'':' disabled')+'>Snel 110</button></div>'+
      (extra.length?'<label class="alt'+(isMain?'':' on')+'">Ander tempo <select id="alt"><option value=""'+(isMain?' selected':'')+'>kies…</option>'+extra.map(function(n){return '<option value="'+n+'"'+(video.bpm===n?' selected':'')+'>'+n+' bpm</option>'}).join('')+'</select></label>':'')+'</div>'+
   '<div class="letters" role="group" aria-label="Letter">'+letters.map(function(l){
      return '<button type="button" class="rm" data-letter="'+l.letter+'" aria-pressed="'+(l.letter===L.letter)+'">'+(l.letter==='intro'?'Intro':l.letter)+'</button>'}).join('')+'</div>'+
   '<div class="opts"><label class="chk"><input type="checkbox" id="loop"'+(video.loop?' checked':'')+'> Herhalen</label>'+
     '</div>'+
   '<div class="stage"><video id="vid" controls playsinline preload="metadata" src="'+enc(src)+'"></video></div></div></section>';
}

function draw(){
  unmount(inlineMount); inlineMount = null;
  if(player){ player.destroy(); player = null; }
  if(mini.parentNode !== document.body) document.body.appendChild(mini);
  var c = current;
  $('#main').innerHTML = c.basics ? basicsPage() : c.part ? instrumentPage(c.piece, c.part, c.single) : c.piece ? choosePage(c.piece) : c.oef ? oefenPage() : home();
  each('[data-metro]', function(b){b.onclick=function(){setBpm(+b.dataset.metro); start(); setPanel(true)}});
  if(c.basics) wireBasics();
  var v = $('#vid');
  if(v){
    v.loop = video.loop;
    $('#loop').onchange = function(e){video.loop = e.target.checked; v.loop = video.loop};
  }
  function setBpmVideo(n){
    if(!v){ video.bpm = n; return draw() }
    var frac = v.duration ? v.currentTime / v.duration : 0, was = !v.paused;
    video.bpm = n;
    var L = video.cur; v.src = enc(videoUrl(L, n));
    v.addEventListener('loadedmetadata', function f(){ v.removeEventListener('loadedmetadata', f); try{v.currentTime = frac * v.duration}catch(err){} if(was) v.play(); });
    each('[data-bpm-main]', function(x){x.setAttribute('aria-pressed', String(+x.dataset.bpmMain===n))});
    var alt = $('#alt'); if(alt){ alt.value = (n===65||n===110) ? '' : String(n); alt.parentNode.classList.toggle('on', !(n===65||n===110)) }
  }
  each('[data-bpm-main]', function(b){b.onclick=function(){setBpmVideo(+b.dataset.bpmMain)}});
  if($('#alt')) $('#alt').onchange = function(e){ if(e.target.value) setBpmVideo(+e.target.value) };
  each('[data-letter]', function(b){b.onclick=function(){video.letter=b.dataset.letter; draw()}});
  if(c.part && hasPlayer(c.piece, c.part)){
    player = new Player({id:c.piece.id, score:c.piece.score, voice:c.part.voice, partName:c.part.name, pdf:c.part.file, goal:c.piece.bpm, voices:c.piece.parts.map(function(x){return x.voice}), bar:$('#pl-bar'), set:$('#pl-set')});
    inlineMount = mountPdf($('#inline-pdf'), c.part.file, null, function(h){ if(player) player.page(h) });
  } else if(c.part) inlineMount = mountPdf($('#inline-pdf'), c.part.file, null);
  updatePresets(); updateMini();
}

/* ---------- routing ---------- */
document.addEventListener('click', function(e){
  var g = e.target.closest('[data-go]');
  if(g){ e.preventDefault(); location.hash = g.dataset.go; }
});
function syncLevel(){ each('[data-level]', function(b){ b.setAttribute('aria-pressed', String(b.dataset.level===level)) }); }
each('[data-level]', function(b){
  b.onclick = function(){
    level = b.dataset.level; store.set('level', level);
    if(location.hash && location.hash !== '#oefenen') location.hash = '';
    current.view = ''; route();
  };
});
function route(){
  var parts = decodeURIComponent(location.hash.slice(1)).split('/');
  var first = parts[0], second = parts[1];
  if(first==='starters' || first==='gevorderden'){ level = first==='starters' ? 'starter' : 'gevorderd'; store.set('level', level); first = ''; second = ''; }
  var piece = null, part = null, doc = null, single = false, basics = (first==='basics'), oef = (first==='oefenen');
  if(first==='oefeningen'){
    if(second) doc = DATA.oefeningen.filter(function(d){return stem(d.file)===second})[0];
  } else if(first && !oef){
    piece = findPiece(first) || null;
    if(piece){
      var vis = partsOf(piece);
      if(vis.length===1){ part = vis[0]; single = true; }
      else if(second){ part = piece.parts.filter(function(x){return stem(x.file)===second})[0] || null; }
    }
  }
  syncLevel();
  var view = basics ? 'basics' : piece ? piece.id+'/'+(part?stem(part.file):'') : (oef ? 'oefenen-' : 'home-')+level;
  if(view !== current.view){
    current.view = view; current.piece = piece; current.part = part; current.single = single; current.basics = basics; current.oef = oef;
    video.letter = 'intro'; draw(); window.scrollTo(0,0);
  }
  if(doc) openViewer(doc.file, doc.title, doc.title); else closeViewer();
}
window.addEventListener('hashchange', route);

/* ---------- PDF tonen (pdf.js) ---------- */
if(window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
function unmount(m){ if(m){ m.dead = true; if(m.io) m.io.disconnect(); } }
function mountPdf(box, file, root, onPage){
  var m = {dead:false, io:null};
  box.innerHTML = '<p class="vmsg">Laden…</p>';
  if(!window.pdfjsLib){ box.innerHTML = '<p class="vmsg">De lezer kon niet laden. Gebruik de knop Download.</p>'; return m; }
  pdfjsLib.getDocument(enc(file)).promise.then(function(pdf){
    if(m.dead) return;
    box.innerHTML = '';
    var holders = [];
    for(var i=1;i<=pdf.numPages;i++){
      var d = document.createElement('div'); d.className='vpage'; d.dataset.n=i; d.style.minHeight='300px';
      box.appendChild(d); holders.push(d);
    }
    m.io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting && !en.target.dataset.done){ en.target.dataset.done='1'; renderPage(pdf, en.target, m, onPage) } });
    }, {root:root, rootMargin:'800px 0px'});
    holders.forEach(function(h){m.io.observe(h)});
  }).catch(function(){
    if(!m.dead) box.innerHTML = '<p class="vmsg">Dit bestand kon niet getoond worden. Gebruik de knop Download.</p>';
  });
  return m;
}
function renderPage(pdf, holder, m, onPage){
  pdf.getPage(+holder.dataset.n).then(function(page){
    if(m.dead) return;
    var base = page.getViewport({scale:1});
    var cssW = Math.min(holder.clientWidth || 900, 920);
    var dpr = Math.min(window.devicePixelRatio||1, 2.5);
    var vp = page.getViewport({scale:(cssW*dpr)/base.width});
    var c = document.createElement('canvas'); c.width=Math.floor(vp.width); c.height=Math.floor(vp.height);
    return page.render({canvasContext:c.getContext('2d'), viewport:vp}).promise.then(function(){
      if(m.dead) return; holder.style.minHeight=''; holder.appendChild(c); if(onPage) onPage(holder);
    });
  });
}

/* lezer voor losse oefenbladen */
var viewer = $('#viewer'), vpages = $('#vpages'), viewMount = null, lastFocus = null;
function openViewer(file, title, dlName){
  if(!viewer.hidden && viewer.dataset.file===file) return;
  lastFocus = document.activeElement;
  viewer.dataset.file = file; viewer.hidden = false; document.body.classList.add('lock');
  $('#vtitle').textContent = title;
  var a = $('#vdl'); a.href = enc(file); a.setAttribute('download', dlName+'.pdf');
  vpages.scrollTop = 0; unmount(viewMount); viewMount = mountPdf(vpages, file, vpages);
  updateMini(); $('#vclose').focus();
}
function closeViewer(){
  if(viewer.hidden) return;
  viewer.hidden = true; viewer.dataset.file=''; document.body.classList.remove('lock');
  unmount(viewMount); viewMount = null; vpages.innerHTML='';
  updateMini();
  if(lastFocus && lastFocus.focus) try{lastFocus.focus()}catch(e){}
}
$('#vclose').onclick = function(){ location.hash = current.piece ? current.piece.id : ''; };
document.addEventListener('keydown', function(e){
  if(e.key==='Escape'){
    if(!$('#mpanel').hidden) setPanel(false);
    else if(!viewer.hidden) $('#vclose').click();
  }
});

/* ---------- metronoom ---------- */
var M = {bpm:parseInt(store.get('bpm','90'),10)||90, beats:4, running:false, ctx:null, next:0, beat:0, count:0, timer:null, queue:[], raf:0, wake:null};
var panel = $('#mpanel'), mbtn = $('#mbtn'), mini = $('#vmini');
function updateMini(){
  var inViewer = !viewer.hidden, slot = inViewer ? $('#vslot') : $('#mini-slot');
  if(slot && (inViewer || current.part)){
    if(mini.parentNode !== slot) slot.appendChild(mini);
    mini.classList.add('inline'); mini.classList.toggle('stuck', !inViewer); mini.hidden = false;
  } else {
    if(mini.parentNode !== document.body) document.body.appendChild(mini);
    mini.classList.add('inline'); mini.hidden = true;
  }
  document.body.classList.remove('has-mini');
  if(!mini.hidden && typeof markPop==='function') requestAnimationFrame(markPop);
}
function setPanel(open){
  panel.hidden = !open; mbtn.setAttribute('aria-expanded', String(open));
  if(open) $('#mgo').focus();
}
mbtn.onclick = function(){setPanel(panel.hidden)};
var pop = $('#vm-pop');
$('#mclose').onclick = function(){setPanel(false)};
function clampBpm(v){return Math.max(30, Math.min(220, Math.round(v)))}
function setBpm(v){
  M.bpm = clampBpm(v); $('#bpmv').textContent = M.bpm; $('#vm-bpmv').textContent = M.bpm; $('#mrange').value = M.bpm; store.set('bpm', String(M.bpm));
  mbtn.querySelector('.lbl').textContent = M.running ? M.bpm+' bpm' : 'Metronoom';
  markPop();
  syncRl();
}
var DOTS = ['#dots','#vm-dots'];
function buildDots(){
  DOTS.forEach(function(s){var d=$(s); d.innerHTML=''; for(var i=0;i<M.beats;i++){var e=document.createElement('i'); e.textContent=i+1; d.appendChild(e)}});
}
function tick(time, accent){
  var o = M.ctx.createOscillator(), g = M.ctx.createGain();
  o.type='sine'; o.frequency.value = accent ? 1568 : 1046;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(accent?1:0.7, time+0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, time+0.07);
  o.connect(g); g.connect(M.ctx.destination); o.start(time); o.stop(time+0.09);
}
function scheduler(){
  while(M.next < M.ctx.currentTime + 0.12){
    tick(M.next, M.beat===0);
    M.queue.push({t:M.next, b:M.beat, n:M.count++});
    M.next += 60/M.bpm; M.beat = (M.beat+1)%M.beats;
  }
}
function paint(){
  var now = M.ctx.currentTime;
  while(M.queue.length && M.queue[0].t <= now){
    var q = M.queue.shift();
    DOTS.forEach(function(s){ Array.prototype.forEach.call($(s).children, function(d,i){d.className = i===q.b ? 'hit'+(q.b===0?' first':'') : ''}) });
    var rl = document.getElementById('rl');
    if(rl) Array.prototype.forEach.call(rl.children, function(d,i){ d.classList.toggle('on', i===q.n % rl.children.length) });
  }
  M.raf = requestAnimationFrame(paint);
}
function setRunUi(on){
  ['#mgo','#vm-go'].forEach(function(s){ var b=$(s); b.classList.toggle('on', on); b.setAttribute('aria-label', on?'Metronoom stoppen':'Metronoom starten') });
  $('#mgo .mx-golbl').textContent = on ? 'Stop' : 'Start';
  mbtn.classList.toggle('on', on); setBpm(M.bpm);
}
function start(){
  if(M.running) return;
  var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
  if(!M.ctx) M.ctx = new AC();
  M.ctx.resume();
  M.running = true; M.beat = 0; M.count = 0; M.queue = []; M.next = M.ctx.currentTime + 0.08;
  M.timer = setInterval(scheduler, 25); scheduler(); M.raf = requestAnimationFrame(paint);
  setRunUi(true);
  if(navigator.wakeLock && navigator.wakeLock.request){ navigator.wakeLock.request('screen').then(function(w){M.wake=w}).catch(function(){}) }
}
function stop(){
  if(!M.running) return;
  M.running=false; clearInterval(M.timer); cancelAnimationFrame(M.raf); M.queue=[];
  DOTS.forEach(function(s){ Array.prototype.forEach.call($(s).children, function(d){d.className=''}) });
  setRunUi(false);
  if(M.wake){try{M.wake.release()}catch(e){} M.wake=null}
}
function toggle(){ M.running ? stop() : start() }
$('#mgo').onclick = toggle; $('#vm-go').onclick = toggle;
function hold(btn, delta){
  var t1=0, t2=0;
  function end(){clearTimeout(t1); clearInterval(t2)}
  btn.addEventListener('pointerdown', function(e){
    e.preventDefault(); setBpm(M.bpm+delta);
    t1=setTimeout(function(){ t2=setInterval(function(){setBpm(M.bpm+delta)}, 90) }, 450);
  });
  ['pointerup','pointerleave','pointercancel'].forEach(function(ev){btn.addEventListener(ev,end)});
  btn.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setBpm(M.bpm+delta) } });
}
hold($('#mminus'),-1); hold($('#mplus'),1); hold($('#vm-minus'),-1); hold($('#vm-plus'),1);
$('#mrange').oninput = function(e){setBpm(+e.target.value)};

function setBeats(n){M.beats=n; M.beat=0; $('#mbeats').value=String(n); buildDots()}
$('#mbeats').onchange = function(e){setBeats(+e.target.value)};
var taps = [];
$('#mtap').onclick = function(){
  var n = performance.now();
  if(taps.length && n - taps[taps.length-1] > 2000) taps = [];
  taps.push(n); if(taps.length>5) taps.shift();
  if(taps.length>=2){ setBpm(60000 / ((taps[taps.length-1]-taps[0])/(taps.length-1))) }
};
/* vaste tempo's: trap naar het doeltempo van het stuk */
function stepList(){
  var p = current.piece, goal = (p && p.bpm && p.bpm.length) ? p.bpm : null, set = {}, out = [];
  var top = goal ? Math.max.apply(null, goal) : 120;
  for(var v=50; v<top; v+=10) set[v]=1;
  (goal || [top]).forEach(function(g){set[g]=1});
  Object.keys(set).forEach(function(k){out.push(+k)});
  out.sort(function(a,b){return a-b});
  return {list:out, goal:goal || []};
}
function markPop(){
  var now = null;
  each('.mx-chips [data-bpm]', function(c){ var on = +c.dataset.bpm === M.bpm; c.classList.toggle('now', on); c.setAttribute('aria-pressed', String(on)); if(on && c.parentNode===pop) now = c; });
  if(now && pop.scrollWidth > pop.clientWidth){
    var l = now.offsetLeft - pop.offsetLeft, r = l + now.offsetWidth;
    if(l < pop.scrollLeft || r > pop.scrollLeft + pop.clientWidth) pop.scrollLeft = l - (pop.clientWidth - now.offsetWidth)/2;
  }
  if(pop.clientWidth) fadePop();
}
function fadePop(){ pop.classList.toggle('more', pop.scrollLeft + pop.clientWidth < pop.scrollWidth - 4); pop.classList.toggle('less', pop.scrollLeft > 4); }
pop.addEventListener('scroll', fadePop, {passive:true}); window.addEventListener('resize', fadePop);
function chip(b, goal){
  return '<button type="button" class="mx-chip'+(goal?' goal':'')+'" data-bpm="'+b+'" aria-pressed="false">'+b+(goal?'<small>doel</small>':'')+'</button>';
}
function updatePresets(){
  var s = stepList();
  var bt = (current.piece && current.piece.beats) || 4; if(bt !== M.beats) setBeats(bt);
  pop.innerHTML = s.list.map(function(b){return chip(b, s.goal.indexOf(b)>-1)}).join('');
  each('#vm-pop [data-bpm]', function(c){c.onclick=function(){setBpm(+c.dataset.bpm)}});
  var box = $('#mpresets');
  if(box){
    var p = current.piece;
    if(p && p.bpm && p.bpm.length){
      box.innerHTML = '<span class="mx-lbl">Doeltempo '+esc(p.title)+'</span>'+p.bpm.map(function(b){return chip(b, true)}).join('');
      each('#mpresets [data-bpm]', function(c){c.onclick=function(){setBpm(+c.dataset.bpm)}});
    } else box.innerHTML = '';
  }
  markPop();
}
document.addEventListener('visibilitychange', function(){
  if(document.visibilityState==='visible' && M.running && navigator.wakeLock){ navigator.wakeLock.request('screen').then(function(w){M.wake=w}).catch(function(){}) }
});

buildDots(); setBpm(M.bpm); route();
})();
