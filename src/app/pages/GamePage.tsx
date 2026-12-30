import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LANGUAGES, TEXTS } from '../../features/i18n/model/languages';
import type { Texts } from '../../features/i18n/model/texts';
import { letterOf } from '../../features/session/model/letter';
import { useGame } from '../../features/session/stores/useGame';
import type { GameSession } from '../../features/session/stores/useGame';
import type { Language, Mode } from '../../features/session/model/choices';
import { Board } from '../../features/game/components/Board';
import { CopyFailed } from '../../features/session/components/CopyFailed';
import { Dialog } from '../../shared/components/Dialog';
import { EndPanel } from '../../features/game/components/EndPanel';
import { GiveUp } from '../../features/session/components/GiveUp';
import { Help } from '../../features/game/components/Help';
import { Icon } from '../../shared/components/Icon';
import { IconButton } from '../../shared/components/IconButton';
import { Keyboard } from '../../features/game/components/Keyboard';
import { LanguageMenu } from '../../features/session/components/LanguageMenu';
import { Message } from '../../shared/components/Message';
import { ModeSwitch } from '../../features/session/components/ModeSwitch';
import { PageFrame } from './PageFrame';
import type { PieceContent } from '../../features/game/components/Piece';
import { sharedText } from '../../features/session/utils/sharedText';
import { Statistics } from '../../features/stats/components/Statistics';
import { useChosenTheme, useTheme } from '../../features/session/hooks/useTheme';
import { useBoardMotion } from '../../features/session/hooks/useBoardMotion';
import type { BoardMotion } from '../../features/session/hooks/useBoardMotion';
import { usePhysicalKeyboard } from '../../features/session/hooks/usePhysicalKeyboard';

const MESSAGE_TIME = 2000;
const PLACES = [0, 1, 2, 3, 4];
const ROWS = [0, 1, 2, 3, 4, 5];

/** What the player opens over the page, and closes. */
type Opened = 'statistics' | 'help' | 'giveUp';

/** The dialog on the page: one that the player opened over a game, or the text not copied. */
type OpenDialog = { opened: Opened; id: string | null } | { opened: 'copyFailed'; text: string };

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

/** What the end panel says under the result, and its buttons. */
function waitOf(
    texts: Texts,
    nextWordIn: number | null,
    /** `share` is null when there is nothing to share. */
    actions: { play: () => void; share: (() => void) | null; statistics: () => void }
) {
    const main = (text: string, onPress: () => void) => ({ kind: 'main', text, onPress }) as const;
    const secondary = (text: string, onPress: () => void) =>
        ({ kind: 'secondary', text, onPress }) as const;
    const { play, share, statistics } = actions;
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

/** Rejects also where the browser has no clipboard, as on `http`. */
async function copy(text: string) {
    await navigator.clipboard.writeText(text);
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
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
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

    /** The game whose text has just been copied. */
    const [copied, setCopied] = useState<{ id: string | null } | null>(null);
    /** The same, as soon as the browser says so: what is on the screen by then may be another. */
    const [confirmed, setConfirmed] = useState<{ id: string | null } | null>(null);
    if (confirmed) {
        setConfirmed(null);
        if (confirmed.id === id && !covered) {
            setCopied(confirmed);
        }
    }
    if (copied && (copied.id !== id || noticeOpen || dialog)) {
        setCopied(null);
    }
    /** The last text that was not copied, until its dialog can open. The notice comes first. */
    const [notCopied, setNotCopied] = useState<string | null>(null);
    if (notCopied !== null && dialog?.opened === 'copyFailed' && dialog.text === notCopied) {
        // The button was pressed twice, and refused twice.
        setNotCopied(null);
    } else if (notCopied !== null && !busy && !covered) {
        setNotCopied(null);
        setDialog({ opened: 'copyFailed', text: notCopied });
    }
    const share = () => {
        const text = sharedText(game);
        copy(text).then(
            () => {
                setConfirmed({ id });
            },
            () => {
                setNotCopied(text);
            }
        );
    };
    const wait = waitOf(texts, nextWordIn, {
        play: () => {
            setReplayed(true);
            playAgain();
        },
        share: guesses.length > 0 ? share : null,
        statistics: openDialog('statistics'),
    });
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

    /** Each one is a new object, so that the same text again starts its time over. */
    const message = refusal ?? copied;
    const closeMessage = useCallback(() => {
        dismissRefusal();
        setCopied(null);
    }, [dismissRefusal]);
    useEffect(() => {
        if (!message) {
            return;
        }
        const timer = setTimeout(closeMessage, MESSAGE_TIME);
        return () => {
            clearTimeout(timer);
        };
    }, [message, closeMessage]);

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
                    message && (
                        <Message
                            icon={refusal ? 'attention' : 'check'}
                            text={texts.messages[refusal?.reason ?? 'copied']}
                            onClose={closeMessage}
                        />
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
            {dialog?.opened === 'copyFailed' && (
                <CopyFailed
                    texts={texts.copyFailed}
                    closeName={texts.close}
                    shared={dialog.text}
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
