import { useEffect, useRef, useState } from 'react';
import { TEXTS } from '../i18n';
import { letterOf, useGame } from '../session';
import type { GameSession } from '../session';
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

export function GamePage() {
    const game = useGame();
    useChosenTheme(game.theme);
    const theme = useTheme();
    const { id, status, guesses, answer, refusal, press, dismissRefusal, playAgain } = game;
    // The first keyboard of the page takes the place of nothing.
    const [replayed, setReplayed] = useState(false);
    const board = useRef<HTMLDivElement>(null);
    const motion = useBoardMotion(game, board);
    const { busy } = motion;
    // The notice waits for the reveal and for the wave of a win.
    const noticeOpen = game.savingRefused && !busy;
    usePhysicalKeyboard(status === 'playing' || busy, noticeOpen, busy ? doNothing : press);

    // A game finished in an earlier visit opens with its end panel, which then does not arrive.
    const [playedHere, setPlayedHere] = useState<string | null>(null);
    if (status === 'playing' && playedHere !== id) {
        setPlayedHere(id);
    }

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
                        selected="free"
                        onSelect={doNothing}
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
                            onKey={press}
                        />
                    ) : (
                        <EndPanel
                            title={
                                status === 'won'
                                    ? texts.end.won(guesses.length)
                                    : { line: texts.end.lost, large: answer }
                            }
                            word={status === 'lost'}
                            arriving={playedHere === id}
                            covered={noticeOpen}
                            playAgain={texts.end.playAgain}
                            onPlayAgain={() => {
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
