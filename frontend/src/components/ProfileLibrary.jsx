import {useState} from 'react';
import useCommunityPage from '../hooks/useCommunityPage';
import {useCampus} from '../context/CampusContext';
import {PostCard} from '../pages/Feed';
import ReelViewer,{ReelCard} from './ReelViewer';
import {Button,EmptyState,Feedback} from './UI';
import {entityId} from './SocialComposer';
export default function ProfileLibrary({tab}){
 const {mode,data}=useCampus(),page=useCommunityPage('feed',tab==='campus'?'all':tab),[removed,setRemoved]=useState([]),[viewer,setViewer]=useState(null),[patches,setPatches]=useState({});
 const entries=mode==='demo'?[...(data.posts||[]).filter(p=>tab==='saved'?p.saved:tab==='projects'?p.category==='project':tab==='following'?p.author?.following:true).map(item=>({kind:'post',item})),...(tab==='saved'?(data.reels||[]).filter(r=>r.saved).map(item=>({kind:'reel',item})):[])]:page.items;
 const items=entries.filter(e=>['post','reel'].includes(e.kind)&&!removed.includes(entityId(e.item))).map(e=>({...e,item:patches[entityId(e.item)]||e.item})),reels=items.filter(e=>e.kind==='reel').map(e=>e.item);
 const update=next=>setPatches(old=>({...old,[entityId(next)]:next}));
 return <section className="profile-library"><Feedback error={page.error}/>{items.map(e=>e.kind==='reel'?<ReelCard key={entityId(e.item)} reel={e.item} compact onOpen={r=>setViewer(entityId(r))}/>:<PostCard key={entityId(e.item)} post={e.item} onUpdate={update} onDelete={id=>setRemoved(old=>[...old,id])}/>)}{page.loading?<p role="status">Loading your collection…</p>:!items.length?<EmptyState title="No items in this collection" description="Your accessible campus posts and saved items appear here."/>:null}<div ref={page.sentinel} className="community-page-sentinel"/>{page.nextCursor||page.error?<Button busy={page.loading} variant="secondary" onClick={page.error?page.retry:page.loadMore}>Load more</Button>:null}{viewer?<ReelViewer reels={reels} initialId={viewer} onClose={()=>setViewer(null)} onUpdate={update} onDelete={id=>{setViewer(null);setRemoved(old=>[...old,id]);}}/>:null}</section>;
}
