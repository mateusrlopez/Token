import { useCallback, useState } from 'react';
import { Button } from '../../shared/components/Button';
import { CopyFailed } from '../../features/session/components/CopyFailed';
import { doNothing } from './doNothing';
import { GiveUp } from '../../features/session/components/GiveUp';
import { LanguageMenu } from '../../features/session/components/LanguageMenu';
import { ModeSwitch } from '../../features/session/components/ModeSwitch';
import { Section } from './Section';
import styles from './StatesPage.module.css';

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

export function LanguageMenus() {
    const [language, setLanguage] = useState<'pt' | 'en'>('pt');
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = useCallback(() => {
        setMenuOpen(false);
    }, []);

    return (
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
    );
}

export function GiveUpDialogs() {
    const [givingUp, setGivingUp] = useState<(typeof GIVE_UP)[number] | null>(null);
    return (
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
    );
}

export function CopyFailedDialogs() {
    const [shared, setShared] = useState<string | null>(null);
    return (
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
    );
}

/** They show the same mode. */
export function ModeSwitches() {
    const [mode, setMode] = useState<'daily' | 'free'>('daily');
    return FLAGS.map(([title, flag]) => (
        <Section key={title} title={title}>
            <div className={styles.modes}>
                <ModeSwitch options={MODES} selected={mode} onSelect={setMode} flag={flag} />
            </div>
        </Section>
    ));
}
