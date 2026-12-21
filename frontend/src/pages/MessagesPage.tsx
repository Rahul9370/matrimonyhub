import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProtectedImage } from '../components/ProtectedImage';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { messagingService } from '../services/messagingService';
import type { Conversation, Message } from '../types/api';
import { formatRelativeDate } from '../utils/formatters';

export const MessagesPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedConvId = searchParams.get('conversation');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(requestedConvId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draftBody, setDraftBody] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const data = await messagingService.getConversations();
      setConversations(data);
      setSelectedId((prev) => {
        if (prev && data.some((c) => c.id === prev)) return prev;
        if (requestedConvId && data.some((c) => c.id === requestedConvId)) return requestedConvId;
        return data[0]?.id ?? null;
      });
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load conversations.'), 'error');
    } finally {
      setLoadingConvs(false);
    }
  }, [requestedConvId, showToast]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadMessages = useCallback(
    async (convId: string, silent = false) => {
      if (!silent) setLoadingMsgs(true);
      try {
        const data = await messagingService.getMessages(convId);
        setMessages(data);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c)),
        );
      } catch (err) {
        if (!silent) showToast(extractApiErrorMessage(err), 'error');
      } finally {
        if (!silent) setLoadingMsgs(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    loadMessages(selectedId);
    const timer = window.setInterval(() => {
      loadMessages(selectedId, true);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    const el = chatContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  const activeConversation = conversations.find((c) => c.id === selectedId) || null;

  const handleSelectConversation = (convId: string) => {
    setSelectedId(convId);
    setSearchParams({ conversation: convId }, { replace: true });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draftBody.trim()) return;
    setSending(true);
    try {
      const sent = await messagingService.sendMessage(selectedId, draftBody.trim());
      setMessages((prev) => [...prev, sent]);
      setDraftBody('');
      loadConversations();
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setSending(false);
    }
  };

  if (loadingConvs) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Loading your conversations..." />
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>Messages</h1>
          <p className="page-subtitle">
            Private conversations unlocked exclusively between mutually accepted matches.
          </p>
        </div>
        <Link to="/interests" className="btn btn-secondary">
          View Interests
        </Link>
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare size={24} />}
          title="No active conversations yet"
          description="Messaging unlocks automatically once an interest request is mutually accepted and neither account is blocked."
          action={
            <Link to="/matches" className="btn btn-primary">
              Explore Matches
            </Link>
          }
        />
      ) : (
        <div className={`messaging-shell card ${selectedId ? 'has-selection' : ''}`}>
          {/* Conversation List */}
          <aside className="conv-list" aria-label="Conversations">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                className={`conv-item ${conv.id === selectedId ? 'active' : ''}`}
                onClick={() => handleSelectConversation(conv.id)}
              >
                <div className="conv-avatar">
                  <ProtectedImage
                    src={conv.other_user.profile_card?.primary_photo_url}
                    alt={conv.other_user.full_name}
                    fallbackName={conv.other_user.full_name}
                    privacyHint=""
                  />
                </div>
                <div className="conv-meta">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <strong style={{ fontSize: '0.95rem' }}>{conv.other_user.full_name}</strong>
                    {conv.unread_count > 0 && <span className="badge badge-primary">{conv.unread_count}</span>}
                  </div>
                  <div className="conv-preview">
                    {conv.last_message ? conv.last_message.body : 'Start your conversation'}
                  </div>
                </div>
              </button>
            ))}
          </aside>

          {/* Active Thread */}
          <section className="chat-pane" aria-label="Message thread">
            {activeConversation ? (
              <>
                <div className="chat-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm mobile-chat-back"
                      onClick={() => setSelectedId(null)}
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <div>
                      <strong style={{ fontSize: '1rem' }}>{activeConversation.other_user.full_name}</strong>
                      {activeConversation.other_user.profile_id && (
                        <div>
                          <Link
                            to={`/profiles/${activeConversation.other_user.profile_id}`}
                            style={{ fontSize: '0.82rem' }}
                          >
                            View Profile
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="chat-messages" ref={chatContainerRef}>
                  {loadingMsgs ? (
                    <LoadingSpinner label="Loading messages..." />
                  ) : messages.length === 0 ? (
                    <p className="form-hint" style={{ textAlign: 'center', marginTop: '2rem' }}>
                      No messages yet. Say hello to start a thoughtful conversation.
                    </p>
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className={`chat-bubble-row ${msg.is_mine ? 'mine' : 'theirs'}`}>
                        <div className={`chat-bubble ${msg.is_mine ? 'mine' : 'theirs'}`}>
                          <div>{msg.body}</div>
                          <div className="chat-time">{formatRelativeDate(msg.created_at)}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form className="chat-composer" onSubmit={handleSendMessage}>
                  <label htmlFor="chat-input" className="sr-only">
                    Write a message
                  </label>
                  <input
                    id="chat-input"
                    type="text"
                    maxLength={2000}
                    className="form-input"
                    placeholder="Write a respectful message..."
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    disabled={sending}
                  />
                  <button type="submit" className="btn btn-primary" disabled={sending || !draftBody.trim()}>
                    <Send size={16} /> Send
                  </button>
                </form>
              </>
            ) : (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                Select a conversation to view messages.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
