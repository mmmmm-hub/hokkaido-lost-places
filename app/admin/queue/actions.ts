"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminEnabled } from "@/lib/admin";
import { IncompleteCandidateError } from "@/lib/merge";
import { approveAsNew, approveMerge, rejectCandidate } from "@/lib/queue";
import { isRegionId } from "@/lib/regions";

function guard() {
  if (!adminEnabled()) throw new Error("確認キューはこの環境では使えません");
}

function done(message: string, kind: "ok" | "error" = "ok"): never {
  revalidatePath("/", "layout");
  redirect(`/admin/queue?${kind}=${encodeURIComponent(message)}`);
}

function errorText(e: unknown): string {
  if (e instanceof IncompleteCandidateError) return `${e.message}。下の欄で補ってから登録してください`;
  return e instanceof Error ? e.message : String(e);
}

export async function approveAction(form: FormData) {
  guard();
  const candidateId = String(form.get("candidateId"));
  const id = String(form.get("placeId") ?? "").trim();
  const region = String(form.get("region") ?? "");
  const lat = String(form.get("lat") ?? "").trim();
  const lng = String(form.get("lng") ?? "").trim();
  let message: string;
  try {
    const place = approveAsNew(candidateId, {
      id,
      ...(isRegionId(region) ? { region } : {}),
      ...(lat && lng ? { coordinates: { lat: Number(lat), lng: Number(lng) } } : {}),
    });
    message = `「${place.name}」を data/places/${place.id}.json に登録しました。内容を確かめてからコミットしてください`;
  } catch (e) {
    done(errorText(e), "error");
  }
  done(message);
}

export async function mergeAction(form: FormData) {
  guard();
  const candidateId = String(form.get("candidateId"));
  const placeId = String(form.get("targetId") ?? "");
  let message: string;
  try {
    const { report } = approveMerge(candidateId, placeId);
    const parts = [
      report.addedSourceId ? `出典 ${report.addedSourceId} を追加` : "同じ出典がすでにあった",
      report.addedEvents ? `年表に${report.addedEvents}件を追加` : null,
      report.disputedFields.length ? `食い違いを記録: ${report.disputedFields.join(", ")}` : null,
    ].filter(Boolean);
    message = `data/places/${placeId}.json に統合しました(${parts.join("・")})`;
  } catch (e) {
    done(errorText(e), "error");
  }
  done(message);
}

export async function rejectAction(form: FormData) {
  guard();
  const candidateId = String(form.get("candidateId"));
  const note = String(form.get("note") ?? "").trim();
  try {
    rejectCandidate(candidateId, note);
  } catch (e) {
    done(errorText(e), "error");
  }
  done("見送りにしました");
}
