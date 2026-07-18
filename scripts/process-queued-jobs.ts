import { prisma } from "../src/lib/prisma/client";
import { processNextQueuedAggregationJob } from "../src/services/aggregation-job-service";

async function main() {
  const processedJob = await processNextQueuedAggregationJob({
    actorUserId: null,
  });

  if (!processedJob) {
    console.log("No queued aggregation jobs found.");
    return;
  }

  console.log(
    `Processed job ${processedJob.id} for ${processedJob.targetDate.toISOString()} with status ${processedJob.status}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
