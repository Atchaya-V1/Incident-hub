"use client";

import { Box, Flex, Heading, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <Flex
      direction={{ base: "column", sm: "row" }}
      align={{ base: "flex-start", sm: "center" }}
      justify="space-between"
      gap={4}
      mb={6}
    >
      <Box>
        <Heading size="lg" fontWeight="700" color="text.primary" letterSpacing="-0.02em">
          {title}
        </Heading>
        {description && (
          <Text fontSize="sm" color="text.secondary" mt={1}>
            {description}
          </Text>
        )}
      </Box>
      {actions && <Flex gap={2} flexWrap="wrap">{actions}</Flex>}
    </Flex>
  );
}
