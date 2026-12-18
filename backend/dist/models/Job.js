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
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    provider: {
        type: String,
        required: true,
    },
    providerJobId: {
        type: String,
        required: true,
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
    canonicalUrl: {
        type: String,
        default: undefined,
    },
    externalApplicationUrl: {
        type: String,
        default: "",
    },
    employmentType: {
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
    experienceScore: {
        type: Number,
        default: null,
    },
    educationScore: {
        type: Number,
        default: null,
    },
    employmentScore: {
        type: Number,
        default: null,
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
    notes: {
        type: String,
        default: "",
        maxlength: 5000,
    },
    appliedAt: {
        type: Date,
        default: null,
    },
    deadline: { type: Date, default: null },
    followUpAt: { type: Date, default: null },
    contactName: { type: String, default: "", maxlength: 120 },
    contactEmail: { type: String, default: "", maxlength: 160 },
    interviewAt: { type: Date, default: null },
    resumeName: { type: String, default: "" },
    resumeUrl: { type: String, default: "" },
    coverLetterName: { type: String, default: "" },
    coverLetterUrl: { type: String, default: "" },
    documents: {
        type: [{ name: String, url: String, uploadedAt: { type: Date, default: Date.now } }],
        default: () => [],
    },
    salaryMin: { type: Number, default: null },
    salaryMax: { type: Number, default: null },
    salaryCurrency: { type: String, default: "" },
    seniority: { type: String, default: "" },
    remote: { type: Boolean, default: false },
    isSaved: { type: Boolean, default: false, index: true },
    savedAt: { type: Date, default: null },
    isActive: {
        type: Boolean,
        default: true,
        index: true,
    },
    lastSeenAt: {
        type: Date,
        default: Date.now,
    },
}, { timestamps: true });
JobSchema.index({ userId: 1, provider: 1, providerJobId: 1 }, { unique: true });
JobSchema.index({ userId: 1, canonicalUrl: 1 }, { unique: true, partialFilterExpression: { canonicalUrl: { $type: "string" } } });
exports.default = mongoose_1.default.model("Job", JobSchema);
