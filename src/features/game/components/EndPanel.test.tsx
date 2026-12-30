import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { EndPanel } from './EndPanel';

test.each(['end', 'opening', 'switch'] as const)('the title of the end panel: %s', (reason) => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
        <EndPanel
            title={{ line: 'A palavra era', large: 'LIMÃO' }}
            reason={reason}
            buttons={[{ kind: 'main', text: 'Jogar de novo', onPress: vi.fn() }]}
        />
    );
    const title = screen.getByRole('heading', { name: 'A palavra era LIMÃO' });
    expect(document.activeElement === title).toBe(reason === 'end');
});
