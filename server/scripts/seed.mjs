/**
 * Add DEMO data to the database in server/.env (MONGODB_URI).
 *
 * Usage:  npm run seed
 *
 * Only adds documents (all labelled "(Demo)" / @demo.edutrack) and does
 * nothing if demo accounts already exist. Never deletes anything.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { DEMO_PASSWORD, seedDemoData } from "./seed-data.mjs";

if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not set. Copy server/.env.example to server/.env first.");
    process.exit(1);
}

try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
    const result = await seedDemoData();

    if (result.skipped) {
        console.log(`Nothing to do: ${result.reason}`);
    } else {
        console.log(`Demo data added. Password for every demo account: ${DEMO_PASSWORD}`);
        for (const email of result.accounts) console.log(`  - ${email}`);
    }
} catch (error) {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
