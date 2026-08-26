import React from "react";
import { SEARCH_PLACEHOLDER } from "../constants/defaults";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({ value, onChange, onClear }) => {
  return (
    <div className="search-bar-wrapper">
      <span className="search-bar-icon">🔍</span>
      <input
        type="text"
        className="search-bar-input"
        placeholder={SEARCH_PLACEHOLDER}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          className="search-bar-clear"
          onClick={() => {
            onChange("");
            if (onClear) onClear();
          }}
          aria-label="Clear search input"
        >
          ✕
        </button>
      )}
    </div>
  );
};
