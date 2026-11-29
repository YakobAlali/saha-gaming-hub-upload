import {discordBadgeArt} from './badge-cdn.js';

const scales={variety:[1,2,3,4,5,7,9,12,15,18],tenure:[1,2,3,4,5,6,7,8,9,10],wins:[1,5,10,25,50,100,250],hours:[1,5,20,75,150,300,500,1000,2000,5000],
  gifter:[1,2,3,6,10,20],hunter:[1,3,5,10,25]};
const metals=['#a7bbc9','#95cfaa','#75dcdb','#8faeff','#baa1ff','#f6a7db','#ffd589'];
const plus=['bronze','silver','gold'];
const discordTierNames={
  hours:['Casual','Recreational','Dedicated','Committed','Serious','Devoted','Seasoned','Ironclad','Unshakeable','Eternal'],
  variety:['Sampler','Dabbler','Enthusiast','Ranger','Explorer','Adventurer','Voyager','Maverick','Polymath','Universalist'],
  tenure:['Seed','Sprout','Bud','Sapling','Blossom','Redwood','Sequoia','Bristlecone','Stromatolite','Primordial'],
  gifter:['Patron','Champion','Luminary','Icon','Hero','Legend'],
  wins:['First Win','Contender','Challenger','Veteran','Elite','Master','Legend'],
  hunter:['Scout','Spotter','Guardian','Sentinel','Protector']
};
const stepsFor=id=>scales[id]??(plus.includes(id)?[1,2,3]:[]);
const rankFamilies=new Set(['variety','wins','hours','tenure','gifter','hunter']);
const rankArtwork=(id,tier)=>{
  const discordCategory={variety:'game-variety',tenure:'account-age',hours:'game-time',gifter:'gifting'}[id];
  if(discordCategory){
    const artworkTier=tier;
    return discordBadgeArt[discordCategory]?.[Math.max(0,Math.min(discordBadgeArt[discordCategory].length-1,artworkTier))];
  }
  if(id==='wins')return '/badge-art/wins-cup-'+(Math.max(0,Math.min(6,tier))+1)+'.png';
  if(plus.includes(id))return discordBadgeArt.nitro?.[plus.indexOf(id)];
  if(!rankFamilies.has(id))return null;
  const stageCount=stepsFor(id).length;
  const artworkLevel=stageCount<2?1:Math.round(1+Math.max(0,Math.min(stageCount-1,tier))*11/(stageCount-1));
  return '/badge-art/ranks/'+id+'-'+artworkLevel+'.png';
};
const category=id=>plus.includes(id)?'badgeCategory_plus':id==='variety'||id==='wins'?'badgeCategory_games':id==='hours'?'badgeCategory_time':id==='tenure'?'badgeCategory_account':id==='gifter'?'badgeCategory_gifts':id==='hunter'?'badgeCategory_community':'badgeCategory_saha';
let activeBadgeCollection=[];
const badgeDetails=(id,value,t,safe,num,editable,selectedTier,collection=activeBadgeCollection)=>{
  const steps=stepsFor(id),progress=plus.includes(id)?plus.indexOf(id)+1:value??0;
  const earnedTier=steps.findLastIndex(n=>n<=progress);
  const tier=selectedTier===undefined?Math.max(0,earnedTier):Math.max(0,Math.min(steps.length-1,selectedTier));
  const next=steps[earnedTier+1],shownId=plus.includes(id)?plus[tier]:id;
  const name=discordTierNames[id]?.[tier]??(plus.includes(id)?t('sahaBadge_'+shownId):id==='variety'?(document.documentElement.lang==='ar'?'مستكشف الألعاب':'Game Explorer'):t('sahaBadge_'+id));
  const detail=value===undefined?'':id==='tenure'&&value===0?t('sahaBadgeNew'):num(value);
  const previewLocked=steps.length>0&&steps[tier]>progress;
  const summary=name+(previewLocked?' · '+(document.documentElement.lang==='ar'?'لم تُفتح بعد':'Locked preview'):(detail?' · '+detail:''))+(steps.length?' · '+t('badgeLevel')+' '+num(tier+1):'');
  const icon=mark(shownId,steps.length?(plus.includes(id)?['#df9b71','#d0e4fb','#ffd589'][tier]:metals[tier]):'var(--badge-rim)',tier,true);
  const varietyRule=id==='variety'?'<p class="badge-progress-rule">'+safe(document.documentElement.lang==='ar'?'تحتاج اللعبة الأولى إلى 10 انتصارات، والثانية إلى 15، ثم تزيد 5 انتصارات لكل لعبة جديدة.':'The first game needs 10 wins, the second 15, then each additional game needs 5 more wins.')+(next!==undefined?' '+safe(document.documentElement.lang==='ar'?'اللعبة التالية: '+num(10+5*progress)+' انتصارًا.':'Next game: '+num(10+5*progress)+' wins.'):'')+'</p>':'';
  const progressMarkup=steps.length?'<div class="badge-progress-heading"><strong>'+safe(next===undefined?t('badgeMax'):t('badgeNext')+' '+num(next))+'</strong>'+(next!==undefined?'<span>'+num(progress)+' / '+num(next)+'</span>':'')+'</div>'+varietyRule+(next!==undefined?'<progress max="'+next+'" value="'+progress+'"></progress>':'')+'<ol>'+steps.map((step,i)=>'<li class="'+(i<=earnedTier?'earned':'')+(i===tier?' selected':'')+'"><button type="button" data-badge-step="'+i+'" aria-label="'+safe(t('badgeLevel')+' '+num(i+1))+'">'+mark(plus.includes(id)?plus[i]:id,metals[i],i)+'<span>'+safe(discordTierNames[id]?.[i]??(plus.includes(id)?t('sahaBadge_'+plus[i]):num(step)))+'</span><small>'+num(step)+'</small></button></li>').join('')+'</ol>':'';
  const shown=collection.length?collection:[{id,value}];
  const picks=shown.map(entry=>{const entrySteps=stepsFor(entry.id),entryProgress=plus.includes(entry.id)?plus.indexOf(entry.id)+1:entry.value??0,entryTier=Math.max(0,entrySteps.findLastIndex(n=>n<=entryProgress));return '<button type="button" class="'+(entry.id===id?'selected':'')+'" data-badge-related="'+safe(entry.id)+'" aria-label="'+safe(t('sahaBadge_'+entry.id))+'">'+mark(entry.id,metals[entryTier]??metals[0],entryTier)+'</button>';}).join('');
  const related=['gifter','hunter','wins','hours','variety'].filter(other=>!shown.some(entry=>entry.id===other)).slice(0,4).map(other=>'<button type="button" data-badge-related="'+other+'" aria-label="'+safe(t('sahaBadge_'+other))+'">'+mark(other,metals[0])+'</button>').join('');
  return '<div class="badge-detail" data-badge-id="'+safe(id)+'" data-badge-value="'+safe(value??0)+'" data-badge-editable="'+Boolean(editable)+'"><aside class="badge-sidebar"><h3>'+safe(t('badgeSidebarTitle'))+'</h3><p>'+safe(t('badgeBrowse'))+'</p><div class="badge-picker">'+picks+'</div>'+(related?'<div class="badge-available"><strong>'+safe(t('badgeExplore'))+'</strong><div>'+related+'</div></div>':'')+(editable?'<button type="button" class="badge-customize-button" data-badge-customize>'+safe(t('badgeCustomize'))+'</button>':'')+'</aside><section class="badge-main"><button type="button" class="badge-dialog-close" data-badge-close aria-label="'+safe(t('close'))+'">×</button><header class="badge-showcase">'+icon+'<small>'+safe(t(category(id)))+'</small><h3>'+safe(name)+'</h3><p>'+safe(summary)+'</p><span class="badge-rarity">✦ '+safe(t('badgeTierLabel_'+(tier>=5?'mythic':tier>=3?'rare':'common')))+' · '+safe(t('badgeLevel'))+' '+num(tier+1)+'</span></header><div class="badge-milestones">'+(steps.length?'<h4>'+safe(t('badgeYourProgress'))+'</h4>':'')+progressMarkup+(steps.length?'<div class="badge-motivation"><p>'+safe(t(next===undefined?'badgeMaxCopy':'badgeProgressCopy'))+'</p><span>✦</span></div>':'')+'</div><div class="badge-dialog-footer"><button type="button" data-badge-close>'+safe(t('close'))+'</button></div></section></div>';
};

