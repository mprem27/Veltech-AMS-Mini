import {useLocation} from 'react-router-dom';
import {nativeAcademicRoute} from '../lib/academic-access.js';

// Sharing an APK must not start private account hydration or require sign-in.
export default function AppEntry({children,installPage,academicPage}){
 const {pathname}=useLocation();
 if(pathname==='/install')return installPage;
 if(pathname==='/academic-workspace' || nativeAcademicRoute(pathname))return academicPage;
 return children;
}
