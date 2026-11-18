import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
test('renderer recovery resumes once and bounds repeated failures including clock resets',async()=>{
 const out=await mkdtemp(path.join(tmpdir(),'renderer-v123-'));
 try{await writeFile(path.join(out,'RecoveryTest.java'),`import in.velstudents.veltechams.RendererRecovery; public class RecoveryTest { public static void main(String[] args) { if(!RendererRecovery.permits(100,-1)||RendererRecovery.permits(101,100)||RendererRecovery.permits(60099,100)||!RendererRecovery.permits(60100,100)||RendererRecovery.permits(50,100)||RendererRecovery.permits(-1,-1)) throw new AssertionError(); } }`);
 const source=fileURLToPath(new URL('../native-template/app/src/main/java/in/velstudents/veltechams/RendererRecovery.java',import.meta.url));
 const compile=spawnSync('javac',['-d',out,source,path.join(out,'RecoveryTest.java')],{encoding:'utf8'});assert.equal(compile.status,0,compile.stderr);
 const run=spawnSync('java',['-cp',out,'RecoveryTest'],{encoding:'utf8'});assert.equal(run.status,0,run.stdout+run.stderr);
 }finally{await rm(out,{recursive:true,force:true});}
});
