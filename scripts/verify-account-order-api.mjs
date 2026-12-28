import { registerHooks } from "node:module";
import assert from "node:assert/strict";
const make = s => "data:text/javascript," + encodeURIComponent(s);
const map = {
  "next/server": make("export const NextResponse = {json: (body, options) => Response.json(body, options)};"),
  "@supabase/supabase-js": make("export const createClient = () => ({ rpc: (...args) => globalThis.mock.rpc(...args) });"),
  "@/lib/supabase/server": make("export const createClient = async () => ({ auth: {getUser: async () => ({ data: { user: globalThis.mock.user }, error: null })}, from: () => ({select: () => ({eq: () => ({single: async () => ({data: globalThis.mock.profile,error:null})})})}) });"),
  "@/lib/account-fields": new URL("../lib/account-fields.ts", import.meta.url).href,
};
registerHooks({resolve(specifier, context, next) {
  return map[specifier] ? {url: map[specifier],shortCircuit:true} : next(specifier,context);
}});
const {POST} = await import("../app/api/orders/route.ts");
const account = "00000000-0000-4000-8000-000000000001";
const requestId = "00000000-0000-4000-8000-000000000002";
const body = {
  requestId, accountId:account, customerName:"Test Customer", customerPhone:"0123456789",
  orderDate:"2026-12-27", pickupMode:"asap", pickupTime:null,
  items:[{slug:"kopi",quantity:1,lessIce:false,lessSweet:false,expectedPriceInSen:600}]
};
const send = (payload = body) => POST(new Request("http://localhost:3000/api/orders", {
  method:"POST", headers:{"content-type":"application/json",origin:"http://localhost:3000"},body:JSON.stringify(payload)
}));
process.env.NEXT_PUBLIC_SUPABASE_URL="https://example.invalid";
process.env.SUPABASE_SECRET_KEY="mock";
let calls=0;
globalThis.mock={user:null,profile:null,rpc:async (name,args)=>{
  calls++;
  assert.equal(name,"create_order"); assert.equal(args.p_customer_id,account);
  assert.equal(args.p_customer_name,"Test Customer"); assert.equal(args.p_customer_phone,"0123456789");
  return {data:{orderId:requestId,queueNumber:1,totalInSen:600,status:"awaiting_payment",orderDate:body.orderDate},error:null};
}};
assert.equal((await send()).status,401);
mock.user={id:"00000000-0000-4000-8000-000000000003"};
assert.equal((await send()).status,409);
mock.user={id:account};
mock.profile={role:"admin",display_name:"Test Customer",phone:"0123456789"};
assert.equal((await send()).status,403);
mock.profile={role:"customer",display_name:"Test Customer",phone:null};
assert.equal((await send()).status,409);
mock.profile.phone="0123456789";
assert.equal((await send({...body,customerName:"Tampered Name"})).status,409);
assert.equal(calls,0);
assert.equal((await send()).status,200);
assert.equal(calls,1);
console.log("PASS: API rejects guests, switched accounts, admins, incomplete and tampered profiles; authenticated profile passed to transaction.");
