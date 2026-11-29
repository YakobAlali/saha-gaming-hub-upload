import {catalog} from './catalog.js';
import {gameCover} from './game-cover.js';

export const menuGames=catalog.filter(game=>!['replica-en','orbit'].includes(game.id));
export const menuName=(game,t)=>game.id.startsWith('replica-')?t('replicaCoverTitle'):t(game.id)[0];
export const libraryGroups={strategy:['chess','connect','tic','reversi','gomoku','checkers'],cards:['color','tarneeb','eights','hearts','spades'],party:['undercover','codenames'],board:['ludo','domino'],words:['replica-ar']};

const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const groupFor=game=>Object.keys(libraryGroups).find(group=>libraryGroups[group].includes(game.id))??'strategy';
const searchText=(game,t)=>[game.id,...t(game.id),menuName(game,t),t('filter_'+groupFor(game))].join(' ').toLocaleLowerCase();

export function filterGames(libraryFilter) {
  return menuGames.filter(game=>libraryFilter==='all'||libraryGroups[libraryFilter]?.includes(game.id));
}

// Keep the compact card used by the home screen; the arcade library has its own layout.
export function gameCard(game,{t,num,icon,enabled}) {
  const [,category,description]=t(game.id);
  return `<button class="game-card" type="button" data-action="rules" data-game="${game.id}">
    ${gameCover(game.id)}<div class="card-copy"><small>${escapeHtml(category)}</small><h3>${escapeHtml(menuName(game,t))}</h3><p>${escapeHtml(description)}</p>
    <div class="card-meta">${icon('users-round')} ${num(game.min)}${game.max!==game.min?'–'+num(game.max):''}<span>${t(enabled.includes(game.id)?'playable':'planned')}</span></div></div></button>`;
}

export function selectLibraryGames({group='all',query='',availability='all',sort='featured',enabled=[],t}){
  const needle=query.trim().toLocaleLowerCase();
  const games=filterGames(group).filter(game=>(availability!=='available'||enabled.includes(game.id))&&(!needle||searchText(game,t).includes(needle)));
  if(sort==='name')games.sort((a,b)=>menuName(a,t).localeCompare(menuName(b,t)));
  else if(sort==='players')games.sort((a,b)=>b.max-a.max||a.min-b.min);
  else games.sort((a,b)=>Number(enabled.includes(b.id))-Number(enabled.includes(a.id)));
  return games;
}

function libraryCard(game,{t,num,icon,enabled,index}){
  const [,category,description]=t(game.id);
  const playable=enabled.includes(game.id);
  const search=escapeHtml(searchText(game,t));
  const title=escapeHtml(menuName(game,t));
  return `<article class="game-card library-game-card" data-library-card data-group="${groupFor(game)}" data-available="${playable}" data-search="${search}" style="--card-index:${index}">
    <button class="library-game-open" type="button" data-action="rules" data-game="${game.id}" aria-label="${t('libraryOpenRules')} ${title}">
      <span class="library-game-art">${gameCover(game.id)}<span class="library-art-wash"></span><span class="library-game-category">${escapeHtml(category)}</span><span class="library-game-status ${playable?'is-live':'is-planned'}"><i></i>${t(playable?'playable':'planned')}</span></span>
      <span class="library-game-copy"><span class="library-game-title"><strong>${title}</strong><span aria-hidden="true">↗</span></span><span class="library-game-description">${escapeHtml(description)}</span><span class="library-game-meta">${icon('users-round')}<span>${num(game.min)}${game.max!==game.min?'–'+num(game.max):''} ${t('roomPlayerSuffix')}</span><b>${playable?t('libraryInstantPlay'):t('libraryComingSoon')}</b></span></span>
    </button>
    <div class="library-game-actions">${playable?`<button class="button primary" type="button" data-action="create" data-game="${game.id}">${icon('plus')}<span>${t('createWithGame')}</span></button>`:`<span class="library-planned-note">${icon('clock-3')}<span>${t('libraryComingSoon')}</span></span>`}<button class="library-rules-button" type="button" data-action="rules" data-game="${game.id}" aria-label="${t('rules')}: ${title}" title="${t('rules')}">${icon('book-open')}</button></div>
  </article>`;
}

