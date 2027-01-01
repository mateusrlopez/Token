import assert from 'node:assert/strict';
import { Server } from 'node:http';

const server = new Server();
const pending: Promise<void>[] = [];

server.on('request', (request) => {
    pending.push(
        Promise.resolve().then(() => {
            const expected = Date.parse(String(request.headers['x-test-now']));
            assert.equal(Date.now(), expected, 'Date.now must use the request clock');
            assert.equal(new Date().getTime(), expected, 'new Date must use the request clock');
        })
    );
});

// Both handlers yield before either reads its clock.
server.emit('request', { headers: { 'x-test-now': '2026-12-31T23:59:59.999Z' } });
server.emit('request', { headers: { 'x-test-now': '2027-01-01T00:00:00.000Z' } });
await Promise.all(pending);
