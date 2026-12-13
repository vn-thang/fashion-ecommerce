ALTER TABLE "AiConversation"
    ADD COLUMN "summary" TEXT,
    ADD COLUMN "summaryMessageCount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "AiMessage"
    ADD COLUMN "sources" JSONB;
