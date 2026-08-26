import React from "react";
import {
  JobStatus,
  PIPELINE_STAGES,
  TERMINAL_STATUSES,
  STATUS_LABELS,
  STATUS_COLORS,
} from "../constants/status";

interface StatusStepperProps {
  currentStatus: JobStatus;
}

export const StatusStepper: React.FC<StatusStepperProps> = ({ currentStatus }) => {
  const isTerminal = (TERMINAL_STATUSES as readonly JobStatus[]).includes(currentStatus);
  const currentPipelineIdx = (PIPELINE_STAGES as readonly JobStatus[]).indexOf(currentStatus);

  return (
    <div className="status-stepper">
      {PIPELINE_STAGES.map((stage, idx) => {
        let isCompleted = false;
        let isCurrent = false;

        if (isTerminal) {
          isCompleted = true;
        } else if (currentPipelineIdx >= 0) {
          if (idx < currentPipelineIdx) {
            isCompleted = true;
          } else if (idx === currentPipelineIdx) {
            isCurrent = true;
          }
        }

        const stepClass = isCurrent
          ? "step-node current"
          : isCompleted
          ? "step-node completed"
          : "step-node upcoming";

        const nodeColor = isCurrent || isCompleted ? STATUS_COLORS[stage] : "#cbd5e1";

        return (
          <React.Fragment key={stage}>
            <div className={`step-item ${stepClass}`}>
              <div
                className="step-circle"
                style={{
                  borderColor: nodeColor,
                  backgroundColor: isCompleted ? nodeColor : isCurrent ? "#ffffff" : "#f1f5f9",
                  color: isCompleted ? "#ffffff" : isCurrent ? nodeColor : "#94a3b8",
                }}
              >
                {isCompleted ? "✓" : idx + 1}
              </div>
              <div className="step-label">{STATUS_LABELS[stage]}</div>
            </div>
            {idx < PIPELINE_STAGES.length - 1 && (
              <div
                className={`step-connector ${
                  isCompleted && (isTerminal || idx < currentPipelineIdx) ? "active" : ""
                }`}
                style={{
                  backgroundColor:
                    isCompleted && (isTerminal || idx < currentPipelineIdx)
                      ? STATUS_COLORS[stage]
                      : "#e2e8f0",
                }}
              />
            )}
          </React.Fragment>
        );
      })}

      {isTerminal && (
        <>
          <div
            className="step-connector active"
            style={{ backgroundColor: STATUS_COLORS[currentStatus] }}
          />
          <div className="step-item step-node terminal current">
            <div
              className="step-circle"
              style={{
                borderColor: STATUS_COLORS[currentStatus],
                backgroundColor: STATUS_COLORS[currentStatus],
                color: "#ffffff",
              }}
            >
              {currentStatus === "SELECTED" ? "★" : "✕"}
            </div>
            <div
              className="step-label"
              style={{ color: STATUS_COLORS[currentStatus], fontWeight: 600 }}
            >
              {STATUS_LABELS[currentStatus]}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
