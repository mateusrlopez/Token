import type { GameSession } from '../../features/session/stores/gameSession';
import type { Mode } from '../../features/session/model/choices';
import { ModeSwitch } from '../../features/session/components/ModeSwitch';
import type { Texts } from '../../features/i18n/model/texts';

interface PageModesProps {
    game: Pick<GameSession, 'id' | 'mode' | 'status'>;
    texts: Texts;
    /** The page shows a game, or the empty board while its words load. */
    playing: boolean;
    /** The last guess is still being revealed or celebrated. */
    busy: boolean;
    menuOpen: boolean;
    /** The player has chosen no language: see ModeSwitch. */
    opening: boolean;
    onChoose: (mode: Mode) => void;
    onGiveUp: () => void;
}

/** The mode switch and, while there is a game to give up, its flag. */
export function PageModes({
    game,
    texts,
    playing,
    busy,
    menuOpen,
    opening,
    onChoose,
    onGiveUp,
}: PageModesProps) {
    const { modes, actions } = texts;
    const flag = {
        name: actions.giveUp,
        disabled: game.status === 'loading',
        locked: busy,
        covered: menuOpen,
        board: game.id,
        onClick: onGiveUp,
    };
    return (
        <ModeSwitch
            options={[
                { mode: 'daily', text: modes.daily },
                { mode: 'free', text: modes.free },
            ]}
            selected={game.mode}
            onSelect={onChoose}
            opening={opening}
            flag={playing ? flag : undefined}
        />
    );
}
