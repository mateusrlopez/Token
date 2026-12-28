import { Board } from './Board';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Keyboard } from './Keyboard';
import { ModeSwitch } from './ModeSwitch';
import { PageFrame } from './PageFrame';
import type { PieceContent } from './Piece';
import { useTheme } from './theme';

// Until slice 05 there is no game and no i18n: the board is empty, and no control does anything.
const EMPTY_ROWS = Array.from({ length: 6 }, () =>
    Array.from({ length: 5 }, (): PieceContent => ({ state: 'empty' }))
);
const doNothing = () => undefined;

export function GamePage() {
    const theme = useTheme();

    return (
        <PageFrame
            name="Token"
            actions={
                <>
                    <IconButton name="Idioma: PT, português" onClick={doNothing}>
                        PT
                    </IconButton>
                    <IconButton
                        name={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
                        onClick={doNothing}>
                        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
                    </IconButton>
                    <IconButton name="Estatísticas" onClick={doNothing}>
                        <Icon name="statistics" />
                    </IconButton>
                    <IconButton name="Como jogar" onClick={doNothing}>
                        <Icon name="help" />
                    </IconButton>
                </>
            }
            modes={
                <ModeSwitch
                    options={[
                        { mode: 'daily', text: 'Palavra do dia' },
                        { mode: 'free', text: 'Jogo livre' },
                    ]}
                    selected="daily"
                    onSelect={doNothing}
                />
            }
            board={<Board rows={EMPTY_ROWS} />}
            keyboard={
                <Keyboard
                    marks={{}}
                    texts={{ enter: 'Enviar', backspace: 'Apagar letra' }}
                    loading={false}
                    onKey={doNothing}
                />
            }
        />
    );
}
