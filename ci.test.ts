// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';

const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), 'utf8');

const workflow = read('.github/workflows/check.yml').split('\njobs:\n')[1] ?? '';
const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

/** The items of a list written in one line of the workflow, as in "needs: [code, page]". */
const list = (key: string) =>
    new RegExp(`^ +${key}: \\[(.+)\\]$`, 'm').exec(workflow)?.[1]?.split(', ') ?? [];

afterEach(() => {
    vi.unstubAllEnvs();
});

test('CI runs every check of "npm run check", except the build, which check:page makes', () => {
    const inCi = [...workflow.matchAll(/^ +(?:- )?run: (.+)$/gm)].map((match) => match[1] ?? '');
    const checks = (scripts.check ?? '').split(' && ').filter((check) => check !== 'npm run build');

    // CI runs the command of check:page itself, with one browser in each part.
    const page = `npx ${scripts['check:page'] ?? ''}`;
    const pageInParts = page.replace('"browser-*"', 'browser-${{ matrix.browser }}');

    expect(checks).toContain('npm run check:page');
    for (const check of checks) {
        const command = check === 'npm run check:page' ? pageInParts : check;
        expect(inCi, `${check} is missing from check.yml, as "${command}"`).toContain(command);
    }
});

test('CI runs every browser of playwright.config.ts', async () => {
    vi.stubEnv('CI', 'true');
    const { default: config } = await import('./playwright.config');
    const browsers = (config.projects ?? [])
        .map((project) => project.name ?? '')
        .filter((name) => name.startsWith('browser-'));

    expect(browsers).not.toHaveLength(0);
    for (const browser of browsers) {
        expect(
            list('browser').map((name) => `browser-${name}`),
            `${browser} is missing from check.yml`
        ).toContain(browser);
    }
});

test('the job "check" waits for every other job', () => {
    const jobs = [...workflow.matchAll(/^ {4}([\w-]+):$/gm)].map((match) => match[1] ?? '');

    expect(jobs).toContain('check');
    for (const job of jobs.filter((job) => job !== 'check')) {
        expect(list('needs'), `${job} is missing from the needs of "check"`).toContain(job);
    }
});
