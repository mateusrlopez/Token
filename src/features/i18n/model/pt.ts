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
        giveUp: 'Desistir',
    },
    keys: { enter: 'Enviar', backspace: 'Apagar letra' },
    messages: {
        missingLetters: 'Faltam letras',
        notInList: 'Essa palavra não está na lista',
        copied: 'Resultado copiado',
    },
    end: {
        won: (guesses) => ({ line: 'Você acertou em', large: guessesOf(guesses) }),
        lost: 'A palavra era',
        gaveUp: 'Você desistiu. A palavra era',
        playAgain: 'Jogar de novo',
        nextWord: (time) => `Próxima palavra em ${time}`,
        newWord: 'A palavra de hoje já chegou',
        playNow: 'Jogar agora',
        share: 'Compartilhar',
    },
    shared: {
        slot: { daily: 'palavra do dia em português', free: 'jogo livre em português' },
        date: (date) => date.split('-').reverse().join('/'),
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
    help: {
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
    },
    giveUp: {
        title: 'Desistir desta partida?',
        loss: 'Ela conta como derrota.',
        nextWord: 'A próxima palavra do dia chega à meia-noite de Brasília.',
        notCounted: 'Ela não entra nas estatísticas.',
        keepPlaying: 'Continuar jogando',
    },
    copyFailed: { title: 'Não foi possível copiar', text: 'Copie o texto abaixo.' },
    close: 'Fechar',
    notSaving: {
        title: 'Não é possível salvar seu progresso',
        text: 'O navegador não permitiu. Você pode jogar normalmente, mas a partida se perde ao fechar a página.',
        close: 'Entendi',
    },
};
