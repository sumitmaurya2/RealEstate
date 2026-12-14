import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | string | null | undefined, currency = "INR") {
  if (value === null || value === undefined || value === "") return "Price on request";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price on request";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatArea(value: number | string | null | undefined, unit = "sq.ft.") {
  if (value === null || value === undefined || value === "") return "Area on request";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Area on request";
  return `${new Intl.NumberFormat("en-IN").format(amount)} ${unit}`;
}

export function titleCase(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}
