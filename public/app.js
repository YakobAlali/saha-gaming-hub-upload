import {siteThemes,siteAccents,validAccent,applySiteTheme} from './site-theme.js';
import {avatarImage} from './profile-image.js';
import {setupBadgeDetails} from './badges.js';
import {setupAdmin} from './admin.js';
import {menuGames,menuName,libraryGroups,filterGames,selectLibraryGames,gameCard,renderLibrary} from './library.js?v=arcade-1';
import {route,createNavigation,currentNavigation} from './navigation.js';
import { drawingFor,syncPartyCanvas } from './party-game.js';
import { gameCover } from './game-cover.js';
import { catalog } from './catalog.js';
import { translate } from './locale.js';
import { reactionEmojis } from './match.js';
import {renderRoom} from './room-page.js?v=jam-share-1';
import { setupProfileUI,imageForUpload } from './profile.js?v=recovery-settings-1';
import {setupReports} from './reports.js';
import { animateMatch } from './motion.js';
import { createSound } from './sound.js';
import { setupVoice } from './voice.js';

const turnOptions = [0,15,30,45,60,90];

const $ = selector => document.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');
const notice = $('#notice');
const saved = key => localStorage.getItem('saha:' + key);
const save = (key, value) => localStorage.setItem('saha:' + key, value);
let language = saved('lang') === 'en' ? 'en' : 'ar';
const t = key => translate(language,key);
const num = number => new Intl.NumberFormat(language).format(number);
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const gameById = id => catalog.find(game => game.id === id);
const icon = name => '<i data-icon="' + name + '" aria-hidden="true"></i>';
const button = (key, action, cls = 'secondary', symbol, attrs = '') => `<button type="button" class="button ${cls}" data-action="${action}" ${attrs}>${symbol ? icon(symbol) : ''}<span>${t(key)}</span></button>`;
let player;
let discordEnabled=false;
let discordSignedIn=false;
let recoveryEnabled=false;
let room;
let dashboard = { online: 0, rooms: [], rankings: [], enabled: [] };
let activeDialog;
let libraryFilter='all';
let libraryQuery='';
let libraryAvailability='all';
let librarySort='featured';
let roomFilterGame='all';
let roomFilterState='all';
let roomQuery='';
let rankingPeriod='all';
let quickPickGame;
let wordDraft;
let toastTimer;
const inviteParams = new URL(location.href).searchParams;
const inviteCode = inviteParams.get('room');
let selected;
let promotion = [];
let sendingMove = false;
let wildIndex;
let clockOffset = 0;
let warningKey;
let matchRenderKey;
let siteTheme=siteThemes.includes(saved('theme'))?saved('theme'):'dark';
let siteAccent=validAccent(saved('accent'))?saved('accent'):siteAccents[0];
let roomPanelHover=saved('roomPanelHover')==='yes';
const updateRoomPanelMode=()=>document.documentElement.toggleAttribute('data-room-panel-hover',roomPanelHover);
let reduceMotion=saved('reduceMotion')==='yes';
const updateMotionPreference=()=>document.documentElement.toggleAttribute('data-reduced-motion',reduceMotion);
let sidebarMode=['none','hover','button'].includes(saved('sidebarMode'))?saved('sidebarMode'):'none';
let sidebarCollapsed=saved('sidebarCollapsed')==='yes';
const updateSidebarMode=()=>{
  document.documentElement.dataset.sidebarMode=sidebarMode;
  document.documentElement.toggleAttribute('data-sidebar-collapsed',sidebarMode==='button'&&sidebarCollapsed);
};
updateSidebarMode();
updateMotionPreference();
const systemTheme=window.matchMedia('(prefers-color-scheme: light)');
const updateTheme=()=>applySiteTheme(document.documentElement,siteTheme,siteAccent,systemTheme.matches);
systemTheme.addEventListener('change',updateTheme);
let soundMuted = saved('soundMuted') === 'yes';
const sound = createSound({ getMuted:() => soundMuted, setMuted:value => { soundMuted = value; save('soundMuted',value ? 'yes' : 'no'); } });
const socket = window.io({ auth: callback => callback({ token: saved('token') }) });
const voice=setupVoice({socket,t,safe,call,notify:showNotice,getRoom:()=>room && player ? {code:room.code,id:player.id,host:room.host===player.id,enabled:room.voiceEnabled!==false} : null});

function go(page) {
  if (route() === page) render();
  else location.hash = page;
}
function paintAccountAvatar(){
  const avatar=$('#avatar');
  const markup=avatarImage(player?.avatar,safe)||(player?.name?safe([...player.name][0]):icon('user-round'));
  if(avatar.dataset.markup!==markup){
    avatar.innerHTML=markup;
    avatar.dataset.markup=markup;
  }
}
socket.on('account:appearance',data=>{
  if(!player)return;
  Object.assign(player,data);
  paintAccountAvatar();
});
socket.on('account:activity',data=>{
  if(!player)return;
  player.recentGames=data.recentGames??[];
  if(route()==='home')render();
});
function showCashBalance(balance){
  const chip=$('#cash-balance'),amount=$('#cash-amount');
  if(!chip||!amount||!Number.isFinite(Number(balance)))return;
  amount.textContent=num(Math.max(0,Number(balance)));
  chip.hidden=false;
  chip.setAttribute('aria-label',t('shopBalance')+': '+num(balance));
}
socket.on('account:cash',data=>showCashBalance(data?.balance));
window.addEventListener('saha:cash-update',event=>showCashBalance(event.detail));
async function discordAction(control) {
  if (!discordEnabled) { showNotice('discordDisabled'); return; }
  control.disabled=true;
  try {
    const endpoint=discordSignedIn?'logout':'start';
    const response=await fetch('/auth/discord/'+endpoint,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(endpoint==='start'?{guest:saved('token')}:{})
    });
    const result=await response.json();
    if(!response.ok) {showNotice(result.error ?? 'discordFailed');return;}
    if(endpoint==='logout') location.reload();
    else location.assign(result.url);
  } catch {showNotice('discordFailed');}
  finally {control.disabled=false;}
}

function applyLanguage() {
  $('#avatar').setAttribute('aria-label',t('account'));
  $('#settings-link').setAttribute('aria-label',t('settings'));
  $('#settings-link').title=t('settings');
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = t('brand') + ' · ' + t('brandSub');
  $('#nav').setAttribute('aria-label', t('home') + ' / ' + t('games'));
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  paintInbox();
}
function updateClock() {
  const clock = $('.turn-clock');
  if (!clock) return;
  const remaining = Math.max(0,Number(clock.dataset.deadline)-Date.now()-clockOffset);
  const seconds = Math.ceil(remaining/1000);
  const value = clock.querySelector('.clock-value');
  const label = num(seconds);
  if (value.textContent !== label) value.textContent = label;
  clock.style.setProperty('--remaining', Math.min(1, remaining/(Number(clock.dataset.duration)*1000)));
  clock.classList.toggle('urgent',remaining <= 5000);
  const key = room.match.matchId + ':' + room.match.deadline;
  if (seconds > 0 && seconds <= 5 && room.match.active && warningKey !== key) {
    warningKey = key;
    sound.play('warning');
  }
}

