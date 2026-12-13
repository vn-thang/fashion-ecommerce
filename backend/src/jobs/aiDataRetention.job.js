const cron = require('node-cron');
const aiRepository = require('../modules/ai/ai.repository');

const DEFAULT_RETENTION_DAYS = 120;

const startAiDataRetentionJob = (
  { repository = aiRepository, env = process.env } = {}
) => {
  const retentionDays = Math.max(
    1,
    Number(env.AI_DATA_RETENTION_DAYS) ||
      DEFAULT_RETENTION_DAYS
  );

  cron.schedule('0 3 * * *', async () => {
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays);

    try {
      const result =
        await repository.deleteOldAiData(cutoff);
      console.log(
        `[AI RETENTION JOB] Deleted ${result.count} conversation(s) older than ${retentionDays} day(s).`
      );
    } catch (error) {
      console.error(
        '[AI RETENTION JOB]',
        error.message
      );
    }
  });

  console.log(
    `[AI RETENTION JOB] Started (retention ${retentionDays} day(s), daily at 03:00).`
  );
};

module.exports = {
  startAiDataRetentionJob
};
