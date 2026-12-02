import type { PaymentMethod, Unit } from '../lib/types';
import { CENTRO_HOURS, DEFAULT_HOURS } from './hours';

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credito: 'Cartão de crédito',
  debito: 'Débito',
  dinheiro: 'Dinheiro',
};

export const UNITS: Unit[] = [
  // Centro — agenda.strivaapp.com/unidade-2 (página da barbearia na Striva), lida em 02/12/2026.
  // Sem coordenada lida em fonte: o mapa abre pela busca do endereço.
  {
    id: 'centro',
    name: 'Centro',
    address: 'Rua Doutor Manoel Esteves, 82',
    district: 'Centro',
    city: 'Teófilo Otoni - MG',
    cep: '39800-090',
    phone: '5533999315092',
    hours: CENTRO_HOURS,
    photo: 'corte-1.jpg',
    rating: { value: 5, count: 5, source: 'Striva', checkedAt: '2026-12-02' },
    payments: ['pix', 'credito', 'debito', 'dinheiro'],
  },
  // Cidade Alta — Google Maps, lido em 28/10/2026.
  {
    id: 'cidade-alta',
    name: 'Cidade Alta',
    address: 'R. Marcelo Guedes, 93 - Lj A',
    district: 'Cidade Alta',
    city: 'Teófilo Otoni - MG',
    cep: '39800-109',
    lat: -17.8610144,
    lng: -41.5130459,
    phone: '5533999315092',
    hours: DEFAULT_HOURS,
    photo: 'interior-1.jpg',
    rating: { value: 5, count: 145, source: 'Google Maps', checkedAt: '2026-10-28' },
  },
];
