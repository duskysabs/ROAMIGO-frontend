export const signupPasswordHint = "Use 8 to 128 characters.";

export function validSignupPassword(value: string): boolean {
  // Match class-validator's length check, including emoji presentation selectors.
  const length = Array.from(value.replace(/([^\uFE0E\uFE0F])[\uFE0E\uFE0F]/gu, "$1")).length;
  return length >= 8 && length <= 128;
}
