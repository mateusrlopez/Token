import { EndPanel } from '../../features/game/components/EndPanel';
import type { GameSession } from '../../features/session/stores/gameSession';
import type { Texts } from '../../features/i18n/model/texts';

/** `04:12:36`. */
const clockOf = (seconds: number) =>
    [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');

interface Actions {
    play: () => void;
    share: () => void;
    statistics: () => void;
}

/** What the end panel says under the result, and its buttons. */
function waitOf(
    texts: Texts,
    nextWordIn: number | null,
    /** `share` is null when there is nothing to share. */
    { play, share, statistics }: Omit<Actions, 'share'> & { share: (() => void) | null }
) {
    const main = (text: string, onPress: () => void) => ({ kind: 'main', text, onPress }) as const;
    const secondary = (text: string, onPress: () => void) =>
        ({ kind: 'secondary', text, onPress }) as const;
    const { end } = texts;

    if (nextWordIn !== null && nextWordIn > 0) {
        return {
            note: end.nextWord(clockOf(nextWordIn)),
            buttonsId: 'waiting',
            buttons: [
                ...(share ? [main(end.share, share)] : []),
                secondary(texts.actions.statistics, statistics),
            ],
        };
    }
    const shareToo = share ? [secondary(end.share, share)] : [];
    return nextWordIn === null
        ? { buttonsId: 'free', buttons: [main(end.playAgain, play), ...shareToo] }
        : {
              note: end.newWord,
              buttonsId: 'arrived',
              buttons: [main(end.playNow, play), ...shareToo],
          };
}

interface GameEndProps {
    game: Pick<GameSession, 'id' | 'status' | 'guesses' | 'gaveUp' | 'nextWordIn'>;
    answer: string;
    texts: Texts;
    /** See EndPanel. */
    reason: 'end' | 'opening' | 'switch';
    covered: boolean;
    actions: Actions;
}

/** The end panel of the game on the screen, another one for each game. */
export function GameEnd({ game, answer, texts, reason, covered, actions }: GameEndProps) {
    const { id, status, guesses } = game;
    const title =
        status === 'won'
            ? texts.end.won(guesses.length)
            : { line: game.gaveUp ? texts.end.gaveUp : texts.end.lost, large: answer };
    const wait = waitOf(texts, game.nextWordIn, {
        ...actions,
        share: guesses.length > 0 ? actions.share : null,
    });
    return (
        <EndPanel
            key={id}
            title={title}
            word={status === 'lost'}
            reason={reason}
            covered={covered}
            {...wait}
        />
    );
}
