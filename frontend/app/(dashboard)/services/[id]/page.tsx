"use client";

import {
  Badge,
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  Stack,
  Table,
  Text,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Edit3, Pause, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { CardsSkeleton, TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { ServiceStatusBadge } from "@/components/common/StatusBadge";
import { ServiceForm, type ServiceFormValues } from "@/components/forms/ServiceForm";
import { monitoringApi } from "@/services/monitoring";
import { serviceApi } from "@/services/service";
import { extractApiErrorMessage } from "@/utils/error";
import {
  formatDateTime,
  formatInterval,
  formatResponseTime,
  formatUptime,
} from "@/utils/format";

function ServiceDetailContent() {
  const params = useParams<{ id: string }>();
  const serviceId = Number(params.id);
  const router = useRouter();
  const searchParams = useSearchParams();
  const justCreated = searchParams.get("created") === "1";
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [updatedBanner, setUpdatedBanner] = useState(false);
  const [checksPage, setChecksPage] = useState(1);

  const serviceQuery = useQuery({
    queryKey: ["service", serviceId],
    queryFn: () => serviceApi.get(serviceId),
    enabled: Number.isFinite(serviceId),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });

  const statsQuery = useQuery({
    queryKey: ["service-stats", serviceId],
    queryFn: () => monitoringApi.getStats(serviceId),
    enabled: Number.isFinite(serviceId),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });

  const checksQuery = useQuery({
    queryKey: ["service-checks", serviceId, checksPage],
    queryFn: () => monitoringApi.getChecks(serviceId, checksPage),
    enabled: Number.isFinite(serviceId),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });

  const invalidateService = () => {
    queryClient.invalidateQueries({ queryKey: ["service", serviceId] });
    queryClient.invalidateQueries({ queryKey: ["service-stats", serviceId] });
    queryClient.invalidateQueries({ queryKey: ["service-checks", serviceId] });
    queryClient.invalidateQueries({ queryKey: ["services"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const pauseMutation = useMutation({
    mutationFn: () => serviceApi.pause(serviceId),
    onSuccess: invalidateService,
  });

  const resumeMutation = useMutation({
    mutationFn: () => serviceApi.resume(serviceId),
    onSuccess: invalidateService,
  });

  const updateMutation = useMutation({
    mutationFn: (values: ServiceFormValues) => serviceApi.update(serviceId, values),
    onSuccess: () => {
      invalidateService();
      setEditing(false);
      setUpdatedBanner(true);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => serviceApi.remove(serviceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.push("/services");
    },
  });

  if (serviceQuery.isLoading || statsQuery.isLoading) {
    return (
      <Stack gap={6}>
        <PageHeader title="Service Details" />
        <CardsSkeleton count={4} />
        <TableSkeleton rows={5} />
      </Stack>
    );
  }

  if (serviceQuery.isError || !serviceQuery.data) {
    return (
      <Stack gap={4}>
        <Link href="/services">
          <Button variant="outline" size="sm">
            <ArrowLeft size={15} />
            Back to services
          </Button>
        </Link>
        <ErrorAlert
          message={extractApiErrorMessage(serviceQuery.error, "Service not found.")}
          onRetry={() => serviceQuery.refetch()}
        />
      </Stack>
    );
  }

  const service = serviceQuery.data;
  const stats = statsQuery.data;
  const checks = checksQuery.data?.results ?? [];
  const latestCheck = checks[0] ?? null;
  const hasHistory = (stats?.total_checks ?? 0) > 0;

  const successFailData = [
    { name: "Successful", count: stats?.successful_checks ?? 0, color: "#12B76A" },
    { name: "Failed", count: stats?.failed_checks ?? 0, color: "#F04438" },
  ];

  const chartData = [...checks]
    .reverse()
    .filter((c) => c.response_time_ms !== null)
    .map((c) => ({
      time: new Date(c.checked_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      ms: c.response_time_ms ?? 0,
    }));

  return (
    <Box>
      <PageHeader
        title={service.name}
        description={service.endpoint}
        actions={
          <>
            <Link href="/services">
              <Button variant="outline" size="sm">
                <ArrowLeft size={15} />
                Back
              </Button>
            </Link>
            {service.is_active ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => pauseMutation.mutate()}
                loading={pauseMutation.isPending}
              >
                <Pause size={15} />
                Pause
              </Button>
            ) : (
              <Button
                size="sm"
                bg="brand.600"
                color="white"
                _hover={{ bg: "brand.700" }}
                onClick={() => resumeMutation.mutate()}
                loading={resumeMutation.isPending}
              >
                <Play size={15} />
                Resume
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
              <Edit3 size={15} />
              {editing ? "Close edit" : "Edit"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              color="#B42318"
              borderColor="#FECDCA"
              _hover={{ bg: "#FEF3F2" }}
              onClick={() => {
                if (window.confirm(`Delete "${service.name}"? This cannot be undone.`)) {
                  deleteMutation.mutate();
                }
              }}
              loading={deleteMutation.isPending}
            >
              <Trash2 size={15} />
              Delete
            </Button>
          </>
        }
      />

      {justCreated && (
        <Box
          mb={4}
          p={3}
          borderRadius="md"
          bg="#ECFDF3"
          borderWidth="1px"
          borderColor="#ABEFC6"
          color="#027A48"
          fontSize="sm"
        >
          Service registered successfully. It is now eligible for automated monitoring.
        </Box>
      )}

      {updatedBanner && (
        <Box
          mb={4}
          p={3}
          borderRadius="md"
          bg="#ECFDF3"
          borderWidth="1px"
          borderColor="#ABEFC6"
          color="#027A48"
          fontSize="sm"
        >
          Service configuration updated successfully.
        </Box>
      )}

      {(pauseMutation.isError || resumeMutation.isError || deleteMutation.isError) && (
        <Box mb={4}>
          <ErrorAlert
            message={extractApiErrorMessage(
              pauseMutation.error || resumeMutation.error || deleteMutation.error,
              "Action failed."
            )}
          />
        </Box>
      )}

      {!service.is_active ? (
        <Box
          mb={4}
          p={3}
          borderRadius="md"
          bg="bg.subtle"
          borderWidth="1px"
          borderColor="border.subtle"
          color="text.secondary"
          fontSize="sm"
        >
          Monitoring is currently paused. Resume monitoring to schedule new checks. Historical records are preserved.
        </Box>
      ) : !hasHistory ? (
        <Box
          mb={4}
          p={3}
          borderRadius="md"
          bg="brand.50"
          borderWidth="1px"
          borderColor="brand.200"
          color="brand.800"
          fontSize="sm"
        >
          Active monitoring is enabled. Waiting for the first scheduled check from the worker.
        </Box>
      ) : service.status !== "HEALTHY" ? (
        <Box
          mb={4}
          p={3}
          borderRadius="md"
          bg={service.status === "DOWN" ? "#FEF3F2" : "#FFFAEB"}
          borderWidth="1px"
          borderColor={service.status === "DOWN" ? "#FECDCA" : "#FEDF89"}
          color={service.status === "DOWN" ? "#B42318" : "#B54708"}
          fontSize="sm"
        >
          {service.status === "DOWN"
            ? "Monitoring is currently detecting endpoint failures."
            : "Monitoring is active, but response times are exceeding the configured threshold."}
        </Box>
      ) : null}

      {editing && (
        <Box
          mb={6}
          p={6}
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Heading size="sm" fontWeight="600" mb={4}>
            Edit Service Configuration
          </Heading>
          <ServiceForm
            defaultValues={{
              name: service.name,
              endpoint: service.endpoint,
              description: service.description,
              check_interval_seconds: service.check_interval_seconds,
              response_time_threshold: service.response_time_threshold,
            }}
            onSubmit={(values) => updateMutation.mutate(values)}
            isSubmitting={updateMutation.isPending}
            error={updateMutation.error}
            submitLabel="Update service"
            onCancel={() => setEditing(false)}
          />
        </Box>
      )}

      {/* Health & Stats Summary */}
      <Grid
        templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(3, 1fr)", xl: "repeat(6, 1fr)" }}
        gap={4}
        mb={6}
      >
        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={2}>
            Current Health
          </Text>
          {!hasHistory ? (
            <Badge px={2.5} py={0.5} borderRadius="full" bg="bg.subtle" color="text.secondary">
              No monitoring data yet
            </Badge>
          ) : (
            <ServiceStatusBadge status={service.status} isActive={service.is_active} />
          )}
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Uptime
          </Text>
          <Text fontSize="xl" fontWeight="700" color="text.primary">
            {formatUptime(stats?.uptime_percentage)}
          </Text>
          <Text fontSize="xs" color="text.muted">
            {stats?.successful_checks ?? 0} ok · {stats?.failed_checks ?? 0} failed ·{" "}
            {stats?.total_checks ?? 0} total
          </Text>
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Avg Response
          </Text>
          <Text fontSize="xl" fontWeight="700" color="text.primary">
            {formatResponseTime(
              stats?.average_response_time_ms !== null && stats?.average_response_time_ms !== undefined
                ? Math.round(stats.average_response_time_ms)
                : null
            )}
          </Text>
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Latest Check
          </Text>
          <Text fontSize="xl" fontWeight="700" color="text.primary">
            {formatResponseTime(stats?.latest_response_time_ms)}
          </Text>
          <Text fontSize="xs" color="text.muted">
            {latestCheck
              ? `${latestCheck.is_successful ? "OK" : "Failed"} · HTTP ${latestCheck.http_status_code ?? "—"}`
              : "No checks yet"}
          </Text>
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Interval
          </Text>
          <Text fontSize="xl" fontWeight="700" color="text.primary">
            {formatInterval(service.check_interval_seconds)}
          </Text>
          <Text fontSize="xs" color="text.muted">
            Threshold: {service.response_time_threshold} ms
          </Text>
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Last Checked
          </Text>
          <Text fontSize="sm" fontWeight="600" color="text.primary">
            {formatDateTime(service.last_checked_at)}
          </Text>
        </Box>
      </Grid>

      {/* Response-Time History & Check Outcome Charts */}
      <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={4} mb={6}>
        <Box
          p={5}
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Heading size="sm" fontWeight="600" mb={1}>
            Response-Time History
          </Heading>
          <Text fontSize="xs" color="text.muted" mb={4}>
            Milliseconds per check (recent page)
          </Text>
          {chartData.length === 0 ? (
            <Box py={10} textAlign="center">
              <Text fontSize="sm" color="text.muted">
                No monitoring history recorded yet. Checks will appear once the scheduler and worker run.
              </Text>
            </Box>
          ) : (
            <Box h="240px" w="full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="svcRtGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#6B7280" }} unit="ms" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="ms"
                    stroke="#6D28D9"
                    strokeWidth={2}
                    fill="url(#svcRtGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Box>

        <Box
          p={5}
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Heading size="sm" fontWeight="600" mb={1}>
            Successful vs. Failed Checks
          </Heading>
          <Text fontSize="xs" color="text.muted" mb={4}>
            All-time check outcomes
          </Text>
          {!hasHistory ? (
            <Box py={10} textAlign="center">
              <Text fontSize="sm" color="text.muted">
                No checks recorded yet.
              </Text>
            </Box>
          ) : (
            <Box h="240px" w="full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={successFailData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {successFailData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Box>
      </Grid>

      {/* Check History Table */}
      <Box
        p={5}
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="lg"
      >
        <Heading size="sm" fontWeight="600" mb={4}>
          Monitoring Check History
        </Heading>

        {checksQuery.isLoading ? (
          <TableSkeleton rows={5} />
        ) : checksQuery.isError ? (
          <ErrorAlert
            message={extractApiErrorMessage(checksQuery.error, "Failed to load checks.")}
            onRetry={() => checksQuery.refetch()}
          />
        ) : checks.length === 0 ? (
          <EmptyState
            title="No monitoring history available"
            description="Historical check attempts will appear here after the monitoring worker probes this endpoint."
          />
        ) : (
          <Stack gap={4}>
            <Box overflowX="auto">
              <Table.Root size="sm">
                <Table.Header>
                  <Table.Row bg="bg.canvas">
                    <Table.ColumnHeader>Timestamp</Table.ColumnHeader>
                    <Table.ColumnHeader>Result</Table.ColumnHeader>
                    <Table.ColumnHeader>HTTP Status</Table.ColumnHeader>
                    <Table.ColumnHeader>Response Time</Table.ColumnHeader>
                    <Table.ColumnHeader>Error Message</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {checks.map((chk) => (
                    <Table.Row key={chk.id}>
                      <Table.Cell fontSize="xs" color="text.secondary">
                        {formatDateTime(chk.checked_at)}
                      </Table.Cell>
                      <Table.Cell>
                        <Badge
                          px={2}
                          py={0.5}
                          borderRadius="full"
                          fontSize="xs"
                          bg={chk.is_successful ? "#ECFDF3" : "#FEF3F2"}
                          color={chk.is_successful ? "#027A48" : "#B42318"}
                        >
                          {chk.is_successful ? "Success" : "Failed"}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell fontFamily="mono" fontSize="xs">
                        {chk.http_status_code ?? "—"}
                      </Table.Cell>
                      <Table.Cell fontSize="xs">
                        {formatResponseTime(chk.response_time_ms)}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="text.muted">
                        {chk.error_message || "—"}
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Box>

            {checksQuery.data && checksQuery.data.count > 20 && (
              <Flex justify="space-between" align="center">
                <Text fontSize="xs" color="text.muted">
                  Page {checksPage} ({checksQuery.data.count} total checks)
                </Text>
                <Flex gap={2}>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={!checksQuery.data.previous}
                    onClick={() => setChecksPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={!checksQuery.data.next}
                    onClick={() => setChecksPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </Flex>
              </Flex>
            )}
          </Stack>
        )}
      </Box>
    </Box>
  );
}

export default function ServiceDetailPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={5} />}>
      <ServiceDetailContent />
    </Suspense>
  );
}
