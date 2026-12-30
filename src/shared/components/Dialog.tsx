import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent, ReactNode, RefObject } from 'react';
import { Button } from './Button';
import styles from './Dialog.module.css';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { activatesControl, isCombination, nextControl } from '../utils/keyboard';
import { ignorePresses } from '../utils/ignorePresses';
import { onEveryPress } from '../utils/lastInput';
import { useDeafStart } from '../hooks/useDeafStart';

type DialogProps = {
    title: string;
    onClose: () => void;
} & (
    | {
          text: string;
          /** Its lines have similar widths, so that no short word is alone in the last one. */
          balanced?: boolean;
          /** The text of its main button, which closes it. */
          button: string;
          /** Another button, before that one. Closing the dialog is up to it. */
          other?: { text: string; onClick: () => void };
      }
    | {
          /** The name of its X. */
          closeName: string;
          /** Its texts cannot be selected, except those in it that say otherwise. */
          unselectable?: boolean;
          children: ReactNode;
      }
);

/** Also to the only one, again: an X opened with the pointer shows its label. */
function moveFocus(buttons: readonly HTMLButtonElement[], focused: number, back: boolean) {
    buttons[focused]?.blur();
    nextControl(buttons, focused, back)?.focus();
}

/**
 * The keyboard of the dialog, because browsers would close it with a second Esc even when the first
 * was prevented. `main`: the one that Enter and space activate when no other has the focus.
 */
function useKeyboard(
    dialog: RefObject<HTMLDialogElement | null>,
    main: RefObject<HTMLButtonElement | null>,
    answers: () => boolean,
    onClose: () => void
) {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const { key } = event;
            const activates = activatesControl(key);
            if (activates || key === 'Escape' || key === 'Tab') {
                // The browser would close it in the first 500 ms with a second Esc, click a
                // button while Enter is held, and take the focus out of it with Tab.
                event.preventDefault();
            }
            if (isCombination(event)) {
                return;
            }
            const buttons = Array.from(dialog.current?.querySelectorAll('button') ?? []);
            const focused = buttons.findIndex((button) => button === document.activeElement);
            if (key === 'Tab') {
                moveFocus(buttons, focused, event.shiftKey);
            } else if (event.repeat || !answers()) {
                return;
            } else if (key === 'Escape') {
                onClose();
            } else if (activates) {
                (buttons[focused] ?? main.current)?.click();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [dialog, main, answers, onClose]);
}

/** Over the page while it is rendered. How it closes: docs/design.md, Dialog. */
export function Dialog({ title, onClose, ...contents }: DialogProps) {
    const id = useId();
    const dialog = useRef<HTMLDialogElement>(null);
    /** The one with the focus at first: its main button, or the X. */
    const main = useRef<HTMLButtonElement>(null);
    const answers = useDeafStart(true);
    /** Whether the press going on began on the veil. */
    const fromVeil = useRef(false);

    useLayoutEffect(() => {
        const element = dialog.current;
        const page = document.documentElement;
        // Without its scrollbar, the page behind would move to the side.
        page.toggleAttribute('data-with-scrollbar', window.innerWidth > page.clientWidth);
        element?.showModal();
        const focusMain = () => {
            main.current?.focus({ preventScroll: true });
        };
        focusMain();
        // The press hides the outline, so Enter would activate another button unannounced.
        const stop = onEveryPress(focusMain);
        ignorePresses();
        return () => {
            stop();
            // Before it leaves the page, so that the browser gives the focus back.
            element?.close();
            // WebKit works out only then that the page can take the focus again.
            element?.getBoundingClientRect();
            ignorePresses();
        };
    }, []);

    useKeyboard(dialog, main, answers, onClose);

    const heading = (
        <h2 id={`${id}title`} className={styles.title}>
            {title}
        </h2>
    );
    return (
        <dialog
            ref={dialog}
            className={styles.dialog}
            aria-labelledby={`${id}title`}
            aria-describedby={'text' in contents ? `${id}text` : undefined}
            // The gesture that goes back, on a phone.
            onCancel={(event) => {
                event.preventDefault();
                if (answers()) {
                    onClose();
                }
            }}
            // Closed by the browser, which may not ask first.
            onClose={() => {
                if (!dialog.current?.open) {
                    onClose();
                }
            }}
            onPointerDown={(event: PointerEvent) => {
                fromVeil.current = event.target === dialog.current;
            }}
            // The main button keeps the focus.
            onMouseDown={(event) => {
                event.preventDefault();
            }}
            onClick={({ clientX, clientY }: MouseEvent) => {
                // The target does not tell: for a press from the veil to the notice, it is the veil.
                const released = document.elementFromPoint(clientX, clientY);
                if (fromVeil.current && released === dialog.current) {
                    onClose();
                }
            }}>
            <div className={styles.sheet} data-with-x={'closeName' in contents}>
                <div
                    className={styles.contents}
                    data-unselectable={'closeName' in contents && contents.unselectable}>
                    {'closeName' in contents ? (
                        <>
                            <div className={styles.top}>
                                {heading}
                                <IconButton
                                    ref={main}
                                    name={contents.closeName}
                                    onClick={onClose}
                                    outlineAfterKeyboard>
                                    <Icon name="close" />
                                </IconButton>
                            </div>
                            {contents.children}
                        </>
                    ) : (
                        <>
                            {heading}
                            <p
                                id={`${id}text`}
                                className={styles.text}
                                data-balanced={contents.balanced}>
                                {contents.text}
                            </p>
                            <div className={styles.buttons}>
                                {contents.other && (
                                    <Button
                                        kind="secondary"
                                        outlineAfterKeyboard
                                        {...contents.other}
                                    />
                                )}
                                <Button
                                    ref={main}
                                    kind="main"
                                    text={contents.button}
                                    outlineAfterKeyboard
                                    onClick={onClose}
                                />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </dialog>
    );
}
