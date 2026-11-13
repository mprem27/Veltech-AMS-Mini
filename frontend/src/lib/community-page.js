export function appendCommunityPage(previous,incoming){
 const seen=new Set(previous.map(row=>`${row.kind}:${row.item?.id || row.item?._id}`));
 return [...previous,...incoming.filter(row=>{const key=`${row.kind}:${row.item?.id || row.item?._id}`;if(seen.has(key))return false;seen.add(key);return true;})];
}
export const reelMediaResident=(index,active)=>Number.isInteger(index)&&Number.isInteger(active)&&Math.abs(index-active)<=1;
