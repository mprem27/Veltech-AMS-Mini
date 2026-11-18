import {OVERLAY_DEFAULTS,OVERLAY_FONTS,OVERLAY_STYLES,OVERLAY_LIMITS,isOverlayColor} from './social-overlay.mjs';
export const MAX_STICKERS=8;
const keys=['id','text','textX','textY','textSize','textFont','textStyle','textColor','textAlign','textWidth'];
// One contract for the editor, API, persisted documents and published renderer.
export function checkedStickers(value=[]) {
 if(!Array.isArray(value)||value.length>MAX_STICKERS)throw new TypeError('Add up to eight text or emoji stickers.');
 const ids=new Set();let total=0;
 return value.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(key=>!keys.includes(key))||typeof row.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(row.id)||ids.has(row.id))throw new TypeError('Invalid sticker.');
  ids.add(row.id);
  if(typeof row.text!=='string'||!row.text.trim()||row.text.length>120||(total+=row.text.length)>600)throw new TypeError('Use up to 120 characters per sticker and 600 in total.');
  const result={id:row.id,text:row.text.trim()};
  for(const key of keys.slice(2))result[key]=OVERLAY_DEFAULTS[key];
  for(const key of ['textX','textY','textSize','textWidth'])if(row[key]!==undefined){const {min,max}=OVERLAY_LIMITS[key];if(typeof row[key]!=='number'||!Number.isFinite(row[key])||row[key]<min||row[key]>max)throw new TypeError('Invalid sticker position or size.');result[key]=row[key];}
  for(const [key,allowed] of [['textFont',OVERLAY_FONTS],['textStyle',OVERLAY_STYLES],['textAlign',['left','center','right']]])if(row[key]!==undefined){if(!allowed.includes(row[key]))throw new TypeError('Invalid sticker style.');result[key]=row[key];}
  if(row.textColor!==undefined){if(!isOverlayColor(row.textColor))throw new TypeError('Invalid sticker color.');result.textColor=row.textColor;}
  return result;
 });
}
export function visibleStickers(value){return (Array.isArray(value)?value:[]).slice(0,MAX_STICKERS).flatMap(row=>{try{return checkedStickers([row]);}catch{return [];}});}
export function stickerMove(row,dx,dy){return {...row,textX:Math.max(0,Math.min(1,row.textX+dx)),textY:Math.max(0,Math.min(1,row.textY+dy))};}
