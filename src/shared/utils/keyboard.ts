type Modifiers = Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'metaKey'>;

/** A combination keeps its effect in the browser, so it does nothing else here. */
export const isCombination = ({ ctrlKey, altKey, metaKey }: Modifiers) =>
    ctrlKey || altKey || metaKey;

/** Whether browsers click the control with the focus when this key is pressed. */
export const activatesControl = (key: string) => key === 'Enter' || key === ' ';

/**
 * The control after the one with the focus, or before it, going around. `focused` is its position,
 * or -1 when none has the focus: then the first one, or the last one going back.
 */
export function nextControl<Control>(
    controls: readonly Control[],
    focused: number,
    back: boolean
): Control | undefined {
    const next = back ? Math.max(focused, 0) - 1 : focused + 1;
    return controls.at(next % controls.length);
}
