import test from 'node:test';
import assert from 'node:assert/strict';
import {campusPhoneTab,showLoginInstallLink} from '../src/lib/campus-navigation.js';
import {newerInstalledAndroid,ANDROID_PACKAGE_ID} from '../src/lib/app-release.js';
test('campus navigation highlights Community throughout its social views',()=>{
 for(const route of ['/community','/community/create','/connections','/members/fixture','/reels','/reels/create','/stories/archive','/profile/social/edit'])assert.equal(campusPhoneTab(route),'community',route);
 for(const [route,tab] of [['/home','home'],['/attendance','academics'],['/academics','academics'],['/timetable','academics'],['/events/fixture','events'],['/settings','more'],['/profile','more']])assert.equal(campusPhoneTab(route),tab,route);
});
test('login offers installation only in a regular browser',()=>{
 assert.equal(showLoginInstallLink({}),true);
 for(const state of [{native:true},{standalone:true},{native:true,standalone:true}])assert.equal(showLoginInstallLink(state),false);
});
test('an Android update prompt requires a known older installation of the same package',()=>{
 const release={available:true,packageId:ANDROID_PACKAGE_ID,versionCode:20324};
 assert.equal(newerInstalledAndroid(release,{installed:true,versionCode:20323}),true);
 for(const installed of [{installed:false,versionCode:20323},{installed:true,versionCode:null},{installed:true,versionCode:20324},{installed:true,versionCode:20325}])assert.equal(newerInstalledAndroid(release,installed),false);
 assert.equal(newerInstalledAndroid({...release,available:false},{installed:true,versionCode:20323}),false);
 assert.equal(newerInstalledAndroid({...release,packageId:'different.package'},{installed:true,versionCode:20323}),false);
});