function updateStatus() {
  $('#side-status').textContent = t(socket.connected ? 'connected' : 'disconnected');
  document.body.classList.toggle('connected', socket.connected);
}
function showNotice(key) {
  clearTimeout(toastTimer);
  notice.dataset.key = key;
  notice.textContent = t(key);
  notice.hidden = false;
  toastTimer = setTimeout(() => { notice.hidden = true; }, 4800);
}
function call(event, payload = {}) {
  if (!socket.connected) return Promise.resolve({ ok: false, error: 'disconnected' });
  return new Promise(resolve => socket.timeout(5500).emit(event, payload, (error, response) => {
    resolve(error ? { ok: false, error: 'timeout' } : response);
  }));
}
const heading = (title, description, action = '') => `<div class="section-head"><div><h2>${t(title)}</h2><p>${t(description)}</p></div>${action}</div>`;
const empty = (symbol, title, subtitle) => `<div class="empty">${icon(symbol)}<strong>${t(title)}</strong><p>${t(subtitle)}</p></div>`;
function rankings(limit = 25,entries=dashboard.rankings,period='all') {
  if (!entries.length) return empty('trophy', 'noRank', 'noRankText');
  return `<ol class="rank-list">${entries.slice(0, limit).map((entry, i) => `<li><span class="rank-number">${num(i + 1)}</span><span class="avatar">${safe(entry.name[0])}</span>${entry.profile ? '<a href="#profile/'+safe(entry.id)+'"><bdi>'+safe(entry.name)+'</bdi></a>' : '<bdi>'+safe(entry.name)+'</bdi>'}<strong>${num(period==='all'?entry.points:entry.wins??0)} <small>${t(period==='all'?'points':'rankWins')}</small></strong></li>`).join('')}</ol>`;
}
function roomList(limit = Infinity,filtered=false) {
  if (!dashboard.rooms.length) return empty('users-round', 'noRooms', 'noRoomsText');
  const query=roomQuery.trim().toLocaleLowerCase(language);
  const entries=dashboard.rooms.filter(entry=>(!filtered||roomFilterGame==='all'||entry.game===roomFilterGame)&&(!filtered||roomFilterState==='all'||(roomFilterState==='playing'?entry.playing:!entry.playing&&(entry.count<entry.capacity||entry.botSeats)))&&(!query||entry.name.toLocaleLowerCase(language).includes(query)||entry.code.toLowerCase().includes(query)||entry.hostName?.toLocaleLowerCase(language).includes(query)))
    .sort((a,b)=>Number(a.playing)-Number(b.playing)||Number(a.count>=a.capacity&&!a.botSeats)-Number(b.count>=b.capacity&&!b.botSeats)||b.count-a.count||a.name.localeCompare(b.name));
  if(!entries.length)return '<div class="room-empty"><span>'+icon('search')+'</span><strong>'+t('roomsNoMatch')+'</strong><button type="button" class="button secondary" data-action="clear-room-filters">'+t('roomsClearFilters')+'</button></div>';
  return `<ul class="room-list">${entries.slice(0, limit).map(entry => `<li class="room-entry ${entry.playing?'room-entry-playing':''}">
    <span class="square-icon">${icon(gameById(entry.game)?.icon??'gamepad-2')}</span><div class="room-entry-copy"><strong><bdi>${safe(entry.name)}</bdi></strong><small>${t(entry.game)[0]} · ${t('roomHostLabel')}: <bdi>${safe(entry.hostName||t('roomGuestLabel'))}</bdi></small><div class="room-entry-meta"><span>${icon('users-round')} ${num(entry.count)}/${num(entry.capacity)} ${t('roomPlayerSuffix')}</span>${entry.spectators?'<span>'+icon('eye')+' '+num(entry.spectators)+'</span>':''}<span>${icon(entry.voiceEnabled?'mic-2':'mic-off')} ${t(entry.voiceEnabled?'roomVoiceOn':'roomVoiceOff')}</span></div><span class="room-entry-state"><i></i>${t(entry.playing?'playing':entry.count>=entry.capacity&&!entry.botSeats?'roomFull':'roomOpen')}</span></div>
    <div class="actions">${entry.playing ? '<span class="pill">' + t('playing') + '</span>' : (entry.count < entry.capacity || entry.botSeats) ? button('join','join','primary','log-in', 'data-code="' + entry.code + '"') : '<span class="pill">' + t('roomFull') + '</span>'}${entry.allowSpectators && !room ? button('watch','watch','secondary',null,'data-code="' + entry.code + '"') : ''}<button type="button" class="button secondary room-copy-button" data-action="copy-room-invite" data-code="'+safe(entry.code)+'" aria-label="'+t('roomCopyInvite')+'" title="'+t('roomCopyInvite')+'">${icon('link')}</button></div></li>`).join('')}</ul>`;
}
function roomsPage(){
 const selectedRoomGame=menuGames.find(game=>game.id===roomFilterGame);
 const selectedRoomGameName=roomFilterGame==='all'?t('roomsAllGames'):menuName(selectedRoomGame,t);
 const roomGameOptions=[['all',t('roomsAllGames')],...menuGames.map(game=>[game.id,menuName(game,t)])].map(([value,label],index)=>'<button type="button" role="option" aria-selected="'+(roomFilterGame===value)+'" tabindex="-1" class="room-game-option'+(roomFilterGame===value?' selected':'')+'" data-room-game-option="'+safe(value)+'"><span class="room-game-option-code" aria-hidden="true">'+String(index).padStart(2,'0')+'</span><span class="room-game-option-name">'+safe(label)+'</span><span class="room-game-option-check" aria-hidden="true">'+(roomFilterGame===value?'✓':'')+'</span></button>').join('');
 const stateOptions=['all','open','playing'].map(value=>'<button type="button" class="button secondary room-state-filter" data-room-state="'+value+'" aria-pressed="'+(roomFilterState===value)+'">'+t('roomsState_'+value)+'</button>').join('');
 const openCount=dashboard.rooms.filter(entry=>!entry.playing&&(entry.count<entry.capacity||entry.botSeats)).length;
 const myRoom=room&&room.host===player?.id?`<section class="my-room-card"><div class="my-room-mark">${icon('crown')}</div><div class="my-room-copy"><span class="eyebrow">${t('roomYourRoom')}</span><h2><bdi>${safe(room.name)}</bdi></h2><p>${menuName(gameById(room.game),t)} · ${num(room.members.length)}/${num(room.capacity)} ${t('roomPlayerSuffix')} · ${t(room.match&&!room.match.finished?'playing':room.match?.finished?'finished':'waiting')}</p><small>${t('roomCode')}: <bdi dir="ltr">${safe(room.code)}</bdi></small></div>${button('roomReturnToRoom','return','primary','arrow-up-right')}</section>`:'';
 return `<div class="page-head"><div><p class="eyebrow">${icon('door-open')}${t('publicRooms')}</p><h1>${t('rooms')}</h1><p>${t('publicDescription')}</p></div><div class="actions">${room?button('rooms','return','primary','users-round'):button('create','create','primary','plus')+button('join','join','secondary','log-in')}</div></div>${myRoom}<section class="private-room-callout"><span class="private-room-icon">${icon('lock-keyhole')}</span><div><strong>${t('privateRoomTitle')}</strong><p>${t('privateRoomCopy')}</p></div><button type="button" class="button secondary" data-action="create-private">${icon('lock')}<span>${t('createPrivateRoom')}</span></button></section><section class="room-browser"><div class="room-browser-toolbar"><label class="room-search">${icon('search')}<input id="room-search" type="search" value="${safe(roomQuery)}" placeholder="${t('roomsSearch')}" aria-label="${t('roomsSearch')}"></label><label class="room-game-filter"><span>${t('game')}</span><span class="room-game-select"><button type="button" id="room-game-filter" class="room-game-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="room-game-options"><span class="room-game-current-icon">${icon('gamepad-2')}</span><span class="room-game-current-name">${safe(selectedRoomGameName)}</span><span class="room-game-chevron" aria-hidden="true"></span></button><span id="room-game-options" class="room-game-menu" role="listbox" aria-label="${t('game')}" hidden>${roomGameOptions}</span></span></label><span class="room-result-count"><b>${num(openCount)}</b> ${t('roomsOpenCount')} · <b>${num(dashboard.rooms.length)}</b> ${t('roomsCount')}</span></div><div class="room-state-filters" role="group" aria-label="${t('roomsStateLabel')}">${stateOptions}</div><div id="room-results" class="room-results">${roomList(Infinity,true)}</div></section>`;
}
function home() {
  const available=menuGames.filter(game=>dashboard.enabled.includes(game.id));
  const recent=(player?.recentGames??[]).map(item=>gameById(item.game)).filter(game=>game&&available.includes(game));
  if(!available.some(game=>game.id===quickPickGame?.id)) quickPickGame=available.find(game=>!recent.slice(0,2).includes(game))??available[0]??menuGames[0];
  const pick=quickPickGame;
  const [,pickCategory,pickDescription]=t(pick.id);
  const spotlight=[...new Set([...recent,...available])].slice(0,6);
  const openRooms=dashboard.rooms.filter(entry=>!entry.playing&&(entry.count<entry.capacity||entry.botSeats)).length;
  const homeRanks={all:dashboard.rankings,daily:dashboard.dailyRankings??[],weekly:dashboard.weeklyRankings??[]};
  const featureActions=available.length?`<div class="actions home-feature-actions"><button type="button" class="button primary" data-action="create" data-game="${safe(pick.id)}">${icon('play')}<span>${t('createWithGame')}</span></button><button type="button" class="button secondary" data-action="rules" data-game="${safe(pick.id)}">${icon('book-open')}<span>${t('rules')}</span></button><button type="button" class="button ghost" data-action="shuffle-pick" aria-label="${t('shufflePick')}" title="${t('shufflePick')}">${icon('shuffle')}</button></div>`:`<p class="home-feature-disabled">${t('noPlayableGames')}</p>`;
  return `<section class="hero home-hero"><div class="hero-image" aria-hidden="true"></div><div class="home-hero-grid"><div class="hero-content home-hero-copy">
    <p class="eyebrow">${icon('gamepad-2')}${t('heroTag')}</p>
    <h1>${t('heroLine')}<br><em>${t('heroAccent')}</em></h1><p class="hero-text">${t('heroText')}</p>
    <div class="actions home-hero-actions">${room ? button('rooms','return','primary','users-round') : button('create','create','primary','plus') + button('join','join','secondary','log-in')}</div>
    <div class="home-live-signal"><span class="home-live-dot"></span><span>${t('online')}</span><b>${num(dashboard.online)}</b><i></i><span>${t('roomsOpenCount')}</span><b>${num(openRooms)}</b></div>
  </div><article class="home-feature-card"><div class="home-feature-top"><span>${icon('sparkles')}${t('quickPick')}</span><button type="button" class="home-shuffle" data-action="shuffle-pick" aria-label="${t('shufflePick')}" title="${t('shufflePick')}">${icon('shuffle')}</button></div><div class="home-feature-art">${gameCover(pick.id)}<span class="home-feature-art-glow"></span></div><div class="home-feature-copy"><small>${safe(pickCategory)} <i>·</i> ${t('coverPlayerCount')} ${num(pick.min)}${pick.max!==pick.min?'–'+num(pick.max):''}</small><h2>${menuName(pick,t)}</h2><p>${safe(pickDescription)}</p>${featureActions}</div></article></div><div class="home-hero-scan" aria-hidden="true"></div></section>
  <section class="stats home-stats" aria-label="${t('home')}">
    ${[['users-round', dashboard.online, 'online'],['door-open',openRooms,'roomsOpenCount'],['swords',dashboard.matchesToday??0,'homeMatchesToday']].map(([symbol, value, label],index) => `<div class="stat"><span class="stat-index">0${index+1}</span><span class="square-icon">${icon(symbol)}</span><div><strong>${num(value)}</strong><span>${t(label)}</span></div><i class="stat-signal" aria-hidden="true"></i></div>`).join('')}
  </section>
  <a class="plus-home-banner" href="#plus"><span class="plus-home-mark">✦</span><span><small>${t('plusHomeEyebrow')}</small><strong>${t('plusHomeHeadline')}</strong><em>${t('plusHomeCopy')}</em></span><b>240 ${t('plusCash')} <i aria-hidden="true">↗</i></b></a>
  <div class="home-grid"><div class="home-feed">
    <section>${heading('homePlayNow','homePlayNowText',`<a class="text-link" href="#games">${t('viewGames')}</a>`)}<div class="games-grid home-games">${spotlight.map(game=>gameCard(game,{t,num,icon,enabled:dashboard.enabled})).join('')||empty('gamepad-2','noPlayableGames','gameDescription')}</div></section>
    <section class="lower-section">${heading('publicRooms','publicDescription',`<a class="text-link" href="#rooms">${t('rooms')}</a>`)}<div class="panel">${roomList(4)}</div></section>
  </div><aside class="panel ranks-panel"><h2>${icon('trophy')}${t('rankings')}</h2><p>${t('rankDescription')}</p><nav class="home-rank-tabs" aria-label="${t('rankings')}">${['all','daily','weekly'].map(key=>`<button type="button" class="button secondary" data-rank-period="${key}" aria-pressed="${rankingPeriod===key}">${t('rank_'+key)}</button>`).join('')}</nav><div class="home-rank-list">${rankings(5,homeRanks[rankingPeriod],rankingPeriod)}</div><a href="#rankings" class="button secondary">${t('viewRanks')}</a></aside></div>`;
}
function render() {
  const oldWordForm=$('form[data-word-key]');
  if(oldWordForm) {
    const focused=document.activeElement;
    wordDraft={key:oldWordForm.dataset.wordKey,data:new FormData(oldWordForm),form:oldWordForm,
      focused:oldWordForm.contains(focused) ? focused.name : '',
      selection:[focused?.selectionStart,focused?.selectionEnd]};
  }
  const page = route();
  const librarySearch=$('#library-search');
  const focusLibrarySearch=document.activeElement===librarySearch;
  const librarySelection=[librarySearch?.selectionStart,librarySearch?.selectionEnd];
  const chatInput = $('#chat-form input');
  const chatDraft = chatInput?.value;
  const chatSelection = [chatInput?.selectionStart,chatInput?.selectionEnd];
  const focusedSquare = document.activeElement?.closest('.board-square')?.dataset.index;
  const focusedMatch = document.activeElement?.closest('.match-panel');
  const priorHand = $('.private-hand .card-fan');
  const handScroll = priorHand?.scrollLeft ?? 0;
  const focusChat = document.activeElement === chatInput && !!chatInput;
  const oldMessages = $('#messages');
  const chatScroll = oldMessages?.scrollTop ?? 0;
  const stick = !oldMessages || oldMessages.scrollHeight - chatScroll - oldMessages.clientHeight < 32;
  updateStatus();
  const avatar = $('#avatar');
  paintAccountAvatar();
  currentNavigation($('#nav'),page);
  if(page==='account')avatar.setAttribute('aria-current','page');
  else avatar.removeAttribute('aria-current');
  if (page === 'home') main.innerHTML = home();
  if (page === 'games') main.innerHTML = renderLibrary(libraryFilter,{t,num,icon,enabled:dashboard.enabled,button,query:libraryQuery,availability:libraryAvailability,sort:librarySort});
  if (page === 'rooms' || (page === 'room' && !room)) main.innerHTML=roomsPage();
  if (['account','friends','shop','plus','settings'].includes(page)) main.innerHTML=profileUI.page();
  if(page==='settings')$('#settings-link').setAttribute('aria-current','page');
  else $('#settings-link').removeAttribute('aria-current');
  if(page==='admin')main.innerHTML=adminUI.page();
  if(page==='reports')main.innerHTML=reportsUI.page();
  if (page === 'rankings') {const periods=['all','daily','weekly'];const rows={all:dashboard.rankings,daily:dashboard.dailyRankings??[],weekly:dashboard.weeklyRankings??[]};main.innerHTML=`<div class="page-head"><div><h1>${t('rankings')}</h1><p>${t('rankDescription')}</p></div></div><nav class="profile-tabs ranking-tabs" aria-label="${t('rankings')}">${periods.map(key=>'<button type="button" class="button secondary" data-rank-period="'+key+'" aria-pressed="'+(rankingPeriod===key)+'">'+t('rank_'+key)+'</button>').join('')}</nav><section class="panel ranking-panel"><h2>${t('rank_'+rankingPeriod)}</h2>${rankings(25,rows[rankingPeriod],rankingPeriod)}</section>`;}
  if (page === 'room' && room) {
    const key = room.match && JSON.stringify([room.match.matchId,room.match.revision,room.match.active,language,selected,promotion,wildIndex,room.members.map(member => [member.online,member.controlledByBot])]);
    if (key && key === matchRenderKey && $('.match-panel')) {
      const updated = document.createElement('template');
      updated.innerHTML = renderRoom({room,player,t,safe,num,language,icon,button,selected,promotion,wildIndex}).trim();
      const nodes = updated.content;
      const header=nodes.querySelector('.page-head');
      const setup=nodes.querySelector('.room-setup-panel');
      const grid=nodes.querySelector('.room-grid');
      $('.page-head').replaceWith(header);
      const oldSetup=$('.room-setup-panel');
      if(oldSetup&&setup)oldSetup.replaceWith(setup);
      else if(oldSetup)oldSetup.remove();
      else if(setup)$('.match-panel')?.before(setup);
      $('.room-grid').replaceWith(grid);
    } else main.innerHTML = renderRoom({room,player,t,safe,num,language,icon,button,selected,promotion,wildIndex});
    matchRenderKey = key;
    updateClock();
  } else matchRenderKey = undefined;
  voice.sync();
  syncPartyCanvas(main);
  restoreWordDraft();
  const messages = $('#messages');
  if (messages) messages.scrollTop = stick ? messages.scrollHeight : chatScroll;
  const nextLibrarySearch=$('#library-search');
  if(nextLibrarySearch&&focusLibrarySearch){nextLibrarySearch.focus({preventScroll:true});if(librarySelection[0]!==null)nextLibrarySearch.setSelectionRange(...librarySelection);}
  const input = $('#chat-form input');
  if (input && chatDraft !== undefined) {
    input.value = chatDraft;
    if (focusChat) { input.focus({preventScroll:true}); input.setSelectionRange(...chatSelection); }
  }
  const hand = $('.private-hand .card-fan');
  if (hand && hand !== priorHand) hand.scrollLeft = handScroll;
  if (focusedSquare !== undefined && focusedMatch && !focusedMatch.isConnected) {
    const square = $('.board-square[data-index="' + focusedSquare + '"]:not(:disabled)') ?? $('.board-square:not(:disabled)');
    square?.focus({preventScroll:true});
  }
}

