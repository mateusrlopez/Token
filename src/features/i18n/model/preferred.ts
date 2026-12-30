/**
 * The first language of the game in the ordered list of the browser, in any region and in any case,
 * or English when there is none (AC-PREF-02).
 */
export function preferredLanguage(tags: readonly string[]): 'pt' | 'en' {
    for (const tag of tags) {
        const [language] = tag.toLowerCase().split('-');
        if (language === 'pt' || language === 'en') {
            return language;
        }
    }
    return 'en';
}
