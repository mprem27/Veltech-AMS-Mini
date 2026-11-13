import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {isAdminOwner} from '../../../shared/admin-access.mjs';
import {useCampus} from '../context/CampusContext';
import {request} from '../lib/api';
import {Button,Field,Feedback} from './UI';
export default function PermanentAccountDeletion({user}){
 const {data,notify}=useCampus(),navigate=useNavigate(),[open,setOpen]=useState(false),[confirmation,setConfirmation]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!isAdminOwner(data.profile)||user.isAdminOwner||user.id===data.profile.id)return null;
 async function remove(event){event.preventDefault();setBusy(true);setError('');try{await request('/management/users/'+user.id+'/permanent-delete',{method:'POST',body:{confirmation,password}});setPassword('');notify('Account permanently deleted');navigate('/admin/directory',{replace:true});}catch(e){setPassword('');setError(e.message);}finally{setBusy(false);}}
 return <section className="panel account-danger-zone"><h2>Permanent account deletion</h2><p>Delete this account, its owned community content, uploaded social media, sessions and linked academic workspace. This cannot be restored. Shared institutional publications and audit history remain. Deactivate the account instead when access only needs to be suspended.</p>{!open?<Button variant="secondary" onClick={()=>setOpen(true)}>Review permanent deletion</Button>:<form onSubmit={remove}><Field label={'Type the username: '+user.username} autoComplete="off" required value={confirmation} onChange={e=>setConfirmation(e.target.value)}/><Field label="Your administrator password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><Feedback error={error}/><div className="toolbar"><Button type="button" variant="secondary" disabled={busy} onClick={()=>{setOpen(false);setPassword('');setConfirmation('');}}>Keep account</Button><Button className="danger-button" type="submit" busy={busy} disabled={confirmation!==user.username||!password}>Permanently delete account</Button></div></form>}</section>;
}
