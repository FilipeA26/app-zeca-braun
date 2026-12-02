import type { WeekHours } from '../lib/types';

// Cidade Alta — Google Maps, lido em 28/10/2026.
// O Filipe pediu 8h às 19h (seg–sex); sábado segue o Maps.
export const DEFAULT_HOURS: WeekHours = {
  0: null,
  1: { open: '08:00', close: '19:00' },
  2: { open: '08:00', close: '19:00' },
  3: { open: '08:00', close: '19:00' },
  4: { open: '08:00', close: '19:00' },
  5: { open: '08:00', close: '19:00' },
  6: { open: '08:00', close: '16:00' },
};

// Centro — página da própria barbearia na Striva (aba "Sobre"), lida em 02/12/2026.
// Domingo aberto 08:00–18:00 é o que a página diz; confirmar com a barbearia.
export const CENTRO_HOURS: WeekHours = {
  0: { open: '08:00', close: '18:00' },
  1: { open: '08:00', close: '20:00' },
  2: { open: '08:00', close: '20:00' },
  3: { open: '08:00', close: '20:00' },
  4: { open: '08:00', close: '20:00' },
  5: { open: '08:00', close: '20:00' },
  6: { open: '08:00', close: '16:00' },
};

export const SLOT_STEP_MIN = 30;
export const BOOKING_WINDOW_DAYS = 90; // Filipe: deixar escolher outras datas (tira de dias + calendário)
export const MIN_LEAD_MIN = 30;
export const TIMEZONE = 'America/Sao_Paulo';
