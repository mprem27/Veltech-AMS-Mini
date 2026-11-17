import {Link} from 'react-router-dom';
import {Plus,Clapperboard,Search,UserRound,MessageCircle,ArrowLeft,House} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
export default function CommunityHeader({active='posts'}){
 const {data}=useCampus(),profile='/members/'+encodeURIComponent(data.profile.username||data.profile.id||'me');
 return <header className="community-app-header campus-social-header"><div className="community-app-brand"><Link to="/home" aria-label="Back to campus"><ArrowLeft size={22}/></Link><h1>Community</h1></div><div className="community-app-actions"><Link aria-label="Create post" to="/community/create?type=post"><Plus size={26}/></Link><Link to="/community/chat" aria-label="Community messages"><MessageCircle size={24}/></Link></div><nav className="community-switcher community-tabs" aria-label="Community views">{[['posts','/community','Home',House],['network','/connections','Search',Search],['create','/community/create?type=post','Create',Plus],['reels','/reels','Reels',Clapperboard],['profile',profile,'Profile',UserRound]].map(([key,to,label,Icon])=><Link key={key} to={to} aria-current={active===key?'page':undefined}><Icon size={22}/><span>{label}</span></Link>)}</nav></header>;
}
