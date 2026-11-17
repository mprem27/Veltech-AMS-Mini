import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {default:ChoiceSelect}=await loadJsx(new URL('../src/components/ChoiceSelect.jsx',import.meta.url));
test('on-first binary preferences show the correct switch state and toggle off',async()=>{let view,value;try{await act(async()=>{view=create(React.createElement(ChoiceSelect,{value:'on',onChange:event=>value=event.target.value},[React.createElement('option',{value:'on',key:'on'},'Enabled'),React.createElement('option',{value:'off',key:'off'},'Disabled')]));});const control=view.root.findByProps({role:'switch'});assert.equal(control.props['aria-checked'],true);await act(async()=>control.props.onClick());assert.equal(value,'off');assert.equal(view.root.findAllByType('select').length,0);}finally{await act(async()=>view?.unmount());}});
test('non-boolean two-option settings remain explicit choices, including fragment children',async()=>{let view,value;try{await act(async()=>{view=create(React.createElement(ChoiceSelect,{value:'large',onChange:event=>value=event.target.value},React.createElement(React.Fragment,null,React.createElement('option',{value:'standard'},'Standard'),React.createElement('option',{value:'large'},'Larger text'))));});assert.equal(view.root.findAllByProps({role:'switch'}).length,0);const buttons=view.root.findAllByType('button');assert.equal(buttons[1].props['aria-pressed'],true);await act(async()=>buttons[0].props.onClick());assert.equal(value,'standard');}finally{await act(async()=>view?.unmount());}});
