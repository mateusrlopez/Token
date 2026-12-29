import type { Texts } from './texts';

const guessesOf = (guesses: number) =>
    `${String(guesses)} ${guesses === 1 ? 'tentativa' : 'tentativas'}`;

export const pt: Texts = {
    modes: { daily: 'Palavra do dia', free: 'Jogo livre' },
    languages: 'Idioma',
    actions: {
        language: 'Idioma: PT, português',
        lightTheme: 'Usar tema claro',
        darkTheme: 'Usar tema escuro',
        statistics: 'Estatísticas',
        help: 'Como jogar',
    },
    keys: { enter: 'Enviar', backspace: 'Apagar letra' },
    messages: {
        missingLetters: 'Faltam letras',
        notInList: 'Essa palavra não está na lista',
    },
    end: {
        won: (guesses) => ({ line: 'Você acertou em', large: guessesOf(guesses) }),
        lost: 'A palavra era',
        playAgain: 'Jogar de novo',
        nextWord: (time) => `Próxima palavra em ${time}`,
        newWord: 'A palavra de hoje já chegou',
        playNow: 'Jogar agora',
    },
    statistics: {
        slot: { daily: 'Palavra do dia, em português', free: 'Jogo livre, em português' },
        games: 'Jogos',
        won: 'Vitórias',
        streak: 'Sequência',
        best: 'Melhor sequência',
        bars: 'Vitórias por número de tentativas',
        bar: (guesses, games) => `${guessesOf(guesses)}: ${String(games)}`,
    },
    close: 'Fechar',
    notSaving: {
        title: 'Não é possível salvar seu progresso',
        text: 'O navegador não permitiu. Você pode jogar normalmente, mas a partida se perde ao fechar a página.',
        close: 'Entendi',
    },
};
