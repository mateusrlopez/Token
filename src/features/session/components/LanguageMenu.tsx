import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { LANGUAGES } from '../../i18n/model/languages';
import type { Language } from '../model/choices';
import { Control } from '../../../shared/components/Control';
import { Icon } from '../../../shared/components/Icon';
import { IconButton } from '../../../shared/components/IconButton';
import styles from './LanguageMenu.module.css';
import { activatesControl, isCombination, nextControl } from '../../../shared/utils/keyboard';
import { ignorePresses } from '../../../shared/utils/ignorePresses';
import '../../../shared/utils/lastInput';

interface LanguageMenuProps {
    current: Language;
    /** The names of the button and of the menu. */
    texts: { button: string; menu: string };
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
    /** Receives the current one too. The menu then has to close. */
    onChoose: (language: Language) => void;
}

/**
 * The language button and its menu, which opens under the closest positioned element, aligned to
 * its right edge. How it closes: docs/design.md, Language menu.
 */
export function LanguageMenu({
    current,
    texts,
    open,
    onOpen,
    onClose,
    onChoose,
}: LanguageMenuProps) {
    const button = useRef<HTMLButtonElement>(null);
    const wasOpen = useRef(open);

    useLayoutEffect(() => {
        if (open !== wasOpen.current) {
            wasOpen.current = open;
            ignorePresses(open ? button.current : null);
        }
    }, [open]);

    return (
        <>
            <IconButton
                ref={button}
                name={texts.button}
                expanded={open}
                covered={open}
                onClick={open ? onClose : onOpen}>
                {current.toUpperCase()}
            </IconButton>
            {open && (
                <Options
                    current={current}
                    name={texts.menu}
                    button={button}
                    onClose={onClose}
                    onChoose={onChoose}
                />
            )}
        </>
    );
}

interface OptionsProps extends Pick<LanguageMenuProps, 'current' | 'onClose' | 'onChoose'> {
    name: string;
    button: RefObject<HTMLButtonElement | null>;
}

function Options({ current, name, button, onClose, onChoose }: OptionsProps) {
    const menu = useRef<HTMLDivElement>(null);
    /** The last thing the pointer did was to turn its wheel, which is not a press. */
    const wheel = useRef(false);

    useLayoutEffect(() => {
        const before = document.activeElement;
        menu.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({
            preventScroll: true,
        });
        return () => {
            // A press gives no control the focus, so it does not give it back either.
            const pressed =
                document.documentElement.dataset.lastInput === 'pointer' && !wheel.current;
            if (!pressed && before instanceof HTMLElement) {
                before.focus({ preventScroll: true });
            }
        };
    }, []);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const { key } = event;
            const activates = activatesControl(key);
            if (isCombination(event)) {
                // Browsers click the focused option even so.
                if (activates) {
                    event.preventDefault();
                }
                return;
            }
            const options = Array.from(menu.current?.querySelectorAll('button') ?? []);
            const focused = options.findIndex((option) => option === document.activeElement);
            if (key === 'Escape') {
                event.preventDefault();
                onClose();
            } else if (activates) {
                // The click is made here, because browsers repeat theirs while Enter is held.
                event.preventDefault();
                if (!event.repeat) {
                    options[focused]?.click();
                }
            } else if (key === 'Tab' || key === 'ArrowDown' || key === 'ArrowUp') {
                event.preventDefault();
                const back = key === 'ArrowUp' || (key === 'Tab' && event.shiftKey);
                nextControl(options, focused, back)?.focus({ preventScroll: true });
            }
        };
        const onPointerDown = (event: PointerEvent) => {
            wheel.current = false;
            const { target } = event;
            const isIn = (element: Element | null) =>
                target instanceof Node && element?.contains(target);
            if (!isIn(menu.current) && !isIn(button.current)) {
                // It only closes the menu, which then ignores the rest of this press.
                event.stopImmediatePropagation();
                onClose();
            }
        };
        const onMouseDown = (event: MouseEvent) => {
            // The option with the focus keeps it.
            event.preventDefault();
        };
        const onWheel = () => {
            wheel.current = true;
        };
        // The event of a scroll from before the menu may arrive only now.
        const { scrollX, scrollY } = window;
        const onScroll = () => {
            if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('wheel', onWheel, { passive: true });
        window.addEventListener('scroll', onScroll);
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('mousedown', onMouseDown, true);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('wheel', onWheel);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('mousedown', onMouseDown, true);
        };
    }, [button, onClose]);

    return (
        <div ref={menu} role="group" aria-label={name} className={styles.menu}>
            {LANGUAGES.map((option) => (
                <Control
                    key={option.language}
                    className={styles.option}
                    lang={option.lang}
                    chosen={option.language === current}
                    outlineAfterKeyboard
                    onClick={() => {
                        onChoose(option.language);
                    }}>
                    <span className={styles.code}>{option.code}</span>{' '}
                    <span className={styles.name}>{option.name}</span>
                    {option.language === current && <Icon name="check" />}
                </Control>
            ))}
        </div>
    );
}
