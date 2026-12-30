import { useState } from 'react';
import type { ComponentProps } from 'react';
import { BackspaceKey, EnterKey, LetterKey } from '../../features/game/components/Key';
import { Board } from '../../features/game/components/Board';
import { Button } from '../../shared/components/Button';
import { doNothing } from './doNothing';
import { EndPanel } from '../../features/game/components/EndPanel';
import { Help } from '../../features/game/components/Help';
import { Item, Section } from './Section';
import { Keyboard } from '../../features/game/components/Keyboard';
import { Piece } from '../../features/game/components/Piece';
import type { PieceContent } from '../../features/game/components/Piece';
import styles from './StatesPage.module.css';

const TEXTS = { enter: 'Enviar', backspace: 'Apagar letra' };

const EMPTY: PieceContent = { state: 'empty' };
const CURRENT: PieceContent = { state: 'empty', current: true };
const typed = (letter: string): PieceContent => ({ state: 'typed', letter });

const PIECES: [string, PieceContent][] = [
    ['Empty', EMPTY],
    ['Empty, current row', CURRENT],
    ['Typed', typed('T')],
    ['Correct', { state: 'correct', letter: 'O' }],
    ['Misplaced', { state: 'misplaced', letter: 'K' }],
    ['Absent', { state: 'absent', letter: 'E' }],
];

const ROWS: PieceContent[][] = [
    [
        { state: 'absent', letter: 'Á' },
        { state: 'absent', letter: 'U' },
        { state: 'absent', letter: 'D' },
        { state: 'misplaced', letter: 'I' },
        { state: 'correct', letter: 'O' },
    ],
    [typed('M'), typed('I'), typed('L'), CURRENT, CURRENT],
    ...Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => EMPTY)),
];

const MARKS = {
    A: 'absent',
    U: 'absent',
    D: 'absent',
    I: 'misplaced',
    O: 'correct',
} as const;

/** The keys of letters, with the properties of each one. */
const LETTERS: [string, Omit<ComponentProps<typeof LetterKey>, 'onClick'>][] = [
    ['Unused', { letter: 'A' }],
    ['Correct', { letter: 'O', mark: 'correct' }],
    ['Misplaced', { letter: 'K', mark: 'misplaced' }],
    ['Absent', { letter: 'E', mark: 'absent' }],
    ['Unused, pressed', { letter: 'P', pressed: true }],
    ['Correct, pressed', { letter: 'R', mark: 'correct', pressed: true }],
    ['Misplaced, pressed', { letter: 'S', mark: 'misplaced', pressed: true }],
    ['Absent, pressed', { letter: 'D', mark: 'absent', pressed: true }],
];

const SHARE = { text: 'Compartilhar', onPress: doNothing };
const PLAY_AGAIN = { kind: 'main', text: 'Jogar de novo', onPress: doNothing } as const;
const STATISTICS_BUTTON = { kind: 'secondary', text: 'Estatísticas', onPress: doNothing } as const;

/** Of the end panel: in free play, and in the daily word before and after the date changes. */
const BUTTONS = {
    free: [PLAY_AGAIN, { kind: 'secondary', ...SHARE }],
    waiting: [{ kind: 'main', ...SHARE }, STATISTICS_BUTTON],
    arrived: [
        { kind: 'main', text: 'Jogar agora', onPress: doNothing },
        { kind: 'secondary', ...SHARE },
    ],
} as const;

const WON = { title: { line: 'Você acertou em', large: '4 tentativas' } };
const LOST = { title: { line: 'A palavra era', large: 'LIMÃO' }, word: true };
const GAVE_UP = { title: { line: 'Você desistiu. A palavra era', large: 'LIMÃO' }, word: true };
const TIME = 'Próxima palavra em 04:12:36';
const NEW_WORD = 'A palavra de hoje já chegou';

