import {collectionFiles,shopColors} from './shop-collection.js';
export {shopColors};
const animationAssets={};
export const cosmetics=[];

const attachedDecorations=[
  ['1795808423169','شبح لطيف','Friendly Ghost',18],['1795808378330','ثلج أزرق','Blue Snow',16],
  ['1795808353128','دوامة سماوية','Sky Swirl',20],['1795808271156','قرون جليدية','Ice Horns',22],
  ['1795808264060','جنيات وردية','Pink Fairies',24],['1795808250261','أنياب حمراء','Red Fangs',21],
  ['1795808157675','حلقة الجمر','Ember Halo',26],['1795808137354','قبعة ساحرة','Witch Hat',23],
  ['1795808114441','فرشاة وردية','Rose Brush',19],['1795808080839','تاج بنفسجي','Violet Crown',28],
  ['1795808060931','حلقة ضبابية','Mist Ring',15],['1795808098320','سلك شوكي','Starwire',26]
];
for(const [key,ar,en,price] of attachedDecorations){
  cosmetics.push({id:'user-gif-'+key,type:'decoration',style:'user-gif-'+key,price,name:{ar,en},asset:'/cosmetics/user-gifs/discord_fake_avatar_decorations_'+key+'.gif'});
}

for(const [index,[filename,category]] of collectionFiles.entries()){
  const id='collection-'+filename.slice(0,-4);
  const number=String(index+1).padStart(3,'0');
  const [ar,en]=shopColors[category];
  cosmetics.push({id,style:id,type:'decoration',category,price:20,
    name:{ar:ar+' · '+number,en:en+' · '+number},asset:'/cosmetics/collection/'+filename});
}

export function cosmeticLayer(type,style){
  const item=cosmetics.find(entry=>entry.type===type&&entry.style===style);
  if(!item)return '';
  if(item.asset)return '<span class="cosmetic-layer cosmetic-'+type+' cosmetic-user-gif" aria-hidden="true"><img alt="" decoding="async" src="'+item.asset+'"></span>';
  const assets=animationAssets[style];
  if(assets){
    return '<span class="cosmetic-layer cosmetic-'+type+' cosmetic-'+style+' cosmetic-illustrated" aria-hidden="true">'+assets.map(asset=>{
      const path='/cosmetics/noto/'+asset;
      return '<picture><source media="(prefers-reduced-motion: reduce)" srcset="'+path+'.svg">'+
        '<img alt="" decoding="async" src="'+path+'.webp"></picture>';
    }).join('')+'</span>';
  }
  return '<span class="cosmetic-layer cosmetic-'+type+' cosmetic-'+style+'" aria-hidden="true">'+
    '<i></i><i></i><i></i><i></i><i></i></span>';
}
