"use client";

import { Center, Spinner } from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { tokenStorage } from "@/services/api";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = tokenStorage.getAccessToken();
    router.replace(token ? "/dashboard" : "/login");
  }, [router]);

  return (
    <Center minH="100vh" bg="bg.canvas">
      <Spinner color="brand.600" size="lg" />
    </Center>
  );
}
