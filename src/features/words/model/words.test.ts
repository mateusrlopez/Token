// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest';
import { plainForm } from '../../game/model/plain';
import enFile from '../assets/en.txt?raw';
import enUrl from '../assets/en.txt?url';
import { loadWords, type Language } from './words';
import ptFile from '../assets/pt.txt?raw';
import ptUrl from '../assets/pt.txt?url';

const FILES = new Map([
    [ptUrl, ptFile],
    [enUrl, enFile],
]);

function serve(...failures: (() => Promise<Response>)[]) {
    const fetched = vi.fn((url: string) => {
        const fail = failures.shift();
        return fail ? fail() : Promise.resolve(new Response(FILES.get(url)));
    });
    vi.stubGlobal('fetch', fetched);
    return fetched;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe.each<[Language, string, number, number]>([
    ['pt', ptFile, 8901, 1033],
    ['en', enFile, 6506, 990],
])('the list of %s', (language, file, size, answerCount) => {
    test('AC-GAME-08: every answer is accepted, and no two have one plain form', async () => {
        serve();
        const words = await loadWords(language);
        const { answers } = words;
        expect(answers).toHaveLength(answerCount);
        expect(new Set(answers.map(plainForm)).size).toBe(answerCount);
        for (const answer of answers) {
            const shown = words.acceptedForm(answer);
            expect(shown && plainForm(shown), answer).toBe(plainForm(answer));
        }
    });

    test('has the exact number of words, each of five letters, in capitals and NFC', () => {
        const words = file.split('\n').filter((line) => line !== '');
        expect(words).toHaveLength(size);
        for (const word of words) {
            expect(word).toMatch(/^[A-ZÀ-Ü]{5}$/);
            expect(plainForm(word)).toMatch(/^[A-Z]{5}$/);
        }
    });

    test('has at most one answer and one other word for each plain form', () => {
        const parts = file.trim().split('\n\n');
        expect(parts).toHaveLength(2);
        for (const part of parts) {
            const plain = part.split('\n').map(plainForm);
            expect(new Set(plain).size).toBe(plain.length);
        }
        expect(new Set(file.trim().split(/\n+/)).size, 'a spelling is repeated').toBe(size);
    });

    test('takes at most 25,000 bytes (gzip)', async () => {
        const gzip = new Blob([file]).stream().pipeThrough(new CompressionStream('gzip'));
        const { byteLength } = await new Response(gzip).arrayBuffer();
        expect(byteLength).toBeLessThanOrEqual(25_000);
    });
});

describe('the form shown', () => {
    test.each([
        ['sabia', 'SABIA'],
        ['SÁBIA', 'SABIA'],
        ['sabia\u0301', 'SABIA'],
        ['audio', 'ÁUDIO'],
        ['AUDIO', 'ÁUDIO'],
        ['uteis', 'ÚTEIS'],
        ['pizza', 'PIZZA'],
        ['meses', 'MESES'],
        ['aneis', 'ANÉIS'],
        ['joias', 'JOIAS'],
        ['ureia', 'UREIA'],
        ['ancia', 'ANCIÃ'],
        ['kombi', 'KOMBI'],
        ['hobby', 'HOBBY'],
        ['super', 'SUPER'],
    ])('AC-PT-02, AC-PT-03: %s is shown as %s', async (guess, shown) => {
        serve();
        expect((await loadWords('pt')).acceptedForm(guess)).toBe(shown);
    });

    test('AC-PT-03: an answer may be a less common form', async () => {
        serve();
        expect((await loadWords('pt')).answers).toContain('SABIÁ');
    });

    test.each([
        'https',
        'paulo',
        'lucas',
        'posts',
        'error',
        'email',
        'noias',
        'maßa',
        'ſabia',
        'sabi',
        'sabias',
        'sab a',
        '',
    ])('AC-GAME-03: "%s" is refused in Portuguese', async (guess) => {
        serve();
        expect((await loadWords('pt')).acceptedForm(guess)).toBeNull();
    });

    test('AC-GAME-03: English has its own words', async () => {
        serve();
        const words = await loadWords('en');
        expect(words.acceptedForm('house')).toBe('HOUSE');
        expect(words.acceptedForm('café')).toBeNull();
        expect(words.acceptedForm('cafés')).toBe('CAFES');
        expect(words.acceptedForm('audio')).toBe('AUDIO');
        expect(words.acceptedForm('uteis')).toBeNull();
    });
});

test.each([
    ['no answer', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a page with status 200', () => Promise.resolve(new Response('<!doctype html>\n\n<p>Hi</p>'))],
    ['an empty answer', () => Promise.resolve(new Response(''))],
    ['a list without answers', () => Promise.resolve(new Response('SABIA\nÁUDIO\n'))],
    ['an answer 404', () => Promise.resolve(new Response('Not found', { status: 404 }))],
])('after %s, the list is requested again', async (_, failure) => {
    const fetched = serve(failure);
    await expect(loadWords('pt')).rejects.toThrow();
    expect(fetched).toHaveBeenCalledTimes(1);

    expect((await loadWords('pt')).acceptedForm('audio')).toBe('ÁUDIO');
    expect(fetched).toHaveBeenCalledTimes(2);
});
