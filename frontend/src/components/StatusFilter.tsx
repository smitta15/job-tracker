import React from "react";
import { JOB_STATUSES, STATUS_LABELS } from "../constants/status";

interface StatusFilterProps {
  selectedStatus: string;
  counts?: Record<string, number>;
  onSelectStatus: (status: string) => void;
}

export const StatusFilter: React.FC<StatusFilterProps> = ({
  selectedStatus,
  counts,
  onSelectStatus,
}) => {
  const totalCount = counts
    ? Object.values(counts).reduce((acc, curr) => acc + (curr || 0), 0)
    : undefined;

  return (
    <div className="status-filter-group">
      <button
        type="button"
        className={`filter-btn ${selectedStatus === "" ? "active" : ""}`}
        onClick={() => onSelectStatus("")}
      >
        All Jobs {totalCount !== undefined ? `(${totalCount})` : ""}
      </button>

      {JOB_STATUSES.map((status) => {
        const count = counts ? counts[status] || 0 : undefined;
        return (
          <button
            key={status}
            type="button"
            className={`filter-btn ${selectedStatus === status ? "active" : ""}`}
            onClick={() => onSelectStatus(status)}
          >
            {STATUS_LABELS[status]} {count !== undefined ? `(${count})` : ""}
          </button>
        );
      })}
    </div>
  );
};
