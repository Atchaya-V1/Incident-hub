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
import { Activity, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRegister } from "@/hooks/useAuth";
import { extractApiErrorMessage } from "@/utils/error";

const registerSchema = z
  .object({
    username: z.string().min(3, "Username must be at least 3 characters"),
    email: z.string().email("Enter a valid email address"),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const registerMutation = useRegister();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      first_name: "",
      last_name: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (values: RegisterFormValues) => {
    registerMutation.mutate({
      username: values.username,
      email: values.email,
      password: values.password,
      first_name: values.first_name || "",
      last_name: values.last_name || "",
    });
  };

  return (
    <Flex minH="100vh" align="center" justify="center" bg="bg.canvas" px={4} py={8}>
      <Box
        w="full"
        maxW="460px"
        bg="bg.surface"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="xl"
        p={{ base: 6, sm: 8 }}
        boxShadow="sm"
      >
        <Flex align="center" gap={2.5} mb={6}>
          <Flex
            w={9}
            h={9}
            align="center"
            justify="center"
            borderRadius="lg"
            bg="brand.600"
            color="white"
          >
            <Activity size={18} />
          </Flex>
          <Box>
            <Heading size="md" fontWeight="700" color="text.primary">
              IncidentHub
            </Heading>
            <Text fontSize="xs" color="text.muted">
              Monitoring & Incident Management
            </Text>
          </Box>
        </Flex>

        <Heading size="lg" fontWeight="700" mb={1} color="text.primary">
          Create account
        </Heading>
        <Text fontSize="sm" color="text.secondary" mb={6}>
          Register to monitor your websites, APIs, and incidents.
        </Text>

        {registerMutation.isError && (
          <Box
            mb={4}
            p={3}
            borderRadius="md"
            bg="#FEF3F2"
            borderWidth="1px"
            borderColor="#FECDCA"
            color="#B42318"
            fontSize="sm"
          >
            {extractApiErrorMessage(registerMutation.error, "Registration failed.")}
          </Box>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack gap={4}>
            <Grid templateColumns={{ base: "1fr", sm: "1fr 1fr" }} gap={3}>
              <Box>
                <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                  First name
                </Text>
                <Input {...register("first_name")} placeholder="Alice" />
              </Box>
              <Box>
                <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                  Last name
                </Text>
                <Input {...register("last_name")} placeholder="Smith" />
              </Box>
            </Grid>

            <Box>
              <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                Username
              </Text>
              <Input
                {...register("username")}
                placeholder="alice"
                autoComplete="username"
                borderColor={errors.username ? "#F04438" : "border.subtle"}
              />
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
              <Input
                {...register("email")}
                type="email"
                placeholder="alice@example.com"
                autoComplete="email"
                borderColor={errors.email ? "#F04438" : "border.subtle"}
              />
              {errors.email && (
                <Text fontSize="xs" color="#B42318" mt={1}>
                  {errors.email.message}
                </Text>
              )}
            </Box>

            <Box>
              <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                Password
              </Text>
              <Box position="relative">
                <Input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  pr={10}
                  borderColor={errors.password ? "#F04438" : "border.subtle"}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  position="absolute"
                  right={1.5}
                  top="50%"
                  transform="translateY(-50%)"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  color="text.muted"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </Button>
              </Box>
              {errors.password && (
                <Text fontSize="xs" color="#B42318" mt={1}>
                  {errors.password.message}
                </Text>
              )}
            </Box>

            <Box>
              <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5}>
                Confirm password
              </Text>
              <Input
                {...register("confirmPassword")}
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter password"
                autoComplete="new-password"
                borderColor={errors.confirmPassword ? "#F04438" : "border.subtle"}
              />
              {errors.confirmPassword && (
                <Text fontSize="xs" color="#B42318" mt={1}>
                  {errors.confirmPassword.message}
                </Text>
              )}
            </Box>

            <Button
              type="submit"
              bg="brand.600"
              color="white"
              _hover={{ bg: "brand.700" }}
              loading={registerMutation.isPending}
              w="full"
              mt={2}
            >
              Create account
            </Button>
          </Stack>
        </form>

        <Text fontSize="sm" color="text.secondary" textAlign="center" mt={6}>
          Already have an account?{" "}
          <Link href="/login" style={{ color: "#6D28D9", fontWeight: 600 }}>
            Sign in
          </Link>
        </Text>
      </Box>
    </Flex>
  );
}
