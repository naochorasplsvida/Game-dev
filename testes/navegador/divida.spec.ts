import type { Page } from '@playwright/test';
import type { Partida } from '../../src/regras/partida';
import {
  acionar, botao, centro, dedos, estado, expect, passar, preparar, seguidos, semProtecao, semQuadros, teclar, tempoDeJogo,
  test, toqueRapido, type Kit,
} from './apoio';

test.use({ comKit: false });

const SEMANA = 5 * 60_000;
const KIT: Kit[] = [[1, 0, 'sul']];
/** A partida a `falta` ms do fim da semana. */
const fimDa = (semana: number, falta = 1) => semana * SEMANA - falta;
const devendo = (total: number, pago = 0, multa = 0, automatico = false) => ({ divida: { total, multa, pago, automatico } });

const situacao = (page: Page) => page.evaluate(() => {
  const { divida, partida, loja } = window.__jogo.cena;
  return {
    tela: divida.modo.estado.tipo,
    loja: loja.modo.estado.tipo,
    dinheiro: partida.dinheiro,
    pago: partida.divida.pago,
    automatico: partida.divida.automatico,
  };
});
const irPara = (page: Page, tempo: number) => page.evaluate((t) => (window.__jogo.cena.partida.tempo = t), tempo);
const tempo = (page: Page) => page.evaluate(() => window.__jogo.cena.partida.tempo);
const AUTOMATICO = /^Pagamento automático O jogo quita no fim da semana 12, se houver saldo/;
const abrirDivida = (page: Page) => teclar(page, 'e');
const campo = (page: Page) => page.getByRole('textbox', { name: 'Quanto pagar, em reais' });
const painel = (page: Page) => page.getByRole('dialog', { name: /./ });

/** Um lugar livre do piso, na tela. */
const noPiso = (page: Page, x = 400, y = 250) => page.evaluate(({ x, y }) => {
  const r = window.__jogo.cena.camera.paraTela({ x, y, largura: 0, altura: 0 });
  const d = Math.min(devicePixelRatio, 3);
  return { x: r.x / d, y: r.y / d };
}, { x, y });
const andar = (page: Page) => page.evaluate(() => window.__jogo.cena.andar.modo.estado.tipo);

test('o menu abre a loja, a dívida e Controles, não para o tempo e fecha uma coisa por vez', async ({ jogo, hasTouch }) => {
  const menu = jogo.locator('#menu');
  const controles = jogo.locator('#controles');
  await preparar(jogo, KIT, { tempo: 1 });
  await acionar(jogo, 'Menu');
  await expect(menu).toBeVisible();
  await expect(botao(jogo, 'Menu')).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('button')).toHaveText([/^\s*Loja/, /^\s*Empréstimos e dívidas\s+Vence na semana 12/, /^\s*Controles/]);
  const antes = await tempo(jogo);
  await expect.poll(() => tempo(jogo)).toBeGreaterThan(antes);
  await acionar(jogo, 'Controles');
  await expect(menu).toBeHidden();
  await expect(controles).toBeVisible();
  await acionar(jogo, 'Menu');
  await expect(controles).toBeHidden();
  await teclar(jogo, 'h');
  await expect(menu).toBeHidden();
  await acionar(jogo, 'Fechar os controles');
  await expect(controles).toBeHidden();

  // Um toque na garagem só fecha o menu, mesmo com dois dedos, e o seguinte já vale.
  await acionar(jogo, 'Menu');
  await semProtecao(jogo);
  const p = await noPiso(jogo);
  const toque = await toqueRapido(jogo, hasTouch);
  await toque(p);
  await expect(menu).toBeHidden();
  expect(await andar(jogo)).toBe('livre');
  await toque(p);
  await expect.poll(() => andar(jogo)).toBe('destino');

  // Esc: primeiro o menu, depois o destino. Os outros botões fecham o menu e fazem a sua ação.
  await teclar(jogo, 'm');
  await teclar(jogo, 'Escape');
  await expect(menu).toBeHidden();
  expect(await andar(jogo)).toBe('destino');
  await teclar(jogo, 'Escape');
  expect(await andar(jogo)).toBe('livre');
  const { vista } = await estado(jogo);
  await teclar(jogo, '+');
  await expect.poll(async () => (await estado(jogo)).vista.zoom).toBeCloseTo(vista.zoom * 1.3, 2);
  await teclar(jogo, 'm');
  await acionar(jogo, 'Ver a garagem toda');
  await expect(menu).toBeHidden();
  await expect.poll(async () => (await estado(jogo)).vista).toEqual(vista);
  await teclar(jogo, 'b');
  await acionar(jogo, 'Menu');
  await acionar(jogo, 'Loja');
  expect((await situacao(jogo)).loja).toBe('consultando');
  await acionar(jogo, 'Fechar a loja');
  await teclar(jogo, 'm');
  await jogo.getByRole('button', { name: /^Empréstimos e dívidas/ }).click();
  expect((await situacao(jogo)).tela).toBe('resumo');
  await teclar(jogo, 'l'); // com a dívida aberta, as outras teclas não fazem nada
  await teclar(jogo, 'm');
  await teclar(jogo, 'h');
  expect(await situacao(jogo)).toMatchObject({ tela: 'resumo', loja: 'fechada' });
  await expect(menu).toBeHidden();
  await expect(controles).toBeHidden();
  await teclar(jogo, 'e');

  // Movendo um móvel, o botão some e as teclas não abrem nada.
  await jogo.evaluate(() => window.__jogo.cena.construcao.selecionar(1));
  await acionar(jogo, 'Mover');
  await expect(botao(jogo, 'Menu')).toBeHidden();
  for (const tecla of ['l', 'e', 'm']) await teclar(jogo, tecla);
  expect(await situacao(jogo)).toMatchObject({ tela: 'fechada', loja: 'fechada' });
  await expect(menu).toBeHidden();
});

test('toque duplo no botão do menu abre ou fecha uma vez só', async ({ jogo, hasTouch }) => {
  const b = (await jogo.locator('.abrir-menu').boundingBox())!;
  const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  for (const aberto of [true, false]) {
    await semProtecao(jogo);
    await seguidos(jogo, hasTouch, p, p);
    await expect(jogo.locator('#menu')).toBeVisible({ visible: aberto });
  }
});

test('a semana vira sem soltar o comando, e a HUD mostra a semana, o progresso e a pausa', async ({ jogo, hasTouch }) => {
  const semana = jogo.locator('.semana');
  const lida = semana.locator('.oculto');
  await preparar(jogo, KIT, { tempo: 1 });
  await expect(lida).toHaveText('Semana 1');
  const x = async () => (await estado(jogo)).x;
  const inicio = await x();
  const toque = await dedos(jogo);
  if (hasTouch) {
    const b = (await jogo.locator('.joystick').boundingBox())!;
    const dedo = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 };
    await toque('touchStart', [dedo]);
    await toque('touchMove', [{ ...dedo, x: dedo.x - 40 }]);
  } else await jogo.keyboard.down('KeyA');
  await expect.poll(x).toBeLessThan(inicio);
  await irPara(jogo, fimDa(1));
  await expect(jogo.locator('.central')).toHaveText('Semana 2');
  await expect(jogo.locator('.central')).toBeVisible();
  const virou = await x();
  await expect.poll(x).toBeLessThan(virou - 5);
  if (hasTouch) await toque('touchEnd', []);
  else await jogo.keyboard.up('KeyA');
  await passar(jogo, 2500);
  await expect(jogo.locator('.central')).toBeHidden();
  await expect(jogo.locator('.cartao')).toBeHidden();

  // Pela conta da própria barra: metade da semana, metade do trilho.
  await irPara(jogo, SEMANA * 2.5);
  await expect(lida).toHaveText('Semana 3');
  expect(await semana.locator('i').evaluate((i) => Number(i.style.getPropertyValue('--progresso')))).toBeCloseTo(0.5, 1);
  await teclar(jogo, 'b');
  await expect(lida).toHaveText('Semana 3, em pausa');
  await expect(semana.locator('.rotulo')).toHaveText('Em pausa');
  const parado = await tempo(jogo);
  await tempoDeJogo(jogo, 300);
  expect(await tempo(jogo)).toBe(parado);
  await teclar(jogo, 'b');
  for (const tecla of ['l', 'e']) {
    await teclar(jogo, tecla);
    await expect(semana).toHaveClass(/pausada/);
    const aberta = await tempo(jogo);
    await tempoDeJogo(jogo, 200);
    expect(await tempo(jogo)).toBe(aberta);
    await teclar(jogo, tecla);
    await expect(semana).not.toHaveClass(/pausada/);
  }
});

