import Constants from "expo-constants";
import { Platform } from "react-native";

export type BillingCycle = "Weekly" | "Monthly" | "Quarterly" | "Yearly";
export type SubscriptionStatus = "active" | "paused" | "cancelled";

export interface HealthResponse {
    status: string;
    timestamp: string;
}

export interface BackendUserResponse {
    userId: string;
    sessionId: string | null;
    email: string | null;
    issuer: string | null;
}

export interface ApiSubscription {
    id: string;
    icon: string | null;
    name: string;
    plan: string | null;
    category: string | null;
    paymentMethod: string | null;
    status: SubscriptionStatus;
    startDate: string;
    price: number;
    currency: string;
    billing: BillingCycle;
    renewalDate: string;
    color: string | null;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface ApiUpcomingSubscription {
    id: string;
    icon: string | null;
    name: string;
    price: number;
    currency: string;
    daysLeft: number;
    renewalDate: string;
    billing: BillingCycle;
    color: string | null;
}

export interface CategorySpend {
    category: string;
    count: number;
    monthlySpend: number;
    percentage: number;
}

export interface SubscriptionSummary {
    totalMonthlySpend: number;
    totalYearlySpend: number;
    activeTotalPrice: number;
    nextRenewalDate: string | null;
    currency: string;
    totalCount: number;
    activeCount: number;
    pausedCount: number;
    cancelledCount: number;
    categoryBreakdown: CategorySpend[];
}

export interface SubscriptionQueryFilters {
    status?: SubscriptionStatus;
    category?: string;
    billing?: BillingCycle;
    search?: string;
}

export interface SubscriptionCreatePayload {
    icon?: string | null;
    name: string;
    plan?: string | null;
    category?: string | null;
    paymentMethod?: string | null;
    status?: SubscriptionStatus;
    startDate?: string;
    price: number;
    currency?: string;
    billing: BillingCycle;
    renewalDate?: string;
    color?: string | null;
}

export interface SubscriptionUpdatePayload {
    icon?: string | null;
    name?: string;
    plan?: string | null;
    category?: string | null;
    paymentMethod?: string | null;
    status?: SubscriptionStatus;
    startDate?: string;
    price?: number;
    currency?: string;
    billing?: BillingCycle;
    renewalDate?: string;
    color?: string | null;
}

export interface ApiErrorBody {
    timestamp?: string;
    status?: number;
    error?: string;
    message?: string;
    path?: string;
    fieldErrors?: Record<string, string> | null;
}

export class ApiError extends Error {
    readonly status: number;
    readonly fieldErrors: Record<string, string> | null;
    readonly path?: string;

    constructor(
        message: string,
        status: number,
        fieldErrors: Record<string, string> | null = null,
        path?: string
    ) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.fieldErrors = fieldErrors;
        this.path = path;
    }
}

export type GetAuthToken = () => Promise<string | null>;

const DEFAULT_API_PORT = 8080;
const REQUEST_TIMEOUT_MS = 15_000;

function extractHostFromUri(uri?: string | null): string | null {
    if (!uri) return null;
    const withoutScheme = uri.replace(/^[a-z]+:\/\//i, "");
    const hostPort = withoutScheme.split("/")[0];
    if (!hostPort) return null;
    const host = hostPort.split(":")[0]?.trim();
    return host || null;
}

const PRIVATE_DEV_HOST_PATTERNS = [
    /^localhost$/i,
    /^127\.0\.0\.1$/,
    /^10\.0\.2\.2$/,
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
    /^192\.168\.\d{1,3}\.\d{1,3}$/,
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/,
];

function isLocalDevHttpUrl(url: string): boolean {
    if (!__DEV__ || !/^http:\/\//i.test(url)) {
        return false;
    }
    const host = extractHostFromUri(url);
    if (!host) return false;
    return PRIVATE_DEV_HOST_PATTERNS.some((pattern) => pattern.test(host));
}

export function isAllowedApiBaseUrl(url: string): boolean {
    if (/^https:\/\//i.test(url)) {
        return true;
    }
    return isLocalDevHttpUrl(url);
}

export function resolveApiBaseUrl(): string {
    const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
    if (configured) {
        return configured.replace(/\/+$/, "");
    }

    if (!__DEV__) {
        return "";
    }

    if (Platform.OS === "web") {
        return `http://localhost:${DEFAULT_API_PORT}`;
    }

    const expoHost = extractHostFromUri(Constants.expoConfig?.hostUri);
    if (expoHost && expoHost !== "localhost" && expoHost !== "127.0.0.1") {
        return `http://${expoHost}:${DEFAULT_API_PORT}`;
    }

    if (Platform.OS === "android") {
        return `http://10.0.2.2:${DEFAULT_API_PORT}`;
    }

    return `http://localhost:${DEFAULT_API_PORT}`;
}

export const API_BASE_URL = resolveApiBaseUrl();

function sanitizeBackendErrorMessage(message?: string | null, status?: number): string {
    const trimmed = message?.trim();
    if (trimmed && !/clerk/i.test(trimmed)) {
        return trimmed;
    }

    if (status === 401) {
        return "Your session expired or could not be verified. Please sign in again.";
    }
    if (status === 403) {
        return "You do not have permission to perform this action.";
    }
    if (status === 404) {
        return "The requested subscription could not be found.";
    }
    if (status && status >= 500) {
        return "The server encountered an error. Please try again in a moment.";
    }
    return "Unable to reach the server. Check that your backend is running and try again.";
}

interface RequestOptions {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    requiresAuth?: boolean;
    getToken?: GetAuthToken;
}

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = "GET", body, requiresAuth = true, getToken } = options;

    if (!API_BASE_URL) {
        throw new ApiError(
            "Backend API URL is not configured. Set EXPO_PUBLIC_API_URL to an HTTPS endpoint.",
            0
        );
    }

    if (requiresAuth && !isAllowedApiBaseUrl(API_BASE_URL)) {
        throw new ApiError(
            "Refusing to send authentication credentials over an insecure URL. Configure an HTTPS EXPO_PUBLIC_API_URL.",
            0
        );
    }

    const headers: Record<string, string> = {
        Accept: "application/json",
    };

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    if (requiresAuth) {
        if (!getToken) {
            throw new ApiError("Authentication session is not ready.", 401);
        }
        const token = await getToken();
        if (!token) {
            throw new ApiError(
                "Authentication session is unavailable. Please sign in again.",
                401
            );
        }
        headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: Response;
    let text = "";
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        });

        if (response.status === 204) {
            return undefined as T;
        }

        text = await response.text();
    } catch (error) {
        const isAbort = error instanceof Error && error.name === "AbortError";
        throw new ApiError(
            isAbort
                ? "The request timed out. Make sure the backend server is reachable."
                : `Cannot connect to backend at ${API_BASE_URL}. Make sure the server is running.`,
            0
        );
    } finally {
        clearTimeout(timeoutId);
    }

    let parsed: unknown = null;
    if (text) {
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = null;
        }
    }

    if (!response.ok) {
        const errorBody = (parsed ?? {}) as ApiErrorBody;
        throw new ApiError(
            sanitizeBackendErrorMessage(errorBody.message, response.status),
            response.status,
            errorBody.fieldErrors ?? null,
            errorBody.path
        );
    }

    return parsed as T;
}

