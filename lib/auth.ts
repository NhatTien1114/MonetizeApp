import type { useSignIn, useSignUp } from "@clerk/expo";

type SignInErrors = ReturnType<typeof useSignIn>["errors"];
type SignUpErrors = ReturnType<typeof useSignUp>["errors"];

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;
export const VERIFICATION_CODE_LENGTH = 6;
export const RESEND_COOLDOWN_SECONDS = 30;

export const SESSION_TASK_URLS = {
    "reset-password": "/session-tasks/reset-password",
    "choose-organization": "/session-tasks/choose-organization",
    "setup-mfa": "/session-tasks/setup-mfa",
} as const;

export type SessionTaskKey = keyof typeof SESSION_TASK_URLS;

export function getSessionTaskRoute(taskKey?: string | null): string {
    if (taskKey && taskKey in SESSION_TASK_URLS) {
        return SESSION_TASK_URLS[taskKey as SessionTaskKey];
    }
    return SESSION_TASK_URLS["reset-password"];
}

export type PasswordStrengthLevel = "empty" | "weak" | "fair" | "good" | "strong";

export interface PasswordStrength {
    level: PasswordStrengthLevel;
    score: number;
    label: string;
    hasMinLength: boolean;
    hasMixedCase: boolean;
    hasNumberOrSymbol: boolean;
}

export interface AuthFieldErrors {
    email?: string;
    password?: string;
    confirmPassword?: string;
    code?: string;
    form?: string;
}

interface ErrorLike {
    code?: string;
    message?: string;
    longMessage?: string;
    errors?: {
        code?: string;
        message?: string;
        longMessage?: string;
        meta?: { paramName?: string };
    }[];
}

export function normalizeEmail(value: string): string {
    return value.trim().toLowerCase();
}

export function normalizeVerificationCode(value: string): string {
    return value.replace(/\D/g, "").slice(0, VERIFICATION_CODE_LENGTH);
}

export function validateEmail(value: string): string | null {
    const normalized = normalizeEmail(value);
    if (!normalized) {
        return "Enter your email address.";
    }
    if (!EMAIL_REGEX.test(normalized)) {
        return "Enter a valid email address (for example, name@domain.com).";
    }
    return null;
}

export function validateSignInPassword(value: string): string | null {
    if (!value) {
        return "Enter your password.";
    }
    return null;
}

