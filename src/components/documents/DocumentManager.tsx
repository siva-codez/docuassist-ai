"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Download,
  Eye,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import type { DocumentRecord } from "@/types";
import StatusChip from "@/components/ui/StatusChip";
import DocumentUploader from "./DocumentUploader";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DocumentManager() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/documents");
      if (!res.ok) throw new Error(`Failed to fetch documents (${res.status})`);
      const data = await res.json();
      setDocuments(data.documents ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load documents");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete document");
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleReindex = async (id: string) => {
    try {
      const res = await fetch("/api/ingestion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: id }),
      });
      if (!res.ok) throw new Error("Re-indexing failed");
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-index failed");
    }
  };

  const filtered = useMemo(() => {
    return documents.filter((doc) => {
      const matchesSearch =
        !search.trim() ||
        doc.originalName.toLowerCase().includes(search.trim().toLowerCase());
      const matchesStatus =
        statusFilter === "all" || doc.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [documents, search, statusFilter]);

  return (
    <Stack spacing={3}>
      <DocumentUploader onUploadComplete={() => void loadDocuments()} />

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ sm: "center" }}
          sx={{ mb: 2.5 }}
        >
          <TextField
            size="small"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { sm: 280 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} />
                </InputAdornment>
              ),
            }}
          />

          <Stack direction="row" spacing={1.5} alignItems="center">
            <Select
              size="small"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="all">All Statuses</MenuItem>
              <MenuItem value="indexed">Indexed</MenuItem>
              <MenuItem value="unsupported_ocr">Stored (No OCR)</MenuItem>
              <MenuItem value="processing">Processing</MenuItem>
              <MenuItem value="failed">Failed</MenuItem>
            </Select>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshCw size={15} />}
              onClick={() => void loadDocuments()}
              disabled={loading}
            >
              Refresh
            </Button>
          </Stack>
        </Stack>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Size</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Chunks</TableCell>
                <TableCell>Uploaded</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    <Typography variant="body2" color="text.secondary">
                      {loading
                        ? "Loading documents..."
                        : "No documents match your filter."}
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((doc) => (
                  <TableRow key={doc.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {doc.originalName}
                      </Typography>
                      {doc.notes && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          display="block"
                          sx={{ maxWidth: 340 }}
                        >
                          {doc.notes}
                        </Typography>
                      )}
                      {doc.errorMessage && (
                        <Typography variant="caption" color="error" display="block">
                          {doc.errorMessage}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ textTransform: "uppercase" }}>
                        {doc.extension}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatBytes(doc.sizeBytes)}</TableCell>
                    <TableCell>
                      <StatusChip status={doc.status} />
                    </TableCell>
                    <TableCell>{doc.chunkCount ?? 0}</TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(doc.uploadedAt).toLocaleString()}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Preview">
                          <IconButton
                            size="small"
                            onClick={() => setPreviewDoc(doc)}
                          >
                            <Eye size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Download">
                          <IconButton
                            size="small"
                            component="a"
                            href={`/api/documents/${doc.id}/download`}
                          >
                            <Download size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Re-index">
                          <IconButton
                            size="small"
                            onClick={() => void handleReindex(doc.id)}
                          >
                            <RefreshCw size={16} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => void handleDelete(doc.id)}
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{previewDoc?.originalName}</DialogTitle>
        <DialogContent dividers>
          {previewDoc && (
            <Box sx={{ minHeight: 360 }}>
              {["png", "jpg", "jpeg", "webp"].includes(previewDoc.extension) ? (
                <Box
                  component="img"
                  src={`/api/documents/${previewDoc.id}/download?preview=1`}
                  alt={previewDoc.originalName}
                  sx={{ maxWidth: "100%", maxHeight: 500, display: "block", mx: "auto" }}
                />
              ) : (
                <Box
                  component="iframe"
                  src={`/api/documents/${previewDoc.id}/download?preview=1`}
                  title={previewDoc.originalName}
                  sx={{ width: "100%", height: 480, border: 0 }}
                />
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewDoc(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
