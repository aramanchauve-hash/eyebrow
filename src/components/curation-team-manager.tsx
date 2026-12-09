"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { translateDatabaseMessage } from "@/lib/system-labels";

export interface TeamMemberRow {
  id: string;
  displayName: string;
  username: string | null;
  location: string | null;
  role: string;
  reputationScore: number;
}

interface CurationTeamManagerProps {
  members: TeamMemberRow[];
  currentAdminId: string;
}

const ROLE_BADGE: Record<string, { label: string; classes: string }> = {
  admin: { label: "Founding admin", classes: "bg-stone-950 text-stone-50" },
  curator: { label: "Curator", classes: "bg-amber-100 text-amber-950" },
  collector: {
    label: "Collector",
    classes: "bg-stone-100 text-stone-700",
  },
};

export function CurationTeamManager({
  members,
  currentAdminId,
}: CurationTeamManagerProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  async function handleRoleChange(
    member: TeamMemberRow,
    newRole: "collector" | "curator" | "admin"
  ) {
    setBusyId(member.id);
    setFeedback(null);

    const supabase = createClient();
    const { error } = await supabase.rpc("set_member_role", {
      p_target_user_id: member.id,
      p_new_role: newRole,
    });

    if (error) {
      setFeedback({ kind: "error", text: translateDatabaseMessage(error.message) });
      setBusyId(null);
      return;
    }

    setBusyId(null);
    setFeedback({
      kind: "success",
      text: `${member.displayName}: role updated to ${ROLE_BADGE[newRole]?.label ?? newRole}.`,
    });
    router.refresh();
  }

  return (
    <section className="space-y-4 border-t border-stone-200 pt-10">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-stone-500">
          Governance &amp; Phase 2
        </p>
        <h2 className="mt-1 font-serif text-3xl font-medium text-stone-950">
          Members &amp; curator accreditation
        </h2>
        <p className="mt-1 text-xs text-stone-600">
          Appoint a co-founder or promote established collectors
          (50 points or more) to curator.
        </p>
      </div>

      {feedback && (
        <div
          className={`border px-4 py-3 text-xs ${
            feedback.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
        {members.map((member) => {
          const badge = ROLE_BADGE[member.role] ?? ROLE_BADGE.collector;
          const isSelf = member.id === currentAdminId;
          const isEligible =
            member.role === "collector" && member.reputationScore >= 50;

          return (
            <div
              key={member.id}
              className="flex flex-wrap items-center justify-between gap-4 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-xl font-medium text-stone-950">
                    {member.displayName}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                  {isEligible && (
                    <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-900">
                      Eligible for Phase 2
                    </span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-stone-500">
                  {member.username ? `@${member.username} · ` : ""}
                  {member.location || "Europe"} · {member.reputationScore} pts
                </p>
              </div>

              {isSelf ? (
                <span className="font-mono text-[11px] text-stone-400">
                  Your account
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {member.role !== "curator" && (
                    <button
                      type="button"
                      disabled={busyId === member.id}
                      onClick={() => handleRoleChange(member, "curator")}
                      className="border border-amber-700/40 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 hover:border-amber-700 disabled:opacity-50"
                    >
                      Appoint curator
                    </button>
                  )}
                  {member.role !== "admin" && (
                    <button
                      type="button"
                      disabled={busyId === member.id}
                      onClick={() => handleRoleChange(member, "admin")}
                      className="border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:border-stone-800 disabled:opacity-50"
                    >
                      Co-administrator
                    </button>
                  )}
                  {member.role !== "collector" && (
                    <button
                      type="button"
                      disabled={busyId === member.id}
                      onClick={() => handleRoleChange(member, "collector")}
                      className="border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-600 hover:border-stone-500 disabled:opacity-50"
                    >
                      Make collector
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