test('cada aviso aparece depois da semana, espera quem está ocupado e leva à dívida', async ({ jogo, hasTouch }) => {
  const cartao = jogo.locator('.cartao');
  const central = jogo.locator('.central');
  await expect(cartao).toHaveText(/único empréstimo que lhe foi oferecido: R\$\s1\.000\. Agora você tem 3 meses para pagar/);
  await expect(botao(jogo, 'Ver a dívida')).toBeHidden();

  // O cartão deixa o toque passar para a garagem.
  const p = await cartao.locator('p').evaluate((e) => {
    const r = e.getBoundingClientRect();
    const { camera } = window.__jogo.cena;
    // Com o zoom aumentado, há piso embaixo do texto.
    Object.assign(camera.vista, { zoom: camera.vista.zoom * 2.5, x: 400, y: 250 });
    return { x: r.left + r.width / 2, y: r.top + 10 };
  });
  await tempoDeJogo(jogo, 50);
  await (await toqueRapido(jogo, hasTouch))(p);
  await expect.poll(() => andar(jogo)).toBe('destino');
  await teclar(jogo, 'Escape');
  await expect(cartao).toBeVisible(); // Esc não o fecha
  await acionar(jogo, 'Fechar aviso');
  await expect(cartao).toBeHidden();

  // Com o menu aberto os avisos esperam, e vêm depois na ordem certa, cada um pelo tempo que lhe resta.
  await preparar(jogo, KIT, { tempo: 1, dinheiro: 500_00, ...devendo(1000_00, 50_00) });
  await teclar(jogo, 'm');
  await irPara(jogo, fimDa(12));
  await expect(botao(jogo, 'Menu, aviso sobre a dívida')).toBeVisible();
  await passar(jogo, 3000); // mais do que o aviso da semana dura
  await expect(central).toBeHidden();
  await teclar(jogo, 'm');
  await expect(central).toHaveText('Semana 13');
  await expect(central).toBeVisible();
  await teclar(jogo, 'm');
  await expect(central).toBeHidden();
  await teclar(jogo, 'm');
  await passar(jogo, 2500);
  await expect(cartao).toBeVisible();
  await expect(central).toBeHidden();
  const multa = /Multa de R\$\s47,50.*Agora faltam R\$\s997,50, e você tem até o fim da semana 15/s;
  await expect(cartao).toHaveText(multa);
  await expect(jogo.locator('.anuncio')).toHaveText(multa);
  for (const tecla of ['b', 'l']) {
    await teclar(jogo, tecla);
    await expect(cartao).toBeHidden();
    await teclar(jogo, tecla);
  }
  await acionar(jogo, 'Ver a dívida');
  expect((await situacao(jogo)).tela).toBe('resumo');
  await teclar(jogo, 'Escape');
  await expect(botao(jogo, 'Menu')).toBeVisible();
  await tempoDeJogo(jogo, 100);
  await expect(cartao).toBeHidden();
});

test('o mouse parado em um cartão não segura a multa nem a pergunta do vencimento', async ({ jogo, hasTouch }) => {
  test.skip(hasTouch, 'o dedo não fica sobre o cartão');
  const cartao = jogo.locator('.cartao');
  const segurar = async () => {
    await preparar(jogo, KIT, { tempo: 0, dinheiro: 1200_00, ...devendo(1000_00, 50_00) });
    await expect(cartao).toContainText('único empréstimo');
    const b = (await cartao.boundingBox())!;
    await jogo.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await passar(jogo, 13_000);
    await expect(cartao).toContainText('único empréstimo');
  };
  await segurar();
  await irPara(jogo, fimDa(11));
  await expect(jogo.locator('.central')).toHaveText('Semana 12');
  await passar(jogo, 2500);
  expect((await situacao(jogo)).tela).toBe('pergunta');
  await teclar(jogo, 'Escape');
  await teclar(jogo, 'Escape');

  await segurar();
  await irPara(jogo, fimDa(12));
  await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 13');
  await passar(jogo, 12_000);
  await expect(jogo.locator('.central')).toBeVisible();
  await passar(jogo, 2500);
  await expect(cartao).toContainText('Multa de');
});

test('o cartão do automático acompanha o saldo, e uma compra que o impede avisa', async ({ jogo }) => {
  const cartao = jogo.locator('.cartao');
  const comprar = async () => {
    await teclar(jogo, 'l');
    await acionar(jogo, /^Comprar/);
    await acionar(jogo, 'Confirmar compra');
  };
  const faltam = /Pagamento automático sem saldo.*Faltam R\$\s50 para o jogo quitar a dívida no fim da semana 12\./s;
  const inicio = { tempo: fimDa(11), dinheiro: 1200_00, ...devendo(1000_00, 50_00, 0, true) };
  const estoque = { 'kit-basico': 5 };
  for (const fechado of [false, true]) {
    await preparar(jogo, KIT, { ...inicio, estoque });
    await passar(jogo, 2600);
    await expect(cartao).toContainText(/o jogo vai pagar R\$\s950/);
    if (fechado) await acionar(jogo, 'Fechar aviso');
    await comprar();
    await acionar(jogo, 'Desistir da compra');
    if (fechado) await expect(cartao).toBeHidden();
    else await expect(cartao).toContainText(/o jogo vai pagar R\$\s950/);
    await comprar();
    await acionar(jogo, 'Confirmar');
    await expect(cartao).toHaveText(faltam);
    await expect(cartao).toHaveClass(/alerta/);
    await expect(jogo.locator('.anuncio')).toHaveText(faltam);
  }
  // O dinheiro volta com o cartão à vista.
  await jogo.evaluate(() => (window.__jogo.cena.partida.dinheiro = 1000_00));
  await expect(cartao).toContainText(/o jogo vai pagar R\$\s950/);

  // Antes da janela do vencimento, é ela que conta.
  await preparar(jogo, KIT, { ...inicio, estoque });
  await expect(jogo.locator('.central')).toHaveText('Semana 12');
  await comprar();
  await acionar(jogo, 'Confirmar');
  await passar(jogo, 2600);
  expect((await situacao(jogo)).tela).toBe('consequencia');
});

test('o leitor de tela só ouve o motivo que está à vista', async ({ jogo }) => {
  const parte = botao(jogo, 'Pagar parte');
  const tudo = botao(jogo, 'Quitar tudo');
  await preparar(jogo, [], { tempo: 1 });
  await teclar(jogo, 'l');
  await expect(botao(jogo, /^Comprar/)).toHaveAccessibleDescription('');
  await teclar(jogo, 'l');
  await abrirDivida(jogo);
  await expect(tudo).toHaveAccessibleDescription(/Sem computador/);
  await preparar(jogo, KIT, { dinheiro: 1200_00 });
  await abrirDivida(jogo);
  await expect(parte).toHaveAccessibleDescription('');
  await expect(tudo).toHaveAccessibleDescription('');

  const irPagar = botao(jogo, /^Ir pagar/);
  await preparar(jogo, KIT, { tempo: fimDa(11), dinheiro: 0 });
  await passar(jogo, 2600);
  await expect(irPagar).toHaveAccessibleDescription('Você não tem saldo para pagar');
  await preparar(jogo, KIT, { tempo: fimDa(11), dinheiro: 1200_00 });
  await passar(jogo, 2600);
  await acionar(jogo, 'Agora não');
  await expect(irPagar).toHaveAccessibleDescription('');
});

