import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import API_BASE_URL from "../config/api";
import "./ChatWidget.css";

const WELCOME_MESSAGE =
  "Hi! I'm Vedant's AI assistant. Ask me anything about his projects, technical skills, education, experience or certifications.";

const SUGGESTED_QUESTIONS = [
  "Tell me about Vedant's projects.",
  "What technologies does Vedant know?",
  "Tell me about his education.",
  "Does Vedant have work experience?",
  "How can I contact Vedant?"
];

const MAX_MESSAGE_LENGTH = 1000;
const REQUEST_TIMEOUT_MS = 30000;

const formatTime = (date) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);

const createMessage = (sender, text) => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  sender,
  text,
  timestamp: formatTime(new Date())
});

const createInitialMessages = () => [createMessage("ai", WELCOME_MESSAGE)];

function ChatWidget() {
  const { pathname } = useLocation();
  const isVisibleRoute = pathname === "/" || pathname === "/certificates";

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(createInitialMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const toggleBtnRef = useRef(null);
  const abortControllerRef = useRef(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, errorState, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 160);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  if (!isVisibleRoute) {
    return null;
  }

  const abortActiveRequest = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    setIsLoading(false);
  };

  const sendMessageToApi = async (text, { appendUserMessage = true } = {}) => {
    const cleanText = text.trim();
    if (!cleanText) {
      setErrorState({
        message: "Please enter a question before sending.",
        retryText: null
      });
      return;
    }

    if (cleanText.length > MAX_MESSAGE_LENGTH) {
      setErrorState({
        message: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
        retryText: null
      });
      return;
    }

    if (inFlightRef.current) return;

    inFlightRef.current = true;
    setErrorState(null);
    setIsLoading(true);

    if (appendUserMessage) {
      setMessages((prev) => [...prev, createMessage("user", cleanText)]);
      setInput("");
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ message: cleanText }),
        signal: controller.signal
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 429) {
        throw new Error(
          result.message || "Too many requests right now. Please wait a moment and try again."
        );
      }

      if (response.status === 504) {
        throw new Error(
          result.message || "The AI service is taking longer than expected. Please try again."
        );
      }

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to get a response from the AI assistant."
        );
      }

      if (!result.success || typeof result.reply !== "string" || !result.reply.trim()) {
        throw new Error("The AI assistant returned an empty response. Please try again.");
      }

      setMessages((prev) => [...prev, createMessage("ai", result.reply.trim())]);
    } catch (error) {
      if (error.name === "AbortError") {
        // Distinguish user reset/unmount from request timeout
        if (abortControllerRef.current === controller) {
          setErrorState({
            message: "The AI service is taking longer than expected. Please try again.",
            retryText: cleanText
          });
        }
        return;
      }

      const friendlyMessage =
        error instanceof TypeError || error.message === "Failed to fetch"
          ? "Network error: unable to reach the AI assistant. Please check your connection and try again."
          : error.message || "Something went wrong. Please try again.";

      setErrorState({
        message: friendlyMessage,
        retryText: cleanText
      });
    } finally {
      clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    sendMessageToApi(input);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!isLoading) {
        sendMessageToApi(input);
      }
    }
  };

  const handleWindowKeyDown = (event) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      toggleBtnRef.current?.focus();
    }
  };

  const handleReset = () => {
    abortActiveRequest();
    setMessages(createInitialMessages());
    setInput("");
    setErrorState(null);
    inputRef.current?.focus();
  };

  const handleClose = () => {
    setIsOpen(false);
    toggleBtnRef.current?.focus();
  };

  const showSuggestions = messages.length === 1 && !isLoading;

  return (
    <div className="chat-widget-root">
      <div
        id="portfolio-ai-chat-window"
        className={`chat-window ${isOpen ? "open" : ""}`}
        role="dialog"
        aria-label="Vedant's AI Assistant"
        aria-hidden={!isOpen}
        onKeyDown={handleWindowKeyDown}
      >
        <header className="chat-header">
          <div className="chat-header-info">
            <span className="chat-avatar" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                <circle cx="9" cy="14" r="1" fill="currentColor" />
                <circle cx="15" cy="14" r="1" fill="currentColor" />
              </svg>
            </span>
            <div className="chat-header-text">
              <h2>Vedant&apos;s AI Assistant</h2>
              <span className="chat-status">
                <span className="chat-status-dot" aria-hidden="true" />
                Online · Portfolio Guide
              </span>
            </div>
          </div>

          <div className="chat-header-actions">
            <button
              type="button"
              className="chat-header-btn"
              onClick={handleReset}
              aria-label="Reset conversation"
              title="Reset conversation"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <button
              type="button"
              className="chat-header-btn"
              onClick={handleClose}
              aria-label="Minimize chat"
              title="Minimize chat"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <button
              type="button"
              className="chat-header-btn"
              onClick={handleClose}
              aria-label="Close chat"
              title="Close chat"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </header>

        <div className="chat-messages" aria-live="polite">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-message ${msg.sender === "user" ? "chat-message-user" : "chat-message-ai"}`}
            >
              <div className="chat-bubble">{msg.text}</div>
              <span className="chat-timestamp">{msg.timestamp}</span>
            </div>
          ))}

          {showSuggestions && (
            <div className="chat-suggestions" aria-label="Suggested questions">
              <span className="chat-suggestions-label">Suggested questions</span>
              <div className="chat-suggestions-list">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    className="chat-suggestion-chip"
                    onClick={() => sendMessageToApi(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isLoading && (
            <div className="chat-message chat-message-ai" role="status" aria-label="AI is typing">
              <div className="chat-bubble chat-typing-bubble">
                <span className="chat-typing-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="chat-typing-label">Thinking...</span>
              </div>
            </div>
          )}

          {errorState && (
            <div className="chat-error-box" role="alert">
              <p>{errorState.message}</p>
              {errorState.retryText && (
                <button
                  type="button"
                  className="chat-retry-btn"
                  onClick={() => sendMessageToApi(errorState.retryText, { appendUserMessage: false })}
                  disabled={isLoading}
                >
                  Retry ↻
                </button>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <form className="chat-input-area" onSubmit={handleFormSubmit}>
          <textarea
            ref={inputRef}
            className="chat-input"
            rows="1"
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Ask about Vedant's projects, skills..."
            aria-label="Message Vedant's AI Assistant"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              if (errorState && !errorState.retryText) {
                setErrorState(null);
              }
            }}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={isLoading || !input.trim()}
            aria-label="Send message"
            title="Send message"
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </form>
      </div>

      <button
        ref={toggleBtnRef}
        type="button"
        className={`chat-fab ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
        aria-expanded={isOpen}
        aria-controls="portfolio-ai-chat-window"
        title={isOpen ? "Close AI assistant" : "Ask Vedant's AI Assistant"}
      >
        {isOpen ? (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <path d="M9.5 9h.01" />
            <path d="M14.5 9h.01" />
          </svg>
        )}
      </button>
    </div>
  );
}

export default ChatWidget;
