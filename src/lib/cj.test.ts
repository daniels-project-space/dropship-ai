import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { queryProducts } from "./cj";

const DUMMY_TOKEN = "cj-test-token";

type FetchCall = { url: string; init?: RequestInit };

describe("queryProducts", () => {
  const originalFetch = globalThis.fetch;
  let savedToken: string | undefined;
  let savedVault: string | undefined;

  beforeEach(() => {
    savedToken = process.env.CJ_ACCESS_TOKEN;
    savedVault = process.env.VAULT_ACCESS_TOKEN;
    process.env.CJ_ACCESS_TOKEN = DUMMY_TOKEN;
    delete process.env.VAULT_ACCESS_TOKEN;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (savedToken === undefined) delete process.env.CJ_ACCESS_TOKEN;
    else process.env.CJ_ACCESS_TOKEN = savedToken;
    if (savedVault === undefined) delete process.env.VAULT_ACCESS_TOKEN;
    else process.env.VAULT_ACCESS_TOKEN = savedVault;
  });

  function installFetch(body: unknown, status = 200): FetchCall[] {
    const calls: FetchCall[] = [];
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calls.push({ url, init });
      return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });
    };
    return calls;
  }

  it("GETs listV2 with query params and returns data", async () => {
    const data = {
      content: [{ productList: [{ id: "p1", nameEn: "hoodie" }] }],
      totalPages: 3,
    };
    const calls = installFetch({ code: 200, result: true, message: "ok", data });

    const result = await queryProducts({
      pageNum: 2,
      pageSize: 20,
      keyWord: "hoodie",
      productNameEn: "ignored-when-keyWord-set",
      categoryId: "cat-9",
    });

    assert.deepEqual(result, data);
    assert.equal(calls.length, 1);
    const call = calls[0];
    assert.ok(call);
    assert.equal(call.init?.method, "GET");
    assert.equal(call.init?.body, undefined);

    const url = new URL(call.url);
    assert.ok(url.pathname.endsWith("/product/listV2"));
    assert.equal(url.searchParams.get("page"), "2");
    assert.equal(url.searchParams.get("size"), "20");
    assert.equal(url.searchParams.get("keyWord"), "hoodie");
    assert.equal(url.searchParams.get("categoryId"), "cat-9");

    const headers = new Headers(call.init?.headers);
    assert.equal(headers.get("CJ-Access-Token"), DUMMY_TOKEN);
  });

  it("omits undefined query params and falls back to productNameEn", async () => {
    const calls = installFetch({ code: 200, result: true, data: { content: [], totalPages: 0 } });

    await queryProducts({ pageNum: 1, productNameEn: "mug" });

    assert.equal(calls.length, 1);
    const url = new URL(calls[0]!.url);
    assert.ok(url.pathname.endsWith("/product/listV2"));
    assert.equal(url.searchParams.get("page"), "1");
    assert.equal(url.searchParams.get("keyWord"), "mug");
    assert.equal(url.searchParams.has("size"), false);
    assert.equal(url.searchParams.has("categoryId"), false);
    assert.equal(calls[0]!.init?.method, "GET");
    assert.equal(calls[0]!.init?.body, undefined);
  });

  it("throws when code is not 200", async () => {
    installFetch({ code: 1600200, result: true, message: "bad code", data: { content: [] } });
    await assert.rejects(() => queryProducts({ pageNum: 1, pageSize: 10, keyWord: "x" }), /failed/);
  });

  it("throws when result is false", async () => {
    installFetch({ code: 200, result: false, message: "rejected", data: null });
    await assert.rejects(() => queryProducts({ pageNum: 1, pageSize: 10 }), /result|failed/);
  });
});
