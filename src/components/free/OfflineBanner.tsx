import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { getPendingCount } from "@/lib/offlineQueue";
import { useEffect, useState } from "react";

export function OfflineBanner() {
  const online = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    setPendingCount(getPendingCount());
    const interval = setInterval(() => setPendingCount(getPendingCount()), 2000);
    return () => clearInterval(interval);
  }, []);

  if (online && pendingCount === 0) return null;

  return (
    <div
      style={{
        background: online ? "#f0fdf4" : "#fef2f2",
        border: `1px solid ${online ? "#16a34a" : "#dc2626"}`,
        borderRadius: 6,
        padding: "8px 12px",
        marginBottom: 12,
        fontSize: 13,
        color: online ? "#166534" : "#991b1b",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span style={{ fontSize: 16 }}>{online ? "🟢" : "🔴"}</span>
      <div>
        {!online && (
          <strong>You are offline.</strong>
        )}
        {!online && " Reports will be saved and submitted when connection returns."}
        {online && pendingCount > 0 && (
          <span>
            <strong>{pendingCount} queued report{pendingCount > 1 ? "s" : ""}</strong> syncing...
          </span>
        )}
      </div>
    </div>
  );
}