const artIds=['variety','og','owner','tenure','gifter','hunter','bronze','silver','gold','wins','hours','moderator','admin'];
const showcaseArt={owner:'saha-owner',og:'saha-og',hunter:'saha-hunter',moderator:'saha-staff',admin:'saha-admin',helper:'saha-helper',shopkeeper:'saha-shopkeeper'};
const heroFamilies={
  wins:Array.from({length:7},(_,i)=>'wins-cup-'+(i+1)),
  hours:Array.from({length:10},(_,i)=>'hours-hero-'+(i+1)),
  variety:Array.from({length:10},(_,i)=>'variety-hero-'+(i+1)),
  tenure:Array.from({length:10},(_,i)=>'tenure-hero-'+(i+1)),
  gifter:Array.from({length:6},(_,i)=>'gifter-hero-'+(i+1)),
  hunter:['hunter-hero-1','hunter-hero-2','hunter-hero-3','hunter-hero-4','saha-hunter'],
  bronze:['plus-hero-1','plus-hero-2','plus-hero-3'],
  silver:['plus-hero-1','plus-hero-2','plus-hero-3'],
  gold:['plus-hero-1','plus-hero-2','plus-hero-3']
};
const mark=(id,tone,tier=0,hero=false)=>{
  const art=id==='variety'?'hunter':id==='helper'?'moderator':id==='shopkeeper'?'gifter':id;
  const heroSet=heroFamilies[id];
  const rank=(hero||id==='hunter'||plus.includes(id))&&heroSet?.[tier]?'/badge-art/'+heroSet[tier]+'.png':showcaseArt[id]?'/badge-art/'+showcaseArt[id]+'.png':rankArtwork(id,tier);
  return '<span class="badge-art badge-art-'+id+' tier-'+tier+'" style="--gem:'+tone+
    '"><img src="'+(rank??('/badge-art/'+art+'.png'))+'" alt="" draggable="false" decoding="async"></span>';
};

