"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AppBar,
  Box,
  Button,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  LayoutDashboard,
  FileText,
  MessageSquareText,
  Settings,
  Menu,
  Sun,
  Moon,
  Sparkles,
  LogOut,
} from "lucide-react";
import { useThemeMode } from "./ThemeRegistry";

const DRAWER_WIDTH = 252;

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "AI Assistant", href: "/assistant", icon: MessageSquareText },
  { label: "Settings", href: "/settings", icon: Settings },
];

interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const { mode, toggleMode } = useThemeMode();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const isAuthRoute = pathname === "/login";

  useEffect(() => {
    if (isAuthRoute) {
      setAuthChecked(true);
      return;
    }

    let cancelled = false;
    setAuthChecked(false);

    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Unauthenticated");
        }
        return (await res.json()) as { user: AuthUser };
      })
      .then((data) => {
        if (!cancelled) {
          setUser(data.user);
          setAuthChecked(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
          setAuthChecked(true);
          router.replace("/login");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthRoute, pathname, router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.replace("/login");
  };

  if (isAuthRoute) {
    return <>{children}</>;
  }

  if (!authChecked || !user) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: "background.default",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  const drawerContent = (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        bgcolor: "background.paper",
      }}
    >
      <Box
        sx={{
          px: 2.5,
          py: 2.25,
          display: "flex",
          alignItems: "center",
          gap: 1.5,
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            bgcolor: "primary.main",
            color: "primary.contrastText",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Sparkles size={20} />
        </Box>
        <Box>
          <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
            DocuMind AI
          </Typography>
          <Typography variant="caption" color="text.secondary">
            RAG Document Assistant
          </Typography>
        </Box>
      </Box>

      <Divider />

      <List sx={{ px: 1.5, py: 2, flexGrow: 1 }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <ListItemButton
              key={item.href}
              component={Link}
              href={item.href}
              selected={active}
              onClick={() => isMobile && setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                "&.Mui-selected": {
                  bgcolor:
                    mode === "light"
                      ? "rgba(37, 99, 235, 0.08)"
                      : "rgba(96, 165, 250, 0.14)",
                  color: "primary.main",
                  "&:hover": {
                    bgcolor:
                      mode === "light"
                        ? "rgba(37, 99, 235, 0.12)"
                        : "rgba(96, 165, 250, 0.2)",
                  },
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 36,
                  color: active ? "primary.main" : "text.secondary",
                }}
              >
                <Icon size={18} />
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: 14,
                  fontWeight: active ? 600 : 500,
                }}
              />
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: "background.paper",
          color: "text.primary",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {isMobile && (
              <IconButton
                aria-label="Open navigation menu"
                edge="start"
                onClick={() => setMobileOpen(true)}
              >
                <Menu size={20} />
              </IconButton>
            )}
            <Typography variant="subtitle1" fontWeight={600}>
              {NAV_ITEMS.find((n) => pathname.startsWith(n.href))?.label ??
                "Workspace"}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ display: { xs: "none", sm: "inline" } }}
            >
              {user.name}
            </Typography>
            <Tooltip
              title={mode === "light" ? "Switch to dark mode" : "Switch to light mode"}
            >
              <IconButton
                aria-label="Toggle color mode"
                onClick={toggleMode}
                size="small"
              >
                {mode === "light" ? <Moon size={18} /> : <Sun size={18} />}
              </IconButton>
            </Tooltip>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<LogOut size={15} />}
              onClick={() => void handleLogout()}
            >
              Sign Out
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: "block", md: "none" },
            "& .MuiDrawer-paper": {
              boxSizing: "border-box",
              width: DRAWER_WIDTH,
            },
          }}
        >
          {drawerContent}
        </Drawer>

        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              boxSizing: "border-box",
              width: DRAWER_WIDTH,
              borderRight: "1px solid",
              borderColor: "divider",
            },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          pt: { xs: 9, md: 10 },
          pb: 4,
          px: { xs: 2, sm: 3, md: 4 },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