function buildQueryString(params: Record<string, string | number | undefined>): string {
    const entries = Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== ""
    );
    if (entries.length === 0) return "";
    const query = entries
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
        .join("&");
    return `?${query}`;
}

export function checkBackendHealth(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>("/api/v1/health", { requiresAuth: false });
}

export function fetchBackendCurrentUser(getToken: GetAuthToken): Promise<BackendUserResponse> {
    return apiRequest<BackendUserResponse>("/api/v1/auth/me", { getToken });
}

export function fetchSubscriptions(
    getToken: GetAuthToken,
    filters?: SubscriptionQueryFilters
): Promise<ApiSubscription[]> {
    const query = buildQueryString({
        status: filters?.status,
        category: filters?.category,
        billing: filters?.billing,
        search: filters?.search?.trim() || undefined,
    });
    return apiRequest<ApiSubscription[]>(`/api/v1/subscriptions${query}`, { getToken });
}

export function fetchUpcomingSubscriptions(
    getToken: GetAuthToken,
    days = 30
): Promise<ApiUpcomingSubscription[]> {
    const query = buildQueryString({ days });
    return apiRequest<ApiUpcomingSubscription[]>(`/api/v1/subscriptions/upcoming${query}`, {
        getToken,
    });
}

export function fetchSubscriptionSummary(
    getToken: GetAuthToken
): Promise<SubscriptionSummary> {
    return apiRequest<SubscriptionSummary>("/api/v1/subscriptions/summary", { getToken });
}

export function fetchSubscriptionById(
    getToken: GetAuthToken,
    id: string
): Promise<ApiSubscription> {
    return apiRequest<ApiSubscription>(
        `/api/v1/subscriptions/${encodeURIComponent(id)}`,
        { getToken }
    );
}

export function createSubscriptionApi(
    getToken: GetAuthToken,
    payload: SubscriptionCreatePayload
): Promise<ApiSubscription> {
    return apiRequest<ApiSubscription>("/api/v1/subscriptions", {
        method: "POST",
        body: payload,
        getToken,
    });
}

export function replaceSubscriptionApi(
    getToken: GetAuthToken,
    id: string,
    payload: SubscriptionUpdatePayload
): Promise<ApiSubscription> {
    return apiRequest<ApiSubscription>(
        `/api/v1/subscriptions/${encodeURIComponent(id)}`,
        {
            method: "PUT",
            body: payload,
            getToken,
        }
    );
}

export function updateSubscriptionApi(
    getToken: GetAuthToken,
    id: string,
    payload: SubscriptionUpdatePayload
): Promise<ApiSubscription> {
    return apiRequest<ApiSubscription>(
        `/api/v1/subscriptions/${encodeURIComponent(id)}`,
        {
            method: "PATCH",
            body: payload,
            getToken,
        }
    );
}

export function updateSubscriptionStatusApi(
    getToken: GetAuthToken,
    id: string,
    status: SubscriptionStatus
): Promise<ApiSubscription> {
    return apiRequest<ApiSubscription>(
        `/api/v1/subscriptions/${encodeURIComponent(id)}/status`,
        {
            method: "PATCH",
            body: { status },
            getToken,
        }
    );
}

export function cancelSubscriptionApi(
    getToken: GetAuthToken,
    id: string
): Promise<ApiSubscription> {
    return apiRequest<ApiSubscription>(
        `/api/v1/subscriptions/${encodeURIComponent(id)}/cancel`,
        {
            method: "PATCH",
            getToken,
        }
    );
}

export function deleteSubscriptionApi(getToken: GetAuthToken, id: string): Promise<void> {
    return apiRequest<void>(`/api/v1/subscriptions/${encodeURIComponent(id)}`, {
        method: "DELETE",
        getToken,
    });
}
