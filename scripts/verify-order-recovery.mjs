import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { parseOrdersPage, ordersHref } from "../lib/customer-orders.ts";

const moduleSource = s => "data:text/javascript," + encodeURIComponent(s);
const modules = {
  "next/server": moduleSource("export const NextResponse = class extends Response {static json(data,options){return new NextResponse(JSON.stringify(data), options)}}; export const after = fn => {globalThis.testState.afterCalls++; void fn;};"),
  "@supabase/supabase-js": moduleSource("export const createClient = () => globalThis.testState.service;"),
  "@/lib/supabase/server": moduleSource("export const createClient = async () => ({auth:{getUser:async()=>({data:{user:globalThis.testState.user},error:null})},from:()=>({select:()=>({eq:()=>({single:async()=>({data:{role:globalThis.testState.role},error:null})})})})});"),
  "@/lib/notify-admins": moduleSource("export const notifyAdminsOfReceipt = async () => {};"),
  "@/lib/store-hours": moduleSource("export const getMalaysiaDateTime = () => ({date:'2026-12-27'});"),
};
registerHooks({resolve(specifier, context, next) {
  return modules[specifier] ? {url: modules[specifier],shortCircuit:true} : next(specifier,context);
}});
const {GET,POST} = await import("../app/api/payments/route.ts");
const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const order = "00000000-0000-4000-8000-000000000003";
const hash = "a".repeat(64);

process.env.NEXT_PUBLIC_SUPABASE_URL="https://example.invalid";
process.env.SUPABASE_SECRET_KEY="fake-test-secret";
process.env.NODE_ENV="development";
process.env.PAYMENT_TEST_MODE="true";
process.env.PAYMENT_LIVE_ENABLED="false";
let queries = 0, writes = 0, reads = 0;
globalThis.testState = {
  role: "customer", user: null, date: "2026-12-27", afterCalls: 0, status: "awaiting_payment",
  service: {
    from(table) {
      assert.equal(table,"orders");
      const filters = {};
      return {
        select(fields) { assert.equal(fields,"request_hash"); return this; },
        eq(key, value) { filters[key]=value; return this; },
        async maybeSingle() {
          queries++;
          return {data: filters.id === order && filters.customer_id === a ? {request_hash:hash} : null,error:null};
        },
      };
    },
    async rpc(name,args) {
      assert.equal(args.p_customer_id,a);
      assert.equal(args.p_order_id,order);
      assert.equal(args.p_request_hash,hash);
      if (name === "get_payment_order") {
        reads++;
        return {data:{orderId:order,queueNumber:3,totalInSen:700,status:testState.status,orderDate:testState.date,isTest:false},error:null};
      }
      assert.equal(name,"submit_payment_receipt");
      assert.equal(args.p_is_test,true);
      writes++;
      return {data:{receiptId:order,receiptStatus:"submitted",orderStatus:"payment_submitted",isTest:true},error:null};
    },
    storage:{from(){return {upload: async()=>({error:null})}}},
  },
};
const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aT+0AAAAASUVORK5CYII=", "base64");
function request(method = "GET", id = order) {
  return new Request("http://localhost:3000/api/payments", {
    method, headers: {"x-order-id":id, "content-type":"image/png"},
    ...(method === "POST" ? {body: image} : {}),
  });
}
assert.equal((await GET(request())).status,401);
assert.equal((await POST(request("POST"))).status,401);
assert.equal(queries,0);
testState.user={id:b};
assert.equal((await GET(request())).status,404);
assert.equal((await POST(request("POST"))).status,404);
assert.equal(reads,0);
assert.equal(writes,0);
testState.user={id:a};
testState.role="admin";
assert.equal((await GET(request())).status,404);
testState.role="customer";
const response=await GET(request());
assert.equal(response.status,200);
const payload=await response.json();
assert.equal(payload.order.orderId,order);
assert.equal(payload.mode,"test");
assert.equal(payload.pickupDatePassed,false);
assert.equal(JSON.stringify(payload).includes(hash),false);
assert.equal((await POST(request("POST"))).status,200);
assert.equal(writes,1);
assert.equal(testState.afterCalls,1);
testState.status="completed";
assert.equal((await POST(request("POST"))).status,409);
assert.equal(writes,1);
testState.date="2026-12-26";
process.env.PAYMENT_TEST_MODE="false";
process.env.PAYMENT_LIVE_ENABLED="true";
process.env.PAYMENT_MERCHANT_NAME="Mock stall";
const old=await (await GET(request())).json();
assert.equal(old.pickupDatePassed,true);
assert.equal(old.qrPath,null);
assert.equal(parseOrdersPage("abc"),1);
assert.equal(parseOrdersPage("3"),3);
assert.equal(ordersHref("past",2),"/account/orders?view=past&page=2");
console.log("PASS: payment recovery without browser token, guest/foreign/admin denial, receipt upload ownership, expired pickup QR suppression and history pagination.");
