"use client";

import React from "react";
import Link from "next/link";
import { UserAvatar } from "@/components/UserAvatar";
import { useAuth } from "@/hooks/useAuth";
import type { UserRole } from "@/types/fitsync";

interface StitchTopNavProps {
  activePortal: UserRole;
  tooltipTitle: string;
  tooltipDescription: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  trainer: "Trainer",
  member: "Member",
};

const PORTAL_PILLS: Array<{ role: UserRole; label: string; idx: number }> = [
  { role: "admin", label: "Center Manager", idx: 0 },
  { role: "trainer", label: "Trainer Studio", idx: 1 },
  { role: "member", label: "Member Portal", idx: 2 },
];

export function StitchTopNav({
  activePortal,
  tooltipTitle,
  tooltipDescription,
}: StitchTopNavProps) {
  const { user, signOut } = useAuth();
  const activeIndex = PORTAL_PILLS.findIndex((p) => p.role === activePortal);
  const displayName = user?.name || "FitSync User";

  return (
    <header className="h-16 bg-light-surface border-b border-light-outline-variant px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left: Brand Wordmark + Breathing Leaf Icon */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span className="animate-breathe inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-primary-container text-sage-green border border-light-outline-variant">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            eco
          </span>
        </span>
        <span className="font-headline text-headline-md text-light-on-surface">
          FitSync AI
        </span>
      </div>

      {/* Center: Active Role Portal Indicator Pill */}
      <div className="hidden md:flex items-center gap-3">
        <span className="font-label text-label-md text-light-on-surface-variant">
          Portal:
        </span>
        <nav
          aria-label="Portal Status"
          className="relative inline-flex items-center p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant"
        >
          <div
            aria-hidden="true"
            className="absolute top-1 bottom-1 left-1 rounded-full bg-sage-green shadow-sm transition-transform duration-tab-slide ease-tab-slide"
            style={{
              width: "136px",
              transform: `translateX(${Math.max(0, activeIndex) * 136}px)`,
            }}
          />
          {PORTAL_PILLS.map((pill) => {
            const isCurrent = pill.role === activePortal;
            return (
              <span
                key={pill.role}
                aria-current={isCurrent ? "page" : undefined}
                className={`relative z-10 w-[136px] py-1.5 rounded-full text-center font-label text-label-md transition-colors duration-tab-slide ease-tab-slide flex items-center justify-center gap-1 ${
                  isCurrent
                    ? "text-light-on-primary font-semibold"
                    : "text-light-on-surface-variant/70"
                }`}
              >
                {!isCurrent ? (
                  <span
                    className="material-symbols-outlined text-[13px]"
                    aria-hidden="true"
                  >
                    lock
                  </span>
                ) : null}
                <span>{pill.label}</span>
              </span>
            );
          })}
        </nav>
      </div>

      {/* Right: Plans Link + User Badge + Sign Out */}
      <div className="flex items-center gap-2.5 shrink-0">
        <Link
          href={activePortal === "admin" ? "/admin?tab=subscriptions" : "/pricing"}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-primary-container border border-sage-green/40 font-label text-label-md text-sage-green font-semibold hover:bg-sage-green hover:text-light-on-primary transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            workspace_premium
          </span>
          <span className="hidden sm:inline">
            {activePortal === "admin" ? "Subscriptions & Graphs" : "AI Plans"}
          </span>
        </Link>

        <div className="relative group">
          <button
            type="button"
            className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant hover:shadow-sm transition-shadow duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-green"
          >
            <UserAvatar name={displayName} size="sm" />
            <span className="font-label text-label-md text-light-on-surface hidden sm:inline">
              {displayName} • {ROLE_LABELS[activePortal]}
            </span>
          </button>
          <div
            role="tooltip"
            className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-state-change ease-state-change absolute right-0 top-full mt-2 w-64 p-3 rounded-lg bg-light-surface border border-light-outline-variant shadow-md z-40"
          >
            <p className="font-title text-title-md text-light-on-surface">
              {tooltipTitle}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              {tooltipDescription}
            </p>
            {user?.email ? (
              <p className="font-label text-label-sm text-light-on-surface-variant mt-1.5 truncate">
                {user.email}
              </p>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut("/login")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            logout
          </span>
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
