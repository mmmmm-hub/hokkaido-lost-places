/** 確認キューの画面を開いてよいか。本番では、明示的に許可したときだけ開く(書き込みが起きるため) */
export function adminEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.HLP_ENABLE_ADMIN === "1";
}
