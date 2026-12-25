import type { NextRequest } from "next/server";
import { handleReview } from "@/modules/protocol/review/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function handle(request: NextRequest) {
  const token = request.cookies.get("__Host-paed-review")?.value;
  return handleReview(request, token);
}
export { handle as GET, handle as POST };
