import {ArrowUp,ArrowDown} from 'lucide-react';
import {useAppPreferences} from '../context/AppPreferences';
import {HOME_LABELS,homeLayout} from '../lib/home-layout';
import {Button,Dialog} from './UI';
export default function HomeCustomize({onClose}){
 const {preferences,update}=useAppPreferences(),layout=homeLayout(preferences.homeLayout);
 const save=next=>update({homeLayout:next});
 function move(index,delta){const order=[...layout.order];[order[index],order[index+delta]]=[order[index+delta],order[index]];save({...layout,order});}
 return <Dialog title="Customize Home" onClose={onClose}><p>Choose your sections and their order. Your student identity and Sync stay at the top. Changes save on this device.</p><ol className="home-customize-list">{layout.order.map((key,index)=>{const enabled=key==='reels'?preferences.showHomeReels&&!layout.hidden.includes(key):!layout.hidden.includes(key);return <li key={key}><label><input type="checkbox" role="switch" checked={enabled} onChange={e=>{save({...layout,hidden:e.target.checked?layout.hidden.filter(x=>x!==key):[...layout.hidden,key]});if(key==='reels')update({showHomeReels:e.target.checked});}}/>{HOME_LABELS[key]}</label><button type="button" disabled={!index} aria-label={`Move ${HOME_LABELS[key]} earlier`} onClick={()=>move(index,-1)}><ArrowUp size={17}/></button><button type="button" disabled={index===layout.order.length-1} aria-label={`Move ${HOME_LABELS[key]} later`} onClick={()=>move(index,1)}><ArrowDown size={17}/></button></li>;})}</ol><Button onClick={onClose}>Done</Button></Dialog>;
}
