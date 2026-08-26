import React from "react";

interface SkillChipProps {
  skill: string;
  onRemove?: (skill: string) => void;
  onClick?: (skill: string) => void;
  variant?: "filled" | "outlined" | "suggestion" | "matched" | "missing";
  disabled?: boolean;
}

export const SkillChip: React.FC<SkillChipProps> = ({
  skill,
  onRemove,
  onClick,
  variant = "filled",
  disabled = false,
}) => {
  const handleClick = (e: React.MouseEvent) => {
    if (disabled) return;
    if (onClick) {
      e.preventDefault();
      onClick(skill);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (disabled) return;
    if (onRemove) {
      onRemove(skill);
    }
  };

  return (
    <span
      className={`skill-chip skill-chip-${variant} ${onClick && !disabled ? "clickable" : ""} ${disabled ? "disabled" : ""}`}
      onClick={handleClick}
      title={onClick ? `Filter by ${skill}` : undefined}
    >
      <span className="skill-chip-label">{skill}</span>
      {onRemove && !disabled && (
        <button
          type="button"
          className="skill-chip-remove"
          onClick={handleRemove}
          aria-label={`Remove skill ${skill}`}
        >
          ×
        </button>
      )}
    </span>
  );
};
