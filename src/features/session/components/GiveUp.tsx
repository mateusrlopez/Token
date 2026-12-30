import type { Texts } from '../../i18n/model/texts';
import type { Mode } from '../model/choices';
import { Dialog } from '../../../shared/components/Dialog';

interface GiveUpProps {
    /** Of the button that gives up, as of the flag. */
    name: string;
    texts: Texts['giveUp'];
    mode: Mode;
    /** The game has an accepted guess. */
    guessed: boolean;
    /** Another daily word has already come. */
    ofPastDate: boolean;
    onGiveUp: () => void;
    /** The player goes on with the game. */
    onClose: () => void;
}

/** Asks before a game is given up, and says what will happen. */
export function GiveUp({ name, texts, mode, guessed, ofPastDate, onGiveUp, onClose }: GiveUpProps) {
    const free = guessed ? texts.loss : texts.notCounted;
    const daily = ofPastDate ? texts.loss : `${texts.loss} ${texts.nextWord}`;
    return (
        <Dialog
            title={texts.title}
            text={mode === 'free' ? free : daily}
            balanced={mode === 'daily'}
            other={{ text: name, onClick: onGiveUp }}
            button={texts.keepPlaying}
            onClose={onClose}
        />
    );
}
