import { Console } from 'node:console';
import { createHash } from 'node:crypto';
import { expect, test, vi } from 'vitest';
import { msPerDay } from '@/shared/model/utc-day';
import { answerFor } from './answers';
import { dayResponse } from './day';
import { guessResponse } from './guess';
import { enAnswers } from './en-answers';
import { ptAnswers } from './pt-answers';
import { answersKey } from './reply';

// Tests only. This is not a real secret.
const testAnswersSecret = 'bf7ddcd1dc71dc9ce548235e03772250de73d3c5772f75b81ad6b5a69665920a';
const key = answersKey(testAnswersSecret);
if (!key) throw new Error('Invalid fixture key');

const fixedDays = ['1970-01-01', '2000-02-29', '2026-12-31', '2027-01-01'];
const fixedAnswers = {
    en: ['thumb', 'clash', 'pixel', 'panel'],
    pt: ['revés', 'bisão', 'signo', 'droga'],
};

const orderHashes = {
    en: 'sRgw0FU3t6OcLVGCMDKLrsDJJz9jOnlZjKhQ3Ng50Ws=',
    pt: 'Sq9WZ85RNln766Pgbe4waVyzWqzPQcq36G+0dv0mv4A=',
};

test.each(['en', 'pt'] as const)('AC-DAY-01 and AC-FAIR-02 pin the %s order', (language) => {
    const answers = fixedDays.map((day) => answerFor(language, Date.parse(day), key));
    expect(answers).toEqual(fixedAnswers[language]);
});

test.each(['en', 'pt'] as const)(
    'AC-DAY-01 keeps the %s answer through UTC day end',
    (language) => {
        const answers = fixedDays.map((day) =>
            answerFor(language, Date.parse(day + 'T23:59:59.999Z'), key)
        );
        expect(answers).toEqual(fixedAnswers[language]);
    }
);

test.each([
    { language: 'en', list: enAnswers },
    { language: 'pt', list: ptAnswers },
] as const)('AC-DAY-06 covers a full $language cycle, including rollover', ({ language, list }) => {
    const start = Date.parse('2000-02-29');
    const firstCycle = Array.from({ length: list.length }, (_, offset) =>
        answerFor(language, start + offset * msPerDay, key)
    );
    const nextCycle = firstCycle.map((_, offset) =>
        answerFor(language, start + (offset + list.length) * msPerDay, key)
    );
    const otherKey = Buffer.from(key).reverse();
    const otherOrder = firstCycle.map((_, offset) =>
        answerFor(language, start + offset * msPerDay, otherKey)
    );

    const epochOrder = firstCycle.map((_, offset) => answerFor(language, offset * msPerDay, key));
    expect(createHash('sha256').update(epochOrder.join('\n')).digest('base64')).toBe(
        orderHashes[language]
    );
    expect(new Set(firstCycle).size).toBe(list.length);
    expect(firstCycle.every((word) => list.some((answer) => word === answer))).toBe(true);
    expect(firstCycle.every((word, offset) => word === nextCycle[offset])).toBe(true);
    expect(firstCycle.every((word, offset) => word === otherOrder[offset])).toBe(false);
    expect(answerFor(language, start, key)).toBe(firstCycle[0]);
});

const now = Date.parse('2000-02-29');
const valid = { language: 'pt', day: '2000-02-29', attempt: 6, word: 'cocar' };

function request(body: string | null): Request {
    return new Request('http://localhost/api/guess', { method: 'POST', body });
}

test.each([
    undefined,
    '',
    testAnswersSecret.slice(1),
    'A' + testAnswersSecret.slice(1),
    ' ' + testAnswersSecret.slice(1),
    ' ' + testAnswersSecret,
    testAnswersSecret + ' ',
    testAnswersSecret + '0',
])('AC-FAIR-02 rejects an invalid secret before the request body (%#)', async (secret) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
        const input = request('not JSON');
        for (const response of [
            dayResponse(now, secret),
            await guessResponse(input, now, secret),
        ]) {
            expect(response.status).toBe(500);
            expect(response.headers.get('cache-control')).toBe('no-store');
            expect(await response.json()).toEqual({});
        }
        expect(input.bodyUsed).toBe(false);
        expect(log.mock.calls).toEqual(
            Array(2).fill(['ANSWERS_SECRET must contain 64 lowercase hexadecimal digits.'])
        );
    } finally {
        log.mockRestore();
    }
});

test('AC-FAIR-01 guess responses leave no data in the logs', async () => {
    vi.stubGlobal('console', new Console(process.stdout, process.stderr));
    const output = [process.stdout, process.stderr].map((stream) =>
        vi.spyOn(stream, 'write').mockImplementation(() => true)
    );
    try {
        for (const body of [
            valid,
            { ...valid, word: 'zzzzz' },
            { ...valid, day: '2000-02-28' },
            {},
        ]) {
            await guessResponse(request(JSON.stringify(body)), now, testAnswersSecret);
        }
        for (const write of output) expect(write).not.toHaveBeenCalled();
    } finally {
        for (const write of output) write.mockRestore();
        vi.unstubAllGlobals();
    }
});

test('AC-FAIR-01 validates the day before lookup and withholds unfinished answers', async () => {
    for (const [change, expected] of [
        [
            { day: '2000-02-28', word: 'zzzzz' },
            { result: 'new-day', day: valid.day, msToNextDay: msPerDay },
        ],
        [{ word: 'zzzzz' }, { result: 'unknown-word' }],
    ]) {
        const response = await guessResponse(
            request(JSON.stringify({ ...valid, ...change })),
            now,
            testAnswersSecret
        );
        expect(await response.json()).toEqual(expected);
    }
    const response = await guessResponse(
        request(JSON.stringify({ ...valid, attempt: 5 })),
        now,
        testAnswersSecret
    );
    const marked: unknown = await response.json();
    expect(marked).toMatchObject({ result: 'marked', word: 'coçar' });
    expect(marked).not.toHaveProperty('answer');
});

function twoPieces(text: string): Request {
    const bytes = new TextEncoder().encode(text);
    const split = Math.floor(bytes.length / 2);
    const body = new ReadableStream<Uint8Array>({
        start(controller) {
            controller.enqueue(bytes.subarray(0, split));
            controller.enqueue(bytes.subarray(split));
            controller.close();
        },
    });
    return new Request('http://localhost/api/guess', {
        method: 'POST',
        body,
        ...{ duplex: 'half' },
    });
}

test('AC-FAIR-01 measures the UTF-8 bytes before decoding JSON', async () => {
    const blank = JSON.stringify({ ...valid, extra: '' });
    const unused = 1024 - Buffer.byteLength(blank);
    const input = { ...valid, extra: 'é'.repeat(Math.floor(unused / 2)) + 'a'.repeat(unused % 2) };
    const accepted = await guessResponse(twoPieces(JSON.stringify(input)), now, testAnswersSecret);
    expect(accepted.status).toBe(200);
    const oversized = await guessResponse(
        twoPieces(JSON.stringify({ ...input, extra: input.extra + 'a' })),
        now,
        testAnswersSecret
    );
    expect(oversized.status).toBe(400);
});
