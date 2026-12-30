import { CopyFailed } from '../../features/session/components/CopyFailed';
import { Dialog } from '../../shared/components/Dialog';
import type { GameSession } from '../../features/session/stores/gameSession';
import { GiveUp } from '../../features/session/components/GiveUp';
import { Help } from '../../features/game/components/Help';
import type { OpenDialog } from '../../features/session/hooks/useDialogs';
import { Statistics } from '../../features/stats/components/Statistics';
import type { Texts } from '../../features/i18n/model/texts';

interface GameDialogsProps {
    game: GameSession;
    texts: Texts;
    dialog: OpenDialog | null;
    onClose: () => void;
    /** The notice of not saving, which is never there with another. */
    noticeOpen: boolean;
}

/** The dialog over the page, if there is one. */
export function GameDialogs({ game, texts, dialog, onClose, noticeOpen }: GameDialogsProps) {
    const { mode, status, guesses } = game;
    return (
        <>
            {dialog?.opened === 'statistics' && (
                <Statistics
                    title={texts.actions.statistics}
                    closeName={texts.close}
                    summary={game.statistics}
                    slot={texts.statistics.slot[mode]}
                    texts={texts.statistics}
                    current={status === 'won' ? guesses.length : null}
                    onClose={onClose}
                />
            )}
            {dialog?.opened === 'help' && (
                <Help
                    title={texts.actions.help}
                    closeName={texts.close}
                    texts={texts.help}
                    onClose={onClose}
                />
            )}
            {dialog?.opened === 'giveUp' && (
                <GiveUp
                    name={texts.actions.giveUp}
                    texts={texts.giveUp}
                    mode={mode}
                    guessed={guesses.length > 0}
                    ofPastDate={game.ofPastDate}
                    onGiveUp={() => {
                        game.giveUp();
                        onClose();
                    }}
                    onClose={onClose}
                />
            )}
            {dialog?.opened === 'copyFailed' && (
                <CopyFailed
                    texts={texts.copyFailed}
                    closeName={texts.close}
                    shared={dialog.text}
                    onClose={onClose}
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
