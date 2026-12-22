import { Box, Stack, Typography } from "@mui/material";
import DocumentManager from "@/components/documents/DocumentManager";

export default function DocumentsPage() {
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" gutterBottom>
          Documents
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Upload, inspect, and manage documents in your knowledge base.
        </Typography>
      </Box>
      <DocumentManager />
    </Stack>
  );
}
