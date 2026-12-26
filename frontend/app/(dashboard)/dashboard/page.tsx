"use client";

import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  Stack,
  Table,
  Text,
} from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Flame,
  Plus,
  Server,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { CardsSkeleton, TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import {
  AlertStatusBadge,
  IncidentStatusBadge,
  ServiceStatusBadge,
  SeverityBadge,
} from "@/components/common/StatusBadge";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { dashboardApi } from "@/services/dashboard";
import { monitoringApi } from "@/services/monitoring";
import { extractApiErrorMessage } from "@/utils/error";
import { formatRelativeTime, formatUptime } from "@/utils/format";

export default function DashboardPage() {
  const {
    data: summary,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["dashboard"],
    queryFn: dashboardApi.getSummary,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });

  const featuredService = summary?.service_health?.[0];

  const { data: checksData } = useQuery({
    queryKey: ["service-checks", featuredService?.id, 1],
    queryFn: () => monitoringApi.getChecks(featuredService!.id, 1),
    enabled: Boolean(featuredService?.id),
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });

  if (isLoading) {
    return (
      <Stack gap={6}>
        <PageHeader title="Overview" description="Real-time health and incident summary" />
        <CardsSkeleton count={6} />
        <TableSkeleton rows={5} />
      </Stack>
    );
  }

  if (isError || !summary) {
    return (
      <Stack gap={6}>
        <PageHeader title="Overview" description="Real-time health and incident summary" />
        <ErrorAlert
          message={extractApiErrorMessage(error, "Failed to load dashboard summary.")}
          onRetry={() => refetch()}
        />
      </Stack>
    );
  }

  const statCards = [
    { label: "Total Services", value: summary.services.total, icon: Server, color: "#6D28D9" },
    { label: "Healthy", value: summary.services.healthy, icon: CheckCircle2, color: "#027A48" },
    { label: "Degraded", value: summary.services.degraded, icon: AlertTriangle, color: "#B54708" },
    { label: "Down", value: summary.services.down, icon: XCircle, color: "#B42318" },
    { label: "Active Alerts", value: summary.alerts.firing, icon: Bell, color: "#B42318" },
    { label: "Open Incidents", value: summary.incidents.open, icon: Flame, color: "#5B21B6" },
  ];

  return (
    <Box>
      <PageHeader
        title="Overview"
        description="Live monitoring status, active alerts, and incident summary"
        actions={
          <Link href="/services/new">
            <Button bg="brand.600" color="white" _hover={{ bg: "brand.700" }} size="sm">
              <Plus size={16} />
              Add service
            </Button>
          </Link>
        }
      />

      {/* Summary Cards */}
      <Grid
        templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)", xl: "repeat(6, 1fr)" }}
        gap={4}
        mb={4}
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Box
              key={card.label}
              p={4}
              bg="bg.surface"
              borderWidth="1px"
              borderColor="border.subtle"
              borderRadius="lg"
            >
              <Flex align="center" justify="space-between" mb={2}>
                <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase">
                  {card.label}
                </Text>
                <Icon size={16} color={card.color} />
              </Flex>
              <Text fontSize="2xl" fontWeight="700" color="text.primary">
                {card.value}
              </Text>
            </Box>
          );
        })}
      </Grid>

      {/* Monitoring Check Aggregates */}
      <Grid templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }} gap={4} mb={6}>
        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Total Checks
          </Text>
          <Text fontSize="xl" fontWeight="700" color="text.primary">
            {summary.checks?.total ?? 0}
          </Text>
        </Box>
        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Successful Checks
          </Text>
          <Text fontSize="xl" fontWeight="700" color="#027A48">
            {summary.checks?.successful ?? 0}
          </Text>
        </Box>
        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Failed Checks
          </Text>
          <Text fontSize="xl" fontWeight="700" color="#B42318">
            {summary.checks?.failed ?? 0}
          </Text>
        </Box>
        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Overall Uptime
          </Text>
          <Text fontSize="xl" fontWeight="700" color="text.primary">
            {formatUptime(summary.checks?.uptime_percentage)}
          </Text>
        </Box>
      </Grid>

      {/* Monitoring Charts */}
      <DashboardCharts
        summary={summary}
        recentChecks={checksData?.results ?? []}
        featuredServiceName={featuredService?.name}
      />

      {/* Service Health Overview */}
      <Box
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="lg"
        p={5}
        mb={6}
      >
        <Flex align="center" justify="space-between" mb={4}>
          <Box>
            <Heading size="sm" fontWeight="600" color="text.primary">
              Service Health Overview
            </Heading>
            <Text fontSize="xs" color="text.muted">
              Latest health status of your monitored endpoints
            </Text>
          </Box>
          <Link href="/services">
            <Button variant="outline" size="xs">
              View all services
            </Button>
          </Link>
        </Flex>

        {summary.service_health.length === 0 ? (
          <EmptyState
            icon={<Server size={20} />}
            title="No services registered"
            description="Register your first website or API endpoint to start automated monitoring."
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
          <Box overflowX="auto">
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader>Service</Table.ColumnHeader>
                  <Table.ColumnHeader>Endpoint</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader>Last Checked</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {summary.service_health.map((svc) => (
                  <Table.Row key={svc.id} _hover={{ bg: "bg.canvas" }}>
                    <Table.Cell fontWeight="600">
                      <Link href={`/services/${svc.id}`} style={{ color: "#6D28D9" }}>
                        {svc.name}
                      </Link>
                    </Table.Cell>
                    <Table.Cell color="text.secondary" fontSize="xs" fontFamily="mono">
                      {svc.endpoint}
                    </Table.Cell>
                    <Table.Cell>
                      <ServiceStatusBadge status={svc.status} isActive={svc.is_active} />
                    </Table.Cell>
                    <Table.Cell color="text.muted" fontSize="xs">
                      {formatRelativeTime(svc.last_checked_at)}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        )}
      </Box>

      {/* Recent Alerts & Recent Incidents */}
      <Grid templateColumns={{ base: "1fr", lg: "1fr 1fr" }} gap={4}>
        <Box
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
          p={5}
        >
          <Flex align="center" justify="space-between" mb={4}>
            <Heading size="sm" fontWeight="600" color="text.primary">
              Recent Alerts
            </Heading>
            <Link href="/alerts">
              <Button variant="outline" size="xs">
                View all
              </Button>
            </Link>
          </Flex>
          {summary.recent_alerts.length === 0 ? (
            <Text fontSize="sm" color="text.muted" py={6} textAlign="center">
              No alerts triggered yet.
            </Text>
          ) : (
            <Stack gap={3}>
              {summary.recent_alerts.map((alert) => (
                <Flex
                  key={alert.id}
                  p={3}
                  borderWidth="1px"
                  borderColor="border.subtle"
                  borderRadius="md"
                  align="center"
                  justify="space-between"
                  gap={3}
                >
                  <Box minW={0}>
                    <Text fontSize="sm" fontWeight="600" color="text.primary" truncate>
                      {alert.title}
                    </Text>
                    <Text fontSize="xs" color="text.muted">
                      {alert.service_name} · {formatRelativeTime(alert.triggered_at)}
                    </Text>
                  </Box>
                  <Flex align="center" gap={2} flexShrink={0}>
                    <SeverityBadge value={alert.severity} />
                    <AlertStatusBadge status={alert.status} />
                  </Flex>
                </Flex>
              ))}
            </Stack>
          )}
        </Box>

        <Box
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
          p={5}
        >
          <Flex align="center" justify="space-between" mb={4}>
            <Heading size="sm" fontWeight="600" color="text.primary">
              Recent Incidents
            </Heading>
            <Link href="/incidents">
              <Button variant="outline" size="xs">
                View all
              </Button>
            </Link>
          </Flex>
          {summary.recent_incidents.length === 0 ? (
            <Text fontSize="sm" color="text.muted" py={6} textAlign="center">
              No incidents recorded.
            </Text>
          ) : (
            <Stack gap={3}>
              {summary.recent_incidents.map((inc) => (
                <Link key={inc.id} href={`/incidents/${inc.id}`}>
                  <Flex
                    p={3}
                    borderWidth="1px"
                    borderColor="border.subtle"
                    borderRadius="md"
                    align="center"
                    justify="space-between"
                    gap={3}
                    _hover={{ bg: "bg.canvas" }}
                  >
                    <Box minW={0}>
                      <Text fontSize="sm" fontWeight="600" color="text.primary" truncate>
                        {inc.title}
                      </Text>
                      <Text fontSize="xs" color="text.muted">
                        {inc.service_detail.name} · {formatRelativeTime(inc.created_at)}
                      </Text>
                    </Box>
                    <Flex align="center" gap={2} flexShrink={0}>
                      <SeverityBadge value={inc.priority} />
                      <IncidentStatusBadge status={inc.status} />
                    </Flex>
                  </Flex>
                </Link>
              ))}
            </Stack>
          )}
        </Box>
      </Grid>
    </Box>
  );
}
