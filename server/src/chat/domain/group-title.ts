export class GroupTitle {
  private constructor(readonly value: string) {}

  static parse(raw: string): GroupTitle | null {
    const value = raw.trim();
    if (value.length < 1 || value.length > 80) {
      return null;
    }
    return new GroupTitle(value);
  }
}