export function badgeStrip(badges,{t,safe,num,editable=false}){
  if(!badges?.length)return '';
  return '<ul class="saha-badges" data-badge-collection="'+safe(JSON.stringify(badges))+'" aria-label="'+t('sahaBadges')+'">'+badges.map(({id,value})=>{
    if(!artIds.includes(id)&&!['helper','shopkeeper'].includes(id))return '';
    const detail=badgeDetails(id,value,t,safe,num,editable),steps=stepsFor(id),progress=plus.includes(id)?plus.indexOf(id)+1:value??0,tier=Math.max(0,steps.findLastIndex(n=>n<=progress));
    const name=id==='variety'?(document.documentElement.lang==='ar'?'مستكشف الألعاب':'Game Explorer'):t('sahaBadge_'+id),summary=name+(value===undefined?'':' · '+(id==='tenure'&&value===0?t('sahaBadgeNew'):num(value)))+(steps.length?' · '+t('badgeLevel')+' '+num(tier+1):''),icon=mark(id,steps.length?(plus.includes(id)?['#df9b71','#d0e4fb','#ffd589'][tier]:metals[tier]):'var(--badge-rim)',tier);
    return '<li class="saha-badge badge-'+id+'"><button type="button" data-badge-open data-badge-id="'+safe(id)+'" aria-label="'+safe(summary)+'">'+icon+
      '<span class="badge-hover" role="tooltip"><span class="badge-hover-art">'+mark(id,metals[tier]??metals[0],tier)+'</span><small>'+safe(t(category(id)))+'</small><strong>'+safe(name)+'</strong><span>'+safe(summary)+'</span></span></button><template>'+detail+'</template></li>';
  }).join('')+'</ul>';
}

export function setupBadgeDetails(t,safe,num){
  const placeTooltip=badge=>{
    const tooltip=badge?.querySelector('.badge-hover');
    if(!tooltip)return;
    requestAnimationFrame(()=>{
      const badgeRect=badge.getBoundingClientRect(),width=tooltip.getBoundingClientRect().width||230,pad=12;
      const center=badgeRect.left+badgeRect.width/2,maxLeft=Math.max(pad,window.innerWidth-width-pad);
      const baseLeft=center-width/2,left=Math.min(maxLeft,Math.max(pad,baseLeft));
      badge.style.setProperty('--badge-hover-shift',(left-baseLeft)+'px');
      badge.style.setProperty('--badge-hover-arrow',Math.min(width-22,Math.max(10,center-left-6))+'px');
    });
  };
  const activeBadge=()=>document.querySelector('.saha-badge:has(button:is(:hover,:focus-visible))');
  document.addEventListener('pointerover',event=>{
    const badge=event.target.closest?.('.saha-badge');
    if(badge&&!badge.contains(event.relatedTarget))placeTooltip(badge);
  });
  document.addEventListener('focusin',event=>placeTooltip(event.target.closest?.('.saha-badge')));
  window.addEventListener('resize',()=>placeTooltip(activeBadge()));
  const dialog=document.querySelector('#badge-dialog');
  const content=dialog.querySelector('.dialog-content');
  dialog.addEventListener('click',event=>{
    const related=event.target.closest?.('[data-badge-related]');
    if(related){
      const detail=content.querySelector('.badge-detail');
      const selected=activeBadgeCollection.find(entry=>entry.id===related.dataset.badgeRelated);
      content.innerHTML=badgeDetails(related.dataset.badgeRelated,selected?.value??0,t,safe,num,detail.dataset.badgeEditable==='true');
      content.scrollTop=0;
      return;
    }
    const item=event.target.closest?.('[data-badge-step]');
    if(event.target.closest?.('[data-badge-customize]')){dialog.close();document.dispatchEvent(new Event('saha:customize-badges'));return;}
    if(!item)return;
    event.preventDefault();
    const detail=content.querySelector('.badge-detail');
    if(!detail)return;
    const index=Number(item.dataset.badgeStep),id=detail.dataset.badgeId,value=Number(detail.dataset.badgeValue);
    content.innerHTML=badgeDetails(id,value,t,safe,num,detail.dataset.badgeEditable==='true',index);
    content.scrollTop=0;
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('[data-badge-open]');
    if(button){
      try{activeBadgeCollection=JSON.parse(button.closest('.saha-badges')?.dataset.badgeCollection??'[]');}catch{activeBadgeCollection=[];}
      dialog.querySelector('h2').textContent=t('sahaBadges');
      dialog.querySelector('button').textContent='×';
      const selected=activeBadgeCollection.find(entry=>entry.id===button.dataset.badgeId);
      content.innerHTML=badgeDetails(button.dataset.badgeId,selected?.value,t,safe,num,button.nextElementSibling.content.querySelector('.badge-detail')?.dataset.badgeEditable==='true');
      content.scrollTop=0;
      dialog.showModal();
    }
    if(event.target.closest?.('[data-badge-close]'))dialog.close();
  });
}
