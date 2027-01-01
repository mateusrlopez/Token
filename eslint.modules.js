// The tables of "Modules" in docs/architecture.md.
import boundaries from 'eslint-plugin-boundaries';

/** What each domain may use, besides itself. */
const mayUse = {
    app: ['play', 'daily', 'contract', 'i18n', 'shared'],
    play: ['game', 'words', 'stats', 'share', 'help', 'storage', 'contract', 'i18n', 'shared'],
    daily: ['game', 'words', 'contract', 'i18n', 'shared'],
    game: ['words', 'i18n', 'shared'],
    words: ['i18n'],
    stats: ['i18n', 'shared'],
    share: ['game', 'i18n', 'shared'],
    help: ['game', 'i18n', 'shared'],
    storage: ['game', 'stats', 'i18n', 'shared'],
    contract: ['game', 'i18n', 'shared'],
    i18n: [],
    shared: [],
};

const folders = ['model', 'components', 'hooks', 'server'];
const ownFolders = { daily: ['model', 'server'], words: [...folders, 'data'] };
const foldersOf = (domain) => ownFolders[domain] ?? folders;

/** Which folders of its own domain each folder may use. */
const within = {
    model: ['model', 'data'],
    components: ['model', 'components', 'hooks', 'data'],
    hooks: ['model', 'components', 'hooks', 'data'],
    server: ['model', 'server', 'data'],
    data: [],
};

const domains = Object.keys(mayUse).filter((domain) => domain !== 'app');
const typesOf = (domain, list) =>
    list
        .filter((folder) => foldersOf(domain).includes(folder))
        .map((folder) => `${domain}.${folder}`);

/** What another domain may use. `server/` is only for the functions of `app/`. */
const seenByOthers = (domain) =>
    typesOf(domain, [
        'model',
        'components',
        'data',
        ...(['storage', 'shared'].includes(domain) ? ['hooks'] : []),
    ]);

const serverOf = (domain) => mayUse[domain].flatMap((other) => typesOf(other, ['server']));

const allow = (from, to) => ({ from, allow: { to: { element: { type: to } } } });
const element = (type) => ({ element: { type } });
const testFile = { file: { categories: 'test' } };

const code = '{js,jsx,mjs,cjs,ts,tsx,mts,cts}';
const testPattern = `src/**/*.{test,spec}.${code}`;

const policies = [
    // Packages are free, except in model/, refused further down.
    { allow: { to: { module: { origin: ['external', 'core'] } } } },
    allow(element('app'), ['app', ...mayUse.app.flatMap(seenByOthers)]),
    allow({ element: { type: 'app' }, file: { categories: 'function' } }, serverOf('app')),
    ...domains.flatMap((domain) =>
        foldersOf(domain).map((folder) =>
            allow(element(`${domain}.${folder}`), [
                ...typesOf(domain, within[folder]),
                ...mayUse[domain].flatMap(seenByOthers),
            ])
        )
    ),
    {
        from: element(domains.map((domain) => `${domain}.model`)),
        disallow: { to: { module: { origin: ['external', 'core'] } } },
    },
    // A test reaches the server code of what it may use, and the tools of the tests.
    ...domains.map((domain) =>
        allow({ ...element(typesOf(domain, folders)), ...testFile }, [
            ...typesOf(domain, ['server']),
            ...serverOf(domain),
        ])
    ),
    allow({ ...element('app'), ...testFile }, serverOf('app')),
    { from: testFile, allow: { to: { module: { origin: ['external', 'core'] } } } },
];

const dependencies = (policies) => [
    'error',
    {
        default: 'disallow',
        checkAllOrigins: true,
        checkUnknownLocals: true,
        checkInternals: true,
        policies,
    },
];

export const modules = [
    {
        files: [`src/**/*.${code}`],
        plugins: { boundaries },
        settings: {
            'boundaries/elements': [
                { type: 'app', pattern: 'src/app', partialMatch: false },
                ...domains.flatMap((domain) =>
                    foldersOf(domain).map((folder) => ({
                        type: `${domain}.${folder}`,
                        pattern: `src/${domain}/${folder}`,
                        partialMatch: false,
                    }))
                ),
            ],
            'boundaries/files': [
                { pattern: `src/app/**/route.${code}`, category: 'function' },
                { pattern: testPattern, category: 'test' },
            ],
        },
        rules: {
            'boundaries/dependencies': dependencies(policies),
            'boundaries/no-unknown-files': 'error',
        },
    },
    {
        files: [`src/**/*.${code}`],
        ignores: [testPattern],
        rules: {
            'boundaries/dependencies': dependencies([
                ...policies,
                { disallow: { to: { file: { categories: 'test' } } } },
                { disallow: { to: { file: { categories: 'function' } } } },
            ]),
        },
    },
];
