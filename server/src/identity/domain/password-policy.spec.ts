import { passwordRejection } from "./password-policy";

describe("passwordRejection", () => {
  it("accepts a long password that does not echo the username", () => {
    expect(passwordRejection("Sup3r-secret-pass", "alice_1")).toBeNull();
  });

  it("rejects short, numeric, common, and username-like passwords", () => {
    expect(passwordRejection("short", "alice_1")).toMatch(/too short/);
    expect(passwordRejection("12345678", "alice_1")).toMatch(/numeric|too common/);
    expect(passwordRejection("alice_1-secret", "alice_1")).toMatch(/similar/);
  });
});
