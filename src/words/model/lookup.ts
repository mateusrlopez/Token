export function withoutAccents(word: string): string {
    return word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function findWord(word: string, acceptedWords: readonly string[]): string | undefined {
    const key = withoutAccents(word);
    return acceptedWords.find((spelling) => withoutAccents(spelling) === key)?.toLowerCase();
}
