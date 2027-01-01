import { en } from './en';
import { pt } from './pt';

/** Each language by the segment of its address. */
export const languages = {
    pt: { htmlLang: 'pt-BR', linkName: 'PT, Português', texts: pt },
    en: { htmlLang: 'en', linkName: 'EN, English', texts: en },
} as const;

export type Language = keyof typeof languages;

export const languageCodes = Object.keys(languages) as Language[];

export function isLanguage(code: string): code is Language {
    return Object.hasOwn(languages, code);
}
