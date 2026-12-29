import { en } from './en';
import { pt } from './pt';
import type { Texts } from './texts';

export { preferredLanguage } from './preferred';
export type { Texts } from './texts';

/** The texts of the game, by language. */
export const TEXTS: Record<'pt' | 'en', Texts> = { pt, en };

/** The languages of the game, in the order of the menu: the `lang` of each, and its own name. */
export const LANGUAGES = [
    { language: 'pt', lang: 'pt-BR', code: 'PT', name: 'Português' },
    { language: 'en', lang: 'en', code: 'EN', name: 'English' },
] as const;
