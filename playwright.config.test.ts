// @vitest-environment node
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';

const root = import.meta.dirname;

/** The lines "[browser] > file > test" of what a check would run, without running it. */
async function listed(check: string, env: Record<string, string>) {
    const { stdout } = await promisify(execFile)('npm', ['run', '-s', check, '--', '--list'], {
        cwd: root,
        env: { ...process.env, CI: '', WEBKIT: '', ...env },
    });
    return stdout.split('\n').filter((line) => line.trim().startsWith('['));
}

const inBrowser = (lines: string[], browser: string, file: string) =>
    lines.some((line) => line.includes(`[${browser}]`) && line.includes(file));

test('every file in tests/ runs in every browser, and the size runs apart', async () => {
    const [page, size] = await Promise.all([
        listed('check:page', { WEBKIT: '1' }),
        listed('check:size', {}),
    ]);
    const files = readdirSync(path.join(root, 'tests'), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file))
        .filter((file) => file !== 'size.spec.ts');

    expect(files).toContain('page.spec.ts');
    for (const file of files) {
        for (const browser of ['browser-chromium', 'browser-firefox', 'browser-webkit']) {
            expect(inBrowser(page, browser, file), `${file} in ${browser}`).toBe(true);
        }
    }
    expect(page.join()).not.toContain('size.spec.ts');
    expect(size).toHaveLength(1);
    expect(size[0]).toContain('size.spec.ts');
}, 30_000);

test.each([
    [{ CI: '', WEBKIT: '' }, false],
    [{ CI: '', WEBKIT: '1' }, true],
    [{ CI: 'true', WEBKIT: '' }, true],
])(
    'WebKit with %o: %s',
    async (env, expected) => {
        const lines = await listed('check:page', env);
        expect(inBrowser(lines, 'browser-webkit', 'page.spec.ts')).toBe(expected);
    },
    30_000
);
