import 'server-only';
import { isGuess, type Guess, type GuessReply } from '@/contract/model/guess';
import { markGuess } from '@/game/model/mark-guess';
import { maxAttempts } from '@/game/model/rules';
import { utcDay } from '@/shared/model/utc-day';
import en from '@/words/data/en.json';
import pt from '@/words/data/pt.json';
import { findWord, withoutAccents } from '@/words/model/lookup';
import { answerFor } from './answers';
import { answersKey, reply } from './reply';

const accepted = { en, pt };
const maxBodyBytes = 1024;

async function readGuess(body: ReadableStream<Uint8Array> | null): Promise<Guess | undefined> {
    if (!body) return;

    const reader = body.getReader();
    const bytes = new Uint8Array(maxBodyBytes);
    let length = 0;
    try {
        for (;;) {
            const chunk = await reader.read();
            if (chunk.done) break;
            if (length + chunk.value.byteLength > maxBodyBytes) {
                void reader.cancel().catch(() => {});
                return;
            }
            bytes.set(chunk.value, length);
            length += chunk.value.byteLength;
        }

        const value: unknown = JSON.parse(
            new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length))
        );
        return isGuess(value) ? value : undefined;
    } catch {
        return undefined;
    } finally {
        reader.releaseLock();
    }
}

function evaluate(guess: Guess, now: number, key: Buffer): GuessReply {
    const day = utcDay(now);
    if (guess.day !== day.day) return { result: 'new-day', ...day };

    const word = findWord(guess.word, accepted[guess.language]);
    if (!word) return { result: 'unknown-word' };

    const answer = answerFor(guess.language, now, key);
    const normalized = withoutAccents(answer);
    const marks = markGuess(guess.word, normalized);
    return {
        result: 'marked',
        marks,
        word,
        ...(guess.word === normalized || guess.attempt === maxAttempts ? { answer } : {}),
    };
}

export async function guessResponse(
    request: Request,
    now: number,
    secret: string | undefined
): Promise<Response> {
    const key = answersKey(secret);
    if (!key) return reply({}, 500);

    const guess = await readGuess(request.body);
    if (!guess) return reply({}, 400);

    return reply(evaluate(guess, now, key));
}
