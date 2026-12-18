import assert from "node:assert/strict";
import test from "node:test";

import {
  FederationResolutionError,
  isFederationAddress,
  parseFederationAddress,
  resolveDestinationAddress,
  resolveFederationAddress,
} from "./federation";

const ACCOUNT = "GCFXJ4K7R2UTJHI4B74ZLGIBSAWZSA3O76UR3X5IYK6YG33BZINM2F3B";

test("parseFederationAddress accepts name*domain.com", () => {
  assert.deepEqual(parseFederationAddress("alice*example.com"), {
    name: "alice",
    domain: "example.com",
    address: "alice*example.com",
  });
  assert.equal(isFederationAddress(" alice*Example.COM "), true);
});

test("parseFederationAddress rejects malformed destinations", () => {
  for (const value of [
    "alice",
    "alice*",
    "*example.com",
    "alice*example",
    "alice*exa mple.com",
    "alice*example.com*extra",
    "alice@localhost",
    "alice*127.0.0.1",
    ACCOUNT,
  ]) {
    assert.equal(parseFederationAddress(value), null, value);
  }
});

function mockFetch(handler: (url: string) => Response): typeof fetch {
  return (async (input: RequestInfo | URL) =>
    handler(String(input))) as typeof fetch;
}

test("resolveFederationAddress follows stellar.toml to the account", async () => {
  const seen: string[] = [];
  const fetchFn = mockFetch((url) => {
    seen.push(url);
    if (url === "https://example.com/.well-known/stellar.toml") {
      return new Response(
        'FEDERATION_SERVER="https://fed.example.com/federation"\n',
        { status: 200 },
      );
    }
    return Response.json({ account_id: ACCOUNT });
  });

  const resolved = await resolveFederationAddress("alice*example.com", {
    fetchFn,
  });

  assert.equal(resolved.accountId, ACCOUNT);
  assert.equal(seen.length, 2);
  const lookup = new URL(seen[1]);
  assert.equal(lookup.searchParams.get("q"), "alice*example.com");
  assert.equal(lookup.searchParams.get("type"), "name");
});

test("resolveFederationAddress surfaces a memo when one is required", async () => {
  const fetchFn = mockFetch((url) =>
    url.endsWith("stellar.toml")
      ? new Response('FEDERATION_SERVER="https://fed.example.com/"', {
          status: 200,
        })
      : Response.json({
          account_id: ACCOUNT,
          memo_type: "text",
          memo: "alice-42",
        }),
  );

  const resolved = await resolveFederationAddress("alice*example.com", {
    fetchFn,
  });
  assert.equal(resolved.memoType, "text");
  assert.equal(resolved.memo, "alice-42");
});

test("resolveFederationAddress fails plainly on a bad lookup", async () => {
  const noToml = mockFetch(() => new Response("nope", { status: 404 }));
  await assert.rejects(
    resolveFederationAddress("alice*example.com", { fetchFn: noToml }),
    FederationResolutionError,
  );

  const noServer = mockFetch(
    () => new Response('VERSION="2.0.0"', { status: 200 }),
  );
  await assert.rejects(
    resolveFederationAddress("alice*example.com", { fetchFn: noServer }),
    FederationResolutionError,
  );

  const unsafeServer = mockFetch((url) =>
    url.endsWith("stellar.toml")
      ? new Response('FEDERATION_SERVER="http://127.0.0.1/federation"', {
          status: 200,
        })
      : Response.json({ account_id: ACCOUNT }),
  );
  await assert.rejects(
    resolveFederationAddress("alice*example.com", { fetchFn: unsafeServer }),
    FederationResolutionError,
  );

  const badAccount = mockFetch((url) =>
    url.endsWith("stellar.toml")
      ? new Response('FEDERATION_SERVER="https://fed.example.com/"', {
          status: 200,
        })
      : Response.json({ account_id: "not-an-account" }),
  );
  await assert.rejects(
    resolveFederationAddress("alice*example.com", { fetchFn: badAccount }),
    FederationResolutionError,
  );
});

test("resolveDestinationAddress passes a raw G address through", async () => {
  const fetchFn = mockFetch(() => {
    throw new Error("fetch should not run for a raw address");
  });
  const resolved = await resolveDestinationAddress(ACCOUNT, { fetchFn });
  assert.equal(resolved.accountId, ACCOUNT);
});
