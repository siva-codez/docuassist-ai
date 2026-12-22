"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import {
  CheckCircle2,
  Clock,
  FileText,
  MessageSquareText,
  Upload,
} from "lucide-react";
import StatusChip from "@/components/ui/StatusChip";
import type { DocumentRecord } from "@/types";

interface DashboardStats {
  total: number;
  indexed: number;
  pending: number;
  unsupportedOcr: number;
  failed: number;
}

export default function DashboardPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    total: 0,
    indexed: 0,
    pending: 0,
    unsupportedOcr: 0,
    failed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/documents")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load dashboard data");
        return res.json();
      })
      .then((data) => {
        setDocuments(data.documents ?? []);
        if (data.stats) setStats(data.stats);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Dashboard error")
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

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ sm: "center" }}
        spacing={2}
      >
        <Box>
          <Typography variant="h4" gutterBottom>
            Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Overview of your document knowledge base and recent indexing activity.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5}>
          <Button
            component={Link}
            href="/documents"
            variant="contained"
            startIcon={<Upload size={16} />}
          >
            Quick Upload
          </Button>
          <Button
            component={Link}
            href="/assistant"
            variant="outlined"
            startIcon={<MessageSquareText size={16} />}
          >
            Open AI Assistant
          </Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
          gap: 2.5,
        }}
      >
        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="body2" color="text.secondary">
                Total Documents
              </Typography>
              <FileText size={18} />
            </Stack>
            <Typography variant="h4" sx={{ mt: 1 }}>
              {stats.total}
            </Typography>
          </CardContent>
        </Card>

        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="body2" color="text.secondary">
                Processed &amp; Indexed
              </Typography>
              <CheckCircle2 size={18} />
            </Stack>
            <Typography variant="h4" sx={{ mt: 1 }}>
              {stats.indexed}
            </Typography>
          </CardContent>
        </Card>

        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="body2" color="text.secondary">
                Pending / Non-Indexed
              </Typography>
              <Clock size={18} />
            </Stack>
            <Typography variant="h4" sx={{ mt: 1 }}>
              {stats.pending + stats.unsupportedOcr + stats.failed}
            </Typography>
          </CardContent>
        </Card>
      </Box>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Recent Activity
          </Typography>
          {documents.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
              No documents uploaded yet. Click &ldquo;Quick Upload&rdquo; to add
              your first PDF, Markdown, text, or image file.
            </Typography>
          ) : (
            <Stack spacing={1.5} sx={{ mt: 1.5 }}>
              {documents.slice(0, 5).map((doc) => (
                <Box
                  key={doc.id}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    py: 1,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    "&:last-of-type": { borderBottom: "none" },
                  }}
                >
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {doc.originalName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Uploaded {new Date(doc.uploadedAt).toLocaleString()}
                    </Typography>
                  </Box>
                  <StatusChip status={doc.status} />
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
