import { jsonSuccess } from "@/lib/http/api-response";
import { withRouteGuard } from "@/lib/http/route-guards";
import { getRecentAnalyticsEvents } from "@/services/event-query-service";

export const GET = withRouteGuard(
  { permission: "view_raw_events" },
  async () => {
    const events = await getRecentAnalyticsEvents();
    return jsonSuccess(events);
  },
);
