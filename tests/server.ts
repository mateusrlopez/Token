export const port = Number(process.env.PORT ?? 3000);

/** The built game. A server already running is never used, because it may be of another code. */
export const gameServer = {
    command: 'npx next start',
    env: { PORT: String(port), NODE_ENV: 'production' },
    url: `http://localhost:${port}/pt`,
    reuseExistingServer: false,
};
