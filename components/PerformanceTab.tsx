"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Clock,
  Database,
  RefreshCw,
  ShieldAlert,
  XCircle,
  Zap,
} from "lucide-react";
import { getDatabaseMetrics } from "@/lib/serveractions";
import type { DatabaseMetricsDTO, HealthStatusDTO } from "@/types/domain";
import { toast } from "sonner";

function ServiceBadge({ label, ready }: { label: string; ready: boolean }) {
  return (
    <div
      className={`rounded-xl border p-4 flex items-center justify-between ${
        ready
          ? "bg-emerald-50/40 border-emerald-200 text-emerald-900"
          : "bg-amber-50/40 border-amber-200 text-amber-900"
      }`}
    >
      <span className="text-xs font-semibold">{label}</span>
      <span className="flex items-center gap-1 text-[11px] font-bold">
        {ready ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Configured
          </>
        ) : (
          <>
            <XCircle className="w-4 h-4 text-amber-600" />
            Not Configured
          </>
        )}
      </span>
    </div>
  );
}

export default function PerformanceTab() {
  const [metrics, setMetrics] = useState<DatabaseMetricsDTO | null>(null);
  const [health, setHealth] = useState<HealthStatusDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<number[]>([]);

  const fetchTelemetry = async () => {
    setLoading(true);
    try {
      const [dbMetrics, healthResponse] = await Promise.all([
        getDatabaseMetrics(),
        fetch("/api/health", { cache: "no-store" })
          .then((res) => res.json() as Promise<HealthStatusDTO>)
          .catch(() => null),
      ]);

      setMetrics(dbMetrics);
      if (healthResponse) {
        setHealth(healthResponse);
      }

      if (dbMetrics.success) {
        setHistory((prev) => {
          const next = [...prev, dbMetrics.dbLatencyMs];
          if (next.length > 12) next.shift();
          return next;
        });
      }
    } catch {
      toast.error("Failed to retrieve system telemetry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 30_000);
    return () => clearInterval(interval);
  }, []);

  const getLatencyStyle = (ms: number) => {
    if (ms < 40) return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (ms < 150) return "bg-amber-50 text-amber-700 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  const statusColor =
    health?.status === "healthy"
      ? "text-emerald-400"
      : health?.status === "degraded"
        ? "text-amber-400"
        : "text-rose-400";

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 border border-slate-800 shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Activity className={`w-4 h-4 ${statusColor}`} />
              <span className={`text-xs font-bold tracking-wider uppercase ${statusColor}`}>
                Status: {health?.status ?? "checking"}
              </span>
            </div>
            <h2 className="text-2xl font-black tracking-tight mt-1">
              Live Platform Telemetry
            </h2>
            <p className="text-slate-300 text-xs mt-1 max-w-xl">
              Real-time measurements from <code className="font-mono">/api/health</code> and parameterized <code className="font-mono">SELECT COUNT(*)</code> queries against Neon Serverless Postgres. Zero fabricated metrics.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchTelemetry}
            disabled={loading}
            className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-xl border border-white/10 transition-all disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {metrics && !metrics.success && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-bold">Database metrics unavailable</p>
            <p className="mt-0.5">{metrics.error || "Unable to query database."}</p>
          </div>
        </div>
      )}

      {/* Service Configuration Readiness */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <h3 className="font-bold text-gray-900 text-sm mb-4 flex items-center gap-2">
          <Database size={16} className="text-indigo-600" />
          Service Readiness
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <ServiceBadge label="Database (Neon)" ready={Boolean(health?.services.database)} />
          <ServiceBadge label="Auth (Clerk)" ready={Boolean(health?.services.auth)} />
          <ServiceBadge label="AI (Gemini)" ready={Boolean(health?.services.ai)} />
          <ServiceBadge label="Media (Cloudinary)" ready={Boolean(health?.services.media)} />
          <ServiceBadge label="Billing (Stripe)" ready={Boolean(health?.services.billing)} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex justify-between items-start border-b border-gray-100 pb-3">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Live Table Counts
              </p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                Direct SQL COUNT(*) aggregates
              </p>
            </div>
            <Zap size={18} className="text-amber-500" />
          </div>

          <div className="space-y-3 text-xs">
            {[
              { label: "users", value: metrics?.userCount ?? 0 },
              { label: "posts", value: metrics?.postCount ?? 0 },
              { label: "comments", value: metrics?.commentCount ?? 0 },
              { label: "likes", value: metrics?.likeCount ?? 0 },
            ].map((row) => (
              <div
                key={row.label}
                className="flex justify-between items-center py-2 border-b border-gray-50 last:border-b-0"
              >
                <span className="font-mono text-gray-600">{row.label}</span>
                <span className="font-black text-base text-gray-900">
                  {metrics?.success ? row.value.toLocaleString() : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-bold text-gray-900 text-sm flex items-center gap-1.5">
                  <Clock size={16} className="text-indigo-600" />
                  Query Latency History (ms)
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  Polls every 30s while this tab is open
                </p>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                  metrics?.success
                    ? getLatencyStyle(metrics.dbLatencyMs)
                    : "bg-gray-50 text-gray-500 border-gray-200"
                }`}
              >
                {metrics?.success ? `${metrics.dbLatencyMs} ms` : "N/A"}
              </span>
            </div>

            <div className="h-32 w-full mt-5 flex items-end">
              {history.length > 1 ? (
                <svg className="w-full h-full" viewBox="0 0 300 100" preserveAspectRatio="none">
                  <line x1="0" y1="20" x2="300" y2="20" stroke="#f3f4f6" strokeWidth="1" />
                  <line x1="0" y1="55" x2="300" y2="55" stroke="#f3f4f6" strokeWidth="1" />
                  <line x1="0" y1="90" x2="300" y2="90" stroke="#f3f4f6" strokeWidth="1" />
                  <polyline
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={history
                      .map((val, idx) => {
                        const maxVal = Math.max(200, ...history);
                        const x = (idx / (history.length - 1)) * 300;
                        const y = 92 - Math.min(85, (val / maxVal) * 85);
                        return `${x},${y}`;
                      })
                      .join(" ")}
                  />
                  {history.map((val, idx) => {
                    const maxVal = Math.max(200, ...history);
                    const x = (idx / (history.length - 1)) * 300;
                    const y = 92 - Math.min(85, (val / maxVal) * 85);
                    return (
                      <circle
                        key={`${idx}-${val}`}
                        cx={x}
                        cy={y}
                        r="4"
                        fill="#ffffff"
                        stroke="#4f46e5"
                        strokeWidth="2"
                      />
                    );
                  })}
                </svg>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-xs text-gray-400 gap-1 py-6">
                  <Activity size={20} className="text-gray-300" />
                  <span>
                    {metrics?.success
                      ? "Click Refresh to collect additional latency samples."
                      : "Waiting for live database connection."}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 text-[10px] text-gray-400 mt-4 border-t border-gray-50 pt-3 font-medium">
            <span>Min: {history.length > 0 ? `${Math.min(...history)} ms` : "—"}</span>
            <span>Max: {history.length > 0 ? `${Math.max(...history)} ms` : "—"}</span>
            <span>
              Last check: {metrics ? new Date(metrics.timestamp).toLocaleTimeString() : "—"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
