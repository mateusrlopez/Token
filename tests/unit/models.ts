import { globSync } from 'node:fs';
import { relative, sep } from 'node:path';
import type { Reporter, TestModule } from 'vitest/node';

function modelDomain(path: string) {
    const [root, domain, folder] = path.split(sep);
    return root === 'src' && folder === 'model' ? domain : undefined;
}

export default class ModelReporter implements Reporter {
    onTestRunEnd(modules: readonly TestModule[]) {
        const domains = new Set(
            globSync('src/*/model/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}', {
                exclude: ['**/*.{test,spec}.{ts,tsx}'],
            }).map(modelDomain)
        );
        for (const testModule of modules) {
            for (const test of testModule.children.allTests()) {
                if (test.result().state === 'skipped' || test.options.fails) {
                    throw new Error(
                        `Skipped, todo or expected-failure unit test: ${test.fullName}`
                    );
                }
            }
            if (!testModule.children.allTests('passed').next().done) {
                domains.delete(modelDomain(relative(process.cwd(), testModule.moduleId)));
            }
        }
        if (domains.size) {
            throw new Error(`No passing model tests for: ${[...domains].sort().join(', ')}`);
        }
    }
}
