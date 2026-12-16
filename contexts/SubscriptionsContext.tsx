import {
    ApiError,
    type ApiSubscription,
    type ApiUpcomingSubscription,
    cancelSubscriptionApi,
    createSubscriptionApi,
    deleteSubscriptionApi,
    fetchSubscriptionById,
    fetchSubscriptions,
    fetchSubscriptionSummary,
    fetchUpcomingSubscriptions,
    type SubscriptionCreatePayload,
    type SubscriptionQueryFilters,
    type SubscriptionStatus,
    type SubscriptionSummary,
    type SubscriptionUpdatePayload,
    updateSubscriptionApi,
    updateSubscriptionStatusApi,
} from "@/lib/api";
import { useAuth, useSession } from "@clerk/expo";
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

interface SubscriptionsContextValue {
    subscriptions: ApiSubscription[];
    upcoming: ApiUpcomingSubscription[];
    summary: SubscriptionSummary | null;
    isLoading: boolean;
    isRefreshing: boolean;
    error: string | null;
    refreshAll: (options?: { silent?: boolean }) => Promise<void>;
    querySubscriptions: (filters?: SubscriptionQueryFilters) => Promise<ApiSubscription[]>;
    getById: (id: string) => Promise<ApiSubscription>;
    createSubscription: (payload: SubscriptionCreatePayload) => Promise<ApiSubscription>;
    updateSubscription: (
        id: string,
        payload: SubscriptionUpdatePayload
    ) => Promise<ApiSubscription>;
    updateStatus: (id: string, status: SubscriptionStatus) => Promise<ApiSubscription>;
    cancelSubscription: (id: string) => Promise<ApiSubscription>;
    deleteSubscription: (id: string) => Promise<void>;
}

const SubscriptionsContext = createContext<SubscriptionsContextValue | null>(null);

export function SubscriptionsProvider({ children }: { children: ReactNode }) {
    const { isLoaded, isSignedIn, userId, getToken } = useAuth();
    const { session } = useSession();

    const [subscriptions, setSubscriptions] = useState<ApiSubscription[]>([]);
    const [upcoming, setUpcoming] = useState<ApiUpcomingSubscription[]>([]);
    const [summary, setSummary] = useState<SubscriptionSummary | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const hasPendingTask = session?.status === "pending" && Boolean(session.currentTask);
    const canFetch = Boolean(isLoaded && isSignedIn && userId && !hasPendingTask);

    const refreshAll = useCallback(
        async (options?: { silent?: boolean }) => {
            if (!canFetch) return;

            if (options?.silent) {
                setIsRefreshing(true);
            } else {
                setIsLoading(true);
            }
            setError(null);

            try {
                const [allSubs, upcomingSubs, summaryData] = await Promise.all([
                    fetchSubscriptions(getToken),
                    fetchUpcomingSubscriptions(getToken, 30),
                    fetchSubscriptionSummary(getToken),
                ]);
                setSubscriptions(allSubs);
                setUpcoming(upcomingSubs);
                setSummary(summaryData);
            } catch (err) {
                const message =
                    err instanceof ApiError
                        ? err.message
                        : "Unable to load your subscriptions right now.";
                setError(message);
            } finally {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        },
        [canFetch, getToken]
    );

    useEffect(() => {
        if (!canFetch) {
            setSubscriptions([]);
            setUpcoming([]);
            setSummary(null);
            setError(null);
            setIsLoading(false);
            setIsRefreshing(false);
            return;
        }
        void refreshAll();
    }, [canFetch, userId, refreshAll]);

    const querySubscriptions = useCallback(
        async (filters?: SubscriptionQueryFilters) => {
            return fetchSubscriptions(getToken, filters);
        },
        [getToken]
    );

    const getById = useCallback(
        async (id: string) => {
            return fetchSubscriptionById(getToken, id);
        },
        [getToken]
    );

    const createSubscription = useCallback(
        async (payload: SubscriptionCreatePayload) => {
            const created = await createSubscriptionApi(getToken, payload);
            await refreshAll({ silent: true });
            return created;
        },
        [getToken, refreshAll]
    );

    const updateSubscription = useCallback(
        async (id: string, payload: SubscriptionUpdatePayload) => {
            const updated = await updateSubscriptionApi(getToken, id, payload);
            await refreshAll({ silent: true });
            return updated;
        },
        [getToken, refreshAll]
    );

    const updateStatus = useCallback(
        async (id: string, status: SubscriptionStatus) => {
            const updated = await updateSubscriptionStatusApi(getToken, id, status);
            await refreshAll({ silent: true });
            return updated;
        },
        [getToken, refreshAll]
    );

    const cancelSubscription = useCallback(
        async (id: string) => {
            const updated = await cancelSubscriptionApi(getToken, id);
            await refreshAll({ silent: true });
            return updated;
        },
        [getToken, refreshAll]
    );

    const deleteSubscription = useCallback(
        async (id: string) => {
            await deleteSubscriptionApi(getToken, id);
            await refreshAll({ silent: true });
        },
        [getToken, refreshAll]
    );

    const value = useMemo<SubscriptionsContextValue>(
        () => ({
            subscriptions,
            upcoming,
            summary,
            isLoading,
            isRefreshing,
            error,
            refreshAll,
            querySubscriptions,
            getById,
            createSubscription,
            updateSubscription,
            updateStatus,
            cancelSubscription,
            deleteSubscription,
        }),
        [
            subscriptions,
            upcoming,
            summary,
            isLoading,
            isRefreshing,
            error,
            refreshAll,
            querySubscriptions,
            getById,
            createSubscription,
            updateSubscription,
            updateStatus,
            cancelSubscription,
            deleteSubscription,
        ]
    );

    return (
        <SubscriptionsContext.Provider value={value}>
            {children}
        </SubscriptionsContext.Provider>
    );
}

export function useSubscriptions() {
    const context = useContext(SubscriptionsContext);
    if (!context) {
        throw new Error("useSubscriptions must be used inside SubscriptionsProvider.");
    }
    return context;
}