export function validateSignUpPassword(value: string): string | null {
    if (!value) {
        return "Create a password to protect your account.";
    }
    if (value.length < MIN_PASSWORD_LENGTH) {
        return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    return null;
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
    if (!confirmPassword) {
        return "Re-enter your password to confirm.";
    }
    if (password !== confirmPassword) {
        return "Passwords do not match.";
    }
    return null;
}

export function validateVerificationCode(value: string): string | null {
    const digits = normalizeVerificationCode(value);
    if (!digits) {
        return "Enter the 6-digit verification code from your email.";
    }
    if (digits.length < VERIFICATION_CODE_LENGTH) {
        return `Enter all ${VERIFICATION_CODE_LENGTH} digits from your email.`;
    }
    return null;
}

export function getPasswordStrength(password: string): PasswordStrength {
    if (!password) {
        return {
            level: "empty",
            score: 0,
            label: "",
            hasMinLength: false,
            hasMixedCase: false,
            hasNumberOrSymbol: false,
        };
    }

    const hasMinLength = password.length >= MIN_PASSWORD_LENGTH;
    const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
    const hasNumberOrSymbol = /[\d\W_]/.test(password);
    const isLongEnough = password.length >= 12;

    let score = 0;
    if (hasMinLength) score += 1;
    if (hasMixedCase) score += 1;
    if (hasNumberOrSymbol) score += 1;
    if (hasMinLength && isLongEnough && (hasMixedCase || hasNumberOrSymbol)) score += 1;

    if (!hasMinLength) {
        return {
            level: "weak",
            score: 1,
            label: "Too short",
            hasMinLength,
            hasMixedCase,
            hasNumberOrSymbol,
        };
    }

    if (score <= 1) {
        return {
            level: "weak",
            score: 1,
            label: "Weak",
            hasMinLength,
            hasMixedCase,
            hasNumberOrSymbol,
        };
    }

    if (score === 2) {
        return {
            level: "fair",
            score: 2,
            label: "Fair",
            hasMinLength,
            hasMixedCase,
            hasNumberOrSymbol,
        };
    }

    if (score === 3) {
        return {
            level: "good",
            score: 3,
            label: "Good",
            hasMinLength,
            hasMixedCase,
            hasNumberOrSymbol,
        };
    }

    return {
        level: "strong",
        score: 4,
        label: "Strong",
        hasMinLength,
        hasMixedCase,
        hasNumberOrSymbol,
    };
}

const FRIENDLY_ERROR_BY_CODE: Record<string, string> = {
    form_identifier_not_found: "We couldn't find a Recurly account with that email.",
    form_password_incorrect: "Incorrect password. Try again or reset your password.",
    form_identifier_exists: "An account with this email already exists. Try signing in instead.",
    form_password_pwned: "This password appeared in a public data breach. Choose a different password.",
    form_code_incorrect: "That verification code isn't valid. Check your email and try again.",
    verification_expired: "This verification code has expired. Request a new code to continue.",
    verification_failed: "Too many incorrect attempts. Request a fresh verification code.",
    too_many_requests: "Too many attempts right now. Please wait a moment and try again.",
    session_exists: "You're already signed in on this device.",
    strategy_for_user_invalid: "This account uses a different sign-in method. Try resetting your password.",
};

const FALLBACK_ERROR_BY_CODE: Record<string, string> = {
    form_password_length_too_short: "Your password is too short. Use a longer password.",
    form_password_not_strong_enough: "Choose a stronger password with a mix of letters, numbers, and symbols.",
};

export function sanitizeAuthMessage(rawMessage?: string | null, code?: string | null): string | null {
    if (code && FRIENDLY_ERROR_BY_CODE[code]) {
        return FRIENDLY_ERROR_BY_CODE[code];
    }

    const cleaned = rawMessage?.trim();
    if (cleaned && !/clerk/i.test(cleaned)) {
        return cleaned;
    }

    if (code && FALLBACK_ERROR_BY_CODE[code]) {
        return FALLBACK_ERROR_BY_CODE[code];
    }

    if (cleaned) {
        return "We couldn't complete that request right now. Please try again.";
    }

    return null;
}

export function extractErrorMessage(error: unknown, fallback: string): string {
    if (!error) return fallback;

    if (typeof error === "string") {
        return sanitizeAuthMessage(error) ?? fallback;
    }

    const candidate = error as ErrorLike;

    if (Array.isArray(candidate.errors) && candidate.errors.length > 0) {
        const first = candidate.errors[0];
        const mapped = sanitizeAuthMessage(first?.longMessage || first?.message, first?.code);
        if (mapped) return mapped;
    }

    const mapped = sanitizeAuthMessage(candidate.longMessage || candidate.message, candidate.code);
    return mapped ?? fallback;
}

const EMAIL_ERROR_CODES = new Set([
    "form_identifier_not_found",
    "form_identifier_exists",
    "form_param_format_invalid",
    "not_allowed_access",
]);

const PASSWORD_ERROR_CODES = new Set([
    "form_password_incorrect",
    "form_password_pwned",
    "form_password_length_too_short",
    "form_password_not_strong_enough",
    "form_password_size_in_bytes_exceeded",
]);

const CODE_ERROR_CODES = new Set([
    "form_code_incorrect",
    "verification_expired",
    "verification_failed",
    "form_param_nil",
]);

export function mapReturnedErrorToFields(
    error: unknown,
    fallback: string,
    defaultField?: keyof AuthFieldErrors
): AuthFieldErrors {
    if (!error) return { form: fallback };

    const candidate = error as ErrorLike;
    const first = Array.isArray(candidate.errors) ? candidate.errors[0] : undefined;
    const code = first?.code ?? candidate.code;
    const paramName = first?.meta?.paramName;
    const message = extractErrorMessage(error, fallback);

    if (
        paramName === "identifier" ||
        paramName === "email_address" ||
        (code && EMAIL_ERROR_CODES.has(code))
    ) {
        return { email: message };
    }

    if (
        paramName === "password" ||
        (code && (PASSWORD_ERROR_CODES.has(code) || code.startsWith("form_password_")))
    ) {
        return { password: message };
    }

    if (paramName === "code" || (code && CODE_ERROR_CODES.has(code))) {
        return { code: message };
    }

    if (defaultField) {
        return { [defaultField]: message };
    }

    return { form: message };
}

export function extractSignInErrors(
    errors: SignInErrors,
    returnedError?: unknown,
    fallback = "Unable to sign in right now. Please check your details and try again."
): AuthFieldErrors {
    const mapped: AuthFieldErrors = {};

    if (errors.fields.identifier) {
        mapped.email =
            sanitizeAuthMessage(
                errors.fields.identifier.longMessage || errors.fields.identifier.message,
                errors.fields.identifier.code
            ) ?? "Check your email address.";
    }

    if (errors.fields.password) {
        mapped.password =
            sanitizeAuthMessage(
                errors.fields.password.longMessage || errors.fields.password.message,
                errors.fields.password.code
            ) ?? "Check your password.";
    }

    if (errors.fields.code) {
        mapped.code =
            sanitizeAuthMessage(
                errors.fields.code.longMessage || errors.fields.code.message,
                errors.fields.code.code
            ) ?? "Check your verification code.";
    }

    if (errors.global && errors.global.length > 0) {
        const firstGlobal = errors.global[0];
        mapped.form =
            sanitizeAuthMessage(firstGlobal.longMessage || firstGlobal.message, firstGlobal.code) ??
            fallback;
    }

    if (!mapped.email && !mapped.password && !mapped.code && !mapped.form && returnedError) {
        mapped.form = extractErrorMessage(returnedError, fallback);
    }

    return mapped;
}

export function extractSignUpErrors(
    errors: SignUpErrors,
    returnedError?: unknown,
    fallback = "Unable to create your account right now. Please try again."
): AuthFieldErrors {
    const mapped: AuthFieldErrors = {};

    if (errors.fields.emailAddress) {
        mapped.email =
            sanitizeAuthMessage(
                errors.fields.emailAddress.longMessage || errors.fields.emailAddress.message,
                errors.fields.emailAddress.code
            ) ?? "Check your email address.";
    }

    if (errors.fields.password) {
        mapped.password =
            sanitizeAuthMessage(
                errors.fields.password.longMessage || errors.fields.password.message,
                errors.fields.password.code
            ) ?? "Choose a stronger password.";
    }

    if (errors.fields.code) {
        mapped.code =
            sanitizeAuthMessage(
                errors.fields.code.longMessage || errors.fields.code.message,
                errors.fields.code.code
            ) ?? "Check your verification code.";
    }

    if (errors.global && errors.global.length > 0) {
        const firstGlobal = errors.global[0];
        mapped.form =
            sanitizeAuthMessage(firstGlobal.longMessage || firstGlobal.message, firstGlobal.code) ??
            fallback;
    }

    if (!mapped.email && !mapped.password && !mapped.code && !mapped.form && returnedError) {
        mapped.form = extractErrorMessage(returnedError, fallback);
    }

    return mapped;
}
