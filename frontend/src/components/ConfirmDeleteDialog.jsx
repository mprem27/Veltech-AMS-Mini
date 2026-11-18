import {createPortal} from 'react-dom';
import {useRef} from 'react';
import {Dialog,Button,Feedback} from './UI';
export default function ConfirmDeleteDialog({kind='post',busy=false,error,onClose,onConfirm}){
 const lock=useRef(false);
 const close=()=>{if(!busy && !lock.current)onClose();};
 return createPortal(<div className="content-action-sheet delete-confirm-sheet" onKeyDown={event=>event.stopPropagation()}><Dialog title={`Delete this ${kind}?`} onClose={close}><p>This removes the {kind} and its conversation. This action cannot be undone.</p><Feedback error={error}/><div className="delete-confirm-actions"><Button variant="secondary" disabled={busy} onClick={close}>Keep {kind}</Button><Button busy={busy} className="delete-confirm-button" onClick={async()=>{if(lock.current)return;lock.current=true;try{await onConfirm();}finally{lock.current=false;}}}>Delete {kind}</Button></div></Dialog></div>,document.body);
}
