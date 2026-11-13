import useCommunityPage from '../hooks/useCommunityPage';
import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {Plus,RefreshCw} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {request} from '../lib/api';
import {Button,EmptyState,Feedback,IconButton,PageHeader} from '../components/UI';
import {entityId,listItems} from '../components/SocialComposer';
import ReelViewer,{ReelCard} from '../components/ReelViewer';
import {orderForRefresh} from '../lib/community';
import '../community-v15.css';
import '../community-v220.css';
export {ReelCard} from '../components/ReelViewer';

export default function Reels() {
 const [search]=useSearchParams(),focus=search.get('reel'),navigate=useNavigate(),{data,mode}=useCampus(),[items,setItems]=useState([]),[error,setError]=useState(''),[loading,setLoading]=useState(false),[revision,setRevision]=useState(0),[tab,setTab]=useState('all'),[viewer,setViewer]=useState(null),opened=useRef(false);
 useEffect(()=>{opened.current=false;setViewer(null);},[mode,data.profile.id,focus]);
 const page=useCommunityPage('reels',tab==='saved'?'saved':'all',String(revision));
 useEffect(()=>{if(mode==='demo'){setItems(data.reels || []);return;}setItems(page.items.map(x=>x.item));setError(page.error);setLoading(page.loading);},[mode,data.reels,page.items,page.error,page.loading]);
 useEffect(()=>{if(!items.length || opened.current)return;const target=focus?items.find(x=>entityId(x)===focus):items[0];if(target){setViewer(entityId(target));opened.current=true;}},[items,focus]);
 const visible=items.filter(x=>tab!=='saved' || x.saved),update=next=>setItems(old=>old.map(x=>entityId(x)===entityId(next)?next:x)),remove=id=>setItems(old=>old.filter(x=>entityId(x)!==id));
 return <><PageHeader title="Campus reels" description="Projects in motion. Moments worth sharing."><Button onClick={()=>navigate('/reels/create')}><Plus size={17}/>Create reel</Button></PageHeader><nav className="community-switcher" aria-label="Community views"><Link to="/community">Posts</Link><Link to="/reels" aria-current="page">Reels</Link><Link to="/connections">Network</Link></nav><div className="v15-reels-toolbar"><div className="tabs"><button className={tab==='all'?'active':''} onClick={()=>setTab('all')}>Discover</button><button className={tab==='saved'?'active':''} onClick={()=>setTab('saved')}>Saved reels</button></div><IconButton label="Refresh reels" disabled={loading} onClick={()=>setRevision(x=>x+1)}><RefreshCw size={17} className={loading?'spin':''}/></IconButton></div><Feedback error={error}/>{page.nextCursor || page.error?<Button variant="secondary" busy={page.loading} onClick={page.error?page.retry:page.loadMore}>Load more reels</Button>:null}{loading?<p className="muted" role="status">Loading campus reels…</p>:null}<div className="v15-reel-grid">{visible.map(reel=><ReelCard key={entityId(reel)} reel={reel} onOpen={item=>setViewer(entityId(item))}/>)}</div><div ref={page.sentinel} className="community-page-sentinel" aria-hidden="true"/>{!loading && !visible.length?<EmptyState title={tab==='saved'?'Your saved reels live here':'Share a fresh perspective'} description={mode==='demo'?'Try a video from your device. Demo media stays in this browser session.':'Share a project demo, a campus moment, or a useful idea.'} action="Create a reel" onAction={()=>navigate('/reels/create')}/>:null}{focus && !loading && items.length>0 && !items.some(x=>entityId(x)===focus)?<Feedback error="This reel is unavailable or shared with a different audience."/>:null}{viewer && items.some(x=>entityId(x)===viewer)?<ReelViewer reels={visible.length && visible.some(x=>entityId(x)===viewer)?visible:items} initialId={viewer} onNearEnd={page.loadMore} hasMore={!!page.nextCursor} onClose={()=>setViewer(null)} onUpdate={update} onDelete={remove}/>:null}</>;
}
