"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import ReactTimeago from "react-timeago";
import { useCurrentSession } from "@/components/auth/AuthProvider";
import ProfilePhoto from "@/components/shared/ProfilePhoto";
import type { ConversationSummaryDTO, MessageDTO } from "@/types/domain";

function MessagesTabContent() {
  const { user, isSignedIn, isConfigured } = useCurrentSession();
  const searchParams = useSearchParams();
  const initialPeer = searchParams?.get("peer") || "";

  const [conversations, setConversations] = useState<ConversationSummaryDTO[]>([]);
  const [activePeerId, setActivePeerId] = useState<string>(initialPeer);
  const [activePeerInfo, setActivePeerInfo] = useState<{
    userId: string;
    name: string;
    profilePhoto: string;
  } | null>(null);
  const [messages, setMessages] = useState<MessageDTO[]>([]);
  const [draft, setDraft] = useState("");
  const [loadingList, setLoadingList] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialPeer) setActivePeerId(initialPeer);
  }, [initialPeer]);

  const fetchConversations = useCallback(async () => {
    if (!isSignedIn) return;
    setLoadingList(true);
    setError(null);
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error?.message || "Unable to load conversations.");
        return;
      }
      setConversations(Array.isArray(data?.conversations) ? data.conversations : []);
    } catch {
      setError("Network error while loading conversations.");
    } finally {
      setLoadingList(false);
    }
  }, [isSignedIn]);

  const fetchThread = useCallback(
    async (peerId: string) => {
      if (!isSignedIn || !peerId) return;
      setLoadingThread(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/messages?peerId=${encodeURIComponent(peerId)}`,
          { cache: "no-store" }
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setError(data?.error?.message || "Unable to load conversation thread.");
          return;
        }
        setActivePeerInfo(data.peer || null);
        setMessages(Array.isArray(data?.messages) ? data.messages : []);
        setConversations((prev) =>
          prev.map((c) => (c.peerId === peerId ? { ...c, unreadCount: 0 } : c))
        );
      } catch {
        setError("Network error while loading messages.");
      } finally {
        setLoadingThread(false);
      }
    },
    [isSignedIn]
  );

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (activePeerId) {
      fetchThread(activePeerId);
    }
  }, [activePeerId, fetchThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !activePeerId || sending) return;

    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: activePeerId, body: trimmed }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message || "Failed to send message.");
        return;
      }
      setMessages((prev) => [...prev, data as MessageDTO]);
      setDraft("");
      fetchConversations();
    } catch {
      toast.error("Network error while sending message.");
    } finally {
      setSending(false);
    }
  };

  if (!isConfigured || !isSignedIn) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center shadow-sm">
        <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-2" />
        <h2 className="text-base font-bold text-gray-900">Direct Messages</h2>
        <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
          {!isConfigured
            ? "Configure Clerk keys and DATABASE_URL to enable direct messaging."
            : "Sign in to view conversations and message members from the directory."}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-3 h-[600px]">
      {/* Conversation list */}
      <div className="border-r border-gray-100 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-gray-100">
          <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            Messages
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {loadingList ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-gray-400 text-center px-4 py-8">
              No conversations yet. Open the Network directory and click Message on any member.
            </p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.peerId}
                type="button"
                onClick={() => setActivePeerId(conv.peerId)}
                className={`w-full text-left px-4 py-3 flex gap-2.5 items-center hover:bg-gray-50 transition-colors ${
                  activePeerId === conv.peerId ? "bg-indigo-50/60" : ""
                }`}
              >
                <ProfilePhoto src={conv.peerPhoto} className="w-9 h-9" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-gray-900 truncate">{conv.peerName}</p>
                    {conv.unreadCount > 0 && (
                      <span className="bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500 truncate">{conv.lastMessage}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Active thread */}
      <div className="md:col-span-2 flex flex-col min-h-0">
        {error && (
          <div className="m-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!activePeerId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 text-xs p-6">
            <MessageSquare className="w-8 h-8 text-gray-200 mb-2" />
            Select a conversation to start messaging.
          </div>
        ) : (
          <>
            <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2.5">
              <ProfilePhoto
                src={activePeerInfo?.profilePhoto || "/default-avator.png"}
                className="w-8 h-8"
              />
              <span className="text-xs font-bold text-gray-900">
                {activePeerInfo?.name || "Conversation"}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/40 min-h-0">
              {loadingThread ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                </div>
              ) : messages.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-8">
                  No messages yet. Say hello!
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = user?.userId === msg.senderId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs whitespace-pre-wrap ${
                          isMine
                            ? "bg-indigo-600 text-white rounded-br-none"
                            : "bg-white border border-gray-200 text-gray-800 rounded-bl-none"
                        }`}
                      >
                        {msg.body}
                      </div>
                      <span className="text-[10px] text-gray-400 mt-0.5 px-1">
                        <ReactTimeago date={new Date(msg.createdAt)} />
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-gray-100 flex gap-2 bg-white"
            >
              <input
                type="text"
                placeholder="Write a message..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
                disabled={sending}
                className="flex-1 px-3.5 py-2 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white p-2.5 rounded-xl"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function MessagesTab() {
  return (
    <Suspense
      fallback={
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-400">
          Loading messages...
        </div>
      }
    >
      <MessagesTabContent />
    </Suspense>
  );
}
