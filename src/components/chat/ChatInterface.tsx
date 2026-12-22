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
  Trash2,
  User,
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
        throw new Error(data.error ?? `Request failed (${res.status})`);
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

  return (
    <Stack spacing={2.5} sx={{ height: "calc(100vh - 150px)", minHeight: 520 }}>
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
          }}
        >
          Clear Chat
        </Button>
      </Paper>

      <Paper
        variant="outlined"
        sx={{
          flexGrow: 1,
          overflowY: "auto",
          p: { xs: 2, sm: 3 },
          display: "flex",
          flexDirection: "column",
          gap: 2.5,
        }}
      >
        {messages.length === 0 ? (
          <Box sx={{ my: "auto", textAlign: "center", maxWidth: 600, mx: "auto" }}>
            <Typography variant="h6" gutterBottom>
              Ask questions about your uploaded documents
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Answers are grounded in your indexed documents and include source
              citations and excerpts.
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
            return (
              <Box
                key={msg.id}
                sx={{
                  display: "flex",
                  gap: 1.5,
                  alignItems: "flex-start",
                  flexDirection: isUser ? "row-reverse" : "row",
                }}
              >
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: "50%",
                    bgcolor: isUser ? "primary.main" : "secondary.main",
                    color: "primary.contrastText",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {isUser ? <User size={18} /> : <Bot size={18} />}
                </Box>

                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    maxWidth: "85%",
                    bgcolor: isUser ? "action.hover" : "background.paper",
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    spacing={2}
                    sx={{ mb: 0.75 }}
                  >
                    <Typography variant="caption" fontWeight={700}>
                      {isUser ? "You" : "DocuMind Assistant"}
                    </Typography>
                    {!isUser && (
                      <Tooltip title={copiedId === msg.id ? "Copied" : "Copy answer"}>
                        <IconButton
                          size="small"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                        >
                          {copiedId === msg.id ? (
                            <Check size={14} />
                          ) : (
                            <Copy size={14} />
                          )}
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>

                  {isUser ? (
                    <Typography variant="body2">{msg.content}</Typography>
                  ) : (
                    <Box
                      sx={{
                        "& p": { mt: 0, mb: 1, fontSize: "0.92rem", lineHeight: 1.6 },
                        "& ul, & ol": { pl: 2.5, my: 1, fontSize: "0.92rem" },
                        "& li": { mb: 0.5 },
                        "& code": {
                          px: 0.6,
                          py: 0.2,
                          borderRadius: 1,
                          bgcolor: "action.selected",
                          fontSize: "0.84rem",
                        },
                      }}
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    </Box>
                  )}

                  {!isUser && msg.citations && msg.citations.length > 0 && (
                    <CitationList citations={msg.citations} />
                  )}
                </Paper>
              </Box>
            );
          })
        )}

        {loading && (
          <Stack direction="row" spacing={1.5} alignItems="center">
            <CircularProgress size={18} />
            <Typography variant="body2" color="text.secondary">
              Searching documents and generating grounded answer...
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

      <Paper
        component="form"
        variant="outlined"
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion();
        }}
        sx={{ p: 1.5, display: "flex", gap: 1.5, alignItems: "center" }}
      >
        <TextField
          fullWidth
          size="small"
          placeholder="Ask a question about your uploaded documents..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={!input.trim() || loading}
          endIcon={<Send size={16} />}
        >
          Ask
        </Button>
      </Paper>
    </Stack>
  );
}
