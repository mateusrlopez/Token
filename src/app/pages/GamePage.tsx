import { useLayoutEffect, useRef } from 'react';
import { LANGUAGES, TEXTS } from '../../features/i18n/model/languages';
import { useGame } from '../../features/session/stores/useGame';
import type { Language } from '../../features/session/model/choices';
import { Board } from '../../features/game/components/Board';
import { boardRows } from './boardRows';
import { GameDialogs } from './GameDialogs';
import { GameEnd } from './GameEnd';
import { Keyboard } from '../../features/game/components/Keyboard';
import { Message } from '../../shared/components/Message';
import { PageActions } from './PageActions';
import { PageFrame } from './PageFrame';
import { PageModes } from './PageModes';
import { useGameChanges } from '../../features/session/hooks/useGameChanges';
import { useBoardMotion } from '../../features/session/hooks/useBoardMotion';
import { useChosenTheme } from '../../features/session/hooks/useTheme';
import { useDialogs } from '../../features/session/hooks/useDialogs';
import type { Opened } from '../../features/session/hooks/useDialogs';
import { useMessage } from '../../features/session/hooks/useMessage';
import { usePhysicalKeyboard } from '../../features/session/hooks/usePhysicalKeyboard';
import { useSharing } from '../../features/session/hooks/useSharing';

const doNothing = () => undefined;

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
    const { id, status, guesses, answer, refusal, press, dismissRefusal } = game;
    const board = useRef<HTMLDivElement>(null);
    const dialogs = useDialogs(id);
    const { menuOpen, closeMenu, dialog, opened } = dialogs;
    const openDialog = (which: Opened) => {
        // As when the mode switches: it was about the board, which the dialog covers.
        dismissRefusal();
        if (which === 'statistics') {
            game.readStatistics();
        }
        dialogs.openDialog({ opened: which, id });
    };
    const motion = useBoardMotion(game, board, opened);
    const { busy } = motion;
    // The page shows the end only after the reveal and the wave.
    const playing = answer === null || busy;
    // The notice waits for the reveal, for the wave of a win and for what the player opened.
    const noticeOpen = game.savingRefused && !busy && !opened;
    const covered = noticeOpen || opened;
    const sharing = useSharing(game, { ...dialogs, noticeOpen, covered, busy });
    usePhysicalKeyboard(status === 'playing' || busy, covered, id, busy ? doNothing : press);
    const changes = useGameChanges(game);
    const { says, closeMessage } = useMessage(
        refusal,
        sharing.copied,
        dismissRefusal,
        sharing.dismissCopied
    );

    return (
        <>
            <PageFrame
                name="Token"
                actions={
                    <PageActions
                        game={game}
                        texts={texts}
                        menu={{
                            open: menuOpen,
                            onOpen: dialogs.openMenu,
                            onClose: closeMenu,
                            onChoose: (language) => {
                                closeMenu();
                                changes.chooseLanguage(language);
                            },
                        }}
                        onOpenDialog={openDialog}
                    />
                }
                modes={
                    <PageModes
                        game={game}
                        texts={texts}
                        playing={playing}
                        busy={busy}
                        menuOpen={menuOpen}
                        opening={!changes.languageChosen}
                        onChoose={changes.chooseMode}
                        onGiveUp={() => {
                            openDialog('giveUp');
                        }}
                    />
                }
                message={
                    says && (
                        <Message
                            icon={says === 'copied' ? 'check' : 'attention'}
                            text={texts.messages[says]}
                            onClose={closeMessage}
                        />
                    )
                }
                board={
                    <Board
                        ref={board}
                        rows={boardRows(game, motion)}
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
                            deafStart={changes.replayed}
                            board={id}
                            onKey={press}
                        />
                    ) : (
                        <GameEnd
                            game={game}
                            answer={answer}
                            texts={texts}
                            reason={changes.endReason}
                            covered={covered}
                            actions={{
                                play: changes.playAgain,
                                share: sharing.share,
                                statistics: () => {
                                    openDialog('statistics');
                                },
                            }}
                        />
                    )
                }
            />
            <GameDialogs
                game={game}
                texts={texts}
                dialog={dialog}
                onClose={dialogs.closeDialog}
                noticeOpen={noticeOpen}
            />
        </>
    );
}
