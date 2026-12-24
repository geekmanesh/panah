import { Username } from "./username";

describe("Username", () => {
  it("stores lowercase usernames that match the pattern", () => {
    expect(Username.parse("Alice-1")?.value).toBe("alice-1");
  });

  it("rejects characters outside a-z, digits, and hyphen", () => {
    expect(Username.parse("Bad.Name")).toBeNull();
    expect(Username.parse("alice_1")).toBeNull();
    expect(Username.parse("ab")).toBeNull();
    expect(Username.parse("")).toBeNull();
  });
});
