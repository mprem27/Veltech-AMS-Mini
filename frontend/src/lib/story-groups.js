export function groupStories(items=[]){
 const groups=new Map();
 for(const story of items){const author=story.author||story.user||{},id=String(author.id||author._id||'');if(!id)continue;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(story);}
 return [...groups.entries()].map(([id,stories])=>{stories.sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));return {id,stories,entry:stories.find(s=>!s.viewed)||stories[0],viewed:stories.every(s=>s.viewed)};});
}
