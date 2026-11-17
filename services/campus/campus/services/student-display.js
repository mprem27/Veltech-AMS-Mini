export function verifiedStudentMailbox(user){
 return user?.role==='student'&&user.portalPrincipalVerifiedAt&&/^vtu[0-9]{3,12}$/i.test(user.portalPrincipal||'')?user.portalPrincipal.toLowerCase()+'@veltech.edu.in':user?.email||'';
}
export function studentDefaultUsername(name,principal){
 const id=String(principal||'').toLowerCase();if(!/^vtu[0-9]{3,12}$/.test(id))return '';
 const first=String(name||'student').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/\s+/).find(x=>/[a-z]/.test(x))||'student';
 return (first.replace(/[^a-z0-9]/g,'')||'student').slice(0,Math.max(3,29-id.length))+'_'+id;
}
