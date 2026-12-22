"use client";

import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Bot,
  Check,
  Copy,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import type { ChatMessage, DocumentRecord } from "@/types";
import CitationList from "@/components/citations/CitationList";

const SUGGESTED_QUESTIONS = [
  "Summarize the key points from my uploaded documents.",
  "What architecture or technical requirements are mentioned?",
  "List any security or compliance guidelines in the documents.",
];

export default function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, "up" | "down">>({});
  const [indexedDocs, setIndexedDocs] = useState<DocumentRecord[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("all");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/documents")
      .then((res) => (res.ok ? res.json() : { documents: [] }))
      .then((data) => {
        const docs = (data.documents ?? []) as DocumentRecord[];
        setIndexedDocs(docs.filter((d) => d.status === "indexed"));
      })
      .catch(() => {
        // Non-fatal
      });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendQuestion = async (questionText?: string) => {
    const question = (questionText ?? input).trim();
    if (!question || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!questionText) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          history: nextMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          documentIds: selectedDocId === "all" ? undefined : [selectedDocId],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to generate a response right now.");
      }

      setMessages((prev) => [...prev, data.message as ChatMessage]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to get a response."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleFeedback = (id: string, vote: "up" | "down") => {
    setFeedback((prev) => {
      const current = prev[id];
      if (current === vote) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: vote };
    });
  };

  return (
    <Stack spacing={2.5} sx={{ height: "calc(100vh - 150px)", minHeight: 520 }}>
      {/* Document selector bar preserved directly below the AI Assistant page header */}
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          display: "flex",
          flexWrap: "wrap",
          gap: 1.5,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Typography variant="body2" fontWeight={600}>
            Scope:
          </Typography>
          <Select
            size="small"
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="all">
              All Indexed Documents ({indexedDocs.length})
            </MenuItem>
            {indexedDocs.map((doc) => (
              <MenuItem key={doc.id} value={doc.id}>
                {doc.originalName}
              </MenuItem>
            ))}
          </Select>
        </Stack>

        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Trash2 size={15} />}
          disabled={messages.length === 0 || loading}
          onClick={() => {
            setMessages([]);
            setError(null);
            setFeedback({});
          }}
        >
          Clear Chat
        </Button>
      </Paper>

      {/* Conversation area */}
      <Paper
        variant="outlined"
        sx={{
          flexGrow: 1,
          overflowY: "auto",
          p: { xs: 2, sm: 3 },
          display: "flex",
          flexDirection: "column",
          gap: 3,
        }}
      >
        {messages.length === 0 ? (
          <Box sx={{ my: "auto", textAlign: "center", maxWidth: 560, mx: "auto" }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: "50%",
                bgcolor: "primary.main",
                color: "primary.contrastText",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                mx: "auto",
                mb: 2,
              }}
            >
              <Bot size={22} />
            </Box>
            <Typography variant="h6" gutterBottom>
              Hello! How can I help you with your documents today?
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Ask me anything about the document you&apos;ve selected.
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              flexWrap="wrap"
              justifyContent="center"
              useFlexGap
            >
              {SUGGESTED_QUESTIONS.map((q) => (
                <Chip
                  key={q}
                  label={q}
                  clickable
                  variant="outlined"
                  onClick={() => void sendQuestion(q)}
                />
              ))}
            </Stack>
          </Box>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";

            if (isUser) {
              return (
                <Box
                  key={msg.id}
                  sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  <Box
                    sx={{
                      px: 2.25,
                      py: 1.25,
                      maxWidth: { xs: "85%", sm: "70%" },
                      borderRadius: 3,
                      borderBottomRightRadius: 4,
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                    }}
                  >
                    <Typography
                      variant="body2"
                      sx={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}
                    >
                      {msg.content}
                    </Typography>
                  </Box>
                </Box>
              );
            }

            const vote = feedback[msg.id];
            return (
              <Box
                key={msg.id}
                sx={{
                  display: "flex",
                  gap: 1.75,
                  alignItems: "flex-start",
                  maxWidth: { xs: "100%", md: "88%" },
                }}
              >
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    bgcolor: "secondary.main",
                    color: "primary.contrastText",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                    mt: 0.25,
                  }}
                >
                  <Bot size={17} />
                </Box>

                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Box
                    sx={{
                      "& p": {
                        mt: 0,
                        mb: 1.25,
                        fontSize: "0.95rem",
                        lineHeight: 1.7,
                      },
                      "& p:last-child": { mb: 0 },
                      "& ul, & ol": {
                        pl: 2.5,
                        my: 1,
                        fontSize: "0.95rem",
                        lineHeight: 1.7,
                      },
                      "& li": { mb: 0.5 },
                      "& code": {
                        px: 0.6,
                        py: 0.2,
                        borderRadius: 1,
                        bgcolor: "action.selected",
                        fontSize: "0.85rem",
                      },
                    }}
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                  </Box>

                  {msg.citations && msg.citations.length > 0 && (
                    <CitationList citations={msg.citations} />
                  )}

                  <Stack
                    direction="row"
                    spacing={0.5}
                    alignItems="center"
                    sx={{ mt: 1 }}
                  >
                    <Tooltip title={copiedId === msg.id ? "Copied" : "Copy answer"}>
                      <IconButton
                        size="small"
                        aria-label="Copy answer"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        sx={{ color: "text.secondary" }}
                      >
                        {copiedId === msg.id ? (
                          <Check size={15} />
                        ) : (
                          <Copy size={15} />
                        )}
                      </IconButton>
                    </Tooltip>

                    <Tooltip title="Helpful">
                      <IconButton
                        size="small"
                        aria-label="Thumbs up"
                        onClick={() => handleFeedback(msg.id, "up")}
                        sx={{
                          color: vote === "up" ? "primary.main" : "text.secondary",
                        }}
                      >
                        <ThumbsUp size={15} />
                      </IconButton>
                    </Tooltip>

                    <Tooltip title="Not helpful">
                      <IconButton
                        size="small"
                        aria-label="Thumbs down"
                        onClick={() => handleFeedback(msg.id, "down")}
                        sx={{
                          color: vote === "down" ? "error.main" : "text.secondary",
                        }}
                      >
                        <ThumbsDown size={15} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Box>
              </Box>
            );
          })
        )}

        {loading && (
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                bgcolor: "secondary.main",
                color: "primary.contrastText",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Bot size={17} />
            </Box>
            <CircularProgress size={16} />
            <Typography variant="body2" color="text.secondary">
              Thinking...
            </Typography>
          </Stack>
        )}
        <div ref={bottomRef} />
      </Paper>

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Bottom rounded composer */}
      <Paper
        component="form"
        variant="outlined"
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion();
        }}
        sx={{
          p: 1,
          pl: 2,
          borderRadius: 4,
          display: "flex",
          gap: 1,
          alignItems: "flex-end",
        }}
      >
        <TextField
          fullWidth
          multiline
          maxRows={4}
          variant="standard"
          placeholder="Ask a question about your documents..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendQuestion();
            }
          }}
          disabled={loading}
          InputProps={{ disableUnderline: true }}
          sx={{ py: 0.75 }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={!input.trim() || loading}
          endIcon={<Send size={16} />}
          sx={{ borderRadius: 3, px: 2.25, py: 0.9, flexShrink: 0 }}
        >
          Send
        </Button>
      </Paper>
    </Stack>
  );
}
