import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {BookOpen,Download,ExternalLink,LockKeyhole,Upload} from 'lucide-react';
import {OFFICIAL_AMS_URL} from '../../../shared/college-connection.mjs';
import {Button,Feedback,Field} from '../components/UI';
import {isNativeShell} from '../lib/native-app.js';
import {downloadFile} from '../lib/download.js';
import {subjectAttendance} from '../lib/attendance-tools.js';
import {
 commitAcademicVault,createAcademicVaultKey,listAcademicVaults,maxAcademicBackupBytes,openSnapshot,readAcademicVault,
 readDeviceSnapshot,sealAcademicVault,unlockAcademicVault,validateAcademicEnvelope,
} from '../lib/device-storage.js';
import {
 legacyLibrarySections,localSections,makeLocalAcademicProfile,maxImportBytes,
 mergeLocalRecords,parseAcademicImport,validateLocalProfile,
} from '../lib/local-academic-model.js';
import './local-academic-workspace.css';

function countRecords(sections){return Object.values(sections).reduce((sum,rows)=>sum+rows.length,0);}
const sourceLabels={manual:'Manual entry',imported:'Imported file','saved-export':'Saved library'};
const stamp=value=>new Date(value).toLocaleString();

function AcademicTable({sections}){
 const [page,setPage]=useState(0),[selected,setSelected]=useState('');
 const tabs=Object.keys(localSections).filter(key=>sections[key]?.length);
 const tab=tabs.includes(selected)?selected:tabs[0];
 if(!tab)return <p className="muted">Add records to see your attendance, timetable and marks here.</p>;
 const rows=sections[tab],columns=Object.entries(localSections[tab].fields).filter(([key])=>rows.some(row=>row[key]!==undefined));
 const shownPage=Math.min(page,Math.ceil(rows.length/50)-1);
 return <><nav aria-label="Academic sections" className="snapshot-section-tabs">
  {tabs.map(key=><button key={key} type="button" aria-pressed={key===tab} className={key===tab?'active':''} onClick={()=>{setSelected(key);setPage(0);}}>{localSections[key].label} ({sections[key].length})</button>)}
 </nav><div className="table-scroll"><table><thead><tr>
  {columns.map(([key,label])=><th key={key} scope="col">{label}</th>)}
  {tab==='subjects'?<th scope="col">Calculated attendance</th>:null}<th scope="col">Source</th>
 </tr></thead><tbody>{rows.slice(shownPage*50,shownPage*50+50).map((row,index)=>{
  const calculated=tab==='subjects'?subjectAttendance(row).percent:null;
  return <tr key={index}>{columns.map(([key])=><td key={key}>{row[key] ?? '—'}</td>)}
   {tab==='subjects'?<td>{Number.isFinite(calculated)?calculated+'%':'—'}</td>:null}
   <td>{sourceLabels[row.source] || 'Imported file'}</td>
  </tr>;
 })}</tbody></table></div>{rows.length>50?<div className="toolbar">
  <Button variant="secondary" disabled={!shownPage} onClick={()=>setPage(shownPage-1)}>Previous</Button>
  <span>Page {shownPage+1} of {Math.ceil(rows.length/50)}</span>
  <Button variant="secondary" disabled={(shownPage+1)*50>=rows.length} onClick={()=>setPage(shownPage+1)}>Next</Button>
 </div>:null}</>;
}