const END_PANELS: [string, Omit<ComponentProps<typeof EndPanel>, 'reason'>][] = [
    ['won', { ...WON, buttons: BUTTONS.free }],
    ['lost', { ...LOST, buttons: BUTTONS.free }],
    ['given up', { ...GAVE_UP, buttons: [PLAY_AGAIN] }],
    ['daily word, given up', { ...GAVE_UP, note: TIME, buttons: [STATISTICS_BUTTON] }],
    ['daily word, won', { ...WON, note: TIME, buttons: BUTTONS.waiting }],
    ['daily word, lost', { ...LOST, note: TIME, buttons: BUTTONS.waiting }],
    ['new word, won', { ...WON, note: NEW_WORD, buttons: BUTTONS.arrived }],
    ['new word, lost', { ...LOST, note: NEW_WORD, buttons: BUTTONS.arrived }],
];

const HELP_TEXTS = {
    goal: 'Descubra a palavra de cinco letras em até seis tentativas. Digite sem acentos: o jogo os coloca para você.',
    example: 'MILHO',
    marks: {
        correct: { letters: 'IO', text: 'As letras I e O estão no lugar certo.' },
        misplaced: { letters: 'ML', text: 'M e L existem na palavra, em outro lugar.' },
        absent: { letters: 'H', text: 'A letra H não está na palavra.' },
    },
    rules: [
        'Só valem palavras da lista. Letras repetidas são marcadas só quantas vezes aparecem na resposta.',
        'Todo dia há uma palavra nova, à meia-noite de Brasília. No jogo livre, você joga quantas vezes quiser.',
    ],
};

export function PiecesAndBoard() {
    return (
        <>
            <Section title="Pieces">
                <div className={styles.line}>
                    {PIECES.map(([caption, piece]) => (
                        <Item key={caption} caption={caption}>
                            <Piece {...piece} />
                        </Item>
                    ))}
                </div>
            </Section>

            <Section title="Accents">
                <div className={styles.line}>
                    {Array.from('AÁÂÃCÇEÉÊIÍOÓÔÕUÚ', (letter) => (
                        <Piece key={letter} state="typed" letter={letter} />
                    ))}
                </div>
            </Section>

            <Section title="Board">
                <Board rows={ROWS} />
            </Section>
        </>
    );
}

export function Keys() {
    return (
        <>
            <Section title="Keys">
                <div className={styles.line}>
                    {LETTERS.map(([caption, key]) => (
                        <Item key={caption} caption={caption}>
                            <div className={styles.key}>
                                <LetterKey {...key} onClick={doNothing} />
                            </div>
                        </Item>
                    ))}
                    <Item caption="Enter">
                        <div className={styles.wideKey}>
                            <EnterKey text={TEXTS.enter} onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Backspace">
                        <div className={styles.wideKey}>
                            <BackspaceKey name={TEXTS.backspace} onClick={doNothing} />
                        </div>
                    </Item>
                </div>
            </Section>

            <Section title="Keyboard">
                <Keyboard marks={MARKS} texts={TEXTS} loading={false} onKey={doNothing} />
            </Section>

            <Section title="Keyboard, loading">
                <Keyboard marks={{}} texts={TEXTS} loading onKey={doNothing} />
            </Section>
        </>
    );
}

/** With the reason that neither moves this page nor takes the focus. */
export function EndPanels() {
    return END_PANELS.map(([state, panel]) => (
        <Section key={state} title={`End panel, ${state}`}>
            <EndPanel {...panel} reason="switch" />
        </Section>
    ));
}

export function HelpDialog() {
    const [helpOpen, setHelpOpen] = useState(false);
    return (
        <Section title="Help">
            <Button
                kind="secondary"
                text="Open the help"
                onClick={() => {
                    setHelpOpen(true);
                }}
            />
            {helpOpen && (
                <Help
                    title="Como jogar"
                    closeName="Fechar"
                    texts={HELP_TEXTS}
                    onClose={() => {
                        setHelpOpen(false);
                    }}
                />
            )}
        </Section>
    );
}
