import type { Texts } from './texts';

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
        won: (attempts) => ({
            line: 'Você acertou em',
            large: `${String(attempts)} ${attempts === 1 ? 'tentativa' : 'tentativas'}`,
        }),
        lost: 'A palavra era',
        playAgain: 'Jogar de novo',
        nextWord: (time) => `Próxima palavra em ${time}`,
        newWord: 'A palavra de hoje já chegou',
        playNow: 'Jogar agora',
    },
    notSaving: {
        title: 'Não é possível salvar seu progresso',
        text: 'O navegador não permitiu. Você pode jogar normalmente, mas a partida se perde ao fechar a página.',
        close: 'Entendi',
    },
};
