import { useState, type FormEvent } from "react";
import { parseRiotId } from "../api";
import { REGIONS } from "../types";
import { SearchIcon } from "./Icons";

interface Props {
  initialRegion?: string;
  loading?: boolean;
  variant?: "hero" | "compact";
  onSearch: (region: string, name: string, tag: string) => void;
}

export function SearchBar({ initialRegion = "euw1", loading = false, variant = "hero", onSearch }: Props) {
  const [region, setRegion] = useState(initialRegion);
  const [riotId, setRiotId] = useState("");
  const [error, setError] = useState<string>();
  const compact = variant === "compact";

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseRiotId(riotId);
    if (!parsed) {
      setError("Enter a Riot ID like Name#TAG");
      return;
    }
    setError(undefined);
    onSearch(region, parsed.name, parsed.tag);
  }

  return (
    <form onSubmit={submit} className={compact ? "relative w-full sm:w-auto" : "flex w-full flex-col gap-2"}>
      <div
        className={
          compact
            ? "flex h-8 w-full items-stretch overflow-hidden rounded-[6px] border border-line bg-canvas focus-within:border-brand sm:w-auto"
            : "flex h-12 w-full items-stretch overflow-hidden rounded-[6px] border border-line bg-surface focus-within:border-brand"
        }
      >
        <select
          aria-label="Region"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className={
            compact
              ? "cursor-pointer border-r border-line bg-recessed px-2 text-xs font-bold text-ink outline-none"
              : "cursor-pointer border-r border-line bg-recessed px-3 text-[13px] font-bold text-ink outline-none"
          }
        >
          {REGIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <input
          aria-label="Riot ID"
          value={riotId}
          onChange={(e) => setRiotId(e.target.value)}
          placeholder={compact ? "Name#TAG" : "Game Name#TAG"}
          className={
            compact
              ? "min-w-0 flex-1 bg-transparent px-2.5 text-xs font-medium text-ink outline-none placeholder:text-muted sm:w-36"
              : "min-w-0 flex-1 bg-transparent px-3.5 text-sm font-medium text-ink outline-none placeholder:text-muted"
          }
        />
        <button
          type="submit"
          disabled={loading}
          className={
            compact
              ? "inline-flex cursor-pointer items-center gap-1 bg-action px-3 text-xs font-bold text-on-action transition hover:brightness-105 disabled:opacity-60"
              : "inline-flex cursor-pointer items-center gap-1.5 bg-action px-5 text-[13.5px] font-bold text-on-action transition hover:brightness-105 disabled:opacity-60"
          }
        >
          {!compact && <SearchIcon />}
          {loading ? "Searching…" : "Search"}
        </button>
      </div>

      {!compact && (
        <p className="text-xs text-muted">
          All 17 Riot regions supported. Loads 10 matches initially, up to 100.
        </p>
      )}

      {error && (
        <p
          role="alert"
          className={
            compact
              ? "mt-1 text-xs font-medium text-defeat-text sm:absolute sm:right-0 sm:top-full sm:z-20 sm:whitespace-nowrap sm:rounded-[6px] sm:border sm:border-line sm:bg-surface sm:px-2.5 sm:py-1"
              : "text-xs font-semibold text-defeat-text"
          }
        >
          {error}
        </p>
      )}
    </form>
  );
}
