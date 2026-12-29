import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LANGUAGES, TEXTS } from '../i18n';
import type { Texts } from '../i18n';
import { letterOf, useGame } from '../session';
import type { GameSession, Language, Mode } from '../session';
import { Board } from './Board';
import { Dialog } from './Dialog';
import { EndPanel } from './EndPanel';
import { GiveUp } from './GiveUp';
import { Help } from './Help';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Keyboard } from './Keyboard';
import { LanguageMenu } from './LanguageMenu';
import { Message } from './Message';
import { ModeSwitch } from './ModeSwitch';
import { PageFrame } from './PageFrame';
import type { PieceContent } from './Piece';
import { Statistics } from './Statistics';
import { useChosenTheme, useTheme } from './theme';
import { useBoardMotion } from './useBoardMotion';
import type { BoardMotion } from './useBoardMotion';
import { usePhysicalKeyboard } from './usePhysicalKeyboard';

const MESSAGE_TIME = 2000;
const PLACES = [0, 1, 2, 3, 4];
const ROWS = [0, 1, 2, 3, 4, 5];

/** What the player opens over the page, and closes. */
type Opened = 'statistics' | 'help' | 'giveUp';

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

/** What the end panel says under the result, and its button: the main one starts another game. */
function waitOf(texts: Texts, nextWordIn: number | null) {
    const main = (text: string) => ({ kind: 'main', text }) as const;
    if (nextWordIn === null) {
        return { button: main(texts.end.playAgain) };
    }
    return nextWordIn > 0
        ? {
              note: texts.end.nextWord(clockOf(nextWordIn)),
              button: { kind: 'secondary', text: texts.actions.statistics } as const,
          }
        : { note: texts.end.newWord, button: main(texts.end.playNow) };
}

/** The `lang` of the page follows the language on the screen. */
function usePageLanguage(language: Language) {
    useLayoutEffect(() => {
        document.documentElement.lang =
            LANGUAGES.find((one) => one.language === language)?.lang ?? language;
    }, [language]);
}

export function GamePage() {
    const game = useGame();
    const texts = TEXTS[game.language];
    usePageLanguage(game.language);
    useChosenTheme(game.theme);
    const theme = useTheme();
    const { id, status, guesses, answer, refusal, press, dismissRefusal, playAgain } = game;
    const { nextWordIn } = game;
    // Only the keyboard that takes the place of the button that was touched.
    const [replayed, setReplayed] = useState(false);
    const board = useRef<HTMLDivElement>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = useCallback(() => {
        setMenuOpen(false);
    }, []);
    /** The dialog, and the game that was on the screen. */
    const [dialog, setDialog] = useState<{ opened: Opened; id: string | null } | null>(null);
    if (dialog?.opened === 'giveUp' && dialog.id !== id) {
        // The date put another in its place, which is not the one to give up.
        setDialog(null);
    }
    const openDialog = (which: Opened) => () => {
        // As when the mode switches: it was about the board, which the dialog covers.
        dismissRefusal();
        if (which === 'statistics') {
            game.readStatistics();
        }
        setDialog({ opened: which, id });
    };
    const closeDialog = useCallback(() => {
        setDialog(null);
    }, []);
    const opened = menuOpen || dialog !== null;
    const motion = useBoardMotion(game, board, opened);
    const { busy } = motion;
    // The page shows the end only after the reveal and the wave.
    const playing = answer === null || busy;
    // The notice waits for the reveal, for the wave of a win and for what the player opened.
    const noticeOpen = game.savingRefused && !busy && !opened;
    const covered = noticeOpen || opened;
    const wait = waitOf(texts, nextWordIn);
    usePhysicalKeyboard(status === 'playing' || busy, covered, id, busy ? doNothing : press);

    // Only the game that was going on here can end: a saved one opens with its end panel, and so
    // does the one of another mode or language.
    const [playedHere, setPlayedHere] = useState<string | null>(null);
    if (status === 'playing' && playedHere !== id) {
        setPlayedHere(id);
    }
    const [switched, setSwitched] = useState(false);
    const switchGame = () => {
        setReplayed(false);
        setPlayedHere(null);
        setSwitched(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
    };
    const chooseMode = (mode: Mode) => {
        if (mode !== game.mode) {
            switchGame();
            game.chooseMode(mode);
        }
    };
    const [languageChosen, setLanguageChosen] = useState(false);
    const chooseLanguage = (language: Language) => {
        setLanguageChosen(true);
        closeMenu();
        if (language !== game.language) {
            switchGame();
        }
        // Also the current one: it is a choice, and its words may have failed to load.
        game.chooseLanguage(language);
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
                        <LanguageMenu
                            current={game.language}
                            texts={{ button: texts.actions.language, menu: texts.languages }}
                            open={menuOpen}
                            onOpen={() => {
                                setMenuOpen(true);
                            }}
                            onClose={closeMenu}
                            onChoose={chooseLanguage}
                        />
                        <IconButton
                            covered={menuOpen}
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
                        <IconButton
                            covered={menuOpen}
                            name={texts.actions.statistics}
                            onClick={openDialog('statistics')}>
                            <Icon name="statistics" />
                        </IconButton>
                        <IconButton
                            covered={menuOpen}
                            name={texts.actions.help}
                            onClick={openDialog('help')}>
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
                        opening={!languageChosen}
                        flag={
                            playing
                                ? {
                                      name: texts.actions.giveUp,
                                      disabled: status === 'loading',
                                      locked: busy,
                                      covered: menuOpen,
                                      board: id,
                                      onClick: openDialog('giveUp'),
                                  }
                                : undefined
                        }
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
                    playing ? (
                        <Keyboard
                            marks={motion.keyMarks}
                            texts={texts.keys}
                            loading={status === 'loading'}
                            locked={busy || covered}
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
                                    : {
                                          line: game.gaveUp ? texts.end.gaveUp : texts.end.lost,
                                          large: answer,
                                      }
                            }
                            word={status === 'lost'}
                            reason={playedHere === id ? 'end' : switched ? 'switch' : 'opening'}
                            covered={covered}
                            {...wait}
                            onButton={
                                wait.button.kind === 'main'
                                    ? () => {
                                          setReplayed(true);
                                          playAgain();
                                      }
                                    : openDialog('statistics')
                            }
                        />
                    )
                }
            />
            {dialog?.opened === 'statistics' && (
                <Statistics
                    title={texts.actions.statistics}
                    closeName={texts.close}
                    summary={game.statistics}
                    slot={texts.statistics.slot[game.mode]}
                    texts={texts.statistics}
                    current={status === 'won' ? guesses.length : null}
                    onClose={closeDialog}
                />
            )}
            {dialog?.opened === 'help' && (
                <Help
                    title={texts.actions.help}
                    closeName={texts.close}
                    texts={texts.help}
                    onClose={closeDialog}
                />
            )}
            {dialog?.opened === 'giveUp' && (
                <GiveUp
                    name={texts.actions.giveUp}
                    texts={texts.giveUp}
                    mode={game.mode}
                    guessed={guesses.length > 0}
                    ofPastDate={game.ofPastDate}
                    onGiveUp={() => {
                        game.giveUp();
                        closeDialog();
                    }}
                    onClose={closeDialog}
                />
            )}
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
