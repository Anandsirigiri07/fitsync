"use client";

import React from "react";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "FS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function UserAvatar({
  name,
  variant = "sage",
  size = "md",
}: {
  name: string;
  variant?: "sage" | "terracotta" | "amber";
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm"
      ? "w-7 h-7 text-[11px]"
      : size === "lg"
        ? "w-10 h-10 text-[13px]"
        : "w-9 h-9 text-[12px]";

  const toneClass =
    variant === "terracotta"
      ? "bg-terracotta-container text-on-terracotta-container border-terracotta-amber/30"
      : variant === "amber"
        ? "bg-amber-container text-on-amber-container border-amber-mid/30"
        : "bg-light-primary-container text-light-on-primary-container border-light-outline-variant";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full border font-label font-semibold shrink-0 ${sizeClass} ${toneClass}`}
    >
      {getInitials(name)}
    </span>
  );
}
