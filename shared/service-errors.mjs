// Transport/proxy pages and implementation details are never user instructions.
export function safeServiceMessage(value,fallback='The request could not be completed. Please retry.'){
 if(typeof value!=='string' || !value.trim() || value.length>600 || /<\/?(?:html|body|script|pre)|traceback|stack trace|\bat \S+\s*\([^)]*:\d+|\b(?:SELECT|INSERT INTO|UPDATE)\s+\w+|(?:[A-Z]:\\|\/app\/|node_modules\/)|(?:password|token|secret)\s*[=:]|https?:\/\/[^\s]+:[0-9]{2,5}/i.test(value))return fallback;
 return value;
}
export function connectionMessage(status){
 if(status===429)return 'Too many requests. Please wait a moment and try again.';
 if([502,503,504,520,521,522,523,524].includes(status))return 'The service is temporarily unavailable. Your saved records are safe. Please try again shortly.';
 return 'The request could not be completed. Please retry.';
}
