import { useState } from 'react';
import { Button } from '../../shared/components/Button';
import { Dialog } from '../../shared/components/Dialog';
import { doNothing } from './doNothing';
import { Icon } from '../../shared/components/Icon';
import { IconButton } from '../../shared/components/IconButton';
import { Message } from '../../shared/components/Message';
import { Section } from './Section';
import styles from './StatesPage.module.css';

/** Aligned as in the game, where there is room for the labels on the left. */
export function IconButtons() {
    return (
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
    );
}

export function ButtonsAndMessages() {
    return (
        <>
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
        </>
    );
}

export function NoticeDialog() {
    const [dialogOpen, setDialogOpen] = useState(false);
    return (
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
    );
}
