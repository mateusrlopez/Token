import 'server-only';

export function isAnswersSecret(value: string | undefined): value is string {
    return value?.length === 64 && /^[0-9a-f]+$/u.test(value);
}

export const secretError = 'ANSWERS_SECRET must contain 64 lowercase hexadecimal digits.';
