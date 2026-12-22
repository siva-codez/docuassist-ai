"use client";

import React, { useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { UploadCloud } from "lucide-react";

const ACCEPTED_EXTENSIONS = ".pdf,.txt,.md,.png,.jpg,.jpeg,.webp";

interface DocumentUploaderProps {
  onUploadComplete: () => void;
}

export default function DocumentUploader({
  onUploadComplete,
}: DocumentUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    const formData = new FormData();
    Array.from(fileList).forEach((file) => {
      formData.append("files", file);
    });

    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      const uploadedCount = Array.isArray(data.documents)
        ? data.documents.length
        : 0;
      const errList = Array.isArray(data.errors) ? data.errors : [];

      if (uploadedCount > 0) {
        setSuccessMsg(
          `Uploaded and processed ${uploadedCount} document${uploadedCount > 1 ? "s" : ""}.`
        );
        onUploadComplete();
      }

      if (errList.length > 0) {
        const msg = errList
          .map((e: { fileName: string; error: string }) => `${e.fileName}: ${e.error}`)
          .join(" | ");
        setErrorMsg(msg);
      } else if (!res.ok && uploadedCount === 0) {
        setErrorMsg(data.error ?? "Upload failed.");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error during upload.");
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <Stack spacing={2}>
      <Paper
        variant="outlined"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        sx={{
          p: 4,
          textAlign: "center",
          borderStyle: "dashed",
          borderWidth: 2,
          borderColor: dragging ? "primary.main" : "divider",
          bgcolor: dragging ? "action.hover" : "background.paper",
          transition: "border-color 0.2s, background-color 0.2s",
          cursor: "pointer",
        }}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS}
          hidden
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <Stack spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: "50%",
              bgcolor: "action.selected",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "primary.main",
            }}
          >
            <UploadCloud size={24} />
          </Box>
          <Box>
            <Typography variant="subtitle1" fontWeight={600}>
              Drag &amp; drop documents here, or click to browse
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Supports PDF, TXT, MD, PNG, JPG, JPEG, WEBP (up to 20 MB per file)
            </Typography>
          </Box>
          <Button
            variant="outlined"
            size="small"
            disabled={uploading}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
          >
            Select Files
          </Button>
        </Stack>
      </Paper>

      {uploading && <LinearProgress />}
      {successMsg && (
        <Alert severity="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}
      {errorMsg && (
        <Alert severity="error" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      )}
    </Stack>
  );
}
