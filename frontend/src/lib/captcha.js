export function captchaImage(value){return typeof value==='string' && value.length<=180000 && /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:null;}
export function readableCaptcha(challenge){return !challenge?.requiresCaptcha || !!(typeof challenge.display==='string' && challenge.display.trim()) || !!captchaImage(challenge.image);}
