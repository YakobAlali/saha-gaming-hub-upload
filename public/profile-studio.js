import {avatarImage, cdn, uploadedPath} from './profile-image.js';
import {cosmeticLayer} from './cosmetics.js';
import {fonts, inks, styledName, validDisplayStyle} from './display-style.js';
import {frames, isThemeColor} from './profile-theme.js';

const palettes=[['#42b9ad','#ffd39b'],['#c465ff','#3275e8'],['#7756cb','#6ed19c'],['#f3b4a8','#df66da'],['#ff963d','#de52d6']];
export function openProfileStudio({profile,safe,t,save,upload,advanced}) {
  if(document.querySelector('.profile-studio')) return;
  const ar=document.documentElement.lang==='ar';
  const l=(en,arabic)=>ar?arabic:en;
  const labels={
    home:l('Main Profile','الملف الشخصي الرئيسي'),avatar:l('Avatar','الصورة الشخصية'),banner:l('Banner','البانر'),
    decoration:l('Avatar Decoration','زينة الصورة'),name:l('Display Name Style','نمط اسم العرض'),
    theme:l('Profile Theme','ألوان البطاقة'),effect:l('Profile Effect','تأثير البطاقة'),frame:l('Profile Frame','إطار البطاقة'),
    none:l('None','بدون'), fine:l('Fine','رفيع'),double:l('Double','مزدوج'),glow:l('Glow','مضيء'),
    starlight:l('Starlight','ضوء النجوم'),aurora:l('Aurora','الشفق'),shine:l('Shine','لمعان'),float:l('Float','طفو')
  };
  const dialog=document.createElement('dialog');
  dialog.className='profile-studio';dialog.setAttribute('aria-labelledby','studio-heading');
  document.body.append(dialog);
  let view='home',draft,file,url,busy=false;
  const release=()=>{if(url) URL.revokeObjectURL(url);url=null;file=null;};
  const leave=()=>dialog.close();
  window.addEventListener('hashchange',leave);
  dialog.addEventListener('close',()=>{window.removeEventListener('hashchange',leave);release();dialog.remove();document.querySelector('[data-edit-profile]')?.focus();},{once:true});
  const styleOf=p=>validDisplayStyle(p.displayStyle)?p.displayStyle:{
    font:({serif:'editorial',arcade:'pixel'})[p.nameStyle]||'classic',ink:p.nameStyle==='gradient'?'gradient':'solid',first:'#ececf0',second:'#b8a6ff'
  };
  const themeOf=p=>({top:isThemeColor(p.themeTop)?p.themeTop:'#454a76',bottom:isThemeColor(p.themeBottom)?p.themeBottom:'#242631'});
  const inventory=type=>(profile.cosmeticItems||[]).filter(item=>item.type===type);
  const selected=type=>inventory(type).find(item=>item.id===(view===type?draft:profile.cosmeticSelection?.[type]));
  const icon=name=>'<img class="studio-icon" alt="" src="/icons/'+name+'.svg">';
  const title=key=>labels[key]??key;
  const itemTitle=item=>safe(item.name[ar?'ar':'en']||item.name.en);
  const picture=()=>view==='avatar'&&url?'<img alt="" src="'+url+'">':avatarImage(profile.images?.avatar||profile.avatar,safe);
  function portrait(showDecoration=true) {
    const item=showDecoration&&selected('decoration');
    return '<span class="studio-portrait"><span class="studio-face">'+(picture()||safe(Array.from(profile.name||'?')[0]))+'</span>'+(item?cosmeticLayer('decoration',item.style):'')+'</span>';
  }
  function banner(){
    const src=view==='banner'&&url?url:profile.bannerStyle==='upload'?uploadedPath(profile.images?.banner):profile.bannerStyle==='image'?cdn(profile.banner):'';
    return '<span class="studio-cover cover-'+(['image','upload','dusk','ocean','grove','pattern','solid'].includes(profile.bannerStyle)?profile.bannerStyle:'solid')+'" style="--banner-color:'+(isThemeColor(profile.bannerColor)?profile.bannerColor:'#3b3448')+'">'+(src?'<img alt="" src="'+safe(src)+'">':'')+'</span>';
  }
  function card() {
    const colors=view==='theme'?draft:themeOf(profile);
    const effect=view==='effect'?draft:profile.cardEffect||'none';
    const frame=view==='frame'?draft:profile.frame||'none';
    return '<article class="studio-card card-fx-'+effect+' card-edge-'+frame+'" style="--top:'+colors.top+';--bottom:'+colors.bottom+'">'+banner()+'<div class="studio-card-body">'+portrait()+'<strong>'+styledName(profile.name,view==='name'?draft:styleOf(profile),safe)+'</strong><small dir="auto">'+safe(profile.username?'@'+profile.username:profile.status||'')+'</small><p>'+safe(profile.status||'')+'</p><p class=studio-bio>'+safe(profile.bio||'')+'</p>'+(profile.siteJoinedAt?'<h4>'+l('Member Since','عضو منذ')+'</h4><time>'+safe(new Date(profile.siteJoinedAt).toLocaleDateString(document.documentElement.lang,{dateStyle:'medium'}))+'</time>':'')+'</div></article>';
  }
  function tile(key,html,extra=''){
    return '<button type="button" class="studio-tile '+extra+'" data-view="'+key+'" aria-label="'+title(key)+'" title="'+title(key)+'">'+html+'</button>';
  }
  const pair=html=>'<div class="studio-pair">'+html+'</div>';
  function menu() {
    const colors=themeOf(profile);
    const item=selected('decoration');
    const miniature=kind=>'<span class="studio-mini mini-'+kind+' '+(kind==='frame'?'card-edge-'+(profile.frame||'none'):'card-fx-'+(profile.cardEffect||'none'))+'"><i></i><b></b><em></em>'+(profile[kind==='frame'?'frame':'cardEffect']&&profile[kind==='frame'?'frame':'cardEffect']!=='none'?'':'<span>+</span>')+'</span>';
    return '<header><h2 id="studio-heading">'+labels.home+'</h2><button data-action="close" aria-label="'+t('close')+'">'+icon('chevrons-right')+'</button></header><main class="studio-menu">'+
      pair(tile('avatar',portrait(false))+tile('decoration',item?'<span class="studio-decoration-art">'+cosmeticLayer('decoration',item.style)+'</span>':icon('sparkles')))+
      '<section><h3>'+labels.name+'</h3>'+tile('name',styledName(profile.name,styleOf(profile),safe),'studio-name-tile')+'</section>'+
      '<section><h3>'+l('Theme & Banner','الألوان والبانر')+'</h3>'+pair('<div class="studio-gradient-tile" style="--top:'+colors.top+';--bottom:'+colors.bottom+'">'+['top','bottom'].map(side=>'<button data-view="theme" data-swatch="'+side+'" style="background:'+colors[side]+'" aria-label="'+t(side==='top'?'profileTopColor':'profileBottomColor')+'"></button>').join('')+'</div>'+tile('banner',banner()))+'</section>'+
      '<section><h3>'+l('Profile Effect & Frame','تأثير البطاقة وإطارها')+'</h3>'+pair(tile('effect',miniature('effect'))+tile('frame',miniature('frame')))+'</section>'+
      '<button class="studio-more" data-action="advanced">'+l('Edit profile details','تعديل تفاصيل الحساب')+'</button></main>';
  }
  const group=(heading,html)=>'<section><h3>'+heading+'</h3>'+html+'</section>';
  function option(value,html,active,kind='choice',caption=value){
    return '<button class="studio-option" data-'+kind+'="'+safe(value)+'" aria-label="'+safe(caption)+'" title="'+safe(caption)+'" aria-pressed="'+(value===active)+'">'+html+'</button>';
  }
  function swatch(key,value,text){return '<label class="studio-swatch" title="'+text+'"><input type="color" data-color="'+key+'" value="'+value+'" aria-label="'+text+'"></label>';}
  function options(){
    if(view==='name'){
      return group(l('Choose Font','اختر الخط'),'<div class="studio-fonts">'+Object.keys(fonts).map(font=>option(font,styledName('Gg',{...draft,font,ink:'solid',first:'#dddde1'},safe),draft.font,'font')).join('')+'</div>')+
        group(l('Choose Effect','اختر التأثير'),'<div class="studio-fonts">'+inks.map(ink=>option(ink,styledName(ink[0].toUpperCase()+ink.slice(1),{...draft,ink,font:'classic'},safe),draft.ink,'ink')).join('')+'</div>')+
        group(l('Choose Color','اختر اللون'),'<div class="studio-palette">'+swatch('first',draft.first,l('First color','اللون الأول'))+swatch('second',draft.second,l('Second color','اللون الثاني'))+palettes.map(([a,b],i)=>'<button aria-label="'+l('Color pair ','تدرج ')+(i+1)+'" data-palette="'+i+'" style="background:linear-gradient(100deg,'+a+','+b+')"></button>').join('')+'</div>');
    }
    if(view==='theme')return '<div class="studio-theme-edit" style="--top:'+draft.top+';--bottom:'+draft.bottom+'">'+swatch('top',draft.top,t('profileTopColor'))+swatch('bottom',draft.bottom,t('profileBottomColor'))+'</div>';
    if(view==='avatar'||view==='banner'){
      const picker=(accept,iconName,title)=>'<label class="studio-media-picker">'+icon(iconName)+'<strong>'+title+'</strong><input type="file" accept="'+accept+'"></label>';
      return '<div class="studio-media-pair">'+picker('image/jpeg,image/png,image/webp','image-plus',l('Upload image','رفع صورة'))+picker('image/gif','film',l('Choose GIF','اختيار GIF'))+'</div>';
    }
    if(view==='decoration')return group(l('Your Decorations','زيناتك'),'<div class="studio-choices">'+option('',icon('ban')+labels.none,draft,'choice',labels.none)+'<a href="#shop">'+icon('store')+t('shop')+'</a>'+inventory(view).map(item=>option(item.id,'<span class="studio-decoration-art">'+cosmeticLayer(view,item.style)+'</span>',draft,'choice',item.name[ar?'ar':'en']||item.name.en)).join('')+'</div>');
    const effects=['none','shine','float'];
    const choices=(view==='frame'?frames:effects).map(key=>option(key,(key==='none'?icon('ban'):'<span class="studio-mini card-'+(view==='frame'?'edge-':'fx-')+key+'"><i></i><b></b><em></em></span>')+title(key),draft,'choice',title(key))).join('');
    const premium=view==='effect'?['starlight','aurora'].map(key=>profile.sahaPlus?.active?
      option(key,'<span class="studio-mini card-fx-'+key+'"><i></i><b></b><em></em></span>'+title(key)+'<small>SAHA PLUS</small>',draft,'choice',title(key)):
      '<a class="studio-option studio-plus-locked" href="#plus" aria-label="'+title(key)+' · SAHA PLUS"><span class="studio-mini card-fx-'+key+'"><i></i><b></b><em></em></span>'+title(key)+'<small>🔒 SAHA PLUS</small></a>').join(''):'';
    return group(view==='frame'?l('Your Frames','إطاراتك'):l('Your Effects','تأثيراتك'),'<div class="studio-choices">'+choices+premium+'</div>');
  }
  function preview(){
    if(view==='decoration')return '<div class="studio-decoration-preview"><div>'+portrait()+'</div><aside>'+[68,55,43,32].map(size=>'<span style="font-size:'+size+'px">'+portrait()+'</span>').join('')+'</aside></div><h3>'+ (selected(view)?itemTitle(selected(view)):labels.none)+'</h3>';
    return card()+(view==='name'?'<div class="studio-message">'+portrait()+'<div>'+styledName(profile.name,draft,safe)+'<small>'+l('Message preview','معاينة رسالة')+'</small></div></div>':'');
  }
  function badges(){
    const all=profile.badgeCollection||[];
    const ids=[...new Set([...(profile.badgeOrder||[]),...all.map(b=>b.id)])].filter(id=>all.some(b=>b.id===id));
    return '<section><h3>'+l('Customize your badges','تخصيص البادجات')+'</h3><div class="studio-choices">'+ids.map(id=>{
      const art=({variety:'hunter',helper:'moderator',shopkeeper:'gifter'})[id]||id;
      const name=id==='variety'?l('Game Explorer','مستكشف الألعاب'):t('sahaBadge_'+id);
      return '<button draggable="true" class="studio-option" data-badge="'+safe(id)+'" aria-pressed="'+!(profile.hiddenBadges||[]).includes(id)+'" title="'+safe(name)+'"><img width="36" alt="'+safe(name)+'" src="/badge-art/'+safe(art)+'.png"></button>';
    }).join('')+'</div><p role="alert"></p></section>';
  }
  async function saveBadges(patch){
    if(busy)return;busy=true;
    try{profile=await save(patch);paint()}catch(error){dialog.querySelector('[role=alert]').textContent=t(error.message)}finally{busy=false}
  }
  let dragged;
  dialog.addEventListener('dragstart',e=>{dragged=e.target.closest('[data-badge]')?.dataset.badge});
  dialog.addEventListener('dragover',e=>{if(dragged)e.preventDefault()});
  dialog.addEventListener('drop',e=>{
    const target=e.target.closest('[data-badge]')?.dataset.badge;
    if(!dragged||!target||target===dragged)return;
    e.preventDefault();
    const order=[...dialog.querySelectorAll('[data-badge]')].map(el=>el.dataset.badge).filter(id=>id!==dragged);
    order.splice(order.indexOf(target),0,dragged);dragged=null;void saveBadges({badgeOrder:order});
  });
  dialog.addEventListener('dragend',()=>{dragged=null});
  dialog.addEventListener('click',e=>{
    const id=e.target.closest('[data-badge]')?.dataset.badge;if(!id)return;
    const hidden=new Set(profile.hiddenBadges||[]);if(hidden.has(id))hidden.delete(id);else hidden.add(id);
    void saveBadges({hiddenBadges:[...hidden]});
  });
  function paint(){
    dialog.classList.toggle('studio-drawer',view==='home');
    dialog.innerHTML=view==='home'?'<aside class=studio-navigation>'+menu()+'</aside><div class=studio-stage>'+card()+'</div>':'<header><h2 id="studio-heading">'+title(view)+'</h2><button data-action="back" aria-label="'+t('close')+'">'+icon('x')+'</button></header><main class="studio-split"><div class="studio-options">'+options()+'</div><div class="studio-preview">'+preview()+'</div></main><footer><span role="alert"></span><button data-action="'+(view==='name'?'random':'back')+'">'+(view==='name'?l('Surprise Me','اختيار عشوائي'):l('Cancel','إلغاء'))+'</button><button class="studio-apply" data-action="apply">'+l('Apply','تطبيق')+'</button></footer>';
    if(view==='home')dialog.querySelector('.studio-menu').insertAdjacentHTML('beforeend',badges());
    const apply=dialog.querySelector('[data-action=apply]');
    if(apply)apply.disabled=!changed();
  }
  function original(){
    if(view==='name')return styleOf(profile);
    if(view==='theme')return themeOf(profile);
    if(view==='decoration')return profile.cosmeticSelection?.decoration||'';
    if(view==='effect')return profile.cardEffect||'none';
    return profile.frame||'none';
  }
  function changed(){return view==='avatar'||view==='banner'?!!file:JSON.stringify(draft)!==JSON.stringify(original());}
  function go(next){
    release();view=next;draft=original();paint();
    dialog.querySelector('header button')?.focus({preventScroll:true});
    dialog.querySelector('main')?.scrollTo(0,0);
  }
  function refreshOptions(target){
    const box=dialog.querySelector('.studio-options'),scroll=box.scrollTop;
    box.innerHTML=options();box.scrollTop=scroll;
    if(target)box.querySelector(target)?.focus({preventScroll:true});
    updatePreview();
  }
  function updatePreview(){
    dialog.querySelector('.studio-preview').innerHTML=preview();
    dialog.querySelector('[data-action=apply]').disabled=!changed();
  }
  dialog.addEventListener('input',event=>{
    const input=event.target;
    if(input.dataset.color){
      draft[input.dataset.color]=input.value;
      if(view==='theme')input.closest('.studio-theme-edit').style.setProperty('--'+input.dataset.color,input.value);
      updatePreview();
    }
    if(input.type==='file'){release();file=input.files[0];if(file)url=URL.createObjectURL(file);updatePreview();}
  });
  dialog.addEventListener('cancel',event=>{if(busy||view!=='home'){event.preventDefault();if(!busy)go('home');}});
  dialog.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button||busy)return;
    const {view:next,action,font,ink,palette,choice,swatch:side}=button.dataset;
    if(next){go(next);if(side){const picker=dialog.querySelector('[data-color="'+side+'"]');picker.focus();picker.click();}return;}
    if(action==='close')return leave();
    if(action==='back')return go('home');
    if(action==='advanced'){leave();advanced();return;}
    if(action==='apply'){
      busy=true;dialog.querySelector('main').inert=true;button.disabled=true;
      try{
        if(view==='avatar'||view==='banner')profile=await upload(view,file);
        else {
          const patch=view==='name'?{displayStyle:draft,nameStyle:'default'}:view==='theme'?{customTheme:true,themeTop:draft.top,themeBottom:draft.bottom}:view==='decoration'?{cosmeticSelection:{decoration:draft}}:view==='frame'?{frame:draft}:{cardEffect:draft};
          profile=await save(patch);
        }
        if(dialog.open)go('home');
      }catch(error){dialog.querySelector('[role=alert]').textContent=t(error.message);button.disabled=false;}
      finally{busy=false;dialog.querySelector('main').inert=false;}
      return;
    }
    if(action==='random'){
      const pick=list=>list[Math.floor(Math.random()*list.length)];
      const [first,second]=pick(palettes);draft={font:pick(Object.keys(fonts)),ink:pick(inks),first,second};
    }else if(font)draft.font=font;
    else if(ink)draft.ink=ink;
    else if(palette!==undefined)[draft.first,draft.second]=palettes[Number(palette)];
    else if(choice!==undefined)draft=choice;
    else return;
    const focusKey=Object.keys(button.dataset)[0];
    refreshOptions('[data-'+focusKey+'="'+CSS.escape(button.dataset[focusKey])+'"]');
  });
  paint();dialog.showModal();
}
