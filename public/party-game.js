import {matchClock,resultActions} from './games/match-chrome.js';
const sketches=new WeakMap();
const language=()=>globalThis.document?.documentElement.lang==='ar'?0:1;
const word=value=>Array.isArray(value)?value[language()]:value??'';

export function drawingFor(form){return sketches.get(form.querySelector('canvas'))??[];}

function paint(canvas,points){
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.lineCap='round';ctx.lineJoin='round';
  let previous=null;
  let stroke={c:'#243158',w:4};
  for(const item of points){
    if(item&&typeof item==='object'){stroke={c:item.c,w:item.w};continue;}
    const point=item;
    if(point===-1){previous=null;continue;}
    ctx.strokeStyle=stroke.c;ctx.fillStyle=stroke.c;ctx.lineWidth=stroke.w;
    const x=(point%64)/63*canvas.width,y=Math.floor(point/64)/63*canvas.height;
    ctx.beginPath();
    if(previous){ctx.moveTo(...previous);ctx.lineTo(x,y);ctx.stroke();}
    else{ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();}
    previous=[x,y];
  }
}
export function syncPartyCanvas(root){
  for(const canvas of root.querySelectorAll('canvas[data-party-art]')){
    if(sketches.has(canvas))continue;
    const points=JSON.parse(canvas.dataset.partyArt);
    sketches.set(canvas,points);
    paint(canvas,points);
    if(!canvas.hasAttribute('data-party-draw'))continue;
    let color='#243158',width=4;
    const write=event=>{
      const box=canvas.getBoundingClientRect();
      const clamp=v=>Math.round(Math.max(0,Math.min(1,v))*63);
      const point=clamp((event.clientY-box.top)/box.height)*64+clamp((event.clientX-box.left)/box.width);
      const last=points.at(-1);const lastPoint=last&&typeof last==='object'?last.p:last;
      if(points.length<1118&&lastPoint!==point){points.push({p:point,c:color,w:width});paint(canvas,points);}
    };
    canvas.addEventListener('pointerdown',event=>{
      if(event.button!==0&&event.pointerType!=='touch')return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      const last=points.at(-1);const lastPoint=last&&typeof last==='object'?last.p:last;
      if(points.length<1118&&lastPoint!==-1&&points.length)points.push(-1);
      write(event);
    });
    canvas.addEventListener('pointermove',event=>{if(canvas.hasPointerCapture(event.pointerId)){event.preventDefault();write(event);}});
    canvas.addEventListener('pointerup',event=>{if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);});
    canvas.parentElement.querySelector('[data-party-clear]')?.addEventListener('click',()=>{points.length=0;paint(canvas,points);});
    canvas.parentElement.querySelectorAll('[data-party-color]').forEach(button=>button.addEventListener('click',()=>{color=button.dataset.partyColor;}));
    canvas.parentElement.querySelector('[data-party-size]')?.addEventListener('input',event=>{width=Number(event.target.value)||4;});
  }
}
export function renderParty(room,{t,safe,viewerId}){
  const match=room.match,{party}=match;
  if(party.kind==='codenames'){
    const teamLabel=team=>team==='red'?t('codenamesRed'):t('codenamesBlue');
    const members=(team, captainOnly)=>room.members.filter((member,index)=>{
      const memberTeam=index%2?'blue':'red';
      const isCaptain=(team==='red'?index===0:index===1);
      return memberTeam===team && (captainOnly?isCaptain:!isCaptain);
    });
    const zone=(team,captainOnly)=>{
      const list=members(team,captainOnly);
      const title=captainOnly?t('codenamesSpymasters'):t('codenamesOperatives');
      const people=list.length?list.map(member=>'<span class="code-seat"><i class="avatar">'+(member.bot?'AI':safe(member.name?.[0]??'?'))+'</i><bdi>'+safe(member.name)+'</bdi></span>').join(''):'<span class="code-empty">'+t('emptySeat')+'</span>';
      return '<section class="code-zone '+(team==='red'?'code-red':'code-blue')+(captainOnly?' code-spy':' code-agents')+'"><h3>'+safe(title)+'</h3><div class="code-seats">'+people+'</div></section>';
    };
    const board=party.board.map((card,index)=>{
      const tone=card.revealed||party.captain?' code-'+card.team:'';
      const canGuess=match.active&&party.phase==='reveal'&&!card.revealed&&party.guessesRemaining>0;
      const selected=canGuess&&party.suggestions?.[viewerId]===index;
      const names=canGuess?room.members.filter(member=>party.suggestions?.[member.id]===index).map(member=>safe(member.name)).join(' · '):'';
      const label=language()===0?'أكد التخمين':'Confirm guess';
      const confirm=selected?'<button type="button" class="code-confirm" data-party-code-confirm="'+index+'" aria-label="'+label+'" title="'+label+'">✓</button>':'';
      const action=canGuess?'<button type="button" class="code-card-button" aria-pressed="'+selected+'" data-party-code="'+index+'">'+safe(word(card.word))+'</button>':'<span>'+safe(word(card.word))+'</span>';
      return '<li class="code-card'+tone+(names?' code-suggested':'')+'">'+action
        +(names?'<div class="code-suggestions">'+names+'</div>':'')+confirm+'</li>';
    }).join('');
    const clueLabel=language()===0?'اكتب التلميح':'Enter clue';
    const countLabel=language()===0?'العدد':'Count';
    const form=match.active&&party.phase==='clue'&&party.captain&&party.turnTeam===party.team
      ? '<form class="party-form codenames-clue" data-codenames-clue>'
        +'<input name="word" maxlength="32" dir="auto" placeholder="'+clueLabel+'" aria-label="'+clueLabel+'" required>'
        +'<input name="count" type="number" min="0" max="9" placeholder="'+countLabel+'" aria-label="'+countLabel+'" required>'
        +'<button class="button primary">'+t('partySend')+'</button></form>'
      : '';
    const revealActions=match.active&&party.phase==='reveal'&&!party.captain&&party.turnTeam===party.team?'<div class="codenames-actions"><span class="pill">'+safe(String(party.guessesRemaining??0))+' '+(language()===0?'تخمينات متبقية':'guesses left')+'</span><button class="button secondary" data-party-code-pass="1">'+(language()===0?'تمرير الدور':'Pass turn')+'</button></div>':'';
    return '<section class="panel match-panel party-match codenames-match'+(party.captain?' spy-view':'')+'"><div class="codenames-top"><strong>👁 '+t('spectators')+'</strong><span class="pill">'+safe(teamLabel(party.turnTeam))+'</span><span class="pill">'+(language()===0?'الأحمر':'Red')+' '+(party.scores?.red??0)+' · '+(language()===0?'الأزرق':'Blue')+' '+(party.scores?.blue??0)+'</span></div><div class="codenames-layout"><div class="code-column">'+zone('blue',false)+zone('blue',true)+'</div><main><div class="panel-heading"><h2>'+safe(t(room.game)[0])+'</h2><span class="pill">'+safe(teamLabel(party.turnTeam))+'</span></div><p class="party-prompt">'+(party.clue?safe(party.clue.word)+' · '+party.clue.count:t('codenamesWaiting'))+'</p><ol class="codenames-board">'+board+'</ol>'+form+revealActions+resultActions(room,viewerId,t)+'</main><div class="code-column">'+zone('red',false)+zone('red',true)+'</div></div></section>';
  }
  const name=id=>safe(room.members.find(m=>m.id===id)?.name??'');
  const canvas=(points,editable=false)=>'<canvas width="448" height="250" data-party-art="'+safe(JSON.stringify(points))+'"'+(editable?' data-party-draw':'')+'></canvas>';
  const text='<input name="answer" required maxlength="100" dir="auto" aria-label="'+t('party_'+party.phase)+'">';
  const button=(label,value='')=>'<button class="button '+(value?'secondary':'primary')+'" type="submit" value="'+safe(value)+'">'+safe(label)+'</button>';
  const choices=party.phase==='mode'?button(t('partyDrawMode'),'draw')+button(t('partyRelayMode'),'relayWrite'):
    party.phase==='vote'?room.members.filter(m=>m.id!==viewerId).map(m=>button(m.name,m.id)).join(''):
    party.phase==='identify'?party.options.map((entry,i)=>button(word(entry),String(i))).join(''):'';
  const drawing=['draw','relayDraw'].includes(party.phase);
  const colors=['#243158','#ef476f','#f7b801','#06d6a0','#118ab2','#ffffff'];
  const palette=drawing?'<div class="party-palette" role="group" aria-label="'+(language()===0?'ألوان الرسم':'Drawing colors')+'">'+colors.map(color=>'<button type="button" data-party-color="'+color+'" style="--party-color:'+color+'" aria-label="'+color+'"></button>').join('')+'<label><span class="voice-sr-only">'+(language()===0?'حجم القلم':'Brush size')+'</span><input type="range" min="1" max="12" value="4" data-party-size></label></div>':'';
  const input=drawing?palette+canvas([],true)+'<button class="button secondary" type="button" data-party-clear>'+t('partyClear')+'</button>':
    text;
  const form=match.active?'<form class="party-form" data-party-form="'+party.phase+'">'+(choices||input+button(t('partySend')))+'</form>':'';
  const current=room.members.find(m=>m.id===match.turn)?.name;
  const result=match.winners.length?match.winners.map(name).join(' · '):t('partyDone');
  const album=(party.album??[]).map(entry=>'<figure>'+canvas(entry.relayDraw??[])+'<figcaption>'+safe(word(entry.relayWrite))+
    (entry.relayGuess?' · '+safe(entry.relayGuess):'')+'</figcaption></figure>').join('');
  const clock=matchClock(match,t);
  return '<section class="panel match-panel party-match"><div class="panel-heading"><h2>'+safe(t(room.game)[0])+
    '</h2><span class="pill">'+(match.finished?result:t('party_'+party.phase)+' · '+safe(current))+'</span></div>'+clock+
    (party.isSpy&&!match.finished?'<p>'+t('partySpy')+'</p>':'')+
    (party.secret||party.prompt?'<strong class="party-prompt">'+safe(word(party.secret??party.prompt))+'</strong>':'')+
    (party.clues?.length?'<ul class="party-clues">'+party.clues.map(row=>'<li><bdi>'+name(row.id)+'</bdi> '+safe(row.clue)+'</li>').join('')+'</ul>':'')+
    (party.art?.length?canvas(party.art):'')+form+(album?'<div class="party-gallery">'+album+'</div>':'')+
    resultActions(room,viewerId,t)+'</section>';
}
