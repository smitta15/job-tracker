import React, { useState, useEffect } from "react";
import { SkillChip } from "./SkillChip";
import { getSkills, addSkill, removeSkill } from "../api/client";
import {
  SKILL_PLACEHOLDER,
  SKILL_SUGGESTIONS,
  MAX_SKILLS,
} from "../constants/defaults";

interface SkillsSectionProps {
  onSkillsUpdated?: (skills: string[]) => void;
  isUpdatingRecommendations?: boolean;
}

export const SkillsSection: React.FC<SkillsSectionProps> = ({
  onSkillsUpdated,
  isUpdatingRecommendations = false,
}) => {
  const [skills, setSkills] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);

  // Load skills on mount
  useEffect(() => {
    let isMounted = true;
    const fetchUserSkills = async () => {
      try {
        setLoading(true);
        const data = await getSkills();
        if (isMounted) {
          setSkills(data);
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || "Failed to load skills");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchUserSkills();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleAdd = async (skillToAdd: string) => {
    const trimmed = skillToAdd.trim();
    if (!trimmed) return;

    setErrorMessage(null);

    // Optimistic check
    const isDuplicate = skills.some(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setErrorMessage("Skill already added");
      return;
    }
    if (skills.length >= MAX_SKILLS) {
      setErrorMessage(`Maximum skill limit of ${MAX_SKILLS} reached`);
      return;
    }

    const previousSkills = [...skills];
    const optimisticSkills = [...skills, trimmed];
    setSkills(optimisticSkills);
    setInputValue("");
    setActionLoading(true);

    try {
      const updated = await addSkill(trimmed);
      setSkills(updated);
      if (onSkillsUpdated) {
        onSkillsUpdated(updated);
      }
    } catch (err: any) {
      // Rollback on failure
      setSkills(previousSkills);
      setErrorMessage(err.message || "Failed to add skill");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemove = async (skillToRemove: string) => {
    setErrorMessage(null);
    const previousSkills = [...skills];
    const optimisticSkills = skills.filter(
      (s) => s.toLowerCase() !== skillToRemove.toLowerCase()
    );
    setSkills(optimisticSkills);
    setActionLoading(true);

    try {
      const updated = await removeSkill(skillToRemove);
      setSkills(updated);
      if (onSkillsUpdated) {
        onSkillsUpdated(updated);
      }
    } catch (err: any) {
      // Rollback on failure
      setSkills(previousSkills);
      setErrorMessage(err.message || "Failed to remove skill");
    } finally {
      setActionLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd(inputValue);
    }
  };

  const availableSuggestions = SKILL_SUGGESTIONS.filter(
    (suggestion) => !skills.some((s) => s.toLowerCase() === suggestion.toLowerCase())
  );

  return (
    <div className="skills-section-card">
      <div
        className="skills-header"
        onClick={() => setIsExpanded(!isExpanded)}
        role="button"
        tabIndex={0}
      >
        <div className="skills-header-left">
          <span className="skills-icon">🎯</span>
          <h2 className="skills-title">My Skills</h2>
          <span className="skills-count">
            {skills.length} / {MAX_SKILLS} skills
          </span>
          {isUpdatingRecommendations && (
            <span className="updating-badge">
              <span className="spinner-dots"></span> Updating recommendations...
            </span>
          )}
        </div>
        <div className="skills-header-right">
          <button
            type="button"
            className="toggle-collapse-btn"
            aria-label={isExpanded ? "Collapse skills" : "Expand skills"}
          >
            {isExpanded ? "▲ Collapse" : "▼ Expand"}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="skills-body">
          {errorMessage && (
            <div className="skills-error-banner">
              <span>⚠️ {errorMessage}</span>
              <button
                type="button"
                className="dismiss-error-btn"
                onClick={() => setErrorMessage(null)}
              >
                ✕
              </button>
            </div>
          )}

          {/* Add skill input */}
          <div className="skills-input-row">
            <input
              type="text"
              className="skills-input"
              placeholder={SKILL_PLACEHOLDER}
              value={inputValue}
              maxLength={40}
              disabled={actionLoading || skills.length >= MAX_SKILLS}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              onKeyDown={handleKeyDown}
            />
            <button
              type="button"
              className="skills-add-btn"
              disabled={
                !inputValue.trim() ||
                actionLoading ||
                skills.length >= MAX_SKILLS
              }
              onClick={() => handleAdd(inputValue)}
            >
              + Add Skill
            </button>
          </div>

          {/* Current user skills list */}
          <div className="skills-list">
            {loading ? (
              <div className="skills-loading">Loading skills...</div>
            ) : skills.length === 0 ? (
              <div className="skills-empty">
                No skills added yet. Add your technical skills to get personalized job recommendations!
              </div>
            ) : (
              skills.map((skill) => (
                <SkillChip
                  key={skill}
                  skill={skill}
                  variant="filled"
                  disabled={actionLoading}
                  onRemove={handleRemove}
                />
              ))
            )}
          </div>

          {/* Suggested Skills */}
          {availableSuggestions.length > 0 && skills.length < MAX_SKILLS && (
            <div className="skills-suggestions-container">
              <span className="suggestions-label">Suggestions:</span>
              <div className="suggestions-list">
                {availableSuggestions.map((suggestion) => (
                  <SkillChip
                    key={suggestion}
                    skill={suggestion}
                    variant="suggestion"
                    disabled={actionLoading}
                    onClick={handleAdd}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
