"use client";

import {
  Box,
  Button,
  Flex,
  Input,
  NativeSelect,
  Stack,
  Table,
  Text,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { AlertStatusBadge, SeverityBadge } from "@/components/common/StatusBadge";
import { alertApi } from "@/services/alert";
import type { AlertSeverity, AlertStatus } from "@/types/api";
import { extractApiErrorMessage } from "@/utils/error";
import { formatDateTime } from "@/utils/format";

export default function AlertsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AlertStatus | "">("");
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | "">("");
  const [ordering, setOrdering] = useState("-triggered_at");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["alerts", { search, statusFilter, severityFilter, ordering, page }],
    queryFn: () =>
      alertApi.list({
        search: search.trim() || undefined,
        status: statusFilter,
        severity: severityFilter,
        ordering,
        page,
      }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["alerts"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const ackMutation = useMutation({
    mutationFn: (id: number) => alertApi.acknowledge(id),
    onSuccess: invalidate,
  });

  const resolveMutation = useMutation({
    mutationFn: (id: number) => alertApi.resolve(id),
    onSuccess: invalidate,
  });

  const alerts = data?.results ?? [];

  return (
    <Box>
      <PageHeader
        title="Alerts"
        description="Automated alerts triggered by monitoring check failures and threshold breaches"
      />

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
            placeholder="Search alerts by title, description, or service..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </Box>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "160px" }}>
          <NativeSelect.Field
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AlertStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="FIRING">Firing</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="RESOLVED">Resolved</option>
          </NativeSelect.Field>
        </NativeSelect.Root>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "160px" }}>
          <NativeSelect.Field
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value as AlertSeverity | "");
              setPage(1);
            }}
          >
            <option value="">All severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </NativeSelect.Field>
        </NativeSelect.Root>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "170px" }}>
          <NativeSelect.Field
            value={ordering}
            onChange={(e) => setOrdering(e.target.value)}
          >
            <option value="-triggered_at">Newest first</option>
            <option value="triggered_at">Oldest first</option>
            <option value="severity">Severity</option>
          </NativeSelect.Field>
        </NativeSelect.Root>
      </Flex>

      {(ackMutation.isError || resolveMutation.isError) && (
        <Box mb={4}>
          <ErrorAlert
            message={extractApiErrorMessage(
              ackMutation.error || resolveMutation.error,
              "Failed to update alert."
            )}
          />
        </Box>
      )}

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorAlert
          message={extractApiErrorMessage(error, "Failed to load alerts.")}
          onRetry={() => refetch()}
        />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={<Bell size={22} />}
          title="No alerts found"
          description="No alerts match your current filters. Alerts are generated automatically when monitored services fail or degrade."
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
                  <Table.ColumnHeader>Alert</Table.ColumnHeader>
                  <Table.ColumnHeader>Service</Table.ColumnHeader>
                  <Table.ColumnHeader>Severity</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader>Triggered</Table.ColumnHeader>
                  <Table.ColumnHeader>Resolved</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right">Actions</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {alerts.map((alert) => {
                  const isFiring = alert.status === "FIRING";
                  return (
                    <Table.Row
                      key={alert.id}
                      bg={isFiring ? "#FFFDFD" : "transparent"}
                      borderLeftWidth={isFiring ? "3px" : "0px"}
                      borderLeftColor={isFiring ? "#F04438" : "transparent"}
                    >
                      <Table.Cell>
                        <Text fontWeight="600" color="text.primary">
                          {alert.title}
                        </Text>
                        {alert.description && (
                          <Text fontSize="xs" color="text.muted" maxW="320px" truncate>
                            {alert.description}
                          </Text>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <Link
                          href={`/services/${alert.service}`}
                          style={{ color: "#6D28D9", fontWeight: 500, fontSize: "13px" }}
                        >
                          {alert.service_detail.name}
                        </Link>
                      </Table.Cell>
                      <Table.Cell>
                        <SeverityBadge value={alert.severity} />
                      </Table.Cell>
                      <Table.Cell>
                        <AlertStatusBadge status={alert.status} />
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="text.secondary">
                        {formatDateTime(alert.triggered_at)}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="text.muted">
                        {alert.resolved_at ? formatDateTime(alert.resolved_at) : "—"}
                      </Table.Cell>
                      <Table.Cell textAlign="right">
                        <Flex justify="flex-end" gap={2}>
                          {alert.status === "FIRING" && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => ackMutation.mutate(alert.id)}
                              loading={ackMutation.isPending && ackMutation.variables === alert.id}
                            >
                              <Check size={12} />
                              Acknowledge
                            </Button>
                          )}
                          {alert.status !== "RESOLVED" && (
                            <Button
                              size="xs"
                              variant="outline"
                              color="#027A48"
                              borderColor="#ABEFC6"
                              onClick={() => resolveMutation.mutate(alert.id)}
                              loading={
                                resolveMutation.isPending && resolveMutation.variables === alert.id
                              }
                            >
                              <CheckCheck size={12} />
                              Resolve
                            </Button>
                          )}
                        </Flex>
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Root>
          </Box>

          {data && data.count > 20 && (
            <Flex justify="space-between" align="center">
              <Text fontSize="xs" color="text.muted">
                Page {page} ({data.count} total alerts)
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
