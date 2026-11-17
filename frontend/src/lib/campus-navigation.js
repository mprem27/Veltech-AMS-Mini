export function campusPhoneTab(path=''){
 const page=String(path).split('/').filter(Boolean)[0] || 'home';
 if(['community','connections','members','reels','stories','feed'].includes(page) || path.startsWith('/profile/social/'))return 'community';
 if(['academics','attendance','timetable','course-registration','schedules'].includes(page))return 'academics';
 return ['home','events','more'].includes(page)?page:'more';
}
export function showLoginInstallLink({native=false,standalone=false}={}){return !native && !standalone;}
