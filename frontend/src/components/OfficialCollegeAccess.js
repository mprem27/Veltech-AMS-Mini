import {ExternalLink} from 'lucide-react';
import {createElement as h} from 'react';
import {OFFICIAL_AMS_URL} from '../../../shared/college-connection.mjs';
export default function OfficialCollegeAccess(){
 return h('div',{className:'college-browser-access'},
  h('p',{className:'muted'},'Open the official portal to view current records. Records in this app keep their last successful sync time.'),
  h('a',{className:'button secondary',href:OFFICIAL_AMS_URL,target:'_blank',rel:'noopener noreferrer'},'Open official AMS',h(ExternalLink,{size:16})));
}
