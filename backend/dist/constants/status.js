"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TERMINAL_STATUSES = exports.PIPELINE_STAGES = exports.STATUS_COLORS = exports.STATUS_LABELS = exports.JOB_STATUSES = void 0;
exports.JOB_STATUSES = [
    "NEW",
    "APPLIED",
    "ONLINE_ASSIGNMENT",
    "INTERVIEW",
    "HR_ROUND",
    "SELECTED",
    "REJECTED",
];
exports.STATUS_LABELS = {
    NEW: "New Job",
    APPLIED: "Applied",
    ONLINE_ASSIGNMENT: "Online Assignment",
    INTERVIEW: "Selected for Interview",
    HR_ROUND: "Selected for HR Round",
    SELECTED: "Selected",
    REJECTED: "Rejected",
};
exports.STATUS_COLORS = {
    NEW: "#64748b",
    APPLIED: "#2563eb",
    ONLINE_ASSIGNMENT: "#7c3aed",
    INTERVIEW: "#ea580c",
    HR_ROUND: "#0891b2",
    SELECTED: "#16a34a",
    REJECTED: "#dc2626",
};
// SELECTED and REJECTED are the two terminal outcomes of the same final stage.
exports.PIPELINE_STAGES = [
    "NEW",
    "APPLIED",
    "ONLINE_ASSIGNMENT",
    "INTERVIEW",
    "HR_ROUND",
];
exports.TERMINAL_STATUSES = ["SELECTED", "REJECTED"];
