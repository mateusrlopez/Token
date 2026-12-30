import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import styles from './StatesPage.module.css';
import { BackspaceKey, EnterKey, LetterKey } from '../../features/game/components/Key';
import { Board } from '../../features/game/components/Board';
import { Button } from '../../shared/components/Button';
import { CopyFailed } from '../../features/session/components/CopyFailed';
import { Dialog } from '../../shared/components/Dialog';
import { EndPanel } from '../../features/game/components/EndPanel';
import { GiveUp } from '../../features/session/components/GiveUp';
import { Help } from '../../features/game/components/Help';
import { Icon } from '../../shared/components/Icon';
import { IconButton } from '../../shared/components/IconButton';
import { Keyboard } from '../../features/game/components/Keyboard';
import { LanguageMenu } from '../../features/session/components/LanguageMenu';
import { Message } from '../../shared/components/Message';
import { ModeSwitch } from '../../features/session/components/ModeSwitch';
import { Piece } from '../../features/game/components/Piece';
import { Statistics } from '../../features/stats/components/Statistics';
import { useTheme } from '../../features/session/hooks/useTheme';
import type { PieceContent } from '../../features/game/components/Piece';

const doNothing = () => undefined;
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

const STATISTICS_TEXTS = {
    games: 'Jogos',
    won: 'Vitórias',
    streak: 'Sequência',
    best: 'Melhor sequência',
    bars: 'Vitórias por número de tentativas',
    bar: (guesses: number, games: number) =>
        `${String(guesses)} ${guesses === 1 ? 'tentativa' : 'tentativas'}: ${String(games)}`,
};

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

const GIVE_UP_TEXTS = {
    title: 'Desistir desta partida?',
    loss: 'Ela conta como derrota.',
    nextWord: 'A próxima palavra do dia chega à meia-noite de Brasília.',
    notCounted: 'Ela não entra nas estatísticas.',
    keepPlaying: 'Continuar jogando',
};

const GIVE_UP = [
    { caption: 'the daily word', mode: 'daily', guessed: true, ofPastDate: false },
    { caption: 'a past daily word', mode: 'daily', guessed: true, ofPastDate: true },
    { caption: 'a free game', mode: 'free', guessed: true, ofPastDate: false },
    { caption: 'a free game with no guess', mode: 'free', guessed: false, ofPastDate: false },
] as const;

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

const SHARED = [
    [
        'six lines',
        'Token X/6, palavra do dia em português, 29/12/2026\n🟡⚫⚫🟡🟢\n🟡🟢🟡⚫🟢\n🟢🟢🟢⚫🟢\n🟢⚫⚫⚫🟢\n🟢🟢⚫⚫🟢\n🟢🟢🟢⚫🟢',
    ],
    ['one line', 'Token X/6, jogo livre em português\n🟡⚫⚫⚫⚫'],
] as const;

const MODES = [
    { mode: 'daily', text: 'Palavra do dia' },
    { mode: 'free', text: 'Jogo livre' },
] as const;

const FLAGS = [
    ['Mode switch', undefined],
    ['Mode switch, with the flag', { name: 'Desistir', onClick: doNothing }],
    ['Mode switch, loading', { name: 'Desistir', disabled: true, onClick: doNothing }],
] as const;

/** What each one shows, and the guesses of the game on the screen, when it was won. */
const STATISTICS = [
    {
        caption: 'after a win',
        summary: { games: 22, won: 95, streak: 5, best: 12, wins: [0, 2, 6, 8, 4, 1] },
        current: 4,
    },
    {
        caption: 'with no game',
        summary: { games: 0, won: 0, streak: 0, best: 0, wins: [0, 0, 0, 0, 0, 0] },
        current: null,
    },
    {
        caption: 'after the first win',
        summary: { games: 1, won: 100, streak: 1, best: 1, wins: [0, 0, 0, 1, 0, 0] },
        current: 4,
    },
    {
        caption: 'after a loss',
        summary: { games: 22, won: 90, streak: 0, best: 12, wins: [0, 2, 6, 7, 4, 1] },
        current: null,
    },
    {
        caption: 'with large numbers',
        summary: {
            games: 1248,
            won: 95,
            streak: 365,
            best: 412,
            wins: [12, 148, 402, 389, 187, 48],
        },
        current: 4,
    },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section aria-label={title}>
            <h2>{title}</h2>
            {children}
        </section>
    );
}

function Item({ caption, children }: { caption: string; children: ReactNode }) {
    return (
        <figure className={styles.item}>
            {children}
            <figcaption>{caption}</figcaption>
        </figure>
    );
}

