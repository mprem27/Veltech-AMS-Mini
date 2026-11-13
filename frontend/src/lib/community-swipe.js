export function horizontalDestination(start,end,{left,right}={}){
 if(!start || !end)return null;
 const dx=end.x-start.x,dy=end.y-start.y;
 if(Math.abs(dx)<90 || Math.abs(dx)<Math.abs(dy)*1.8)return null;
 return dx<0?left || null:right || null;
}
