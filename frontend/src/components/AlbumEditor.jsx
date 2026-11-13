import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';
export default function AlbumEditor({files,onChange,disabled=false}){
 const [previews,setPreviews]=useState([]);
 useEffect(()=>{const urls=files.map(file=>URL.createObjectURL(file));setPreviews(urls);return()=>urls.forEach(url=>URL.revokeObjectURL(url));},[files]);
 const move=(index,direction)=>{const next=[...files],to=index+direction;[next[index],next[to]]=[next[to],next[index]];onChange(next);};
 return <section className="album-editor" aria-label="Post album"><div className="album-editor-title"><strong>{files.length} / 10 photos</strong><span>First photo is your cover</span></div><ol>{files.map((file,index)=><li key={index+':'+file.name}><div className="album-thumbnail"><img src={previews[index]} alt={'Selected photo '+(index+1)} loading="lazy"/><span>{index===0?'Cover':index+1}</span></div><small>{file.name}</small><div className="album-edit-actions"><button type="button" disabled={disabled||index===0} aria-label={'Move photo '+(index+1)+' earlier'} onClick={()=>move(index,-1)}><ChevronLeft size={17}/></button><button type="button" disabled={disabled||index===files.length-1} aria-label={'Move photo '+(index+1)+' later'} onClick={()=>move(index,1)}><ChevronRight size={17}/></button><button type="button" disabled={disabled} aria-label={'Remove photo '+(index+1)} onClick={()=>onChange(files.filter((_,i)=>i!==index))}><X size={17}/></button></div></li>)}</ol></section>;
}
