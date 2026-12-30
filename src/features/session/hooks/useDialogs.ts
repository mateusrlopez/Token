import { useCallback, useState } from 'react';

/** What the player opens over the page, and closes. */
export type Opened = 'statistics' | 'help' | 'giveUp';

/** The dialog on the page: one that the player opened over a game, or the text not copied. */
export type OpenDialog =
    { opened: Opened; id: string | null } | { opened: 'copyFailed'; text: string };

/** The language menu and the dialogs, except the notice of not saving. `id`: the game on the screen. */
export function useDialogs(id: string | null) {
    const [menuOpen, setMenuOpen] = useState(false);
    const [dialog, setDialog] = useState<OpenDialog | null>(null);
    if (dialog?.opened === 'giveUp' && dialog.id !== id) {
        // The date put another in its place, which is not the one to give up.
        setDialog(null);
    }
    // Both always the same: the menu and the dialogs have listeners that would be replaced.
    const closeMenu = useCallback(() => {
        setMenuOpen(false);
    }, []);
    const closeDialog = useCallback(() => {
        setDialog(null);
    }, []);

    return {
        menuOpen,
        openMenu: () => {
            setMenuOpen(true);
        },
        closeMenu,
        dialog,
        openDialog: setDialog,
        closeDialog,
        /** Whether the player opened something. */
        opened: menuOpen || dialog !== null,
    };
}
