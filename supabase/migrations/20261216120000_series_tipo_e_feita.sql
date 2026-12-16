-- Fase 1, PR 1: tipo de serie e serie feita
-- (docs/decisoes/2026-12-16-plano-da-fase-1.md).
--
-- Puramente aditiva: nenhuma linha muda de sentido.
--
-- "kind": aquecimento, normal, drop ou falha. Aquecimento fica fora de volume,
-- progressao e recorde. O historico nao separava aquecimento, entao tudo o que
-- ja existe nasce NORMAL.
--
-- "done": o check da serie. So serie feita conta. Antes nao havia como guardar
-- serie planejada (toda serie salva tinha sido feita), entao o padrao e true --
-- e e o que mantem a tela antiga, que nao manda o campo, funcionando como
-- antes. Serie sem check so existe com o treino aberto: ao finalizar, ela e
-- descartada.

create type "SetKind" as enum ('AQUECIMENTO', 'NORMAL', 'DROP', 'FALHA');

alter table public."ExerciseSet"
  add column "kind" "SetKind" not null default 'NORMAL',
  add column "done" boolean   not null default true;
