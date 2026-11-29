const coverOrder=[
  'chess','color','ludo','tarneeb','connect','domino','tic','reversi',
  'gomoku','checkers','replica-ar','undercover','sketch','codenames','eights','hearts','spades'
];

export function gameCover(id){
  if(id==='orbit')return '<span class="game-cover orbit-cover" aria-hidden="true"><img src="/among-us-cover.jpg" alt="" loading="lazy"></span>';
  const cover=id==='replica-en'?'replica-ar':id;
  if(!coverOrder.includes(cover))return '';
  const uploaded=['chess','color','ludo','tarneeb','connect','domino','gomoku','checkers','codenames'];
  const source=uploaded.includes(cover)?'/covers/'+cover+'.png':'/cover-'+cover+'.webp';
  return '<span class="game-cover game-photo" aria-hidden="true" style="background-image:url('+source+');background-size:cover;background-position:center"></span>';
}
