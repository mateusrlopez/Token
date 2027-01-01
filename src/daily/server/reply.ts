import 'server-only';
import { isAnswersSecret, secretError } from './secret';

export function reply(value: unknown, status = 200): Response {
    return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function answersKey(secret: string | undefined): Buffer | undefined {
    if (isAnswersSecret(secret)) return Buffer.from(secret, 'hex');

    console.error(secretError);
}
