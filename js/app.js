(function(){
'use strict';
var DATA = window.DATA;
var $ = function(s){return document.querySelector(s)};
var each = function(sel, fn){Array.prototype.forEach.call(document.querySelectorAll(sel), fn)};
var esc = function(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var enc = function(p){return p.split('/').map(encodeURIComponent).join('/')};
var stem = function(p){return p.split('/').pop().replace(/\.[^.]+$/,'')};
var store = {get:function(k,d){try{var v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}}, set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
var ICON_DL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
var CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
var BACK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
var MND = ['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
var MAAND = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
var DAG = ['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'];

/* ---------- anoniem tellen (Supabase, zie supabase/oefensite-statistiek.sql) ---------- */
var SB = {url:'https://zgwpvryzfibbzrxyhfee.supabase.co', key:'sb_publishable_t702LIH3iFqfLKRoTGkNHA__DkBMgl_'};
var IS_MOB = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
var IS_APP = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
if(/[?&]notrack/.test(location.search)) store.set('notrack','1');
if(/[?&]track/.test(location.search) && !/[?&]notrack/.test(location.search)) store.set('notrack','');
var NO_TRACK = /^(localhost|127\.|192\.168\.)/.test(location.hostname) || /[?&]notrack/.test(location.search) || store.get('notrack','')==='1';
var lastEv = '', lastEvT = 0;
function T(ev, o){
  if(NO_TRACK) return;
  try{
    o = o || {};
    var k = ev+'|'+(o.piece||'')+'|'+(o.part||'')+'|'+(o.page||''), now = Date.now();
    if(k===lastEv && now-lastEvT < 2500 && !o.secs) return; lastEv = k; lastEvT = now;
    var dv = store.get('device','');
    if(!dv){ dv = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'd'+now+Math.random().toString(36).slice(2); store.set('device', dv); }
    var body = {device:dv, ev:ev, page:o.page||null, piece:o.piece||null, part:o.part||null, lvl:level, n:o.n==null?null:Math.round(o.n), secs:o.secs==null?null:Math.min(14400,Math.round(o.secs)), mob:IS_MOB, app:IS_APP};
    fetch(SB.url+'/rest/v1/oefen_events', {method:'POST', keepalive:true, headers:{apikey:SB.key, Authorization:'Bearer '+SB.key, 'Content-Type':'application/json', Prefer:'return=minimal'}, body:JSON.stringify(body)}).catch(function(){});
  }catch(e){}
}
/* lopende tijden (afspelen, video, metronoom): bij stoppen of het verlaten van de pagina de duur doorsturen */
var timers = {};
function tStart(kind, o){ tStop(kind); timers[kind] = {t:Date.now(), o:o||{}}; T(kind+'_start', o) }
function tStop(kind){ var x = timers[kind]; if(!x) return; delete timers[kind]; var s = (Date.now()-x.t)/1000; if(s>=2){ var o = {}; for(var k in x.o) o[k]=x.o[k]; o.secs = s; T(kind+'_stop', o) } }
window.addEventListener('pagehide', function(){ Object.keys(timers).forEach(tStop) });

var level = store.get('level','gevorderd'); if(level!=='starter' && level!=='gevorderd') level='gevorderd';
var inLevel = function(x){return !x.levels || x.levels.indexOf(level)>-1};
var forMe = function(e){return !e.voor || e.voor==='allen' || e.voor===level};
var partsOf = function(p){return p.parts.filter(inLevel)};
var video = {bpm:110, letter:'intro', loop:true};
var current = {tab:'nu', sub:'', piece:null, part:null, basics:false, view:''};
var inlineMount = null, backTo = store.get('backTo','#oefenen');

function findPiece(id){return DATA.pieces.filter(function(p){return p.id===id})[0]}
function today(){ var d = new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2) }
function dparts(iso){ var a = iso.split('-'); return {y:+a[0], m:+a[1]-1, d:+a[2], wd:new Date(+a[0], +a[1]-1, +a[2]).getDay()} }
function longDate(iso){ var p = dparts(iso); return DAG[p.wd]+' '+p.d+' '+MAAND[p.m] }
function daysTo(iso){ var p = dparts(iso), t = new Date(); t.setHours(0,0,0,0); return Math.round((new Date(p.y,p.m,p.d) - t)/864e5) }
function when(iso){ var n = daysTo(iso); return n===0 ? 'vandaag' : n===1 ? 'morgen' : 'over '+n+' dagen' }
function dateBox(iso, cls){ var p = dparts(iso); return '<span class="dbox'+(cls?' '+cls:'')+'"><b>'+p.d+'</b><i>'+MND[p.m]+'</i></span>' }
function upcoming(){ var t = today(); return (DATA.events||[]).filter(function(e){ return e.datum>=t && forMe(e) }) }
function nextGig(){ return upcoming().filter(function(e){return e.optreden})[0] || null }
function program(e){ return (e && e.programma || []).map(findPiece).filter(function(p){ return p && inLevel(p) }) }
function myPart(p){ var s = store.get('part:'+p.id,''), vis = partsOf(p); return vis.filter(function(x){return stem(x.file)===s})[0] || (vis.length===1 ? vis[0] : null) }
function forWho(e){ return e.voor && e.voor!=='allen' ? '<span class="tag">Enkel '+(e.voor==='gevorderd'?'gevorderden':'starters')+'</span>' : '' }
function head(title, sub, back){
  return '<div class="phead">'+(back?'<a class="circ" href="'+back+'" aria-label="Terug">'+BACK+'</a>':'')+'<div><h1>'+esc(title)+'</h1>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div></div>';
}

/* ---------- Nu ---------- */
function pageNu(){
  var h = head('Nu', level==='starter' ? 'Starters' : 'Gevorderden') + '<div class="cols"><div class="col">';
  var g = nextGig(), prog = program(g);
  if(g){
    h += '<article class="card hero">'+
      '<div class="hero-top">'+dateBox(g.datum,'red')+'<div class="hero-t"><small>Volgend optreden · '+when(g.datum)+'</small><h2>'+esc(g.titel)+'</h2>'+
      '<p class="meta">'+esc(longDate(g.datum))+(g.plaats?' · '+esc(g.plaats):'')+(g.uur?' · '+esc(g.uur):'')+'</p></div></div>'+
      '<div class="prog"><h3>Programma</h3>'+(prog.length ? '<div class="rows">'+prog.map(pieceRow).join('')+'</div>' : '<p class="soft">Het programma volgt nog.</p>')+'</div>'+
      (g.tekst?'<p class="hero-x">'+esc(g.tekst)+'</p>':'')+
    '</article>';
  }
  var last = store.get('last',''), lp = last && findPiece(last.split('/')[0]);
  if(lp && inLevel(lp)){
    var lpart = lp.parts.filter(function(x){return stem(x.file)===last.split('/')[1]})[0];
    if(lpart && inLevel(lpart)) h += '<a class="card resume" href="#'+last+'"><span class="play-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg></span><span><small>Verder oefenen</small><b>'+esc(lp.title)+' · '+esc(lpart.name)+'</b></span>'+CHEV+'</a>';
  }
  h += '<a class="card go" href="#oefenen"><span><small>Partituren, video\'s en meespelen</small><b>Naar het oefenen</b></span>'+CHEV+'</a></div><div class="col">';
  var soon = upcoming().filter(function(e){return e!==g}).slice(0,3);
  if(soon.length) h += '<section class="block soon"><div class="bhead"><h2>Binnenkort</h2><a href="#agenda">Hele agenda</a></div><div class="card list">'+soon.map(eventRow).join('')+'</div></section>';
  var news = (DATA.nieuws||[]).filter(forMe).slice(0,2);
  if(news.length) h += '<section class="block newsb"><div class="bhead"><h2>Nieuws</h2><a href="#nieuws">Alle nieuws</a></div>'+news.map(newsCard).join('')+'</section>';
  return h + '</div></div><p class="soft privacy">De site telt anoniem welke stukken geoefend worden, zonder namen. Zo weten we wat helpt.</p>';
}
function pieceRow(p){
  var mp = myPart(p);
  return '<a class="row" href="#'+p.id+'"><span class="row-t"><b>'+esc(p.title)+'</b><small>'+(mp ? 'Jouw partij: '+esc(mp.name) : 'Kies je instrument')+'</small></span>'+CHEV+'</a>';
}
function eventRow(e){
  return '<a class="row ev" href="#agenda">'+dateBox(e.datum)+'<span class="row-t"><b>'+esc(e.titel)+'</b><small>'+esc(longDate(e.datum))+(e.uur?' · '+esc(e.uur):'')+'</small></span>'+forWho(e)+'</a>';
}
function newsCard(n){
  var t = n.tekst || [];
  return '<details class="card news"><summary><small>'+esc(n.bron||'')+'</small><b>'+esc(n.titel)+'</b><p>'+esc(t[0]||'')+'</p><span class="more">Lees meer</span></summary>'+
    t.slice(1).map(function(x){return '<p>'+esc(x)+'</p>'}).join('')+'</details>';
}

/* ---------- Agenda / Nieuws ---------- */
function pageAgenda(){
  var sub = current.sub==='nieuws' ? 'nieuws' : 'agenda';
  var h = head('Agenda', level==='starter' ? 'Starters' : 'Gevorderden')+
    '<div class="sw" style="--i:'+(sub==='nieuws'?1:0)+'"><a href="#agenda" aria-selected="'+(sub==='agenda')+'">Agenda</a><a href="#nieuws" aria-selected="'+(sub==='nieuws')+'">Nieuws</a></div>';
  if(sub==='nieuws'){
    var ns = (DATA.nieuws||[]).filter(forMe);
    h += ns.length ? ns.map(newsCard).join('') : '<p class="soft">Nog geen nieuws.</p>';
    if(DATA.werkgroep) h += '<p class="soft sign">Werkgroep drumband: '+esc(DATA.werkgroep)+'</p>';
    return h;
  }
  var ev = upcoming(), lastM = '';
  if(!ev.length) return h + '<p class="soft">Er staat niets meer in de agenda.</p>';
  ev.forEach(function(e){
    var p = dparts(e.datum), mk = MAAND[p.m]+' '+p.y;
    if(mk!==lastM){ if(lastM) h += '</div>'; h += '<h2 class="month">'+mk+'</h2><div class="stack">'; lastM = mk; }
    var prog = program(e);
    h += '<article class="card event'+(e.optreden?' gig':'')+'">'+dateBox(e.datum, e.optreden?'red':'')+
      '<div class="ev-t"><small>'+esc(DAG[p.wd])+(e.uur?' · '+esc(e.uur):'')+(e.plaats?' · '+esc(e.plaats):'')+'</small><b>'+esc(e.titel)+'</b>'+forWho(e)+
      (e.tekst?'<p>'+esc(e.tekst)+'</p>':'')+
      (prog.length?'<div class="rows inline">'+prog.map(pieceRow).join('')+'</div>':'')+'</div></article>';
  });
  return h + '</div>';
}

/* ---------- Oefenen ---------- */
function pieceCard(p, big){
  var mp = myPart(p), vis = partsOf(p);
  var sub = mp ? 'Jouw partij: '+esc(mp.name) : vis.length>3 ? vis.length+' partijen' : vis.map(function(x){return esc(x.name)}).join(' · ');
  return '<a class="card piece'+(big?' big':'')+'" href="#'+p.id+'"><span><b>'+esc(p.title)+'</b><small>'+sub+'</small></span>'+CHEV+'</a>';
}
function pageOefenen(){
  var h = head('Oefenen', level==='starter' ? 'Starters' : 'Gevorderden');
  var g = nextGig(), prog = program(g), used = {};
  prog.forEach(function(p){used[p.id]=1});
  var by = function(st){return DATA.pieces.filter(function(p){return p.status===st && inLevel(p) && !used[p.id]})};
  if(prog.length) h += '<section class="block"><div class="bhead"><h2>Voor '+esc(g.titel.toLowerCase()==='kerstconcert'?'het kerstconcert':g.titel)+'</h2><span class="soft">'+esc(longDate(g.datum))+'</span></div><div class="grid">'+prog.map(function(p){return pieceCard(p,true)}).join('')+'</div></section>';
  var now = by('actueel'), cls = by('classic'), arch = by('archief');
  if(now.length) h += '<section class="block"><h2>Nu aan de beurt</h2><div class="grid">'+now.map(function(p){return pieceCard(p)}).join('')+'</div></section>';
  if(cls.length) h += '<section class="block"><h2>Classics</h2><div class="grid">'+cls.map(function(p){return pieceCard(p)}).join('')+'</div></section>';
  var rows = [];
  if(level==='starter') rows.push('<a class="row" href="#basics"><span class="row-t"><b>De basics</b><small>Zo sta je, zo hou je je stokken vast</small></span>'+CHEV+'</a>');
  DATA.oefeningen.filter(inLevel).forEach(function(d){
    rows.push('<div class="row"><a class="row-t" href="#oefeningen/'+stem(d.file)+'"><b>'+esc(d.title)+'</b><small>'+esc(d.group||'')+'</small></a><a class="dl" href="'+enc(d.file)+'" download="'+esc(d.title)+'.pdf" aria-label="Download '+esc(d.title)+'">'+ICON_DL+'</a></div>');
  });
  if(rows.length) h += '<section class="block"><h2>Techniek en oefeningen</h2><div class="card list">'+rows.join('')+'</div></section>';
  if(arch.length) h += '<details class="block arch"><summary><h2>Archief</h2><span class="soft">'+arch.length+' stukken</span></summary><div class="card list">'+arch.map(function(p){
    return '<a class="row" href="#'+p.id+'"><span class="row-t"><b>'+esc(p.title)+'</b></span>'+CHEV+'</a>'}).join('')+'</div></details>';
  return h;
}

/* ---------- stuk ---------- */
function partChips(p, part){
  var vis = partsOf(p); if(vis.length<2) return '';
  return '<div class="chips" role="group" aria-label="Instrument">'+vis.map(function(x){
    return '<a class="chip" href="#'+p.id+'/'+stem(x.file)+'" aria-pressed="'+(x===part)+'">'+esc(x.name)+'</a>'}).join('')+'</div>';
}
function choosePage(p){
  return head(p.title, 'Welk instrument speel je?', backTo)+
    '<div class="card list big">'+partsOf(p).map(function(x){
      return '<a class="row" href="#'+p.id+'/'+stem(x.file)+'"><span class="row-t"><b>'+esc(x.name)+'</b></span>'+CHEV+'</a>'}).join('')+'</div>'+
    '<p class="soft">De site onthoudt je keuze voor dit stuk. Je kan altijd wisselen.</p>';
}
function instrumentPage(p, part){
  var h = head(p.title, part.name, backTo) + partChips(p, part);
  if(part.listen) h += '<section class="card sec"><h2>Luister mee</h2><audio class="aud" controls preload="metadata" src="'+enc(part.listen)+'"></audio></section>';
  if(part.videos) h += videoSection(part);
  h += '<section class="sec score"><div class="bhead"><h2>'+(hasPlayer(p, part)?'Meespelen':'Partituur')+'</h2><a class="pill sm" href="'+enc(part.file)+'" download="'+esc(p.title+' - '+part.name)+'.pdf">'+ICON_DL+'<span>PDF</span></a></div>'+
    '<div class="scorewrap">'+(hasPlayer(p, part)?'<div id="pl-bar" class="vmini inline stuck mx pl" role="group" aria-label="Afspelen"></div><div id="pl-set" class="pl-set mx pl"></div>':'<div id="mini-slot"></div>')+
    '<div class="scorebody"><div id="inline-pdf" class="inline-pdf"></div></div></div></section>';
  return h;
}

/* ---------- de basics (starters) ---------- */
function basicsPage(){
  return head('De basics', 'Voor je begint', '#oefenen')+window.BASICS_HTML;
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

/* oefenvideo's: 65 en 110 zijn de opnames zelf; de rest is daarvan afgeleid (vertraagd of versneld) */
var TEMPOS = {33:{t:'traag',s:'-x50'}, 49:{t:'traag',s:'-x75'}, 65:{t:'traag',s:''}, 83:{t:'traag',s:'-b83'}, 110:{t:'snel',s:''}};
function videoUrl(L, bpm){ var d = TEMPOS[bpm]; return L.video[d.t].replace(/\.mp4$/, d.s+'.mp4') }
function hasPlayer(p, part){ return !!(p.score && part.voice && window.Player) }
var player = null;
function videoSection(part){
  var letters = part.videos.letters;
  var L = letters.filter(function(l){return l.letter===video.letter})[0] || letters[0];
  video.letter = L.letter; video.cur = L;
  var has = function(bpm){ return !!L.video[TEMPOS[bpm].t] };
  if(!TEMPOS[video.bpm] || !has(video.bpm)) video.bpm = has(110) ? 110 : 65;
  var all = [33,49,65,83,110].filter(has);
  return '<section class="card sec vidcard"><h2>Oefenvideo</h2>'+
    '<div class="vrow"><span class="vlbl">Deel</span><div class="chips tight" role="group" aria-label="Deel">'+letters.map(function(l){
      return '<button type="button" class="chip" data-letter="'+l.letter+'" aria-pressed="'+(l.letter===L.letter)+'">'+(l.letter==='intro'?'Intro':l.letter)+'</button>'}).join('')+'</div></div>'+
    '<div class="vrow"><span class="vlbl">Tempo</span><div class="chips tight" role="group" aria-label="Tempo">'+all.map(function(n){
      return '<button type="button" class="chip" data-bpm-v="'+n+'" aria-pressed="'+(video.bpm===n)+'">'+n+(n===65?' <small>traag</small>':n===110?' <small>snel</small>':'')+'</button>'}).join('')+'</div></div>'+
    '<div class="stage"><video id="vid" controls playsinline preload="metadata" src="'+enc(videoUrl(L, video.bpm))+'"></video></div>'+
    '<label class="tgl"><input type="checkbox" id="loop"'+(video.loop?' checked':'')+'><span></span>Herhalen</label></section>';
}

function draw(){
  unmount(inlineMount); inlineMount = null;
  if(player){ player.destroy(); player = null; } tStop('speel'); tStop('video');
  if(mini.parentNode !== document.body) document.body.appendChild(mini);
  var c = current, met = c.tab==='metronoom' && !c.piece && !c.basics;
  $('#main').hidden = met; $('#mpanel').hidden = !met;
  if(!met) $('#main').innerHTML = c.basics ? basicsPage() : c.part ? instrumentPage(c.piece, c.part) : c.piece ? choosePage(c.piece) :
    c.tab==='oefenen' ? pageOefenen() : c.tab==='agenda' ? pageAgenda() : pageNu();
  if(c.basics) wireBasics();
  var v = $('#vid');
  if(v){
    v.loop = video.loop;
    v.addEventListener('play', function(){ tStart('video', {piece:c.piece.id, part:stem(c.part.file), n:video.bpm, page:video.letter}) });
    v.addEventListener('pause', function(){ tStop('video') });
    v.addEventListener('ended', function(){ if(!v.loop) tStop('video') });
    $('#loop').onchange = function(e){video.loop = e.target.checked; v.loop = video.loop};
    each('[data-bpm-v]', function(b){b.onclick=function(){
      var n = +b.dataset.bpmV, frac = v.duration ? v.currentTime / v.duration : 0, was = !v.paused;
      video.bpm = n; v.src = enc(videoUrl(video.cur, n));
      v.addEventListener('loadedmetadata', function f(){ v.removeEventListener('loadedmetadata', f); try{v.currentTime = frac * v.duration}catch(err){} if(was) v.play(); });
      each('[data-bpm-v]', function(x){x.setAttribute('aria-pressed', String(+x.dataset.bpmV===n))});
    }});
    each('[data-letter]', function(b){b.onclick=function(){ video.letter=b.dataset.letter; var y = scrollY; draw(); scrollTo(0,y) }});
  }
  if(c.part && hasPlayer(c.piece, c.part)){
    var pinfo = {piece:c.piece.id, part:stem(c.part.file)};
    player = new Player({id:c.piece.id, score:c.piece.score, voice:c.part.voice, partName:c.part.name, pdf:c.part.file, goal:c.piece.bpm, voices:c.piece.parts.map(function(x){return x.voice}), bar:$('#pl-bar'), set:$('#pl-set')});
    (function(P){ var su = P.setUi; P.setUi = function(){ su.apply(P, arguments); if(P.running) tStart('speel', {piece:pinfo.piece, part:pinfo.part, n:P.bpm}); else tStop('speel'); } })(player);
    inlineMount = mountPdf($('#inline-pdf'), c.part.file, null, function(h){ if(player) player.page(h) });
  } else if(c.part) inlineMount = mountPdf($('#inline-pdf'), c.part.file, null);
  document.body.classList.toggle('wide', !!c.part);
  document.body.dataset.page = c.part||c.piece ? 'stuk' : c.basics ? 'basics' : c.tab;
  updatePresets(); updateMini(); syncTabs();
}

/* ---------- tabs en groep ---------- */
var TABS = ['nu','oefenen','agenda','metronoom'];
function syncTabs(){
  var t = (current.piece || current.basics) ? 'oefenen' : current.tab;
  each('.tab', function(a){ a.setAttribute('aria-current', a.dataset.t===t ? 'page' : 'false') });
  var bar = $('#tabs'), cur = bar.querySelector('.tab[data-t="'+t+'"]');
  bar.style.setProperty('--i', TABS.indexOf(t));
  if(cur){ bar.style.setProperty('--sw', cur.offsetWidth+'px'); bar.style.setProperty('--sx', (cur.offsetLeft-4)+'px'); }
}
function syncLevel(){
  each('[data-level]', function(b){ b.setAttribute('aria-pressed', String(b.dataset.level===level)) });
  $('.lvl').style.setProperty('--i', level==='starter' ? 0 : 1);
}
each('[data-level]', function(b){
  b.onclick = function(){
    if(level===b.dataset.level) return;
    level = b.dataset.level; store.set('level', level);
    syncLevel();
    if(current.piece && !inLevel(current.piece)) location.hash = 'oefenen';
    else { current.view = ''; route(); }
  };
});
$('#tabs').addEventListener('click', function(e){
  var a = e.target.closest('.tab'); if(!a) return;
  var target = a.getAttribute('href');
  if((location.hash || '#') === target){ e.preventDefault(); window.scrollTo({top:0, behavior:'smooth'}); }
});

var mqWide = window.matchMedia('(min-width:900px)');
function placeTabs(){ var t = $('#tabs'), hd = $('.top'); if(mqWide.matches){ if(t.parentNode!==hd) hd.insertBefore(t, $('.lvl')) } else if(t.parentNode!==document.body) document.body.appendChild(t); if(current.view) syncTabs() }
if(mqWide.addEventListener) mqWide.addEventListener('change', placeTabs); else mqWide.addListener(placeTabs);
placeTabs();

/* ---------- routing ---------- */
function route(){
  var parts = decodeURIComponent(location.hash.slice(1)).split('/');
  var first = parts[0], second = parts[1];
  if(first==='starters' || first==='gevorderden'){ level = first==='starters' ? 'starter' : 'gevorderd'; store.set('level', level); first = ''; history.replaceState(null, '', location.pathname); }
  var tab = 'nu', sub = '', piece = null, part = null, doc = null, basics = false;
  if(first==='' || first==='nu') tab = 'nu';
  else if(first==='oefenen') tab = 'oefenen';
  else if(first==='agenda' || first==='nieuws'){ tab = 'agenda'; sub = first; }
  else if(first==='metronoom') tab = 'metronoom';
  else if(first==='basics'){ tab = 'oefenen'; basics = true; }
  else if(first==='oefeningen'){ tab = 'oefenen'; if(second) doc = DATA.oefeningen.filter(function(d){return stem(d.file)===second})[0]; }
  else {
    piece = findPiece(first) || null; tab = 'oefenen';
    if(piece){
      if(second) part = piece.parts.filter(function(x){return stem(x.file)===second})[0] || null;
      if(!part){ var mp = myPart(piece); if(mp){ history.replaceState(null, '', '#'+piece.id+'/'+stem(mp.file)); part = mp; } }
      if(part){ store.set('part:'+piece.id, stem(part.file)); store.set('last', piece.id+'/'+stem(part.file)); }
    }
  }
  if(!piece && !basics && tab!=='metronoom'){ backTo = tab==='nu' ? '#' : '#'+(sub||tab); store.set('backTo', backTo); }
  syncLevel();
  var view = basics ? 'basics' : piece ? piece.id+'/'+(part?stem(part.file):'') : tab+'/'+sub+'/'+level;
  if(view !== current.view){
    var samePiece = piece && current.piece === piece;
    current.view = view; current.tab = tab; current.sub = sub; current.piece = piece; current.part = part; current.basics = basics;
    if(!samePiece) video.letter = 'intro';
    draw(); if(!samePiece) window.scrollTo(0,0);
    if(piece) T('view', {page:'stuk', piece:piece.id, part:part?stem(part.file):null}); else T('view', {page: basics ? 'basics' : (sub||tab)});
  }
  if(doc){ if(viewer.hidden) T('oefenblad', {page:'oefenen', part:second}); openViewer(doc.file, doc.title, doc.title); } else closeViewer();
}
window.addEventListener('hashchange', route);
document.addEventListener('click', function(e){
  var a = e.target.closest('a[download]'); if(!a) return;
  T('pdf', {piece: current.piece ? current.piece.id : null, part: stem(a.getAttribute('href')||''), page: current.piece ? 'stuk' : 'oefenen'});
});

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
$('#vclose').onclick = function(){ location.hash = 'oefenen'; };
document.addEventListener('keydown', function(e){
  if(e.key==='Escape'){
    if(!viewer.hidden) $('#vclose').click();
  }
});

/* ---------- metronoom ---------- */
var M = {bpm:parseInt(store.get('bpm','90'),10)||90, beats:4, running:false, ctx:null, next:0, beat:0, count:0, timer:null, queue:[], raf:0, wake:null};
var mini = $('#vmini'), mlbl = $('#mtablbl');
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
var pop = $('#vm-pop');
function clampBpm(v){return Math.max(30, Math.min(220, Math.round(v)))}
function setBpm(v){
  M.bpm = clampBpm(v); $('#bpmv').textContent = M.bpm; $('#vm-bpmv').textContent = M.bpm; $('#mrange').value = M.bpm; store.set('bpm', String(M.bpm));
  mlbl.textContent = M.running ? M.bpm+' bpm' : 'Metronoom';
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
  setTimeout(syncTabs, 0);
  ['#mgo','#vm-go'].forEach(function(s){ var b=$(s); b.classList.toggle('on', on); b.setAttribute('aria-label', on?'Metronoom stoppen':'Metronoom starten') });
  $('#mgo .mx-golbl').textContent = on ? 'Stop' : 'Start';
  $('.tab[data-t="metronoom"]').classList.toggle('live', on); setBpm(M.bpm);
}
function start(){
  if(M.running) return;
  var AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
  if(!M.ctx) M.ctx = new AC();
  M.ctx.resume();
  M.running = true; M.beat = 0; M.count = 0; M.queue = []; M.next = M.ctx.currentTime + 0.08;
  M.timer = setInterval(scheduler, 25); scheduler(); M.raf = requestAnimationFrame(paint);
  setRunUi(true);
  tStart('metro', {n:M.bpm, page: current.piece ? 'stuk' : current.basics ? 'basics' : current.tab, piece: current.piece ? current.piece.id : null});
  if(navigator.wakeLock && navigator.wakeLock.request){ navigator.wakeLock.request('screen').then(function(w){M.wake=w}).catch(function(){}) }
}
function stop(){
  if(!M.running) return;
  M.running=false; clearInterval(M.timer); cancelAnimationFrame(M.raf); M.queue=[];
  DOTS.forEach(function(s){ Array.prototype.forEach.call($(s).children, function(d){d.className=''}) });
  setRunUi(false); tStop('metro');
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


/* ---------- nieuwe versie automatisch ophalen ---------- */
var APP_FILES = ['index.html','css/style.css','data.js','js/app.js','js/player.js','js/basics.js'];
var lastCheck = 0;
function checkVersion(){
  if(Date.now() - lastCheck < 30000 || !navigator.onLine) return; lastCheck = Date.now();
  fetch('version.txt?'+Date.now(), {cache:'no-store'}).then(function(r){return r.text()}).then(function(v){
    v = v.trim(); if(!/^[0-9]+$/.test(v)) return;
    var old = store.get('build','');
    store.set('build', v);
    if(!old || old===v || M.running || (player && player.running)) return;
    return Promise.all(APP_FILES.map(function(f){ return fetch(f+'?v='+v, {cache:'reload'}).catch(function(){}) }).concat(
      APP_FILES.map(function(f){ return fetch(f, {cache:'reload'}).catch(function(){}) }))).then(function(){ location.reload() });
  }).catch(function(){});
}
document.addEventListener('visibilitychange', function(){ if(!document.hidden) checkVersion() });

T('open', {page:(location.hash.slice(1).split('/')[0]||'nu').slice(0,32)});
buildDots(); setBpm(M.bpm); route(); checkVersion();
if(document.fonts) document.fonts.ready.then(syncTabs);
window.addEventListener('resize', syncTabs);
})();
