"use client";

import { useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CheckCircle2Icon,
  LoaderCircleIcon,
  XCircleIcon,
  WrenchIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { ToolCall } from "@/types/chat";

interface ToolCallCardProps {
  tool: ToolCall;
  className?: string;
}

const STATUS_CONFIG = {
  running: {
    icon: <LoaderCircleIcon size={12} className="animate-spin text-amber-400" />,
    label: "Running",
    badge: "bg-amber-400/10 text-amber-400 border-amber-400/20",
    bar: "bg-amber-400",
  },
  complete: {
    icon: <CheckCircle2Icon size={12} className="text-emerald-400" />,
    label: "Done",
    badge: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    bar: "bg-emerald-400",
  },
  error: {
    icon: <XCircleIcon size={12} className="text-red-400" />,
    label: "Error",
    badge: "bg-red-400/10 text-red-400 border-red-400/20",
    bar: "bg-red-400",
  },
};

export function ToolCallCard({ tool, className }: ToolCallCardProps) {
  const [open, setOpen] = useState(false);
  const cfg = STATUS_CONFIG[tool.status];
  const hasDetails = tool.input !== undefined || tool.output !== undefined;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-white/6 bg-white/3 text-xs font-mono transition-all",
        tool.status === "running" && "border-amber-400/15 bg-amber-400/4",
        tool.status === "complete" && "border-emerald-400/15 bg-emerald-400/4",
        className
      )}
    >
      {/* Coloured top bar */}
      <div className={cn("h-0.5 w-full", cfg.bar, tool.status === "running" && "animate-pulse")} />

      {/* Header */}
      <button
        type="button"
        onClick={() => hasDetails && setOpen((v) => !v)}
        disabled={!hasDetails}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-2 text-left",
          hasDetails && "cursor-pointer hover:bg-white/4 transition-colors"
        )}
      >
        <WrenchIcon size={11} className="shrink-0 text-muted-foreground/60" />
        <span className="flex-1 font-semibold text-foreground/80">{tool.name}</span>

        {/* Status badge */}
        <span className={cn("flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px]", cfg.badge)}>
          {cfg.icon}
          {cfg.label}
        </span>

        {hasDetails && (
          <span className="text-muted-foreground/40 ml-1">
            {open ? <ChevronDownIcon size={11} /> : <ChevronRightIcon size={11} />}
          </span>
        )}
      </button>

      {/* Details */}
      {open && hasDetails && (
        <div className="border-t border-white/6 divide-y divide-white/6">
          {tool.input !== undefined && (
            <div className="px-3 py-2.5">
              <p className="mb-1.5 text-[9px] font-sans font-semibold uppercase tracking-widest text-muted-foreground/40">
                Input
              </p>
              <pre className="overflow-x-auto whitespace-pre-wrap break-all leading-relaxed text-foreground/70 text-[11px]">
                {typeof tool.input === "string"
                  ? tool.input
                  : JSON.stringify(tool.input, null, 2)}
              </pre>
            </div>
          )}
          {tool.output !== undefined && (
            <div className="px-3 py-2.5">
              <p className="mb-1.5 text-[9px] font-sans font-semibold uppercase tracking-widest text-muted-foreground/40">
                Output
              </p>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all leading-relaxed text-foreground/70 text-[11px]">
                {tool.output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
