"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { inputClass } from "./feedback";

type Option = {
  value: string;
  label: string;
};

export default function SelectField({
  name,
  label,
  options,
  defaultValue,
  value,
  onChange,
  error
}: {
  name: string;
  label: string;
  options: Option[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  error?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const [selected, setSelected] = useState(
    defaultValue ?? options[0]?.value ?? ""
  );

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [search, setSearch] = useState("");

  const current = value ?? selected;

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return options;

    return options.filter((option) =>
      option.label.toLowerCase().includes(query)
    );
  }, [options, search]);

  const selectedOption = options.find((option) => option.value === current);

  useEffect(() => {
    const element = root.current;

    const reset = () => {
      setSelected(defaultValue ?? options[0]?.value ?? "");
      setSearch("");
      setOpen(false);
    };

    const outside = (event: PointerEvent) => {
      if (!element?.contains(event.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };

    element?.closest("form")?.addEventListener("reset", reset);
    document.addEventListener("pointerdown", outside);

    return () => {
      element?.closest("form")?.removeEventListener("reset", reset);
      document.removeEventListener("pointerdown", outside);
    };
  }, [defaultValue, options]);

  useEffect(() => {
    if (!open) return;

    requestAnimationFrame(() => {
      searchInput.current?.focus();
    });
  }, [open]);

  function closeDropdown() {
    setOpen(false);
    setSearch("");
  }

  function choose(index: number) {
    const option = filteredOptions[index];

    if (!option) return;

    setSelected(option.value);
    onChange?.(option.value);

    closeDropdown();

    requestAnimationFrame(() => {
      trigger.current?.focus();
    });
  }

  return (
    <div
      ref={root}
      className="relative space-y-1.5"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          closeDropdown();
        }
      }}
    >
      <label
        id={`${id}-label`}
        htmlFor={id}
        className="block text-sm font-medium"
      >
        {label}
      </label>

      <input type="hidden" name={name} value={current} />

      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-activedescendant={
          open && filteredOptions[active] ? `${id}-option-${active}` : undefined
        }
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${inputClass} flex items-center justify-between gap-3 text-left text-base`}
        onClick={() => {
          setOpen((previous) => !previous);
          setSearch("");
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();

            setOpen(true);

            setActive((index) => {
              const lastIndex = Math.max(filteredOptions.length - 1, 0);

              if (event.key === "Home") return 0;
              if (event.key === "End") return lastIndex;

              return Math.max(
                0,
                Math.min(
                  lastIndex,
                  index + (event.key === "ArrowDown" ? 1 : -1)
                )
              );
            });
          } else if (event.key === "Escape") {
            event.preventDefault();
            closeDropdown();
          }
        }}
      >
        <span id={`${id}-value`}>
          {selectedOption?.label ?? "Select an option"}
        </span>

        <span aria-hidden="true">⌄</span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 rounded-xl border border-border bg-surface p-1.5 shadow-xl">
          <div className="p-1.5">
            <input
              ref={searchInput}
              type="search"
              value={search}
              placeholder={`Search ${label.toLowerCase()}...`}
              className={inputClass}
              onChange={(event) => {
                setSearch(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();

                  setActive((index) =>
                    Math.min(index + 1, Math.max(filteredOptions.length - 1, 0))
                  );
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();

                  setActive((index) => Math.max(index - 1, 0));
                } else if (event.key === "Enter" && filteredOptions.length) {
                  event.preventDefault();
                  choose(active);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  closeDropdown();
                  trigger.current?.focus();
                }
              }}
            />
          </div>

          <ul
            id={`${id}-options`}
            role="listbox"
            aria-labelledby={`${id}-label`}
            className="max-h-60 overflow-y-auto p-1"
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => (
                <li
                  // key={option.value}
                  key={`${id}-option-${index}`}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={current === option.value}
                  className={`flex min-h-12 cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-base ${
                    active === index
                      ? "bg-primary-soft text-primary"
                      : "text-ink"
                  }`}
                  onPointerMove={() => setActive(index)}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(index)}
                >
                  {option.label}

                  {current === option.value && (
                    <span aria-hidden="true">✓</span>
                  )}
                </li>
              ))
            ) : (
              <li className="px-3 py-4 text-center text-sm text-muted">
                No bank found
              </li>
            )}
          </ul>
        </div>
      )}

      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
