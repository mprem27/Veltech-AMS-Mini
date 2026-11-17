export function verifiedStudentPrincipal(user){
 return user?.role==='student'&&user.portalOnly===true&&user.portalPrincipalVerifiedAt&&/^[a-f0-9]{24}$/i.test(String(user.portalAcademicId||''))&&/^vtu\d{3,12}$/i.test(String(user.portalPrincipal||''))?user.portalPrincipal.toLowerCase():'';
}
export function studentEmail(user){const principal=verifiedStudentPrincipal(user);return principal?`${principal}@veltech.edu.in`:user?.email||'';}
export function defaultStudentUsername(name,principal){
 if(!/^vtu\d{3,12}$/i.test(principal||''))throw new Error('A verified university number is required.');
 const words=String(name||'student').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean),short=(words.find(x=>x.length>1)||words[0]||'student').slice(0,12);
 return `${short}_${principal.toLowerCase()}`.slice(0,30);
}
