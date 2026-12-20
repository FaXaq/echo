import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import type { RouterInputs, RouterOutputs } from "@echo/api/router";
import { apiClient } from "@/services/api-client";
import { key as driveKey } from "./drive";
import { initResourceKey } from "./init-resource-key";
import { getStorageQuotaQueryOptions } from "./plan";

const { key, getResourceKey } = initResourceKey("calendar");

export { key };

export type CalendarEvent = RouterOutputs["calendar"]["listEvents"][number];

export function getEventsQueryOptions(opts: { organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("listEvents", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.calendar.listEvents.query(params, { signal });
    },
  });
}

export function getEventSearchQueryOptions(opts: { organizationId: string; query: string }) {
  return queryOptions({
    queryKey: getResourceKey("searchEvents", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.calendar.searchEvents.query(params, { signal });
    },
  });
}

export function getEventQueryOptions(opts: { eventId: string; organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("listEvents", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.calendar.getEventById.query(params, { signal });
    },
  });
}

export type CreateEventInput = RouterInputs["calendar"]["createEvent"];
export function useCreateEventMutation({
  onSuccess,
}: {
  onSuccess?: (event: CalendarEvent) => void;
} = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateEventInput) => apiClient.calendar.createEvent.mutate(input),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: driveKey, refetchType: "none" }),
      ]);
      onSuccess?.(result);
    },
  });
}

export type UpdateEventInput = RouterInputs["calendar"]["updateEvent"];
export function useUpdateEventMutation({
  onSuccess,
  onError,
}: {
  onSuccess?: (event: CalendarEvent) => void;
  onError?: (error: unknown) => void;
} = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateEventInput) => apiClient.calendar.updateEvent.mutate(input),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: driveKey, refetchType: "none" }),
      ]);
      onSuccess?.(result);
    },
    onError,
  });
}

export function useDeleteEventMutation({
  organizationId,
  onSuccess,
}: {
  organizationId: string;
  onSuccess?: () => void;
}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string }) =>
      apiClient.calendar.deleteEvent.mutate({ organizationId, ...input }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: driveKey, refetchType: "none" }),
        queryClient.invalidateQueries({
          queryKey: getStorageQuotaQueryOptions({ organizationId }).queryKey,
        }),
      ]);
      onSuccess?.();
    },
  });
}

export function getUpcomingEventsQueryOptions(opts: { organizationId: string; limit?: number }) {
  return queryOptions({
    queryKey: getResourceKey("listUpcomingEvents", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.calendar.listUpcomingEvents.query(params, { signal });
    },
  });
}

export function getLastEventQueryOptions(opts: { organizationId: string }) {
  return queryOptions({
    queryKey: getResourceKey("getLastEvent", opts),
    queryFn: async ({ queryKey, signal }) => {
      const [{ params }] = queryKey;
      return apiClient.calendar.getLastEvent.query(params, { signal });
    },
  });
}
