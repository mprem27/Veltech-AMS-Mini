import {isNativeShell} from './native-app.js';

export function nativeAcademicRoute(path){
 return isNativeShell() && (path==='/' || /^\/(?:academics|attendance|timetable|course-registration|connections)(?:\/|$)/.test(path));
}

export function requiresWebAcademicConnection(path){
 return isNativeShell() && /^\/(?:portal|academics)(?:\/|\?|$)/.test(path);
}
