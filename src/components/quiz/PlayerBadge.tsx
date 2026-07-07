import { usePlayer } from "@/lib/player";
import { useLang } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";

export function PlayerBadge() {
  const { player, signOut } = usePlayer();
  const { t } = useLang();
  if (!player) return null;
  const inner = (
    <>
      {player.avatar_url
        ? <img src={player.avatar_url} alt={player.nickname} className="size-7 rounded-full" referrerPolicy="no-referrer" />
        : <span className="text-2xl">{player.avatar}</span>}
      <span className="font-semibold pr-1 max-w-[10ch] truncate">{player.nickname}</span>
      {player.isGuest && (
        <span className="text-[10px] font-bold bg-secondary/25 text-secondary-foreground rounded-full px-1.5 py-0.5 uppercase tracking-wide">
          Guest
        </span>
      )}
      {player.current_streak > 0 && (
        <span className="text-xs font-bold bg-primary/15 text-primary rounded-full px-2 py-0.5">
          🔥 {player.current_streak}
        </span>
      )}
    </>
  );
  return (
    <div className="flex items-center gap-2">
      {player.isGuest ? (
        <div className="flex items-center gap-2 rounded-full bg-card border-2 border-border px-2 py-1 shadow-playful-sm">{inner}</div>
      ) : (
        <Link to="/profile" className="flex items-center gap-2 rounded-full bg-card border-2 border-border px-2 py-1 shadow-playful-sm">{inner}</Link>
      )}
      <button onClick={signOut} className="text-xs text-muted-foreground hover:text-foreground underline" title={t("signOut")}>
        {t("signOut")}
      </button>
    </div>
  );
}