test('na última semana, pergunta, explica e deixa o jogo pagar sozinho', async ({ jogo, hasTouch }) => {
  const tela = async () => (await situacao(jogo)).tela;
  const central = jogo.locator('.central');
  const SALDO = { tempo: 1, dinheiro: 1200_00, ...devendo(1000_00, 50_00) };
  await preparar(jogo, KIT, SALDO);
  // Espera o menu e o aviso da semana, e encerra a caminhada.
  await teclar(jogo, 'm');
  await irPara(jogo, fimDa(11));
  await expect(jogo.locator('.semana')).toHaveClass(/ultima/);
  await passar(jogo, 3000);
  expect(await tela()).toBe('fechada');
  await teclar(jogo, 'm');
  await expect(central).toHaveText('Semana 12');
  await jogo.evaluate(() => {
    const { andar } = window.__jogo.cena;
    andar.modo.escolherPonto({ x: 60, y: 280 });
    andar.modo.andar();
  });
  expect(await tela()).toBe('fechada');
  await passar(jogo, 2500);
  expect(await tela()).toBe('pergunta');
  expect(await andar(jogo)).toBe('livre');
  await expect(painel(jogo)).toContainText(
    /Pagar a dívida agora\?.*última semana do prazo\..*Falta pagar\s*R\$\s950\s*Seu saldo\s*R\$\s1\.200 passa a\s*R\$\s250/s,
  );
  // A janela surgiu sozinha: só os botões, o X e Esc respondem.
  for (const tecla of ['e', 'l', 'm', 'h', 'Enter']) await teclar(jogo, tecla);
  await semProtecao(jogo);
  await jogo.mouse.click(5, 5);
  await jogo.mouse.click(5, 5, { button: 'right' });
  expect(await tela()).toBe('pergunta');
  const p = await centro(jogo, 'Agora não');
  await seguidos(jogo, hasTouch, p, p, p);
  expect(await tela()).toBe('consequencia');
  await expect(painel(jogo)).toContainText(
    /Se você não pagar.*fim da semana 12, entra uma multa de 5%, hoje de R\$\s47,50\. Você ganha mais 3 semanas/s,
  );
  await expect(jogo.locator('#linha-consequencia')).toBeHidden();
  await jogo.mouse.click(5, 5);
  expect(await tela()).toBe('consequencia');
  await acionar(jogo, 'Fechar');
  expect(await situacao(jogo)).toMatchObject({ tela: 'fechada', dinheiro: 1200_00, automatico: false });
  await expect(botao(jogo, 'Menu, aviso sobre a dívida')).toBeVisible();
  await expect.poll(() => jogo.evaluate(() => document.activeElement === document.body)).toBe(true);
  await passar(jogo, 3000);
  expect(await tela()).toBe('fechada'); // uma vez por semana

  // Abrir a dívida durante a espera dispensa a pergunta.
  await preparar(jogo, KIT, { ...SALDO, tempo: fimDa(11) });
  await expect(central).toHaveText('Semana 12');
  await abrirDivida(jogo);
  await teclar(jogo, 'e');
  await passar(jogo, 3000);
  expect(await tela()).toBe('fechada');

  // Com o automático, o jogo quita no fim da semana, sem multa, e fecha o que estiver aberto.
  await preparar(jogo, KIT, { ...SALDO, tempo: fimDa(11) });
  await passar(jogo, 2600);
  await teclar(jogo, 'Escape');
  await acionar(jogo, AUTOMATICO);
  await expect(jogo.locator('.aviso')).toHaveText('Pagamento automático ligado.');
  await expect(botao(jogo, 'Menu')).toBeVisible();
  expect(await situacao(jogo)).toMatchObject({ tela: 'fechada', dinheiro: 1200_00, automatico: true });
  await teclar(jogo, 'm');
  await irPara(jogo, fimDa(12));
  await expect(painel(jogo)).toContainText(
    /Dívida quitada!.*O pagamento automático descontou R\$\s950 no fim da semana 12\. Agora tudo o que ganhar é seu/s,
  );
  await expect(jogo.locator('.anuncio')).toHaveText('Dívida quitada!');
  await expect(jogo.locator('#menu')).toBeHidden();
  expect(await situacao(jogo)).toMatchObject({ tela: 'quitado', dinheiro: 250_00, pago: 1000_00 });
  await expect(central).toBeHidden();
  await acionar(jogo, 'Continuar jogando');
  await expect(central).toHaveText('Semana 13');
  await expect(central).toBeVisible();

  // Já ligado e com saldo, só um cartão.
  await preparar(jogo, KIT, { ...SALDO, tempo: fimDa(14), ...devendo(1000_00, 50_00, 0, true) });
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toHaveText(
    /Pagamento automático ligado.*No fim da semana 15, o jogo vai pagar R\$\s950 e quitar a dívida\./s,
  );
  await expect(botao(jogo, 'Menu')).toBeVisible();
  expect(await tela()).toBe('fechada');
});

test('sem saldo, vai direto à consequência, e o automático que não pôde pagar diz por quê', async ({ jogo }) => {
  const linha = jogo.locator('#linha-consequencia');
  const irPagar = jogo.getByRole('button', { name: /^Ir pagar/ });
  const casos: [mudancas: Partial<Partida>, motivo: RegExp, bloqueado: boolean, kits?: Kit[]][] = [
    [{ dinheiro: 0 }, /Você não tem saldo para pagar/, true],
    [{ dinheiro: 300_00 }, /Guarde R\$\s300 para comprar o computador/, true, []],
    [{ dinheiro: 1000_00 }, /Sem computador, você pode pagar até R\$\s700/, false, []],
    [{ dinheiro: 580_00 }, /Para quitar, faltam R\$\s370/, false],
    [{ dinheiro: 580_00, ...devendo(1000_00, 50_00, 0, true) }, /Pagamento automático ligado, mas faltam R\$\s370/, false],
  ];
  for (const [mudancas, motivo, bloqueado, kits = KIT] of casos) {
    await preparar(jogo, kits, { ...devendo(1000_00, 50_00), ...mudancas, tempo: fimDa(11) });
    await passar(jogo, 2600);
    await expect(linha).toHaveText(motivo);
    await expect(irPagar).toHaveAttribute('aria-disabled', String(bloqueado));
    if (!bloqueado) continue;
    await semProtecao(jogo);
    await irPagar.click({ force: true });
    await expect(linha).toHaveClass(/recusado/);
    expect((await situacao(jogo)).tela).toBe('consequencia');
  }
  await expect(jogo.getByRole('button', { name: /^Manter automático O jogo quita no fim da semana 12, se houver saldo/ })).toBeVisible();

  // Ir pagar uma parte e sair não cobra mais nada nem pergunta de novo.
  await acionar(jogo, /^Ir pagar/);
  await acionar(jogo, 'Pagar parte');
  await campo(jogo).fill('80');
  await acionar(jogo, 'Continuar');
  await acionar(jogo, 'Confirmar');
  const chave = jogo.getByRole('switch', { name: 'Pagamento automático Quita no fim da semana 12' });
  await expect(chave).toBeChecked();
  await semProtecao(jogo);
  await chave.click();
  await expect(chave).not.toBeChecked();
  await expect(jogo.locator('#linha-resumo')).toHaveText(/Pagamento de R\$\s80 feito/); // a chave não o apaga
  for (const tecla of ['Enter', ' ', ' ']) await teclar(jogo, tecla);
  await expect(chave).toBeChecked();
  await teclar(jogo, 'Escape');
  await expect(botao(jogo, 'Menu')).toBeVisible();
  await passar(jogo, 3000);
  expect(await situacao(jogo)).toMatchObject({ tela: 'fechada', dinheiro: 500_00, pago: 130_00, automatico: true });

  await irPara(jogo, fimDa(12));
  await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 13');
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toHaveText(
    /Multa de R\$\s43,50.*Faltaram R\$\s370 para o pagamento automático\. Pague R\$\s913,50 até o fim da semana 15\./s,
  );
  expect(await situacao(jogo)).toMatchObject({ dinheiro: 500_00, pago: 130_00, automatico: true });
  await irPara(jogo, fimDa(15));
  await expect(jogo.getByRole('dialog', { name: 'Falência' })).toContainText('Faltou saldo para o pagamento automático.');

  // Sem computador, é a reserva que o segura.
  await preparar(jogo, [], { falida: false, tempo: fimDa(12), dinheiro: 1200_00, ...devendo(1000_00, 0, 0, true) });
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toHaveText(
    /Multa de R\$\s50.*O automático não pagou, para guardar R\$\s300 do computador\. Pague R\$\s1\.050 até/s,
  );
});

