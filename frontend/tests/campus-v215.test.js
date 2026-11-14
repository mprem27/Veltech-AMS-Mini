import test from 'node:test';
import assert from 'node:assert/strict';
import {homeLayout,HOME_SECTIONS} from '../src/lib/home-layout.js';
import {normalizePreferences} from '../src/lib/preferences.js';
import {earnedCreditTotal} from '../src/lib/credit-total.js';
import {academicContentKey,nextAcademicRefreshAt,startAcademicRefresh} from '../src/lib/workspace-loader.js';
import {browserFixture,settle} from './helpers/jsx.js';

test('home layout retains chosen order and visibility without duplicate or unknown sections',()=>{
 const value=normalizePreferences({homeLayout:{order:['reels','stories','reels','invalid'],hidden:['classes','classes','invalid']},showHomeReels:true});
 assert.deepEqual(value.homeLayout.order.slice(0,2),['reels','stories']);assert.equal(value.homeLayout.order.length,HOME_SECTIONS.length);assert.deepEqual(value.homeLayout.hidden,['classes']);assert.equal(value.showHomeReels,true);assert.deepEqual(homeLayout(value.homeLayout),value.homeLayout);
});
test('published earned-credit totals take priority over overlapping course and bucket reports',()=>{
 const rows=[{courseCode:'CS1',earnedCredits:4},{rowType:'category',earnedCredits:120}];assert.deepEqual(earnedCreditTotal(rows,[{label:'Total credits earned',value:'144'}]),{value:144,source:'Published AMS total'});
});
test('credit totals do not double count repeated courses or invent missing values',()=>{
 assert.equal(earnedCreditTotal([{courseCode:'CS1',earnedCredits:4},{courseCode:'CS1',earnedCredits:4},{courseCode:'CS2',earnedCredits:3}]).value,7);
 assert.equal(earnedCreditTotal([{courseCode:'CS1',earnedCredits:4},{courseCode:'CS2'}]).value,null);
 assert.equal(earnedCreditTotal([],[{label:'Total credits earned',value:100},{label:'Total credits earned',value:120}]).value,null);
});
test('legacy primary and secondary successful commits invalidate a saved workspace; progress alone does not',()=>{
 assert.notEqual(academicContentKey({lastSuccessAt:'2026-11-12'}),academicContentKey({lastSuccessAt:'2026-11-13'}));
 assert.notEqual(academicContentKey({secondaryResults:{state:'available',attemptedAt:'one'}}),academicContentKey({secondaryResults:{state:'available',attemptedAt:'two'}}));
 assert.equal(academicContentKey({lastAttemptAt:'one'}),academicContentKey({lastAttemptAt:'two'}));
});
test('stale academic data refreshes promptly, fresh data waits, and future source clocks cannot postpone forever',()=>{
 const now=Date.parse('2026-11-13T10:00:00Z'),interval=120000;
 assert.equal(nextAcademicRefreshAt({lastSuccessAt:'2026-11-12'},interval,now),now);
 assert.equal(nextAcademicRefreshAt({lastSuccessAt:'2026-11-13T10:00:00Z'},interval,now),now+interval);
 assert.equal(nextAcademicRefreshAt({lastSuccessAt:'2099-01-01'},interval,now),now+interval);
});
test('an older snapshot returned during a commit is retried instead of being marked current',async()=>{
 const browser=browserFixture(),tasks=new Map();let serial=0,reads=0,snapshot={contentVersion:'old'},clock=0;
 const status={state:'syncing',contentVersion:'new'},stop=startAcademicRefresh({getSnapshotStatus:()=>snapshot,initialStatus:status,readStatus:async()=>status,readWorkspace:async()=>{reads++;return {syncStatus:{contentVersion:reads===1?'old':'new'}};},refreshSeconds:0,isCurrent:()=>true,onStatus(){},onWorkspace:overview=>{snapshot=overview.syncStatus;},documentTarget:browser.document,windowTarget:browser.window,schedule:(fn,delay)=>{tasks.set(++serial,{fn,delay});return serial;},unschedule:id=>tasks.delete(id),now:()=>clock});
 try{for(let i=0;i<2;i++){const [id,task]=tasks.entries().next().value;tasks.delete(id);clock+=task.delay;await task.fn();}assert.equal(reads,2);assert.equal(snapshot.contentVersion,'new');}finally{stop();browser.restore();}
});
test('returning from Android recent apps checks committed records without replaying login or source authentication',async()=>{
 const browser=browserFixture();let snapshot={contentVersion:'old'},reads=0,applied=0;
 const status={state:'idle',contentVersion:'new',sourceSession:{refreshAvailable:false}},stop=startAcademicRefresh({getSnapshotStatus:()=>snapshot,initialStatus:{state:'idle'},readStatus:async()=>{reads++;return status;},readWorkspace:async()=>({syncStatus:status}),refreshSeconds:120,isCurrent:()=>true,onStatus(){},onWorkspace:()=>{applied++;snapshot=status;},documentTarget:browser.document,windowTarget:browser.window,schedule:()=>1,unschedule(){},now:()=>200000});
 try{window.dispatchEvent(new Event('veltech:native-resume'));await settle();assert.equal(reads,1);assert.equal(applied,1);stop();window.dispatchEvent(new Event('veltech:native-resume'));await settle();assert.equal(reads,1);}finally{stop();browser.restore();}
});
