import { MINUTO } from './tempo';

export type Faixa = 'facil' | 'medio' | 'dificil' | 'grande';
export type Habilidade = 'programacao' | 'arte' | 'design';

export interface Trabalho {
  nome: string;
  descricao: string;
  faixa: Faixa;
  habilidade: Habilidade;
  /** Por entregar no prazo, em centavos. */
  paga: number;
  /** Trabalhando sem parar, em ms de jogo. */
  duracao: number;
  /** Em semanas, a partir do aceite. */
  prazo: number;
}

const trabalho = (
  nome: string, faixa: Faixa, habilidade: Habilidade, reais: number, minutos: number, prazo: number, descricao: string,
): Trabalho => ({ nome, descricao, faixa, habilidade, paga: reais * 100, duracao: minutos * MINUTO, prazo });

/** Valores de docs/BALANCEAMENTO.md. Ao mudar um, mudar lá e em ferramentas/simular_trabalhos.py. */
export const TRABALHOS = {
  'corrigir-pontuacao': trabalho('Corrigir a pontuação', 'facil', 'programacao', 15, 1.5, 1, 'Os pontos somam errado. Ache o erro.'),
  'desenhar-icones': trabalho('Desenhar ícones', 'facil', 'arte', 20, 2, 1, 'Ícones simples para os botões.'),
  'ajustar-pulo': trabalho('Ajustar o pulo', 'facil', 'design', 30, 3, 2, 'Deixe o pulo gostoso de controlar.'),
  'visual-menu': trabalho('Visual do menu', 'facil', 'arte', 45, 5, 2, 'Fundo, título e botões do menu.'),
  'mecanica-luta': trabalho('Mecânica simples de luta', 'facil', 'design', 60, 6, 3, 'Defina golpes, alcance e dano.'),
  'script-corrida': trabalho('Script básico de corrida', 'facil', 'programacao', 100, 10.5, 4, 'Faça o carro acelerar, frear e virar.'),
  'itens-inventario': trabalho('Itens do inventário', 'medio', 'arte', 80, 6, 2, 'Desenhe poções, armas e chaves.'),
  'ia-goblin': trabalho('IA do goblin', 'medio', 'programacao', 120, 8.5, 3, 'O goblin deve perseguir e atacar.'),
  'fase-completa': trabalho('Fase completa', 'medio', 'design', 160, 11.5, 4, 'Monte uma fase do início ao fim.'),
  'animacoes-chefe': trabalho('Animações do chefe', 'dificil', 'arte', 200, 9.5, 3, 'Anime os ataques de um chefe enorme.'),
  'dois-jogadores': trabalho('Modo para dois jogadores', 'dificil', 'programacao', 280, 13, 4, 'Duas pessoas jogando na mesma tela.'),
  'sistema-missoes': trabalho('Sistema de missões', 'dificil', 'design', 400, 18, 6, 'Crie missões, objetivos e prêmios.'),
  'base-jogo': trabalho('Base de um jogo', 'grande', 'programacao', 600, 18, 6, 'O código que faz o jogo funcionar.'),
  'arte-jogo': trabalho('Arte completa de um jogo', 'grande', 'arte', 800, 24, 8, 'Personagens, cenários e telas.'),
  'jogo-encomendado': trabalho('Jogo encomendado', 'grande', 'design', 1000, 28, 9, 'Planeje um jogo inteiro para o cliente.'),
} satisfies Record<string, Trabalho>;

export type IdTrabalho = keyof typeof TRABALHOS;
