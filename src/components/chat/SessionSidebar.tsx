"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  SquarePenIcon,
  SearchIcon,
  MessageCircleIcon,
  SettingsIcon,
  ZapIcon,
  XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */
interface SessionInfo {
  sessionId: string;
  summary: string;
  lastModified: number;
  firstPrompt?: string;
  customTitle?: string;
}

interface SessionSidebarProps {
  activeSessionId?: string;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => void;
  watchKey?: string;
}

type Group = "Today" | "Yesterday" | "This week" | "This month" | "Older";
const GROUP_ORDER: Group[] = ["Today", "Yesterday", "This week", "This month", "Older"];

/* ── Helpers ───────────────────────────────────────────────────────────── */
function relativeTime(ms: number): string {
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getGroup(ms: number): Group {
  const days = (Date.now() - ms) / 86_400_000;
  if (days < 1) return "Today";
  if (days < 2) return "Yesterday";
  if (days < 7) return "This week";
  if (days < 30) return "This month";
  return "Older";
}

/* ── Sub-components ─────────────────────────────────────────────────────── */

/** Animated skeleton row while sessions load */
function SkeletonRow({ width }: { width: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-3 py-2.5">
      <div className="size-5 shrink-0 rounded-md bg-white/6 animate-pulse" />
      <div className={cn("h-2.5 rounded-full bg-white/6 animate-pulse", width)} />
    </div>
  );
}

/** The logo mark */
function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="8" fill="oklch(0.68 0.22 278 / 0.15)" />
      <path
        d="M10 22L16 8L22 22M13 18H19"
        stroke="oklch(0.78 0.22 278)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ── Main component ─────────────────────────────────────────────────────── */
export function SessionSidebar({
  activeSessionId,
  onSelectSession,
  onNewChat,
  watchKey,
}: SessionSidebarProps) {
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const fetchSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSessions(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchSessions(); }, [fetchSessions, watchKey]);

  /* Filter by search query */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const title = (s.customTitle || s.summary || s.firstPrompt || "").toLowerCase();
      return title.includes(q);
    });
  }, [sessions, query]);

  /* Group */
  const grouped = useMemo(() => {
    const g = GROUP_ORDER.reduce<Record<Group, SessionInfo[]>>(
      (acc, k) => ({ ...acc, [k]: [] }),
      {} as Record<Group, SessionInfo[]>
    );
    for (const s of filtered) g[getGroup(s.lastModified)].push(s);
    return g;
  }, [filtered]);

  return (
    <aside
      className="flex h-full w-full flex-col"
      style={{ background: "oklch(0.105 0.018 265)" }}
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="shrink-0 px-4 pt-5 pb-4">
        {/* Logo + title */}
        <div className="flex items-center gap-3 mb-5">
          <LogoMark size={32} />
          <div>
            <p className="text-[15px] font-semibold leading-tight text-foreground tracking-tight">
              Claude
            </p>
            <div className="flex items-center gap-1 mt-0.5">
              <ZapIcon size={9} className="text-primary/70" />
              <span className="text-[10px] text-primary/70 font-medium">Agent SDK</span>
            </div>
          </div>
        </div>

        {/* New chat */}
        <button
          type="button"
          onClick={onNewChat}
          className={cn(
            "group flex w-full items-center justify-center gap-2 rounded-xl py-2.5 px-4",
            "bg-primary text-primary-foreground text-sm font-semibold",
            "shadow-[0_2px_16px_oklch(0.68_0.22_278/0.35)]",
            "hover:bg-primary/90 hover:shadow-[0_2px_24px_oklch(0.68_0.22_278/0.5)]",
            "active:scale-[0.97] transition-all duration-150"
          )}
        >
          <SquarePenIcon size={14} className="shrink-0" />
          New conversation
        </button>
      </div>

      {/* ── Search ─────────────────────────────────────────────── */}
      <div className="shrink-0 px-3 pb-3">
        <div className="relative">
          <SearchIcon
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/40 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations…"
            className={cn(
              "w-full rounded-lg border border-white/6 bg-white/4",
              "pl-8 pr-8 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/35",
              "outline-none focus:border-primary/30 focus:bg-white/6 transition-colors"
            )}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
            >
              <XIcon size={11} />
            </button>
          )}
        </div>
      </div>

      {/* ── Section divider ────────────────────────────────────── */}
      <div className="mx-3 shrink-0 h-px bg-white/6" />

      {/* ── Session list ───────────────────────────────────────── */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">

        {/* Loading skeletons */}
        {isLoading && sessions.length === 0 ? (
          <div className="pt-1">
            {["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-4/5"].map((w, i) => (
              <SkeletonRow key={i} width={w} />
            ))}
          </div>
        ) : error ? (
          <p className="px-3 py-6 text-center text-xs text-destructive/60">{error}</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white/4">
              <MessageCircleIcon size={16} className="text-muted-foreground/30" />
            </div>
            <p className="text-xs text-muted-foreground/45 max-w-[150px] leading-relaxed">
              {query ? "No conversations match your search" : "No conversations yet.\nStart a new chat!"}
            </p>
          </div>
        ) : (
          GROUP_ORDER.map((group) => {
            const items = grouped[group];
            if (!items.length) return null;
            return (
              <section key={group} className="mb-5 last:mb-2">
                {/* Group label */}
                <div className="flex items-center gap-2 px-2 mb-1">
                  <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground/35">
                    {group}
                  </span>
                  <div className="h-px flex-1 bg-white/4" />
                </div>

                {/* Items */}
                <div className="flex flex-col gap-0.5">
                  {items.map((session) => {
                    const isActive = session.sessionId === activeSessionId;
                    const title =
                      session.customTitle || session.summary || session.firstPrompt || "Untitled";
                    return (
                      <SessionItem
                        key={session.sessionId}
                        title={title}
                        time={relativeTime(session.lastModified)}
                        isActive={isActive}
                        onClick={() => onSelectSession(session.sessionId)}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <div className="shrink-0 border-t border-white/6 px-3 py-3">
        <div className="flex items-center gap-2.5 rounded-xl px-2 py-2 text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/4 transition-colors cursor-default">
          <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-white/6">
            <SettingsIcon size={11} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium truncate text-foreground/70">Claude Agent</p>
            <p className="text-[9px] text-muted-foreground/40 font-mono truncate">claude-sonnet-4-5</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* ── Session item ───────────────────────────────────────────────────────── */
function SessionItem({
  title,
  time,
  isActive,
  onClick,
}: {
  title: string;
  time: string;
  isActive: boolean;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all duration-100",
        isActive
          ? "bg-primary/15 text-foreground ring-1 ring-primary/20"
          : "text-muted-foreground/70 hover:bg-white/5 hover:text-foreground/85"
      )}
    >
      {/* Active indicator bar */}
      {isActive && (
        <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_6px_oklch(0.68_0.22_278/0.8)]" />
      )}

      {/* Icon */}
      <MessageCircleIcon
        size={13}
        className={cn(
          "shrink-0 transition-colors",
          isActive ? "text-primary" : "text-muted-foreground/30 group-hover:text-muted-foreground/60"
        )}
      />

      {/* Text */}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[12px] font-medium leading-snug">{title}</span>
        <span
          className={cn(
            "text-[10px] leading-none transition-all duration-150 mt-0.5",
            hovered || isActive
              ? "text-muted-foreground/50 opacity-100 max-h-4"
              : "opacity-0 max-h-0"
          )}
        >
          {time}
        </span>
      </span>
    </button>
  );
}
