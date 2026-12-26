"use client";

import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LogOut, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ErrorAlert } from "@/components/common/ErrorAlert";
import { PageHeader } from "@/components/common/PageHeader";
import { RoleBadge } from "@/components/common/StatusBadge";
import { useCurrentUser, useLogout, useUpdateProfile } from "@/hooks/useAuth";
import { extractApiErrorMessage } from "@/utils/error";
import { formatDateTime } from "@/utils/format";

const profileSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters"),
  email: z.string().trim().email("Enter a valid email address"),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function SettingsPage() {
  const { data: user } = useCurrentUser();
  const updateProfile = useUpdateProfile();
  const logout = useLogout();
  const [savedBanner, setSavedBanner] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      first_name: "",
      last_name: "",
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        username: user.username,
        email: user.email,
        first_name: user.first_name ?? "",
        last_name: user.last_name ?? "",
      });
    }
  }, [user, reset]);

  const onSubmit = (values: ProfileFormValues) => {
    setSavedBanner(false);
    updateProfile.mutate(
      {
        username: values.username,
        email: values.email,
        first_name: values.first_name ?? "",
        last_name: values.last_name ?? "",
      },
      {
        onSuccess: () => setSavedBanner(true),
      }
    );
  };

  return (
    <Box maxW="720px">
      <PageHeader
        title="Settings"
        description="Manage your IncidentHub profile"
        actions={
          <Button
            variant="outline"
            size="sm"
            color="#B42318"
            borderColor="#FECDCA"
            _hover={{ bg: "#FEF3F2" }}
            onClick={logout}
          >
            <LogOut size={15} />
            Sign out
          </Button>
        }
      />

      <Box
        p={6}
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="lg"
      >
        <Flex align="center" justify="space-between" mb={5}>
          <Box>
            <Heading size="sm" fontWeight="600">
              Account Profile
            </Heading>
            {user && (
              <Text fontSize="xs" color="text.muted" mt={0.5}>
                Member since {formatDateTime(user.date_joined)}
              </Text>
            )}
          </Box>
          {user && <RoleBadge role={user.role} />}
        </Flex>

        {savedBanner && (
          <Box
            mb={4}
            p={3}
            borderRadius="md"
            bg="#ECFDF3"
            borderWidth="1px"
            borderColor="#ABEFC6"
            color="#027A48"
            fontSize="sm"
          >
            Profile updated successfully.
          </Box>
        )}

        {updateProfile.isError && (
          <Box mb={4}>
            <ErrorAlert
              message={extractApiErrorMessage(
                updateProfile.error,
                "Failed to update profile."
              )}
            />
          </Box>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap={4}>
            <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={4}>
              <Box>
                <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                  First name
                </Text>
                <Input {...register("first_name")} />
              </Box>
              <Box>
                <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                  Last name
                </Text>
                <Input {...register("last_name")} />
              </Box>
            </Grid>

            <Box>
              <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                Username
              </Text>
              <Input {...register("username")} />
              {errors.username && (
                <Text fontSize="xs" color="#B42318" mt={1}>
                  {errors.username.message}
                </Text>
              )}
            </Box>

            <Box>
              <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                Email
              </Text>
              <Input {...register("email")} type="email" />
              {errors.email && (
                <Text fontSize="xs" color="#B42318" mt={1}>
                  {errors.email.message}
                </Text>
              )}
            </Box>

            <Box>
              <Text fontSize="sm" fontWeight="500" mb={1}>
                Role
              </Text>
              <Text fontSize="sm" color="text.muted">
                {user?.role ?? "—"} (managed by administrators)
              </Text>
            </Box>

            <Flex justify="flex-end" pt={2}>
              <Button
                type="submit"
                bg="brand.600"
                color="white"
                _hover={{ bg: "brand.700" }}
                loading={updateProfile.isPending}
              >
                <Save size={15} />
                Save changes
              </Button>
            </Flex>
          </Stack>
        </form>
      </Box>
    </Box>
  );
}
