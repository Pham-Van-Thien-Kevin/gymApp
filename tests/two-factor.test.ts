import { describe, expect, it } from "vitest";
import { activeAuthenticator, needsCode, parseCode } from "@/lib/two-factor";

const factor = (status: string, factor_type = "totp") => ({ id: status, factor_type, status });

describe("tweestapsverificatie", () => {
  it("vraagt enkel een code als je een authenticator bevestigde", () => {
    expect(needsCode("aal1", undefined)).toBe(false);
    expect(needsCode("aal1", [factor("unverified")])).toBe(false);
    expect(needsCode("aal1", [factor("unverified"), factor("verified")])).toBe(true);
    expect(needsCode(undefined, [factor("verified")])).toBe(true);
    expect(needsCode("aal2", [factor("verified")])).toBe(false);
  });
  it("kiest de bevestigde authenticator", () => {
    expect(activeAuthenticator([factor("unverified"), factor("verified")])?.id).toBe("verified");
    expect(activeAuthenticator([factor("verified", "phone")])).toBeUndefined();
  });
  it("aanvaardt enkel 6 cijfers, met of zonder spatie", () => {
    expect(parseCode("123 456")).toBe("123456");
    expect(parseCode("12345")).toBeNull();
    expect(parseCode("abcdef")).toBeNull();
    expect(parseCode(null)).toBeNull();
  });
});