export default function LocalAcademicWorkspace(){
 const [ids,setIds]=useState([]),[selected,setSelected]=useState(''),[temporary,setTemporary]=useState(false);
 const [active,setActive]=useState(null),[preview,setPreview]=useState(null),[backup,setBackup]=useState(null);
 const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [legacy,setLegacy]=useState(false);
 const generation=useRef(0),operation=useRef(null);
 const native=isNativeShell();

 function lock(){
  generation.current++;operation.current=null;
  setActive(null);setPreview(null);setBackup(null);setBusy(false);setError('');setMessage('');
 }
 useEffect(()=>{
  let mounted=true;
  listAcademicVaults().then(list=>{
   if(mounted){setIds(list);setSelected(list[0] || '');}
  }).catch(()=>{if(mounted)setError('Persistent browser storage is unavailable. A temporary session is still available.');});
  readDeviceSnapshot().then(value=>{if(mounted)setLegacy(!!value);}).catch(()=>{});
  return()=>{mounted=false;generation.current++;operation.current=null;};
 },[]);
 useEffect(()=>{
  if(!active)return;
  let timer;
  const reset=()=>{clearTimeout(timer);timer=setTimeout(lock,10*60*1000);};
  reset();
  window.addEventListener('keydown',reset);
  window.addEventListener('pointerdown',reset);
  window.addEventListener('pagehide',lock);
  return()=>{clearTimeout(timer);window.removeEventListener('keydown',reset);window.removeEventListener('pointerdown',reset);window.removeEventListener('pagehide',lock);};
 },[active?.id,!!active]);

 async function run(action){
  if(operation.current)return;
  const token=Symbol(),started=generation.current,current=()=>generation.current===started && operation.current===token;
  operation.current=token;setBusy(true);setError('');setMessage('');
  try{await action(current);}catch(e){if(current())setError(e.message || 'The workspace operation could not be completed.');}
  finally{if(current()){operation.current=null;setBusy(false);}}
 }

 function openExisting(event){
  event.preventDefault();
  const form=event.currentTarget,passphrase=String(new FormData(form).get('passphrase') || '');form.reset();
  void run(async current=>{
   const envelope=await readAcademicVault(selected);
   const unlocked=await unlockAcademicVault(envelope,passphrase);
   if(current())setActive({id:envelope.id,iv:envelope.iv,key:unlocked.key,salt:unlocked.salt,data:validateLocalProfile(unlocked.data)});
  });
 }

 function create(event){
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form),useTemporary=temporary;form.reset();
  void run(async current=>{
   const data=makeLocalAcademicProfile(values.get('name'));
   if(useTemporary){if(current())setActive({id:null,data});return;}
   const unlocked=await createAcademicVaultKey(values.get('passphrase')),id=crypto.randomUUID();
   const envelope=await sealAcademicVault(id,data,unlocked);
   if(!current())return;
   await commitAcademicVault(id,null,envelope);
   if(current()){setIds(previous=>[...previous,id]);setSelected(id);setActive({id,iv:envelope.iv,...unlocked,data});}
  });
 }

 async function save(data,current){
  const profile=active;
  if(!profile?.id){if(current())setActive({id:null,data});return;}
  const envelope=await sealAcademicVault(profile.id,data,profile);
  if(!current())return;
  await commitAcademicVault(profile.id,profile.iv,envelope);
  if(current())setActive({...profile,iv:envelope.iv,data});
 }

 function pick(event){
  const file=event.target.files?.[0];event.target.value='';
  if(!file)return;
  setPreview(null);setBackup(null);
  void run(async current=>{
   const extension=file.name.split('.').pop()?.toLowerCase();
   const encrypted=extension==='vams';
   if(file.size>(encrypted?maxAcademicBackupBytes:maxImportBytes))throw new Error('This file is too large for the academic workspace.');
   const text=await file.text();
   if(!current())return;
   if(encrypted){
    let envelope;try{envelope=JSON.parse(text);}catch{throw new Error('Choose a valid encrypted .vams backup.');}
    setBackup(validateAcademicEnvelope(envelope));return;
   }
   setPreview({sections:parseAcademicImport(text,extension),label:'Imported records'});
  });
 }

 function readBackup(event,fromLibrary=false){
  event.preventDefault();
  const form=event.currentTarget,pass=String(new FormData(form).get('passphrase') || '');form.reset();
  void run(async current=>{
   const sections=fromLibrary?legacyLibrarySections(await openSnapshot(await readDeviceSnapshot(),pass)):
    validateLocalProfile((await unlockAcademicVault(backup,pass)).data).sections;
   if(current()){setBackup(null);setPreview({sections,label:fromLibrary?'Saved academic library':'Encrypted backup'});}
  });
 }

 function applyImport(replace){
  void run(async current=>{
   if(replace && !window.confirm('Replace every record in this academic workspace?'))return;
   const data=mergeLocalRecords(active.data,preview.sections,{replace});
   await save(data,current);
   if(current()){setPreview(null);setMessage(replace?'Workspace records replaced.':'Records saved in this workspace.');}
  });
 }

 function addAttendance(event){
  event.preventDefault();
  const form=event.currentTarget,row=Object.fromEntries(new FormData(form));
  void run(async current=>{
   await save(mergeLocalRecords(active.data,{subjects:[row]},{source:'manual'}),current);
   if(current()){form.reset();setMessage('Attendance saved in this workspace.');}
  });
 }

 function exportBackup(){
  void run(async current=>{
   const envelope=await readAcademicVault(active.id);
   if(!envelope || envelope.iv!==active.iv)throw new Error('Reopen the workspace before exporting the latest backup.');
   if(!current())return;
   if(await downloadFile('veltech-academics.vams',JSON.stringify(envelope),'application/json',{store:false})){
    if(current())setMessage('Encrypted backup exported. Use the same workspace passphrase to restore it.');
   }
  });
 }

 function remove(){
  void run(async current=>{
   if(!window.confirm('Delete this workspace from this device?'))return;
   await commitAcademicVault(active.id,active.iv,null);
   if(current()){
    const remaining=ids.filter(id=>id!==active.id);setIds(remaining);setSelected(remaining[0] || '');lock();
   }
  });
 }

 return <main className="local-academic-page">
  <header className="local-academic-header"><div><div className="local-academic-icon"><BookOpen size={21}/></div>
   <h1>Academic workspace</h1><p className="muted">{native?'Keep private academic records on this phone.':'Keep private academic records in this browser.'} Open AMS to sign in and complete its CAPTCHA.</p>
  </div><div className="toolbar"><a className="button secondary" href={OFFICIAL_AMS_URL} target="_blank" rel="noopener noreferrer">Open official AMS <ExternalLink size={15}/></a><Link className="button secondary" to="/campus-sign-in">Campus account</Link></div></header>
  <Feedback error={error} success={message}/>
  {!active?<div className="local-academic-grid">
   {ids.length?<section className="panel settings-card"><h2>Unlock saved records</h2><form onSubmit={openExisting}>
    <Field label="Workspace"><select value={selected} onChange={event=>setSelected(event.target.value)}>{ids.map((id,index)=><option key={id} value={id}>Workspace {index+1} · {id.slice(0,6)}</option>)}</select></Field>
    <Field label="Workspace passphrase" name="passphrase" type="password" autoComplete="off" required minLength={10} maxLength={200}/>
    <Button busy={busy} type="submit">Unlock</Button>
   </form></section>:null}
   <section className="panel settings-card"><h2>Create a workspace</h2><p className="muted">Add attendance manually, or import a CSV, JSON, or encrypted backup using the format guide below.</p><form onSubmit={create}>
    <Field label="Workspace name" name="name" maxLength={80} placeholder="My academics"/>
    <label className="local-academic-checkbox"><input type="checkbox" checked={temporary} onChange={event=>setTemporary(event.target.checked)}/>Temporary session for shared devices</label>
    {temporary?<p className="muted">Temporary records are cleared when you lock or leave this page.</p>:<>
     <Field label="New workspace passphrase" name="passphrase" type="password" autoComplete="new-password" required minLength={10} maxLength={200}/>
     <p className="muted">Use at least 10 characters. Keep the passphrase and an encrypted backup to move or recover this workspace.</p>
    </>}
    <Button busy={busy} type="submit">{temporary?'Start temporary workspace':'Create encrypted workspace'}</Button>
   </form></section>
  </div>:<>
   <section className="panel settings-card"><div className="section-title"><div><h2>{active.data.label}</h2><p className="muted">{active.id?'Saved on this device':'Temporary session'}{active.data.updatedAt?' · Updated '+stamp(active.data.updatedAt):''}</p></div>
   <Button variant="secondary" disabled={busy} onClick={lock}><LockKeyhole size={15}/>Lock</Button></div>
   <AcademicTable sections={active.data.sections}/>
   {active.id?<div className="toolbar"><Button variant="secondary" busy={busy} onClick={exportBackup}><Download size={16}/>Export encrypted backup</Button>
    {navigator.storage?.persist?<Button variant="secondary" disabled={busy} onClick={()=>void run(async current=>{const ok=await navigator.storage.persist();if(current())setMessage(ok?'Browser storage protection enabled.':'This browser manages storage automatically. Export a backup to keep a copy.');})}>Request storage protection</Button>:null}
    <Button variant="ghost" disabled={busy} onClick={remove}>Delete local workspace</Button></div>:null}
   </section>
   <div className="local-academic-grid">
    <section className="panel settings-card"><h2>Import records</h2><p className="muted">Choose a supported export or backup. Check the preview before saving.</p>
     <Field label="CSV, JSON or encrypted backup"><input type="file" disabled={busy} accept=".csv,.json,.vams" onChange={pick}/></Field>
     {backup?<form onSubmit={event=>readBackup(event)}><Field label="Backup passphrase" name="passphrase" type="password" required autoComplete="off" minLength={10} maxLength={200}/><Button busy={busy} type="submit">Preview backup</Button></form>:null}
     {legacy?<details><summary>Import encrypted library saved on this device</summary><form onSubmit={event=>readBackup(event,true)}><Field label="Library passphrase" name="passphrase" type="password" required autoComplete="off"/><Button busy={busy} type="submit">Preview saved library</Button></form></details>:null}
    </section>
    <section className="panel settings-card"><h2>Enter attendance</h2><form onSubmit={addAttendance}>
      <Field label="Course code" name="code" required maxLength={40}/><Field label="Course name" name="name" maxLength={180}/>
      <div className="form-grid"><Field label="Classes attended" name="present" required type="number" min={0} max={100000}/><Field label="Classes held" name="total" required type="number" min={0} max={100000}/></div>
      <Button busy={busy} type="submit">Save attendance</Button>
    </form></section>
   </div>
   {preview?<section className="panel settings-card"><div className="section-title"><div><h2>{preview.label} preview</h2><p className="muted">{countRecords(preview.sections)} records. Merge updates matching rows and keeps unrelated records.</p></div><Button variant="ghost" disabled={busy} onClick={()=>setPreview(null)}>Discard preview</Button></div>
    <AcademicTable key={preview.label+countRecords(preview.sections)} sections={preview.sections}/>
    <div className="toolbar"><Button busy={busy} onClick={()=>applyImport(false)}><Upload size={16}/>Merge records</Button><Button variant="secondary" disabled={busy} onClick={()=>applyImport(true)}>Replace workspace records</Button></div>
   </section>:null}
  </>}
  <details className="panel settings-card local-format-guide"><summary>Supported import formats and storage</summary><p className="muted">CSV files need a kind column. This example imports an attendance summary:</p><pre>{'kind,code,name,present,total\nsummary,CS101,Computer Science,9,10'}</pre><p className="muted">JSON accepts subjects or summary, records, timetable, courses, results and examinations. Use the field names in the CSV example or an existing structured export. Sign in directly on the official AMS site for live records. Clearing site data can remove local records.</p></details>
 </main>;
}
