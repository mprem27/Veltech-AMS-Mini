import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizedOverlay,framedMediaStyle} from '../src/lib/social-overlay.js';
test('quarter turns swap the fitted media box and keep uploaded contents within its frame',()=>{
 for(const angle of [0,90,180,270]){const value=framedMediaStyle({mediaRotation:angle,mediaFit:'contain'});assert.equal(value.width,angle%180?'100cqh':'100%');assert.equal(value.height,angle%180?'100cqw':'100%');assert.match(value.transform,new RegExp('rotate\\('+angle+'deg\\)'));assert.equal(value.objectFit,'contain');}
 assert.equal(normalizedOverlay({mediaRotation:17,mediaFit:'url(evil)'}).mediaRotation,0);
 assert.equal(framedMediaStyle({mediaRotation:90,mediaFit:'cover'}).objectFit,'cover');
});
