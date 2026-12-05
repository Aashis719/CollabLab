
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  UserPlus,
  X,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Button from "@/components/ui/Button";

export default function ConnectButton({
  targetUserId,
  currentUserId,
  initialStatus = null,
  isIncoming = false,
  connectionId = null,
}) {
  const router = useRouter();
  const toast = useToast();

  const [status, setStatus] = useState(initialStatus);
  const [loading, setLoading] = useState(false);
  const [showResponseModal, setShowResponseModal] = useState(false);

  if (!currentUserId || currentUserId === targetUserId) {
    return null;
  }

  if (status === "accepted") {
    return (
      <span className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-50 px-3 text-xs font-medium text-emerald-700">
        <Check size={15} />
        Connected
      </span>
    );
  }

  async function handleConnect() {
    setLoading(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.rpc("send_connection_request", {
        p_addressee_id: targetUserId,
      });

      if (error) throw error;

      setStatus("pending");
      toast.success("Request sent", "Connection request sent.");
      router.refresh();
    } catch (err) {
      toast.error("Could not connect", err.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRespond(action) {
    if (!connectionId) {
      toast.error("Unable to respond", "Connection request ID is missing.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.rpc("respond_connection_request", {
        p_connection_id: connectionId,
        p_action: action,
      });

      if (error) throw error;

      if (action === "accept") {
        setStatus("accepted");
        toast.success("Connection accepted");
      } else {
        setStatus("rejected");
        toast.success("Connection request declined");
      }

      setShowResponseModal(false);
      router.refresh();
    } catch (err) {
      toast.error(
        "Action failed",
        err.message || "Could not update connection."
      );
    } finally {
      setLoading(false);
    }
  }

  if (status === "pending" && isIncoming) {
    return (
      <>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setShowResponseModal(true)}
          disabled={loading}
          className="h-9 w-full"
        >
          Respond
        </Button>

        {showResponseModal && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !loading) {
                setShowResponseModal(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="connection-modal-title"
              className="w-full max-w-[340px] rounded-2xl border border-gray-100 bg-white p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-start justify-between">
                <div>
                  <h3
                    id="connection-modal-title"
                    className="text-base font-semibold text-gray-900"
                  >
                    Connection Request
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Would you like to accept this request?
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowResponseModal(false)}
                  disabled={loading}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => handleRespond("reject")}
                  disabled={loading}
                  className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Decline
                </button>

                <button
                  type="button"
                  onClick={() => handleRespond("accept")}
                  disabled={loading}
                  className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#7F5AF0] text-sm font-medium text-white transition hover:bg-[#7048e8] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Check size={15} />
                  )}
                  Accept
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (status === "pending") {
    return (
      <span className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-500">
        <Clock size={14} />
        Pending
      </span>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      loading={loading}
      onClick={handleConnect}
      className="h-9 flex-1"
    >
      <UserPlus size={14} />
      Connect
    </Button>
  );
}
