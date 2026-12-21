import {
    DEFAULT_LANGUAGE,
    type Language,
    LANGUAGE_STORAGE_KEY,
    type TranslationDict,
    translations,
} from "@/lib/i18n";
import dayjs from "dayjs";
import * as SecureStore from "expo-secure-store";
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import { Platform } from "react-native";

interface LanguageContextValue {
    language: Language;
    setLanguage: (next: Language) => void;
    t: TranslationDict;
    isHydrated: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function isSupportedLanguage(value: string | null | undefined): value is Language {
    return value === "en" || value === "vi";
}

async function readStoredLanguage(): Promise<Language | null> {
    try {
        if (Platform.OS === "web") {
            if (typeof window === "undefined" || !window.localStorage) {
                return null;
            }
            const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
            return isSupportedLanguage(stored) ? stored : null;
        }
        const stored = await SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY);
        return isSupportedLanguage(stored) ? stored : null;
    } catch {
        return null;
    }
}

async function writeStoredLanguage(language: Language): Promise<void> {
    try {
        if (Platform.OS === "web") {
            if (typeof window !== "undefined" && window.localStorage) {
                window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
            }
            return;
        }
        await SecureStore.setItemAsync(LANGUAGE_STORAGE_KEY, language);
    } catch {
        // Ignore storage write errors so UI switching still succeeds in memory.
    }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<Language>(DEFAULT_LANGUAGE);
    const [isHydrated, setIsHydrated] = useState(false);

    useEffect(() => {
        dayjs.locale(language);
    }, [language]);

    useEffect(() => {
        let mounted = true;
        readStoredLanguage()
            .then((stored) => {
                if (mounted && stored) {
                    setLanguageState(stored);
                    dayjs.locale(stored);
                }
            })
            .finally(() => {
                if (mounted) {
                    setIsHydrated(true);
                }
            });
        return () => {
            mounted = false;
        };
    }, []);

    const setLanguage = useCallback((next: Language) => {
        setLanguageState(next);
        dayjs.locale(next);
        void writeStoredLanguage(next);
    }, []);

    const value = useMemo<LanguageContextValue>(
        () => ({
            language,
            setLanguage,
            t: translations[language],
            isHydrated,
        }),
        [language, setLanguage, isHydrated]
    );

    return (
        <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
    );
}

export function useLanguage(): LanguageContextValue {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error("useLanguage must be used inside LanguageProvider.");
    }
    return context;
}
