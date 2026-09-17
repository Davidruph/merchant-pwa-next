import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const port=3197;
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port',String(port)],{stdio:['ignore','pipe','pipe']});
let output='';
server.stdout.on('data',chunk=>{output+=chunk;});
server.stderr.on('data',chunk=>{output+=chunk;});
try {
 for(let i=0;i<100&&!output.includes('Ready in');i++){
  if(server.exitCode!==null)throw new Error('Test server exited before startup.');
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 assert.match(output,/Ready in/);
 for(const path of ['/merchant','/merchant?view=orders','/onboarding','/merchant/export']){
  const response=await fetch(`http://localhost:${port}${path}`,{redirect:'manual'});
  assert.equal(response.status,307,path);
  assert.equal(new URL(response.headers.get('location'),`http://localhost:${port}`).pathname,'/login',path);
  assert.match(response.headers.get('cache-control'),/no-store/);
  console.log(`PASS signed-out redirect: ${path}`);
 }
 const login=await fetch(`http://localhost:${port}/login`);
 assert.equal(login.status,200);assert.match(await login.text(),/Send sign-in code/);
 console.log('PASS login form renders');
 const cancelled=await fetch(`http://localhost:${port}/auth/callback?error=access_denied`,{redirect:'manual'});
 assert.equal(cancelled.status,307);assert.match(cancelled.headers.get('location'),/\/login\?error=oauth$/);
 console.log('PASS OAuth cancellation redirect');
 const invalid=await fetch(`http://localhost:${port}/o/not-a-token`);
 assert.match(await invalid.text(),/This record isn’t available/);
 console.log('PASS invalid public token shows not-found screen');
} finally {
 server.kill('SIGTERM');
}
