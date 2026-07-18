import { jsonSuccess } from "@/lib/http/api-response";
import { withRouteGuard } from "@/lib/http/route-guards";
import { parseMetricFilterSearchParams } from "@/lib/validation/metric-schemas";
import { getMetricOverview } from "@/services/metric-query-service";

export const GET = withRouteGuard(
  { permission: "view_metrics" },
  async ({ request }) => {
    const url = new URL(request.url);
    const filter = parseMetricFilterSearchParams(url.searchParams);
    const overview = await getMetricOverview(filter);
    return jsonSuccess(overview);
  },
);
