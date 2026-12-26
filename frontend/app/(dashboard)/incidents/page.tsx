"use client";

import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  Input,
  NativeSelect,
  Stack,
  Table,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Flame, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { IncidentStatusBadge, SeverityBadge } from "@/components/common/StatusBadge";
import { alertApi } from "@/services/alert";
import { incidentApi } from "@/services/incident";
import { serviceApi } from "@/services/service";
import type { IncidentPriority, IncidentStatus } from "@/types/api";
import { extractApiErrorMessage } from "@/utils/error";
import { formatRelativeTime } from "@/utils/format";

const createIncidentSchema = z.object({
  title: z.string().trim().min(1, "Incident title is required").max(200),
  description: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  service: z.coerce.number().int().positive("Select a service"),
});

type CreateIncidentFormValues = z.infer<typeof createIncidentSchema>;

export default function IncidentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<IncidentPriority | "">("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedAlerts, setSelectedAlerts] = useState<number[]>([]);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["incidents", { search, statusFilter, priorityFilter, page }],
    queryFn: () =>
      incidentApi.list({
        search: search.trim() || undefined,
        status: statusFilter,
        priority: priorityFilter,
        page,
      }),
    refetchInterval: 20000,
    refetchIntervalInBackground: false,
  });

  const servicesQuery = useQuery({
    queryKey: ["services", { page: 1 }],
    queryFn: () => serviceApi.list({ page: 1 }),
    enabled: showCreate,
  });

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateIncidentFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(createIncidentSchema) as any,
    defaultValues: {
      title: "",
      description: "",
      priority: "MEDIUM",
      service: 0,
    },
  });

  const watchedServiceId = Number(watch("service"));

  const serviceAlertsQuery = useQuery({
    queryKey: ["alerts", { service: watchedServiceId }],
    queryFn: () => alertApi.list({ service: watchedServiceId }),
    enabled: showCreate && watchedServiceId > 0,
  });

  const createMutation = useMutation({
    mutationFn: (values: CreateIncidentFormValues) =>
      incidentApi.create({
        title: values.title,
        description: values.description || "",
        priority: values.priority,
        service: values.service,
        alerts: selectedAlerts,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incidents"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      reset();
      setSelectedAlerts([]);
      setShowCreate(false);
    },
  });

  const incidents = data?.results ?? [];

  const toggleAlertSelection = (alertId: number) => {
    setSelectedAlerts((prev) =>
      prev.includes(alertId) ? prev.filter((id) => id !== alertId) : [...prev, alertId]
    );
  };

  return (
    <Box>
      <PageHeader
        title="Incidents"
        description="Track, investigate, assign, and resolve service incidents"
        actions={
          <Button
            bg="brand.600"
            color="white"
            _hover={{ bg: "brand.700" }}
            size="sm"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? <X size={16} /> : <Plus size={16} />}
            {showCreate ? "Cancel" : "Create incident"}
          </Button>
        }
      />

      {showCreate && (
        <Box
          mb={6}
          p={6}
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Heading size="sm" fontWeight="600" mb={4}>
            New Incident
          </Heading>
          <form onSubmit={handleSubmit((vals) => createMutation.mutate(vals))} noValidate>
            <Stack gap={4}>
              {createMutation.isError && (
                <ErrorAlert
                  message={extractApiErrorMessage(
                    createMutation.error,
                    "Failed to create incident."
                  )}
                />
              )}

              <Grid templateColumns={{ base: "1fr", md: "2fr 1fr" }} gap={4}>
                <Box>
                  <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                    Title *
                  </Text>
                  <Input
                    {...register("title")}
                    placeholder="e.g. Payment API elevated 500 errors"
                  />
                  {errors.title && (
                    <Text fontSize="xs" color="#B42318" mt={1}>
                      {errors.title.message}
                    </Text>
                  )}
                </Box>

                <Box>
                  <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                    Priority
                  </Text>
                  <NativeSelect.Root>
                    <NativeSelect.Field {...register("priority")}>
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>
              </Grid>

              <Box>
                <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                  Service *
                </Text>
                <NativeSelect.Root>
                  <NativeSelect.Field
                    {...register("service")}
                    onChange={(e) => {
                      register("service").onChange(e);
                      setSelectedAlerts([]);
                    }}
                  >
                    <option value={0}>Select a service...</option>
                    {(servicesQuery.data?.results ?? []).map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.name} ({svc.endpoint})
                      </option>
                    ))}
                  </NativeSelect.Field>
                </NativeSelect.Root>
                {errors.service && (
                  <Text fontSize="xs" color="#B42318" mt={1}>
                    {errors.service.message}
                  </Text>
                )}
              </Box>

              {watchedServiceId > 0 && (serviceAlertsQuery.data?.results?.length ?? 0) > 0 && (
                <Box>
                  <Text fontSize="sm" fontWeight="500" mb={2}>
                    Attach Related Alerts (optional)
                  </Text>
                  <Flex gap={2} flexWrap="wrap">
                    {serviceAlertsQuery.data!.results.map((alert) => {
                      const selected = selectedAlerts.includes(alert.id);
                      return (
                        <Button
                          key={alert.id}
                          type="button"
                          size="xs"
                          variant={selected ? "solid" : "outline"}
                          bg={selected ? "brand.600" : "transparent"}
                          color={selected ? "white" : "text.secondary"}
                          onClick={() => toggleAlertSelection(alert.id)}
                        >
                          #{alert.id}: {alert.title} ({alert.status})
                        </Button>
                      );
                    })}
                  </Flex>
                </Box>
              )}

              <Box>
                <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                  Description
                </Text>
                <Textarea
                  {...register("description")}
                  placeholder="Describe impact, symptoms, or initial findings..."
                  rows={3}
                />
              </Box>

              <Flex justify="flex-end" gap={2}>
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  bg="brand.600"
                  color="white"
                  _hover={{ bg: "brand.700" }}
                  loading={createMutation.isPending}
                >
                  Create incident
                </Button>
              </Flex>
            </Stack>
          </form>
        </Box>
      )}

      {/* Filter Bar */}
      <Flex
        direction={{ base: "column", md: "row" }}
        gap={3}
        mb={5}
        p={4}
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="lg"
      >
        <Box position="relative" flex={1}>
          <Box
            position="absolute"
            left={3}
            top="50%"
            transform="translateY(-50%)"
            color="text.muted"
            pointerEvents="none"
          >
            <Search size={15} />
          </Box>
          <Input
            pl={9}
            size="sm"
            placeholder="Search incidents by title, description, or service..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </Box>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "170px" }}>
          <NativeSelect.Field
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as IncidentStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="INVESTIGATING">Investigating</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </NativeSelect.Field>
        </NativeSelect.Root>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "160px" }}>
          <NativeSelect.Field
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as IncidentPriority | "");
              setPage(1);
            }}
          >
            <option value="">All priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </NativeSelect.Field>
        </NativeSelect.Root>
      </Flex>

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorAlert
          message={extractApiErrorMessage(error, "Failed to load incidents.")}
          onRetry={() => refetch()}
        />
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={<Flame size={22} />}
          title="No incidents found"
          description="No incidents match your filters. Create an incident to coordinate investigation and resolution."
        />
      ) : (
        <Stack gap={4}>
          <Box
            bg="bg.surface"
            borderWidth="1px"
            borderColor="border.subtle"
            borderRadius="lg"
            overflowX="auto"
          >
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row bg="bg.canvas">
                  <Table.ColumnHeader>Incident</Table.ColumnHeader>
                  <Table.ColumnHeader>Service</Table.ColumnHeader>
                  <Table.ColumnHeader>Priority</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader>Assignee</Table.ColumnHeader>
                  <Table.ColumnHeader>Created</Table.ColumnHeader>
                  <Table.ColumnHeader>Updated</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {incidents.map((inc) => (
                  <Table.Row key={inc.id} _hover={{ bg: "bg.canvas" }}>
                    <Table.Cell>
                      <Link href={`/incidents/${inc.id}`}>
                        <Text fontWeight="600" color="brand.700">
                          INC-{inc.id}: {inc.title}
                        </Text>
                      </Link>
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.secondary">
                      {inc.service_detail.name}
                    </Table.Cell>
                    <Table.Cell>
                      <SeverityBadge value={inc.priority} />
                    </Table.Cell>
                    <Table.Cell>
                      <IncidentStatusBadge status={inc.status} />
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.secondary">
                      {inc.assigned_to_detail ? inc.assigned_to_detail.username : "Unassigned"}
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.muted">
                      {formatRelativeTime(inc.created_at)}
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.muted">
                      {formatRelativeTime(inc.updated_at)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {data && data.count > 20 && (
            <Flex justify="space-between" align="center">
              <Text fontSize="xs" color="text.muted">
                Page {page} ({data.count} total incidents)
              </Text>
              <Flex gap={2}>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={!data.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={!data.next}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </Flex>
            </Flex>
          )}
        </Stack>
      )}
    </Box>
  );
}
