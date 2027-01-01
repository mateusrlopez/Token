import 'server-only';
import type { DayReply } from '@/contract/model/day';
import { utcDay } from '@/shared/model/utc-day';

export function dayResponse(now: number): Response {
    const reply: DayReply = utcDay(now);
    return Response.json(reply, { headers: { 'Cache-Control': 'no-store' } });
}
