import { jsonSuccess } from "@/lib/http/api-response";
import { withRouteGuard } from "@/lib/http/route-guards";
import { enqueueAggregationJobSchema } from "@/lib/validation/job-schemas";
import {
  enqueueDailyAggregationJob,
  listQueuedAndHistoricalAggregationJobs,
} from "@/services/aggregation-job-service";

export const GET = withRouteGuard(
  { permission: "manage_jobs" },
  async () => {
    const jobs = await listQueuedAndHistoricalAggregationJobs();
    return jsonSuccess(jobs);
  },
);

export const POST = withRouteGuard(
  { permission: "manage_jobs" },
  async ({ request, session }) => {
    const payload = enqueueAggregationJobSchema.parse(await request.json());
    const job = await enqueueDailyAggregationJob({
      targetDate: payload.targetDate,
      actorUserId: session.userId,
    });

    return jsonSuccess(job, {
      status: 201,
    });
  },
);
