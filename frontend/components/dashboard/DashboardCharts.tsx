"use client";

import { Box, Grid, Heading, Text } from "@chakra-ui/react";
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
import type { DashboardSummary, ServiceCheck } from "@/types/api";

interface DashboardChartsProps {
  summary: DashboardSummary;
  recentChecks: ServiceCheck[];
  featuredServiceName?: string;
}

export function DashboardCharts({
  summary,
  recentChecks,
  featuredServiceName,
}: DashboardChartsProps) {
  const healthDistribution = [
    { name: "Healthy", value: summary.services.healthy, color: "#12B76A" },
    { name: "Degraded", value: summary.services.degraded, color: "#F79009" },
    { name: "Down", value: summary.services.down, color: "#F04438" },
    { name: "Paused", value: summary.services.paused, color: "#98A2B3" },
  ];

  const responseTrend = [...recentChecks]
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
    <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={4} mb={6}>
      <Box
        p={5}
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="lg"
      >
        <Heading size="sm" fontWeight="600" color="text.primary" mb={1}>
          Response-Time Trend
        </Heading>
        <Text fontSize="xs" color="text.muted" mb={4}>
          {featuredServiceName
            ? `Latest checks for ${featuredServiceName} (ms)`
            : "Response times from recent monitoring checks"}
        </Text>
        {responseTrend.length === 0 ? (
          <Box py={12} textAlign="center">
            <Text fontSize="sm" color="text.muted">
              No monitoring check history available yet.
            </Text>
          </Box>
        ) : (
          <Box h="240px" w="full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={responseTrend}>
                <defs>
                  <linearGradient id="rtGradient" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#rtGradient)"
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
        <Heading size="sm" fontWeight="600" color="text.primary" mb={1}>
          Health Distribution
        </Heading>
        <Text fontSize="xs" color="text.muted" mb={4}>
          Current status across registered services
        </Text>
        {summary.services.total === 0 ? (
          <Box py={12} textAlign="center">
            <Text fontSize="sm" color="text.muted">
              No services registered yet.
            </Text>
          </Box>
        ) : (
          <Box h="240px" w="full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={healthDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#6B7280" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6B7280" }} />
                <Tooltip />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {healthDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Box>
    </Grid>
  );
}
