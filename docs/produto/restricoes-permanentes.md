---
title: Restrições permanentes
type: nota
tags: [produto, lgpd]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: As quatro restrições que valem para todas as versões — inatividade de terceiros, ponto eletrônico, LGPD (sem biometria nem dado clínico) e CREF.
---

# Restrições permanentes

Valem para todas as versões. **Não são preferência de estilo.** Fonte: seção
*Restrições permanentes do produto* do [PRÓXIMOS PASSOS](../PROXIMOS-PASSOS.md).

## 1. Nunca notificar terceiros sobre a inatividade de alguém

Qualquer placar mostra quem **fez**, jamais quem faltou. Em grupo fechado onde
todos se conhecem, o risco não é comparação abstrata — é vergonha.

**Ajustada em 2026-12-14** para o ranking do
[APEX](../decisoes/2026-12-14-apex-xp-niveis-e-ranking.md): quem treinou pouco
pode aparecer embaixo, mas **quem não treinou no mês não aparece** e **ninguém
aparece com o nome real** (só apelido escolhido pela pessoa, com opção de sair
do ranking).

No código: nada em [conquistas](../regras/conquistas.md) compara pessoas; o
[mapa do ano](../regras/mapa-do-ano.md) não pinta ausência de alerta.

## 2. Não somos registrador de ponto eletrônico

A Portaria MTP 671/2021 exige do REP-P registro do programa no INPI, arquivos
AFD e AEJ assinados, comprovante ao trabalhador, espelho mensal e retenção por
5 anos. Consequências práticas registradas:

- tirar "ponto", "jornada" e "hora extra" de todo texto visível — "ponto"
  no sentido de registro de ponto (bater ponto, ponto eletrônico); os pontos
  do ranking do [APEX](../decisoes/2026-12-14-apex-xp-niveis-e-ranking.md)
  não são isso;
- Termos de Uso vedando o uso para controle de jornada;
- o export da v1.2 se chamaria "Relatório de frequência de atividade física" —
  a v1.2 foi cancelada;
- antes de vender para RH, validar com advogado trabalhista.

O termo "registro de ponto" ainda sobrevive em alguns lugares (ver
[visão](visao.md), seção "Pendência de nome").

## 3. Zero biometria e zero dado clínico (LGPD art. 5º, II e art. 11)

Sem foto, peso corporal, medida, lesão ou bioimpedância. Se houvesse geofence,
gravar só `validado: true/false` e o id do local, descartando as coordenadas. O
supervisor vê frequência, nunca as anotações pessoais. Retenção declarada e
exclusão de conta que realmente apaga.

No código:

- `TimeEntry`, `WorkoutSession` e demais tabelas têm `onDelete: Cascade` a
  partir do usuário; `SessionCorrection.authorId` é anulável com `SET NULL`
  para a exclusão apagar sem destruir a trilha
  ([modelo de dados](../arquitetura/modelo-de-dados.md)).
- O esforço 1–5 da Fase A é **percepção de treino**, não medida clínica
  ([registro Fase A](../regras/registro-do-treino-fase-a.md)).
- O registro do treino (tipos, esforço, nota) é **só do dono**: o supervisor
  leva 403 nele e recebe a correção de horário sem ele
  ([decisão](../decisoes/2026-12-14-supervisor-sem-acesso-ao-registro.md)).
- A carga da Fase B é peso **levantado**, não corporal
  ([séries e cargas](../regras/series-e-cargas-fase-b.md)).
- O check-in com foto do GymRats ficou de fora
  ([gamificação solo e sem foto](../decisoes/2026-12-03-gamificacao-solo-sem-foto.md)).

Observação: **não existe hoje rota de exclusão de usuário** na API (só `GET` e
`PATCH` em `/users`). A exclusão em cascata está modelada, mas não exposta.

## 4. CREF (Lei 9.696/1998)

O usuário registrar e montar o **próprio** treino é livre; o supervisor
**prescrever** ficha para outra pessoa é atividade privativa de profissional
registrado. Por isso "supervisor monta o treino" ficou fora do roadmap, e as
rotinas da [Fase 1](fases.md) são montadas pela
própria pessoa.

## O que mudou em 2026-09-16

Com o app declarado [pessoal](../decisoes/2026-09-16-app-pessoal-nao-produto.md),
as restrições de CLT (2) e CREF (4) — escritas pensando em vender para RH —
encolhem para "nada clínico, nada invasivo". **A de LGPD (3) continua valendo
integralmente**: ela nunca foi sobre vender, e sim sobre não guardar o que não
se deve.

## Relacionadas

- [Visão](visao.md)
- [Armadilhas descartadas](armadilhas-descartadas.md)
