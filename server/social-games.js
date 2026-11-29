import {randomInt} from 'node:crypto';

const topics=[
  [['البحر','Sea'],['المكتبة','Library'],['القطار','Train'],['المقهى','Café']],
  [['البومة','Owl'],['الأخطبوط','Octopus'],['الفيل','Elephant'],['الثعلب','Fox']],
  [['البيتزا','Pizza'],['الفشار','Popcorn'],['الفراولة','Strawberry'],['المثلجات','Ice cream']],
  [['المظلة','Umbrella'],['المغناطيس','Magnet'],['المصباح','Lantern'],['الساعة','Clock']]
];
const drawingWords=[['منارة','Lighthouse'],['سلحفاة','Turtle'],['بالون','Balloon'],['مرآة','Mirror'],
  ['بركان','Volcano'],['قارب','Boat'],['روبوت','Robot'],['قمر','Moon'],['مفتاح','Key'],['فراشة','Butterfly']];
const clean=value=>typeof value==='string'?value.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,100):'';
const normal=value=>clean(value).normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\s]+/g,'').replace(/[أإآ]/g,'ا');
const artValid=art=>Array.isArray(art)&&art.length>0&&art.length<=1120&&art.every(item=>{
  if(Number.isInteger(item))return item>=-1&&item<=4095;
  return item&&Number.isInteger(item.p)&&item.p>=0&&item.p<=4095&&typeof item.c==='string'&&/^#[0-9a-f]{6}$/i.test(item.c)&&Number.isInteger(item.w)&&item.w>=1&&item.w<=12;
})&&art.some(item=>Number.isInteger(item)?item>=0:item?.p>=0);

