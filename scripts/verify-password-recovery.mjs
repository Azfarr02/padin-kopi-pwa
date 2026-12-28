import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const url = s => "data:text/javascript," + encodeURIComponent(s);
const imports = {
  "next/navigation": url("export function redirect(path){throw new Error('REDIRECT:'+path)}"),
  "@/lib/supabase/server": url("export async function createClient(){return {auth:globalThis.mockAuth}}"),
};
registerHooks({resolve(specifier, context, next) {
  return imports[specifier] ? {url: imports[specifier], shortCircuit: true} : next(specifier, context);
}});
const {sendRecoveryCode, resetPassword} = await import("../app/forgot-password/actions.ts");
const idle = {status:"idle"};
const email = "test@example.invalid";
let verified = false, updated = 0, sent = 0, updateFails = false, cleanup = [];
globalThis.mockAuth = {
  async resetPasswordForEmail(input) {
    sent++;
    assert.equal(input,email);
    return {error:null};
  },
  async verifyOtp(input) {
    assert.equal(input.type,"recovery");
    if (!verified) return {data:{user:null,session:null},error:{code:"otp_expired"}};
    return {data:{user:{email:input.email},session:{access_token:"fake"}},error:null};
  },
  async updateUser({password}) {
    updated++;
    assert.equal(password,"Mock-test-password-123");
    return {error:updateFails?{code:"weak_password"}:null};
  },
  async signOut({scope}) {cleanup.push(scope);return {error:null};},
};

function form(values) {
  const f = new FormData();
  for (const [k,v] of Object.entries(values)) f.set(k,v);
  return f;
}
const good = {email,code:"123456",password:"Mock-test-password-123",confirmPassword:"Mock-test-password-123"};
assert.deepEqual(await sendRecoveryCode(idle,form({email:"bad"})),{status:"invalid_email"});
assert.equal(sent,0);
assert.deepEqual(await sendRecoveryCode(idle,form({email})),{status:"sent"});
assert.equal(sent,1);
assert.deepEqual(await resetPassword(idle,form({...good,code:"abc"})),{status:"invalid_code"});
assert.deepEqual(await resetPassword(idle,form({...good,password:"short"})),{status:"invalid_password"});
assert.deepEqual(await resetPassword(idle,form({...good,confirmPassword:"incorrect"})),{status:"mismatch"});
assert.deepEqual(await resetPassword(idle,form(good)),{status:"invalid_code"});
assert.equal(updated,0);
verified=true;
updateFails=true;
assert.deepEqual(await resetPassword(idle,form(good)),{status:"failed"});
assert.equal(cleanup.at(-1),"local");
updateFails=false;
await assert.rejects(()=>resetPassword(idle,form(good)),/REDIRECT:\/login\?reset=success/);
assert.equal(cleanup.at(-1),"global");
assert.equal(updated,2);
console.log("PASS: recovery request, input validation, invalid-code denial, password update, and recovery session cleanup.");
