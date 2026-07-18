import { formatISO, subDays } from "date-fns";

export type MetricFilterInput = {
  startDate: string;
  endDate: string;
  eventNames: string[];
  countries: string[];
  sourceIds: string[];
};

export function buildMetricFilterSearchParams(filter: MetricFilterInput) {
  const params = new URLSearchParams();
  params.set("startDate", filter.startDate);
  params.set("endDate", filter.endDate);

  for (const eventName of filter.eventNames) {
    params.append("eventName", eventName);
  }

  for (const country of filter.countries) {
    params.append("country", country);
  }

  for (const sourceId of filter.sourceIds) {
    params.append("sourceId", sourceId);
  }

  return params.toString();
}

export function buildDefaultMetricFilter(): MetricFilterInput {
  const now = new Date();

  return {
    startDate: formatISO(subDays(now, 7), { representation: "date" }),
    endDate: formatISO(now, { representation: "date" }),
    eventNames: [],
    countries: [],
    sourceIds: [],
  };
}
