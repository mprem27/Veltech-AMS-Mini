import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React from 'react';
import {MemoryRouter} from 'react-router-dom';
import {renderToStaticMarkup} from 'react-dom/server';
import {transformWithOxc} from 'vite';
import {moduleUrl} from './helpers/jsx.js';

const campus=moduleUrl('export const useCampus=()=>({data:{events:[]}});');
const reactUrl=JSON.stringify(import.meta.resolve('react'));
const ui=moduleUrl(`import {createElement} from ${reactUrl};export function PageHeader({title,description}){return createElement("header",null,createElement("h1",null,title),createElement("p",null,description));}`);
const composer=moduleUrl(`import {createElement} from ${reactUrl};export const entityId=value=>String(value?.id||value?._id||value||"");export default function SocialComposer({initialType}){return createElement("output",{"data-compose-type":initialType});}`);
const file=new URL('../src/pages/SocialCreate.jsx',import.meta.url);
let source=(await fs.readFile(file,'utf8')).replace(/^import\s+['"]\.\/community-pages\.css['"];\s*$/m,'');
const replacements={'../context/CampusContext':campus,'../components/UI':ui,'../components/SocialComposer':composer};
source=source.replace(/from\s+(['"])([^'"]+)\1/g,(_match,_quote,path)=>`from ${JSON.stringify(replacements[path] || (path.startsWith('.')?new URL(path+(/\.(?:m?js|jsx)$/.test(path)?'':'.js'),file).href:import.meta.resolve(path)))}`);
const {code}=await transformWithOxc(source,file.pathname,{jsx:{runtime:'automatic'}});
const {default:SocialCreate}=await import(moduleUrl(code.replace(/from "react\/jsx-runtime"/g,`from ${JSON.stringify(import.meta.resolve('react/jsx-runtime'))}`)));

test('admin post and reel composer routes have the right type, title and return path',()=>{
 for(const [path,type,title] of [['/admin/posts/new','post','Publish a campus post'],['/admin/reels/new','reel','Publish a campus reel']]){
  const html=renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:[path]},React.createElement(SocialCreate,{admin:true})));
  assert.ok(html.includes(`<h1>${title}</h1>`));
  assert.ok(html.includes(`data-compose-type="${type}"`));
  assert.ok(html.includes('href="/management"'));
  assert.ok(html.includes('Back to administration'));
 }
});
