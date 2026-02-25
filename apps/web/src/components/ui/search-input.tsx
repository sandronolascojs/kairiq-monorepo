/**
 * SearchInput — shared search input wrapper used across the app.
 *
 * Renders a rounded container with a Search icon on the left and an optional
 * clear (X) or submit button on the right. The inner <Input> has its own
 * border and background stripped so the container controls the visual chrome.
 *
 * Usage variants:
 *   - Filter (inline): onChange only, shows X to clear
 *   - Submit (form):   onSubmit, shows a Submit button
 */

"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// ─── Shared container + icon + stripped Input ─────────────────────────────────

interface BaseProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  autoComplete?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  /** Extra props forwarded to the <input> element */
  inputProps?: Omit<React.ComponentProps<"input">, "value" | "onChange" | "placeholder" | "ref">;
  /** Right-side slot — rendered after the input */
  right?: React.ReactNode;
  size?: "sm" | "md";
}

function SearchInputBase({
  value,
  onChange,
  placeholder,
  className,
  inputClassName,
  autoComplete = "off",
  inputRef,
  inputProps,
  right,
  size = "md",
}: BaseProps) {
  return (
    <div
      className={cn(
        "relative flex w-full items-center rounded-xl border bg-transparent dark:bg-input/30 shadow-sm",
        "transition-shadow focus-within:shadow-md focus-within:ring-2 focus-within:ring-ring/40",
        className,
      )}
    >
      <Search
        className={cn(
          "shrink-0 text-muted-foreground",
          size === "sm" ? "ml-3 h-3.5 w-3.5" : "ml-4 h-4 w-4",
        )}
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={cn(
          // Strip the Input primitive's own border, shadow and focus ring —
          // the container provides the border; background inherits from page.
          "border-0 bg-transparent dark:bg-transparent shadow-none focus-visible:ring-0",
          size === "sm" ? "pl-2 pr-2 py-5 text-sm" : "pl-3 pr-4 py-6 text-base",
          inputClassName,
        )}
        {...inputProps}
      />
      {right}
    </div>
  );
}

// ─── Variant 1: Filter input (inline, clear button) ───────────────────────────

export interface SearchFilterInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  size?: "sm" | "md";
}

export function SearchFilterInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
  inputRef,
  size = "sm",
}: SearchFilterInputProps) {
  return (
    <SearchInputBase
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={cn("rounded-lg", className)}
      inputRef={inputRef}
      size={size}
      right={
        value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="mr-2 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          // Reserve space so the input doesn't shift when the X appears
          <span className="mr-2 w-[28px] shrink-0" aria-hidden="true" />
        )
      }
    />
  );
}

// ─── Variant 2: Submit input (form, submit button on the right) ───────────────

export interface SearchSubmitInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void;
  placeholder?: string;
  isLoading?: boolean;
  className?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  announceId?: string;
  /** Right-side button — caller controls the full button to keep flexibility */
  submitButton: React.ReactNode;
}

export function SearchSubmitInput({
  value,
  onChange,
  onSubmit,
  placeholder,
  isLoading = false,
  className,
  inputRef,
  announceId,
  submitButton,
}: SearchSubmitInputProps) {
  return (
    <form onSubmit={onSubmit} role="search" aria-label="App Store search">
      <SearchInputBase
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={className}
        inputRef={inputRef}
        size="md"
        inputProps={{
          id: "app-search-input",
          "aria-label": "Search keyword",
          ...(announceId ? { "aria-controls": announceId } : {}),
          "aria-busy": isLoading,
        }}
        right={<div className="pr-2">{submitButton}</div>}
      />
    </form>
  );
}
