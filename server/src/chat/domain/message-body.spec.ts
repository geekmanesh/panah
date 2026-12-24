import { MessageBody } from "./message-body";

describe("MessageBody", () => {
  it("rejects empty and oversized bodies", () => {
    expect(MessageBody.parse("   ")).toBeNull();
    expect(MessageBody.parse("a".repeat(8193))).toBeNull();
  });

  it("keeps a valid body", () => {
    expect(MessageBody.parse("hello")?.value).toBe("hello");
  });
});
