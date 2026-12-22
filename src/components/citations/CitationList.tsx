"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";
import { ArrowRight, FileText } from "lucide-react";
import type { Citation } from "@/types";

export default function CitationList({ citations }: { citations: Citation[] }) {
  const [previewDoc, setPreviewDoc] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const uniqueSources = useMemo(() => {
    const seen = new Map<string, Citation>();
    for (const c of citations ?? []) {
      if (!seen.has(c.documentId)) {
        seen.set(c.documentId, c);
      }
    }
    return Array.from(seen.values());
  }, [citations]);

  if (uniqueSources.length === 0) {
    return null;
  }

  return (
    <>
      <Stack spacing={0.75} sx={{ mt: 1.5, pt: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
        {uniqueSources.map((source) => {
          const isImage = /\.(png|jpe?g|webp)$/i.test(source.documentName);
          return (
            <Box
              key={source.documentId}
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1,
              }}
            >
              <Stack direction="row" spacing={0.75} alignItems="center">
                <FileText size={14} style={{ opacity: 0.7 }} />
                <Typography variant="caption" color="text.secondary" fontWeight={500}>
                  Source: {source.documentName}
                  {source.pageNumber !== undefined ? ` (p. ${source.pageNumber})` : ""}
                </Typography>
              </Stack>

              <Button
                size="small"
                variant="text"
                endIcon={<ArrowRight size={13} />}
                onClick={() =>
                  setPreviewDoc({
                    id: source.documentId,
                    name: source.documentName,
                  })
                }
                sx={{
                  py: 0.25,
                  px: 1,
                  minHeight: 0,
                  fontSize: "0.75rem",
                  color: "primary.main",
                }}
              >
                View source
              </Button>

              {previewDoc?.id === source.documentId && (
                <Dialog
                  open
                  onClose={() => setPreviewDoc(null)}
                  maxWidth="md"
                  fullWidth
                >
                  <DialogTitle>{previewDoc.name}</DialogTitle>
                  <DialogContent dividers>
                    <Box sx={{ minHeight: 360 }}>
                      {isImage ? (
                        <Box
                          component="img"
                          src={`/api/documents/${previewDoc.id}/download?preview=1`}
                          alt={previewDoc.name}
                          sx={{
                            maxWidth: "100%",
                            maxHeight: 500,
                            display: "block",
                            mx: "auto",
                          }}
                        />
                      ) : (
                        <Box
                          component="iframe"
                          src={`/api/documents/${previewDoc.id}/download?preview=1`}
                          title={previewDoc.name}
                          sx={{ width: "100%", height: 480, border: 0 }}
                        />
                      )}
                    </Box>
                  </DialogContent>
                  <DialogActions>
                    <Button onClick={() => setPreviewDoc(null)}>Close</Button>
                  </DialogActions>
                </Dialog>
              )}
            </Box>
          );
        })}
      </Stack>
    </>
  );
}
