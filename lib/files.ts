/**
 * data/ の読み書き。Node(サーバー側・スクリプト)からだけ使う。ブラウザ側のコードから import しないこと。
 */
import fs from "node:fs";
import path from "node:path";
import type { RawRecord } from "./validate";

export const DEFAULT_DATA_DIR = path.join(process.cwd(), "data");

export function placesDir(dataDir = DEFAULT_DATA_DIR): string {
  return path.join(dataDir, "places");
}

export function queueDir(dataDir = DEFAULT_DATA_DIR): string {
  return path.join(dataDir, "queue");
}

export function readJsonDir(dir: string, relPrefix: string): RawRecord[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const file = `${relPrefix}/${name}`;
      const text = fs.readFileSync(path.join(dir, name), "utf8");
      try {
        return { file, data: JSON.parse(text) as unknown };
      } catch (e) {
        return { file, data: { __parseError: (e as Error).message } };
      }
    });
}

/** JSON を「2スペース・末尾改行」の決まった形で書く(差分を読みやすくするため) */
export function writeJson(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

/** 日本時間の今日(YYYY-MM-DD) */
export function todayJst(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);
}
