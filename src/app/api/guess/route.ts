import { guessResponse } from '@/daily/server/guess';

export const maxDuration = 5;

export function POST(request: Request): Promise<Response> {
    return guessResponse(request, Date.now(), process.env.ANSWERS_SECRET);
}
