export const MAX_MESSAGE_BODY = 8192;

export class MessageBody {
  private constructor(readonly value: string) {}

  static parse(raw: string): MessageBody | null {
    if (typeof raw !== "string") {
      return null;
    }
    if (raw.trim().length === 0) {
      return null;
    }
    if (raw.length > MAX_MESSAGE_BODY) {
      return null;
    }
    return new MessageBody(raw);
  }
}