test('na última chance, só pagar ou confirmar a falência sai da janela', async ({ jogo, hasTouch }) => {
  const tela = async () => (await situacao(jogo)).tela;
  const VENCIDA = { falida: false, ultimaChance: null, tempo: fimDa(15), dinheiro: 2000_00, ...devendo(1050_00, 0, 50_00) };
  await preparar(jogo, KIT, VENCIDA);
  await expect(painel(jogo)).toContainText(
    /Última chance de pagar.*A semana 15 terminou\. Sem pagar agora, a empresa vai à falência.*R\$\s1\.050.*passa a\s*R\$\s950/s,
  );
  await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 15, em pausa');
  for (const tecla of ['Escape', 'e', 'l', 'm', 'h', 'Enter']) await teclar(jogo, tecla);
  await semProtecao(jogo);
  await jogo.mouse.click(5, 5);
  await jogo.mouse.click(5, 5, { button: 'right' });
  await expect(botao(jogo, 'Fechar')).toBeHidden();
  // Tocar sem parar em Não pagar não encerra a partida.
  const p = await centro(jogo, 'Não pagar');
  await seguidos(jogo, hasTouch, p, p, p, p);
  expect(await tela()).toBe('encerrando');
  await expect(painel(jogo)).toContainText(/Encerrar a partida\?.*Você tem dinheiro para quitar.*não pode ser continuada/s);
  await acionar(jogo, 'Voltar');
  expect(await tela()).toBe('ultima-chance');

  // Recomeçar a cena não escapa da decisão, e o tempo continua parado.
  await jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const { loja } = cena;
    cena.scene.restart();
    while (cena.loja === loja) await new Promise(requestAnimationFrame);
  });
  await expect.poll(tela).toBe('ultima-chance');
  await passar(jogo, 1000);
  expect(await tempo(jogo)).toBe(15 * SEMANA);

  await acionar(jogo, 'Pagar agora');
  await teclar(jogo, 'e');
  await expect(jogo.locator('.debito header button')).toBeHidden();
  await acionar(jogo, 'Cancelar');
  expect(await jogo.evaluate(() => document.activeElement!.textContent)).toBe('Pagar agora');
  await acionar(jogo, 'Pagar agora');
  await semProtecao(jogo);
  const c = await centro(jogo, 'Confirmar');
  await seguidos(jogo, hasTouch, c, c, c);
  expect(await situacao(jogo)).toMatchObject({ tela: 'quitado', dinheiro: 950_00, pago: 1050_00 });
  await expect(painel(jogo)).toContainText(/Você pagou R\$\s1\.050 e terminou na semana 15\./);
  await acionar(jogo, 'Continuar jogando');
  await expect(jogo.locator('.central')).toHaveText('Semana 16');
  await expect(jogo.locator('.falencia')).toBeHidden();

  await preparar(jogo, KIT, VENCIDA);
  await acionar(jogo, 'Não pagar');
  await acionar(jogo, 'Encerrar partida');
  await expect(jogo.getByRole('dialog', { name: 'Falência' })).toContainText(/A dívida não foi paga\. Sua empresa fechou as portas\..*Saldo final\s*R\$\s2\.000/s);
  await expect(jogo.locator('.debito')).toBeHidden();

  // Nem da falência. Uma janela que surge não recebe o toque que já vinha.
  const falida = () => jogo.evaluate(() => window.__jogo.cena.partida.falida);
  const falencia = jogo.getByRole('dialog', { name: 'Falência' });
  await jogo.evaluate(async () => {
    const { cena } = window.__jogo;
    const { loja } = cena;
    cena.scene.restart();
    while (cena.loja === loja) await new Promise(requestAnimationFrame);
  });
  await expect(falencia).toBeVisible();
  const nova = await centro(jogo, 'Nova partida');
  await preparar(jogo, KIT, { falida: false, ultimaChance: null, tempo: fimDa(15, 60_000), dinheiro: 0 });
  await expect(falencia).toBeHidden();
  const toque = await toqueRapido(jogo, hasTouch);
  await semQuadros(jogo, async () => {
    await semProtecao(jogo);
    await irPara(jogo, fimDa(15));
    await passar(jogo, 16);
    await toque(nova);
  });
  expect(await falida()).toBe(true);
  await expect(falencia).toBeVisible();

  // Nem o toque que vem logo depois de Nova partida, em outro botão.
  const zoom = await jogo.locator('[data-acao=aproximar]').evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await semQuadros(jogo, async () => {
    await semProtecao(jogo);
    // O prazo começa adiantado, para a lentidão da máquina de teste não o acabar antes do segundo toque.
    await jogo.evaluate(() => {
      const agora = performance.now.bind(performance);
      performance.now = () => agora() + 3000;
      window.addEventListener('click', () => (performance.now = agora), { once: true });
    });
    await toque(nova);
  });
  await expect.poll(falida).toBe(false);
  await expect(falencia).toBeHidden();
  await toque(nova);
  const { vista } = await estado(jogo);
  await toque(zoom);
  expect(await andar(jogo)).toBe('livre');
  expect((await estado(jogo)).vista).toEqual(vista);
});

