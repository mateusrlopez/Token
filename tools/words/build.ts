import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { englishWords, linesOf, listFile, portugueseWords } from './lists.ts';
import { filesOfTarball, readSource } from './sources.ts';

const HERE = import.meta.dirname;

function byHand(name: string): string[] {
    return linesOf(readFileSync(path.join(HERE, name), 'utf8'));
}

function write(language: string, words: string[]) {
    const answers = byHand(`${language}-answers.txt`);
    const text = listFile(words, answers);
    writeFileSync(path.join(HERE, '../../src/features/words/assets', `${language}.txt`), text);
    const report = [
        `${String(words.length)} spellings`,
        `${String(linesOf(text).length)} lines`,
        `${String(answers.length)} answers`,
        `${String(gzipSync(text).length)} bytes (gzip)`,
    ];
    console.log(`${language}: ${report.join(', ')}`);
}

const linesOfSource = async (name: 'lexico' | 'conjugacoes' | 'icf') =>
    linesOf((await readSource(name)).toString('utf8'));

write(
    'pt',
    portugueseWords({
        lexico: await linesOfSource('lexico'),
        conjugations: await linesOfSource('conjugacoes'),
        icf: await linesOfSource('icf'),
        added: byHand('pt-added.txt'),
        removed: byHand('pt-removed.txt'),
    })
);
write('en', englishWords(filesOfTarball(await readSource('scowl'))));