export function socialGames({shuffle,base,advance,finish,active,view}){
  const undercover={
    humanOnly:true,
    deadlineSeconds:(_state,configured)=>configured||45,
    timeoutMove:()=>({type:'timeout'}),
    start(players){
      const choices=shuffle([...topics[randomInt(topics.length)]]);
      return {...base(players),phase:'clue',choices,secret:randomInt(choices.length),spy:randomInt(players.length),clues:[],votes:[]};
    },
    move(state,id,input,{automated}={}){
      if(!active(state,id)||!input||typeof input!=='object')return null;
      const timed=automated&&input.type==='timeout';
      if(state.phase==='clue'){
        const clue=clean(input.value);
        if(!timed&&(input.type!=='clue'||!clue||state.choices[state.secret].some(word=>normal(clue).includes(normal(word)))))return null;
        state.clues.push({id,clue});
        if(state.clues.length===state.players.length){state.phase='vote';state.turn=(state.spy+1)%state.players.length;}
        else advance(state);
        return state;
      }
      if(state.phase==='vote'){
        const vote=state.players.indexOf(input.value);
        if(!timed&&(input.type!=='vote'||vote<0||vote===state.turn))return null;
        state.votes.push(timed?-1:vote);
        if(state.votes.length<state.players.length-1){
          do{advance(state);}while(state.turn===state.spy);
          return state;
        }
        const count=state.players.map((_,i)=>state.votes.filter(vote=>vote===i).length);
        if(count[state.spy]===0||count.some((n,i)=>i!==state.spy&&n>=count[state.spy]))return finish(state,[state.spy]);
        state.phase='identify';state.turn=state.spy;return state;
      }
      if(!timed&&(input.type!=='identify'||!Number.isInteger(input.value)||input.value<0||input.value>=state.choices.length))return null;
      return finish(state,input.value===state.secret?[state.spy]:state.players.flatMap((_,i)=>i===state.spy?[]:[i]));
    },
    view(state,id){
      const seat=state.players.indexOf(id);
      return view(state,id,{party:{kind:'undercover',phase:state.phase,clues:state.clues,isSpy:seat===state.spy,
        secret:state.finished||seat>=0&&seat!==state.spy?state.choices[state.secret]:null,
        options:seat===state.spy&&state.phase==='identify'&&!state.finished?state.choices:[],
        revealed:state.finished?state.players[state.spy]:null}});
    }
  };
  const sketch={
    humanOnly:true,
    deadlineSeconds:(state,configured)=>configured||(state.phase==='draw'||state.phase==='relayDraw'?90:45),
    timeoutMove:()=>({type:'timeout'}),
    start(players){return {...base(players),phase:'mode',drawer:0,scores:players.map(()=>0),
      pool:shuffle([...drawingWords]).slice(0,players.length),art:[],album:[]};},
    move(state,id,input,{automated}={}){
      if(!active(state,id)||!input||typeof input!=='object')return null;
      const timed=automated&&input.type==='timeout';
      if(state.phase==='mode'){
        if(!timed&&(input.type!=='mode'||!['draw','relayWrite'].includes(input.value)))return null;
        state.phase=timed?'draw':input.value;return state;
      }
      if(state.phase.startsWith('relay')){
        const drawing=state.phase==='relayDraw';
        const value=drawing?input.value:clean(input.value);
        if(!timed&&(input.type!==state.phase||!(drawing?artValid(value):value)))return null;
        const step={relayWrite:0,relayDraw:1,relayGuess:2}[state.phase];
        const chain=(state.turn-step+state.players.length)%state.players.length;
        state.album[chain]??={};
        state.album[chain][state.phase]=timed?(drawing?[]:''):value;
        advance(state);
        if(state.turn===0){
          if(step===2)return finish(state);
          state.phase=step===0?'relayDraw':'relayGuess';
        }
        return state;
      }
      if(state.phase==='draw'){
        if(!timed&&(input.type!=='draw'||!artValid(input.value)))return null;
        state.art=timed?[]:input.value;state.phase='guess';state.attempts=0;advance(state);return state;
      }
      const guess=clean(input.value);
      if(!timed&&(input.type!=='guess'||!guess))return null;
      const correct=!timed&&state.pool[state.drawer].some(word=>normal(word)===normal(guess));
      if(correct){state.scores[state.turn]+=2;state.scores[state.drawer]++;}
      if(correct||++state.attempts===state.players.length-1){
        state.album.push({relayWrite:state.pool[state.drawer],relayDraw:state.art});
        if(++state.drawer===state.players.length){
          const high=Math.max(...state.scores);
          return finish(state,state.scores.flatMap((n,i)=>n===high&&high>0?[i]:[]));
        }
        state.turn=state.drawer;state.art=[];state.phase='draw';
      }else advance(state);
      return state;
    },
    view(state,id){
      const seat=state.players.indexOf(id);
      const step=state.phase==='relayDraw'?1:2;
      const chain=(seat-step+state.players.length)%state.players.length;
      const previous=seat>=0?state.album[chain]:null;
      return view(state,id,{party:{kind:'sketch',phase:state.phase,
        prompt:state.phase==='draw'&&seat===state.drawer?state.pool[state.drawer]:state.phase==='relayDraw'&&previous?.relayWrite||null,
        art:state.phase==='guess'?state.art:state.phase==='relayGuess'?previous?.relayDraw??[]:[],
        scores:state.scores,album:state.finished?state.album:[]}});
    }
  };
  const codenames={
    humanOnly:true, deadlineSeconds:(_s,c)=>c||90, timeoutMove:()=>({type:'timeout'}),
    start(players){
      const words=[['قمر','Moon'],['مفتاح','Key'],['نهر','River'],['تاج','Crown'],['ثلج','Snow'],['نجم','Star'],['قلعة','Castle'],['بحر','Sea'],['عين','Eye'],['صندوق','Box'],['طائرة','Plane'],['ذهب','Gold'],['حديقة','Garden'],['صحراء','Desert'],['كتاب','Book'],['مطر','Rain'],['موسيقى','Music'],['جسر','Bridge'],['نار','Fire'],['وردة','Rose'],['قطار','Train'],['شمس','Sun'],['مسرح','Stage'],['طبيب','Doctor'],['مدينة','City']];
      const colors=shuffle([
        ...Array(8).fill('red'),
        ...Array(7).fill('blue'),
        ...Array(9).fill('neutral'),
        'assassin'
      ]);
      const board=shuffle(words).map((word,i)=>({word,team:colors[i],revealed:false}));
      const teams=players.map((_,i)=>i%2?'blue':'red');
      const captains={red:teams.indexOf('red'),blue:teams.indexOf('blue')};
      return {...base(players),kind:'codenames',phase:'clue',board,teams,turnTeam:'red',captains,clue:null,guessesRemaining:0,remaining:{red:8,blue:7},scores:{red:0,blue:0},winner:null};
    },
    move(state,id,input,{automated}={}){
      const seat=state.players.indexOf(id); if(seat<0||state.finished||!input||typeof input!=='object')return null;
      const team=state.teams[seat], captain=state.captains[state.turnTeam]===seat, timed=automated&&input.type==='timeout';
      if(state.phase==='clue'){
        if(!timed&&(!captain||team!==state.turnTeam||input.type!=='clue'||typeof input.word!=='string'||!input.word.trim()||!Number.isInteger(input.count)||input.count<0||input.count>9))return null;
        state.clue=timed?{word:'pass',count:0}: {word:input.word.trim().slice(0,32),count:input.count};
        state.guessesRemaining=timed?1:Math.min(9,state.clue.count+1);
        state.suggestions=[];
        state.phase='reveal'; return state;
      }
      if(state.phase==='reveal'){
        if(!timed&&(!state.clue||team!==state.turnTeam||captain||!['suggest','reveal','pass'].includes(input.type)))return null;
        if(!timed&&input.type==='pass'){state.turnTeam=state.turnTeam==='red'?'blue':'red';state.phase='clue';state.clue=null;state.guessesRemaining=0;return state;}
        if(!timed&&(!Number.isInteger(input.index)||!state.board[input.index]||state.board[input.index].revealed||state.guessesRemaining<=0))return null;
        if(!timed&&input.type==='suggest'){
          state.suggestions??=[];
          const previous=state.suggestions[seat];
          state.suggestions[seat]=previous===input.index?null:input.index;
          return state;
        }
        if(!timed&&state.suggestions?.[seat]!==input.index)return null;
        const card=state.board[timed?state.board.findIndex(c=>!c.revealed):input.index]; if(!card)return null; card.revealed=true;
        state.guessesRemaining=Math.max(0,state.guessesRemaining-1);
        if(card.team==='assassin'){state.winner=state.turnTeam==='red'?'blue':'red';state.scores[state.winner]+=1;return finish(state,state.players.flatMap((_,i)=>state.teams[i]===state.winner?[i]:[]));}
        if(card.team===state.turnTeam){state.remaining[state.turnTeam]--;state.scores[state.turnTeam]+=1;if(state.remaining[state.turnTeam]<=0)return finish(state,state.players.flatMap((_,i)=>state.teams[i]===state.turnTeam?[i]:[]));if(state.guessesRemaining>0)return state;}
        state.turnTeam=state.turnTeam==='red'?'blue':'red';state.phase='clue';state.clue=null;return state;
      }
      return null;
    },
    view(state,id){const seat=state.players.indexOf(id);const teams=state.teams??state.players.map((_,i)=>i%2?'blue':'red');const captains=state.captains??{red:0,blue:1};const captain=seat>=0&&captains[teams[seat]]===seat;const canAct=seat>=0&&!state.finished&&teams[seat]===state.turnTeam&&(state.phase==='clue'?captain:!captain);return view(state,id,{active:canAct,party:{kind:'codenames',phase:state.phase,suggestions:canAct&&state.phase==='reveal'?Object.fromEntries(state.players.flatMap((player,index)=>Number.isInteger(state.suggestions?.[index])?[[player,state.suggestions[index]]]:[])):{},board:(state.board??[]).map(({word,team,revealed})=>({word,revealed,team:captain||revealed?team:undefined})),team:teams[seat],captain:captains[teams[seat]]===seat,turnTeam:state.turnTeam??'red',clue:state.clue,guessesRemaining:state.guessesRemaining??0,remaining:state.remaining??{red:8,blue:7},scores:state.scores??{red:0,blue:0}}});}
  };
  return [['undercover',undercover],['codenames',codenames]];
}
