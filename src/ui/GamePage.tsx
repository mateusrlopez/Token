import { useEffect, useRef, useState } from 'react';
import { TEXTS } from '../i18n';
import { letterOf, useGame } from '../session';
import type { GameSession, Mode } from '../session';
import { Board } from './Board';
import { Dialog } from './Dialog';
import { EndPanel } from './EndPanel';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Keyboard } from './Keyboard';
import { Message } from './Message';
import { ModeSwitch } from './ModeSwitch';
import { PageFrame } from './PageFrame';
import type { PieceContent } from './Piece';
import { useChosenTheme, useTheme } from './theme';
import { useBoardMotion } from './useBoardMotion';
import type { BoardMotion } from './useBoardMotion';
import { usePhysicalKeyboard } from './usePhysicalKeyboard';

const MESSAGE_TIME = 2000;
const PLACES = [0, 1, 2, 3, 4];
const ROWS = [0, 1, 2, 3, 4, 5];

const texts = TEXTS.pt;
const doNothing = () => undefined;

/** `04:12:36`. */
const clockOf = (seconds: number) =>
    [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');

function rowsOf(
    { status, guesses, typed }: GameSession,
    { busy, turned }: BoardMotion
): PieceContent[][] {
    return ROWS.map((row) => {
        const current = status === 'playing' && !busy && row === guesses.length;
        const turning = turned && row === guesses.length - 1;
        return PLACES.map((place): PieceContent => {
            const marked = guesses[row]?.[place];
            if (marked && turning && !turned.includes(place)) {
                // As it was typed, without its accent.
                return { state: 'typed', letter: letterOf(marked.letter) ?? marked.letter };
            }
            if (marked) {
                return { state: marked.mark, letter: marked.letter };
            }
            const letter = current ? typed.charAt(place) : '';
            return letter ? { state: 'typed', letter } : { state: 'empty', current };
        });
    });
}

/** What the end panel says under the result, and its button. */
function waitOf(nextWordIn: number | null) {
    if (nextWordIn === null) {
        return { button: texts.end.playAgain };
    }
    return nextWordIn > 0
        ? { note: texts.end.nextWord(clockOf(nextWordIn)), button: null }
        : { note: texts.end.newWord, button: texts.end.playNow };
}

export function GamePage() {
    const game = useGame();
    useChosenTheme(game.theme);
    const theme = useTheme();
    const { id, status, guesses, answer, refusal, press, dismissRefusal, playAgain } = game;
    const { nextWordIn } = game;
    // Only the keyboard that takes the place of the button that was touched.
    const [replayed, setReplayed] = useState(false);
    const board = useRef<HTMLDivElement>(null);
    const motion = useBoardMotion(game, board);
    const { busy } = motion;
    // The notice waits for the reveal and for the wave of a win.
    const noticeOpen = game.savingRefused && !busy;
    usePhysicalKeyboard(status === 'playing' || busy, noticeOpen, id, busy ? doNothing : press);

    // Only the game that was going on here can end: a saved one opens with its end panel, and so
    // does the one of the other mode.
    const [playedHere, setPlayedHere] = useState<string | null>(null);
    if (status === 'playing' && playedHere !== id) {
        setPlayedHere(id);
    }
    const [switched, setSwitched] = useState(false);
    const chooseMode = (mode: Mode) => {
        if (mode === game.mode) {
            return;
        }
        setReplayed(false);
        setPlayedHere(null);
        setSwitched(true);
        game.chooseMode(mode);
        window.scrollTo({ top: 0, behavior: 'instant' });
    };

    useEffect(() => {
        if (!refusal) {
            return;
        }
        const timer = setTimeout(dismissRefusal, MESSAGE_TIME);
        return () => {
            clearTimeout(timer);
        };
    }, [refusal, dismissRefusal]);

    return (
        <>
            <PageFrame
                name="Token"
                actions={
                    <>
                        <IconButton name={texts.actions.language} onClick={doNothing}>
                            PT
                        </IconButton>
                        <IconButton
                            name={
                                theme === 'dark'
                                    ? texts.actions.lightTheme
                                    : texts.actions.darkTheme
                            }
                            onClick={() => {
                                game.chooseTheme(theme === 'dark' ? 'light' : 'dark');
                            }}>
                            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
                        </IconButton>
                        <IconButton name={texts.actions.statistics} onClick={doNothing}>
                            <Icon name="statistics" />
                        </IconButton>
                        <IconButton name={texts.actions.help} onClick={doNothing}>
                            <Icon name="help" />
                        </IconButton>
                    </>
                }
                modes={
                    <ModeSwitch
                        options={[
                            { mode: 'daily', text: texts.modes.daily },
                            { mode: 'free', text: texts.modes.free },
                        ]}
                        selected={game.mode}
                        onSelect={chooseMode}
                    />
                }
                message={
                    refusal && (
                        <Message text={texts.messages[refusal.reason]} onClose={dismissRefusal} />
                    )
                }
                board={
                    <Board
                        ref={board}
                        rows={rowsOf(game, motion)}
                        waving={motion.waving ? guesses.length - 1 : undefined}
                    />
                }
                keyboard={
                    answer === null || busy ? (
                        <Keyboard
                            marks={motion.keyMarks}
                            texts={texts.keys}
                            loading={status === 'loading'}
                            locked={busy || noticeOpen}
                            deafStart={replayed}
                            board={id}
                            onKey={press}
                        />
                    ) : (
                        <EndPanel
                            key={id}
                            title={
                                status === 'won'
                                    ? texts.end.won(guesses.length)
                                    : { line: texts.end.lost, large: answer }
                            }
                            word={status === 'lost'}
                            reason={playedHere === id ? 'end' : switched ? 'switch' : 'opening'}
                            covered={noticeOpen}
                            {...waitOf(nextWordIn)}
                            onButton={() => {
                                setReplayed(true);
                                playAgain();
                            }}
                        />
                    )
                }
            />
            {noticeOpen && (
                <Dialog
                    title={texts.notSaving.title}
                    text={texts.notSaving.text}
                    button={texts.notSaving.close}
                    onClose={game.dismissSavingRefused}
                />
            )}
        </>
    );
}
