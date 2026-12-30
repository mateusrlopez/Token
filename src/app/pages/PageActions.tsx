import type { ComponentProps } from 'react';
import type { GameSession } from '../../features/session/stores/gameSession';
import { Icon } from '../../shared/components/Icon';
import { IconButton } from '../../shared/components/IconButton';
import { LanguageMenu } from '../../features/session/components/LanguageMenu';
import type { Opened } from '../../features/session/hooks/useDialogs';
import type { Texts } from '../../features/i18n/model/texts';
import { useTheme } from '../../features/session/hooks/useTheme';

interface PageActionsProps {
    game: Pick<GameSession, 'language' | 'chooseTheme'>;
    texts: Texts;
    /** The language menu. */
    menu: Pick<ComponentProps<typeof LanguageMenu>, 'open' | 'onOpen' | 'onClose' | 'onChoose'>;
    onOpenDialog: (which: Opened) => void;
}

/** The icon buttons at the top: the language, the theme, the statistics and the help. */
export function PageActions({ game, texts, menu, onOpenDialog }: PageActionsProps) {
    const { actions } = texts;
    const dark = useTheme() === 'dark';
    return (
        <>
            <LanguageMenu
                current={game.language}
                texts={{ button: actions.language, menu: texts.languages }}
                {...menu}
            />
            <IconButton
                covered={menu.open}
                name={dark ? actions.lightTheme : actions.darkTheme}
                onClick={() => {
                    game.chooseTheme(dark ? 'light' : 'dark');
                }}>
                <Icon name={dark ? 'sun' : 'moon'} />
            </IconButton>
            <IconButton
                covered={menu.open}
                name={actions.statistics}
                onClick={() => {
                    onOpenDialog('statistics');
                }}>
                <Icon name="statistics" />
            </IconButton>
            <IconButton
                covered={menu.open}
                name={actions.help}
                onClick={() => {
                    onOpenDialog('help');
                }}>
                <Icon name="help" />
            </IconButton>
        </>
    );
}
