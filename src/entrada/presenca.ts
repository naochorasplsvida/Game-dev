/**
 * Se o jogador está no jogo. Ele sai ao esconder a aba ou levar o foco para outra
 * janela, aplicativo ou parte da página, e só volta ao clicar, tocar ou apertar uma
 * tecla aqui: receber o foco de volta pode ser só passagem.
 */
export class Presenca {
  // Falso mesmo sem foco: dentro de outra página, o jogo só o recebe no primeiro clique.
  private saiu = false;

  constructor() {
    window.addEventListener('blur', () => (this.saiu = true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saiu = true;
    });
    for (const tipo of ['pointerdown', 'keydown']) {
      window.addEventListener(tipo, () => this.voltar(), { capture: true });
    }
  }

  get ausente(): boolean {
    return this.saiu || document.hidden;
  }

  private voltar(): void {
    this.saiu = false;
    // Sem o foco, o navegador não avisaria a próxima saída. Arrastar com o dedo não o traz.
    if (!document.hasFocus()) window.focus();
  }
}
