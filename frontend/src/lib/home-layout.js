export const HOME_SECTIONS=['stories','reminders','classes','shortcuts','notices','reels','events'];
export const HOME_LABELS={stories:'Stories',reminders:'Live reminders',classes:'Attendance & today’s classes',shortcuts:'Academic shortcuts',notices:'College updates',reels:'Reels',events:'Campus events'};
export function homeLayout(value={}){
 const order=[...new Set([...(Array.isArray(value.order)?value.order:[]),...HOME_SECTIONS])].filter(x=>HOME_SECTIONS.includes(x));
 return {order,hidden:[...new Set(Array.isArray(value.hidden)?value.hidden:[])].filter(x=>HOME_SECTIONS.includes(x))};
}
