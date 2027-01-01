import type { FullResult, Reporter, Suite } from '@playwright/test/reporter';

export default class NoSkipped implements Reporter {
    private suite?: Suite;

    onBegin(_: unknown, suite: Suite) {
        this.suite = suite;
    }

    async onEnd(result: FullResult) {
        if (result.status !== 'passed') return;
        const invalid = this.suite
            ?.allTests()
            .filter(
                (test) =>
                    test.expectedStatus !== 'passed' ||
                    test.results.some((result) => result.status === 'skipped')
            );
        if (invalid?.length) {
            console.error(
                'Skipped or expected-failure browser tests:',
                invalid.map((test) => test.title)
            );
            return { status: 'failed' as const };
        }
    }
}