function restoreWordDraft(){
  const form=$('form[data-word-key]');
  if(!form || !wordDraft || wordDraft.form===form || form.dataset.wordKey!==wordDraft.key) return;
  for(const input of form.querySelectorAll('input')) {
    if(input.type==='checkbox') input.checked=wordDraft.data.getAll(input.name).includes(input.value);
    else input.value=wordDraft.data.get(input.name) ?? '';
    if(input.name===wordDraft.focused && input.type!=='checkbox') {
      input.focus({preventScroll:true});
      if(Number.isInteger(wordDraft.selection[0])) input.setSelectionRange(...wordDraft.selection);
    }
  }
}

function inviteUrl(spectator = false) {
  const url = new URL(location.origin);
  url.searchParams.set('room', room.code);
  if (spectator) url.searchParams.set('role','spectator');
  return url.href;
}
function displayDialog(type, data = {}) {
  activeDialog = { type, data };
  const game = gameById(data.game) ?? catalog[0];
  const title = type === 'rules' ? menuName(game,t) : t(type);
  const field = (key, name, value, attrs) => `<label>${t(key)}<input name="${name}" value="${safe(value)}" ${attrs}></label>`;
  let content;
  const gameSelect = (entries, selectedGame) => '<label>' + t('game') + '<select name="game">' + entries.map(entry =>
    '<option value="' + entry.id + '"' + (entry.id === (selectedGame==='replica-en'?'replica-ar':selectedGame) ? ' selected' : '') + '>' + menuName(entry,t) + '</option>').join('') + '</select></label>';
  if (type === 'changeGame') {
    const humans = room.members.filter(member => !member.bot).length;
    content = '<form id="room-form" data-mode="changeGame">' + gameSelect(menuGames.filter(entry => entry.max >= humans), data.game ?? room.game) +
      '<p class="form-error" role="alert" hidden></p><button type="submit" class="button primary">' + t(type) + '</button></form>';
  } else if (type === 'rules') {

    const [,category,description]=t(game.id);
    const playerCount=game.min===game.max?num(game.min):num(game.min)+'–'+num(game.max);
    content = `${gameCover(game.id)}<div class="game-details-meta"><span class="pill">${safe(category)}</span><span class="pill">${t('coverPlayerCount')} <bdi>${playerCount}</bdi></span></div><p>${safe(game.id.startsWith('replica-')?t('coverReplicaDescription'):description)}</p><h3>${t('rules')}</h3><p>${(game.id.startsWith('replica-')?(language==='ar'?'اختاروا لغة الجولة ثم حرفاً لكل دور. اكتبوا اسماً ونباتاً وجماداً وحيواناً وبلداً. الإجابة الفريدة بعشر نقاط والمكررة بخمس.':'Choose the round language, then take turns picking letters. Write a name, plant, object, animal and country. Unique answers score ten and repeats score five.'):t(game.id)[3])}</p>${!room ? button('create','create','primary','plus',`data-game="${game.id}"`) : ''}`;


  } else if (type === 'createAnother') {
    const blocked=room?.role==='player'&&room.match&&!room.match.finished;
    content = `<p>${t(blocked?'finishBeforeNewRoom':'createAnotherText')}</p><div class="actions">${blocked?'':`<button type="button" class="button primary" data-action="confirm-new-room" data-game="${safe(game.id)}">${icon('plus')}<span>${t('confirmNewRoom')}</span></button>`}<button type="button" class="button secondary" data-action="close">${blocked?t('close'):t('cancel')}</button></div>`;
  } else if (type === 'resign') {
    content = '<p>' + t('resignText') + '</p>' + button('confirmResign','confirmResign','primary');
  } else if (type === 'invite') {
    if (!room) return;
    content = `<label>${t('roomCode')}<input value="${safe(room.code)}" readonly dir="ltr"></label><input id="invite-link" value="${safe(inviteUrl())}" readonly dir="ltr" aria-label="${t('copy')}">${button('copy','copy','primary','copy')}${room.allowSpectators ? '<input id="watch-link" value="' + safe(inviteUrl(true)) + '" readonly dir="ltr" aria-label="' + t('copyWatch') + '">' + button('copyWatch','copyWatch','secondary','copy') : ''}`;
  } else {
    content = `<form id="room-form" data-mode="${type}">
      ${field('nickname','nickname',data.nickname ?? player?.name ?? '', 'autocomplete="nickname" minlength="2" maxlength="24" required')}
      ${type === 'join' ? field('roomCode','code',data.code,'dir="ltr" minlength="8" maxlength="8" pattern="[A-Fa-f0-9]{8}" required') + '<label class="checkbox"><input type="checkbox" name="watch" ' + (data.watch ? 'checked' : '') + '> ' + t('watchRole') + '</label>' :
        `<div class="room-create-section"><h3>${t('roomSetupBasics')}</h3>${field('roomName','name',data.name,'maxlength="40" required')}<label>${t('game')}<select name="game">${menuGames.map(entry => `<option value="${entry.id}" ${entry.id === game.id ? 'selected' : ''}>${menuName(entry,t)}</option>`).join('')}</select></label><p class="room-create-help">${t('roomSetupGameHint')}</p></div><div class="room-create-section"><h3>${t('roomSetupOptions')}</h3><label class="checkbox"><input type="checkbox" name="listed" ${data.listed ? 'checked' : ''}> ${t('listed')}</label><label class="checkbox"><input type="checkbox" name="allowSpectators" ${data.allowSpectators === false ? '' : 'checked'}> ${t('allowSpectators')}</label><label>${t('turnTimer')}<select name="turnSeconds">${turnOptions.map(seconds => `<option value="${seconds}" ${Number(data.turnSeconds ?? 0) === seconds ? 'selected' : ''}>${seconds ? num(seconds) + ' ' + t('seconds') : t('timerOff')}</option>`).join('')}</select></label><label class="checkbox"><input type="checkbox" name="botFill" ${data.botFill ? 'checked' : ''}> ${t('automaticBot')}</label><label class="checkbox"><input type="checkbox" name="voiceEnabled" ${data.voiceEnabled === false ? '' : 'checked'}> ${t('voiceChat')}</label></div>`}
      <p class="form-error" role="alert" hidden></p><button type="submit" class="button primary">${t(type)}</button></form>`;
  }
  dialog.innerHTML = `<div class="dialog-title"><h2 id="dialog-title">${title}</h2><div class="top-actions"><button type="button" class="icon-button" data-action="close" aria-label="${t('close')}">${icon('x')}</button></div></div><div class="dialog-content">${content}</div>`;
  const select=dialog.querySelector('select[name="game"]');
  if(select){
    const initial=data.game??(type==='changeGame'?room.game:'');
    if(initial==='replica-en')select.value='replica-ar';
    const label=document.createElement('label');
    label.innerHTML=t('gameLanguage')+'<select name="roundLanguage"><option value="ar">العربية</option><option value="en">English</option></select>';
    select.parentElement.after(label);
    label.lastChild.value=data.roundLanguage??(initial==='replica-en'?'en':initial==='replica-ar'&&type==='changeGame'?'ar':language);
    const sync=()=>{label.hidden=!['replica-ar','codenames'].includes(select.value);};
    select.addEventListener('change',sync);sync();
  }
  if(type==='invite'&&discordSignedIn){
    const box=document.createElement('section');
    dialog.querySelector('.dialog-content').prepend(box);
    fetch('/auth/discord/profile',{cache:'no-store'}).then(r=>r.json()).then(p=>{
      if(!box.isConnected||!p.friends)return;
      box.innerHTML='<h3>'+t('inviteFriend')+'</h3>'+p.friends.filter(f=>f.relationship==='friends'&&!room?.members.some(m=>m.id===f.id)).map(f=>
        '<button class="button secondary" data-invite-to="'+safe(f.id)+'">'+safe(f.name)+'</button>').join('')+' <a href="#friends">'+t('friends')+'</a>';
      box.querySelector('a').onclick=()=>dialog.close();
    }).catch(()=>{box.textContent=t('disconnected');});
  }
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('input:not([readonly])')?.focus();
}

