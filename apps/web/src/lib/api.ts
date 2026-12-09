import type {
  ActivityPage,
  Balances,
  CreateExpenseRequest,
  CreateItemRequest,
  CreatePaymentRequest,
  CreateTripRequest,
  CreateTripResponse,
  Expense,
  Health,
  InviteInfo,
  Item,
  JoinTripRequest,
  JoinTripResponse,
  NotificationPrefs,
  Payment,
  Receipt,
  SendSummaryResponse,
  UpdateNotificationPrefsRequest,
  VoteRequest,
} from "@scaffold/shared";
import { ApiError, request } from "@/features/trip/useTrip";

// Set VITE_API_MOCK=true to run the client against canned responses until the API lands.
const MOCK = import.meta.env.VITE_API_MOCK === "true";

async function toJson<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  return fetch(path, {
    method,
    credentials: "include",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => toJson<T>(r));
}

// Multipart upload; the browser sets the boundary, so no Content-Type header here.
async function uploadReceiptFile(expenseId: string, file: File): Promise<Receipt> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/expenses/${expenseId}/receipt`, { method: "POST", credentials: "include", body: form });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(res.status, data?.error ?? null);
  }
  const data = (await res.json()) as { receipt?: Receipt } & Partial<Receipt>;
  return data.receipt ?? { name: data.name ?? file.name, mime: data.mime ?? file.type, size: data.size ?? file.size };
}

async function deleteReceiptFile(expenseId: string): Promise<void> {
  const res = await fetch(`/api/expenses/${expenseId}/receipt`, { method: "DELETE", credentials: "include" });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(res.status, data?.error ?? null);
  }
}

export const receiptUrl = (expenseId: string) => `/api/expenses/${expenseId}/receipt`;

const MOCK_TRIP_ID = "00000000-0000-4000-8000-000000000001";
const MOCK_MEMBER_ID = "00000000-0000-4000-8000-000000000002";
const MOCK_INVITE_CODE = "invite-code";
const NOW = "2026-01-01T00:00:00.000Z";

function mockTrip(name: string, currency: string) {
  return {
    trip: {
      id: MOCK_TRIP_ID,
      name,
      destination: null,
      startDate: null,
      endDate: null,
      currency,
      inviteToken: MOCK_INVITE_CODE,
      createdBy: MOCK_MEMBER_ID,
      createdAt: NOW,
    },
    member: { id: MOCK_MEMBER_ID, tripId: MOCK_TRIP_ID, displayName: "You", role: "owner" as const, createdAt: NOW },
  };
}

function mockItem(tripId: string, req: CreateItemRequest): Item {
  return {
    id: "00000000-0000-4000-8000-000000000003",
    tripId,
    kind: req.kind,
    title: req.title,
    notes: req.notes ?? null,
    dayDate: req.dayDate ?? null,
    position: 0,
    status: "proposed",
    createdBy: MOCK_MEMBER_ID,
    createdAt: NOW,
    links: [],
    upCount: 0,
    downCount: 0,
    myVote: 0,
  };
}

const live = {
  health: () => fetch("/api/health").then((r) => toJson<Health>(r)),
  createTrip: (req: CreateTripRequest) => send<CreateTripResponse>("POST", "/api/trips", req),
  getInvite: (token: string) => send<InviteInfo>("GET", `/api/invites/${encodeURIComponent(token)}`),
  joinTrip: (token: string, req: JoinTripRequest) =>
    send<JoinTripResponse>("POST", `/api/invites/${encodeURIComponent(token)}/join`, req),
  listItems: (tripId: string) => send<{ items: Item[] }>("GET", `/api/trips/${tripId}/items`).then((r) => r.items),
  createItem: (tripId: string, req: CreateItemRequest) => send<{ item: Item }>("POST", `/api/trips/${tripId}/items`, req).then((r) => r.item),
  vote: (itemId: string, req: VoteRequest) =>
    send<{ item: Item }>("PUT", `/api/items/${itemId}/vote`, req).then((r) => r.item),
  listExpenses: (tripId: string) => send<{ expenses: Expense[] }>("GET", `/api/trips/${tripId}/expenses`).then((r) => r.expenses),
  createExpense: (tripId: string, req: CreateExpenseRequest) =>
    send<{ expense: Expense }>("POST", `/api/trips/${tripId}/expenses`, req).then((r) => r.expense),
  uploadReceipt: uploadReceiptFile,
  deleteReceipt: deleteReceiptFile,
  getBalances: (tripId: string) => send<Balances>("GET", `/api/trips/${tripId}/balances`),
  createPayment: (tripId: string, req: CreatePaymentRequest) =>
    send<{ payment: Payment }>("POST", `/api/trips/${tripId}/payments`, req).then((r) => r.payment),
  listActivity: (tripId: string, opts: { limit?: number; before?: string | null } = {}) => {
    const qs = new URLSearchParams();
    if (opts.limit) qs.set("limit", String(opts.limit));
    if (opts.before) qs.set("before", opts.before);
    const query = qs.toString();
    return request<ActivityPage>("GET", `/api/trips/${tripId}/activity${query ? `?${query}` : ""}`);
  },
  getNotifications: (tripId: string) => request<NotificationPrefs>("GET", `/api/trips/${tripId}/notifications`),
  updateNotifications: (tripId: string, req: UpdateNotificationPrefsRequest) =>
    request<NotificationPrefs>("PUT", `/api/trips/${tripId}/notifications`, req),
  sendSummary: (tripId: string) =>
    request<SendSummaryResponse>("POST", `/api/trips/${tripId}/notifications/send-summary`),
};

const mock: typeof live = {
  health: async () => ({ status: "ok" }),
  createTrip: async (req) => mockTrip(req.name, req.currency),
  getInvite: async () => ({ tripName: "Weekend away", memberCount: 1 }),
  joinTrip: async (_token, req) => ({
    ...mockTrip("Weekend away", "USD"),
    member: { id: MOCK_MEMBER_ID, tripId: MOCK_TRIP_ID, displayName: req.displayName, role: "member", createdAt: NOW },
  }),
  listItems: async () => [],
  createItem: async (tripId, req) => mockItem(tripId, req),
  vote: async (_itemId, req) => ({
    ...mockItem(MOCK_TRIP_ID, { kind: "activity", title: "Mock item" }),
    myVote: req.value,
    upCount: req.value === 1 ? 1 : 0,
    downCount: req.value === -1 ? 1 : 0,
  }),
  listExpenses: async () => [],
  createExpense: async (tripId, req) => ({
    id: "00000000-0000-4000-8000-000000000004",
    tripId,
    description: req.description,
    amountCents: req.amountCents,
    currency: req.currency ?? "USD",
    originalAmountCents: req.amountCents,
    fxRate: req.fxRate ?? "1",
    baseCurrency: "USD",
    receipt: null,
    paidBy: req.paidBy,
    splitMode: req.splitMode,
    createdBy: req.paidBy,
    createdAt: NOW,
    shares: req.shares,
  }),
  uploadReceipt: async (_expenseId, file) => ({ name: file.name, mime: file.type, size: file.size }),
  deleteReceipt: async () => undefined,
  getBalances: async () => ({ net: {}, transfers: [] }),
  createPayment: async (tripId, req) => ({
    ...req,
    id: "00000000-0000-4000-8000-000000000005",
    tripId,
    createdAt: NOW,
  }),
  listActivity: async () => ({ events: [], nextCursor: null }),
  getNotifications: async () => ({ email: null, dailySummary: false }),
  updateNotifications: async (_tripId, req) => ({ email: req.email, dailySummary: req.dailySummary }),
  sendSummary: async () => ({ sent: false, eventCount: 0 }),
};

// Typed API client. Types come from @scaffold/shared, so a contract change
// surfaces as a type error on both sides.
export const api = MOCK ? mock : live;
