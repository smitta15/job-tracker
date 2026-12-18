import mongoose from "mongoose";
import Job from "../models/Job";

export const connectDB = async (): Promise<void> => {
  const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/job-tracker";
  try {
    await mongoose.connect(mongoUri, { autoIndex: false });
    await migrateLegacyJobRecords();
    await Job.createIndexes();
    console.log("[DB] Connected to MongoDB and verified indexes");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[DB] MongoDB connection error: ${message}`);
    process.exit(1);
  }
};

const migrateLegacyJobRecords = async (): Promise<void> => {
  const database = mongoose.connection.db;
  if (!database || !(await database.listCollections({ name: "jobs" }, { nameOnly: true }).hasNext())) {
    return;
  }
  const collection = mongoose.connection.collection("jobs");
  await collection.deleteMany({ userId: { $exists: false } });
  await mongoose.connection.collection("settings").deleteMany({ userId: { $exists: false } });
  const indexes = await collection.indexes();
  const oldUniqueIndex = indexes.find(
    (index) => index.unique && index.key?.linkedinJobId === 1
  );
  if (oldUniqueIndex?.name) {
    await collection.dropIndex(oldUniqueIndex.name);
  }

  const removedMockListings = await collection.deleteMany({
    linkedinJobId: /^mock-/,
    status: "NEW",
  });
  if (removedMockListings.deletedCount > 0) {
    console.log(`[DB] Removed ${removedMockListings.deletedCount} untracked mock listings`);
  }

  const removedLinklessLegacyListings = await collection.deleteMany({
    provider: { $exists: false },
    $or: [{ jobUrl: "" }, { jobUrl: { $exists: false } }],
  });
  if (removedLinklessLegacyListings.deletedCount > 0) {
    console.log(
      `[DB] Removed ${removedLinklessLegacyListings.deletedCount} legacy listings without source URLs`
    );
  }

  const migrated = await collection.updateMany(
    { source: { $exists: false }, linkedinJobId: { $exists: true } },
    [
      {
        $set: {
          source: "legacy (unverified)",
          providerJobId: { $toString: "$linkedinJobId" },
          isActive: false,
          lastSeenAt: { $ifNull: ["$updatedAt", "$createdAt"] },
          jobUrl: "",
          externalApplicationUrl: "",
        },
      },
    ]
  );
  if (migrated.modifiedCount > 0) {
    console.log(`[DB] Archived ${migrated.modifiedCount} unverified legacy postings`);
  }
};
