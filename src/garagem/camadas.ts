/**
 * Ordem de desenho do que fica sempre no fundo. O que está em pé no piso usa
 * como profundidade o Y da sua base, então quem está mais à frente cobre o resto.
 */
export const CAMADA = { exterior: -3, garagem: -2, sombra: -1, marcas: -0.5 };
