"use client";

import { Box, Button } from "@chakra-ui/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { ServiceForm, type ServiceFormValues } from "@/components/forms/ServiceForm";
import { serviceApi } from "@/services/service";

export default function NewServicePage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: (values: ServiceFormValues) => serviceApi.create(values),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.push(`/services/${created.id}?created=1`);
    },
  });

  return (
    <Box maxW="720px">
      <PageHeader
        title="Register Service"
        description="Configure an HTTP or HTTPS endpoint for automated monitoring"
        actions={
          <Link href="/services">
            <Button variant="outline" size="sm">
              <ArrowLeft size={15} />
              Back to services
            </Button>
          </Link>
        }
      />

      <Box
        p={6}
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="lg"
      >
        <ServiceForm
          onSubmit={(values) => createMutation.mutate(values)}
          isSubmitting={createMutation.isPending}
          error={createMutation.error}
          submitLabel="Register service"
          onCancel={() => router.push("/services")}
        />
      </Box>
    </Box>
  );
}
