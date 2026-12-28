import {
    type ChildProcess,
    execFileSync,
    spawn,
    type SpawnOptions,
    spawnSync,
} from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { constants, userInfo } from 'node:os';
import path from 'node:path';
import playwright from '@playwright/test/package.json' with { type: 'json' };

const ROOT = path.join(import.meta.dirname, '../..');
const IMAGE = `mcr.microsoft.com/playwright:v${playwright.version}-noble`;

// The project is mounted read-only and copied inside the container, so nothing is written here.
// Vite rewrites its cache while other checks run, so the copy goes without it.
const IN_CONTAINER = `
set -eo pipefail
mkdir /tmp/token
cd /tmp/token
tar -C /project --exclude='node_modules/.vite*' --null -T - -c | tar -x
node_modules/.bin/playwright test --project=browser-webkit "$@"
`;

/** The files as they are, commits or not. Git ends other worktrees with "/", and they stay out. */
function projectFiles(): string[] {
    const args = ['ls-files', '-z', '--cached', '--others', '--exclude-standard'];
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
        .split('\0')
        .filter((file) => file && !file.endsWith('/') && existsSync(path.join(ROOT, file)));
}

/** Runs a command of Docker and gives its exit code. */
function docker(args: string[], options: SpawnOptions): Promise<number | null> {
    return new Promise((resolve) => spawn('docker', args, options).on('close', resolve));
}

async function run() {
    const files = projectFiles();
    if (spawnSync('docker', ['image', 'inspect', IMAGE], { stdio: 'ignore' }).status !== 0) {
        const { status } = spawnSync('docker', ['pull', IMAGE], { stdio: 'inherit' });
        if (status !== 0) {
            process.exitCode = status ?? 1;
            return;
        }
    }

    const now: { stopped?: number; tests?: ChildProcess } = {};
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
        process.on(signal, () => {
            now.stopped = 128 + constants.signals[signal];
            // Bash waits for the tests after SIGINT, but not after SIGTERM.
            now.tests?.kill('SIGTERM');
        });
    }

    // Ctrl+C does not reach a detached command. Creating always ends before removing starts, or
    // a container could appear after it.
    const name = `token-check-webkit-${randomUUID()}`;
    const { uid, gid } = userInfo();
    const created = await docker(
        [
            ...['create', '--rm', '--init', '--interactive', '--ipc=host', '--name', name],
            ...['--user', `${String(uid)}:${String(gid)}`, '--env', 'HOME=/tmp'],
            ...['--env', 'WEBKIT=1', '--volume', `${ROOT}:/project:ro`, IMAGE],
            ...['bash', '-c', IN_CONTAINER, 'bash', ...process.argv.slice(2)],
        ],
        { detached: true, stdio: ['ignore', 'ignore', 'inherit'] }
    );

    let code = created;
    if (created === 0 && now.stopped === undefined) {
        const tests = spawn('docker', ['start', '--attach', '--interactive', name], {
            stdio: ['pipe', 'inherit', 'inherit'],
        });
        now.tests = tests;
        // Docker may stop before it reads the list. Its exit code tells the failure.
        tests.stdin.on('error', () => undefined);
        tests.stdin.end([...files, 'node_modules'].join('\0'));
        code = await new Promise<number | null>((resolve) => tests.on('close', resolve));
    }

    await docker(['rm', '--force', name], { detached: true, stdio: 'ignore' });
    process.exitCode = now.stopped ?? code ?? 1;
}

const { error, status } = spawnSync('docker', ['version'], { stdio: 'ignore' });
if (error) {
    console.error('check:webkit needs Docker, and the command "docker" was not found.');
    process.exitCode = 1;
} else if (status !== 0) {
    console.error('check:webkit needs Docker running, and it does not answer.');
    process.exitCode = 1;
} else {
    await run();
}
