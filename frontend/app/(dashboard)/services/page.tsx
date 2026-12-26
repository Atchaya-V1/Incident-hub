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
import { Pause, Play, Plus, Search, Server } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { ServiceStatusBadge } from "@/components/common/StatusBadge";
import { serviceApi } from "@/services/service";
import type { ServiceStatus } from "@/types/api";
import { extractApiErrorMessage } from "@/utils/error";
import { formatInterval, formatRelativeTime } from "@/utils/format";

export default function ServicesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ServiceStatus | "">("");
  const [activeFilter, setActiveFilter] = useState("");
  const [ordering, setOrdering] = useState("-created_at");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["services", { search, statusFilter, activeFilter, ordering, page }],
    queryFn: () =>
      serviceApi.list({
        search: search.trim() || undefined,
        status: statusFilter,
        is_active: activeFilter || undefined,
        ordering,
        page,
      }),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });

  const pauseMutation = useMutation({
    mutationFn: (id: number) => serviceApi.pause(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: (id: number) => serviceApi.resume(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const services = data?.results ?? [];

  return (
    <Box>
      <PageHeader
        title="Services"
        description="Register and manage monitored websites and API endpoints"
        actions={
          <Link href="/services/new">
            <Button bg="brand.600" color="white" _hover={{ bg: "brand.700" }} size="sm">
              <Plus size={16} />
              Add service
            </Button>
          </Link>
        }
      />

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
            placeholder="Search by name, description, or URL..."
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
              setStatusFilter(e.target.value as ServiceStatus | "");
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="HEALTHY">Healthy</option>
            <option value="DEGRADED">Degraded</option>
            <option value="DOWN">Down</option>
          </NativeSelect.Field>
        </NativeSelect.Root>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "150px" }}>
          <NativeSelect.Field
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All states</option>
            <option value="true">Active only</option>
            <option value="false">Paused only</option>
          </NativeSelect.Field>
        </NativeSelect.Root>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "180px" }}>
          <NativeSelect.Field
            value={ordering}
            onChange={(e) => setOrdering(e.target.value)}
          >
            <option value="-created_at">Newest first</option>
            <option value="name">Name (A-Z)</option>
            <option value="-last_checked_at">Recently checked</option>
            <option value="status">Status</option>
          </NativeSelect.Field>
        </NativeSelect.Root>
      </Flex>

      {(pauseMutation.isError || resumeMutation.isError) && (
        <Box mb={4}>
          <ErrorAlert
            message={extractApiErrorMessage(
              pauseMutation.error || resumeMutation.error,
              "Failed to update monitoring state."
            )}
          />
        </Box>
      )}

      {isLoading ? (
        <TableSkeleton rows={6} />
      ) : isError ? (
        <ErrorAlert
          message={extractApiErrorMessage(error, "Failed to load services.")}
          onRetry={() => refetch()}
        />
      ) : services.length === 0 ? (
        <EmptyState
          icon={<Server size={22} />}
          title="No services found"
          description="Register a website or API endpoint to begin automated monitoring."
          action={
            <Link href="/services/new">
              <Button size="sm" bg="brand.600" color="white" _hover={{ bg: "brand.700" }}>
                <Plus size={15} />
                Register service
              </Button>
            </Link>
          }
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
                  <Table.ColumnHeader>Service</Table.ColumnHeader>
                  <Table.ColumnHeader>Endpoint</Table.ColumnHeader>
                  <Table.ColumnHeader>Health</Table.ColumnHeader>
                  <Table.ColumnHeader>Interval</Table.ColumnHeader>
                  <Table.ColumnHeader>Threshold</Table.ColumnHeader>
                  <Table.ColumnHeader>Last Checked</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right">Actions</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {services.map((svc) => (
                  <Table.Row key={svc.id} _hover={{ bg: "bg.canvas" }}>
                    <Table.Cell>
                      <Link href={`/services/${svc.id}`}>
                        <Text fontWeight="600" color="brand.700">
                          {svc.name}
                        </Text>
                      </Link>
                      {svc.description && (
                        <Text fontSize="xs" color="text.muted" truncate maxW="240px">
                          {svc.description}
                        </Text>
                      )}
                    </Table.Cell>
                    <Table.Cell fontFamily="mono" fontSize="xs" color="text.secondary">
                      {svc.endpoint}
                    </Table.Cell>
                    <Table.Cell>
                      <ServiceStatusBadge status={svc.status} isActive={svc.is_active} />
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.secondary">
                      {formatInterval(svc.check_interval_seconds)}
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.secondary">
                      {svc.response_time_threshold} ms
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.muted">
                      {formatRelativeTime(svc.last_checked_at)}
                    </Table.Cell>
                    <Table.Cell textAlign="right">
                      <Flex justify="flex-end" gap={2}>
                        {svc.is_active ? (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => pauseMutation.mutate(svc.id)}
                            loading={pauseMutation.isPending && pauseMutation.variables === svc.id}
                          >
                            <Pause size={12} />
                            Pause
                          </Button>
                        ) : (
                          <Button
                            size="xs"
                            variant="outline"
                            color="brand.700"
                            borderColor="brand.200"
                            onClick={() => resumeMutation.mutate(svc.id)}
                            loading={resumeMutation.isPending && resumeMutation.variables === svc.id}
                          >
                            <Play size={12} />
                            Resume
                          </Button>
                        )}
                        <Link href={`/services/${svc.id}`}>
                          <Button size="xs" variant="ghost">
                            Details
                          </Button>
                        </Link>
                      </Flex>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {/* Pagination */}
          {data && data.count > 20 && (
            <Flex justify="space-between" align="center">
              <Text fontSize="xs" color="text.muted">
                Showing page {page} ({data.count} total services)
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
