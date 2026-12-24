import { MembershipChangeDeniedError } from "./errors";
import { Room } from "./room";

describe("Room", () => {
  const now = new Date("2026-01-01T00:00:00Z");

  it("creates one direct key for either user order", () => {
    const left = Room.createDirect("11111111-1111-4111-8111-111111111111", 2, 9, now);
    const right = Room.createDirect("22222222-2222-4222-8222-222222222222", 9, 2, now);
    expect(left.directKey).toBe("2:9");
    expect(right.directKey).toBe("2:9");
    expect(left.membership(2)?.role).toBe("member");
  });

  it("lets a group admin add and remove members", () => {
    const room = Room.createGroup("33333333-3333-4333-8333-333333333333", "Ops", 1, now);
    room.addMember(2, now);
    expect(room.membership(2)?.role).toBe("member");
    room.removeMember(1, 2);
    expect(room.membership(2)).toBeNull();
  });

  it("refuses membership changes on a direct room", () => {
    const room = Room.createDirect("11111111-1111-4111-8111-111111111111", 1, 2, now);
    expect(() => room.addMember(3, now)).toThrow(MembershipChangeDeniedError);
  });

  it("allocates a monotonic sequence", () => {
    const room = Room.createGroup("33333333-3333-4333-8333-333333333333", "Ops", 1, now);
    expect(room.allocateSequence()).toBe(1);
    expect(room.allocateSequence()).toBe(2);
  });
});
