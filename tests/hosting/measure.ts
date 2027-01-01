import { get as httpGet } from 'node:http';
import { get as httpsGet } from 'node:https';
import { setTimeout as pause } from 'node:timers/promises';
import { isDayReply } from '../../src/contract/model/day.ts';
import { msPerDay } from '../../src/shared/model/utc-day.ts';

const timeoutMs = 10_000;

function checkBody(body: string) {
    const reply: unknown = JSON.parse(body);
    if (!isDayReply(reply)) throw new Error('Invalid day reply');

    const midnight = Date.parse(reply.day + 'T00:00:00.000Z') + msPerDay;
    const reportedTime = midnight - reply.msToNextDay;
    if (Math.abs(reportedTime - Date.now()) > 60_000)
        throw new Error('Clock differs by over 1 minute');
}

async function sample(address: URL) {
    const start = performance.now();
    const get = address.protocol === 'https:' ? httpsGet : httpGet;
    const signal = AbortSignal.timeout(timeoutMs);
    let status: number | undefined;
    let region: string | undefined;
    let elapsed = 0;
    let failure: string | undefined;

    try {
        const response = await new Promise<import('node:http').IncomingMessage>(
            (resolve, reject) => {
                get(address, { agent: false, signal }, resolve).on('error', reject);
            }
        );

        status = response.statusCode;
        region = response.headers['x-vercel-id']?.toString().split('::').at(-2);

        response.setEncoding('utf8');
        let body = '';
        for await (const chunk of response) body += chunk;
        elapsed = performance.now() - start;

        if (elapsed > timeoutMs) throw new Error('Reply exceeded 10 seconds');
        if (status !== 200) throw new Error('Expected HTTP 200');
        if (response.headers['x-vercel-cache'] !== 'MISS') throw new Error('Expected cache MISS');
        if (region !== 'gru1') throw new Error('Expected execution in gru1');
        checkBody(body);
    } catch (error) {
        elapsed ||= performance.now() - start;
        failure = signal.aborted ? 'Reply timed out after 10 seconds' : String(error);
    }

    return { elapsed, status, region, failure };
}

async function measure(address: URL, pauseMs: number) {
    let totalFast = 0;
    let totalFailed = 0;

    for (const { label, count, wait } of [
        { label: 'Consecutive', count: 90, wait: 0 },
        { label: 'After pause', count: 10, wait: pauseMs },
    ]) {
        let fast = 0;
        let failed = 0;

        for (let call = 1; call <= count; call++) {
            if (wait) await pause(wait);
            const { elapsed, status, region, failure } = await sample(address);
            if (failure) failed++;
            else if (elapsed <= 1_000) fast++;

            console.log(
                `${label} ${call}/${count} | ${elapsed.toFixed(1)} ms | HTTP ${status ?? '-'} | ${region ?? '-'} | ${failure ?? 'OK'}`
            );
        }

        console.log(`${label} total | ${fast}/${count} within 1 s | ${failed}/${count} failures`);
        totalFast += fast;
        totalFailed += failed;
    }

    console.log(`Overall | ${totalFast}/100 within 1 s | ${totalFailed}/100 failures`);
    if (totalFast < 95 || totalFailed > 0) process.exitCode = 1;
}

const [host, pauseArgument = '1800000'] = process.argv.slice(2);
const pauseMs = Number(pauseArgument);

if (!host || !/^\d+$/.test(pauseArgument) || pauseMs > 2_147_483_647 || process.argv.length > 4) {
    throw new Error('Usage: node tests/hosting/measure.ts <address> [pause-ms]');
}

const address = new URL('/api/day', host);
if (!['http:', 'https:'].includes(address.protocol))
    throw new Error('Use an HTTP or HTTPS address');

await measure(address, pauseMs);
