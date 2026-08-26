"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const connectDB = async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb://localhost:27017/job-tracker";
    try {
        await mongoose_1.default.connect(mongoUri);
        console.log(`[DB] Connected to MongoDB at ${mongoUri}`);
    }
    catch (err) {
        console.error(`[DB] MongoDB connection error: ${err.message}`);
        process.exit(1);
    }
};
exports.connectDB = connectDB;
