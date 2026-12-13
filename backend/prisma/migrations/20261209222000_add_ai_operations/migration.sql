CREATE TABLE "AiFeedback" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "messageId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "rating" VARCHAR(8) NOT NULL,
    "comment" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiFeedback_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AiFeedback_rating_check" CHECK ("rating" IN ('UP', 'DOWN'))
);

CREATE TABLE "AiActivityLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "messageId" UUID,
    "action" VARCHAR(40) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiFeedback_messageId_key"
    ON "AiFeedback"("messageId");

CREATE INDEX "AiFeedback_userId_createdAt_idx"
    ON "AiFeedback"("userId", "createdAt");

CREATE INDEX "AiActivityLog_userId_createdAt_idx"
    ON "AiActivityLog"("userId", "createdAt");

CREATE INDEX "AiActivityLog_conversationId_createdAt_idx"
    ON "AiActivityLog"("conversationId", "createdAt");

CREATE INDEX "AiActivityLog_action_createdAt_idx"
    ON "AiActivityLog"("action", "createdAt");

ALTER TABLE "AiFeedback"
    ADD CONSTRAINT "AiFeedback_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "AiMessage"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiFeedback"
    ADD CONSTRAINT "AiFeedback_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiActivityLog"
    ADD CONSTRAINT "AiActivityLog_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiActivityLog"
    ADD CONSTRAINT "AiActivityLog_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiActivityLog"
    ADD CONSTRAINT "AiActivityLog_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "AiMessage"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
