/**
 * 登録候補の確認(コマンド版): npm run queue -- <コマンド>
 *
 *   list                                  未処理の候補を一覧する
 *   show <候補id>                          候補の中身と重複の候補を見る
 *   approve <候補id> --id <新しい場所id> [--region <振興局>] [--lat <緯度> --lng <経度>]
 *                                         新しい場所として data/places に登録する
 *   merge <候補id> --into <既存の場所id>    既存の場所に統合する(出典を足し、食い違いは両論併記)
 *   reject <候補id> --note "<理由>"         見送る
 *
 * 画面で確認したいときは npm run dev で /admin/queue を開く。
 */
import { isRegionId } from "../lib/regions";
import { approveAsNew, approveMerge, listCandidates, readCandidate, rejectCandidate } from "../lib/queue";

const [cmd, id, ...rest] = process.argv.slice(2);
const opt = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

try {
  switch (cmd) {
    case "list": {
      const pending = listCandidates().filter((c) => c.status === "pending");
      if (!pending.length) console.log("未処理の候補はありません。");
      for (const c of pending) {
        const dup = c.duplicates[0];
        console.log(
          `${c.id}  ${c.extracted.name}(${c.extracted.category})  ${c.source.url}${dup ? `  重複?: ${dup.placeId}` : ""}`,
        );
      }
      break;
    }
    case "show": {
      if (!id) fail("候補の id を指定してください");
      console.log(JSON.stringify(readCandidate(id), null, 2));
      break;
    }
    case "approve": {
      if (!id) fail("候補の id を指定してください");
      const newId = opt("id");
      if (!newId) fail("--id <新しい場所の id> を指定してください(例: --id kofuku-station)");
      const region = opt("region");
      if (region && !isRegionId(region)) fail(`--region の値 "${region}" は使えません(lib/regions.ts を参照)`);
      const lat = opt("lat");
      const lng = opt("lng");
      const place = approveAsNew(id, {
        id: newId,
        ...(region && isRegionId(region) ? { region } : {}),
        ...(lat && lng ? { coordinates: { lat: Number(lat), lng: Number(lng) } } : {}),
      });
      console.log(`登録しました: data/places/${place.id}.json`);
      console.log("座標は「おおよそ」で登録しています。地図で位置を確かめてから precision を直してください。");
      console.log("次に npm run validate を実行してください。");
      break;
    }
    case "merge": {
      if (!id) fail("候補の id を指定してください");
      const into = opt("into");
      if (!into) fail("--into <既存の場所の id> を指定してください");
      const { report } = approveMerge(id, into);
      console.log(`統合しました: data/places/${into}.json`);
      if (report.addedSourceId) console.log(`  出典 ${report.addedSourceId} を追加`);
      if (report.addedEvents) console.log(`  年表に ${report.addedEvents} 件を追加`);
      if (report.filledFields.length) console.log(`  空だった項目を埋めた: ${report.filledFields.join(", ")}`);
      if (report.disputedFields.length) console.log(`  食い違いとして記録: ${report.disputedFields.join(", ")}`);
      if (report.skipped.length) console.log(`  日付として読めず取り込まなかった: ${report.skipped.join(" / ")}`);
      console.log("概要(summary)と現在の状態(currentStatus)は自動では変えていません。必要なら手で直してください。");
      break;
    }
    case "reject": {
      if (!id) fail("候補の id を指定してください");
      rejectCandidate(id, opt("note") ?? "");
      console.log(`見送りにしました: data/queue/${id}.json`);
      break;
    }
    default:
      fail("コマンド: list / show <id> / approve <id> --id <場所id> / merge <id> --into <場所id> / reject <id> --note <理由>");
  }
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}
