"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const status_1 = require("../constants/status");
const StatusHistorySchema = new mongoose_1.Schema({
    status: {
        type: String,
        enum: status_1.JOB_STATUSES,
        required: true,
    },
    changedAt: {
        type: Date,
        default: Date.now,
    },
    note: {
        type: String,
        default: "",
    },
}, { _id: false });
const JobSchema = new mongoose_1.Schema({
    linkedinJobId: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
    },
    company: {
        type: String,
        default: "",
        trim: true,
    },
    companyLogo: {
        type: String,
        default: "",
    },
    location: {
        type: String,
        default: "",
        trim: true,
    },
    description: {
        type: String,
        default: "",
    },
    jobUrl: {
        type: String,
        default: "",
    },
    externalApplicationUrl: {
        type: String,
        default: "",
    },
    searchedRole: {
        type: String,
        default: "",
        trim: true,
    },
    postedAt: {
        type: String,
        default: "",
    },
    roleScore: {
        type: Number,
        default: 0,
    },
    skillScore: {
        type: Number,
        default: 0,
    },
    matchScore: {
        type: Number,
        default: 0,
        index: true,
    },
    matchedSkills: {
        type: [String],
        default: () => [],
    },
    missingSkills: {
        type: [String],
        default: () => [],
    },
    status: {
        type: String,
        enum: status_1.JOB_STATUSES,
        default: "NEW",
        index: true,
    },
    statusHistory: {
        type: [StatusHistorySchema],
        default: () => [],
    },
    appliedAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });
exports.default = mongoose_1.default.model("Job", JobSchema);
