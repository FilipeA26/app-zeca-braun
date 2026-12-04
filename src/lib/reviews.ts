import { supabase } from './supabase';

export const reviewTags = ['Corte', 'Pontualidade', 'Atendimento', 'Ambiente', 'Preço'] as const;
export type Review = {
  id: string;
  customer_name: string;
  stars: number;
  tags: string[];
  comment: string | null;
  created_at: string;
};

export async function businessReviews(businessId: string) {
  const [list, summary] = await Promise.all([
    supabase.from('reviews').select('id,customer_name,stars,tags,comment,created_at')
      .eq('business_id', businessId).order('created_at', { ascending: false }).order('id'),
    supabase.from('business_ratings').select('rating,reviews').eq('business_id', businessId).maybeSingle(),
  ]);
  if (list.error || summary.error) throw new Error('REVIEWS_UNAVAILABLE');
  return {
    list: (list.data ?? []) as Review[],
    summary: summary.data ? { rating: Number(summary.data.rating), count: Number(summary.data.reviews) } : null,
  };
}

export async function reviewedAppointments(customerId: string) {
  const { data, error } = await supabase.from('reviews').select('appointment_id').eq('customer_id', customerId);
  if (error) throw error;
  return new Set((data ?? []).map(row => row.appointment_id as string));
}

export async function reviewAppointment(appointment: string, stars: number, tags: string[], comment: string) {
  const { data, error } = await supabase.rpc('review', {
    p_appointment: appointment, p_stars: stars, p_tags: tags, p_comment: comment.trim() || null,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export function reviewError(cause: unknown) {
  const message = cause instanceof Error ? cause.message : '';
  const errors = {
    LOGIN_REQUIRED: 'Entre na sua conta para avaliar.',
    NOT_YOUR_APPOINTMENT: 'Este atendimento não pertence à sua conta.',
    NOT_FINISHED: 'Você pode avaliar após o fim do atendimento confirmado.',
    INVALID_STARS: 'Escolha uma nota de 1 a 5 estrelas.',
    ALREADY_REVIEWED: 'Este atendimento já foi avaliado.',
  };
  return Object.entries(errors).find(([code]) => message.includes(code))?.[1]
    ?? 'Não foi possível enviar a avaliação. Tente novamente.';
}
