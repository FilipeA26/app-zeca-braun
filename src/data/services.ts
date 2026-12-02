import type { Barber, Plan, Service, ServiceCategory } from '../lib/types';

// Fontes:
//  [S] página da barbearia na Striva (unidade Centro), lida em 02/12/2026 — preço E duração reais;
//      "top" é o ranking "Top 1/2/3" que a própria página mostra.
//  [F] tabela de preços enviada pelo Filipe (nota do Maestri, 29/10/2026) — sem duração:
//      a duração desses itens é ESTIMATIVA do Orquestrador (marcada "est.").
export const SERVICES: Service[] = [
  // Cabelo
  { id: 'corte', name: 'Corte', durationMin: 40, price: 40, category: 'cabelo', top: 3 }, // [S]
  { id: 'corte-kids', name: 'Corte kids', durationMin: 60, price: 40, category: 'cabelo' }, // [S]
  { id: 'pezinho', name: 'Pezinho', durationMin: 15, price: 10, category: 'cabelo' }, // [S]
  // Barba
  { id: 'barba', name: 'Barba', durationMin: 40, price: 35, category: 'barba', top: 1 }, // [S]
  {
    id: 'barba-ozonio', name: 'Barba com vaporizador de ozônio', durationMin: 40, price: 40, category: 'barba',
    description: 'Barba feita com vapor quente de ozônio para abrir os poros.',
  }, // [S]
  {
    id: 'barboterapia', name: 'Barboterapia', durationMin: 60, price: 55, category: 'barba',
    description: 'Relaxamento com massageador para a barba, higienização, hidratação e cuidados para a pele.',
  }, // [S]
  { id: 'frisar-barba', name: 'Frisar barba', durationMin: 30, price: 35, category: 'barba' }, // [F] est.
  { id: 'sobrancelha', name: 'Sobrancelha', durationMin: 10, price: 10, category: 'barba' }, // [S]
  // Combos
  { id: 'corte-barba-sobrancelha', name: 'Corte, barba e sobrancelha', durationMin: 75, price: 80, category: 'combo', top: 2 }, // [S]
  { id: 'corte-barba', name: 'Corte e barba', durationMin: 60, price: 75, category: 'combo' }, // [S]
  { id: 'corte-pigmentacao', name: 'Corte e pigmentação', durationMin: 60, price: 70, category: 'combo' }, // [S]
  { id: 'corte-sobrancelha', name: 'Corte e sobrancelha', durationMin: 43, price: 50, category: 'combo' }, // [S] 43 min é o que a página diz
  // Química e cor
  { id: 'pigmentacao', name: 'Pigmentação', durationMin: 30, price: 30, category: 'quimica' }, // [S]
  { id: 'relaxamento', name: 'Relaxamento capilar', durationMin: 30, price: 40, category: 'quimica' }, // [S]
  { id: 'luzes-corte', name: 'Luzes com corte', durationMin: 120, price: 120, category: 'quimica' }, // [F] est.
  { id: 'nevou-corte', name: 'Nevou com corte', durationMin: 120, price: 150, category: 'quimica' }, // [F] est.
  { id: 'reflexo-corte', name: 'Reflexo com corte', durationMin: 120, price: 150, category: 'quimica' }, // [F] est.
  // Cuidados
  { id: 'hidratacao', name: 'Hidratação', durationMin: 30, price: 10, category: 'cuidados' }, // [F] est.
  { id: 'depilacao-nariz', name: 'Depilação de nariz', durationMin: 20, price: 20, category: 'cuidados', description: 'Com cera quente.' }, // [S]
];

export const SERVICE_CATEGORIES: { id: ServiceCategory; label: string }[] = [
  { id: 'cabelo', label: 'Cabelo' },
  { id: 'barba', label: 'Barba' },
  { id: 'combo', label: 'Combos' },
  { id: 'quimica', label: 'Química e cor' },
  { id: 'cuidados', label: 'Cuidados' },
];

// Equipe da unidade Centro, aba "Equipe" da Striva (02/12/2026). Cidade Alta: sem nomes ainda,
// o app mostra "Primeiro disponível" e conta uma cadeira.
export const BARBERS: Barber[] = [
  { id: 'zeca', name: 'Zeca', unitId: 'centro' },
  { id: 'pedro', name: 'Pedro', unitId: 'centro' },
];

// A Striva mostra "Corte quantas vezes quiser no mês" e "Em breve novos planos disponíveis":
// nenhum plano com preço publicado. Vazio até a barbearia definir.
export const PLANS: Plan[] = [];
