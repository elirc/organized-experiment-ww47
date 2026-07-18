import { ZodError } from "zod";
import { AppError } from "@/lib/http/app-error";
import { jsonError, jsonSuccess } from "@/lib/http/api-response";
import { eventIngestionSchema } from "@/lib/validation/event-schemas";
import { ingestAnalyticsEvent } from "@/services/event-ingestion-service";

export async function POST(request: Request) {
  try {
    const payload = eventIngestionSchema.parse(await request.json());
    const createdEvent = await ingestAnalyticsEvent(payload);

    return jsonSuccess(createdEvent, {
      status: 201,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "INVALID_INPUT", "Event payload is invalid.", {
        issues: error.issues,
      });
    }

    if (error instanceof AppError) {
      return jsonError(error.status, error.code, error.message, error.details);
    }

    return jsonError(
      500,
      "INTERNAL_SERVER_ERROR",
      error instanceof Error ? error.message : "Unexpected server failure.",
    );
  }
}
