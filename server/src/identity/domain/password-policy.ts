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

export function passwordRejection(password: string, username: string): string | null {
  if (password.length < 8) {
    return "This password is too short. It must contain at least 8 characters.";
  }
  if (password.length > 128) {
    return "This password is too long. It must contain at most 128 characters.";
  }
  if (/^\d+$/.test(password)) {
    return "This password is entirely numeric.";
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return "This password is too common.";
  }
  const normalizedUser = username.toLowerCase();
  const normalizedPassword = password.toLowerCase();
  if (
    normalizedUser.length >= 3 &&
    (normalizedPassword.includes(normalizedUser) || normalizedUser.includes(normalizedPassword))
  ) {
    return "The password is too similar to the username.";
  }
  return null;
}
