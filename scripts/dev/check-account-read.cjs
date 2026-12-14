// Run only selected functions against an isolated in-memory fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const html = fs.readFileSync(path.join(__dirname,'../../docs/index.html'),'utf8');
function part(from, to) {
  const a=html.indexOf(from), b=html.indexOf(to,a+1);
  assert(a>=0 && b>a);
  return html.slice(a,b);
}
const code=part('function getUsers(){','function saveUsers(')
  +part('async function hashPassword(','async function doPasswordSignup(');
let users=[], started=0;
const writes=[];
const inputs={'login-id':{value:'fixture'},'login-pw-field':{value:'local example only'}};
const ctx=vm.createContext({
  DB:{g:(key,def)=>key==='users'?users:def,s:(key,val)=>writes.push([key,val])},
  FB:{url:null},document:{getElementById:id=>inputs[id]},
  showAuthError:()=>{},startApp:()=>started++,ME:null,TextEncoder,crypto:webcrypto
});
vm.runInContext(code,ctx,{timeout:1500});
(async()=>{
  assert.equal(ctx.getUsers().length,0);
  assert.equal(writes.length,0);
  const passwordHash=await ctx.hashPassword(inputs['login-pw-field'].value);
  users=[{username:'fixture',id:'one',role:'OWNER',passwordHash},
         {username:'member',id:'two',role:'PARTNER',kakaoId:'example'}];
  const previous=JSON.stringify(users);
  assert.deepEqual(ctx.getUsers(), users);
  await ctx.doPasswordLogin();
  assert.equal(started,1);
  assert.equal(ctx.ME, users[0]);
  assert.deepEqual(writes,[['sid','one']]);
  inputs['login-pw-field'].value='wrong';
  ctx.ME=null;
  await ctx.doPasswordLogin();
  assert.equal(ctx.ME,null);
  assert.equal(started,1);
  assert.equal(JSON.stringify(users),previous);
  assert.equal(writes.length,1);
  console.log('PASS empty device, read-only accounts, valid login, wrong password, stored role and linked record');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
