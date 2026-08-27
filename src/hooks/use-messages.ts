import { useCallback, useEffect, useState } from "react";
import { fetchMessages, subscribeToMessages, type MessageRow } from "@/lib/messages-api";

/**
 * Loads messages once, then keeps them in sync over Realtime. `key` only needs
 * to be unique per mounted consumer so two subscribers don't share a channel.
 */
export function useMessages(key: string) {
  const [rows, setRows] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setRows(await fetchMessages());
    } catch (err) {
      console.error("[messages] load failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return subscribeToMessages(key, () => void refresh());
  }, [key, refresh]);

  return { rows, setRows, loading, refresh };
}
