import { chatEvent, parseChatEnvelope } from "./chat-envelope";

describe("chat envelope", () => {
  it("parses a typed frame and optional request id", () => {
    expect(
      parseChatEnvelope(
        JSON.stringify({
          type: "message.send",
          payload: { room_id: "r", client_id: "c", body: "hi" },
          request_id: "req-1",
        }),
      ),
    ).toEqual({
      type: "message.send",
      payload: { room_id: "r", client_id: "c", body: "hi" },
      requestId: "req-1",
    });
  });

  it("rejects invalid JSON and non-object payloads", () => {
    expect(parseChatEnvelope("not-json")).toBeNull();
    expect(parseChatEnvelope(JSON.stringify({ type: "ping", payload: [] }))).toBeNull();
    expect(parseChatEnvelope(JSON.stringify({ payload: {} }))).toBeNull();
  });

  it("serializes server events without logging fields", () => {
    expect(JSON.parse(chatEvent("pong", {}, "req-2"))).toEqual({
      type: "pong",
      payload: {},
      request_id: "req-2",
    });
  });
});
