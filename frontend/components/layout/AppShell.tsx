"use client";

import {
  Box,
  Button,
  Center,
  Flex,
  Heading,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  Settings,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/providers/auth-provider";
import { RoleBadge } from "@/components/common/StatusBadge";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Services", href: "/services", icon: Server },
  { label: "Alerts", href: "/alerts", icon: Bell },
  { label: "Incidents", href: "/incidents", icon: Flame },
  { label: "Team", href: "/team", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
];

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/services/new")) return "Register Service";
  if (pathname.startsWith("/services/")) return "Service Details";
  if (pathname.startsWith("/services")) return "Services";
  if (pathname.startsWith("/alerts")) return "Alerts";
  if (pathname.startsWith("/incidents/")) return "Incident Details";
  if (pathname.startsWith("/incidents")) return "Incidents";
  if (pathname.startsWith("/team")) return "Team";
  if (pathname.startsWith("/settings")) return "Settings";
  return "Overview";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  const pageTitle = useMemo(() => getPageTitle(pathname), [pathname]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <Center minH="100vh" bg="bg.canvas">
        <Stack align="center" gap={3}>
          <Spinner color="brand.600" size="lg" />
          <Text fontSize="sm" color="text.muted">
            Loading workspace...
          </Text>
        </Stack>
      </Center>
    );
  }

  const sidebarWidth = collapsed ? "76px" : "248px";

  const SidebarContent = (
    <Flex direction="column" h="full" justify="space-between" py={5} px={collapsed ? 2.5 : 4}>
      <Box>
        <Flex align="center" justify={collapsed ? "center" : "space-between"} mb={7} px={1}>
          <Link href="/dashboard">
            <Flex align="center" gap={2.5}>
              <Flex
                w={8}
                h={8}
                align="center"
                justify="center"
                borderRadius="lg"
                bg="brand.600"
                color="white"
                flexShrink={0}
              >
                <Activity size={17} />
              </Flex>
              {!collapsed && (
                <Heading size="md" fontWeight="700" color="text.primary" letterSpacing="-0.02em">
                  IncidentHub
                </Heading>
              )}
            </Flex>
          </Link>
          <Button
            display={{ base: "none", lg: "inline-flex" }}
            variant="ghost"
            size="xs"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            color="text.muted"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </Button>
        </Flex>

        <Stack gap={1} as="nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

            return (
              <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)}>
                <Flex
                  align="center"
                  justify={collapsed ? "center" : "flex-start"}
                  gap={3}
                  px={3}
                  py={2.5}
                  borderRadius="md"
                  fontSize="sm"
                  fontWeight={active ? "600" : "500"}
                  bg={active ? "brand.50" : "transparent"}
                  color={active ? "brand.700" : "text.secondary"}
                  _hover={{
                    bg: active ? "brand.50" : "bg.subtle",
                    color: active ? "brand.700" : "text.primary",
                  }}
                  transition="background 0.15s ease"
                  title={collapsed ? item.label : undefined}
                >
                  <Icon size={18} />
                  {!collapsed && <Text>{item.label}</Text>}
                </Flex>
              </Link>
            );
          })}
        </Stack>
      </Box>

      <Box pt={4} borderTopWidth="1px" borderColor="border.subtle">
        {!collapsed && (
          <Box mb={3} px={2}>
            <Flex align="center" justify="space-between" mb={0.5}>
              <Text fontSize="sm" fontWeight="600" color="text.primary" truncate>
                {user.username}
              </Text>
              <RoleBadge role={user.role} />
            </Flex>
            <Text fontSize="xs" color="text.muted" truncate>
              {user.email}
            </Text>
          </Box>
        )}
        <Button
          variant="ghost"
          size="sm"
          w="full"
          justifyContent={collapsed ? "center" : "flex-start"}
          color="text.secondary"
          _hover={{ bg: "#FEF3F2", color: "#B42318" }}
          onClick={logout}
        >
          <LogOut size={16} />
          {!collapsed && <Text ml={2}>Sign out</Text>}
        </Button>
      </Box>
    </Flex>
  );

  return (
    <Flex minH="100vh" bg="bg.canvas">
      {/* Desktop Sidebar */}
      <Box
        display={{ base: "none", lg: "block" }}
        w={sidebarWidth}
        flexShrink={0}
        bg="bg.surface"
        borderRightWidth="1px"
        borderColor="border.subtle"
        position="sticky"
        top={0}
        h="100vh"
        transition="width 0.15s ease"
      >
        {SidebarContent}
      </Box>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <Box
          display={{ base: "block", lg: "none" }}
          position="fixed"
          inset={0}
          zIndex={50}
          bg="blackAlpha.400"
          onClick={() => setMobileOpen(false)}
        >
          <Box
            w="260px"
            h="full"
            bg="bg.surface"
            borderRightWidth="1px"
            borderColor="border.subtle"
            onClick={(e) => e.stopPropagation()}
          >
            <Flex justify="flex-end" pt={3} pr={3}>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X size={18} />
              </Button>
            </Flex>
            {SidebarContent}
          </Box>
        </Box>
      )}

      {/* Main Content Area */}
      <Flex direction="column" flex={1} minW={0}>
        <Flex
          as="header"
          h="64px"
          px={{ base: 4, md: 8 }}
          bg="bg.surface"
          borderBottomWidth="1px"
          borderColor="border.subtle"
          align="center"
          justify="space-between"
          position="sticky"
          top={0}
          zIndex={20}
        >
          <Flex align="center" gap={3}>
            <Button
              display={{ base: "inline-flex", lg: "none" }}
              variant="ghost"
              size="sm"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </Button>
            <Box>
              <Text fontSize="xs" color="text.muted" fontWeight="500">
                IncidentHub
              </Text>
              <Heading size="sm" fontWeight="600" color="text.primary">
                {pageTitle}
              </Heading>
            </Box>
          </Flex>

          <Flex align="center" gap={3}>
            <Link href="/alerts">
              <Button variant="ghost" size="sm" color="text.secondary" aria-label="View alerts">
                <Bell size={18} />
              </Button>
            </Link>
            <Link href="/settings">
              <Flex
                align="center"
                gap={2}
                px={2.5}
                py={1.5}
                borderRadius="md"
                borderWidth="1px"
                borderColor="border.subtle"
                bg="bg.canvas"
                _hover={{ bg: "bg.subtle" }}
              >
                <Flex
                  w={6}
                  h={6}
                  borderRadius="full"
                  bg="brand.600"
                  color="white"
                  align="center"
                  justify="center"
                  fontSize="xs"
                  fontWeight="700"
                >
                  {user.username.slice(0, 1).toUpperCase()}
                </Flex>
                <Text
                  display={{ base: "none", sm: "block" }}
                  fontSize="sm"
                  fontWeight="500"
                  color="text.primary"
                >
                  {user.username}
                </Text>
              </Flex>
            </Link>
          </Flex>
        </Flex>

        <Box as="main" flex={1} p={{ base: 4, md: 8 }} maxW="1400px" w="full" mx="auto">
          {children}
        </Box>
      </Flex>
    </Flex>
  );
}
