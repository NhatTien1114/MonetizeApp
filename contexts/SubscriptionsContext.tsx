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
    useRef,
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
    const activeUserId = canFetch ? userId ?? null : null;

    const activeUserIdRef = useRef<string | null>(activeUserId);
    const refreshGenerationRef = useRef(0);
    activeUserIdRef.current = activeUserId;

    const refreshAll = useCallback(
        async (options?: { silent?: boolean }) => {
            if (!canFetch || !userId) return;

            const ownerUserId = userId;
            const generation = ++refreshGenerationRef.current;
            const isCurrent = () =>
                refreshGenerationRef.current === generation &&
                activeUserIdRef.current === ownerUserId;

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
                if (!isCurrent()) return;
                setSubscriptions(allSubs);
                setUpcoming(upcomingSubs);
                setSummary(summaryData);
            } catch (err) {
                if (!isCurrent()) return;
                const message =
                    err instanceof ApiError
                        ? err.message
                        : "Unable to load your subscriptions right now.";
                setError(message);
            } finally {
                if (isCurrent()) {
                    setIsLoading(false);
                    setIsRefreshing(false);
                }
            }
        },
        [canFetch, userId, getToken]
    );

    useEffect(() => {
        refreshGenerationRef.current += 1;
        setSubscriptions([]);
        setUpcoming([]);
        setSummary(null);
        setError(null);
        setIsLoading(false);
        setIsRefreshing(false);

        if (!canFetch || !userId) {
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
            const ownerUserId = activeUserIdRef.current;
            const created = await createSubscriptionApi(getToken, payload);
            if (ownerUserId && activeUserIdRef.current === ownerUserId) {
                setSubscriptions((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
                await refreshAll({ silent: true });
            }
            return created;
        },
        [getToken, refreshAll]
    );

    const updateSubscription = useCallback(
        async (id: string, payload: SubscriptionUpdatePayload) => {
            const ownerUserId = activeUserIdRef.current;
            const updated = await updateSubscriptionApi(getToken, id, payload);
            if (ownerUserId && activeUserIdRef.current === ownerUserId) {
                setSubscriptions((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                );
                await refreshAll({ silent: true });
            }
            return updated;
        },
        [getToken, refreshAll]
    );

    const updateStatus = useCallback(
        async (id: string, status: SubscriptionStatus) => {
            const ownerUserId = activeUserIdRef.current;
            const updated = await updateSubscriptionStatusApi(getToken, id, status);
            if (ownerUserId && activeUserIdRef.current === ownerUserId) {
                setSubscriptions((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                );
                await refreshAll({ silent: true });
            }
            return updated;
        },
        [getToken, refreshAll]
    );

    const cancelSubscription = useCallback(
        async (id: string) => {
            const ownerUserId = activeUserIdRef.current;
            const updated = await cancelSubscriptionApi(getToken, id);
            if (ownerUserId && activeUserIdRef.current === ownerUserId) {
                setSubscriptions((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                );
                await refreshAll({ silent: true });
            }
            return updated;
        },
        [getToken, refreshAll]
    );

    const deleteSubscription = useCallback(
        async (id: string) => {
            const ownerUserId = activeUserIdRef.current;
            await deleteSubscriptionApi(getToken, id);
            if (ownerUserId && activeUserIdRef.current === ownerUserId) {
                setSubscriptions((prev) => prev.filter((item) => item.id !== id));
                setUpcoming((prev) => prev.filter((item) => item.id !== id));
                await refreshAll({ silent: true });
            }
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
