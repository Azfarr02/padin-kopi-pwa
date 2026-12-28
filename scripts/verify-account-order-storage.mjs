import assert from "node:assert/strict";
import {
  activateOrderAccount,
  getReceiptSnapshot,
  parseReceipt,
  submitOrder,
  clearFinishedOrder,
  OrderRejectedError,
} from "../lib/order-request.ts";

const storage = new Map();
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key),
  },
});
globalThis.window = new EventTarget();

const a = "00000000-0000-4000-8000-000000000001";
const b = "00000000-0000-4000-8000-000000000002";
const draft = {
  customerName: "Test Customer",
  customerPhone: "0123456789",
  orderDate: "2026-12-27",
  pickupMode: "asap",
  pickupTime: null,
  items: [{ slug: "kopi", quantity: 1, lessIce: false, lessSweet: false, expectedPriceInSen: 600 }],
};

let mode = "success";
let requests = [];
globalThis.fetch = async (url, options) => {
  assert.equal(url, "/api/orders");
  const body = JSON.parse(options.body);
  requests.push(body);
  if (mode === "network") throw new TypeError("offline");
  if (mode === "reject") return Response.json({ error: "Closed", rejected: true }, { status: 409 });
  return Response.json({ order: {
    orderId: body.accountId === a ? "order-a" : "order-b",
    queueNumber: 1,
    totalInSen: 600,
    status: "awaiting_payment",
    orderDate: body.orderDate,
  } });
};

storage.set("padin-order-receipt-v1", "legacy data");
activateOrderAccount(a);
assert.equal(getReceiptSnapshot(), null);
mode = "network";
await assert.rejects(() => submitOrder(draft, a), /interrupted/);
const firstKey = requests.at(-1).requestId;
assert.ok(storage.get("padin-pending-order-v2:" + a));
activateOrderAccount(b);
assert.equal(getReceiptSnapshot(), null);
await assert.rejects(() => submitOrder(draft, a), /account has changed/);
mode = "success";
const receiptB = await submitOrder(draft, b);
assert.notEqual(receiptB.requestId, firstKey);
assert.equal(parseReceipt(getReceiptSnapshot()).orderId, "order-b");
activateOrderAccount(a);
assert.equal(getReceiptSnapshot(), null);
const receiptA = await submitOrder(draft, a);
assert.equal(receiptA.requestId, firstKey);
assert.equal(parseReceipt(getReceiptSnapshot()).orderId, "order-a");
assert.equal(clearFinishedOrder("order-a", "awaiting_payment"), false);
assert.equal(clearFinishedOrder("order-b", "completed"), false);
assert.equal(clearFinishedOrder("order-a", "completed"), true);
assert.equal(getReceiptSnapshot(), null);
mode = "reject";
await assert.rejects(() => submitOrder(draft, a), OrderRejectedError);
assert.equal(storage.has("padin-pending-order-v2:" + a), false);
activateOrderAccount(b);
assert.equal(parseReceipt(getReceiptSnapshot()).orderId, "order-b");
assert.equal(storage.get("padin-order-receipt-v1"), "legacy data");
console.log("PASS: account isolation, retry keys, rejected transactions, completed-order cleanup and legacy retention.");
