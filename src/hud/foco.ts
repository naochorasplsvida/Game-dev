export function focar(alvo: HTMLElement | null): void {
  alvo?.focus({ preventScroll: true });
}
