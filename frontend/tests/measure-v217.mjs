import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx,moduleUrl} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const dependencies={'../lib/branding.js':new URL('../src/lib/branding.js',import.meta.url).href,'../lib/native-app.js':moduleUrl('export const isNativeShell=()=>false;export const getNativeRuntime=async()=>({});'),'../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{openingAnimation:true,motion:"system"}});'),'./HybridLogo':moduleUrl('export default ()=>null;'),'./CampusBackdrop':moduleUrl('export default ()=>null;')};
async function count(file){const values=new Map();globalThis.sessionStorage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};const {default:Launch}=await loadJsx(file,dependencies);let count=0;for(let i=0;i<3;i++){let tree;await act(async()=>{tree=create(React.createElement(Launch,null,'Campus'));});count+=tree.root.findAllByProps({'aria-label':'Opening Veltech mini'}).length;await act(async()=>tree.unmount());}return count;}
const before=await count(pathToFileURL(process.env.V217_BASELINE_FILE)),after=await count(new URL('../src/components/AppLaunch.jsx',import.meta.url));
const result={scenario:'Three actual React AppLaunch mounts in the same web tab storage; not a physical-device startup or FPS benchmark',baselineVersion:'2.1.5',updatedVersion:'2.1.7',baselineSplashPresentations:before,updatedSplashPresentations:after};
if(before!==3||after!==1)throw new Error('Unexpected launch regression');await fs.writeFile(new URL('../../docs/evidence/v2.1.7/interaction-metrics.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
