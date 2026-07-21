import { beforeAll, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, hashRecoveryCode } from "@/lib/auth/crypto";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateTotp, verifyTotp } from "@/lib/auth/totp";

beforeAll(() => {
  process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
});

describe("authentication primitives", () => {
  it("matches RFC 6238 SHA-1 test vectors", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(generateTotp(secret, 59_000, 8).code).toBe("94287082");
    expect(generateTotp(secret, 1_111_111_109_000, 8).code).toBe("07081804");
    expect(generateTotp(secret, 20_000_000_000_000, 8).code).toBe("65353130");
  });

  it("rejects replay of an already-used TOTP counter", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const now = 1_800_000_000_000;
    const generated = generateTotp(secret, now);
    expect(verifyTotp(secret, generated.code, { now })).toBe(generated.counter);
    expect(verifyTotp(secret, generated.code, { now, lastUsedCounter: generated.counter })).toBeNull();
  });

  it("hashes passwords with a unique salt and verifies them", async () => {
    const first = await hashPassword("correct horse battery staple");
    const second = await hashPassword("correct horse battery staple");
    expect(first).not.toBe(second);
    await expect(verifyPassword("correct horse battery staple", first)).resolves.toBe(true);
    await expect(verifyPassword("wrong password", first)).resolves.toBe(false);
  });

  it("encrypts MFA secrets and keys recovery-code hashes", () => {
    const encrypted = encryptSecret("JBSWY3DPEHPK3PXP");
    expect(encrypted).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decryptSecret(encrypted)).toBe("JBSWY3DPEHPK3PXP");
    expect(hashRecoveryCode("ABCD-EFGH-IJKL")).toBe(hashRecoveryCode("abcdefghijkl"));
  });
});
