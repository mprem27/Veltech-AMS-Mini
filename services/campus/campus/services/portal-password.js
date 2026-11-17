import {campusRole} from '../policy.js';
// Legacy university students must not enter through a cached campus password.
export const requiresUniversitySignIn=user=>user?.portalOnly===true || user?.role==='student' && campusRole(user)==='student' && (!!user.portalPrincipal || /^vtu[0-9]{3,12}@veltech\.edu\.in$/i.test(user.email || ''));
// This verifies an existing application binding, not a new university session.
export function verifiedPortalStudent(user){
 return user?.portalOnly===true && user.isActive!==false && user.role==='student' && campusRole(user)!=='admin'
  && /^vtu[0-9]{3,12}$/i.test(user.portalPrincipal || '') && !!user.portalPrincipalVerifiedAt
  && /^[a-f0-9]{24}$/i.test(user.portalAcademicId || '');
}
export const canUsePortalPassword=user=>verifiedPortalStudent(user) && !!user.portalPasswordSetAt;
