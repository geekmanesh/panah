export const USERNAME_PATTERN = /^[a-z0-9-]{3,32}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const MESSAGE_MAX = 8192;
export const GROUP_TITLE_MAX = 80;
export const HISTORY_PAGE_SIZE = 50;
export const WS_PING_MS = 30_000;
export const WS_AUTH_TIMEOUT_MS = 10_000;
export const SEND_TIMEOUT_MS = 10_000;

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "12345678",
  "123456789",
  "1234567890",
  "qwertyui",
  "qwerty123",
  "iloveyou",
  "admin123",
  "letmein1",
  "welcome1",
  "passw0rd",
  "abc12345",
]);

export function passwordIssue(password: string, username: string): string | null {
  if (password.length < PASSWORD_MIN) {
    return "Use at least 8 characters.";
  }
  if (password.length > PASSWORD_MAX) {
    return "Use at most 128 characters.";
  }
  if (/^\d+$/.test(password)) {
    return "Password cannot be entirely numeric.";
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return "Choose a less common password.";
  }
  const user = username.toLowerCase();
  const secret = password.toLowerCase();
  if (user.length >= 3 && (secret.includes(user) || user.includes(secret))) {
    return "Password is too similar to the username.";
  }
  return null;
}
