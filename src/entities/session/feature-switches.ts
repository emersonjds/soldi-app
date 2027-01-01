import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, type Schemas } from "@/shared/api/client";

import { refetchSession } from "./model";

const SWITCHES_QUERY_KEY = ["feature-switches"] as const;

export const useFeatureSwitches = () =>
  useQuery({
    queryKey: SWITCHES_QUERY_KEY,
    queryFn: async () => dataOrThrow(await api.GET("/api/admin/features")),
  });

/** Pending until the session is read again with the new state. */
export const useSwitchFeature = (feature: Schemas["Feature"]) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (state: Schemas["FeatureState"]) =>
      dataOrThrow(await api.PUT("/api/admin/features/{feature}", { params: { path: { feature } }, body: { state } })),
    onSuccess: async (saved) => {
      await queryClient.cancelQueries({ queryKey: SWITCHES_QUERY_KEY });
      queryClient.setQueryData<Schemas["FeatureSwitch"][]>(SWITCHES_QUERY_KEY, (switches) =>
        switches?.map((each) => (each.feature === saved.feature ? saved : each)),
      );
      return refetchSession(queryClient);
    },
    /** A lost answer may still have been saved. */
    onError: () => void queryClient.invalidateQueries({ queryKey: SWITCHES_QUERY_KEY }),
  });
};
