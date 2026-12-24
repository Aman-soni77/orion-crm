import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { orderActions } from "./orderActions";

const pending = {
  status: "PENDING_PO_VERIFICATION",
  poNumber: "123456",
  poDocumentUrl: "https://example.test/po.pdf",
  poVerifiedAt: null,
  dispatchStatus: "NOT_DISPATCHED",
  invoices: [],
};

describe("order action buttons", () => {
  it("lets Accounts verify a pending order that has a PO number and document", () => {
    const actions = orderActions("ACCOUNTS_TEAM", pending);
    assert.equal(actions.verifyPurchaseOrder, true);
    assert.equal(actions.confirmOrder, false);
    assert.equal(actions.generateInvoice, false);
    assert.equal(actions.recordDispatch, false);
  });

  it("hides verify for sales and hides invoice before confirmation", () => {
    assert.equal(orderActions("SALES_EXECUTIVE", pending).verifyPurchaseOrder, false);
    assert.equal(orderActions("ACCOUNTS_TEAM", pending).generateInvoice, false);
    assert.equal(orderActions("DIRECTOR_MANAGEMENT", pending).generateInvoice, false);
  });

  it("shows confirm after verification and invoice only after confirmation", () => {
    const verified = { ...pending, status: "PO_VERIFIED", poVerifiedAt: "2026-12-24T00:00:00.000Z" };
    assert.equal(orderActions("ACCOUNTS_TEAM", verified).verifyPurchaseOrder, false);
    assert.equal(orderActions("ACCOUNTS_TEAM", verified).confirmOrder, true);
    assert.equal(orderActions("ACCOUNTS_TEAM", verified).generateInvoice, false);

    const confirmed = { ...verified, status: "CONFIRMED" };
    assert.equal(orderActions("ACCOUNTS_TEAM", confirmed).generateInvoice, true);
    assert.equal(orderActions("SALES_EXECUTIVE", confirmed).generateInvoice, false);
    assert.equal(orderActions("OPERATIONS_TEAM", confirmed).recordDispatch, false);
  });

  it("shows dispatch only for Operations when the order is ready", () => {
    const ready = { ...pending, status: "READY_TO_DISPATCH", poVerifiedAt: "2026-12-24T00:00:00.000Z" };
    assert.equal(orderActions("OPERATIONS_TEAM", ready).recordDispatch, true);
    assert.equal(orderActions("ACCOUNTS_TEAM", ready).recordDispatch, false);
    assert.equal(orderActions("SALES_HEAD", ready).recordDispatch, false);
  });
});
