"use client";

import React, { useState } from "react";
import {
  Box,
  Chip,
  Collapse,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { ChevronDown, ChevronUp, FileText } from "lucide-react";
import type { Citation } from "@/types";

export default function CitationList({ citations }: { citations: Citation[] }) {
  const [expanded, setExpanded] = useState(true);

  if (!citations || citations.length === 0) {
    return null;
  }

  return (
    <Box sx={{ mt: 2 }}>
      <Box
        onClick={() => setExpanded((prev) => !prev)}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          cursor: "pointer",
          color: "text.secondary",
          mb: 1,
        }}
      >
        <Typography variant="caption" fontWeight={700}>
          Sources &amp; Citations ({citations.length})
        </Typography>
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </Box>

      <Collapse in={expanded}>
        <Stack spacing={1.25}>
          {citations.map((citation, idx) => (
            <Paper
              key={`${citation.documentId}-${idx}`}
              variant="outlined"
              sx={{ p: 1.5, bgcolor: "background.default" }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                sx={{ mb: 0.75 }}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  <FileText size={14} />
                  <Typography variant="caption" fontWeight={700}>
                    [{idx + 1}] {citation.documentName}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.75}>
                  {citation.pageNumber !== undefined && (
                    <Chip size="small" label={`Page ${citation.pageNumber}`} />
                  )}
                  {citation.chunkIndex !== undefined && (
                    <Chip size="small" label={`Chunk ${citation.chunkIndex + 1}`} />
                  )}
                  {citation.score !== undefined && (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`Score ${citation.score}`}
                    />
                  )}
                </Stack>
              </Stack>

              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontSize: "0.82rem", lineHeight: 1.5 }}
              >
                &ldquo;{citation.excerpt}&rdquo;
              </Typography>

              <Typography
                variant="caption"
                color="text.disabled"
                sx={{ display: "block", mt: 0.75, wordBreak: "break-all" }}
              >
                ID: {citation.documentId}
                {citation.s3Uri
                  ? ` • ${citation.s3Uri}`
                  : citation.sourceLocation
                    ? ` • ${citation.sourceLocation}`
                    : ""}
              </Typography>
            </Paper>
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
}