test('com a página ampliada a 200% e 250%, nada se cobre e escolher o valor não rola à toa', async ({ jogo, hasTouch }) => {
  test.skip(hasTouch, 'a ampliação é do navegador do computador');
  const area = async (seletor: string) => (await jogo.locator(seletor).boundingBox())!;
  const livres = async (a: string, b: string) => {
    const [c, d] = [await area(a), await area(b)];
    expect(c.y + c.height <= d.y || d.y + d.height <= c.y || c.x + c.width <= d.x || d.x + d.width <= c.x, `${a} ${b}`).toBe(true);
  };
  await jogo.setViewportSize({ width: 546, height: 260 });
  await preparar(jogo, KIT, { tempo: fimDa(12), ...devendo(1000_00) });
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toContainText('Multa de');
  await expect(jogo.locator('.dica')).toBeHidden();
  await livres('.construir', '.abrir-menu');
  await livres('.construir', '.semana');
  await livres('.construir', '.cartao');

  await jogo.setViewportSize({ width: 683, height: 325 });
  await abrirDivida(jogo);
  await acionar(jogo, 'Pagar parte');
  expect(await jogo.locator('.debito .meio').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
});

test('os algarismos tocados logo depois de Pagar parte entram todos, e o toque duplo não escreve', async ({ jogo, hasTouch }) => {
  await preparar(jogo, KIT, { tempo: 1 });
  await abrirDivida(jogo);
  const p = await centro(jogo, 'Pagar parte');
  const toque = await toqueRapido(jogo, hasTouch);
  // No ritmo de quem digita, mais rápido do que a proteção.
  const digitar = async (...nomes: string[]) => {
    for (const nome of nomes) {
      await jogo.waitForTimeout(150);
      await toque(await centro(jogo, nome));
    }
  };
  await semProtecao(jogo);
  await toque(p);
  await toque(p);
  expect((await situacao(jogo)).tela).toBe('valor');
  await expect(campo(jogo)).toHaveValue('');
  if (hasTouch) await digitar('2', '5', '0');
  else await digitar('+ R$ 100', '+ R$ 100', '+ R$ 50');
  await expect(campo(jogo)).toHaveValue('250');
});

test('paga uma parte pelas teclas, e toques repetidos não avançam nem pagam duas vezes', async ({ jogo, hasTouch }) => {
  await preparar(jogo, KIT, { tempo: 1 });
  await abrirDivida(jogo);
  await expect(painel(jogo)).toContainText(/Falta pagar\s*R\$\s1\.000/);
  await expect(painel(jogo)).toContainText(/Fim da semana 12 \(faltam\s12\ssemanas\)/);
  await expect(painel(jogo)).toContainText(/Multa de 5% \(R\$\s50 hoje\) e mais 3 semanas de prazo/);
  const repetir = async (nome: string, vezes = 2) => {
    await semProtecao(jogo);
    const p = await centro(jogo, nome);
    await seguidos(jogo, hasTouch, ...Array.from({ length: vezes }, () => p));
  };
  await repetir('Pagar parte', 3);
  expect((await situacao(jogo)).tela).toBe('valor');
  await expect(campo(jogo)).toHaveValue('');
  await semProtecao(jogo);
  if (hasTouch) {
    await expect(campo(jogo)).toHaveAttribute('inputmode', 'none');
    const [um, zero] = [await centro(jogo, '1'), await centro(jogo, '0')];
    await seguidos(jogo, true, um, zero, zero);
    await expect(campo(jogo)).toHaveValue('100');
    // Com dois polegares, um dedo encosta antes de o outro soltar.
    const toque = await dedos(jogo);
    await toque('touchStart', [{ ...zero, id: 1 }]);
    await toque('touchStart', [{ ...zero, id: 1 }, { ...um, id: 2 }]);
    await toque('touchEnd', []);
    await expect(campo(jogo)).toHaveValue('10.001');
    await seguidos(jogo, true, await centro(jogo, 'Apagar'), await centro(jogo, 'Apagar'));
    await expect(campo(jogo)).toHaveValue('100');
  } else {
    await expect(botao(jogo, '1')).toBeHidden();
    await jogo.keyboard.type('100');
  }
  await repetir('+ R$ 100');
  await expect(campo(jogo)).toHaveValue('300');
  await expect(jogo.locator('.anuncio')).toHaveText('R$ 300.');
  await repetir('Continuar', 3);
  expect(await situacao(jogo)).toMatchObject({ tela: 'confirmando', dinheiro: 1000_00 });
  await expect(painel(jogo)).toContainText(/Pagar R\$\s300\?.*Seu saldo.*R\$\s1\.000 passa a\s*R\$\s700/s);
  await acionar(jogo, 'Cancelar');
  await expect(campo(jogo)).toHaveValue('300');
  await acionar(jogo, 'Continuar');
  await repetir('Confirmar', 3);
  expect(await situacao(jogo)).toMatchObject({ tela: 'resumo', dinheiro: 700_00, pago: 300_00 });
  await expect(jogo.locator('#linha-resumo')).toHaveText(/Pagamento de R\$\s300 feito/);
  await expect(jogo.locator('.anuncio')).toHaveText(/Pagamento de R\$\s300 feito\. Faltam R\$\s700\./);
  await expect(jogo.locator('.dinheiro')).toHaveText(/R\$\s700/);

  // Uma parte igual ao restante também quita. Fechar no meio não paga.
  await acionar(jogo, 'Quitar tudo');
  await acionar(jogo, 'Fechar empréstimos e dívidas');
  expect(await situacao(jogo)).toMatchObject({ tela: 'fechada', dinheiro: 700_00 });
  await abrirDivida(jogo);
  await acionar(jogo, 'Pagar parte');
  await acionar(jogo, 'Máximo');
  await acionar(jogo, 'Continuar');
  await expect(painel(jogo)).toContainText('Quitar a dívida?');
  await repetir('Confirmar');
  expect(await situacao(jogo)).toMatchObject({ tela: 'quitado', dinheiro: 0, pago: 1000_00 });
  await expect(painel(jogo)).toContainText(/Dívida quitada!.*Você pagou R\$\s1\.000 e terminou na semana 1\./s);
  await acionar(jogo, 'Continuar jogando');
  await teclar(jogo, 'm');
  await expect(jogo.locator('#menu small').nth(1)).toHaveText('Quitado');
  await abrirDivida(jogo);
  await expect(painel(jogo)).toContainText(/Nenhuma dívida.*ao todo/s);
});

test('cada valor recusado diz o motivo e não desconta', async ({ jogo }) => {
  const linha = jogo.locator('#linha-valor');
  const tentar = async (valor: string, motivo: RegExp) => {
    await campo(jogo).fill(valor);
    await expect(linha).toHaveText(motivo);
    await expect(botao(jogo, 'Continuar')).toHaveAttribute('aria-disabled', 'true');
    const antes = await situacao(jogo);
    await teclar(jogo, 'Enter');
    await expect(linha).toHaveClass(/recusado/);
    expect(await situacao(jogo)).toEqual(antes);
  };
  await abrirDivida(jogo);
  await expect(jogo.locator('#linha-resumo')).toHaveText(/Sem computador, você pode pagar até R\$\s700/);
  await expect(botao(jogo, 'Quitar tudo')).toHaveAttribute('aria-disabled', 'true');
  await semProtecao(jogo);
  await botao(jogo, 'Quitar tudo').click({ force: true });
  await expect(jogo.locator('#linha-resumo')).toHaveClass(/recusado/);
  await expect(jogo.locator('.anuncio')).toHaveText(/Sem computador, você pode pagar até R\$\s700\./);
  await acionar(jogo, 'Pagar parte');
  await tentar('', /Você pode pagar até R\$\s700/);
  await tentar('0', /Digite um valor maior que zero/);
  for (const ambiguo of ['300.50', '1,234']) await tentar(ambiguo, /Use vírgula para os centavos, como 300,50/);
  await tentar('abc', /Digite só números, como 300 ou 300,50/);
  await tentar('700,01', /Guarde R\$\s300 para o computador\. Pague até R\$\s700/);
  await expect(jogo.locator('.anuncio')).toHaveText(/Guarde R\$\s300/);
  await campo(jogo).fill('300,');
  await expect(botao(jogo, 'Continuar')).toHaveAttribute('aria-disabled', 'false');
  await acionar(jogo, 'Máximo');
  await expect(campo(jogo)).toHaveValue('700');
  await teclar(jogo, 'Enter');
  await acionar(jogo, 'Confirmar');
  expect(await situacao(jogo)).toMatchObject({ tela: 'resumo', dinheiro: 300_00 });
  // Depois do recado do pagamento, o motivo do bloqueio volta ao ser pedido.
  await semProtecao(jogo);
  await botao(jogo, 'Pagar parte').click({ force: true });
  await expect(jogo.locator('#linha-resumo')).toHaveText(/Guarde R\$\s300 para comprar o computador/);

  // Com computador a reserva some, e valem o saldo e o restante.
  const resumo = jogo.locator('#linha-resumo');
  await preparar(jogo, KIT, { dinheiro: 500_00, tempo: 1, ...devendo(1000_00) });
  await abrirDivida(jogo);
  await expect(resumo).toHaveText(/Para quitar, faltam R\$\s500/);
  await acionar(jogo, 'Pagar parte');
  await tentar('600', /Você só tem R\$\s500/);
  await preparar(jogo, KIT, { dinheiro: 900_00, tempo: 1, ...devendo(1000_00, 370_00) });
  await abrirDivida(jogo);
  await expect(resumo).toBeHidden();
  await acionar(jogo, 'Pagar parte');
  await tentar('700', /Para quitar, bastam R\$\s630/);
  await preparar(jogo, KIT, { dinheiro: 0, tempo: 1, ...devendo(1000_00) });
  await abrirDivida(jogo);
  await expect(resumo).toHaveText(/Você não tem saldo para pagar/);
});

test('a multa muda a dívida uma vez só, e quitar na última semana evita a falência', async ({ jogo }) => {
  await preparar(jogo, KIT, { tempo: fimDa(12), dinheiro: 5000_00, ...devendo(1000_00, 50_00) });
  await expect(jogo.locator('.central')).toHaveText('Semana 13');
  await abrirDivida(jogo);
  await expect(painel(jogo)).toContainText(/Falta pagar\s*R\$\s997,50/);
  await expect(painel(jogo)).toContainText(/R\$\s1\.047,50, com multa de R\$\s47,50/);
  await expect(painel(jogo)).toContainText(/Fim da semana 15 \(faltam\s3\ssemanas\)/);
  await expect(painel(jogo)).toContainText('Falência: a partida termina');
  await teclar(jogo, 'Escape');
  await irPara(jogo, fimDa(13));
  await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 14');
  await teclar(jogo, 'b'); // parado, a um instante da falência
  await irPara(jogo, fimDa(15));
  await abrirDivida(jogo);
  await expect(painel(jogo)).toContainText(/Falta pagar\s*R\$\s997,50/);
  await expect(painel(jogo)).toContainText(/\(é\snesta\ssemana\)/);
  await acionar(jogo, 'Quitar tudo');
  await acionar(jogo, 'Confirmar');
  await acionar(jogo, 'Continuar jogando');
  await teclar(jogo, 'b');
  await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 16');
  await expect(jogo.locator('.falencia')).toBeHidden();
});

test('a falência fecha tudo, e Nova partida volta ao começo sem recarregar', async ({ jogo, hasTouch }) => {
  const inicio = await jogo.evaluate(() => {
    document.body.dataset.pagina = 'a mesma';
    const { tempo: _, trabalhos, ...resto } = window.__jogo.cena.partida;
    return { resto: JSON.stringify(resto), trabalhos };
  });
  const vista = (await estado(jogo)).vista;
  await preparar(jogo, KIT, { tempo: fimDa(13), dinheiro: 12_50, ...devendo(1047_50, 417_50, 47_50) });
  // Com um aviso à espera, o menu aberto, a câmera mexida e o personagem a caminho.
  await expect(jogo.locator('.central')).toBeVisible();
  await teclar(jogo, '+');
  await jogo.evaluate((t) => {
    const { cena } = window.__jogo;
    cena.andar.modo.escolherPonto({ x: 60, y: 280 });
    cena.andar.modo.andar();
    cena.partida.tempo = t;
  }, fimDa(15, 600));
  await teclar(jogo, 'm');
  await jogo.keyboard.down('KeyD');
  const janela = jogo.getByRole('dialog', { name: 'Falência' });
  await expect(janela).toBeVisible();
  await expect(janela).toContainText(/Semanas jogadas\s*15\s*Dívida paga\s*R\$\s417,50 de R\$\s1\.047,50\s*Faltou pagar\s*R\$\s630\s*Saldo final\s*R\$\s12,50\s*Computadores\s*1/);
  await expect(jogo.locator('#menu')).toBeHidden();
  await expect(jogo.locator('.central, .cartao').filter({ visible: true })).toHaveCount(0);
  expect(await jogo.evaluate(() => document.activeElement!.textContent)).toBe('Falência');
  await expect(jogo.locator('.camera')).toHaveAttribute('inert');
  for (const tecla of ['Escape', 'm', 'l', 'e', 'h', 'b', 'Enter']) await teclar(jogo, tecla);
  await semProtecao(jogo);
  await jogo.mouse.click(5, 5);
  await jogo.mouse.click(5, 5, { button: 'right' });
  const parado = [await estado(jogo), await tempo(jogo)];
  expect(parado[1]).toBe(15 * SEMANA);
  await tempoDeJogo(jogo, 200);
  expect([await estado(jogo), await tempo(jogo)]).toEqual(parado);
  await expect(janela).toBeVisible();
  await expect(jogo.locator('#menu, #controles, .vitrine, .debito').filter({ visible: true })).toHaveCount(0);

  await semProtecao(jogo);
  const p = await centro(jogo, 'Nova partida');
  await seguidos(jogo, hasTouch, p, p, p);
  await expect(janela).toBeHidden();
  await expect(jogo.locator('[inert]')).toHaveCount(0);
  await expect(jogo.locator('.cartao')).toContainText('único empréstimo');
  await expect(jogo.locator('.dica')).toBeVisible();
  await expect(jogo.locator('.dica-loja')).toBeHidden();
  await expect(botao(jogo, 'Menu')).toBeVisible();
  await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 1');
  await expect(jogo.locator('.dinheiro')).toHaveText(/R\$\s1\.000/);
  await tempoDeJogo(jogo, 300);
  const agora = await jogo.evaluate(() => {
    const { tempo: _, trabalhos, ...resto } = window.__jogo.cena.partida;
    return { resto: JSON.stringify(resto), trabalhos };
  });
  expect(agora.resto).toBe(inicio.resto); // inclusive o lugar do personagem: a tecla D de antes não vale
  expect(agora.trabalhos.semente).not.toBe(inicio.trabalhos.semente); // outro sorteio
  expect(agora.trabalhos).toMatchObject({ atual: null, ofertas: [{ id: 1 }, { id: 2 }] });
  expect((await estado(jogo)).vista).toEqual(vista);
  expect(await tempo(jogo)).toBeLessThan(10_000);
  expect(await jogo.evaluate(() => document.body.dataset.pagina)).toBe('a mesma');
  await jogo.keyboard.up('KeyD');
  // Cada tecla é ouvida uma vez só, pela partida nova.
  await teclar(jogo, 'e');
  expect((await situacao(jogo)).tela).toBe('resumo');
  await teclar(jogo, 'Escape');
  await teclar(jogo, 'm');
  await expect(jogo.locator('#menu')).toBeVisible();
});

const TAMANHOS: [largura: number, altura: number, projeto: string][] = [
  [320, 568, 'celular'], [568, 320, 'celular'], [390, 844, 'celular'], [844, 390, 'celular'],
  [768, 1024, 'celular'], [1366, 650, 'computador'], [1280, 720, 'computador'],
];
for (const [width, height, projeto] of TAMANHOS) test(`em ${width} x ${height}, menu, avisos e janelas cabem na tela, sem cortes`, async ({ jogo }, info) => {
  test.skip(info.project.name !== projeto);
  const problemas: string[] = [];
  const conferir = async (nome: string) => {
    problemas.push(...await jogo.evaluate(async (nome) => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      const erros: string[] = [];
      const visiveis = (seletor: string) => [...document.querySelectorAll<HTMLElement>(seletor)]
        .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible');
      const janela = visiveis('.quadro');
      const fixos = '.dinheiro, .semana, .abrir-menu, .construir, .camera, .canto, .joystick, .parar';
      const soltos = visiveis('#menu').length ? '.dinheiro, .semana, .abrir-menu, #menu' : `${fixos}, .cartao, .recado`;
      const caixas = (janela.length ? janela : visiveis(soltos)).map((e) => ({ e: e.className || e.id, r: e.getBoundingClientRect() }));
      for (const [i, { e, r }] of caixas.entries()) {
        if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) erros.push(`${nome}: ${e} fora da tela`);
        for (const { e: o, r: s } of caixas.slice(i + 1)) {
          if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top) erros.push(`${nome}: ${e} sobre ${o}`);
        }
      }
      for (const e of visiveis('.quadro :is(button, h2, h3, p, dt, dd), .cartao :is(button, p, h2), #menu button, .semana strong, .dinheiro strong, .dica-loja')) {
        const trecho = document.createRange();
        trecho.selectNodeContents(e);
        const t = trecho.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        if (t.left < r.left - 0.5 || t.right > r.right + 0.5) erros.push(`${nome}: "${e.textContent!.trim()}" cortado`);
      }
      // Nada da janela precisa de rolagem, e cada parte fica dentro do painel.
      for (const e of visiveis('.quadro .rola, #menu')) {
        if (e.scrollHeight > e.clientHeight + 1) erros.push(`${nome}: ${e.className || e.id} rola`);
      }
      for (const e of visiveis('.quadro button, .quadro .linha')) {
        if (e.getBoundingClientRect().bottom > janela[0]!.getBoundingClientRect().bottom) erros.push(`${nome}: ${e.textContent} fora do painel`);
      }
      return erros;
    }, nome));
  };
  // O texto só para leitor de tela é cortado de propósito.
  await jogo.addStyleTag({ content: '.oculto { display: none }' });
  await jogo.setViewportSize({ width, height });
  await expect.poll(() => jogo.evaluate(() => window.__jogo.cena.scale.displaySize.width)).toBeCloseTo(width, 0);

  await conferir('começo');
  await jogo.evaluate(() => document.querySelector('.dica')!.classList.add('sumir', 'na-hora'));
  await expect(jogo.locator('.dica-loja')).toBeVisible();
  await conferir('segunda dica');
  await teclar(jogo, 'm');
  await conferir('menu vazio');
  await abrirDivida(jogo);
  await conferir('resumo sem computador');
  await acionar(jogo, 'Pagar parte');
  await conferir('valor');
  await campo(jogo).fill('700,01');
  await conferir('valor recusado');

  const MILHOES = { dinheiro: 12_345_678_90 };
  await preparar(jogo, KIT, { ...MILHOES, tempo: fimDa(12), ...devendo(1000_00, 50_00) });
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toBeVisible();
  await conferir('multa');
  await teclar(jogo, 'm');
  await conferir('menu com aviso');
  await abrirDivida(jogo);
  await conferir('resumo com multa');
  await acionar(jogo, 'Quitar tudo');
  await conferir('quitar');
  await acionar(jogo, 'Confirmar');
  await conferir('quitada');
  await preparar(jogo, KIT, { ...MILHOES, tempo: 103.5 * SEMANA });
  await teclar(jogo, 'b');
  await expect(jogo.locator('.semana')).toHaveClass(/pausada/);
  await conferir('semana 104 em pausa');

  // O vencimento, com os números maiores e com os textos mais longos.
  await teclar(jogo, 'b');
  const GRANDE = [1_234_567_89, 0, 58_788_95] as const;
  await preparar(jogo, KIT, { ...MILHOES, tempo: fimDa(14), ...devendo(...GRANDE) });
  await passar(jogo, 2600);
  await conferir('pergunta');
  await acionar(jogo, 'Agora não');
  await conferir('consequência');
  for (const [semana, automatico, dinheiro, kits] of [
    [12, true, 1, KIT], [12, false, 300_00, []], [15, true, 1_200_000_00, KIT],
  ] as const) {
    await preparar(jogo, [...kits], { dinheiro, tempo: fimDa(semana - 1), ...devendo(...GRANDE, automatico) });
    await passar(jogo, 2600);
    await conferir(`consequência com motivo, ${semana}, ${dinheiro}`);
  }
  await acionar(jogo, /^Ir pagar/);
  await conferir('resumo da última semana, com o automático');
  await preparar(jogo, KIT, { ...MILHOES, tempo: fimDa(15), ...devendo(...GRANDE) });
  await expect(jogo.locator('.debito')).toBeVisible();
  await conferir('última chance');
  await acionar(jogo, 'Pagar agora');
  await conferir('confirmando na última chance');
  await acionar(jogo, 'Cancelar');
  const lugar = (nome: string) => jogo.getByRole('button', { name: nome, exact: true }).boundingBox();
  const naoPagar = (await lugar('Não pagar'))!;
  await acionar(jogo, 'Não pagar');
  await conferir('encerrando');
  const outro = (await lugar('Encerrar partida'))!;
  if (outro.x < naoPagar.x + naoPagar.width && outro.y < naoPagar.y + naoPagar.height) problemas.push('Encerrar partida sobre Não pagar');
  await preparar(jogo, KIT, { ultimaChance: null, ...MILHOES, tempo: fimDa(12), ...devendo(...GRANDE, true) });
  await expect(jogo.locator('.debito')).toBeVisible();
  await conferir('quitada pelo automático');
  await preparar(jogo, KIT, { ...MILHOES, tempo: fimDa(11), ...devendo(...GRANDE, true) });
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toBeVisible();
  await conferir('automático ligado');

  // O cartão mais longo, com o personagem a caminho, e a falência com o texto mais longo.
  await preparar(jogo, [], { dinheiro: 1_234_600_00, tempo: fimDa(12), ...devendo(1_234_567_89, 0, 0, true) });
  await passar(jogo, 2600);
  await expect(jogo.locator('.cartao')).toBeVisible();
  await jogo.evaluate(() => {
    const { andar } = window.__jogo.cena;
    andar.modo.escolherPonto({ x: 400, y: 200 });
    document.querySelector<HTMLElement>('.parar')!.hidden = false;
  });
  await conferir('multa que o automático não evitou');
  // Com o cartão na tela, a HUD ao lado do lugar escolhido não cobre o resto e continua acionável, por cima dele se preciso.
  problemas.push(...await jogo.evaluate(async () => {
    document.querySelector<HTMLElement>('.parar')!.hidden = true;
    const { camera, andar } = window.__jogo.cena;
    const erros: string[] = [];
    window.__jogo.desproteger();
    for (const [x, y] of [[80, 20], [40, 40], [256, 180], [480, 40], [256, 240], [60, 290], [470, 290]] as const) {
      andar.interromper(); // para não parecer o segundo toque de um duplo
      const p = camera.paraTela({ x, y, largura: 0, altura: 0 });
      camera.gestos.aoTocar!(p, { comeco: performance.now(), fim: performance.now(), comMouse: false });
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      const hud = document.querySelector('.contextual')!;
      const r = hud.getBoundingClientRect();
      const lugar = `HUD em ${x}, ${y}`;
      if (r.width === 0) erros.push(`${lugar} não abriu`);
      for (const o of document.querySelectorAll('.dinheiro, .semana, .abrir-menu, .construir, .camera, .joystick')) {
        const s = o.getBoundingClientRect();
        if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top) erros.push(`${lugar} sobre ${o.className}`);
      }
      // No computador há lugar de sobra, menos logo abaixo do cartão.
      const c = document.querySelector('.cartao')!.getBoundingClientRect();
      if (innerWidth > 1200 && x !== 256 && r.left < c.right && r.right > c.left && r.top < c.bottom) erros.push(`${lugar} sobre o cartão`);
      for (const b of hud.querySelectorAll('button')) {
        const q = b.getBoundingClientRect();
        if (document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest('button') !== b) erros.push(`${lugar}: ${b.textContent} encoberto`);
      }
    }
    return erros;
  }));
  await preparar(jogo, KIT, { dinheiro: 12_50, tempo: fimDa(15), ...devendo(1047_50, 417_50, 47_50, true) });
  await expect(jogo.locator('.falencia')).toBeVisible();
  await conferir('falência');
  expect(problemas).toEqual([]);
});

