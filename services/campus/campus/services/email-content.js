import sanitizeHtml from 'sanitize-html';
import {fail} from '../security.js';
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function emailContent({body='',format='text',html='',links=[]}={}){
 if(!['text','html'].includes(format) || typeof body!=='string' || body.length>6000 || typeof html!=='string' || html.length>50000 || !Array.isArray(links) || links.length>10)fail(400,'Use a text or HTML message with up to 10 links.');
 const safeLinks=links.map(item=>{if(!item || typeof item!=='object' || typeof item.url!=='string')fail(400,'Enter valid message links.');let url;try{url=new URL(item.url);}catch{fail(400,'Enter valid message links.');}if(!['https:','http:','mailto:'].includes(url.protocol) || url.username || url.password || url.href.length>2000 || typeof item.label!=='string' || !item.label.trim() || item.label.length>120)fail(400,'Enter a link label and a public web or mail address.');return {label:item.label.trim(),url:url.href};});
 const clean=format==='html'?sanitizeHtml(html,{
  allowedTags:['p','div','span','br','strong','b','em','i','u','s','h1','h2','h3','h4','ul','ol','li','blockquote','hr','a','table','thead','tbody','tr','th','td'],
  allowedAttributes:{a:['href','title'],table:['style'],th:['style','colspan','rowspan'],td:['style','colspan','rowspan'],'*':['style']},
  allowedSchemes:['https','http','mailto'],allowProtocolRelative:false,
  allowedStyles:{'*':{'color':[/^#[0-9a-f]{3,8}$/i,/^[a-z]+$/i],'background-color':[/^#[0-9a-f]{3,8}$/i],'text-align':[/^(left|center|right)$/],'font-weight':[/^(normal|bold|[1-9]00)$/],'font-size':[/^\d{1,2}(px|pt)$/],'padding':[/^\d{1,2}px$/],'border':[/^\dpx solid #[0-9a-f]{3,8}$/i]}},
  enforceHtmlBoundary:true
 }):'';
 const extracted=sanitizeHtml(clean.replace(/<\/(?:p|div|li|h[1-4]|tr)>|<br\s*\/?>/gi,'\n'),{allowedTags:[],allowedAttributes:{}}).replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
 const text=(body.trim() || extracted).slice(0,6000);if(!text || format==='html' && !extracted)fail(400,'Enter readable message content.');
 return {body:text,format,html:clean,links:safeLinks};
}
export function emailWithLinks(content){
 const suffix=content.links?.length?'\n\n'+content.links.map(link=>`${link.label}: ${link.url}`).join('\n'):'';
 return {text:content.body+suffix,...(content.format==='html'?{html:content.html+(content.links?.length?'<ul>'+content.links.map(link=>`<li><a href="${escape(link.url)}">${escape(link.label)}</a></li>`).join('')+'</ul>':'')}: {})};
}
