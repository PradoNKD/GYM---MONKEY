// Enums do banco (supabase/migrations/20261203150000_schema_inicial.sql), no
// mesmo formato que o @prisma/client gerava: um objeto com os valores e um tipo
// com o mesmo nome. Assim as regras puras vieram do backend Nest trocando so o
// import -- `WeekStatus.CUMPRIDA` e `status: WeekStatus` continuam valendo.
//
// Se um enum mudar numa migration, muda aqui tambem.

export const Role = { USER: 'USER', SUPERVISOR: 'SUPERVISOR' } as const;
export type Role = (typeof Role)[keyof typeof Role];

export const SessionStatus = {
  OPEN: 'OPEN',
  COMPLETED: 'COMPLETED',
  SHORT: 'SHORT',
  AUTO_CLOSED: 'AUTO_CLOSED',
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

export const SessionSource = {
  APP: 'APP',
  BACKFILL: 'BACKFILL',
  SYSTEM: 'SYSTEM',
  CORRECTION: 'CORRECTION',
} as const;
export type SessionSource = (typeof SessionSource)[keyof typeof SessionSource];

/** Tipo de serie (Fase 1). Aquecimento fica fora de volume, progressao e recorde. */
export const SetKind = {
  AQUECIMENTO: 'AQUECIMENTO',
  NORMAL: 'NORMAL',
  DROP: 'DROP',
  FALHA: 'FALHA',
} as const;
export type SetKind = (typeof SetKind)[keyof typeof SetKind];

export const WorkoutType = {
  PEITO: 'PEITO',
  COSTAS: 'COSTAS',
  PERNAS: 'PERNAS',
  OMBROS: 'OMBROS',
  BRACOS: 'BRACOS',
  ABDOMEN: 'ABDOMEN',
  CARDIO: 'CARDIO',
  CORPO_INTEIRO: 'CORPO_INTEIRO',
  OUTRO: 'OUTRO',
} as const;
export type WorkoutType = (typeof WorkoutType)[keyof typeof WorkoutType];

// CONGELADA e legado: so aparece em semanas fechadas antes de 03/12.
export const WeekStatus = {
  CUMPRIDA: 'CUMPRIDA',
  CONGELADA: 'CONGELADA',
  PERDIDA: 'PERDIDA',
} as const;
export type WeekStatus = (typeof WeekStatus)[keyof typeof WeekStatus];

export const AchievementKind = { MARCO: 'MARCO', RECORDE: 'RECORDE' } as const;
export type AchievementKind = (typeof AchievementKind)[keyof typeof AchievementKind];

// Legado: so a tabela "TimeEntry" usa.
export const TimeEntryType = { CHECK_IN: 'CHECK_IN', CHECK_OUT: 'CHECK_OUT' } as const;
export type TimeEntryType = (typeof TimeEntryType)[keyof typeof TimeEntryType];
