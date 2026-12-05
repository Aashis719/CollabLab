
"use client";

import { useState, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Ban,
  MessageSquare,
  ShieldOff,
  MoreHorizontal,
  X,
  AlertTriangle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/Toast";
import Button from "@/components/ui/Button";
import ConnectButton from "@/components/connections/ConnectButton";

export default function ProfileSocialActions({
  targetUserId,
  currentUserId,
  initialConnectionStatus = null,
  isIncomingConnection = false,
  initialConnectionId = null,
  initialBlockedByMe = false,
}) {
  const router = useRouter();
  const toast = useToast();

  const [blocked, setBlocked] = useState(initialBlockedByMe);
  const [messaging, setMessaging] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);

  // Dropdown positioning
  const menuButtonRef = useRef(null);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
  });

  if (!currentUserId || currentUserId === targetUserId) return null;

  async function handleMessage() {
    setMessaging(true);

    try {
      const supabase = createClient();

      const { data: convId, error } = await supabase.rpc(
        "get_or_create_direct_conversation",
        { p_other_user_id: targetUserId }
      );

      if (error) throw error;

      router.push(`/messages?c=${convId}`);
    } catch (err) {
      toast.error(
        "Cannot send message",
        err.message || "Messaging restricted."
      );
    } finally {
      setMessaging(false);
    }
  }

  async function handleToggleBlock() {
    setBlocking(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.rpc(
        blocked ? "unblock_user" : "block_user",
        { p_target_user_id: targetUserId }
      );

      if (error) throw error;

      const nextBlocked = !blocked;

      setBlocked(nextBlocked);
      setMenuOpen(false);
      setConfirmBlock(false);

      toast.info(
        nextBlocked ? "User blocked" : "User unblocked",
        nextBlocked
          ? "Direct messages and connections between you are now blocked."
          : "You have unblocked this user."
      );

      router.refresh();
    } catch (err) {
      toast.error("Action failed", err.message || "Please try again.");
    } finally {
      setBlocking(false);
    }
  }

  function handleBlockClick() {
    setMenuOpen(false);

    if (blocked) {
      // Unblock directly
      handleToggleBlock();
    } else {
      // Ask for confirmation before blocking
      setConfirmBlock(true);
    }
  }

  // Open dropdown outside the profile container
  function handleMenuToggle() {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }

    const rect = menuButtonRef.current?.getBoundingClientRect();

    if (!rect) return;

    const menuWidth = 160;
    const menuHeight = 60;

    const left = Math.max(
      8,
      Math.min(
        rect.right - menuWidth,
        window.innerWidth - menuWidth - 8
      )
    );

    const top =
      rect.bottom + menuHeight + 8 > window.innerHeight
        ? rect.top - menuHeight - 8
        : rect.bottom + 8;

    setMenuPosition({ top, left });
    setMenuOpen(true);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {!blocked && (
          <>
            <div className="">
              <ConnectButton
                targetUserId={targetUserId}
                currentUserId={currentUserId}
                initialStatus={initialConnectionStatus}
                isIncoming={isIncomingConnection}
                connectionId={initialConnectionId}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={messaging}
              onClick={handleMessage}
              className="h-9"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Message</span>
            </Button>
          </>
        )}

        {/* Three-dot menu */}
        <div className="relative">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={handleMenuToggle}
            disabled={blocking}
            aria-label="More profile actions"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8E9EF] bg-white text-[#717784] transition hover:border-[#D6D8E0] hover:bg-[#F8F9FC] hover:text-[#191B23] disabled:opacity-50"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Dropdown Portal */}
      {menuOpen &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Close menu"
              className="fixed inset-0 z-[9998] cursor-default"
              onClick={() => setMenuOpen(false)}
            />

            <div
              role="menu"
              style={{
                position: "fixed",
                top: menuPosition.top,
                left: menuPosition.left,
              }}
              className="z-[9999] w-40 rounded-xl border border-[#E8E9EF] bg-white p-1.5 shadow-xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={handleBlockClick}
                disabled={blocking}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left text-sm font-medium text-[#DC2626] transition hover:bg-[#FEF2F2] disabled:opacity-50"
              >
                {blocked ? (
                  <ShieldOff className="h-4 w-4" />
                ) : (
                  <Ban className="h-4 w-4" />
                )}

                <span>{blocked ? "Unblock " : "Block User"}</span>
              </button>
            </div>
          </>,
          document.body
        )}

      {/* Block Confirmation Modal */}
      {confirmBlock && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !blocking) {
              setConfirmBlock(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="block-modal-title"
            className="w-full max-w-sm rounded-2xl border border-[#E8E9EF] bg-white p-5 shadow-2xl"
          >
            {/* Close Button */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setConfirmBlock(false)}
                disabled={blocking}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#9CA3AF] transition hover:bg-[#F3F4F6] hover:text-[#191B23] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <div className="mt-1">
              <h2
                id="block-modal-title"
                className="flex items-center gap-2 text-lg font-bold text-[#191B23]"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#DC2626]" />
                Block this user?
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-[#717784]">
                Are you sure you want to block this user? You will no longer
                be able to connect or exchange direct messages with them.
              </p>
            </div>

            {/* Actions */}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBlock(false)}
                disabled={blocking}
                className="rounded-lg border border-[#E8E9EF] bg-white px-4 py-2 text-sm font-semibold text-[#717784] transition hover:bg-[#F8F9FC] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleToggleBlock}
                disabled={blocking}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Ban className="h-3.5 w-3.5" />
                {blocking ? "Blocking..." : "Block User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
