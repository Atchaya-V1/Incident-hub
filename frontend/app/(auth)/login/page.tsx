"use client";

import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Activity, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useLogin } from "@/hooks/useAuth";
import { extractApiErrorMessage } from "@/utils/error";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginForm() {
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered") === "1";
  const [showPassword, setShowPassword] = useState(false);
  const loginMutation = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values);
  };

  return (
    <Box
      w="full"
      maxW="420px"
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
        Sign in
      </Heading>
      <Text fontSize="sm" color="text.secondary" mb={6}>
        Enter your credentials to access your monitoring workspace.
      </Text>

      {registered && (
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
          Account created successfully. Please sign in.
        </Box>
      )}

      {loginMutation.isError && (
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
          {extractApiErrorMessage(loginMutation.error, "Invalid username or password.")}
        </Box>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap={4}>
          <Box>
            <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5} color="text.primary">
              Username
            </Text>
            <Input
              {...register("username")}
              placeholder="your-username"
              autoComplete="username"
              size="md"
              borderColor={errors.username ? "#F04438" : "border.subtle"}
            />
            {errors.username && (
              <Text fontSize="xs" color="#B42318" mt={1}>
                {errors.username.message}
              </Text>
            )}
          </Box>

          <Box>
            <Text as="label" display="block" fontSize="sm" fontWeight="500" mb={1.5} color="text.primary">
              Password
            </Text>
            <Box position="relative">
              <Input
                {...register("password")}
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="current-password"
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

          <Button
            type="submit"
            bg="brand.600"
            color="white"
            _hover={{ bg: "brand.700" }}
            loading={loginMutation.isPending}
            w="full"
            mt={2}
          >
            Sign in
          </Button>
        </Stack>
      </form>

      <Text fontSize="sm" color="text.secondary" textAlign="center" mt={6}>
        Don&apos;t have an account?{" "}
        <Link href="/register" style={{ color: "#6D28D9", fontWeight: 600 }}>
          Create one
        </Link>
      </Text>
    </Box>
  );
}

export default function LoginPage() {
  return (
    <Flex minH="100vh" align="center" justify="center" bg="bg.canvas" px={4} py={8}>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </Flex>
  );
}
