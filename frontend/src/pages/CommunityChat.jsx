import {Link} from 'react-router-dom';
import {MessageCircle,ArrowLeft} from 'lucide-react';
export default function CommunityChat(){return <section className="community-chat-soon"><Link to="/community"><ArrowLeft size={18}/>Back to community</Link><div className="chat-soon-symbol"><MessageCircle size={44}/></div><span className="chat-development-label">Under development</span><h1>Community chat is coming</h1><p>Student-to-student messaging is being developed. We’ll let you know when it is ready.</p><Link className="button" to="/community">Return to your feed</Link></section>;}
