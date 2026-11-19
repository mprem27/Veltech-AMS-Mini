import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import {isNativeShell} from './lib/native-app.js';
import 'bootstrap/dist/css/bootstrap-grid.min.css';
import 'bootstrap/dist/css/bootstrap-utilities.min.css';
import './frameworks.css';
import './styles.css';
import './premium.css';
import './release-v14.css';
import './release-v15.css';
import './release-v16.css';
import './release-v17-mobile.css';
import './veltech-brand-v18.css';
import './login-welcome.css';
import '@fontsource-variable/manrope';
import './mobile-campus-v22.css';
import './mobile-campus-v23.css';
import './mobile-campus-v232.css';
import './mobile-campus-v233-college.css';
import './student-clarity.css';
import './student-home-v234.css';
import './native-motion-v235.css';
import './veltech-splash.css';
import './live-sync.css';
import './release-v236.css';
import './community-v221.css';
import './community-studio-v213.css';
import './android-social-v214.css';
import './admin-studio-v213.css';
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);

if (import.meta.env.PROD && !isNativeShell() && 'serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(registration=>{const available=()=>{if(registration.waiting)window.dispatchEvent(new CustomEvent('campus-update-available',{detail:registration.waiting}));};available();registration.addEventListener('updatefound',()=>{const worker=registration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)available();});});void registration.update().catch(()=>{});}).catch(()=>{}));

import './campus-social-v215.css';
import './release-v111.css';
import './release-v112.css';
if(isNativeShell())document.documentElement.dataset.nativeShell='true';

import './release-v113.css';

import './release-v134.css';

import './release-v121.css';
import './release-v122.css';

import './media-studio-v123.css';

import './release-v124.css';
import './release-v125.css';
