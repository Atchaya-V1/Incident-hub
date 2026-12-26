"use client";

import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Input,
  NativeSelect,
  Stack,
  Table,
  Text,
} from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import { Search, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import {
  IncidentStatusBadge,
  RoleBadge,
  SeverityBadge,
} from "@/components/common/StatusBadge";
import { teamApi } from "@/services/team";
import type { UserRole } from "@/types/api";
import { extractApiErrorMessage } from "@/utils/error";
import { formatDateTime, formatRelativeTime } from "@/utils/format";

export default function TeamPage() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["team", { search, roleFilter }],
    queryFn: () =>
      teamApi.list({
        search: search.trim() || undefined,
        role: roleFilter,
      }),
  });

  const memberIncidentsQuery = useQuery({
    queryKey: ["team-incidents", selectedMemberId],
    queryFn: () => teamApi.getIncidents(selectedMemberId!),
    enabled: selectedMemberId !== null,
  });

  const members = data?.results ?? [];

  return (
    <Box>
      <PageHeader
        title="Team"
        description="Read-only directory of authorized team members and their assigned incidents"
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
            placeholder="Search team members by username, email, or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Box>

        <NativeSelect.Root size="sm" w={{ base: "full", md: "180px" }}>
          <NativeSelect.Field
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | "")}
          >
            <option value="">All roles</option>
            <option value="ADMIN">Admin</option>
            <option value="MANAGER">Manager</option>
            <option value="ENGINEER">Engineer</option>
            <option value="VIEWER">Viewer</option>
          </NativeSelect.Field>
        </NativeSelect.Root>
      </Flex>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorAlert
          message={extractApiErrorMessage(
            error,
            "You do not have permission to view team members."
          )}
          onRetry={() => refetch()}
        />
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title="No team members available"
          description="No active team members matched your search or role filter."
        />
      ) : (
        <Stack gap={6}>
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
                  <Table.ColumnHeader>Username</Table.ColumnHeader>
                  <Table.ColumnHeader>Email</Table.ColumnHeader>
                  <Table.ColumnHeader>Role</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader>Joined</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right">Incidents</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {members.map((member) => (
                  <Table.Row key={member.id} _hover={{ bg: "bg.canvas" }}>
                    <Table.Cell fontWeight="600" color="text.primary">
                      {member.username}
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.secondary">
                      {member.email}
                    </Table.Cell>
                    <Table.Cell>
                      <RoleBadge role={member.role} />
                    </Table.Cell>
                    <Table.Cell>
                      <Badge
                        px={2}
                        py={0.5}
                        borderRadius="full"
                        fontSize="xs"
                        bg={member.is_active ? "#ECFDF3" : "#F3F4F6"}
                        color={member.is_active ? "#027A48" : "#4B5563"}
                      >
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="text.muted">
                      {formatDateTime(member.date_joined)}
                    </Table.Cell>
                    <Table.Cell textAlign="right">
                      <Button
                        size="xs"
                        variant={selectedMemberId === member.id ? "solid" : "outline"}
                        bg={selectedMemberId === member.id ? "brand.600" : "transparent"}
                        color={selectedMemberId === member.id ? "white" : "text.primary"}
                        onClick={() =>
                          setSelectedMemberId((prev) =>
                            prev === member.id ? null : member.id
                          )
                        }
                      >
                        View assigned
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {selectedMemberId !== null && (
            <Box
              p={5}
              bg="bg.surface"
              borderWidth="1px"
              borderColor="border.subtle"
              borderRadius="lg"
            >
              <Heading size="sm" fontWeight="600" mb={3}>
                Assigned Incidents (scoped to your services)
              </Heading>
              {memberIncidentsQuery.isLoading ? (
                <TableSkeleton rows={3} />
              ) : (memberIncidentsQuery.data?.results.length ?? 0) === 0 ? (
                <Text fontSize="sm" color="text.muted">
                  No incidents on your services are assigned to this team member.
                </Text>
              ) : (
                <Stack gap={2}>
                  {memberIncidentsQuery.data!.results.map((inc) => (
                    <Link key={inc.id} href={`/incidents/${inc.id}`}>
                      <Flex
                        p={3}
                        borderWidth="1px"
                        borderColor="border.subtle"
                        borderRadius="md"
                        align="center"
                        justify="space-between"
                        _hover={{ bg: "bg.canvas" }}
                      >
                        <Box>
                          <Text fontSize="sm" fontWeight="600">
                            INC-{inc.id}: {inc.title}
                          </Text>
                          <Text fontSize="xs" color="text.muted">
                            {inc.service_detail.name} · {formatRelativeTime(inc.created_at)}
                          </Text>
                        </Box>
                        <Flex gap={2}>
                          <SeverityBadge value={inc.priority} />
                          <IncidentStatusBadge status={inc.status} />
                        </Flex>
                      </Flex>
                    </Link>
                  ))}
                </Stack>
              )}
            </Box>
          )}
        </Stack>
      )}
    </Box>
  );
}
