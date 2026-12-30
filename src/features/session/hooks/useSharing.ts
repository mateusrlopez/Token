import { useCallback, useState } from 'react';
import type { GameSession } from '../stores/gameSession';
import { sharedText } from '../utils/sharedText';
import type { OpenDialog } from './useDialogs';

/** Rejects also where the browser has no clipboard, as on `http`. */
async function copy(text: string) {
    await navigator.clipboard.writeText(text);
}

interface SharingOptions {
    dialog: OpenDialog | null;
    openDialog: (dialog: OpenDialog) => void;
    /** The notice of not saving is on the page. */
    noticeOpen: boolean;
    /** The notice, a dialog or the language menu is over the page. */
    covered: boolean;
    /** The last guess is still being revealed or celebrated. */
    busy: boolean;
}

/**
 * The result of the game, given to the browser to be copied. The browser may take long to answer, so
 * what is on the screen is looked at again when it does.
 */
export function useSharing(
    game: Parameters<typeof sharedText>[0] & Pick<GameSession, 'id'>,
    { dialog, openDialog, noticeOpen, covered, busy }: SharingOptions
) {
    const { id } = game;
    /** The game whose text has just been copied. A new object each time, as `useMessage` asks. */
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
        openDialog({ opened: 'copyFailed', text: notCopied });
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
    const dismissCopied = useCallback(() => {
        setCopied(null);
    }, []);
    return { copied, dismissCopied, share };
}
