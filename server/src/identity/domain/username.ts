const USERNAME_RE = /^[a-z0-9_]{3,32}$/;

export class Username {
  private constructor(readonly value: string) {}

  static parse(raw: string): Username | null {
    const value = raw.trim().toLowerCase();
    if (!USERNAME_RE.test(value)) {
      return null;
    }
    return new Username(value);
  }
}
