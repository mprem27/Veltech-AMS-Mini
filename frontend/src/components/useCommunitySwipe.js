import {useRef} from 'react';
import {useNavigate} from 'react-router-dom';
import {horizontalDestination} from '../lib/community-swipe';
export default function useCommunitySwipe(destinations,{enabled=true}={}){
 const start=useRef(null),navigate=useNavigate();
 return {
  onPointerDown:event=>{
   start.current=null;
   if(!enabled || innerWidth>760 || event.pointerType!=='touch' || event.clientX<24 || event.clientX>innerWidth-24 || event.target.closest('button,a,input,textarea,select,summary,video,audio,img,canvas,[contenteditable],[role="slider"],.tabs,.social-post-media,.v16-media-gesture,.social-media-gallery'))return;
   for(let node=event.target;node && node!==document.body;node=node.parentElement)if(node.clientWidth>0 && node.scrollWidth>node.clientWidth+3)return;
   start.current={x:event.clientX,y:event.clientY,id:event.pointerId};
  },
  onPointerCancel:()=>{start.current=null;},
  onPointerUp:event=>{const initial=start.current;start.current=null;if(initial?.id!==event.pointerId)return;const destination=horizontalDestination(initial,{x:event.clientX,y:event.clientY},destinations);if(destination)navigate(destination);},
 };
}
