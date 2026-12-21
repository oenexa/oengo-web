"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[OENGO SRE Boundary]", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-orange-400">Service Recovery Mode</h2>
        <p className="text-sm text-slate-300">
          An unexpected client error occurred. Your session state is preserved.
        </p>
        {error.digest && (
          <p className="text-xs font-mono text-slate-500">Trace ID: {error.digest}</p>
        )}
        <button
          type="button"
          onClick={() => reset()}
          className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold"
        >
          Retry View
        </button>
      </div>
    </div>
  );
}
