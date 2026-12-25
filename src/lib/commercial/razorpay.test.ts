import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyCronBearerToken, verifyRazorpaySignature } from "./razorpay";

describe("verifyRazorpaySignature", () => {
  const secret = "whsec_test_razorpay";
  const body = JSON.stringify({ event: "subscription.charged", payload: {} });

  it("accepts exact HMAC-SHA256 signature on raw body", () => {
    const sig = crypto.createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyRazorpaySignature(body, sig, secret)).toBe(true);
  });

  it("rejects tampered body, wrong secret, missing header, and length mismatch", () => {
    const sig = crypto.createHmac("sha256", secret).update(body).digest("hex");
    expect(verifyRazorpaySignature(body + " ", sig, secret)).toBe(false);
    expect(verifyRazorpaySignature(body, sig, "other-secret")).toBe(false);
    expect(verifyRazorpaySignature(body, null, secret)).toBe(false);
    expect(verifyRazorpaySignature(body, "short", secret)).toBe(false);
    expect(verifyRazorpaySignature(body, sig, "")).toBe(false);
  });
});

describe("verifyCronBearerToken", () => {
  it("verifies Bearer CRON_SECRET in constant time and fails closed when unset", () => {
    const reqOk = new Request("http://localhost/api/workers/test", {
      headers: { authorization: "Bearer super-secret-token" },
    });
    const reqBad = new Request("http://localhost/api/workers/test", {
      headers: { authorization: "Bearer wrong-token" },
    });
    expect(verifyCronBearerToken(reqOk, "super-secret-token")).toEqual({ ok: true });
    expect(verifyCronBearerToken(reqBad, "super-secret-token")).toEqual({ ok: false, status: 401 });
    expect(verifyCronBearerToken(reqOk, undefined)).toEqual({ ok: false, status: 503 });
  });
});
