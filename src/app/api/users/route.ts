import { jsonSuccess } from "@/lib/http/api-response";
import { withRouteGuard } from "@/lib/http/route-guards";
import { updateUserRoleSchema } from "@/lib/validation/user-schemas";
import {
  listDashboardUsers,
  updateDashboardUserRole,
} from "@/services/user-service";

export const GET = withRouteGuard(
  { permission: "manage_users" },
  async () => {
    const users = await listDashboardUsers();
    return jsonSuccess(users);
  },
);

export const PATCH = withRouteGuard(
  { permission: "manage_users" },
  async ({ request, session }) => {
    const payload = updateUserRoleSchema.parse(await request.json());
    const user = await updateDashboardUserRole({
      actorUserId: session.userId,
      userId: payload.userId,
      role: payload.role,
    });

    return jsonSuccess(user);
  },
);
