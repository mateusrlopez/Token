import type { Game } from './game';
import type { Mark } from './rules';

const priority: Record<Mark, number> = { absent: 0, present: 1, correct: 2 };

export function keyMarks(
    game: Game,
    normalize: (spelling: string) => string
): ReadonlyMap<string, Mark> {
    const keys = new Map<string, Mark>();

    for (const { spelling, marks } of game) {
        const letters = normalize(spelling);
        for (const [index, mark] of marks.entries()) {
            const letter = letters[index];
            const previous = keys.get(letter);
            if (previous === undefined || priority[mark] > priority[previous]) {
                keys.set(letter, mark);
            }
        }
    }

    return keys;
}
