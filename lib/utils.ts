import { icons, type IconKey } from "@/constants/icons";
import dayjs from "dayjs";
import type { ImageSourcePropType } from "react-native";

export const SERVICE_ICON_KEYS: IconKey[] = [
    "spotify",
    "notion",
    "figma",
    "adobe",
    "github",
    "claude",
    "canva",
    "openai",
    "dropbox",
    "medium",
];

export const SUBSCRIPTION_CATEGORIES = [
    "Design",
    "Developer Tools",
    "AI Tools",
    "Entertainment",
    "Productivity",
    "Cloud",
    "Other",
] as const;

export const SUBSCRIPTION_COLORS = [
    "#f5c542",
    "#e8def8",
    "#b8d4e3",
    "#b8e8d0",
    "#fde2d8",
    "#fff8e7",
] as const;

export const resolveSubscriptionIcon = (iconKey?: string | null): ImageSourcePropType => {
    if (!iconKey) return icons.wallet;
    const normalized = iconKey.trim().toLowerCase() as IconKey;
    if (normalized in icons) {
        return icons[normalized];
    }
    return icons.wallet;
};

export const formatCurrency = (value: number, currency = "VND"): string => {
    const normalizedCurrency = currency?.trim() || "VND";
    const isVnd =
        normalizedCurrency === "VND" ||
        normalizedCurrency === "đ" ||
        normalizedCurrency === "₫";
    const isoCode = isVnd ? "VND" : normalizedCurrency.toUpperCase();
    const digits = isVnd ? 0 : 2;
    const locale = isVnd ? "vi-VN" : "en-US";

    try {
        return new Intl.NumberFormat(locale, {
            style: "currency",
            currency: isoCode,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        }).format(value);
    } catch {
        const formatted = value
            .toFixed(digits)
            .replace(".", ",")
            .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

        return `${formatted} ${isVnd ? "₫" : normalizedCurrency}`;
    }
};

export const formatSubscriptionDateTime = (value?: string): string => {
    if (!value) return "Not provided";
    const parsedDate = dayjs(value);
    return parsedDate.isValid() ? parsedDate.format("DD/MM/YYYY") : "Not provided";
};

export const formatStatusLabel = (value?: string): string => {
    if (!value) return "Unknown";
    return value.charAt(0).toUpperCase() + value.slice(1);
};

