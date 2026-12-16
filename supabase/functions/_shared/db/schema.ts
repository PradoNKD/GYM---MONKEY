// Schema do Drizzle, espelho de supabase/migrations/20261203150000_schema_inicial.sql.
//
// A migration e a fonte da verdade: o banco e criado por ela, nunca por este
// arquivo (nao ha drizzle-kit push). Este arquivo so descreve as tabelas para
// as consultas terem tipo. Mudou uma migration, muda aqui -- o teste
// `schema.test.ts` compara os dois contra o Postgres local e acusa a diferenca.
//
// Indices, gatilhos e RLS ficam so na migration: o Drizzle nao precisa deles
// para consultar.

import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

// Instante em UTC com milissegundos, lido e escrito como Date.
const instante = (nome: string) => timestamp(nome, { withTimezone: true, precision: 3, mode: 'date' });

export const role = pgEnum('Role', ['USER', 'SUPERVISOR']);
export const timeEntryType = pgEnum('TimeEntryType', ['CHECK_IN', 'CHECK_OUT']);
export const sessionStatus = pgEnum('SessionStatus', ['OPEN', 'COMPLETED', 'SHORT', 'AUTO_CLOSED']);
export const workoutType = pgEnum('WorkoutType', [
  'PEITO',
  'COSTAS',
  'PERNAS',
  'OMBROS',
  'BRACOS',
  'ABDOMEN',
  'CARDIO',
  'CORPO_INTEIRO',
  'OUTRO',
]);
export const sessionSource = pgEnum('SessionSource', ['APP', 'BACKFILL', 'SYSTEM', 'CORRECTION']);
export const weekStatus = pgEnum('WeekStatus', ['CUMPRIDA', 'CONGELADA', 'PERDIDA']);
export const achievementKind = pgEnum('AchievementKind', ['MARCO', 'RECORDE']);
export const setKind = pgEnum('SetKind', ['AQUECIMENTO', 'NORMAL', 'DROP', 'FALHA']);

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  role: role('role').notNull().default('USER'),
  active: boolean('active').notNull().default(false),
  createdAt: instante('createdAt').notNull().defaultNow(),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),
});

export const timeEntry = pgTable('TimeEntry', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: timeEntryType('type').notNull(),
  timestamp: instante('timestamp').notNull().defaultNow(),
  userId: uuid('userId').notNull().references(() => profiles.id),
});

export const group = pgTable('Group', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  createdAt: instante('createdAt').notNull().defaultNow(),
});

export const membership = pgTable('Membership', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId').notNull().references(() => profiles.id),
  groupId: uuid('groupId').notNull().references(() => group.id),
  createdAt: instante('createdAt').notNull().defaultNow(),
});

export const workoutSession = pgTable('WorkoutSession', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId').notNull().references(() => profiles.id),
  groupId: uuid('groupId').references(() => group.id),
  startedAt: instante('startedAt').notNull(),
  endedAt: instante('endedAt'),
  durationMin: integer('durationMin'),
  status: sessionStatus('status').notNull().default('OPEN'),
  source: sessionSource('source').notNull().default('APP'),
  dayKey: text('dayKey').notNull(),
  workoutTypes: workoutType('workoutTypes').array(),
  effort: integer('effort'),
  note: text('note'),
  createdAt: instante('createdAt').notNull().defaultNow(),
  // Preenchido pelo gatilho do banco; o default so cobre o insert.
  updatedAt: instante('updatedAt').notNull().defaultNow(),
});

export const sessionCorrection = pgTable('SessionCorrection', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('sessionId').notNull().references(() => workoutSession.id),
  authorId: uuid('authorId').references(() => profiles.id),
  reason: text('reason').notNull(),
  createdAt: instante('createdAt').notNull().defaultNow(),
  startedAtBefore: instante('startedAtBefore'),
  startedAtAfter: instante('startedAtAfter'),
  endedAtBefore: instante('endedAtBefore'),
  endedAtAfter: instante('endedAtAfter'),
  statusBefore: sessionStatus('statusBefore'),
  statusAfter: sessionStatus('statusAfter'),
});

export const weeklyGoal = pgTable('WeeklyGoal', {
  userId: uuid('userId').primaryKey().references(() => profiles.id),
  meta: integer('meta').notNull().default(3),
  metaPendente: integer('metaPendente'),
  metaValidaDe: text('metaValidaDe'),
  createdAt: instante('createdAt').notNull().defaultNow(),
  updatedAt: instante('updatedAt').notNull().defaultNow(),
});

export const weeklyResult = pgTable('WeeklyResult', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId').notNull().references(() => profiles.id),
  semanaInicio: text('semanaInicio').notNull(),
  semanaFim: text('semanaFim').notNull(),
  meta: integer('meta').notNull(),
  treinos: integer('treinos').notNull(),
  status: weekStatus('status').notNull(),
  streakAntes: integer('streakAntes').notNull(),
  streakDepois: integer('streakDepois').notNull(),
  // Legado (congelamento e reparo): lidas, nunca mais escritas.
  reparo: boolean('reparo').notNull().default(false),
  congelamentoUsado: boolean('congelamentoUsado').notNull().default(false),
  tokensDepois: integer('tokensDepois'),
  streakSalva: integer('streakSalva'),
  cumpridasSeguidas: integer('cumpridasSeguidas').notNull().default(0),
  ultimoReparoEm: text('ultimoReparoEm'),
  createdAt: instante('createdAt').notNull().defaultNow(),
});

export const achievement = pgTable('Achievement', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId').notNull().references(() => profiles.id),
  code: text('code').notNull(),
  kind: achievementKind('kind').notNull(),
  value: integer('value'),
  unlockedAt: instante('unlockedAt').notNull().defaultNow(),
  seenAt: instante('seenAt'),
});

export const exercise = pgTable('Exercise', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('userId').notNull().references(() => profiles.id),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
  createdAt: instante('createdAt').notNull().defaultNow(),
});

export const exerciseSet = pgTable('ExerciseSet', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('sessionId').notNull().references(() => workoutSession.id),
  exerciseId: uuid('exerciseId').notNull().references(() => exercise.id),
  position: integer('position').notNull(),
  reps: integer('reps').notNull(),
  weightG: integer('weightG'),
  kind: setKind('kind').notNull().default('NORMAL'),
  done: boolean('done').notNull().default(true),
  createdAt: instante('createdAt').notNull().defaultNow(),
});