async function showRoomHistory(){
  const response=await call('room:history');
  if(!response.ok){showNotice(response.error);return;}
  const logs=response.logs??[];
  const records=logs.length?logs.map(log=>{
    const game=gameById(log.game);
    const title=game?menuName(game,t):log.game;
    const date=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'});
    let seconds=Math.floor((log.durationMs??0)/1000);
    const durationParts=[];
    for(const [unit,size,key] of [['hours',3600,'historyHours'],['minutes',60,'historyMinutes'],['seconds',1,'seconds']]){const value=Math.floor(seconds/size);seconds%=size;if(value)durationParts.push(`${num(value)} ${t(key)}`);}
    const duration=durationParts.join(' ');
    const winners=(log.players??[]).filter(member=>(log.winners??[]).includes(member.id));
    const playerName=member=>member.profile?`<a class="room-log-profile-link" href="#profile/${encodeURIComponent(member.id)}"><bdi>${safe(member.name)}</bdi></a>`:safe(member.name);
    const outcome=log.abandoned?t('historyAbandoned'):winners.length?winners.map(playerName).join(' · '):t('historyDraw');
    const participants=(log.players??[]).map(member=>`<span class="room-log-player${(log.winners??[]).includes(member.id)?' room-log-winner':''}">${playerName(member)}${member.bot?` <small>${t('bot')}</small>`:''}</span>`).join('');
    const messages=(log.chat??[]).map(message=>`<article><div><strong>${message.profile?`<a class="room-log-profile-link" href="#profile/${encodeURIComponent(message.playerId)}"><bdi>${safe(message.author)}</bdi></a>`:safe(message.author)}</strong><span>${new Intl.DateTimeFormat(language,{timeStyle:'short'}).format(message.time)}${message.editedAt?` · ${t('edited')}`:''}</span></div><p dir="auto">${safe(message.text)}</p></article>`).join('');
    return `<details class="room-log-card"><summary><span><strong>${safe(log.name)}</strong><small>${safe(title)} · ${t('roomCode')} ${safe(log.code)}</small></span><b>${safe(outcome)}</b></summary><div class="room-log-content"><div class="room-log-meta"><span><small>${t('historyStarted')}</small><strong>${date.format(log.startedAt)}</strong></span><span><small>${t('historyFinished')}</small><strong>${date.format(log.finishedAt)}</strong></span><span><small>${t('historyDuration')}</small><strong>${safe(duration||`0 ${t('seconds')}`)}</strong></span></div><section><h3>${t('historyPlayers')}</h3><div class="room-log-players">${participants}</div></section><section><h3>${t('historyChat')}</h3><div class="room-log-messages">${messages||`<p class="chat-empty">${t('historyNoChat')}</p>`}</div></section></div></details>`;
  }).join(''):`<div class="room-history-empty">${icon('archive')}<strong>${t('roomHistoryEmpty')}</strong></div>`;
  dialog.classList.add('room-history-dialog');
  dialog.innerHTML=`<div class="dialog-title"><div><h2 id="dialog-title">${t('roomHistory')}</h2><p>${t('roomHistoryIntro')}</p></div><button type="button" class="icon-button" data-action="close" aria-label="${t('close')}">${icon('x')}</button></div><div class="dialog-content room-history-content">${records}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.querySelector('[data-action="close"]')?.focus({preventScroll:true});
}

function setLanguage(next) {
  const form = $('#room-form');
  const values = form ? Object.fromEntries(new FormData(form)) : {};
  language = next;
  save('lang', language);
  applyLanguage();
  render();
  if (!notice.hidden) notice.textContent = t(notice.dataset.key);
  profileUI.paintPreview();
  if (activeDialog) displayDialog(activeDialog.type, { ...activeDialog.data, ...values, ...(form ? { listed: Boolean(values.listed), watch: Boolean(values.watch), allowSpectators: Boolean(values.allowSpectators), botFill: Boolean(values.botFill), voiceEnabled:Boolean(values.voiceEnabled) } : {}) });
}
document.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches('[data-site-language]')&&['ar','en'].includes(input.value)){
    setLanguage(input.value);
    $('[data-site-language]')?.focus();
  }
  if(input.matches('[data-site-theme]')&&siteThemes.includes(input.value)){
    siteTheme=input.value;
    save('theme',siteTheme);
    updateTheme();
  }
  if(input.matches('[data-site-accent]')&&validAccent(input.value)){
    siteAccent=input.value;
    save('accent',siteAccent);
    updateTheme();
  }
  if(input.matches('[data-site-sounds]')&&input.checked===soundMuted){
    sound.toggle();
    }
  if(input.matches('[data-room-panel-hover]')){
    roomPanelHover=input.checked;
    save('roomPanelHover',roomPanelHover?'yes':'no');
    updateRoomPanelMode();
  }
  if(input.matches('[data-reduce-motion]')){
    reduceMotion=input.checked;
    save('reduceMotion',reduceMotion?'yes':'no');
    updateMotionPreference();
  }
  if(input.matches('[data-sidebar-mode]')){
    sidebarMode=input.value;
    if(sidebarMode!=='button')sidebarCollapsed=false;
    save('sidebarMode',sidebarMode);
    save('sidebarCollapsed',sidebarCollapsed?'yes':'no');
    updateSidebarMode();
  }
});
document.addEventListener('pointerdown',sound.enable,{ passive:true });
document.addEventListener('keydown',sound.enable);
document.addEventListener('click',event=>{
  const control=event.target.closest?.('button,a[href],summary');
  if(control&&!control.disabled&&!control.matches('[data-silent]'))sound.play('ui');
},{capture:true});
document.addEventListener('keydown',event => {
  const square = event.target.closest?.('.board-square');
  if (!square) return;
  const board = square.parentElement;
  const cols = Number(board.style.getPropertyValue('--columns'));
  const direction = { ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols }[event.key];
  if (!direction) return;
  event.preventDefault();
  const start = Number(square.dataset.index);
  let next = start + direction;
  while (next >= 0 && next < board.children.length) {
    if (Math.abs(direction) === 1 && Math.floor(start/cols) !== Math.floor(next/cols)) break;
    const cell = board.children[next];
    if (!cell.disabled) { cell.focus({preventScroll:true}); break; }
    next += direction;
  }
});
setInterval(updateClock,150);
$('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
  main.scrollIntoView({ block:'start' });
});
dialog.addEventListener('close', () => { if (!dialog.open) activeDialog = undefined;dialog.classList.remove('room-history-dialog'); });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
document.addEventListener('click', async event => {
  const node = event.target.closest('[data-action]');
  if (!node || node.disabled) return;
  const { action, game, code } = node.dataset;
  if(action==='sidebar-toggle'){
    sidebarCollapsed=!sidebarCollapsed;
    save('sidebarCollapsed',sidebarCollapsed?'yes':'no');
    updateSidebarMode();
    return;
  }
  if(action==='room-history'){await showRoomHistory();return;}
  if (action === 'create') { displayDialog(room ? 'createAnother' : 'create', { game:game??room?.game }); return; }
  if (action === 'create-private') { displayDialog(room ? 'createAnother' : 'create', { game:game??room?.game,listed:false }); return; }
  if (['join','rules','invite','resign','changeGame'].includes(action)) displayDialog(action, { game, code });
  if (action === 'confirm-new-room') {
    node.disabled=true;
    const result=await call('room:leave');
    node.disabled=false;
    if(!result.ok){showNotice(result.error);return;}
    room=null;
    const nextGame=node.dataset.game??'ludo';
    dialog.close();
    go('rooms');
    displayDialog('create',{game:nextGame});
  }
  if(action==='reset-preferences'){
    for(const key of ['lang','soundMuted','theme','accent','roomPanelHover','reduceMotion','sidebarMode','sidebarCollapsed'])localStorage.removeItem('saha:'+key);
    language='ar';if(soundMuted)sound.toggle();siteTheme='dark';siteAccent=siteAccents[0];roomPanelHover=false;reduceMotion=false;sidebarMode='none';sidebarCollapsed=false;
    updateTheme();updateRoomPanelMode();updateMotionPreference();updateSidebarMode();applyLanguage();render();profileUI.paintPreview();showNotice('settingsResetDone');return;
  }
  if(action==='shipStart'){const result=await call('ship:start',{});if(!result.ok)showNotice(result.error);}
  if (action === 'close') dialog.close();
  if (action === 'return') go('room');
  if (action === 'confirmResign') {
    node.disabled = true;
    const response = await call('match:resign');
    node.disabled = false;
    if (response.ok) dialog.close();
    else showNotice(response.error);
  }
  if(action==='library' && ['all',...Object.keys(libraryGroups)].includes(node.dataset.group)) {
    libraryFilter=node.dataset.group;
    render();
    $('.library-category[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  if(action==='library-reset'){libraryFilter='all';libraryQuery='';libraryAvailability='all';librarySort='featured';render();return;}
  if(action==='clear-room-filters'){roomQuery='';roomFilterGame='all';roomFilterState='all';render();}
  if(action==='copy-room-invite'){
    const url=new URL(location.origin);url.hash='room';url.searchParams.set('room',node.dataset.code);
    try{await navigator.clipboard.writeText(url.href);showNotice('copied');}catch{const field=document.createElement('textarea');field.value=url.href;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();const copied=document.execCommand('copy');field.remove();showNotice(copied?'copied':'copyFailed');}
  }
  if(action==='surprise') {
    const pool=selectLibraryGames({group:libraryFilter,query:libraryQuery,availability:libraryAvailability,sort:librarySort,enabled:dashboard.enabled,t}).filter(entry=>dashboard.enabled.includes(entry.id));
    if(pool.length) displayDialog('rules',{game:pool[Math.floor(Math.random()*pool.length)].id});
  }
  if(action==='shuffle-pick') {
    const pool=menuGames.filter(entry=>dashboard.enabled.includes(entry.id)&&entry.id!==quickPickGame?.id);
    if(pool.length){quickPickGame=pool[Math.floor(Math.random()*pool.length)];render();document.querySelector('[data-action="shuffle-pick"]')?.focus({preventScroll:true});}
  }
  if(action==='accountLogin'||action==='accountLogout'){void discordAction(node);return;}
  if (action === 'wordLetter' || action === 'wordNext') {void sendWord(action==='wordLetter'?'letter':'next',{letter:node.dataset.letter});return;}
  if (action === 'watch') displayDialog('join',{ code, watch:true });
  if (action === 'copy' || action === 'copyWatch') {
    const watching = action === 'copyWatch';
    try { await navigator.clipboard.writeText(inviteUrl(watching)); showNotice('copied'); }
    catch { $(watching ? '#watch-link' : '#invite-link').select(); showNotice(watching ? 'copyWatchFail' : 'copyFailed'); }
  }
  if (action === 'wild') { wildIndex = node.dataset.move; render(); $('.color-picker button')?.focus(); }
  if (action === 'cancelWild') { wildIndex = undefined; render(); }
  if (action === 'move') await playMove(node.dataset.move);
  if (action === 'square') await playSquare(node.dataset.square);
  const command = { ready:'room:ready', leave:'room:leave', start:'match:start', addBot:'room:bot', removeBot:'room:removeBot', rematch:'match:rematch', react:'room:reaction' }[action];
  if (command) {
    node.disabled = true;
    const response = await call(command,{ emoji:node.dataset.emoji, playerId:node.dataset.playerId, ...(action==='addBot'?{trial:true}: {}) });
    node.disabled = false;
    if (!response.ok) showNotice(response.error);
  }
});
document.addEventListener('input',event=>{
 if(event.target.id==='library-search'){
  libraryQuery=event.target.value;render();return;
 }
 if(event.target.id==='room-search'){
  roomQuery=event.target.value;const results=$('#room-results');if(results)results.innerHTML=roomList(Infinity,true);
 }
});
document.addEventListener('click',event=>{
 const filter=event.target.closest?.('[data-library-availability]');
 if(filter){libraryAvailability=filter.dataset.libraryAvailability;render();return;}
});
document.addEventListener('change',event=>{
 if(event.target.matches('[data-library-sort]')){librarySort=event.target.value;render();}
});
document.addEventListener('keydown',event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&route()==='games'){
  event.preventDefault();$('#library-search')?.focus();
 }
});
document.addEventListener('click',event=>{
 const trigger=event.target.closest?.('#room-game-filter');
 const option=event.target.closest?.('[data-room-game-option]');
 const menu=$('#room-game-options');
 if(option){
  roomFilterGame=option.dataset.roomGameOption;
  const triggerButton=$('#room-game-filter');
  triggerButton.querySelector('.room-game-current-name').textContent=roomFilterGame==='all'?t('roomsAllGames'):menuName(menuGames.find(entry=>entry.id===roomFilterGame),t);
  for(const item of menu.querySelectorAll('[data-room-game-option]')){
   const selected=item===option;
   item.setAttribute('aria-selected',String(selected));
   item.classList.toggle('selected',selected);
   item.querySelector('.room-game-option-check').textContent=selected?'✓':'';
  }
  menu.hidden=true;triggerButton.setAttribute('aria-expanded','false');
  const results=$('#room-results');if(results)results.innerHTML=roomList(Infinity,true);
  triggerButton.focus({preventScroll:true});
 }else if(trigger){
  const opening=trigger.getAttribute('aria-expanded')!=='true';
  trigger.setAttribute('aria-expanded',String(opening));menu.hidden=!opening;
  if(opening)menu.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});
 }else if(menu&&!event.target.closest?.('.room-game-select')){
  menu.hidden=true;$('#room-game-filter')?.setAttribute('aria-expanded','false');
 }
});
document.addEventListener('keydown',event=>{
 const option=event.target.closest?.('[data-room-game-option]');
 const trigger=event.target.closest?.('#room-game-filter');
 const menu=$('#room-game-options');
 if(!menu)return;
 if(trigger&&(event.key==='ArrowDown'||event.key==='ArrowUp')){
  event.preventDefault();menu.hidden=false;trigger.setAttribute('aria-expanded','true');
  menu.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});return;
 }
 if(event.key==='Escape'&&!menu.hidden&&(trigger||option)){
  event.preventDefault();menu.hidden=true;$('#room-game-filter')?.setAttribute('aria-expanded','false');$('#room-game-filter')?.focus({preventScroll:true});return;
 }
 if(!option)return;
 const options=[...menu.querySelectorAll('[data-room-game-option]')];
 let index=options.indexOf(option);
 if(event.key==='ArrowDown'||event.key==='ArrowUp'){
  event.preventDefault();index=(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;options[index].focus({preventScroll:true});
 }else if(event.key==='Home'||event.key==='End'){
  event.preventDefault();options[event.key==='Home'?0:options.length-1].focus({preventScroll:true});
 }
});
document.addEventListener('click',event=>{
 const filter=event.target.closest('[data-room-state]');if(filter){roomFilterState=filter.dataset.roomState;document.querySelectorAll('.room-state-filter').forEach(button=>button.setAttribute('aria-pressed',String(button===filter)));const results=$('#room-results');if(results)results.innerHTML=roomList(Infinity,true);}
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-rank-period]');if(!button)return;
 rankingPeriod=button.dataset.rankPeriod;
 if(['rankings','home'].includes(route()))render();
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['room-form','chat-form'].includes(form.id)) return;
  event.preventDefault();
  const submit = form.querySelector('[type=submit]');
  const values = Object.fromEntries(new FormData(form));
  submit.disabled = true;
  if (form.id === 'room-form') {
    const mode = form.dataset.mode;
    if(values.game==='replica-ar'&&values.roundLanguage==='en')values.game='replica-en';
    values.listed = values.listed === 'on';
    values.allowSpectators = values.allowSpectators === 'on';
    values.turnSeconds = Number(values.turnSeconds ?? 0);
    if(mode==='create')values.voiceEnabled=Boolean(values.voiceEnabled);
    values.botFill = Boolean(values.botFill);
    values.role = values.watch ? 'spectator' : 'player';
    const response = await call(mode === 'changeGame' ? 'room:game' : 'room:' + mode,values);
    submit.disabled = false;
    if (response.ok) {
      if (values.nickname && !discordSignedIn) player.name = values.nickname.trim();
      if (activeDialog?.type === mode && dialog.open) dialog.close();
      const url = new URL(location.href);
      url.searchParams.delete('room');
      url.searchParams.delete('role');
      history.replaceState(null, '', url);
      go('room');
    } else {
      const error = activeDialog?.type === mode && $('#room-form .form-error');
      if (error) {
        error.textContent = t(response.error);
        error.hidden = false;
      } else showNotice(response.error);
    }
  } else {
    const response = await call('chat:send', { text: values.message });
    submit.disabled = false;
    if (!response.ok) showNotice(response.error);
    else {
      const current = $('#chat-form input');
      if (current && current.value === values.message) current.value = '';
    }
  }
});

function beginChatEdit(article){
  if(!article?.matches('[data-own-message="true"]')||article.querySelector('.chat-edit-form'))return;
  const paragraph=article.querySelector('p');
  if(!paragraph)return;
  const form=document.createElement('form');
  form.className='chat-edit-form';
  form.dataset.chatEdit=article.dataset.messageId;
  form.innerHTML=`<textarea name="text" maxlength="300" required aria-label="${t('editMessage')}">${safe(paragraph.textContent)}</textarea><div><button type="submit" class="button primary">${icon('check')}<span>${t('saveEdit')}</span></button><button type="button" class="button secondary" data-chat-edit-cancel>${t('cancelEdit')}</button></div>`;
  paragraph.replaceWith(form);
  const input=form.querySelector('textarea');
  input.focus({preventScroll:true});
  input.setSelectionRange(input.value.length,input.value.length);
}
document.addEventListener('click',async event=>{
  const edit=event.target.closest?.('[data-chat-edit-open]');
  if(edit){beginChatEdit(edit.closest('article'));return;}
  const remove=event.target.closest?.('[data-chat-delete-open]');
  if(remove){
    const article=remove.closest('article');
    remove.disabled=true;
    const response=await call('chat:delete',{messageId:article?.dataset.messageId});
    if(!response.ok){remove.disabled=false;showNotice(response.error);}
    return;
  }
  if(event.target.closest?.('[data-chat-edit-cancel]'))render();
});
document.addEventListener('dblclick',event=>{
  const article=event.target.closest?.('#messages article[data-own-message="true"]');
  if(article){event.preventDefault();beginChatEdit(article);}
});
document.addEventListener('submit',async event=>{
  const form=event.target.closest?.('form[data-chat-edit]');
  if(!form)return;
  event.preventDefault();
  const submit=form.querySelector('[type="submit"]');
  const text=new FormData(form).get('text');
  submit.disabled=true;
  const response=await call('chat:edit',{messageId:form.dataset.chatEdit,text});
  if(!response.ok){submit.disabled=false;showNotice(response.error);return;}
  render();
});

function sendWord(type,payload={}){
  const word=room?.match?.wordRound;
  if(!word) return;
  return playMove({type,phase:word.phase,round:word.round,...payload});
}
document.addEventListener('submit',async event=>{
  const form=event.target.closest?.('form[data-word]');
  if(!form)return;
  event.preventDefault();
  const data=new FormData(form);
  const button=form.querySelector('button[type=submit]');
  button.disabled=true;
  try {
    await sendWord(form.dataset.word,form.dataset.word==='review' ? {flags:data.getAll('flag').map(Number)} : {values:Object.fromEntries(data)});
  } finally {button.disabled=false;}
});
document.addEventListener('submit',async event=>{const form=event.target.closest?.('[data-codenames-clue]');if(!form)return;event.preventDefault();const data=new FormData(form);await playMove({type:'clue',phase:room.match.match?.phase,word:data.get('word'),count:Number(data.get('count'))});});
document.addEventListener('click',async event=>{
  const confirm=event.target.closest?.('[data-party-code-confirm]');
  if(confirm){await playMove({type:'reveal',index:Number(confirm.dataset.partyCodeConfirm)});return;}
  const card=event.target.closest?.('[data-party-code]');
  if(card){await playMove({type:'suggest',index:Number(card.dataset.partyCode)});return;}
  if(event.target.closest?.('[data-party-code-pass]'))await playMove({type:'pass'});
});
document.addEventListener('click',event=>{
  const next=event.target.closest?.('[data-word-next]');
  if(!next)return;
  const form=next.closest('form[data-stepper]');
  const labels=[...form.querySelectorAll('[data-word-field]')];
  const current=labels.findIndex(label=>!label.hidden);
  const input=labels[current]?.querySelector('input');
  if(input&&!input.value.trim()){input.focus();return;}
  if(current<labels.length-1){labels[current].hidden=true;labels[current+1].hidden=false;labels[current+1].querySelector('input')?.focus();}
  else{next.hidden=true;form.querySelector('button[type=submit]').hidden=false;form.querySelector('button[type=submit]').focus();}
});

document.addEventListener('submit',async event=>{
  const orbit=event.target.closest?.('[data-orbit-form]');
  if(orbit){event.preventDefault();const command=event.submitter?.dataset.command;if(command)await playMove(JSON.parse(command));return;}
  const form=event.target.closest?.('[data-party-form]');
  if(!form)return;
  event.preventDefault();
  const type=form.dataset.partyForm;
  const field=event.submitter?.value??'';
  const value=form.querySelector('[name=answer]')?.value??
    (type==='draw'||type==='relayDraw'?drawingFor(form):type==='identify'?Number(field):field);
  await playMove({type,value});
});

let shipInterval;
function stopWalking(){clearInterval(shipInterval);shipInterval=undefined;}
function startWalking(dir){
  stopWalking();
  const step=()=>{
    if(!document.querySelector('.ship-pad')||document.querySelector('dialog[open]'))return stopWalking();
    void playMove({type:'step',value:dir});
  };
  step();shipInterval=setInterval(step,145);
}
document.addEventListener('pointerdown',e=>{
  const dir=e.target.closest('[data-ship-dir]')?.dataset.shipDir;
  if(dir){e.preventDefault();startWalking(dir);}
});
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,stopWalking);
window.addEventListener('blur',stopWalking);
const shipKeys={ArrowLeft:'left',KeyA:'left',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowRight:'right',KeyD:'right'};
document.addEventListener('keydown',e=>{
  if(!shipKeys[e.code]||!document.querySelector('.ship-pad')||e.target.closest('input,textarea,select,[contenteditable=true],dialog'))return;
  e.preventDefault();if(!e.repeat)startWalking(shipKeys[e.code]);
});
document.addEventListener('keyup',e=>{if(shipKeys[e.code])stopWalking();});
async function playMove(move) {
  if (!room?.match?.active || sendingMove) return;
  sendingMove = true;
  const response = await call('match:move',{ move, revision:room.match.revision, matchId:room.match.matchId });
  sendingMove = false;
  if (response.ok) { selected = undefined; promotion = []; wildIndex = undefined; }
  else if(move?.type!=='step'||response.error!=='badMove')showNotice(response.error);
}

async function playSquare(square) {
  if (!room?.match?.active || sendingMove) return;
  if (room.game === 'checkers') {
    const moves=room.match.legal;
    const move=selected===undefined ? null : selected + ':' + square;
    if(move && moves.includes(move)) {await playMove(move);return;}
    selected=moves.some(entry=>entry.startsWith(square+':')) && selected!==square ? square : undefined;
    render();
    return;
  }
  if (room.game !== 'chess') { await playMove(square); return; }
  const legal = room.match.legal;
  const targets = selected && legal.filter(move => move.startsWith(selected + square));
  if (targets?.length === 1) { await playMove(targets[0]); return; }
  if (targets?.length > 1) promotion = targets;
  else {
    selected = selected !== square && legal.some(move => move.startsWith(square)) ? square : undefined;
    promotion = [];
  }
  render();
}

let inboxItems=[];
let friendNotificationItems=[];
let friendNotificationKey='';
function paintInbox(){
 const el=$('#room-inbox');
 const rooms=inboxItems.filter(i=>i.expires>Date.now());
 const items=friendNotificationItems.map(i=>'<article><strong>'+t('friendRequest')+'</strong><p><bdi>'+safe(i.name)+'</bdi></p><button class="button primary" data-friend-notification="accept" data-peer="'+safe(i.id)+'">'+t('friendAccept')+'</button> <button class="button secondary" data-friend-notification="remove" data-peer="'+safe(i.id)+'">'+t('friendDecline')+'</button></article>').join('')+
  rooms.map(i=>'<article><strong>'+t('roomInvitation')+'</strong><p><bdi>'+safe(i.name)+'</bdi> · '+safe(i.room)+'</p><button class="button primary" data-reply="yes" data-key="'+safe(i.key)+'">'+t('friendAccept')+'</button> <button class="button secondary" data-reply="no" data-key="'+safe(i.key)+'">'+t('friendDecline')+'</button></article>').join('');
 el.innerHTML='<div class="inbox-heading"><strong>'+t('notifications')+'</strong><button type="button" class="inbox-close" aria-label="'+t('close')+'">×</button></div>'+(items||'<p class="inbox-empty">'+t('noNotifications')+'</p>');
 const count=$('#notification-count');
 if(count){count.textContent=num(friendNotificationItems.length+rooms.length);count.hidden=!(friendNotificationItems.length+rooms.length);}
}
socket.on('room:inbox',items=>{inboxItems=items;paintInbox();});
setInterval(()=>{if(inboxItems.some(i=>i.expires<=Date.now())){inboxItems=inboxItems.filter(i=>i.expires>Date.now());paintInbox();}},1000);
async function refreshFriendNotifications(){
 if(!discordSignedIn)return;
 try{
  const response=await fetch('/auth/discord/profile',{cache:'no-store'});
  if(!response.ok)return;
  const profile=await response.json();
  const next=(profile.friends||[]).filter(item=>item.relationship==='incoming');
  const key=next.map(item=>item.id).sort().join(',');
  if(key!==friendNotificationKey){friendNotificationKey=key;friendNotificationItems=next;paintInbox();}
 }catch{}
}
setInterval(refreshFriendNotifications,15000);
$('#notifications-button')?.addEventListener('click',()=>{const el=$('#room-inbox');if(el)el.hidden=!el.hidden;});
document.addEventListener('click',e=>{if(e.target.closest('.inbox-close'))$('#room-inbox')?.setAttribute('hidden','');});
document.addEventListener('click',async e=>{
 const friendNotice=e.target.closest('[data-friend-notification]');
 if(friendNotice&&!friendNotice.disabled){
  friendNotice.disabled=true;
  try{
   const response=await fetch('/auth/discord/friends',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:friendNotice.dataset.peer,action:friendNotice.dataset.friendNotification})});
   if(!response.ok)throw Error((await response.json()).error||'friendConflict');
   await refreshFriendNotifications();
  }catch(error){showNotice(error.message);friendNotice.disabled=false;}
  return;
 }
 const b=e.target.closest('[data-invite-to],[data-reply]');if(!b||b.disabled)return;
 b.disabled=true;
 const send=b.hasAttribute('data-invite-to'),accept=b.dataset.reply==='yes';
 const result=await call(send?'invite:send':'invite:reply',send?{to:b.dataset.inviteTo}:{key:b.dataset.key,accept});
 if(!result.ok){b.disabled=false;if(b.closest('#profile-dialog')){const status=b.parentElement.querySelector('[role=status]')??document.createElement('p');status.setAttribute('role','status');status.textContent=t(result.error);b.parentElement.append(status);}else showNotice(result.error);}
 else if(send)b.textContent=t('sentInvite');
 else if(accept){dialog.close();go('room');}
});
let inviteOpened = false;
socket.on('hello', data => {
  discordSignedIn=Boolean(data.discord);
  if(data.token) save('token',data.token);
  else localStorage.removeItem('saha:token');
  player = data.player;
  if(player)showCashBalance(player.coins??player.points??0);
  else $('#cash-balance').hidden=true;
  if(discordSignedIn)fetch('/auth/discord/shop',{cache:'no-store'}).then(response=>response.ok?response.json():null).then(market=>{if(market&&Number.isFinite(market.balance))showCashBalance(market.balance);}).catch(()=>{});
  room = data.room;
  if (room?.serverTime) clockOffset = room.serverTime - Date.now();
  if (room && !['account','friends','shop','plus','settings','reports','admin'].includes(route())) go('room');
  render();
  void refreshFriendNotifications();
  if (!inviteOpened && !room && inviteCode) {
    inviteOpened = true;
    displayDialog('join', { code: inviteCode, watch: inviteParams.get('role') === 'spectator' });
  }
});
function showReaction(reaction) {
  const target = [...document.querySelectorAll('[data-player]')].find(node => node.dataset.player === reaction.playerId) ?? $('.reaction-feed');
  if (!target) return;
  const bubble = document.createElement('span');
  bubble.className = 'reaction-bubble';
  bubble.textContent = reaction.emoji;
  if (target.classList.contains('reaction-feed')) bubble.textContent = reaction.name + ' ' + reaction.emoji;
  target.append(bubble);
  setTimeout(() => bubble.remove(),1550);
}

function launchShip(session){
    const panel=document.createElement('dialog');
    panel.className='saha-ship-player';
    const frame=document.createElement('iframe');
    frame.title=t('orbit')[0];
    frame.allow='autoplay; fullscreen';
    frame.dataset.host=String(player.id===room.host);
    frame.dataset.ship=room.shipKey;
    frame.dataset.name=room.members.find(p=>p.id===player.id)?.name??'Player';
    frame.dataset.capacity=String(session.size);
    frame.dataset.humans=String(session.members.length);
    frame.onload=()=>frame.focus();
    frame.src='/among-us/';
    const close=document.createElement('button');close.className='button secondary';
    close.textContent=language==='ar'?'العودة للغرفة':'Back to room';close.onclick=()=>panel.close();
    panel.append(frame,close);document.body.append(panel);
    panel.addEventListener('close',()=>{panel.remove();if(player.id===room?.host&&room.shipSession?.id===session.id)void call('ship:end',{session:session.id});},{once:true});panel.showModal();
}
socket.on('room', next => {
  if(next?.code!==room?.code||next?.game!=='orbit'||next?.role!=='player'||next.host!==room?.host)document.querySelector('.saha-ship-player')?.close();
  const previous = room;
  const before = previous?.match;
  const after = next?.match;
  const fresh = after && after.matchId !== before?.matchId;
  const changed = after && (fresh || after.revision !== before?.revision);
  if (next?.serverTime) clockOffset = next.serverTime - Date.now();
  if (next?.code !== room?.code || changed || !after?.active) {
    selected = undefined;
    promotion = [];
    wildIndex = undefined;
  }
  room = next;
  if(previous?.shipSession?.id!==next?.shipSession?.id){
    document.querySelector('.saha-ship-player')?.close();
    if(next?.role==='player'&&next.shipSession?.members.includes(player?.id))launchShip(next.shipSession);
  }
  if (!room && route() === 'room') go('rooms');
  else if (route() === 'room') {
    render();
    if (changed) {
      animateMatch($('.match-panel'),after,before);
      if (after.finished && !after.abandoned && after.winners?.length) {
        sound.play(room.role === 'spectator' || after.winners.includes(player?.id) ? 'win' : 'loss');
      } else if (fresh) {
        if (after.active) sound.play('turn');
      } else {
        const effect = after.effect?.type;
        sound.play(['draw2','draw4','wild','reverse','skip','trump'].includes(effect) ? 'special' : ['uno','unoPenalty'].includes(effect) ? effect :
          ['roll','draw','card','move','hop','tile','capture','home'].includes(effect) ? effect : 'card');
        if (after.active && (!before.active || after.turn !== before.turn)) setTimeout(() => sound.play('turn'),180);
      }
    }
    if (next?.reaction?.id && next.reaction.id !== previous?.reaction?.id && Date.now()+clockOffset-next.reaction.time < 2200) showReaction(next.reaction);
  }
});
socket.on('dashboard', next => {
  dashboard = next;
  if (route() !== 'room' && !['account','friends','shop','plus','settings','reports','admin'].includes(route())) render();
});
socket.on('connect', updateStatus);
socket.on('disconnect', updateStatus);
const adminUI=setupAdmin({route,t,safe,render,go,notify:showNotice,icon});
socket.on('account:blocked',reason=>{showNotice(reason==='networkBanned'?'networkBanned':'accountBanned');});
const reportsUI=setupReports({route,render,t,safe,signedIn:()=>discordSignedIn,prepareImage:imageForUpload});
const profileUI=setupProfileUI({t,safe,num,route,render,getSitePreferences:()=>({language,soundMuted,siteTheme,siteAccent,roomPanelHover,reduceMotion,sidebarMode}),signedIn:()=>discordSignedIn,recoveryEnabled:()=>recoveryEnabled,canInvite:id=>Boolean(room?.role==='player'&&(!room.match||room.match.finished)&&!room.members.some(member=>member.id===id)),setName:name=>{if(player)player.name=name;}});
let presenceTimer;
let idle=false;
function updatePresence(){
  clearTimeout(presenceTimer);
  const next=document.hidden;
  if(next!==idle){idle=next;if(socket.connected&&discordSignedIn)socket.emit('profile:idle',idle);}
  if(!next)presenceTimer=setTimeout(()=>{
    idle=true;
    if(socket.connected&&discordSignedIn)socket.emit('profile:idle',true);
  },300000);
}
for(const event of ['pointerdown','keydown','visibilitychange'])document.addEventListener(event,updatePresence);
socket.on('hello',()=>{
  if(discordSignedIn)socket.emit('profile:idle',idle||document.hidden);
  void profileUI.load();
  void reportsUI.load();
  void adminUI.access();
});
updatePresence();
setupBadgeDetails(t,safe,num);
document.addEventListener('saha:customize-badges',()=>document.querySelector('[data-edit-profile]')?.click());
createNavigation($('#nav'));
updateTheme();
applyLanguage();
updateRoomPanelMode();
render();
fetch('/auth/discord/status',{cache:'no-store'}).then(r=>r.json()).then(status=>{
  discordEnabled=status.enabled;
  discordSignedIn=status.signedIn;
  recoveryEnabled=Boolean(status.recoveryEnabled);
  if(route()==='settings')render();
}).catch(()=>{});
const authParams=new URL(location.href);
const authMessage=authParams.searchParams.get('discord');
if(['discordSuccess','discordFailed','discordCancelled','discordDisabled','accountBanned','networkBanned','importComplete','importWrongAccount','importConnectionsFailed'].includes(authMessage)) {
  authParams.searchParams.delete('discord');
  history.replaceState(null,'',authParams);
  showNotice(authMessage);
}
const recoveryMessage=authParams.searchParams.get('recovery');
if(['recoveryLoginSuccess','recoveryLoginInvalid','recoveryLoginBlocked'].includes(recoveryMessage)){
  authParams.searchParams.delete('recovery');
  history.replaceState(null,'',authParams);
  showNotice(recoveryMessage);
}

