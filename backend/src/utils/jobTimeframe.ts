export const JOB_TIMEFRAMES = ["today", "3d", "7d", "14d", "30d"] as const;
export type JobTimeframe = (typeof JOB_TIMEFRAMES)[number];

const TIMEFRAME_MS: Record<JobTimeframe, number> = {
  today: 24 * 60 * 60 * 1000,
  "3d": 3 * 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "14d": 14 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

export const isJobTimeframe = (value: unknown): value is JobTimeframe =>
  typeof value === "string" && (JOB_TIMEFRAMES as readonly string[]).includes(value);

export const getTimeframeCutoff = (timeframe: JobTimeframe, now: Date = new Date()): Date =>
  new Date(now.getTime() - TIMEFRAME_MS[timeframe]);

export const effectiveJobDateExpr = {
  $dateFromString: {
    dateString: {
      $cond: [
        { $and: [{ $eq: [{ $type: "$postedAt" }, "string"] }, { $ne: ["$postedAt", ""] }] },
        "$postedAt",
        null,
      ],
    },
    onError: "$createdAt",
    onNull: "$createdAt",
  },
};
