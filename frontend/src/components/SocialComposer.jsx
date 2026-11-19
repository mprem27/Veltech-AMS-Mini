import MediaPreviewPlayback from './MediaPreviewPlayback.js';
import MediaTransformSurface from './MediaTransformSurface.js';
import SubmissionAppeal from './SubmissionAppeal';
import AlbumEditor from './AlbumEditor';
import {OverlayText,DraggableOverlay,StickerTools} from './MediaStickers.js';
import {checkedStickers} from '../../../shared/media-stickers.mjs';
import {canPublishCommunity} from '../../../shared/admin-access.mjs';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ImagePlus,Film,Send,Type,Upload,Check} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {request} from '../lib/api';
import {Avatar,Button,Field,Feedback} from './UI';
import {OVERLAY_FONTS,OVERLAY_STYLES,MEDIA_FILTERS,OVERLAY_DEFAULTS,normalizedOverlay,overlayPlacements,optionLabel,filterStyle,mediaStyle,framedMediaStyle} from '../lib/social-overlay';
import '../media-social.css';
import '../composer-v16.css';

export const entityId=value=>String(value?.id || value?._id || value || '');
export const listItems=value=>Array.isArray(value)?value:(value?.items || value?.reels || value?.stories || []);
export {mediaStyle,filterStyle};
export const overlayDefaults=OVERLAY_DEFAULTS;
export {OverlayText};
export function safeLink(value) {try {const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}}
export function validateFile(file,{videoOnly=false}={}) {
 if(!file)throw new Error('Choose a file from your device.');
 const images=['image/jpeg','image/png','image/webp','image/gif'],videos=['video/mp4','video/webm'];
 if(!(videoOnly?videos:[...images,...videos]).includes(file.type))throw new Error(videoOnly?'Choose an MP4 or WebM video.':'Choose a JPEG, PNG, WebP, GIF, MP4 or WebM file.');
 if(file.size>(file.type.startsWith('video/')?25:8)*1024*1024)throw new Error(file.type.startsWith('video/')?'Videos must be 25 MB or smaller.':'Images must be 8 MB or smaller.');
 return file.type.startsWith('video/')?'video':'image';
}
export async function uploadSocialFile(file,mode,options={}) {
 const kind=validateFile(file);
 if(mode==='demo')return {url:URL.createObjectURL(file),kind,demo:true};
 const {purpose='post',...transport}=options;const form=new FormData();form.append('file',file);form.append('purpose',purpose);return request('/media/upload',{method:'POST',body:form,...transport});
}
export function OverlayOptions({draft,setDraft,maxTextLength=250,disabled=false,showText=true,previewUrl=''}) {
 const appearance=normalizedOverlay(draft);
 const change=patch=>setDraft(current=>({...current,...patch}));
 return <fieldset className="v16-overlay-editor" disabled={disabled}>
  <legend className="sr-only">Media appearance</legend>
  <div className="v16-filter-heading"><strong>Find your look</strong><span>Applies to your photo or video</span></div>
  <div className="v16-filter-options" role="group" aria-label="Media filters">
   {MEDIA_FILTERS.map(filter=><button key={filter} type="button" aria-pressed={appearance.filter===filter} aria-label={`${optionLabel(filter)} filter`} onClick={()=>change({filter})}>
    <span className="v16-filter-swatch" style={{filter:filterStyle(filter,appearance.filterIntensity),...(previewUrl?{backgroundImage:`url("${previewUrl}")`,backgroundSize:'cover',backgroundPosition:'center'}:{})}} aria-hidden="true">{!previewUrl?<span/>:null}</span><span>{optionLabel(filter)}</span>
   </button>)}
  </div>
  <Field label={`Filter strength · ${Math.round(appearance.filterIntensity*100)}%`}><input type="range" min="0" max="1" step="0.01" value={appearance.filterIntensity} onChange={e=>change({filterIntensity:Number(e.target.value)})}/></Field>
  <Field label={`Zoom · ${Math.round(appearance.mediaScale*100)}%`}><input type="range" min="1" max="4" step="0.01" value={appearance.mediaScale} onChange={e=>change({mediaScale:Number(e.target.value)})}/></Field><button type="button" className="text-button" onClick={()=>change({mediaScale:1,mediaX:0,mediaY:0})}>Reset media position</button><p className="editor-gesture-hint">Pinch to zoom. Drag zoomed media to position it.</p><div className="compose-choice-row" role="group" aria-label="Photo layout">{['original','square','portrait','landscape'].map(mediaAspect=><button type="button" key={mediaAspect} aria-pressed={appearance.mediaAspect===mediaAspect} onClick={()=>change({mediaAspect})}>{optionLabel(mediaAspect)}</button>)}</div>
  <div className="studio-transform-controls"><div className="compose-choice-row" role="group" aria-label="Rotate media"><button type="button" onClick={()=>change({mediaRotation:(appearance.mediaRotation+270)%360})}>Rotate left</button><output aria-live="polite">{appearance.mediaRotation}°</output><button type="button" onClick={()=>change({mediaRotation:(appearance.mediaRotation+90)%360})}>Rotate right</button></div><div className="compose-choice-row" role="group" aria-label="Media fit">{[['contain','Fit entire media'],['cover','Fill frame']].map(([mediaFit,title])=><button key={mediaFit} type="button" aria-pressed={appearance.mediaFit===mediaFit} onClick={()=>change({mediaFit})}>{title}</button>)}</div></div>{showText?<details className="social-overlay-options">
   <summary><Type size={17}/>Text & layout<span className="v16-overlay-summary">Make it yours</span></summary>
   <div className="v16-overlay-content">
    <Field label="Overlay text"><textarea rows={2} maxLength={maxTextLength} value={draft.text || ''} placeholder="Add a few words…" onChange={e=>change({text:e.target.value})}/></Field>
    <div className="v16-overlay-meta"><span>{(draft.text || '').length} / {maxTextLength}</span><button type="button" className="text-button" onClick={()=>change({...OVERLAY_DEFAULTS,text:draft.text || '',filter:appearance.filter})}>Reset text look</button></div>
    <div className="form-grid">
     <Field label="Font"><select value={appearance.textFont} onChange={e=>change({textFont:e.target.value})}>{OVERLAY_FONTS.map(font=><option key={font} value={font}>{optionLabel(font)}</option>)}</select></Field>
     <Field label="Text style"><select value={appearance.textStyle} onChange={e=>change({textStyle:e.target.value})}>{OVERLAY_STYLES.map(style=><option key={style} value={style}>{optionLabel(style)}</option>)}</select></Field>
     <Field label="Text color" type="color" value={/^#[a-f\d]{6}$/i.test(appearance.textColor)?appearance.textColor:'#ffffff'} onChange={e=>change({textColor:e.target.value})}/>
     <Field label={`Text size · ${appearance.textSize}`}><input type="range" min="16" max="100" value={appearance.textSize} aria-valuetext={`${appearance.textSize} at standard media width`} onChange={e=>change({textSize:Number(e.target.value)})}/></Field>
    </div>
    <div className="compose-choice-row" role="group" aria-label="Text alignment">{['left','center','right'].map(textAlign=><button type="button" key={textAlign} aria-pressed={appearance.textAlign===textAlign} onClick={()=>change({textAlign})}>{optionLabel(textAlign)}</button>)}</div>
    <Field label={`Text width · ${appearance.textWidth}%`}><input type="range" min="30" max="95" value={appearance.textWidth} onChange={e=>change({textWidth:Number(e.target.value)})}/></Field>
    <fieldset className="v16-placement-controls"><legend>Text placement</legend><div className="v16-placement-grid" role="group" aria-label="Text placement presets">{overlayPlacements.map((placement,index)=><button type="button" key={placement.label} title={placement.label} aria-label={placement.label} aria-pressed={Math.abs(appearance.textX-placement.textX)<.005 && Math.abs(appearance.textY-placement.textY)<.005} onClick={()=>change({textX:placement.textX,textY:placement.textY})}><span aria-hidden="true" style={{justifySelf:['start','center','end'][index%3],alignSelf:['start','center','end'][Math.floor(index/3)]}}>Aa</span></button>)}</div><div className="v16-position-sliders">
     <Field label={`Horizontal · ${Math.round(appearance.textX*100)}%`}><input type="range" aria-label="Horizontal text position" min="0" max="1" step="0.01" value={appearance.textX} aria-valuetext={`${Math.round(appearance.textX*100)} percent from left`} onChange={e=>change({textX:Number(e.target.value)})}/></Field>
     <Field label={`Vertical · ${Math.round(appearance.textY*100)}%`}><input type="range" aria-label="Vertical text position" min="0" max="1" step="0.01" value={appearance.textY} aria-valuetext={`${Math.round(appearance.textY*100)} percent from top`} onChange={e=>change({textY:Number(e.target.value)})}/></Field>
    </div></fieldset>
   </div>
  </details>:null}
 </fieldset>;
}

export default function SocialComposer({onClose,onPublished,initialType='post',event,types=['post','reel']}) {
 const {data,mode,compose,updateDemo,notify}=useCampus();
 const fileInput=useRef(null),appendPhotos=useRef(false),videoPreview=useRef(null),uploadedFiles=useRef(new WeakMap()),operation=useRef(null),ownerRef=useRef('');ownerRef.current=`${mode}:${data.profile.id}`;
 const [appeal,setAppeal]=useState(null);
 const [policy,setPolicy]=useState(null),[submissions,setSubmissions]=useState([]);
 useEffect(()=>{if(mode!=='connected')return;const abort=new AbortController();request('/community/publishing-policy',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted)setPolicy(value);}).catch(()=>{});request('/community/submissions',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted)setSubmissions(value.items || []);}).catch(()=>{});return()=>abort.abort();},[mode,data.profile.id]);
 const maxSeconds=policy?.maxReelSeconds || 90;
 const [extraFiles,setExtraFiles]=useState([]),[progress,setProgress]=useState('');
 useEffect(()=>{uploadedFiles.current=new WeakMap();return()=>operation.current?.abort();},[mode,data.profile.id]);
 const [mediaRatio,setMediaRatio]=useState(null),[stage,setStage]=useState('media'),[editTool,setEditTool]=useState('filters'),[selectedSticker,setSelectedSticker]=useState('primary');
 const [type,setType]=useState(initialType),[file,setFile]=useState(null),[preview,setPreview]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [draft,setDraft]=useState({...overlayDefaults,campusAnnouncement:canPublishCommunity(data.profile),mediaAspect:'portrait',mediaFit:'cover',caption:'',category:'campus',visibility:'account',tags:'',mentions:'',link:'',location:''});
 useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
 const attachments=useMemo(()=>file?[file,...extraFiles]:[],[file,extraFiles]);
 const setAttachments=next=>{setFile(next[0]||null);setExtraFiles(next.slice(1));setMediaRatio(null);};
 const choose=e=>{const selected=[...e.target.files||[]];if(!selected.length)return;try{
  const chosen=appendPhotos.current?[...attachments,...selected]:selected;
  if(chosen.length>10||type==='reel'&&chosen.length>1||chosen.length>1&&chosen.some(f=>!f.type.startsWith('image/')))throw new Error('Choose up to ten photos or one video.');
  chosen.forEach(f=>validateFile(f,{videoOnly:type==='reel'}));setAttachments(chosen);setError('');
 }catch(err){setError(err.message);}finally{appendPhotos.current=false;e.target.value='';}};

 const publish=async e=>{e.preventDefault();const owner=ownerRef.current,abort=new AbortController();operation.current?.abort();operation.current=abort;const current=()=>ownerRef.current===owner&&!abort.signal.aborted;setError('');setBusy(true);try {
  if(mode==='connected' && policy && (policy[type==='reel'?'reelsEnabled':'postsEnabled']===false || policy[type==='reel'?'reelsBlocked':'postsBlocked']))throw new Error('Publishing is paused. Contact campus support.');
  if(type==='reel' && !file)throw new Error('A reel needs an MP4 or WebM video.');
  if(type==='post' && !draft.caption.trim())throw new Error('Write a caption for your post.');
  if(draft.link && !safeLink(draft.link))throw new Error('Use a complete HTTP or HTTPS link.');
  if(file)validateFile(file,{videoOnly:type==='reel'});
  if(file?.type.startsWith('video/') && videoPreview.current && Number.isFinite(videoPreview.current.duration) && videoPreview.current.duration>maxSeconds)throw new Error(`Videos are limited to ${maxSeconds} seconds.`);
  const stickers=checkedStickers((draft.textStickers||[]).filter(row=>row.text?.trim()));
  const uploads=[];for(const [index,attachment] of (file?[file,...extraFiles]:[]).entries()){if(!current())return;setProgress(`Uploading ${index+1} of ${1+extraFiles.length}…`);let saved=uploadedFiles.current.get(attachment);if(!saved){saved=await uploadSocialFile(attachment,mode,{signal:abort.signal,purpose:type});if(current())uploadedFiles.current.set(attachment,saved);}uploads.push(saved);}if(!current())return;const uploaded=uploads[0] || null;
  let thumbnail='';
  if(type==='reel' && videoPreview.current?.readyState>=2){try{const node=videoPreview.current,canvas=document.createElement('canvas'),scale=Math.min(1,480/node.videoWidth);canvas.width=Math.max(1,Math.round(node.videoWidth*scale));canvas.height=Math.max(1,Math.round(node.videoHeight*scale));canvas.getContext('2d').drawImage(node,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.8));if(blob&&current())thumbnail=(await uploadSocialFile(new File([blob],'reel-poster.jpg',{type:'image/jpeg'}),mode,{signal:abort.signal,purpose:type})).url;}catch{/* A missing poster must not prevent a valid video publication. */}}
  if(!current())return;
  const payload={...draft,textStickers:stickers,...(thumbnail?{thumbnail}:{}),text:type==='post'?draft.caption.trim():draft.text,overlayText:draft.text,caption:draft.caption.trim(),tags:[],hashtags:draft.tags.split(/[,\s]+/).map(x=>x.replace(/^#/, '')).filter(Boolean).slice(0,15),mentions:draft.mentions.split(/[,\s]+/).map(x=>x.replace(/^@/, '')).filter(Boolean).slice(0,15),link:safeLink(draft.link),eventId:event?entityId(event):undefined,...(uploads.length>1?{images:uploads.map(value=>value.url)}:{}),...(uploaded?{mediaId:uploaded.id,[uploaded.kind==='video'?'video':'image']:uploaded.url}:{}),...(type==='reel'?{videoId:uploaded?.id}: {})};
  let publication;
  if(type==='post')publication=await compose(payload);
  else if(mode==='connected')publication=await request('/reels',{method:'POST',body:payload});
  else {updateDemo(d=>{d.reels ||= [];d.reels.unshift({...payload,id:crypto.randomUUID(),author:{id:d.profile.id,name:d.profile.name,username:d.profile.username,image:d.profile.image || d.profile.photo},createdAt:new Date().toISOString(),likes:0,liked:false,saved:false,comments:[],views:0,canEdit:true});return d;});notify('Demo reel added · its device file lasts for this browser session');}
  if(!current())return;if(publication?.pendingReview){notify(publication.message || 'Submitted for campus review.');onPublished?.();onClose?.();return;}if(mode==='connected' && type==='reel')notify('Reel published');onPublished?.();onClose?.();
 }catch(err){if(current())setError(err.message);}finally{if(current()){setBusy(false);setProgress('');}}};
 return <section className="panel social-compose-page v16-composer" aria-label={event?`Create for ${event.title}`:'Create a post or reel'}>
  {appeal?<SubmissionAppeal submission={appeal} onClose={()=>setAppeal(null)} onSubmitted={()=>{setSubmissions(rows=>rows.map(row=>row._id===appeal._id?{...row,state:'pending',status:'review',appeal:{status:'open'}}:row));notify('Appeal sent for campus review.');}}/>:null}<form onSubmit={publish} className="social-composer" data-studio-stage={stage} aria-busy={busy}>
   <div className="post-author"><Avatar name={data.profile.socialName || data.profile.name} src={data.profile.socialImage || data.profile.image || data.profile.photo}/><div><h3>{data.profile.socialName || data.profile.name}</h3><small>{mode==='demo'?'Fictional demo · device files are temporary':'Your campus, your voice'}</small></div><span className="v16-composer-label">CREATE</span></div>
   {mode==='connected' && policy?.reviewRequired?<p className="page-footnote" role="status">Posts and reels are checked before publishing. Flagged content goes to campus review; failed checks stay private for retry. Videos: up to {maxSeconds} seconds.</p>:null}{mode==='connected' && submissions.length?<details className="publishing-status"><summary>Your recent submissions</summary>{submissions.slice(0,10).map(item=><p key={item._id}><strong>{{post:'Post',reel:'Reel',story:'Story',comment:'Comment',asset:'Upload'}[item.kind] || 'Submission'}</strong> · {{failed:'Check could not finish',checking:'Checking content',published:'Published',publishing:'Publishing',review:'Under review',rejected:'Not published'}[item.status] || (item.state==='approving'?'Under review':item.state)}{item.reason?' · '+item.reason:''}{item.status==='failed'?<button type="button" className="text-button" disabled={busy} onClick={async()=>{try{await request('/community/submissions/'+encodeURIComponent(item._id)+'/retry',{method:'POST',body:{}});setSubmissions(rows=>rows.map(row=>row._id===item._id?{...row,status:'checking',scanState:'queued'}:row));notify('Content check queued again.');}catch(error){setError(error.message);}}}>Retry check</button>:null}{item.state==='rejected' && item.appeal?.status!=='open'?<button type="button" className="text-button" onClick={()=>setAppeal(item)}>Appeal decision</button>:null}</p>)}</details>:null}<fieldset disabled={busy} className="v16-composer-fields"><legend className="sr-only">Compose your content</legend>
    <nav className="studio-steps" aria-label="Publishing steps"><button type="button" aria-current={stage==='media'?'step':undefined} onClick={()=>setStage('media')}>1. Media & look</button><button type="button" aria-current={stage==='details'?'step':undefined} onClick={()=>setStage('details')}>2. Caption & audience</button></nav><div className="tabs v16-compose-types" role="group" aria-label="Content type">{types.map(x=><button type="button" key={x} aria-pressed={type===x} className={type===x?'active':''} onClick={()=>{setType(x);setMediaRatio(null);setExtraFiles([]);if(x==='reel' && file && !file.type.startsWith('video/')){setFile(null);if(fileInput.current)fileInput.current.value='';}}}>{x==='reel'?<Film size={17}/>:<ImagePlus size={17}/>} {x==='reel'?'Reel':'Post'}</button>)}</div>
    <div className="social-composer-grid" data-studio-stage={stage}>
     <div className="v16-compose-copy"><h2 className="studio-section-title">Caption & audience</h2>
      <Field label={type==='reel'?'Reel caption (optional)':'Your post'}><textarea required={type==='post'} rows={5} maxLength={2200} placeholder="Share a project, a thought, or a moment worth keeping…" value={draft.caption} onChange={e=>setDraft({...draft,caption:e.target.value})}/></Field>
      <label className={`social-upload ${file?'v16-upload-ready':''}`}><span className="v16-upload-icon">{file?<Check size={24}/>:<Upload size={24}/>}</span><strong>{file?file.name:type==='reel'?'Choose your video':'Add a photo or video'}</strong><span>{type==='reel'?'MP4 / WebM · up to 90 seconds · 25 MB':'Images up to 8 MB · MP4 / WebM up to 25 MB'}</span><input ref={fileInput} aria-label={type==='reel'?'Reel video file':'Post photo or video file'} type="file" multiple={type==='post'} accept={type==='reel'?'video/mp4,video/webm':'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm'} onChange={choose}/></label>
      {file?<button className="text-button v16-remove-file" type="button" onClick={()=>{setFile(null);setExtraFiles([]);setMediaRatio(null);if(fileInput.current)fileInput.current.value='';}}>Remove attachment</button>:null}
      {canPublishCommunity(data.profile)?<label className="publisher-campus-toggle"><input type="checkbox" role="switch" checked={draft.campusAnnouncement && draft.visibility==='account'} disabled={draft.visibility!=='account'} onChange={e=>setDraft(old=>({...old,campusAnnouncement:e.target.checked}))}/><span><strong>Official campus update</strong><small>Visible to all active campus users, including students who do not follow you.</small></span></label>:null}
      {extraFiles.length?<p className="composer-photo-count">{1+extraFiles.length} photos selected. The first is the cover; photos swipe in the published post.</p>:null}{progress?<p role="status">{progress}</p>:null}
      <div className="form-grid v16-publish-details">
       <Field label="Audience"><select value={draft.visibility} onChange={e=>setDraft({...draft,visibility:e.target.value})}><option value="account">Campus · respects private account</option><option value="followers">Accepted followers</option><option value="private">Only me</option></select></Field>
       {type==='post'?<Field label="Category"><select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{['campus','project','achievement','opportunity'].map(x=><option key={x}>{x}</option>)}</select></Field>:null}
       <Field label="Hashtags" placeholder="design, campus, build" value={draft.tags} onChange={e=>setDraft({...draft,tags:e.target.value})}/>
       <Field label="Mention usernames" placeholder="aarav.reddy" value={draft.mentions} onChange={e=>setDraft({...draft,mentions:e.target.value})}/>
       <Field label="Location (optional)" placeholder="Innovation lab" maxLength={120} value={draft.location} onChange={e=>setDraft({...draft,location:e.target.value})}/>
       <Field label="Link (optional)" type="url" placeholder="https://…" maxLength={500} value={draft.link} onChange={e=>setDraft({...draft,link:e.target.value})}/>
      </div>
     </div>
     <div className="v16-compose-visual">
      <div className="media-edit-preview"><div className="v16-preview-heading"><strong>Live preview</strong><Button type="button" variant="secondary" onClick={()=>fileInput.current?.click()}>{file?'Replace media':'Add media'}</Button><span>{type==='reel'?'Video studio':'Photo studio'}</span></div>
      <div data-aspect={draft.mediaAspect || 'original'} className={`media-viewport social-media-preview v16-media-preview ${type==='reel'?'v16-reel-preview':'v16-post-preview'}`} data-compose-type={type} data-has-media={!!preview} style={mediaRatio && draft.mediaAspect==='original'?{'--original-ratio':draft.mediaRotation%180?1/mediaRatio:mediaRatio}:undefined}>
       {preview?(file.type.startsWith('video/')?<video ref={videoPreview} src={preview} controls playsInline preload="metadata" onLoadedMetadata={e=>setMediaRatio(e.currentTarget.videoWidth/e.currentTarget.videoHeight || null)} style={framedMediaStyle(draft)}/>:<img src={preview} alt="Your attachment preview" onLoad={e=>setMediaRatio(e.currentTarget.naturalWidth/e.currentTarget.naturalHeight || null)} style={framedMediaStyle(draft)}/>):<span className="social-preview-label"><ImagePlus size={28}/><strong>{type==='reel'?'Your next campus moment':'A little room for your ideas'}</strong><span>{type==='reel'?'Choose a video to see your look':'Add media to preview filters and text'}</span></span>}
       {preview&&file.type.startsWith('video/')?<MediaPreviewPlayback videoRef={videoPreview}/>:null}{preview?<MediaTransformSurface draft={draft} setDraft={setDraft} disabled={busy}/>:null}{preview?<DraggableOverlay selectedId={selectedSticker} onSelect={setSelectedSticker} draft={draft} setDraft={setDraft} disabled={busy}/>:null}
      </div>
      </div><div className="media-edit-tools"><nav className="media-edit-tabs" aria-label="Editing tools">{[['filters','Filters & frame'],['text','Text & stickers'],['album','Photos']].map(([key,title])=><button key={key} type="button" aria-pressed={editTool===key} onClick={()=>setEditTool(key)}>{title}</button>)}</nav><p className="v16-preview-note">{type==='reel'?'Your original video sound is kept. ':''}Filters and text are saved with your {type}.{!preview && type==='post'?' A text-only post uses your caption.':''}</p>
      <div hidden={editTool!=='album'}>{file?.type.startsWith('image/')?<><AlbumEditor files={attachments} onChange={setAttachments} disabled={busy}/>{attachments.length<10?<Button type="button" variant="secondary" onClick={()=>{appendPhotos.current=true;fileInput.current?.click();}}>Add more photos</Button>:null}</>:null}</div><div hidden={editTool!=='filters'}><OverlayOptions draft={draft} setDraft={setDraft} showText={false} previewUrl={file?.type.startsWith('image/')?preview:''} maxTextLength={300} disabled={busy}/></div><div hidden={editTool!=='text'}><StickerTools selectedId={selectedSticker} onSelect={setSelectedSticker} draft={draft} setDraft={setDraft} disabled={busy}/></div></div>
     </div>
    </div>
   </fieldset>
   {event?<p className="inline-note">This {type} links to {event.title}. Registration opens on the event page.</p>:null}
   <div role="alert" aria-live="assertive"><Feedback error={error}/></div>
   <div className="dialog-actions v16-publish-actions"><Button type="button" variant="secondary" onClick={()=>setStage(stage==='media'?'details':'media')}>{stage==='media'?'Next: caption & audience':'Back to media'}</Button><span className="muted">{draft.caption.length.toLocaleString()} / 2,200</span><Button busy={busy} type="submit"><Send size={16}/>Publish {type}</Button></div>
  </form>
 </section>;
}