export function StatesPage() {
    const theme = useTheme();
    const other = theme === 'dark' ? 'light' : 'dark';
    const [mode, setMode] = useState<'daily' | 'free'>('daily');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [statistics, setStatistics] = useState<(typeof STATISTICS)[number] | null>(null);
    const [helpOpen, setHelpOpen] = useState(false);
    const [givingUp, setGivingUp] = useState<(typeof GIVE_UP)[number] | null>(null);
    const [shared, setShared] = useState<string | null>(null);
    const [language, setLanguage] = useState<'pt' | 'en'>('pt');
    const [menuOpen, setMenuOpen] = useState(false);

    const closeMenu = useCallback(() => {
        setMenuOpen(false);
    }, []);

    return (
        <main className={styles.page}>
            <h1>States</h1>
            <Button
                kind="secondary"
                text={`Use the ${other} theme`}
                onClick={() => {
                    document.documentElement.dataset.theme = other;
                }}
            />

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

            <Section title="Keys">
                <div className={styles.line}>
                    <Item caption="Unused">
                        <div className={styles.key}>
                            <LetterKey letter="A" onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Correct">
                        <div className={styles.key}>
                            <LetterKey letter="O" mark="correct" onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Misplaced">
                        <div className={styles.key}>
                            <LetterKey letter="K" mark="misplaced" onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Absent">
                        <div className={styles.key}>
                            <LetterKey letter="E" mark="absent" onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Unused, pressed">
                        <div className={styles.key}>
                            <LetterKey letter="P" pressed onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Correct, pressed">
                        <div className={styles.key}>
                            <LetterKey letter="R" mark="correct" pressed onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Misplaced, pressed">
                        <div className={styles.key}>
                            <LetterKey letter="S" mark="misplaced" pressed onClick={doNothing} />
                        </div>
                    </Item>
                    <Item caption="Absent, pressed">
                        <div className={styles.key}>
                            <LetterKey letter="D" mark="absent" pressed onClick={doNothing} />
                        </div>
                    </Item>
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

            {/* Aligned as in the game, where there is room for the labels on the left. */}
            <Section title="Icon buttons">
                <div className={styles.icons}>
                    <IconButton name="Idioma: PT, português" onClick={doNothing}>
                        PT
                    </IconButton>
                    <IconButton name="Usar tema claro" onClick={doNothing}>
                        <Icon name="sun" />
                    </IconButton>
                    <IconButton name="Usar tema escuro" onClick={doNothing}>
                        <Icon name="moon" />
                    </IconButton>
                    <IconButton name="Estatísticas" onClick={doNothing}>
                        <Icon name="statistics" />
                    </IconButton>
                    <IconButton name="Como jogar" onClick={doNothing}>
                        <Icon name="help" />
                    </IconButton>
                </div>
            </Section>

            <Section title="Language menu">
                <div className={styles.icons}>
                    <LanguageMenu
                        current={language}
                        texts={{ button: `Language menu: ${language}`, menu: 'Language' }}
                        open={menuOpen}
                        onOpen={() => {
                            setMenuOpen(true);
                        }}
                        onClose={closeMenu}
                        onChoose={(chosen) => {
                            setLanguage(chosen);
                            closeMenu();
                        }}
                    />
                </div>
            </Section>

            <Section title="Main and secondary buttons">
                <div className={styles.buttons}>
                    <Button kind="main" text="Jogar" onClick={doNothing} />
                    <Button kind="secondary" text="Sair" onClick={doNothing} />
                </div>
            </Section>

            <Section title="Messages">
                <div className={styles.messages}>
                    <Message text="Faltam letras" onClose={doNothing} />
                    <Message text="Essa palavra não está na lista" onClose={doNothing} />
                    <Message icon="check" text="Resultado copiado" onClose={doNothing} />
                </div>
            </Section>

            {/* With the reason that neither moves this page nor takes the focus. */}
            <Section title="End panel, won">
                <EndPanel
                    title={{ line: 'Você acertou em', large: '4 tentativas' }}
                    reason="switch"
                    buttons={BUTTONS.free}
                />
            </Section>

            <Section title="End panel, lost">
                <EndPanel
                    title={{ line: 'A palavra era', large: 'LIMÃO' }}
                    word
                    reason="switch"
                    buttons={BUTTONS.free}
                />
            </Section>

            <Section title="End panel, given up">
                <EndPanel
                    title={{ line: 'Você desistiu. A palavra era', large: 'LIMÃO' }}
                    word
                    reason="switch"
                    buttons={[PLAY_AGAIN]}
                />
            </Section>

            <Section title="End panel, daily word, given up">
                <EndPanel
                    title={{ line: 'Você desistiu. A palavra era', large: 'LIMÃO' }}
                    word
                    reason="switch"
                    note="Próxima palavra em 04:12:36"
                    buttons={[STATISTICS_BUTTON]}
                />
            </Section>

            <Section title="End panel, daily word, won">
                <EndPanel
                    title={{ line: 'Você acertou em', large: '4 tentativas' }}
                    reason="switch"
                    note="Próxima palavra em 04:12:36"
                    buttons={BUTTONS.waiting}
                />
            </Section>

            <Section title="End panel, daily word, lost">
                <EndPanel
                    title={{ line: 'A palavra era', large: 'LIMÃO' }}
                    word
                    reason="switch"
                    note="Próxima palavra em 04:12:36"
                    buttons={BUTTONS.waiting}
                />
            </Section>

            <Section title="End panel, new word, won">
                <EndPanel
                    title={{ line: 'Você acertou em', large: '4 tentativas' }}
                    reason="switch"
                    note="A palavra de hoje já chegou"
                    buttons={BUTTONS.arrived}
                />
            </Section>

            <Section title="End panel, new word, lost">
                <EndPanel
                    title={{ line: 'A palavra era', large: 'LIMÃO' }}
                    word
                    reason="switch"
                    note="A palavra de hoje já chegou"
                    buttons={BUTTONS.arrived}
                />
            </Section>

            <Section title="Dialog">
                <Button
                    kind="secondary"
                    text="Open the dialog"
                    onClick={() => {
                        setDialogOpen(true);
                    }}
                />
                {dialogOpen && (
                    <Dialog
                        title="Não é possível salvar seu progresso"
                        text="O navegador não permitiu. Você pode jogar normalmente, mas a partida se perde ao fechar a página."
                        button="Entendi"
                        onClose={() => {
                            setDialogOpen(false);
                        }}
                    />
                )}
            </Section>

            <Section title="Statistics">
                <div className={styles.buttons}>
                    {STATISTICS.map((state) => (
                        <Button
                            key={state.caption}
                            kind="secondary"
                            text={`Statistics ${state.caption}`}
                            onClick={() => {
                                setStatistics(state);
                            }}
                        />
                    ))}
                </div>
                {statistics && (
                    <Statistics
                        title="Estatísticas"
                        closeName="Fechar"
                        slot="Palavra do dia, em português"
                        texts={STATISTICS_TEXTS}
                        summary={statistics.summary}
                        current={statistics.current}
                        onClose={() => {
                            setStatistics(null);
                        }}
                    />
                )}
            </Section>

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

            <Section title="Giving up">
                <div className={styles.buttons}>
                    {GIVE_UP.map((state) => (
                        <Button
                            key={state.caption}
                            kind="secondary"
                            text={`Give up ${state.caption}`}
                            onClick={() => {
                                setGivingUp(state);
                            }}
                        />
                    ))}
                </div>
                {givingUp && (
                    <GiveUp
                        name="Desistir"
                        texts={GIVE_UP_TEXTS}
                        mode={givingUp.mode}
                        guessed={givingUp.guessed}
                        ofPastDate={givingUp.ofPastDate}
                        onGiveUp={() => {
                            setGivingUp(null);
                        }}
                        onClose={() => {
                            setGivingUp(null);
                        }}
                    />
                )}
            </Section>

            <Section title="Copy failed">
                <div className={styles.buttons}>
                    {SHARED.map(([caption, text]) => (
                        <Button
                            key={caption}
                            kind="secondary"
                            text={`Copy failed, ${caption}`}
                            onClick={() => {
                                setShared(text);
                            }}
                        />
                    ))}
                </div>
                {shared !== null && (
                    <CopyFailed
                        texts={{ title: 'Não foi possível copiar', text: 'Copie o texto abaixo.' }}
                        closeName="Fechar"
                        shared={shared}
                        onClose={() => {
                            setShared(null);
                        }}
                    />
                )}
            </Section>

            {FLAGS.map(([title, flag]) => (
                <Section key={title} title={title}>
                    <div className={styles.modes}>
                        <ModeSwitch
                            options={MODES}
                            selected={mode}
                            onSelect={setMode}
                            flag={flag}
                        />
                    </div>
                </Section>
            ))}
        </main>
    );
}
