"use client";

import {
  Box,
  Button,
  Grid,
  Input,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { extractApiErrorMessage } from "@/utils/error";

const serviceFormSchema = z.object({
  name: z.string().trim().min(1, "Service name is required").max(150),
  endpoint: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .refine(
      (val) => val.startsWith("http://") || val.startsWith("https://"),
      "Endpoint must use http:// or https://"
    ),
  description: z.string().optional(),
  check_interval_seconds: z.coerce
    .number()
    .int("Must be a whole number")
    .min(60, "Minimum check interval is 60 seconds"),
  response_time_threshold: z.coerce
    .number()
    .int("Must be a whole number")
    .min(1, "Threshold must be a positive integer"),
});

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

interface ServiceFormProps {
  defaultValues?: Partial<ServiceFormValues>;
  onSubmit: (values: ServiceFormValues) => void;
  isSubmitting?: boolean;
  error?: unknown;
  submitLabel?: string;
  onCancel?: () => void;
}

export function ServiceForm({
  defaultValues,
  onSubmit,
  isSubmitting = false,
  error,
  submitLabel = "Save service",
  onCancel,
}: ServiceFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(serviceFormSchema) as any,
    defaultValues: {
      name: defaultValues?.name ?? "",
      endpoint: defaultValues?.endpoint ?? "",
      description: defaultValues?.description ?? "",
      check_interval_seconds: defaultValues?.check_interval_seconds ?? 300,
      response_time_threshold: defaultValues?.response_time_threshold ?? 1000,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Stack gap={4}>
        {Boolean(error) && (
          <Box
            p={3}
            borderRadius="md"
            bg="#FEF3F2"
            borderWidth="1px"
            borderColor="#FECDCA"
            color="#B42318"
            fontSize="sm"
          >
            {extractApiErrorMessage(error, "Failed to save service.")}
          </Box>
        )}

        <Box>
          <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
            Service Name *
          </Text>
          <Input
            {...register("name")}
            placeholder="e.g. Payment Gateway API"
            borderColor={errors.name ? "#F04438" : "border.subtle"}
          />
          {errors.name && (
            <Text fontSize="xs" color="#B42318" mt={1}>
              {errors.name.message}
            </Text>
          )}
        </Box>

        <Box>
          <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
            Endpoint URL *
          </Text>
          <Input
            {...register("endpoint")}
            placeholder="https://api.example.com/health"
            fontFamily="mono"
            fontSize="sm"
            borderColor={errors.endpoint ? "#F04438" : "border.subtle"}
          />
          {errors.endpoint && (
            <Text fontSize="xs" color="#B42318" mt={1}>
              {errors.endpoint.message}
            </Text>
          )}
        </Box>

        <Box>
          <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
            Description
          </Text>
          <Textarea
            {...register("description")}
            placeholder="Optional notes about this service"
            rows={3}
          />
        </Box>

        <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={4}>
          <Box>
            <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
              Monitoring Interval (seconds) *
            </Text>
            <Input
              {...register("check_interval_seconds")}
              type="number"
              min={60}
              borderColor={errors.check_interval_seconds ? "#F04438" : "border.subtle"}
            />
            <Text fontSize="xs" color="text.muted" mt={1}>
              Minimum 60 seconds (e.g. 60, 300, 600)
            </Text>
            {errors.check_interval_seconds && (
              <Text fontSize="xs" color="#B42318" mt={1}>
                {errors.check_interval_seconds.message}
              </Text>
            )}
          </Box>

          <Box>
            <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
              Response-Time Threshold (ms) *
            </Text>
            <Input
              {...register("response_time_threshold")}
              type="number"
              min={1}
              borderColor={errors.response_time_threshold ? "#F04438" : "border.subtle"}
            />
            <Text fontSize="xs" color="text.muted" mt={1}>
              Checks slower than this are marked Degraded
            </Text>
            {errors.response_time_threshold && (
              <Text fontSize="xs" color="#B42318" mt={1}>
                {errors.response_time_threshold.message}
              </Text>
            )}
          </Box>
        </Grid>

        <Box pt={2} display="flex" gap={3} justifyContent="flex-end">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            bg="brand.600"
            color="white"
            _hover={{ bg: "brand.700" }}
            loading={isSubmitting}
          >
            {submitLabel}
          </Button>
        </Box>
      </Stack>
    </form>
  );
}
