import { maxAttempts, type Mark } from './rules';

export type Guess = Readonly<{ spelling: string; marks: readonly Mark[] }>;
export type Game = readonly Guess[];
export type GameStatus = 'open' | 'won' | 'lost';

export function gameStatus(game: Game): GameStatus {
    const lastGuess = game.at(-1);
    if (lastGuess?.marks.every((mark) => mark === 'correct')) return 'won';
    return game.length === maxAttempts ? 'lost' : 'open';
}

export function addGuess(game: Game, spelling: string, marks: readonly Mark[]): Game {
    if (gameStatus(game) !== 'open') throw new Error('The game is finished');
    return [...game, { spelling, marks: [...marks] }];
}
