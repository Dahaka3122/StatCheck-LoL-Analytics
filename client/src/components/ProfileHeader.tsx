import { profileIcon } from "../ddragon";
import { regionLabel, timeAgo } from "../format";
import type { Profile } from "../types";
import { RefreshIcon, StarIcon } from "./Icons";

interface Props {
  profile: Profile;
  version: string;
  updatedAt?: number;
  isFavorite?: boolean;
  isRefreshing?: boolean;
  onToggleFavorite?: () => void;
  onRefresh?: () => void;
}

export function ProfileHeader({
  profile,
  version,
  updatedAt,
  isFavorite = false,
  isRefreshing = false,
  onToggleFavorite,
  onRefresh,
}: Props) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3.5 border-b border-line bg-surface px-5 py-4">
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="relative h-16 w-16 shrink-0">
          <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-[6px] border-2 border-gold bg-recessed text-lg font-extrabold text-gold">
            <span>{profile.gameName.charAt(0).toUpperCase()}</span>
            <img
              src={profileIcon(version, profile.profileIconId)}
              alt="Profile icon"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-line bg-recessed px-2 text-[10px] font-bold text-ink">
            {profile.level}
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="truncate text-[22px] font-extrabold tracking-tight text-ink">
            {profile.gameName}
            <span className="ml-1 text-base font-medium text-muted">#{profile.tagLine}</span>
          </h1>
          <p className="text-xs text-muted">
            {regionLabel(profile.region)}
            {updatedAt ? ` · Updated ${timeAgo(updatedAt)}` : ""}
          </p>
        </div>
      </div>

      {(onToggleFavorite || onRefresh) && (
        <div className="flex items-center gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              aria-pressed={isFavorite}
              onClick={onToggleFavorite}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 text-xs font-semibold ${
                isFavorite
                  ? "border-gold bg-gold-soft text-gold"
                  : "border-line bg-recessed text-ink hover:border-brand"
              }`}
            >
              <StarIcon filled={isFavorite} />
              <span>{isFavorite ? "Favorited" : "Favorite"}</span>
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={onRefresh}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-line bg-recessed px-3 text-xs font-semibold text-ink hover:border-brand disabled:opacity-60"
            >
              <RefreshIcon spinning={isRefreshing} />
              <span>{isRefreshing ? "Refreshing…" : "Refresh"}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
