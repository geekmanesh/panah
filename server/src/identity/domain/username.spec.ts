import { Username } from "./username";

describe("Username", () => {
  it("stores lowercase usernames that match the pattern", () => {
    expect(Username.parse("Alice_1")?.value).toBe("alice_1");
  });

  it("rejects characters outside a-z, digits, and underscore", () => {
    expect(Username.parse("Bad.Name")).toBeNull();
    expect(Username.parse("ab")).toBeNull();
    expect(Username.parse("")).toBeNull();
  });
});
