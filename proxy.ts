import { NextResponse } from "next/server";
import { adminEnabled } from "@/lib/admin";

/**
 * 確認キュー(/admin)は data/ を書き換えるので、公開環境では 404 を返す。
 * ページ側でも notFound() を呼んでいるが、ストリーミングで状態コードが 200 になるため、ここで先に止める。
 */
export function proxy() {
  if (!adminEnabled()) return new NextResponse("Not Found", { status: 404 });
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
