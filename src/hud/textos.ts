import { CATALOGO, type Objeto } from '../regras/construcao';

export const nomeDe = (o: Objeto): string => CATALOGO[o.tipo].nome;
