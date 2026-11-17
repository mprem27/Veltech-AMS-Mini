import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import postcss from 'postcss';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

// Resolve the actual matching navigation rules, importance, specificity and
// width conditions. This catches cross-stylesheet inset conflicts, not pixels.
async function navigationInsets(root,width){
 const main=await fs.readFile(path.join(root,'src/main.jsx'),'utf8');
 const files=[...main.matchAll(/import ['"]\.\/(.*?\.css)['"]/g)].map(match=>match[1]);
 files.push('community-v220.css'); // loaded with Community feed on navigation
 const values={},ranks={};let order=0;
 for(const file of [...new Set(files)]){
  const sheet=postcss.parse(await fs.readFile(path.join(root,'src',file),'utf8'));
  sheet.walkRules(rule=>{
   for(let parent=rule.parent;parent;parent=parent.parent){
    if(parent.type!=='atrule' || parent.name!=='media')continue;
    const max=/max-width\s*:\s*(\d+)px/.exec(parent.params),min=/min-width\s*:\s*(\d+)px/.exec(parent.params);
    if(max && width>Number(max[1]) || min && width<Number(min[1]))return;
   }
   for(const selector of rule.selectors){
    if(!/^(?:\[data-platform=android\]\s+)?(?:(?:\.community-app-header|\.campus-social-header)\s+)?\.community-switcher$/.test(selector))continue;
    const specificity=(selector.match(/\.|\[/g)||[]).length;
    rule.walkDecls(decl=>{
     const rank=(decl.important?1000000:0)+specificity*1000+(++order)/10000;
     if(rank>(ranks[decl.prop] || 0)){ranks[decl.prop]=rank;values[decl.prop]=decl.value;}
    });
   }
  });
 }
 return values;
}
test('Android community bottom navigation cannot stretch over search, feed and profile content',async()=>{
 const root=path.resolve(import.meta.dirname,'..');
 for(const width of [320,360,412,650,700]){
  const css=await navigationInsets(root,width);
  assert.equal(css.position,'fixed');assert.equal(css.bottom,'0');assert.equal(css.top,'auto');
  assert.match(css.height,/60px/);assert.equal(css['box-sizing'],'border-box');
 }
 if(process.env.COMMUNITY_CSS_BASELINE){
  const before=await navigationInsets(path.resolve(process.env.COMMUNITY_CSS_BASELINE),412);
  assert.equal(before.position,'fixed');assert.equal(before.top,'0');assert.equal(before.bottom,'0');
 }
});
test('a route render failure shows recovery actions and retry can recover without restarting the app',async()=>{
 const Boundary=(await loadJsx(new URL('../src/components/PageBoundary.jsx',import.meta.url))).default;
 let broken=true,view;const original=console.error;console.error=()=>{};
 function Page(){if(broken)throw new Error('Fixture implementation detail');return React.createElement('p',null,'Community is ready');}
 try{
  await act(async()=>{view=create(React.createElement(Boundary,null,React.createElement(Page)));});
  const text=JSON.stringify(view.toJSON());assert.match(text,/This page could not open/);assert.doesNotMatch(text,/Fixture implementation detail/);
  assert.equal(view.root.findByProps({href:'#/home'}).children.at(-1),'Campus home');
  broken=false;await act(async()=>view.root.findAllByType('button').find(button=>button.children.some(child=>child==='Retry page')).props.onClick());
  assert.match(JSON.stringify(view.toJSON()),/Community is ready/);
 }finally{await act(async()=>view?.unmount());console.error=original;}
});
