import React, { useState, useEffect } from "react";
import { getSettings, updateSettings } from "../api/client";
import { SkillsSection } from "../components/SkillsSection";
import {
  ROLE_PLACEHOLDER,
  LOCATION_PLACEHOLDER,
  ROLE_SUGGESTIONS,
} from "../constants/defaults";

export const SettingsPage: React.FC = () => {
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [originalRole, setOriginalRole] = useState("");
  const [originalLocation, setOriginalLocation] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchSettings = async () => {
      try {
        setLoading(true);
        const data = await getSettings();
        if (isMounted) {
          setRole(data.role || "");
          setLocation(data.location || "");
          setOriginalRole(data.role || "");
          setOriginalLocation(data.location || "");
        }
      } catch (err: any) {
        if (isMounted) {
          setErrorMessage(err.message || "Failed to load settings");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const hasChanges = role.trim() !== originalRole || location.trim() !== originalLocation;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedRole = role.trim();
    const trimmedLoc = location.trim();

    if (!trimmedRole) {
      setErrorMessage("Job role cannot be empty");
      return;
    }
    if (!trimmedLoc) {
      setErrorMessage("Location cannot be empty");
      return;
    }

    try {
      setSaving(true);
      const updated = await updateSettings({
        role: trimmedRole,
        location: trimmedLoc,
      });

      setRole(updated.role);
      setLocation(updated.location);
      setOriginalRole(updated.role);
      setOriginalLocation(updated.location);
      setSuccessMessage("Settings saved successfully! Job match scores have been updated.");
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleRoleSuggestionClick = (suggestedRole: string) => {
    setRole(suggestedRole);
    setErrorMessage(null);
  };

  return (
    <div className="page-container settings-page">
      <div className="page-header">
        <h1 className="page-title">Search & Matching Preferences</h1>
        <p className="page-subtitle">
          Configure the role and location searched on LinkedIn, and manage your technical skills.
        </p>
      </div>

      <div className="settings-grid">
        {/* Role & Location Card */}
        <div className="settings-card">
          <h2 className="settings-card-title">
            <span className="settings-card-icon">🔎</span> Search Criteria
          </h2>
          <p className="settings-card-desc">
            The scraper searches LinkedIn guest postings for this exact role and location.
          </p>

          {errorMessage && (
            <div className="settings-banner error-banner">
              ⚠️ {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="settings-banner success-banner">
              ✓ {successMessage}
            </div>
          )}

          {loading ? (
            <div className="settings-loading">Loading preferences...</div>
          ) : (
            <form className="settings-form" onSubmit={handleSave}>
              <div className="form-group">
                <label htmlFor="role-input" className="form-label">
                  Target Job Role <span className="required-star">*</span>
                </label>
                <input
                  id="role-input"
                  type="text"
                  className="form-input"
                  placeholder={ROLE_PLACEHOLDER}
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  disabled={saving}
                />
                <span className="form-hint">
                  Single primary job title (e.g. Full Stack Developer, Frontend Engineer).
                </span>
              </div>

              {/* Role Suggestions */}
              <div className="role-suggestions-group">
                <span className="suggestions-label">Quick Suggestions:</span>
                <div className="suggestions-list">
                  {ROLE_SUGGESTIONS.map((suggestedRole) => (
                    <button
                      key={suggestedRole}
                      type="button"
                      className={`suggestion-pill ${
                        role.toLowerCase() === suggestedRole.toLowerCase() ? "selected" : ""
                      }`}
                      onClick={() => handleRoleSuggestionClick(suggestedRole)}
                      disabled={saving}
                    >
                      {suggestedRole}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="location-input" className="form-label">
                  Target Location <span className="required-star">*</span>
                </label>
                <input
                  id="location-input"
                  type="text"
                  className="form-input"
                  placeholder={LOCATION_PLACEHOLDER}
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  disabled={saving}
                />
                <span className="form-hint">
                  Country, city, or remote (e.g. India, United States, Remote).
                </span>
              </div>

              <div className="form-actions">
                <button
                  type="submit"
                  className="save-settings-btn"
                  disabled={saving || !hasChanges || !role.trim() || !location.trim()}
                >
                  {saving ? (
                    <>
                      <span className="btn-spinner"></span> Saving & Recomputing...
                    </>
                  ) : (
                    "💾 Save Preferences"
                  )}
                </button>
                {hasChanges && (
                  <button
                    type="button"
                    className="reset-btn"
                    onClick={() => {
                      setRole(originalRole);
                      setLocation(originalLocation);
                      setErrorMessage(null);
                    }}
                    disabled={saving}
                  >
                    Discard Changes
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        {/* Technical Skills Management (Reused SkillsSection component) */}
        <div className="settings-skills-container">
          <SkillsSection />
        </div>
      </div>
    </div>
  );
};