export function renderLibrary(libraryFilter,{t,num,icon,enabled,button,query='',availability='all',sort='featured'}) {
  const all=selectLibraryGames({group:libraryFilter,query,availability:'all',sort:'featured',enabled,t});
  const listed=selectLibraryGames({group:libraryFilter,query,availability,sort,enabled,t});
  const availableCount=menuGames.filter(game=>enabled.includes(game.id)).length;
  const groups=['all',...Object.keys(libraryGroups)].map(group=>{
    const count=group==='all'?menuGames.length:libraryGroups[group].length;
    return `<button type="button" data-action="library" data-group="${group}" aria-pressed="${libraryFilter===group}" class="library-category"><span>${t('filter_'+group)}</span><small>${num(count)}</small></button>`;
  }).join('');
  const spotlight=all.find(game=>enabled.includes(game.id))??all[0]??menuGames.find(game=>enabled.includes(game.id))??menuGames[0];
  const spotlightText=t(spotlight.id);
  const cards=listed.length?listed.map((game,index)=>libraryCard(game,{t,num,icon,enabled,index})).join(''):`<div class="library-empty">${icon('scan-search')}<strong>${t('libraryNoResults')}</strong><p>${t('libraryTryAdjust')}</p><button type="button" class="button secondary" data-action="library-reset">${t('libraryReset')}</button></div>`;
  return `<section class="library-masthead"><div class="library-masthead-copy"><span class="library-kicker"><i></i> SAHA / ARCADE SYSTEM</span><h1>${t('games')}</h1><p>${t('libraryIntro')}</p></div><div class="library-signal-grid"><div><small>${t('libraryTotal')}</small><strong>${num(menuGames.length)}</strong><span>${t('libraryGamesUnit')}</span></div><div><small>${t('libraryReady')}</small><strong>${num(availableCount)}</strong><span>${t('libraryPlayableUnit')}</span></div><div class="library-online-signal"><i></i><span>${t('connected')}</span></div></div></section>
  <section class="library-spotlight"><div class="library-spotlight-copy"><span class="library-spotlight-label"><i>${icon('sparkles')}</i>${t('librarySpotlight')}</span><h2>${escapeHtml(menuName(spotlight,t))}</h2><p>${escapeHtml(spotlightText[2])}</p><div class="library-spotlight-meta"><span>${icon('users-round')}${num(spotlight.min)}${spotlight.max!==spotlight.min?'–'+num(spotlight.max):''} ${t('roomPlayerSuffix')}</span><span class="${enabled.includes(spotlight.id)?'ready':''}"><i></i>${t(enabled.includes(spotlight.id)?'playable':'planned')}</span></div><div class="library-spotlight-actions">${enabled.includes(spotlight.id)?button('createWithGame','create','primary','plus',`data-game="${spotlight.id}"`):''}<button class="button secondary" type="button" data-action="rules" data-game="${spotlight.id}">${icon('book-open')}<span>${t('rules')}</span></button>${button('surpriseGame','surprise','secondary','shuffle', '')}</div></div><div class="library-spotlight-art">${gameCover(spotlight.id)}<span class="library-spotlight-grid"></span><span class="library-spotlight-index">SAHA · ${String(menuGames.indexOf(spotlight)+1).padStart(2,'0')}</span></div></section>
  <section class="library-discovery"><div class="library-search-wrap">${icon('search')}<input id="library-search" type="search" value="${escapeHtml(query)}" placeholder="${t('librarySearch')}" aria-label="${t('librarySearch')}"><kbd>⌘ K</kbd></div><div class="library-availability" role="group" aria-label="${t('libraryAvailability')}"><button type="button" data-library-availability="all" aria-pressed="${availability==='all'}">${t('libraryAll')}</button><button type="button" data-library-availability="available" aria-pressed="${availability==='available'}">${t('libraryReady')} <b>${num(availableCount)}</b></button></div></section>
  <nav class="library-category-rail" aria-label="${t('libraryCategories')}">${groups}</nav>
  <div class="library-results-head"><div><span class="library-results-pulse"></span><strong>${num(listed.length)}</strong><span>${t(listed.length===1?'libraryResultSingular':'libraryResultPlural')}</span><small>${libraryFilter==='all'?t('filter_all'):t('filter_'+libraryFilter)}</small></div><label><span>${t('librarySort')}</span><select data-library-sort aria-label="${t('librarySort')}"><option value="featured"${sort==='featured'?' selected':''}>${t('librarySortFeatured')}</option><option value="name"${sort==='name'?' selected':''}>${t('librarySortName')}</option><option value="players"${sort==='players'?' selected':''}>${t('librarySortPlayers')}</option></select></label></div>
  <div class="games-grid library-grid">${cards}</div>`;
}
