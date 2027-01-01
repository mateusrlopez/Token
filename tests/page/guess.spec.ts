import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { fixedAnswers } from '../answer-fixtures';
import { gameServer, port } from '../server';

const now = '2026-12-31T23:59:59.999Z';
const headers = { 'x-test-now': now };
const valid = { language: 'pt', day: '2026-12-31', attempt: 6, word: 'cocar' };
const noStore = { 'content-type': 'application/json', 'cache-control': 'no-store' };

async function guess(request: APIRequestContext, data: unknown, time = now) {
    const response = await request.post('/api/guess', {
        data: data as object,
        headers: { 'x-test-now': time },
    });
    expect(response.status()).toBe(200);
    expect(response.headers()).toMatchObject(noStore);
    return response.json() as Promise<Record<string, unknown>>;
}

test('AC-DAY-01 and AC-DAY-02 pin the answers across midnight in both languages', async ({
    request,
}) => {
    for (const language of ['pt', 'en'] as const) {
        for (const { day, answer } of fixedAnswers[language]) {
            const time = day === valid.day ? now : day + 'T00:00:00.000Z';
            const word = language === 'pt' ? 'cocar' : 'abbey';
            const result = await guess(request, { ...valid, language, day, word }, time);
            expect(result.answer).toBe(answer);
        }
    }
});

test('AC-DAY-01 repeats the answer across requests and independent server processes', async ({
    request,
}, testInfo) => {
    const secondPort = port + ['chromium', 'firefox', 'webkit'].indexOf(testInfo.project.name) + 1;
    const other = spawn(
        process.execPath,
        [
            '--import',
            './tests/day-clock.ts',
            './node_modules/next/dist/bin/next',
            'start',
            '--port',
            String(secondPort),
        ],
        {
            env: { ...process.env, ...gameServer.env, TZ: 'Pacific/Auckland' },
            stdio: 'ignore',
        }
    );
    const exited = once(other, 'exit');
    try {
        const url = 'http://localhost:' + String(secondPort);
        await expect
            .poll(async () => {
                if (other.exitCode !== null) throw new Error('Second server exited');
                return (
                    await request.get(url + '/api/day', { headers }).catch(() => undefined)
                )?.status();
            })
            .toBe(200);
        for (const language of ['pt', 'en'] as const) {
            const data = { ...valid, language, word: language === 'pt' ? 'cocar' : 'abbey' };
            const expected = await guess(request, data);
            expect((await guess(request, data)).answer).toBe(expected.answer);
            const response = await request.post(url + '/api/guess', { headers, data });
            expect(response.status()).toBe(200);
            expect((await response.json()).answer).toBe(expected.answer);
        }
    } finally {
        other.kill();
        await exited;
    }
});

test('AC-DAY-03 ignores a date and time zone supplied in the address or headers', async ({
    request,
}) => {
    const response = await request.post('/api/guess?day=2000-01-01&tz=Pacific%2FAuckland', {
        headers: {
            ...headers,
            date: 'Sat, 01 Jan 2000 00:00:00 GMT',
            'x-time-zone': 'Pacific/Auckland',
        },
        data: valid,
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).answer).toBe(fixedAnswers.pt[2].answer);
});

test('AC-FAIR-01 only reveals a wrong answer on the sixth attempt', async ({ request }) => {
    const last = await guess(request, valid);
    expect(last.answer).toBe(fixedAnswers.pt[2].answer);
    expect(last.word).toBe('coçar');
    expect(last.marks).toEqual(['absent', 'present', 'absent', 'absent', 'absent']);
    expect(Object.keys(last).sort()).toEqual(['answer', 'marks', 'result', 'word']);
    for (const attempt of [1, 2, 3, 4, 5]) {
        const response = await request.post('/api/guess', { headers, data: { ...valid, attempt } });
        expect(response.status()).toBe(200);
        expect(response.headers()).toMatchObject(noStore);
        expect(
            Object.values(response.headers()).some((value) => value.includes(String(last.answer)))
        ).toBe(false);
        expect(await response.json()).toEqual({
            result: 'marked',
            marks: last.marks,
            word: 'coçar',
        });
    }
});

