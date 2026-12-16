'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Inbox,
  CheckCircle2,
  User,
  Sparkles,
  Send,
  RefreshCw,
  ArrowRight,
  ShieldAlert,
  Zap,
  MessageSquare,
} from 'lucide-react';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

interface ResolutionLog {
  id: string;
  draft_text: string;
  final_text: string;
  agent_id: string | null;
  resolved_at: string;
}

interface Ticket {
  id: string;
  customer_id: string;
  raw_text: string;
  sanitized_text: string;
  status: 'PENDING_AGENT' | 'RESOLVED_BY_AGENT' | 'AUTO_RESOLVED';
  confidence_score: number;
  created_at: string;
  updated_at: string;
  resolution_log: ResolutionLog | null;
}

export default function AgentConsolePage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [draftReply, setDraftReply] = useState<string>('');
  const [loadingQueue, setLoadingQueue] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [resolutionNotice, setResolutionNotice] = useState<string | null>(null);

  const selectTicket = useCallback((ticket: Ticket) => {
    setSelectedTicket(ticket);
    setResolutionNotice(null);
    const initialDraft = ticket.resolution_log?.draft_text || '';
    setDraftReply(initialDraft);
  }, []);

  const fetchQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/agent/tickets/`);
      if (!res.ok) throw new Error('Failed to fetch tickets');
      const data = await res.json();
      const fetchedTickets: Ticket[] = data.tickets || [];
      setTickets(fetchedTickets);

      if (fetchedTickets.length > 0) {
        setSelectedTicket((prev) => {
          if (!prev || !fetchedTickets.some((t) => t.id === prev.id)) {
            const first = fetchedTickets[0];
            setResolutionNotice(null);
            setDraftReply(first.resolution_log?.draft_text || '');
            return first;
          }
          return prev;
        });
      } else {
        setSelectedTicket(null);
        setDraftReply('');
      }
    } catch (err) {
      console.error('Error loading agent queue:', err);
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const handleApproveAndResolve = async () => {
    if (!selectedTicket || !draftReply.trim() || submitting) return;

    setSubmitting(true);
    setResolutionNotice(null);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/agent/tickets/${selectedTicket.id}/resolve/`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agent_id: 'agent_kanchan',
            final_text: draftReply.trim(),
          }),
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to resolve ticket');
      }

      const resData = await res.json();
      setResolutionNotice(
        `Indexed in ${resData.latency_ms} ms (Fast Loop Target: ${
          resData.sub_100ms_target_met ? 'Met' : 'Warm-up'
        })`
      );

      await fetchQueue();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      console.error('Resolution failed:', err);
      alert(`Resolution failed: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-800 font-sans">
      {/* Top Navigation */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-slate-900">
              Agent Copilot Review Workbench
            </h1>
            <p className="text-[11px] text-slate-500">
              Human-in-the-Loop Validation & Dynamic Fast Loop Indexing
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <button
            onClick={fetchQueue}
            disabled={loadingQueue}
            className="flex items-center space-x-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 active:scale-95 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingQueue ? 'animate-spin' : ''}`} />
            <span>Sync Queue</span>
          </button>
          <Link
            href="/"
            className="flex items-center space-x-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <span>Customer Chat</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Column: Queue */}
        <section className="flex w-96 flex-col border-r border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-50">
            <div className="flex items-center space-x-2">
              <Inbox className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Escalated Queue
              </span>
            </div>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
              {tickets.length} Pending
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingQueue && tickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading queue...</div>
            ) : tickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center text-slate-400">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
                <p className="text-xs font-medium text-slate-600">Queue is clear</p>
                <p className="text-[11px] text-slate-400">No tickets currently pending review.</p>
              </div>
            ) : (
              tickets.map((ticket) => {
                const isSelected = selectedTicket?.id === ticket.id;
                return (
                  <button
                    key={ticket.id}
                    onClick={() => selectTicket(ticket)}
                    className={`w-full text-left p-4 transition ${
                      isSelected
                        ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-semibold text-slate-700">{ticket.customer_id}</span>
                      <span className="text-slate-400">
                        {new Date(ticket.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="line-clamp-2 text-xs font-medium text-slate-800 mb-2">
                      {ticket.raw_text}
                    </p>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                        Confidence: {(ticket.confidence_score * 100).toFixed(0)}%
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                        Gated (&lt; 80%)
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Panel: Inspection & Copilot Synthesis */}
        <section className="flex flex-1 flex-col overflow-y-auto bg-slate-50 p-6">
          {selectedTicket ? (
            <div className="mx-auto flex w-full max-w-4xl flex-col space-y-5">
              {/* Telemetry Header */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      Ticket #{selectedTicket.id.slice(0, 8)}
                    </h2>
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      STATUS: {selectedTicket.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Customer: <span className="font-medium text-slate-700">{selectedTicket.customer_id}</span>
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-500">Evaluated Confidence</div>
                  <div className="text-lg font-black text-amber-600">
                    {(selectedTicket.confidence_score * 100).toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Inquiry Inspection Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Raw Input */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 mb-2">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>Raw Inbound Query</span>
                  </div>
                  <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed border border-slate-100">
                    {selectedTicket.raw_text}
                  </p>
                </div>

                {/* Sanitized PII Version */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 mb-2">
                    <ShieldAlert className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Sanitized Payload (Redacted PII)</span>
                  </div>
                  <p className="rounded-lg bg-emerald-50/50 p-3 text-xs font-mono text-emerald-900 leading-relaxed border border-emerald-100">
                    {selectedTicket.sanitized_text}
                  </p>
                </div>
              </div>

              {/* AI Draft Suggestion & Editor */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Copilot Draft Suggestion & Final Polish
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Edit below to refine before resolving and indexing into memory
                  </span>
                </div>

                <textarea
                  value={draftReply}
                  onChange={(e) => setDraftReply(e.target.value)}
                  rows={6}
                  placeholder="Review or write the verified resolution here..."
                  className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-800 leading-relaxed focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 transition"
                />

                {/* Action Bar */}
                <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
                  <div className="text-xs text-slate-500">
                    {resolutionNotice && (
                      <span className="inline-flex items-center space-x-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{resolutionNotice}</span>
                      </span>
                    )}
                  </div>

                  <button
                    onClick={handleApproveAndResolve}
                    disabled={submitting || !draftReply.trim()}
                    className="flex items-center space-x-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-indigo-700 active:scale-95 disabled:bg-slate-300 transition"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{submitting ? 'Indexing Fast Loop...' : 'Approve & Resolve'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
              <MessageSquare className="h-10 w-10 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">No ticket selected</p>
              <p className="text-xs text-slate-400">
                Choose a ticket from the escalated queue on the left to inspect and resolve.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}