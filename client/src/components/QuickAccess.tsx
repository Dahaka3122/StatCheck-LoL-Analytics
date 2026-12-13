import { profileIcon } from "../ddragon";
import { formatTier, regionLabel } from "../format";
import type { FavoriteProfile, RecentSearch } from "../storage";
import { CloseIcon } from "./Icons";

interface Props {
  favorites: FavoriteProfile[];
  recent: RecentSearch[];
  version: string;
  onSelect: (region: string, name: string, tag: string) => void;
  onRemoveRecent: (index: number) => void;
}

export function QuickAccess({ favorites, recent, version, onSelect, onRemoveRecent }: Props) {
  return (
    <section
      aria-label="Saved profiles and recent searches"
      className="grid grid-cols-1 gap-6 border-t border-line pt-5 sm:grid-cols-[1.45fr_1fr]"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="text-[12.5px] font-bold text-ink">Saved profiles</h2>
        {favorites.length === 0 ? (
          <p className="py-1.5 text-xs text-muted">No saved profiles yet. Star a profile to pin it here.</p>
        ) : (
          <ul className="flex flex-col">
            {favorites.map((fav) => (
              <li key={`${fav.region}:${fav.puuid}`} className="border-t border-line first:border-t-0">
                <button
                  type="button"
                  onClick={() => onSelect(fav.region, fav.gameName, fav.tagLine)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded px-1.5 py-2 text-left hover:bg-row-hover"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="relative flex h-[26px] w-[26px] shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-recessed text-[11px] font-bold text-ink-2">
                      <span>{fav.gameName.charAt(0).toUpperCase()}</span>
                      <img
                        src={profileIcon(version, fav.profileIconId)}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    </span>
                    <span className="w-9 shrink-0 text-[11px] font-bold text-muted">
                      {regionLabel(fav.region)}
                    </span>
                    <span className="truncate text-[13px] font-semibold text-ink">
                      {fav.gameName}
                      <span className="font-medium text-muted">#{fav.tagLine}</span>
                    </span>
                  </span>
                  {fav.soloTier && (
                    <span className="shrink-0 whitespace-nowrap text-xs text-ink-2">
                      <strong className="font-bold text-gold">
                        {formatTier(fav.soloTier, fav.soloRank ?? "")}
                      </strong>
                      {fav.soloLp !== undefined && ` · ${fav.soloLp.toLocaleString("en-US")} LP`}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="text-[12.5px] font-bold text-ink">Recent searches</h2>
        {recent.length === 0 ? (
          <p className="py-1.5 text-xs text-muted">No recent searches yet.</p>
        ) : (
          <ul className="flex flex-col">
            {recent.map((item, i) => (
              <li
                key={`${item.region}:${item.name}#${item.tag}`}
                className="flex items-center justify-between gap-1.5 rounded border-t border-line px-1 py-1.5 first:border-t-0 hover:bg-row-hover"
              >
                <button
                  type="button"
                  onClick={() => onSelect(item.region, item.name, item.tag)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left text-[12.5px] font-semibold text-ink"
                >
                  <span className="w-9 shrink-0 text-[11px] font-bold text-muted">
                    {regionLabel(item.region)}
                  </span>
                  <span className="truncate">
                    {item.name}
                    <span className="font-medium text-muted">#{item.tag}</span>
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${item.name}#${item.tag}`}
                  onClick={() => onRemoveRecent(i)}
                  className="inline-flex h-[22px] w-[22px] shrink-0 cursor-pointer items-center justify-center rounded text-muted hover:bg-recessed hover:text-ink"
                >
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
