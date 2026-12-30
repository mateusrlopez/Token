export type Use = 'types' | 'value';

/** Of a part, only these files, each one as said. Not even the types of the others. */
export type Files = Record<string, Use>;

export const F = 'src/features';

type Uses = Record<string, Use | Files>;

/** The only file of the game that the word lists may use. It imports nothing. */
const PLAIN_FORM: Files = { 'plain.ts': 'value' };

/** What every screen may use, of any domain: the shared code knows nothing of the game. */
const SHARED: Uses = {
    'src/shared/components': 'value',
    'src/shared/hooks': 'value',
    'src/shared/utils': 'value',
};

/** For the store, the only one that reaches what is saved, the words, the date and the counting. */
const EVERY_MODEL: Uses = {
    [`${F}/game/model`]: 'value',
    [`${F}/stats/model`]: 'value',
    [`${F}/daily/model`]: 'value',
    [`${F}/words/model`]: 'value',
    [`${F}/storage/model`]: 'value',
    [`${F}/i18n/model`]: 'value',
};

/**
 * The "May use" column of docs/architecture.md, for each part: a folder of a domain, of `shared` or
 * of `app`. A part may use itself. Every other pair is refused, and so is code in a folder that is not
 * here, such as those of styles and of word lists.
 */
export const MAY_USE: Record<string, Uses> = {
    [`${F}/game/model`]: {},
    [`${F}/game/hooks`]: { ...SHARED, [`${F}/game/model`]: 'types' },
    [`${F}/game/components`]: {
        ...SHARED,
        [`${F}/game/model`]: 'types',
        [`${F}/game/hooks`]: 'value',
        [`${F}/i18n/model`]: 'types',
    },

    [`${F}/stats/model`]: { [`${F}/game/model`]: 'types' },
    [`${F}/stats/components`]: {
        ...SHARED,
        [`${F}/stats/model`]: 'types',
        [`${F}/i18n/model`]: 'types',
    },

    [`${F}/daily/model`]: {},

    [`${F}/words/model`]: { [`${F}/game/model`]: PLAIN_FORM, [`${F}/words/assets`]: 'value' },

    [`${F}/storage/model`]: { [`${F}/game/model`]: 'types', [`${F}/stats/model`]: 'types' },

    [`${F}/i18n/model`]: {},

    [`${F}/session/model`]: {
        [`${F}/game/model`]: 'value',
        [`${F}/storage/model`]: 'types',
        [`${F}/words/model`]: 'types',
    },
    [`${F}/session/stores`]: { ...EVERY_MODEL, [`${F}/session/model`]: 'value' },
    [`${F}/session/utils`]: { [`${F}/session/stores`]: 'types', [`${F}/i18n/model`]: 'value' },
    [`${F}/session/hooks`]: {
        ...SHARED,
        [`${F}/session/model`]: 'value',
        [`${F}/session/stores`]: 'types',
        [`${F}/session/utils`]: 'value',
    },
    [`${F}/session/components`]: {
        ...SHARED,
        [`${F}/session/model`]: 'types',
        [`${F}/i18n/model`]: 'value',
    },

    'src/shared/components': { 'src/shared/hooks': 'value', 'src/shared/utils': 'value' },
    'src/shared/hooks': {},
    'src/shared/utils': { 'src/shared/hooks': 'value' },

    // The files right in it: the entry of the game.
    'src/app': { 'src/app/pages': 'value', 'src/app/styles': 'value' },
    'src/app/pages': {
        ...SHARED,
        [`${F}/game/model`]: 'types',
        [`${F}/game/components`]: 'value',
        [`${F}/stats/components`]: 'value',
        [`${F}/i18n/model`]: 'value',
        [`${F}/session/model`]: 'value',
        [`${F}/session/stores`]: { 'useGame.ts': 'value', 'gameSession.ts': 'types' },
        [`${F}/session/utils`]: 'value',
        [`${F}/session/hooks`]: 'value',
        [`${F}/session/components`]: 'value',
    },
    'src/app/states': {
        ...SHARED,
        'src/app/styles': 'value',
        [`${F}/game/components`]: 'value',
        [`${F}/stats/components`]: 'value',
        [`${F}/i18n/model`]: 'value',
        [`${F}/session/hooks`]: 'value',
        [`${F}/session/components`]: 'value',
    },

    'tools/words': { [`${F}/game/model`]: PLAIN_FORM },
    'tools/webkit': {},
};
