import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

const PT_BR =
    'https://raw.githubusercontent.com/fserb/pt-br/93ba2a6f3b2f85262fba72df09d448c6bb2fa50a/';

/** What the lists are built from. A file with another SHA-256 is refused. */
const SOURCES = {
    lexico: {
        url: `${PT_BR}lexico`,
        sha256: '1148de44d58d59e40ef0a6695acefc031acf3f3e6bbfbfcc4c18d85660bde7c1',
    },
    conjugacoes: {
        url: `${PT_BR}${encodeURIComponent('conjugações')}`,
        sha256: 'eacf64d23e951c032cacf6662a5850b5fefe1f6b770c21c3eb731b75ccc99892',
    },
    icf: {
        url: `${PT_BR}icf`,
        sha256: '5b9c79978eeeba8496749ba5777895bc99cbee8b12a107b7d34e6cae9aabac97',
    },
    scowl: {
        url: 'https://downloads.sourceforge.net/project/wordlist/SCOWL/2020.12.07/scowl-2020.12.07.tar.gz',
        sha256: '5587667caa20c4891390c2d42dbb4d5c4c3f41bee77af1457ece3ba23fb859cc',
    },
};

/** Throws, naming the file, when its content is not the one expected. */
export function checkContent(name: string, content: Uint8Array, sha256: string) {
    const found = createHash('sha256').update(content).digest('hex');
    if (found !== sha256) {
        throw new Error(`${name} is not the expected file: its SHA-256 is ${found}`);
    }
}

/** A source, downloaded only once to a folder outside the repository. */
export async function readSource(name: keyof typeof SOURCES): Promise<Buffer> {
    const { url, sha256 } = SOURCES[name];
    const folder = path.join(tmpdir(), 'token-words');
    const file = path.join(folder, name);

    if (existsSync(file)) {
        const content = readFileSync(file);
        checkContent(file, content, sha256);
        return content;
    }

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`${url} answered ${String(response.status)}`);
    }
    const content = Buffer.from(await response.arrayBuffer());
    checkContent(url, content, sha256);
    mkdirSync(folder, { recursive: true });
    writeFileSync(file, content);
    return content;
}

const BLOCK = 512;

/** The files of a .tar.gz, by their path inside it. Nothing is written to the disk. */
export function filesOfTarball(tarball: Uint8Array): Map<string, Buffer> {
    const tar = gunzipSync(tarball);
    const files = new Map<string, Buffer>();
    let start = 0;
    // Each file is a header of one block and its content, filled up to a whole block.
    while (start < tar.length && tar[start] !== 0) {
        const field = (from: number, length: number) =>
            tar
                .toString('latin1', start + from, start + from + length)
                .split('\0', 1)[0]
                ?.trim() ?? '';
        const size = parseInt(field(124, 12), 8);
        const content = start + BLOCK;
        files.set(field(0, 100), tar.subarray(content, content + size));
        start = content + Math.ceil(size / BLOCK) * BLOCK;
    }
    return files;
}
