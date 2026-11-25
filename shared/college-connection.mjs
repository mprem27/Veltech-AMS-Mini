// The source address is fixed. Never put credentials or session tokens in it.
export const OFFICIAL_AMS_URL='https://ams.veltech.edu.in/Login.aspx';
export const COLLEGE_ACCESS_MESSAGE='The college portal is refusing this server connection. Please try again later or contact the app administrator.';
export const SAVED_COLLEGE_MESSAGE='The college connection is restricted. Your last successfully synced records remain available. Open official AMS in your browser to view current records.';
export function isCollegeAccessRestricted(error){
 return error?.status===503 && error.message===COLLEGE_ACCESS_MESSAGE;
}
export function collegeAccessError(){
 return Object.assign(new Error(COLLEGE_ACCESS_MESSAGE),{status:503});
}
