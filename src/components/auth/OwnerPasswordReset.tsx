"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { createOwnerPasswordResetLink } from "@/actions/password";
import { FormAlert } from "@/components/ui/FormAlert";
import { Modal } from "@/components/ui/Modal";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { inputClass, secondaryButtonClass } from "@/components/ui/styles";
import { initialActionState } from "@/lib/action-state";

export function OwnerPasswordReset({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={secondaryButtonClass}
      >
        <KeyRound className="h-4 w-4" />
        Reset password
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create password reset link"
        description={`For ${email}. The link expires in 30 minutes and can be used once.`}
      >
        {open ? <ResetLinkForm userId={userId} email={email} /> : null}
      </Modal>
    </>
  );
}

function ResetLinkForm({ userId, email }: { userId: string; email: string }) {
  const [state, formAction, pending] = useActionState(
    createOwnerPasswordResetLink,
    initialActionState,
  );
  const [copied, setCopied] = useState(false);
  const resetLink = state.status === "success" ? state.message : undefined;

  return (
    <div className="space-y-4">
      <FormAlert state={state} />
      {!resetLink ? (
        <form
          action={formAction}
          onSubmit={(event) => {
            if (!window.confirm(`Create a one-time reset link for ${email}? Share it directly with the owner.`)) {
              event.preventDefault();
            }
          }}
          className="flex justify-end border-t border-slate-100 pt-4"
        >
          <input type="hidden" name="userId" value={userId} />
          <SubmitButton pendingLabel="Creating link…">
            Create reset link
          </SubmitButton>
        </form>
      ) : (
        <div className="space-y-3">
          <label htmlFor="reset-link" className="block text-sm font-medium text-slate-700">
            Copy this link and send it directly to the owner
          </label>
          <input
            id="reset-link"
            value={resetLink}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
            className={inputClass}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(resetLink);
                setCopied(true);
              }}
              className={secondaryButtonClass}
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            Anyone with this link can set the password for {email}. Do not post or share it publicly.
          </p>
        </div>
      )}
    </div>
  );
}