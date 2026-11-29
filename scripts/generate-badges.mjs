import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const out=new URL('../public/badge-art/atelier/',import.meta.url);
await mkdir(out,{recursive:true});
const families={
  variety:{symbol:'<path d="M50 25 59 42 78 45 64 59 67 78 50 69 33 78 36 59 22 45 41 42Z"/>',colors:['#79a8e6','#63c9ba','#86c7e9','#9b9aff','#c58de9','#e29bc6','#f4c86b']},
  wins:{symbol:'<path d="M35 28h30v17c0 14-7 22-15 26-8-4-15-12-15-26Z"/><path d="M35 33H25v9c0 9 6 13 14 13M65 33h10v9c0 9-6 13-14 13M43 72h14M38 78h24"/>',colors:['#b3c5db','#8bc8b4','#75cdd9','#8daef5','#bd97e5','#ec9dc0','#f4cb79']},
  hours:{symbol:'<path d="M38 25h24M38 75h24M40 27c0 14 10 14 10 23S40 59 40 73M60 27c0 14-10 14-10 23s10 9 10 23"/><path d="M42 32h16M42 68h16"/>',colors:['#9bc4d3','#78c7c5','#78d7e8','#89b7fa','#aa9aea','#d5a0e6','#f1d086']},
  tenure:{symbol:'<path d="M50 24 70 34v21c0 12-9 20-20 25-11-5-20-13-20-25V34Z"/><path d="m39 52 8 8 16-18"/>',colors:['#b8c6db','#8ed1b5','#83d5db','#98b9fb','#b99af2','#e6abd7','#f4d08d']},
  gifter:{symbol:'<rect x="27" y="44" width="46" height="31" rx="3"/><path d="M24 38h52v9H24zM50 38v37M50 38c-20-3-21-18-12-18 7 0 12 13 12 18Zm0 0c20-3 21-18 12-18-7 0-12 13-12 18Z"/>',colors:['#c9a7b2','#e3a2bf','#f0a0c2','#e7a2df','#c8a4f0','#efa6d7','#f5d390']},
  hunter:{symbol:'<path d="M50 25 68 32v20c0 12-8 21-18 27-10-6-18-15-18-27V32Z"/><path d="M42 48h16M45 42l-4-6M55 42l4-6M44 52v8l6 5 6-5v-8M40 56l-6 3M60 56l6 3"/>',colors:['#9abcb6','#87ccb6','#79d9bd','#82d8d9','#9eb6ee','#c5a4ef','#f2d184']}
};
const singles={
  og:{symbol:'<path d="M25 43 35 58 50 34 65 58 75 43 70 72H30Z"/><circle cx="50" cy="28" r="5"/>',color:'#eabf72'},
  owner:{symbol:'<path d="m21 39 12 12 17-25 17 25 12-12-8 35H29Z"/><path d="M36 63h28"/>',color:'#f2b6dd'},
  bronze:{symbol:'<path d="M50 20 70 31v25L50 78 30 56V31Z"/><path d="m50 32 12 19-12 15-12-15Z"/>',color:'#d99a72'},
  silver:{symbol:'<path d="M50 20 70 31v25L50 78 30 56V31Z"/><path d="m50 32 12 19-12 15-12-15Z"/>',color:'#c8d7e6'},
  gold:{symbol:'<path d="M50 20 70 31v25L50 78 30 56V31Z"/><path d="m50 32 12 19-12 15-12-15Z"/>',color:'#f5c565'},
  moderator:{symbol:'<path d="M50 21 70 31v22c0 12-9 20-20 26-11-6-20-14-20-26V31Z"/><path d="m39 51 8 8 15-17"/>',color:'#8fb6ee'},
  admin:{symbol:'<path d="M50 23 61 42 76 39 68 72H32l-8-33 15 3Z"/><path d="M36 65h28"/>',color:'#d6a0ea'}
};
const hexToRgb=h=>h.match(/[a-f\d]{2}/gi).map(n=>parseInt(n,16));
const mix=(a,b,t)=>'#'+hexToRgb(a).map((n,i)=>Math.round(n*(1-t)+hexToRgb(b)[i]*t).toString(16).padStart(2,'0')).join('');
const svg=(id,tier,total,color,symbol)=>{
  const light=mix(color,'#ffffff',.55),dark=mix(color,'#090e1b',.7),step=Math.min(6,tier);
  const frames=[
    '<circle cx="50" cy="50" r="31"/>',
    '<path d="M50 10 79 30v40L50 90 21 70V30Z"/>',
    '<path d="M50 8 65 19 82 18 81 35 92 50 81 65 82 82 65 81 50 92 35 81 18 82 19 65 8 50 19 35 18 18 35 19Z"/>',
    '<path d="M50 7 86 32 72 86H28L14 32Z"/>',
    '<path d="M50 7 63 23 84 16 77 39 94 50 77 61 84 84 63 77 50 93 37 77 16 84 23 61 6 50 23 39 16 16 37 23Z"/>',
    '<path d="M50 5 61 19 75 11 79 29 92 33 83 50 92 67 79 71 75 89 61 81 50 95 39 81 25 89 21 71 8 67 17 50 8 33 21 29 25 11 39 19Z"/>',
    '<path d="M50 4 59 18 73 8 76 25 93 20 84 39 97 50 84 61 93 80 76 75 73 92 59 82 50 96 41 82 27 92 24 75 7 80 16 61 3 50 16 39 7 20 24 25 27 8 41 18Z"/>'
  ];
  const motifs={
    variety:'<path d="m23 47-14-8 6 20 11 3m51-15 14-8-6 20-11 3"/>',
    wins:'<path d="M24 34 9 28l8 19 9 5m50-18 15-6-8 19-9 5"/>',
    hours:'<path d="M29 22 20 9m51 13 9-13M28 78 17 91m55-13 11 13"/>',
    tenure:'<path d="M19 27 10 20m71 7 9-7M19 73l-9 7m71-7 9 7"/>',
    gifter:'<path d="m26 31-13-9 4 18m57-9 13-9-4 18"/>',
    hunter:'<path d="m29 25-12-14 2 23m52-9 12-14-2 23"/>',
    og:'<path d="m24 39-12-16 2 29m62-13 12-16-2 29"/>',
    owner:'<path d="M20 35 9 17l3 32m68-14 11-18-3 32"/>',
    bronze:'<path d="m24 53-12-8 7 22m57-14 12-8-7 22"/>',
    silver:'<path d="m24 53-12-8 7 22m57-14 12-8-7 22"/>',
    gold:'<path d="m24 53-12-8 7 22m57-14 12-8-7 22"/>',
    moderator:'<path d="m20 41-10-13 3 28m67-15 10-13-3 28"/>',
    admin:'<path d="m20 41-10-13 3 28m67-15 10-13-3 28"/>'
  };
  const flourish=step>=2?motifs[id]??'':'';
  const stars=step>=3?`<path d="M50 2v9M4 50h9M96 50h-9M50 98v-9" stroke-width="2"/>`:'';
  const wings=step>=4?'<path d="M24 39 4 28l8 22-8 13 21-3M76 39l20-11-8 22 8 13-21-3"/>':'';
  const crown=step>=5?'<path d="m33 20 6-12 11 9 11-9 6 12-6 7H39Z" fill="url(#metal)"/>':'';
  const gems=step>=6?'<path d="m14 48 7-6 7 6-7 8Zm58 0 7-6 7 6-7 8Z" fill="url(#metal)"/>':'';
  const core=id==='wins'?'<path d="M50 22 71 37v25L50 79 29 62V37Z"/>':id==='hours'?'<circle cx="50" cy="50" r="24"/>':id==='gifter'?'<rect x="26" y="27" width="48" height="48" rx="8"/>':id==='hunter'?'<path d="M50 22 72 34v27L50 78 28 61V34Z"/>':id==='tenure'?'<path d="M50 20 73 34v32L50 80 27 66V34Z"/>':id==='variety'?'<path d="M50 19 78 50 50 81 22 50Z"/>':'<circle cx="50" cy="50" r="26"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="${id} tier ${tier+1}"><defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".48" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/></linearGradient><radialGradient id="core"><stop stop-color="${mix(color,'#ffffff',.18)}"/><stop offset="1" stop-color="#111827"/></radialGradient></defs><g fill="none" stroke="url(#metal)" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">${flourish}${stars}${wings}<g fill="#0d1420" stroke-width="4">${frames[step]}</g><g fill="url(#core)" stroke-width="2">${core}</g>${crown}${gems}<g stroke="${light}" stroke-width="2.5">${symbol}</g></g></svg>`;
};
for(const [id,{symbol,colors}] of Object.entries(families))for(let tier=0;tier<colors.length;tier++)await writeFile(new URL(`${id}-${tier+1}.svg`,out),svg(id,tier,colors.length,colors[tier],symbol));
for(const [id,{symbol,color}] of Object.entries(singles))await writeFile(new URL(`${id}.svg`,out),svg(id,id==='gold'?6:id==='silver'?3:id==='bronze'?0:5,7,color,symbol));
console.log(`Generated ${Object.values(families).reduce((n,f)=>n+f.colors.length,0)+Object.keys(singles).length} badge assets in ${out.pathname}`);
