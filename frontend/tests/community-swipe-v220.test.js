import test from 'node:test';
import assert from 'node:assert/strict';
import {horizontalDestination} from '../src/lib/community-swipe.js';
test('community swipe accepts deliberate horizontal movement and preserves vertical scrolling',()=>{
 const options={left:'/reels',right:'/connections'},start={x:120,y:100};
 assert.equal(horizontalDestination(start,{x:10,y:110},options),'/reels');
 assert.equal(horizontalDestination(start,{x:240,y:110},options),'/connections');
 assert.equal(horizontalDestination(start,{x:10,y:240},options),null);
 assert.equal(horizontalDestination(start,{x:90,y:102},options),null);
 assert.equal(horizontalDestination(null,start,options),null);
});
