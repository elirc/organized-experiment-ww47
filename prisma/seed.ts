import { Prisma, PrismaClient } from "@prisma/client";
import { scryptSync } from "node:crypto";
import { subDays } from "date-fns";

const prisma = new PrismaClient();

function hashPassword(password: string) {
  return `demo:${scryptSync(password, "admin-analytics-salt", 64).toString("hex")}`;
}

function decimal(value: number) {
  return new Prisma.Decimal(value.toFixed(2));
}

type SeedEvent = {
  eventName: string;
  pagePath: string;
  country: string;
  userExternalId: string;
  revenueAmount?: number;
};

function buildSeedEvents() {
  const baseEvents: SeedEvent[] = [
    {
      eventName: "page_view",
      pagePath: "/pricing",
      country: "US",
      userExternalId: "cust_001",
    },
    {
      eventName: "signup_completed",
      pagePath: "/signup",
      country: "US",
      userExternalId: "cust_002",
    },
    {
      eventName: "subscription_started",
      pagePath: "/checkout",
      country: "CA",
      userExternalId: "cust_003",
      revenueAmount: 129,
    },
    {
      eventName: "page_view",
      pagePath: "/docs",
      country: "GB",
      userExternalId: "cust_004",
    },
  ];

  return Array.from({ length: 5 }).flatMap((_, offset) => {
    const occurredAt = subDays(new Date(), offset + 1);

    return baseEvents.map((event, index) => ({
      ...event,
      occurredAt: new Date(
        Date.UTC(
          occurredAt.getUTCFullYear(),
          occurredAt.getUTCMonth(),
          occurredAt.getUTCDate(),
          9 + index,
          15,
        ),
      ),
    }));
  });
}

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.session.deleteMany();
  await prisma.dailyMetricRollup.deleteMany();
  await prisma.analyticsEvent.deleteMany();
  await prisma.aggregationJobRun.deleteMany();
  await prisma.metricView.deleteMany();
  await prisma.eventSource.deleteMany();
  await prisma.user.deleteMany();

  const [admin, analyst, ingestor, viewer] = await prisma.$transaction([
    prisma.user.create({
      data: {
        name: "Avery Admin",
        email: "admin@example.com",
        role: "ADMIN",
        passwordHash: hashPassword("password123"),
      },
    }),
    prisma.user.create({
      data: {
        name: "Noah Analyst",
        email: "analyst@example.com",
        role: "ANALYST",
        passwordHash: hashPassword("password123"),
      },
    }),
    prisma.user.create({
      data: {
        name: "Ira Ingestor",
        email: "ingestor@example.com",
        role: "INGESTOR",
        passwordHash: hashPassword("password123"),
      },
    }),
    prisma.user.create({
      data: {
        name: "Vera Viewer",
        email: "viewer@example.com",
        role: "VIEWER",
        passwordHash: hashPassword("password123"),
      },
    }),
  ]);

  const [webSource, partnerSource] = await prisma.$transaction([
    prisma.eventSource.create({
      data: {
        name: "web-app",
        ingestionKey: "src_web_demo_key",
      },
    }),
    prisma.eventSource.create({
      data: {
        name: "partner-api",
        ingestionKey: "src_partner_demo_key",
      },
    }),
  ]);

  const seedEvents = buildSeedEvents();

  await prisma.analyticsEvent.createMany({
    data: seedEvents.map((event, index) => ({
      sourceId: index % 2 === 0 ? webSource.id : partnerSource.id,
      eventName: event.eventName,
      occurredAt: event.occurredAt,
      pagePath: event.pagePath,
      country: event.country,
      userExternalId: event.userExternalId,
      revenueAmount:
        event.revenueAmount === undefined ? null : decimal(event.revenueAmount),
      metadata: {
        campaign: index % 2 === 0 ? "spring-launch" : "partner-referral",
        browser: index % 3 === 0 ? "Chrome" : "Safari",
      },
    })),
  });

  await prisma.metricView.createMany({
    data: [
      {
        name: "North America Revenue",
        visibility: "SHARED",
        ownerUserId: analyst.id,
        filters: {
          dateRangeDays: 7,
          eventNames: ["subscription_started"],
          countries: ["US", "CA"],
        },
      },
      {
        name: "Viewer Private Pulse",
        visibility: "PRIVATE",
        ownerUserId: viewer.id,
        filters: {
          dateRangeDays: 14,
          eventNames: ["page_view"],
          countries: ["GB"],
        },
      },
    ],
  });

  const rawEvents = await prisma.analyticsEvent.findMany({
    orderBy: {
      occurredAt: "asc",
    },
  });

  const grouped = new Map<
    string,
    {
      bucketDate: Date;
      eventName: string;
      sourceId: string;
      country: string;
      totalEvents: number;
      actors: Set<string>;
      totalRevenue: Prisma.Decimal;
    }
  >();

  for (const event of rawEvents) {
    const bucketDate = new Date(
      Date.UTC(
        event.occurredAt.getUTCFullYear(),
        event.occurredAt.getUTCMonth(),
        event.occurredAt.getUTCDate(),
      ),
    );

    const key = [
      bucketDate.toISOString(),
      event.eventName,
      event.sourceId,
      event.country,
    ].join(":");

    const existing =
      grouped.get(key) ??
      {
        bucketDate,
        eventName: event.eventName,
        sourceId: event.sourceId,
        country: event.country,
        totalEvents: 0,
        actors: new Set<string>(),
        totalRevenue: decimal(0),
      };

    existing.totalEvents += 1;
    existing.actors.add(event.userExternalId ?? event.id);
    existing.totalRevenue = existing.totalRevenue.plus(
      event.revenueAmount ?? decimal(0),
    );

    grouped.set(key, existing);
  }

  await prisma.dailyMetricRollup.createMany({
    data: Array.from(grouped.values()).map((row) => ({
      bucketDate: row.bucketDate,
      eventName: row.eventName,
      sourceId: row.sourceId,
      country: row.country,
      totalEvents: row.totalEvents,
      totalUniqueActors: row.actors.size,
      totalRevenue: row.totalRevenue,
      lastAggregatedAt: new Date(),
    })),
  });

  await prisma.aggregationJobRun.create({
    data: {
      jobType: "DAILY_EVENT_ROLLUP",
      targetDate: subDays(new Date(), 1),
      status: "SUCCEEDED",
      queuedAt: new Date(),
      startedAt: new Date(),
      completedAt: new Date(),
      createdById: admin.id,
      updatedById: admin.id,
    },
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorUserId: admin.id,
        action: "JOB_COMPLETED",
        entityType: "AggregationJobRun",
        detail: {
          message: "Seeded initial successful aggregation job run.",
        },
      },
      {
        actorUserId: analyst.id,
        action: "METRIC_VIEW_CREATED",
        entityType: "MetricView",
        detail: {
          message: "Seeded a shared metric view for dashboard examples.",
        },
      },
      {
        actorUserId: ingestor.id,
        action: "EVENT_INGESTED",
        entityType: "AnalyticsEvent",
        detail: {
          message: "Seeded ingestion actor reference for demo audit history.",
        },
      },
    ],
  });

  console.log("Seed complete.");
  console.log("Demo users: admin@example.com / analyst@example.com / ingestor@example.com / viewer@example.com");
  console.log("Password for every seeded user: password123");
  console.log("Ingestion keys: src_web_demo_key / src_partner_demo_key");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
