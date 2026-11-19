import {safeServiceMessage} from '../../../shared/service-errors.mjs';
export function retryUniversityChallenge(error){
 return [400,409].includes(error?.status) && /captcha|challenge|verification (?:failed|expired|code|answer|was not)|verification.*reload/i.test(error.message || '');
}
export function loginErrorMessage(error){
 const fallback='The sign-in service is temporarily unavailable. Please retry shortly. Your saved account has not been removed.';
 const message=safeServiceMessage(error?.message,fallback);
 if(error?.status>=500 && /configur|encryption|database|mongo|sql|service.key|internal|persistent.*key|\w+\.(?:js|py|ts):\d+/i.test(message))return 'The sign-in service needs an administrator’s attention. Please retry after the service is restored.';
 return message || fallback;
}
