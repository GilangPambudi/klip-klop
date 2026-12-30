import assert from "node:assert/strict";
import { test } from "node:test";
import { proxyAddress, proxyIdFrom, storageUrlForProxy, validStorageAddress } from "../src/lib/storage-address.ts";

test("a proxy gives the storage address on the same device", () => {
  assert.equal(storageUrlForProxy("http://100.94.169.96:8888"), "http://100.94.169.96:8889");
  assert.equal(storageUrlForProxy("http://user:pass@phone.example:8888/"), "http://phone.example:8889");
  assert.equal(storageUrlForProxy("nonsense"), null);
});

test("a storage address is a proxy or a plain URL", () => {
  assert.equal(proxyIdFrom(proxyAddress(3)), 3);
  for (const value of ["proxy:3", "http://100.94.169.96:8889"]) assert.equal(validStorageAddress(value), true, value);
  for (const value of ["", "proxy:", "proxy:0", "proxy:x", "ftp://x", "http://x/path", "http://a@b"]) {
    assert.equal(validStorageAddress(value), false, value);
  }
});
