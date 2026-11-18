import {Children,Fragment} from 'react';
// Use a switch only for an actual on/off choice. Other preferences stay explicit.
export default function ChoiceSelect({children,value,onChange,disabled=false,id,...props}){
 const flatten=items=>Children.toArray(items).flatMap(child=>child.type===Fragment?flatten(child.props.children):[child]);
 const options=flatten(children).filter(child=>child?.props).map(child=>({value:child.props.value??child.props.children,label:child.props.children,disabled:child.props.disabled}));
 const off=options.find(option=>['off','false','disabled','no'].includes(String(option.value))),on=options.find(option=>option!==off);
 if(options.length===2&&off){const active=String(value)===String(on.value);return <div className="setting-switch-row"><span>{active?on.label:off.label}</span><button {...props} id={id} type="button" role="switch" aria-checked={active} aria-label={props['aria-label'] || 'Change preference'} disabled={disabled||on.disabled||off.disabled} onClick={()=>onChange?.({target:{value:active?off.value:on.value}})}><i/></button></div>;}
 return <div {...props} id={id} className="setting-choice-group" style={{'--choice-count':Math.min(options.length,3)}} role="group">{options.map(option=><button type="button" key={String(option.value)} disabled={disabled||option.disabled} aria-pressed={String(value)===String(option.value)} onClick={()=>onChange?.({target:{value:option.value}})}>{option.label}</button>)}</div>;
}
