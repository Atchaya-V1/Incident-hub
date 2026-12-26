"use client";

import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  NativeSelect,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MessageSquare, Send } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { CardsSkeleton, TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import {
  AlertStatusBadge,
  IncidentStatusBadge,
  SeverityBadge,
} from "@/components/common/StatusBadge";
import { VALID_INCIDENT_TRANSITIONS } from "@/constants/routes";
import { incidentApi } from "@/services/incident";
import { teamApi } from "@/services/team";
import type { IncidentStatus } from "@/types/api";
import { extractApiErrorMessage } from "@/utils/error";
import { formatDateTime } from "@/utils/format";

const TRANSITION_ACTION_MAP: Record<
  Exclude<IncidentStatus, "OPEN">,
  { action: "acknowledge" | "investigate" | "resolve" | "close"; label: string }
> = {
  ACKNOWLEDGED: { action: "acknowledge", label: "Acknowledge" },
  INVESTIGATING: { action: "investigate", label: "Investigate" },
  RESOLVED: { action: "resolve", label: "Resolve" },
  CLOSED: { action: "close", label: "Close" },
};

export default function IncidentDetailPage() {
  const params = useParams<{ id: string }>();
  const incidentId = Number(params.id);
  const queryClient = useQueryClient();
  const [commentText, setCommentText] = useState("");
  const [selectedAssignee, setSelectedAssignee] = useState("");

  const incidentQuery = useQuery({
    queryKey: ["incident", incidentId],
    queryFn: () => incidentApi.get(incidentId),
    enabled: Number.isFinite(incidentId),
  });

  const commentsQuery = useQuery({
    queryKey: ["incident-comments", incidentId],
    queryFn: () => incidentApi.getComments(incidentId),
    enabled: Number.isFinite(incidentId),
  });

  const activitiesQuery = useQuery({
    queryKey: ["incident-activities", incidentId],
    queryFn: () => incidentApi.getActivities(incidentId),
    enabled: Number.isFinite(incidentId),
  });

  const teamQuery = useQuery({
    queryKey: ["team", { page: 1 }],
    queryFn: () => teamApi.list({ page: 1 }),
    retry: false,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["incident", incidentId] });
    queryClient.invalidateQueries({ queryKey: ["incident-comments", incidentId] });
    queryClient.invalidateQueries({ queryKey: ["incident-activities", incidentId] });
    queryClient.invalidateQueries({ queryKey: ["incidents"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const transitionMutation = useMutation({
    mutationFn: (action: "acknowledge" | "investigate" | "resolve" | "close") =>
      incidentApi.transition(incidentId, action),
    onSuccess: invalidateAll,
  });

  const assignMutation = useMutation({
    mutationFn: (userId: number) => incidentApi.assign(incidentId, userId),
    onSuccess: () => {
      invalidateAll();
      setSelectedAssignee("");
    },
  });

  const commentMutation = useMutation({
    mutationFn: (message: string) => incidentApi.addComment(incidentId, message),
    onSuccess: () => {
      invalidateAll();
      setCommentText("");
    },
  });

  if (incidentQuery.isLoading) {
    return (
      <Stack gap={6}>
        <PageHeader title="Incident Details" />
        <CardsSkeleton count={4} />
        <TableSkeleton rows={5} />
      </Stack>
    );
  }

  if (incidentQuery.isError || !incidentQuery.data) {
    return (
      <Stack gap={4}>
        <Link href="/incidents">
          <Button variant="outline" size="sm">
            <ArrowLeft size={15} />
            Back to incidents
          </Button>
        </Link>
        <ErrorAlert
          message={extractApiErrorMessage(incidentQuery.error, "Incident not found.")}
          onRetry={() => incidentQuery.refetch()}
        />
      </Stack>
    );
  }

  const incident = incidentQuery.data;
  const validNextStatuses = VALID_INCIDENT_TRANSITIONS[incident.status] ?? [];
  const comments = commentsQuery.data?.results ?? [];
  const activities = activitiesQuery.data?.results ?? [];

  return (
    <Box>
      <PageHeader
        title={`INC-${incident.id}: ${incident.title}`}
        description={`Service: ${incident.service_detail.name}`}
        actions={
          <>
            <Link href="/incidents">
              <Button variant="outline" size="sm">
                <ArrowLeft size={15} />
                Back
              </Button>
            </Link>
            {validNextStatuses.map((nextStatus) => {
              const cfg = TRANSITION_ACTION_MAP[nextStatus as Exclude<IncidentStatus, "OPEN">];
              if (!cfg) return null;
              return (
                <Button
                  key={nextStatus}
                  size="sm"
                  bg={nextStatus === "RESOLVED" ? "#027A48" : "brand.600"}
                  color="white"
                  _hover={{ opacity: 0.9 }}
                  onClick={() => transitionMutation.mutate(cfg.action)}
                  loading={
                    transitionMutation.isPending && transitionMutation.variables === cfg.action
                  }
                >
                  {cfg.label}
                </Button>
              );
            })}
          </>
        }
      />

      {(transitionMutation.isError || assignMutation.isError || commentMutation.isError) && (
        <Box mb={4}>
          <ErrorAlert
            message={extractApiErrorMessage(
              transitionMutation.error || assignMutation.error || commentMutation.error,
              "Action failed."
            )}
          />
        </Box>
      )}

      {/* Metadata Cards */}
      <Grid templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }} gap={4} mb={6}>
        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={2}>
            Status
          </Text>
          <IncidentStatusBadge status={incident.status} />
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={2}>
            Priority
          </Text>
          <SeverityBadge value={incident.priority} />
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Assigned To
          </Text>
          <Text fontSize="sm" fontWeight="600" color="text.primary">
            {incident.assigned_to_detail ? incident.assigned_to_detail.username : "Unassigned"}
          </Text>
        </Box>

        <Box p={4} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
          <Text fontSize="xs" fontWeight="600" color="text.muted" textTransform="uppercase" mb={1}>
            Created / Resolved
          </Text>
          <Text fontSize="xs" color="text.secondary">
            Created: {formatDateTime(incident.created_at)}
          </Text>
          <Text fontSize="xs" color="text.muted">
            Resolved: {incident.resolved_at ? formatDateTime(incident.resolved_at) : "—"}
          </Text>
        </Box>
      </Grid>

      <Grid templateColumns={{ base: "1fr", lg: "2fr 1fr" }} gap={6}>
        <Stack gap={6}>
          {/* Description & Related Alerts */}
          <Box p={5} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
            <Heading size="sm" fontWeight="600" mb={2}>
              Description
            </Heading>
            <Text fontSize="sm" color="text.secondary" mb={5} whiteSpace="pre-wrap">
              {incident.description || "No description provided."}
            </Text>

            <Heading size="sm" fontWeight="600" mb={3}>
              Related Alerts ({incident.alerts_detail.length})
            </Heading>
            {incident.alerts_detail.length === 0 ? (
              <Text fontSize="sm" color="text.muted">
                No alerts attached to this incident.
              </Text>
            ) : (
              <Stack gap={2}>
                {incident.alerts_detail.map((alert) => (
                  <Flex
                    key={alert.id}
                    p={3}
                    borderWidth="1px"
                    borderColor="border.subtle"
                    borderRadius="md"
                    align="center"
                    justify="space-between"
                  >
                    <Box>
                      <Text fontSize="sm" fontWeight="600">
                        {alert.title}
                      </Text>
                      <Text fontSize="xs" color="text.muted">
                        Triggered {formatDateTime(alert.triggered_at)}
                      </Text>
                    </Box>
                    <Flex gap={2}>
                      <SeverityBadge value={alert.severity} />
                      <AlertStatusBadge status={alert.status} />
                    </Flex>
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Comments */}
          <Box p={5} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
            <Flex align="center" gap={2} mb={4}>
              <MessageSquare size={17} color="#6D28D9" />
              <Heading size="sm" fontWeight="600">
                Comments ({comments.length})
              </Heading>
            </Flex>

            <Stack gap={3} mb={5}>
              {comments.length === 0 ? (
                <Text fontSize="sm" color="text.muted">
                  No comments yet.
                </Text>
              ) : (
                comments.map((c) => (
                  <Box
                    key={c.id}
                    p={3.5}
                    bg="bg.canvas"
                    borderWidth="1px"
                    borderColor="border.subtle"
                    borderRadius="md"
                  >
                    <Flex justify="space-between" mb={1}>
                      <Text fontSize="xs" fontWeight="600" color="text.primary">
                        {c.author_detail?.username ?? "Unknown"}
                      </Text>
                      <Text fontSize="xs" color="text.muted">
                        {formatDateTime(c.created_at)}
                      </Text>
                    </Flex>
                    <Text fontSize="sm" color="text.secondary" whiteSpace="pre-wrap">
                      {c.message}
                    </Text>
                  </Box>
                ))
              )}
            </Stack>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (commentText.trim()) {
                  commentMutation.mutate(commentText.trim());
                }
              }}
            >
              <Stack gap={2}>
                <Textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add an investigation update or comment..."
                  rows={3}
                />
                <Flex justify="flex-end">
                  <Button
                    type="submit"
                    size="sm"
                    bg="brand.600"
                    color="white"
                    _hover={{ bg: "brand.700" }}
                    disabled={!commentText.trim()}
                    loading={commentMutation.isPending}
                  >
                    <Send size={14} />
                    Post comment
                  </Button>
                </Flex>
              </Stack>
            </form>
          </Box>
        </Stack>

        {/* Right Sidebar: Assignment & Activity Timeline */}
        <Stack gap={6}>
          <Box p={5} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
            <Heading size="sm" fontWeight="600" mb={3}>
              Assign Incident
            </Heading>
            <Stack gap={3}>
              <NativeSelect.Root size="sm">
                <NativeSelect.Field
                  value={selectedAssignee}
                  onChange={(e) => setSelectedAssignee(e.target.value)}
                >
                  <option value="">Select team member...</option>
                  {(teamQuery.data?.results ?? [])
                    .filter((m) => m.role !== "VIEWER")
                    .map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.username} ({member.role})
                      </option>
                    ))}
                </NativeSelect.Field>
              </NativeSelect.Root>
              <Button
                size="sm"
                variant="outline"
                disabled={!selectedAssignee}
                loading={assignMutation.isPending}
                onClick={() => assignMutation.mutate(Number(selectedAssignee))}
              >
                Assign
              </Button>
            </Stack>
          </Box>

          <Box p={5} bg="bg.surface" borderWidth="1px" borderColor="border.subtle" borderRadius="lg">
            <Heading size="sm" fontWeight="600" mb={4}>
              Activity Timeline
            </Heading>
            {activities.length === 0 ? (
              <Text fontSize="sm" color="text.muted">
                No activity recorded.
              </Text>
            ) : (
              <Stack gap={3}>
                {activities.map((act) => (
                  <Box
                    key={act.id}
                    pl={3}
                    borderLeftWidth="2px"
                    borderLeftColor="brand.300"
                  >
                    <Text fontSize="xs" fontWeight="600" color="text.primary">
                      {act.action}
                    </Text>
                    <Text fontSize="xs" color="text.secondary">
                      {act.description}
                    </Text>
                    <Text fontSize="xs" color="text.muted" mt={0.5}>
                      {act.actor_detail?.username ?? "System"} · {formatDateTime(act.created_at)}
                    </Text>
                  </Box>
                ))}
              </Stack>
            )}
          </Box>
        </Stack>
      </Grid>
    </Box>
  );
}
