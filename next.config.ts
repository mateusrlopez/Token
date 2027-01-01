import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function config(phase: string): NextConfig {
    // The development server evaluates code, and injects styles to reload them.
    const development = phase === PHASE_DEVELOPMENT_SERVER;
    const contentSecurityPolicy = [
        "default-src 'self'",
        `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
        ...(development ? ["style-src 'self' 'unsafe-inline'"] : []),
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join('; ');

    return {
        // Otherwise `next dev` writes its own instructions into AGENTS.md.
        agentRules: false,
        // Keep Next.js from upgrading its agent instructions in the worktree.
        experimental: { agentUpgrade: false },
        headers: async () => [
            {
                source: '/:path*',
                headers: [
                    { key: 'Content-Security-Policy', value: contentSecurityPolicy },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'Referrer-Policy', value: 'no-referrer' },
                ],
            },
        ],
    };
}
