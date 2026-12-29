/** Implementa un selector múltiple con búsqueda y navegación por teclado. */
"use client";

import { useEffect, useId, useState } from "react";
import type { KeyboardEvent } from "react";
import { ChevronDown, Search } from "lucide-react";

export type SalesMarginMultiSelectFilterProps<T extends string> = {
  label: string;
  plural: string;
  allLabel: string;
  options: T[];
  selected: T[];
  onChange: (values: T[]) => void;
  emptySelectionLabel?: string;
  displayOption?: (value: T) => string;
  locked?: boolean;
  selectionMode?: "multiple" | "single";
};

export default function SalesMarginMultiSelectFilter<T extends string>({
  label,
  plural,
  allLabel,
  options,
  selected,
  onChange,
  emptySelectionLabel,
  displayOption,
  locked = false,
  selectionMode = "multiple",
}: SalesMarginMultiSelectFilterProps<T>) {
  const optionsId = useId();
  const optionLabel = displayOption ?? ((value: T) => value);
  const [optionQuery, setOptionQuery] = useState("");
  const [activeOptionIndex, setActiveOptionIndex] = useState(-1);

  const toggle = (option: T) => {
    if (locked) return;

    if (selectionMode === "single") {
      onChange([option]);
      setOptionQuery("");
      setActiveOptionIndex(-1);
      const details = document.getElementById(optionsId)?.closest("details");
      if (details) details.open = false;
      return;
    }

    onChange(
      selected.includes(option)
        ? selected.filter((value) => value !== option)
        : [...selected, option],
    );
  };

  const selectionLabel =
    selected.length === 0
      ? emptySelectionLabel ?? allLabel
      : selected.length === 1
        ? optionLabel(selected[0])
        : `${selected.length} ${plural}`;

  const visibleOptions = options.filter((option) =>
    optionLabel(option)
      .toLocaleLowerCase("es")
      .includes(optionQuery.trim().toLocaleLowerCase("es")),
  );

  const handleSearchKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Escape") {
      event.preventDefault();

      const details = event.currentTarget.closest("details");

      if (details) {
        details.open = false;
        details.querySelector("summary")?.focus();
      }

      setActiveOptionIndex(-1);
      return;
    }

    if (event.key === "Home" || event.key === "End") {
      if (visibleOptions.length === 0) return;

      event.preventDefault();
      setActiveOptionIndex(
        event.key === "Home" ? 0 : visibleOptions.length - 1,
      );
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (visibleOptions.length === 0) return;

      setActiveOptionIndex((currentIndex) =>
        event.key === "ArrowDown"
          ? currentIndex < 0
            ? 0
            : (currentIndex + 1) % visibleOptions.length
          : currentIndex < 0
            ? visibleOptions.length - 1
            : (currentIndex - 1 + visibleOptions.length)
              % visibleOptions.length,
      );
      return;
    }

    if (event.key === "Enter" && visibleOptions.length > 0) {
      event.preventDefault();

      const optionIndex =
        activeOptionIndex >= 0
        && activeOptionIndex < visibleOptions.length
          ? activeOptionIndex
          : 0;

      toggle(visibleOptions[optionIndex]);
    }
  };

  useEffect(() => {
    if (activeOptionIndex < 0) return;

    const active = document
      .getElementById(optionsId)
      ?.querySelector<HTMLElement>(
        "[data-keyboard-option].keyboard-active",
      );

    active?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "auto",
    });
  }, [activeOptionIndex, optionsId, optionQuery]);

  return (
    <details
      data-dropdown
      name="portal-dropdown"
      className="chain-multiselect sales-margin-multiselect"
    >
      <summary>
        <span>
          {label}
          <strong>{selectionLabel}</strong>
        </span>
        <ChevronDown />
      </summary>

      <div
        id={optionsId}
        className="chain-options sales-margin-multiselect-options"
      >
        <div className="sales-margin-option-search">
          <Search aria-hidden="true" />
          <input
            value={optionQuery}
            onChange={(event) => {
              setOptionQuery(event.target.value);
              setActiveOptionIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
            role="combobox"
            aria-autocomplete="list"
            aria-controls={optionsId}
            aria-expanded="true"
            placeholder={`Buscar ${label.toLocaleLowerCase("es")}`}
            aria-label={`Buscar ${label.toLocaleLowerCase("es")}`}
          />
        </div>

        {!locked && selectionMode === "multiple" && (
          <button
            type="button"
            className={selected.length === 0 ? "active" : ""}
            onClick={() => onChange([])}
          >
            {emptySelectionLabel ?? allLabel}
          </button>
        )}

        {visibleOptions.map((option, index) => (
          <label
            key={option}
            data-keyboard-option
            className={
              activeOptionIndex === index ? "keyboard-active" : ""
            }
            onMouseEnter={() => setActiveOptionIndex(index)}
          >
            <input
              type={selectionMode === "single" ? "radio" : "checkbox"}
              name={selectionMode === "single" ? optionsId : undefined}
              checked={selected.includes(option)}
              disabled={locked}
              onChange={() => toggle(option)}
            />
            {optionLabel(option)}
          </label>
        ))}

        {visibleOptions.length === 0 && (
          <small className="sales-margin-option-empty">
            Sin coincidencias
          </small>
        )}
      </div>
    </details>
  );
}
