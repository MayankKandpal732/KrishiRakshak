import React, { useState, useEffect, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { MessageSquare, X, Send, Bot, User, Sparkles, ArrowRight, RotateCcw } from 'lucide-react';
import { api } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

const STARTER_PROMPTS = [
  { label: 'Check Wheat MSP', prompt: 'What is the current official MSP for Wheat?' },
  { label: 'PM-KISAN eligibility', prompt: 'Who is eligible for PM-KISAN and how much financial benefit is provided?' },
  { label: 'Balcony tomato care', prompt: 'How do I care for balcony potted tomato plants in India?' },
  { label: 'Show organic fertilizers', prompt: 'What organic fertilizers and bio-nutrients are available in the store?' },
];

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Namaste! I am your KrishiRakshak agricultural assistant. Ask me anything about crop advisory, official MSP, schemes, urban gardening, or certified farm supplies.',
      links: [
        { label: 'Crop Advisory', route: '/recommend' },
        { label: 'MSP & Schemes', route: '/schemes' }
      ]
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  
  const { language } = useLanguage();
  const location = useLocation();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages]);

  const handleSend = async (customPrompt) => {
    const text = (customPrompt || input).trim();
    if (!text || isLoading) return;

    const userMessage = { role: 'user', content: text };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);

    try {
      // Build last 8 turns of history excluding the current message
      const historyTurns = updatedMessages.slice(-8, -1).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const contextPayload = {
        page: location.pathname,
      };

      const res = await api.sendChatMessage({
        message: text,
        history: historyTurns,
        language: language || 'en',
        context: contextPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply || 'Here is the requested information.',
          links: res.links || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Could not connect to the assistant service right now. Please verify your connection or try again in a moment.',
          links: [],
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: 'Chat reset. How can I help with your crops or gardening today?',
        links: []
      }
    ]);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {/* Floating Chat Modal */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="KrishiRakshak Assistant Chat"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-96 h-[520px] max-h-[80vh] flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden transition-all duration-200"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3.5 bg-[#14533C] text-white">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center border border-white/20">
                <Bot className="w-4 h-4 text-[#D4F077]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-white flex items-center gap-1.5">
                  KrishiRakshak AI
                  <span className="w-2 h-2 rounded-full bg-[#D4F077] inline-block animate-pulse"></span>
                </h3>
                <p className="text-[11px] text-white/70">Crops &bull; MSP &bull; Gardening &bull; Supplies</p>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <button
                onClick={clearChat}
                title="Reset conversation"
                className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-md transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close chat"
                className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Starter Chips (When conversation is short) */}
          {messages.length <= 2 && (
            <div className="px-3 py-2 bg-[var(--surface-alt)] border-b border-[var(--border)] overflow-x-auto flex gap-1.5 scrollbar-thin">
              {STARTER_PROMPTS.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(item.prompt)}
                  className="whitespace-nowrap px-2.5 py-1 text-[11px] font-medium bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-full hover:border-[#14533C] hover:text-[#14533C] transition-colors flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3 text-[#14533C]" />
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
            {messages.map((m, idx) => {
              const isUser = m.role === 'user';
              return (
                <div key={idx} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap font-sans ${
                      isUser
                        ? 'bg-[#14533C] text-white rounded-br-none shadow-sm'
                        : 'bg-[var(--surface-alt)] text-[var(--text)] border border-[var(--border)] rounded-bl-none shadow-sm'
                    }`}
                  >
                    {m.content}
                  </div>

                  {/* Render in-app clickable pills if provided */}
                  {!isUser && m.links && m.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 pl-1">
                      {m.links.map((link, lIdx) => (
                        <Link
                          key={lIdx}
                          to={link.route}
                          onClick={() => setIsOpen(false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold bg-[#14533C]/10 dark:bg-[#D4F077]/10 text-[#14533C] dark:text-[#D4F077] border border-[#14533C]/20 dark:border-[#D4F077]/20 rounded-md hover:underline"
                        >
                          {link.label}
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 text-[var(--text-muted)] bg-[var(--surface-alt)] border border-[var(--border)] px-3 py-2 rounded-xl rounded-bl-none w-fit">
                <span className="w-1.5 h-1.5 bg-[#14533C] rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                <span className="w-1.5 h-1.5 bg-[#14533C] rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1.5 h-1.5 bg-[#14533C] rounded-full animate-bounce"></span>
                <span className="text-[11px] font-mono ml-1">Analyzing database...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <div className="p-3 border-t border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about wheat MSP, tomato care, schemes..."
                disabled={isLoading}
                className="flex-1 bg-[var(--surface-alt)] text-[var(--text)] text-xs border border-[var(--border)] rounded-lg px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-[#14533C] focus:border-[#14533C] placeholder-[var(--text-muted)]"
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || isLoading}
                className="p-2.5 bg-[#14533C] text-white rounded-lg hover:bg-[#0F382A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                title="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Launcher Button with Forest Green & Lime Accent */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open KrishiRakshak Assistant"
        className="w-13 h-13 p-3.5 rounded-full bg-[#14533C] text-white shadow-xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center ring-4 ring-[#D4F077]/80 hover:ring-[#D4F077]"
      >
        {isOpen ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <div className="relative">
            <MessageSquare className="w-6 h-6 text-white" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#D4F077] rounded-full border border-[#14533C]"></span>
          </div>
        )}
      </button>
    </div>
  );
}
