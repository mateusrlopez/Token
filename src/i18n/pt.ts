import type { Texts } from './texts';

export const pt: Texts = {
    modes: { daily: 'Palavra do dia', free: 'Jogo livre' },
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
        won: (attempts) =>
            `Você acertou em ${String(attempts)} ${attempts === 1 ? 'tentativa' : 'tentativas'}`,
        lost: 'A palavra era',
        playAgain: 'Jogar de novo',
    },
};
