import test from "node:test";
import assert from "node:assert/strict";
import {
  addWallet,
  combinedBalance,
  EMPTY_LINKED_WALLETS,
  removeWallet,
  setActiveWallet,
} from "./linked-wallets";

const a = { publicKey: "GA", name: "A" };
const b = { publicKey: "GB", name: "B" };
const both = addWallet(addWallet(EMPTY_LINKED_WALLETS, a), b);

test("the first wallet is active and duplicates are not added", () => {
  assert.equal(both.activeKey, "GA");
  assert.equal(addWallet(both, a).wallets.length, 2);
});

test("removing the active wallet activates another", () => {
  assert.equal(removeWallet(both, "GA").activeKey, "GB");
  assert.equal(removeWallet(removeWallet(both, "GA"), "GB").activeKey, null);
});

test("only linked wallets can be activated", () => {
  assert.equal(setActiveWallet(both, "GB").activeKey, "GB");
  assert.equal(setActiveWallet(both, "GX"), both);
});

test("sums balances across linked wallets", () => {
  assert.equal(combinedBalance(both, { GA: 10, GB: 5, GX: 99 }), 15);
});
