import 'server-only';
import { utcDay } from '@/shared/model/utc-day';
import { answersKey, reply } from './reply';

export function dayResponse(now: number, secret: string | undefined): Response {
    if (!answersKey(secret)) return reply({}, 500);

    return reply(utcDay(now));
}
