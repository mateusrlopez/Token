import { AsyncLocalStorage } from 'node:async_hooks';
import { Server, type IncomingMessage } from 'node:http';

if (new Date('2026-12-31T00:00:00Z').getTimezoneOffset() === 0) {
    throw new Error('Run the built server tests outside UTC');
}

const clock = new AsyncLocalStorage<number>();
const realNow = Date.now;
Date.now = () => clock.getStore() ?? realNow();

const emit = Server.prototype.emit;
Server.prototype.emit = function (event: string | symbol, ...args: unknown[]) {
    if (event === 'request') {
        const request = args[0] as IncomingMessage;
        const time = request.headers['x-test-now'];
        if (typeof time === 'string') {
            return clock.run(Date.parse(time), () => emit.call(this, event, ...args));
        }
    }

    return emit.call(this, event, ...args);
};
