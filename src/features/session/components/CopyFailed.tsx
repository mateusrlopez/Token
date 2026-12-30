import { useCallback, useLayoutEffect, useRef } from 'react';
import type { Texts } from '../../i18n/model/texts';
import styles from './CopyFailed.module.css';
import { Dialog } from '../../../shared/components/Dialog';

interface CopyFailedProps {
    texts: Texts['copyFailed'];
    /** The name of the X. */
    closeName: string;
    /** The text to be copied by hand. */
    shared: string;
    onClose: () => void;
}

/** The dialog with the text that could not be copied, already selected. */
export function CopyFailed({ texts, closeName, shared, onClose }: CopyFailedProps) {
    const box = useRef<HTMLDivElement>(null);
    const select = useCallback(() => {
        if (box.current) {
            getSelection()?.selectAllChildren(box.current);
        }
    }, []);

    // After the dialog opens and gives the focus to its X, which is done in its own effect.
    useLayoutEffect(() => {
        select();
        // WebKit erases the selection when the X loses the focus, as with Tab.
        document.addEventListener('focusin', select);
        return () => {
            document.removeEventListener('focusin', select);
        };
    }, [select]);

    useLayoutEffect(() => {
        // Whatever is selected: the whole text, without the colors of the page.
        const onCopy = (event: ClipboardEvent) => {
            event.clipboardData?.setData('text/plain', shared);
            event.preventDefault();
        };
        document.addEventListener('copy', onCopy);
        return () => {
            document.removeEventListener('copy', onCopy);
        };
    }, [shared]);

    return (
        <Dialog title={texts.title} closeName={closeName} unselectable onClose={onClose}>
            <p className={styles.text}>{texts.text}</p>
            {/* `user-select: all` selects nothing here, because the dialog prevents `mousedown`. */}
            <div ref={box} className={styles.shared} onClick={select}>
                {shared}
            </div>
        </Dialog>
    );
}
