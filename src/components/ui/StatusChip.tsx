"use client";

import React from "react";
import { Chip } from "@mui/material";
import type { ProcessingStatus } from "@/types";

const STATUS_CONFIG: Record<
  ProcessingStatus,
  { label: string; color: "default" | "info" | "success" | "warning" | "error" }
> = {
  pending: { label: "Pending", color: "default" },
  processing: { label: "Processing", color: "info" },
  indexed: { label: "Indexed", color: "success" },
  unsupported_ocr: { label: "Stored (No OCR)", color: "warning" },
  failed: { label: "Failed", color: "error" },
};

export default function StatusChip({ status }: { status: ProcessingStatus }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: "default" };
  return (
    <Chip
      size="small"
      label={cfg.label}
      color={cfg.color}
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  );
}
