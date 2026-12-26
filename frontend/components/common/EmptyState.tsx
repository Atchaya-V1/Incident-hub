"use client";

import { Box, Flex, Heading, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Flex
      direction="column"
      align="center"
      justify="center"
      textAlign="center"
      py={12}
      px={6}
      bg="bg.surface"
      borderWidth="1px"
      borderColor="border.subtle"
      borderRadius="lg"
    >
      {icon && (
        <Box
          p={3}
          mb={3}
          borderRadius="full"
          bg="bg.subtle"
          color="text.muted"
        >
          {icon}
        </Box>
      )}
      <Heading size="sm" fontWeight="600" color="text.primary" mb={1}>
        {title}
      </Heading>
      <Text fontSize="sm" color="text.muted" maxW="420px" mb={action ? 4 : 0}>
        {description}
      </Text>
      {action}
    </Flex>
  );
}
