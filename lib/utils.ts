import dayjs from "dayjs";

export const formatCurrency = (value: number, currency = "VND"): string => {
    const digits = 0;

    try {
        return new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        }).format(value);
    } catch {
        const formatted = value
            .toFixed(digits)
            .replace(".", ",")
            .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

        return `${formatted} ${currency === "VND" ? "₫" : currency}`;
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

