"use client";

import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import type { HealthStatus } from "@/types";

export default function SettingsPage() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/health")
      .then(async (res) => {
        if (!res.ok) throw new Error(`Health check failed (${res.status})`);
        return (await res.json()) as HealthStatus;
      })
      .then(setHealth)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load status")
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !health) {
    return <Alert severity="error">{error ?? "Unavailable"}</Alert>;
  }

  const awsItems = [
    { label: "AWS Region", configured: health.awsConfigured.region },
    { label: "S3 Documents Bucket", configured: health.awsConfigured.documentsBucket },
    { label: "Bedrock Knowledge Base ID", configured: health.awsConfigured.knowledgeBaseId },
    { label: "Bedrock Data Source ID", configured: health.awsConfigured.dataSourceId },
    { label: "Bedrock Model ARN", configured: health.awsConfigured.bedrockModelArn },
  ];

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" gutterBottom>
          Settings &amp; System Status
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Active provider bindings, environment mode, and AWS readiness.
        </Typography>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
          gap: 2.5,
        }}
      >
        <Card variant="outlined" sx={{ height: "100%" }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Active Providers
            </Typography>
            <Stack spacing={1.5} sx={{ mt: 2 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">
                  Environment
                </Typography>
                <Chip size="small" label={health.environment} />
              </Box>
              <Divider />
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">
                  Storage Provider
                </Typography>
                <Chip
                  size="small"
                  color={health.providers.storage === "s3" ? "success" : "primary"}
                  label={health.providers.storage}
                />
              </Box>
              <Divider />
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">
                  AI Provider
                </Typography>
                <Chip
                  size="small"
                  color={health.providers.ai === "bedrock" ? "success" : "primary"}
                  label={health.providers.ai}
                />
              </Box>
              <Divider />
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="body2" color="text.secondary">
                  Ingestion Provider
                </Typography>
                <Chip
                  size="small"
                  color={health.providers.ingestion === "bedrock" ? "success" : "primary"}
                  label={health.providers.ingestion}
                />
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Card variant="outlined" sx={{ height: "100%" }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              AWS Integration Configuration
            </Typography>
            <Stack spacing={1.5} sx={{ mt: 2 }}>
              {awsItems.map((item) => (
                <Box
                  key={item.label}
                  sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                >
                  <Typography variant="body2" color="text.secondary">
                    {item.label}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={item.configured ? "success" : "default"}
                    label={item.configured ? "Configured" : "Not Set"}
                  />
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      </Box>

      <Alert severity="info">
        <Typography variant="subtitle2" fontWeight={600}>
          Known Limitations
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          • <strong>Authentication:</strong> {health.limitations.auth}
        </Typography>
        <Typography variant="body2">
          • <strong>Image OCR:</strong> {health.limitations.imageOcr}
        </Typography>
      </Alert>
    </Stack>
  );
}
