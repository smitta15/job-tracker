import React from "react";
import { JobStatus, STATUS_LABELS, STATUS_COLORS } from "../constants/status";

interface StatusBadgeProps {
  status: JobStatus;
  size?: "sm" | "md";
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = "md" }) => {
  const color = STATUS_COLORS[status] || "#64748b";
  const label = STATUS_LABELS[status] || status;

  return (
    <span
      className={`status-badge status-badge-${size}`}
      style={{
        backgroundColor: color,
        color: "#ffffff",
      }}
    >
      {label}
    </span>
  );
};
