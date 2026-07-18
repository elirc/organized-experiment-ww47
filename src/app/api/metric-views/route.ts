import { jsonSuccess } from "@/lib/http/api-response";
import { withRouteGuard } from "@/lib/http/route-guards";
import { metricViewCreateSchema } from "@/lib/validation/metric-schemas";
import {
  createSavedMetricView,
  listMetricViews,
} from "@/services/metric-view-service";

export const GET = withRouteGuard(
  { permission: "create_metric_views" },
  async ({ session }) => {
    const views = await listMetricViews(session);
    return jsonSuccess(views);
  },
);

export const POST = withRouteGuard(
  { permission: "create_metric_views" },
  async ({ request, session }) => {
    const payload = metricViewCreateSchema.parse(await request.json());
    const view = await createSavedMetricView(session, payload);
    return jsonSuccess(view, {
      status: 201,
    });
  },
);
