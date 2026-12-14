-- Fim do congelamento e do reparo (2026-12-03). Semanas fechadas daqui em
-- diante nao tem token nenhum: nulo = "nao se aplica", em vez de um numero
-- inventado. As linhas antigas mantem o valor que tinham.
-- AlterTable
ALTER TABLE "WeeklyResult" ALTER COLUMN "tokensDepois" DROP NOT NULL;
