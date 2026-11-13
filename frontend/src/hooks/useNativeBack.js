import {useEffect,useRef} from 'react';
import {registerNativeBack} from '../lib/native-back.js';
export default function useNativeBack(handle,enabled=true,priority=0){const latest=useRef(handle);latest.current=handle;useEffect(()=>enabled?registerNativeBack(globalThis.window,()=>latest.current?.(),priority):undefined,[enabled,priority]);}
