import { Box, Stack, Typography } from "@mui/material";
import ChatInterface from "@/components/chat/ChatInterface";

export default function AssistantPage() {
  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4" gutterBottom>
          AI Assistant
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Conversational Retrieval-Augmented Generation grounded in your uploaded documents.
        </Typography>
      </Box>
      <ChatInterface />
    </Stack>
  );
}
