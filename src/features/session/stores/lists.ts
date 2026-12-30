import type { Language } from '../../storage/model/storage';
import { loadWords, type Words } from '../../words/model/words';

export interface Lists {
    /** The words of a language, or null while they are not here. */
    known: (language: Language) => Words | null;
    /** Requests them, unless they are here or on their way. `onArrival` is called when they come. */
    request: (language: Language, onArrival: () => void) => void;
}

/** The words of each language, requested once. */
export function openLists(): Lists {
    /** `coming` while they are on their way. */
    const lists = new Map<Language, Words | 'coming'>();
    return {
        known: (language) => {
            const list = lists.get(language);
            return list === undefined || list === 'coming' ? null : list;
        },
        request: (language, onArrival) => {
            if (lists.has(language)) {
                return;
            }
            lists.set(language, 'coming');
            loadWords(language).then(
                (words) => {
                    lists.set(language, words);
                    onArrival();
                },
                () => {
                    // The page stays as it is while loading. The message is slice 13.
                    lists.delete(language);
                }
            );
        },
    };
}
