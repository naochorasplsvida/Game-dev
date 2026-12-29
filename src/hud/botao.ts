/**
 * Liga um botão da HUD. O navegador só gera clique para o primeiro dedo; o
 * segundo, usado enquanto o outro segura a garagem, é tratado aqui.
 */
export function aoAcionar(botao: HTMLElement, acao: () => void): void {
  botao.addEventListener('click', acao);
  botao.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.isPrimary) return;
    const r = botao.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (dentro) acao();
  });
}