test('AC-DAY-01 and AC-FAIR-01 reveal the accented answer on any correct attempt', async ({
    request,
}) => {
    for (const attempt of [1, 2, 3, 4, 5, 6]) {
        const result = await guess(
            request,
            { ...valid, day: fixedAnswers.metroDay, attempt, word: 'metro' },
            fixedAnswers.metroDay + 'T00:00:00.000Z'
        );
        expect(result).toEqual({
            result: 'marked',
            word: 'metro',
            answer: 'metrô',
            marks: Array(5).fill('correct'),
        });
    }
});

test('AC-FAIR-01 does not reveal the answer for unknown words and checks the day first', async ({
    request,
}) => {
    for (const attempt of [1, 6]) {
        expect(await guess(request, { ...valid, word: 'zzzzz', attempt })).toEqual({
            result: 'unknown-word',
        });
    }
    for (const day of ['2026-12-30', '2027-01-01']) {
        for (const word of ['cocar', 'zzzzz']) {
            expect(await guess(request, { ...valid, day, word })).toEqual({
                result: 'new-day',
                day: valid.day,
                msToNextDay: 1,
            });
        }
    }
});

test('AC-FAIR-01 rejects malformed input without details', async ({ request }) => {
    const bodies = [
        undefined,
        '{',
        '[]',
        'null',
        '{}',
        ...[null, '2026-04-31'].map((day) => JSON.stringify({ ...valid, day })),
        ...[0, 7, 1.5, '1'].map((attempt) => JSON.stringify({ ...valid, attempt })),
        ...['Metro', 'metrô', 'four', 'sixsix', 12345].map((word) =>
            JSON.stringify({ ...valid, word })
        ),
        ...['fr', 'toString', 1].map((language) => JSON.stringify({ ...valid, language })),
        ...Object.keys(valid).map((field) => JSON.stringify({ ...valid, [field]: undefined })),
    ];
    for (const data of bodies) {
        const response = await request.post('/api/guess', { headers, data });
        expect(response.status()).toBe(400);
        expect(response.headers()).toMatchObject(noStore);
        expect(await response.json()).toEqual({});
    }
});

function bodyOfSize(size: number, letter: string): string {
    const empty = JSON.stringify({ ...valid, extra: '' });
    const remaining = size - Buffer.byteLength(empty);
    const width = Buffer.byteLength(letter);
    return JSON.stringify({
        ...valid,
        extra: letter.repeat(Math.floor(remaining / width)) + 'a'.repeat(remaining % width),
    });
}

function chunkedGuess(
    body: string
): Promise<{ status: number | undefined; noStore: string | undefined; body: string }> {
    return new Promise((resolve, reject) => {
        const outgoing = httpRequest(
            'http://localhost:' + String(port) + '/api/guess',
            {
                method: 'POST',
                headers: {
                    ...headers,
                    'content-type': 'application/json',
                    'transfer-encoding': 'chunked',
                },
            },
            (response) => {
                let text = '';
                response.setEncoding('utf8');
                response.on('data', (chunk: string) => {
                    text += chunk;
                });
                response.on('end', () =>
                    resolve({
                        status: response.statusCode,
                        noStore: response.headers['cache-control'],
                        body: text,
                    })
                );
                response.on('error', reject);
            }
        );
        outgoing.on('error', reject);
        outgoing.write(body.slice(0, 200));
        outgoing.end(body.slice(200));
    });
}

test('AC-FAIR-01 limits the body to 1,024 bytes with or without Content-Length', async ({
    request,
}) => {
    expect((await guess(request, JSON.parse(bodyOfSize(1024, 'é')))).result).toBe('marked');
    const response = await request.post('/api/guess', { headers, data: bodyOfSize(1025, 'a') });
    expect(response.status()).toBe(400);
    expect(response.headers()).toMatchObject(noStore);
    expect(await response.json()).toEqual({});
    expect(await chunkedGuess(bodyOfSize(1025, 'é'))).toEqual({
        status: 400,
        noStore: 'no-store',
        body: '{}',
    });
});

test('AC-FAIR-01 GET is not allowed', async ({ request }) => {
    expect((await request.get('/api/guess')).status()).toBe(405);
});
