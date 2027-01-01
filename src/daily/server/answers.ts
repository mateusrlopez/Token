import 'server-only';
import { createHmac } from 'node:crypto';
import type { Language } from '@/i18n/model/languages';
import { msPerDay } from '@/shared/model/utc-day';
import { withoutAccents } from '@/words/model/lookup';
import { enAnswers } from './en-answers';
import { ptAnswers } from './pt-answers';

const lists = { en: enAnswers, pt: ptAnswers };
const cachedOrders = new Map<Language, { key: Buffer; words: string[] }>();

function answerOrder(language: Language, key: Buffer): string[] {
    const cached = cachedOrders.get(language);
    if (cached?.key.equals(key)) return cached.words;

    const words = lists[language]
        .map((word) => ({
            word,
            code: createHmac('sha256', key)
                .update(language + '\n' + withoutAccents(word))
                .digest(),
        }))
        .sort((first, second) => Buffer.compare(first.code, second.code))
        .map(({ word }) => word);
    cachedOrders.set(language, { key, words });
    return words;
}

export function answerFor(language: Language, now: number, key: Buffer): string {
    const words = answerOrder(language, key);
    const day = Math.floor(now / msPerDay);
    return words[((day % words.length) + words.length) % words.length];
}
