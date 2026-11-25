import {useEffect,useRef,useState} from 'react';
import {ExternalLink,RefreshCw,Save} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {request} from '../lib/api';
import {watchSecondaryResults} from '../lib/secondary-progress';
import {Button,Field,Feedback} from './UI';
export default function SecondaryResults(){
 const campus=useCampus(),{data,mode,refresh}=campus || {data:{profile:{}},mode:'demo',refresh:async()=>{}},owner=data.profile.id,live=useRef(0),operation=useRef(null);const [value,setValue]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{const generation=++live.current,abort=new AbortController();operation.current?.abort();setBusy(false);setValue(null);setError('');setMessage('');if(mode==='connected')request('/university/results-source',{signal:abort.signal}).then(v=>{if(live.current===generation)setValue(v);}).catch(e=>{if(!abort.signal.aborted)setError(e.message);});return()=>{live.current++;abort.abort();operation.current?.abort();};},[owner,mode]);
 async function perform(action){
  operation.current?.abort();const abort=new AbortController();operation.current=abort;const generation=live.current,current=()=>!abort.signal.aborted && live.current===generation;
  setBusy(true);setError('');setMessage('');
  try{await action(abort.signal,current);}catch(e){if(current())setError(e.message);}finally{if(current())setBusy(false);}
 }
 const check=()=>perform(async(signal,current)=>{
  const result=await request('/academics/secondary-results',{method:'POST',body:{},signal});if(!current())return;
  setMessage(result.queued?'Checking published results. Saved records remain available.':'Results were checked recently. Please try again shortly.');
  if(!result.queued){await refresh();return;}
  const source=await watchSecondaryResults({read:()=>request('/academics/sync-status',{signal}),refresh,signal,isCurrent:current});
  if(current() && source){if(source.state==='unavailable')setError('Published results are temporarily unavailable. Your saved records remain available.');else setMessage(source.state==='waiting'?'The results check is still running. You can keep using your workspace.':'Published results updated.');}
 });
 const save=()=>perform(async(signal,current)=>{const saved=await request('/university/results-source',{method:'PUT',body:{url:value.url,enabled:value.enabled},signal});if(current()){setValue(saved);setMessage('Result refresh settings saved.');}});
 if(!campus || mode!=='connected')return null;
 return <section className="panel settings-section secondary-results"><h2>Published results</h2><p>Check for newly published results here. Your last saved records stay available if the college connection is interrupted.</p>{value?.canManage?<><Field label="Official results login URL"><input type="url" value={value.url} onChange={e=>setValue(v=>({...v,url:e.target.value}))}/></Field><label className="login-remember"><input type="checkbox" checked={value.enabled} onChange={e=>setValue(v=>({...v,enabled:e.target.checked}))}/>Automatic published result checks</label><p className="muted">Use an HTTPS login page on results.veltech.edu.in. Source changes are recorded in the operation audit.</p><Button variant="secondary" busy={busy} onClick={save}><Save size={16}/>Save source</Button></>:null}<div className="toolbar">{value?.enabled && data.profile.portalPrincipal?<Button variant="secondary" busy={busy} onClick={check}><RefreshCw size={16}/>Refresh published results</Button>:null}{value?.enabled && value?.url?<a className="button secondary" href={value.url} target="_blank" rel="noopener noreferrer">Open official results<ExternalLink size={16}/></a>:null}</div><Feedback error={error} success={message}/></section>;
}
