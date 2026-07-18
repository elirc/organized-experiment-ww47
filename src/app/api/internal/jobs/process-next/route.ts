import { jsonSuccess } from "@/lib/http/api-response";
import { withRouteGuard } from "@/lib/http/route-guards";
import { processNextQueuedAggregationJob } from "@/services/aggregation-job-service";

export const POST = withRouteGuard(
  { permission: "manage_jobs" },
  async ({ session }) => {
    const processedJob = await processNextQueuedAggregationJob({
      actorUserId: session.userId,
    });

    return jsonSuccess({
      processedJob,
    });
  },
);
