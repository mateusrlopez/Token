import { useState } from 'react';
import { Button } from '../../shared/components/Button';
import { Section } from './Section';
import { Statistics } from '../../features/stats/components/Statistics';
import styles from './StatesPage.module.css';

const STATISTICS_TEXTS = {
    games: 'Jogos',
    won: 'Vitórias',
    streak: 'Sequência',
    best: 'Melhor sequência',
    bars: 'Vitórias por número de tentativas',
    bar: (guesses: number, games: number) =>
        `${String(guesses)} ${guesses === 1 ? 'tentativa' : 'tentativas'}: ${String(games)}`,
};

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

export function StatisticsDialogs() {
    const [statistics, setStatistics] = useState<(typeof STATISTICS)[number] | null>(null);
    return (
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
    );
}
