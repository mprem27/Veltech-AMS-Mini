import {createPortal} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {request} from '../lib/api';
import {Dialog,Button,Field,Feedback} from './UI';
export default function SubmissionAppeal({submission,onClose,onSubmitted}){
 const [reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),pending=useRef(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 return createPortal(<div className="content-action-sheet" onKeyDown={event=>event.stopPropagation()}><Dialog title="Appeal moderation decision" onClose={()=>{if(!busy)onClose();}}><form onSubmit={async event=>{event.preventDefault();if(busy)return;const abort=new AbortController();pending.current=abort;setBusy(true);setError('');try{await request('/community/submissions/'+submission._id+'/appeal',{method:'POST',body:{reason:reason.trim()},signal:abort.signal});if(!abort.signal.aborted){onSubmitted();onClose();}}catch(e){if(!abort.signal.aborted)setError(e.message);}finally{if(!abort.signal.aborted)setBusy(false);}}}><Field label="Why should this decision be reviewed?"><textarea rows={4} minLength={10} maxLength={1000} required value={reason} onChange={event=>setReason(event.target.value)}/></Field><Feedback error={error}/><div className="toolbar"><Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button><Button busy={busy} disabled={reason.trim().length<10} type="submit">Send appeal</Button></div></form></Dialog></div>,document.body);
}
