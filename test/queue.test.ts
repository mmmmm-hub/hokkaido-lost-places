import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeJson } from "@/lib/files";
import { approveAsNew, approveMerge, listCandidates, readCandidate, rejectCandidate, writeCandidate } from "@/lib/queue";
import { makeCandidate, makePlace } from "./helpers";

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "hlp-queue-"));
  writeJson(path.join(dir, "places", "test-station.json"), makePlace());
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const read = (rel: string) => JSON.parse(fs.readFileSync(path.join(dir, rel), "utf8"));

describe("確認キュー", () => {
  it("新しい場所として登録すると、場所のファイルができて候補は approved になる", () => {
    writeCandidate(makeCandidate({}, { name: "別の駅" }), dir);
    approveAsNew("20261128-test", { id: "another-station" }, dir);
    expect(read("places/another-station.json").name).toBe("別の駅");
    const c = readCandidate("20261128-test", dir);
    expect(c.status).toBe("approved");
    expect(c.review?.placeId).toBe("another-station");
    // 決めた候補は一覧の「未処理」から外れるが、ファイルは残る
    expect(listCandidates(dir).filter((x) => x.status === "pending")).toEqual([]);
  });

  it("既存の場所と同じ id では登録できない", () => {
    writeCandidate(makeCandidate(), dir);
    expect(() => approveAsNew("20261128-test", { id: "test-station" }, dir)).toThrow("すでに使われています");
  });

  it("既存の場所に統合すると、出典が足され、候補は merged になる", () => {
    writeCandidate(makeCandidate({}, { closed: "1981" }), dir);
    const { report } = approveMerge("20261128-test", "test-station", dir);
    expect(report.disputedFields).toEqual(["closed"]);
    const p = read("places/test-station.json");
    expect(p.sources).toHaveLength(2);
    expect(p.disputes[0].field).toBe("closed");
    expect(readCandidate("20261128-test", dir).status).toBe("merged");
  });

  it("見送りは理由を残す。一度決めた候補は二度処理できない", () => {
    writeCandidate(makeCandidate(), dir);
    rejectCandidate("20261128-test", "出典が個人のまとめで、元の資料が分からない", dir);
    expect(readCandidate("20261128-test", dir).review?.note).toContain("元の資料");
    expect(() => rejectCandidate("20261128-test", "", dir)).toThrow("すでに");
  });
});
