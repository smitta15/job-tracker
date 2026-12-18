import React, { useState, useEffect } from "react";
import { getSettings, updateSettings } from "../api/client";
import { SkillsSection } from "../components/SkillsSection";
import {
  ROLE_PLACEHOLDER,
  LOCATION_PLACEHOLDER,
  ROLE_SUGGESTIONS,
} from "../constants/defaults";
import { useWorkspaceUser } from "../components/DashboardLayout";

export const SettingsPage: React.FC = () => {
  const user = useWorkspaceUser();
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    localStorage.getItem("jobtracker-theme") === "dark" ? "dark" : "light"
  );
  const [applicationAlerts, setApplicationAlerts] = useState(() =>
    localStorage.getItem("jobtracker-notify-applications") !== "false"
  );
  const [jobAlerts, setJobAlerts] = useState(() =>
    localStorage.getItem("jobtracker-notify-jobs") !== "false"
  );
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [originalRole, setOriginalRole] = useState("");
  const [originalLocation, setOriginalLocation] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [education, setEducation] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [originalProfile, setOriginalProfile] = useState({
    experienceYears: "",
    education: "",
    employmentType: "",
  });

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
          const profile = {
            experienceYears: data.experienceYears == null ? "" : String(data.experienceYears),
            education: data.education || "",
            employmentType: data.employmentType || "",
          };
          setExperienceYears(profile.experienceYears);
          setEducation(profile.education);
          setEmploymentType(profile.employmentType);
          setOriginalProfile(profile);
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

  const hasChanges =
    role.trim() !== originalRole ||
    location.trim() !== originalLocation ||
    experienceYears !== originalProfile.experienceYears ||
    education.trim() !== originalProfile.education ||
    employmentType !== originalProfile.employmentType;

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
        experienceYears: experienceYears === "" ? null : Number(experienceYears),
        education: education.trim(),
        employmentType,
      });

      setRole(updated.role);
      setLocation(updated.location);
      setOriginalRole(updated.role);
      setOriginalLocation(updated.location);
      const profile = {
        experienceYears: updated.experienceYears == null ? "" : String(updated.experienceYears),
        education: updated.education || "",
        employmentType: updated.employmentType || "",
      };
      setExperienceYears(profile.experienceYears);
      setEducation(profile.education);
      setEmploymentType(profile.employmentType);
      setOriginalProfile(profile);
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

  const updateTheme = (value: "light" | "dark") => {
    setTheme(value);
    localStorage.setItem("jobtracker-theme", value);
    window.dispatchEvent(new Event("jobtracker-theme-change"));
  };

  const updateNotification = (key: string, value: boolean, update: (value: boolean) => void) => {
    update(value);
    localStorage.setItem(key, String(value));
  };

  return (
    <div className="page-container settings-page">
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">
          Manage your profile, job matching, appearance, and notification preferences.
        </p>
      </div>

      <section className="settings-card account-settings-card">
        <h2 className="settings-card-title">Account profile</h2>
        <p className="settings-card-desc">Your signed-in account details.</p>
        <div className="account-profile-fields">
          <div className="form-group">
            <label className="form-label">Name</label>
            <input className="form-input" value={user.name} readOnly aria-readonly="true" />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" value={user.email} readOnly aria-readonly="true" />
          </div>
        </div>
        <p className="form-hint">Account identity is managed by your sign-in provider.</p>
      </section>

      <section className="settings-card preference-settings-card">
        <h2 className="settings-card-title">Preferences</h2>
        <p className="settings-card-desc">These preferences are saved in this browser.</p>
        <div className="preference-row">
          <div><strong>Appearance</strong><span>Choose your dashboard color theme.</span></div>
          <select className="form-input preference-select" aria-label="Theme preference" value={theme} onChange={(event) => updateTheme(event.target.value as "light" | "dark")}>
            <option value="light">Light</option><option value="dark">Dark</option>
          </select>
        </div>
        <div className="preference-row">
          <div><strong>Application updates</strong><span>Keep this preference for future application notifications.</span></div>
          <input type="checkbox" checked={applicationAlerts} onChange={(event) => updateNotification("jobtracker-notify-applications", event.target.checked, setApplicationAlerts)} aria-label="Application update notifications" />
        </div>
        <div className="preference-row">
          <div><strong>Job recommendations</strong><span>Keep this preference for future job notifications.</span></div>
          <input type="checkbox" checked={jobAlerts} onChange={(event) => updateNotification("jobtracker-notify-jobs", event.target.checked, setJobAlerts)} aria-label="Job recommendation notifications" />
        </div>
        <p className="form-hint">Notification delivery (email or push) is not enabled; these preferences are stored locally.</p>
      </section>

      <div className="settings-grid">
        {/* Role & Location Card */}
        <div className="settings-card">
          <h2 className="settings-card-title">
            <span className="settings-card-icon">🔎</span> Search Criteria
          </h2>
          <p className="settings-card-desc">
            Listings come from configured job providers. Matching also considers your experience and education.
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
                  Preferred Role for Matching <span className="required-star">*</span>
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
                  This helps rank recommendations. Find Jobs can search any role and isn't limited to this preference.
                </span>
              </div>

              <div className="form-group">
                <label htmlFor="experience-input" className="form-label">Your years of experience</label>
                <input
                  id="experience-input"
                  type="number"
                  min="0"
                  max="60"
                  step="1"
                  className="form-input"
                  value={experienceYears}
                  onChange={(event) => setExperienceYears(event.target.value)}
                  disabled={saving}
                />
                <span className="form-hint">Used when a listing states a years-of-experience requirement.</span>
              </div>

              <div className="form-group">
                <label htmlFor="education-input" className="form-label">Education or qualification</label>
                <input
                  id="education-input"
                  type="text"
                  maxLength={120}
                  className="form-input"
                  placeholder="e.g. Bachelor's degree in Computer Science"
                  value={education}
                  onChange={(event) => setEducation(event.target.value)}
                  disabled={saving}
                />
              </div>

              <div className="form-group">
                <label htmlFor="employment-input" className="form-label">Preferred employment type</label>
                <select
                  id="employment-input"
                  className="form-input"
                  value={employmentType}
                  onChange={(event) => setEmploymentType(event.target.value)}
                  disabled={saving}
                >
                  <option value="">Any type</option>
                  <option value="full_time">Full-time</option>
                  <option value="part_time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                </select>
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
                      setExperienceYears(originalProfile.experienceYears);
                      setEducation(originalProfile.education);
                      setEmploymentType(originalProfile.employmentType);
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
