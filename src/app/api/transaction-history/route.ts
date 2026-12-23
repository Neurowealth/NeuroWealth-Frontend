import { NextRequest, NextResponse } from "next/server";
import {
  filterAndPaginateHistory,
  parseHistoryKind,
  parseHistoryStatus,
  TransactionHistoryFilter,
} from "@/lib/transaction-history";
import {
  ERROR_CODE,
  HTTP_STATUS,
  errorResponse,
  successResponse,
} from "@/lib/api-response";
import { transactionHistoryQuerySchema, zodErrorToDetails } from "@/lib/validation/api";
import { requireAuth, getSessionFromRequest } from "@/lib/api-auth";
import { checkRateLimit, getRateLimitKey } from "@/lib/rate-limit";

export function GET(req: NextRequest) {
  const authError = requireAuth(req);
  if (authError) return authError;

  const session = getSessionFromRequest(req);
  const clientId = session?.userId ?? getRateLimitKey(req);
  const rateLimit = checkRateLimit(`GET:/api/transaction-history:${clientId}`, {
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      errorResponse(ERROR_CODE.RATE_LIMITED, "Too many requests. Please try again later."),
      {
        status: HTTP_STATUS.TOO_MANY_REQUESTS,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(Math.ceil(rateLimit.retryAfterMs / 1000)),
        },
      },
    );
  }

  const params = req.nextUrl.searchParams;

  const rawQuery = {
    kind: params.get("kind") ?? undefined,
    status: params.get("status") ?? undefined,
    dateFrom: params.get("dateFrom") ?? undefined,
    dateTo: params.get("dateTo") ?? undefined,
    page: params.get("page") ?? undefined,
    pageSize: params.get("pageSize") ?? undefined,
  };

  const parsedQuery = transactionHistoryQuerySchema.safeParse(rawQuery);

  if (!parsedQuery.success) {
    return NextResponse.json(
      errorResponse(
        ERROR_CODE.VALIDATION_ERROR,
        "Query parameter validation failed.",
        zodErrorToDetails(parsedQuery.error),
      ),
      {
        status: HTTP_STATUS.BAD_REQUEST,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const { kind, status, dateFrom, dateTo, page, pageSize } = parsedQuery.data;

  const filter: TransactionHistoryFilter = {
    kind: parseHistoryKind(kind ?? null),
    status: parseHistoryStatus(status ?? null),
    dateFrom: dateFrom ?? "",
    dateTo: dateTo ?? "",
    page: page ?? 1,
    pageSize: Math.min(50, Math.max(1, pageSize ?? 10)),
  };

  const result = filterAndPaginateHistory(filter);

  return NextResponse.json(successResponse(result), {
    headers: { "Cache-Control": "no-store" },
  });
}
