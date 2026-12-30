import { Button } from '../../shared/components/Button';
import { ButtonsAndMessages, IconButtons, NoticeDialog } from './sharedStates';
import { CopyFailedDialogs, GiveUpDialogs, LanguageMenus, ModeSwitches } from './sessionStates';
import { EndPanels, HelpDialog, Keys, PiecesAndBoard } from './gameStates';
import { StatisticsDialogs } from './statsStates';
import styles from './StatesPage.module.css';
import { useTheme } from '../../features/session/hooks/useTheme';

/** Every component in each state. Those of each domain, and of the shared code, are in one file. */
export function StatesPage() {
    const theme = useTheme();
    const other = theme === 'dark' ? 'light' : 'dark';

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
            <PiecesAndBoard />
            <Keys />
            <IconButtons />
            <LanguageMenus />
            <ButtonsAndMessages />
            <EndPanels />
            <NoticeDialog />
            <StatisticsDialogs />
            <HelpDialog />
            <GiveUpDialogs />
            <CopyFailedDialogs />
            <ModeSwitches />
        </main>
    );
}
