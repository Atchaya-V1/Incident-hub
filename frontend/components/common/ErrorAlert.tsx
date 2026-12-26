"use client";

import { Box, Button, Flex, Text } from "@chakra-ui/react";
import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorAlertProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorAlert({ message, onRetry }: ErrorAlertProps) {
  return (
    <Flex
      align={{ base: "flex-start", sm: "center" }}
      justify="space-between"
      direction={{ base: "column", sm: "row" }}
      gap={3}
      p={4}
      bg="#FEF3F2"
      borderWidth="1px"
      borderColor="#FECDCA"
      borderRadius="lg"
      color="#B42318"
    >
      <Flex align="center" gap={2.5}>
        <AlertCircle size={18} />
        <Box>
          <Text fontSize="sm" fontWeight="600">
            Unable to load data
          </Text>
          <Text fontSize="sm">{message}</Text>
        </Box>
      </Flex>
      {onRetry && (
        <Button
          size="sm"
          variant="outline"
          borderColor="#FECDCA"
          color="#B42318"
          bg="white"
          _hover={{ bg: "#FFF5F5" }}
          onClick={onRetry}
        >
          <RefreshCw size={14} />
          Retry
        </Button>
      )}
    </Flex>
  );
}