test.describe('teclado', () => {
  test.skip(({ hasTouch }) => hasTouch);

  test('do menu à quitação só com o teclado, com o foco preso e visível', async ({ jogo }) => {
    const foco = () => jogo.evaluate(() => {
      const e = document.activeElement!;
      return (e.getAttribute('aria-label') ?? e.textContent!).replace(/\s+/g, ' ').trim();
    });
    const anel = () => jogo.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle);
    const tabs = async (...nomes: (string | RegExp)[]) => {
      for (const nome of nomes) {
        await jogo.keyboard.press('Tab');
        expect(await foco()).toMatch(nome);
        expect(await anel(), String(nome)).toBe('solid');
      }
    };
    await preparar(jogo, KIT, { tempo: 1 });
    await tabs(/^Menu$/);
    await teclar(jogo, 'Enter');
    await tabs(/^Loja/, /^Empréstimos e dívidas Vence na semana 12/, /^Controles/);
    await jogo.keyboard.press('Shift+Tab');
    await teclar(jogo, 'Enter');
    expect(await foco()).toBe('Empréstimos e dívidas');
    await tabs(/^Fechar empréstimos/, /^Pagamento automático/, /^Pagar parte$/, /^Quitar tudo$/, /^Fechar empréstimos/);
    await jogo.keyboard.press('Shift+Tab');
    expect(await foco()).toBe('Quitar tudo');
    await jogo.keyboard.press('Shift+Tab');

    await teclar(jogo, 'Enter', 2);
    expect(await foco()).toBe('Quanto pagar, em reais');
    await jogo.keyboard.type('elm250,5'); // letras de atalho são do campo
    await expect(campo(jogo)).toHaveValue('elm250,5');
    await campo(jogo).fill('250,5');
    await jogo.keyboard.press('Tab');
    await teclar(jogo, 'e'); // nem fora do campo, nesta tela
    expect((await situacao(jogo)).tela).toBe('valor');
    await jogo.keyboard.press('Shift+Tab');
    await jogo.keyboard.press('ArrowLeft');
    await teclar(jogo, 'Enter', 3);
    expect(await situacao(jogo)).toMatchObject({ tela: 'confirmando', pago: 0 });
    expect(await foco()).toBe('Confirmar');
    await teclar(jogo, 'Escape');
    expect(await foco()).toBe('Quanto pagar, em reais');
    await teclar(jogo, 'Enter');
    await teclar(jogo, 'Enter', 3);
    expect(await situacao(jogo)).toMatchObject({ tela: 'resumo', dinheiro: 749_50, pago: 250_50 });
    expect(await foco()).toBe('Empréstimos e dívidas');
    await teclar(jogo, 'e');
    expect(await foco()).toBe('Menu');

    // Controles devolve o foco ao botão Menu, e o cartão entra na volta do Tab.
    await teclar(jogo, 'h');
    await tabs(/^Fechar os controles/);
    await teclar(jogo, 'Escape');
    expect(await foco()).toBe('Menu');
    await jogo.evaluate((t) => Object.assign(window.__jogo.cena.partida, { tempo: t, dinheiro: 2000_00 }), fimDa(12));
    await expect(jogo.locator('.semana .oculto')).toHaveText('Semana 13');
    await passar(jogo, 2600);
    await expect(jogo.locator('.cartao')).toBeVisible();
    await tabs(/^Ver a dívida$/, /^Fechar aviso$/, /^Construir$/);
    await jogo.keyboard.press('Shift+Tab');
    await jogo.keyboard.press('Shift+Tab');
    await teclar(jogo, 'Enter');
    await tabs(/^Fechar empréstimos/, /^Pagamento automático/, /^Pagar parte$/, /^Quitar tudo$/);
    await teclar(jogo, 'Enter');
    await teclar(jogo, 'Enter', 3);
    expect(await situacao(jogo)).toMatchObject({ tela: 'quitado', pago: 1037_48 });
    expect(await foco()).toBe('Continuar jogando');
    await teclar(jogo, 'Enter');
    expect((await situacao(jogo)).tela).toBe('fechada');
  });

  test('o Enter que acabou de sair da confirmação não volta a ela pelo campo, nem segurado', async ({ jogo }) => {
    const tela = async () => (await situacao(jogo)).tela;
    await preparar(jogo, KIT, { tempo: 1 });
    await abrirDivida(jogo);
    await acionar(jogo, 'Pagar parte');
    await campo(jogo).fill('300');
    await teclar(jogo, 'Enter');
    await semQuadros(jogo, async () => {
      await semProtecao(jogo);
      await jogo.keyboard.press('Escape');
      await jogo.keyboard.press('Enter'); // dentro da proteção
    });
    expect(await tela()).toBe('valor');
    await semProtecao(jogo);
    await jogo.keyboard.down('Enter');
    expect(await tela()).toBe('confirmando');
    await semProtecao(jogo);
    await jogo.keyboard.down('Enter'); // a tecla continua presa
    expect(await situacao(jogo)).toMatchObject({ tela: 'confirmando', pago: 0 });
    await teclar(jogo, 'Escape');
    await semProtecao(jogo);
    await jogo.keyboard.down('Enter');
    expect(await tela()).toBe('valor');
    await jogo.keyboard.up('Enter');
  });

  test('clicar fora ou com o botão direito volta um nível, e fecha o menu sem cancelar o destino', async ({ jogo }) => {
    await preparar(jogo, KIT, { tempo: 1 });
    for (const button of ['left', 'right'] as const) {
      const fora = async () => {
        await semProtecao(jogo);
        await jogo.mouse.click(20, 300, { button });
        return (await situacao(jogo)).tela;
      };
      await abrirDivida(jogo);
      await acionar(jogo, 'Pagar parte');
      await jogo.keyboard.type('20');
      await teclar(jogo, 'Enter');
      expect([await fora(), await fora(), await fora()]).toEqual(['valor', 'resumo', 'fechada']);
    }
    const p = await noPiso(jogo);
    await semProtecao(jogo);
    await jogo.mouse.click(p.x, p.y);
    await teclar(jogo, 'm');
    await jogo.mouse.click(p.x, p.y + 20, { button: 'right' });
    await expect(jogo.locator('#menu')).toBeHidden();
    expect(await andar(jogo)).toBe('destino');
  });
});

