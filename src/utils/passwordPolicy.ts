export interface PasswordStrengthResult {
  valid: boolean;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
  };
}

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const raw = String(password ?? '');
  const checks = {
    minLength: raw.length >= 8,
    hasUpper: /[A-Z]/.test(raw),
    hasLower: /[a-z]/.test(raw),
    hasDigit: /[0-9]/.test(raw),
  };
  return {
    valid: checks.minLength && checks.hasUpper && checks.hasLower && checks.hasDigit,
    checks,
  };
}
