import type { Theme } from "../storage";
import { BrandMark, MoonIcon, SunIcon } from "./Icons";
import { SearchBar } from "./SearchBar";

interface Props {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  showCompactSearch: boolean;
  loading: boolean;
  onSearch: (region: string, name: string, tag: string) => void;
  onGoHome: () => void;
}

export function TopNav({ theme, onThemeChange, showCompactSearch, loading, onSearch, onGoHome }: Props) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex min-h-[54px] w-full max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-2 sm:flex-nowrap sm:px-5">
        <button
          type="button"
          aria-label="StatCheck"
          onClick={onGoHome}
          className="order-1 inline-flex shrink-0 cursor-pointer items-center gap-2 text-left"
        >
          <BrandMark />
          <span className="text-[17px] font-extrabold tracking-tight text-ink leading-none">
            Stat<span className="text-brand">Check</span>
          </span>
        </button>

        {showCompactSearch && (
          <div className="order-3 w-full sm:order-2 sm:ml-auto sm:w-auto">
            <SearchBar variant="compact" loading={loading} onSearch={onSearch} />
          </div>
        )}

        <div
          role="group"
          aria-label="Theme"
          className="order-2 inline-flex shrink-0 gap-0.5 rounded-[6px] border border-line bg-recessed p-0.5 sm:order-3"
        >
          <button
            type="button"
            aria-pressed={theme === "light"}
            onClick={() => onThemeChange("light")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold ${
              theme === "light" ? "bg-surface text-ink" : "text-ink-2 hover:text-ink"
            }`}
          >
            <SunIcon />
            Light
          </button>
          <button
            type="button"
            aria-pressed={theme === "dark"}
            onClick={() => onThemeChange("dark")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold ${
              theme === "dark" ? "bg-surface text-ink" : "text-ink-2 hover:text-ink"
            }`}
          >
            <MoonIcon />
            Dark
          </button>
        </div>
      </div>
    </header>
  );
}