test('o direcional fecha o menu e anda no mesmo gesto', async ({ jogo, hasTouch }) => {
  test.skip(!hasTouch);
  await preparar(jogo, KIT, { tempo: 1 });
  await acionar(jogo, 'Menu');
  const b = (await jogo.locator('.joystick').boundingBox())!;
  const dedo = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 };
  const { x } = await estado(jogo);
  const toque = await dedos(jogo);
  await toque('touchStart', [dedo]);
  await toque('touchMove', [{ ...dedo, x: dedo.x + 40 }]);
  await expect(jogo.locator('#menu')).toBeHidden();
  await expect.poll(async () => (await estado(jogo)).x).toBeGreaterThan(x + 5);
  await toque('touchEnd', []);
  // Com dois dedos na garagem, nenhum dos dois vale como toque no chão.
  await acionar(jogo, 'Menu');
  await semQuadros(jogo, async () => {
    const [p, q] = [await noPiso(jogo), await noPiso(jogo, 300, 200)];
    await toque('touchStart', [{ ...p, id: 1 }]);
    await toque('touchStart', [{ ...p, id: 1 }, { ...q, id: 2 }]);
    await toque('touchEnd', []);
  });
  await expect(jogo.locator('#menu')).toBeHidden();
  await tempoDeJogo(jogo, 50);
  expect(await andar(jogo)).toBe('livre');
});
