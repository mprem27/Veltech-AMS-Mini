const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
export const normalizedTransform=value=>({mediaScale:clamp(Number.isFinite(value.mediaScale)?value.mediaScale:1,1,4),mediaX:clamp(Number.isFinite(value.mediaX)?value.mediaX:0,-1,1),mediaY:clamp(Number.isFinite(value.mediaY)?value.mediaY:0,-1,1)});
export function transformFromGesture(start,initial,current,box){
 const value=normalizedTransform(start);if(!box.width||!box.height||!initial.length||!current.length)return value;
 const midpoint=points=>points.length>1?{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}:points[0];
 const distance=points=>points.length>1?Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y):0;
 const before=midpoint(initial),after=midpoint(current),span=distance(initial),ratio=initial.length>1&&current.length>1&&span>2?distance(current)/span:1,scale=clamp(value.mediaScale*ratio,1,4),effectiveRatio=scale/value.mediaScale;
 const startX=(before.x-box.left)/box.width-.5,startY=(before.y-box.top)/box.height-.5;
 const x=(after.x-box.left)/box.width-.5-(startX-(value.mediaScale-1)*value.mediaX/2)*effectiveRatio;
 const y=(after.y-box.top)/box.height-.5-(startY-(value.mediaScale-1)*value.mediaY/2)*effectiveRatio;
 return {mediaScale:scale,mediaX:scale<=1?0:clamp(x*2/(scale-1),-1,1),mediaY:scale<=1?0:clamp(y*2/(scale-1),-1,1)};
}
