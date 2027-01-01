import { dayResponse } from '@/daily/server/day';

export const maxDuration = 5;

export function GET(): Response {
    return dayResponse(Date.now(), process.env.ANSWERS_SECRET);
}
