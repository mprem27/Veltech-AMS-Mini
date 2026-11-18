import {createElement as h,useEffect,useState} from 'react';
import {Play,Pause,Volume2,VolumeX} from 'lucide-react';
export default function MediaPreviewPlayback({videoRef}){
 const [playing,setPlaying]=useState(false),[muted,setMuted]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const node=videoRef.current;if(!node)return;const state=()=>{setPlaying(!node.paused);setMuted(node.muted);};state();for(const event of ['play','pause','volumechange'])node.addEventListener(event,state);return()=>{for(const event of ['play','pause','volumechange'])node.removeEventListener(event,state);node.pause();};},[videoRef]);
 return h('div',{className:'media-preview-playback','data-no-page-swipe':true},h('button',{type:'button','aria-label':playing?'Pause preview':'Play preview',onClick:()=>{const node=videoRef.current;if(!node)return;setError('');if(node.paused)Promise.resolve(node.play()).catch(()=>setError('This video could not play. Try another file.'));else node.pause();}},h(playing?Pause:Play,{size:19})),h('button',{type:'button','aria-label':muted?'Unmute preview':'Mute preview',onClick:()=>{if(videoRef.current){videoRef.current.muted=!videoRef.current.muted;setMuted(videoRef.current.muted);}}},h(muted?VolumeX:Volume2,{size:19})),error?h('span',{role:'alert'},error):null);
}
