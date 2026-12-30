// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { englishWords, isRegularForm, linesOf, listFile, portugueseWords } from './lists.ts';
import { checkContent, filesOfTarball } from './sources.ts';

function portuguese(change: Partial<Parameters<typeof portugueseWords>[0]>) {
    return portugueseWords({
        lexico: [],
        conjugations: [],
        icf: [],
        added: [],
        removed: [],
        ...change,
    });
}

test('lines are read with composed accents, whatever ends them', () => {
    expect(linesOf('a\u0301udio\r\n\nsabia\n')).toEqual(['áudio', 'sabia']);
});

describe('regular forms', () => {
    test.each([
        ['todos', 'todo'],
        ['vezes', 'vez'],
        ['cores', 'cor'],
        ['itens', 'item'],
        ['ações', 'ação'],
        ['cães', 'cão'],
        ['reais', 'real'],
        ['fuzis', 'fuzil'],
        ['úteis', 'útil'],
        ['anéis', 'anel'],
        ['sóis', 'sol'],
        ['meses', 'mês'],
        ['outra', 'outro'],
        ['novas', 'novo'],
    ])('%s is a form of %s', (form, base) => {
        expect(isRegularForm(form, new Set([base]))).toBe(true);
        expect(isRegularForm(form, new Set())).toBe(false);
    });

    test('-es only follows r, s and z', () => {
        expect(isRegularForm('doces', new Set(['doc']))).toBe(false);
    });

    test('they come from the dictionary, not from verb forms', () => {
        const sources = { conjugations: ['falar', 'digno'], icf: ['digna,2'] };
        expect(portuguese(sources)).toEqual(['digno', 'falar']);
        expect(portuguese({ ...sources, lexico: ['digno'] })).toContain('digna');
    });
});

describe('the Portuguese words', () => {
    test('the most common come first, then the alphabetical order', () => {
        expect(
            portuguese({
                lexico: ['sábia', 'sabiá', 'zebra', 'abade'],
                conjugations: ['sabia'],
                icf: ['sabiá,12.5', 'sabia,9.1', 'sábia,12.5'],
            })
        ).toEqual(['sabia', 'sabiá', 'sábia', 'abade', 'zebra']);
    });

    test('only five letters, before any change to capitals', () => {
        const lexico = ['maßa', 'ſabia', 'sabi', 'a-boa', 'Paulo', 'ação'];
        expect(portuguese({ lexico })).toEqual([]);
        expect(portuguese({ lexico: ['áudio'] })).toEqual(['áudio']);
    });

    test('one spelling is added or removed by hand, and a useless line is refused', () => {
        const lexico = ['sabia', 'sábia'];
        expect(portuguese({ lexico, added: ['meses'], removed: ['sábia'] })).toEqual([
            'meses',
            'sabia',
        ]);
        expect(() => portuguese({ lexico, added: ['sabia'] })).toThrow('sabia');
        expect(() => portuguese({ lexico, added: ['mês'] })).toThrow('mês');
        expect(() => portuguese({ lexico, removed: ['lucas'] })).toThrow('lucas');
    });
});

describe('the file of a list', () => {
    test('has the other words, then the answers in their order, without repeating a spelling', () => {
        expect(listFile(['sabia', 'sabiá', 'zebra', 'áudio'], ['zebra', 'sabiá'])).toBe(
            'SABIA\nÁUDIO\n\nZEBRA\nSABIÁ\n'
        );
    });

    test('refuses an answer out of the list, removed by hand included, and names it', () => {
        expect(() => listFile(['sabia'], ['sábia'])).toThrow('sábia');
        const words = portuguese({ lexico: ['lucas', 'sabia'], removed: ['lucas'] });
        expect(() => listFile(words, ['lucas'])).toThrow('lucas');
    });

    test('refuses two answers with one plain form, and names both', () => {
        expect(() => listFile(['sabia', 'sabiá'], ['sabia', 'sabiá'])).toThrow('sabia and sabiá');
        expect(() => listFile(['sabia'], ['sabia', 'sabia'])).toThrow('sabia and sabia');
    });
});

describe('the committed lists come from the files kept by hand', () => {
    const read = (file: string) =>
        readFileSync(path.join(import.meta.dirname, file), 'utf8').toUpperCase();

    test.each(['pt', 'en'])('the answers of %s, in the same order', (language) => {
        const [, answers] = read(`../../src/features/words/assets/${language}.txt`).split('\n\n');
        expect(answers).toBe(read(`${language}-answers.txt`));
    });

    test('every Portuguese word added, and none removed', () => {
        const words = new Set(linesOf(read('../../src/features/words/assets/pt.txt')));
        expect(linesOf(read('pt-added.txt')).filter((word) => !words.has(word))).toEqual([]);
        expect(linesOf(read('pt-removed.txt')).filter((word) => words.has(word))).toEqual([]);
    });
});

/** One file of a tar: a header with its name and size, and its content in whole blocks. */
function tarEntry(name: string, content: Buffer): Buffer {
    const header = Buffer.alloc(512);
    header.write(name, 0, 'latin1');
    header.write(content.length.toString(8).padStart(11, '0'), 124, 'latin1');
    return Buffer.concat([header, content, Buffer.alloc((512 - (content.length % 512)) % 512)]);
}

test('English comes from the three regions, without accents and words with capitals', () => {
    const entries = ['english', 'american', 'british'].flatMap((region) =>
        [10, 20, 35, 40, 50, 55, 60, 70].map((size) => {
            const special = region === 'british' && size === 70;
            const text = special ? 'cafés\nOKing\nhouse\ntoo-b\ncat\n' : 'house\n'.repeat(100);
            return tarEntry(
                `scowl-2020.12.07/final/${region}-words.${String(size)}`,
                Buffer.from(text, 'latin1')
            );
        })
    );
    const files = filesOfTarball(gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)])));
    expect(files.size).toBe(24);
    expect(englishWords(files)).toEqual(['cafes', 'house']);

    files.delete('scowl-2020.12.07/final/british-words.70');
    expect(() => englishWords(files)).toThrow('british-words.70');
});

test('a source with another content is refused, and named', () => {
    expect(() => {
        checkContent('icf', Buffer.from('other'), '0'.repeat(64));
    }).toThrow('icf');
});
