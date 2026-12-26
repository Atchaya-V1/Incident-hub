"use client";

import { Box, Grid, Skeleton, Stack } from "@chakra-ui/react";

export function CardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <Grid
      templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: `repeat(${Math.min(count, 6)}, 1fr)` }}
      gap={4}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <Box
          key={idx}
          p={5}
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          borderRadius="lg"
        >
          <Skeleton height="14px" width="60%" mb={3} />
          <Skeleton height="28px" width="40%" />
        </Box>
      ))}
    </Grid>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Box
      p={4}
      bg="bg.surface"
      borderWidth="1px"
      borderColor="border.subtle"
      borderRadius="lg"
    >
      <Stack gap={3}>
        {Array.from({ length: rows }).map((_, idx) => (
          <Skeleton key={idx} height="40px" borderRadius="md" />
        ))}
      </Stack>
    </Box>
  );
}
