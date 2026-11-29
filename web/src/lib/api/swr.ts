import useSWR, { SWRConfiguration, SWRResponse } from "swr";
import { apiFetch } from "./client";

/** Default global configuration for SWR queries in R-MARS. */
export const defaultSWRConfig: SWRConfiguration = {
  revalidateOnFocus: true,
  revalidateOnReconnect: true,
  dedupingInterval: 4000,
  shouldRetryOnError: false,
};

/** Type-safe hook wrapping useSWR with our existing apiFetch client. */
export function useApiQuery<T>(
  key: string | null | (() => string | null),
  config?: SWRConfiguration
): SWRResponse<T, any> {
  return useSWR<T>(key, (url: string) => apiFetch<T>(url), {
    ...defaultSWRConfig,
    ...config,
  });
}

/** Hook for fetching and caching Master Areas across R-MARS components. */
export function useMasterAreas() {
  return useApiQuery<{ code: string; name: string }[]>("/areas", {
    revalidateOnFocus: false,
    dedupingInterval: 60000, // cache for 1 minute
  });
}

/** Hook for fetching current authenticated user profile. */
export function useCurrentUser() {
  return useApiQuery<{ username: string; role: string }>("/auth/me", {
    revalidateOnFocus: true,
    dedupingInterval: 10000,
  });
}

export { useSWR };
