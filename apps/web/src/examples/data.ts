// SAMPLE DATA for the example pages only. Real screens read from the API (lib/api.ts).
export type Status = "active" | "trial" | "paused";
export type Customer = {
  id: string;
  name: string;
  email: string;
  plan: "Starter" | "Team" | "Business";
  status: Status;
  seats: number;
  mrr: number;
  joined: string;
};

export const customers: Customer[] = [
  { id: "c-101", name: "Lan Pham", email: "lan@hoalanstudio.vn", plan: "Team", status: "active", seats: 12, mrr: 240, joined: "2026-03-14" },
  { id: "c-102", name: "Marcus Webb", email: "marcus@webbfreight.com", plan: "Business", status: "active", seats: 48, mrr: 1440, joined: "2026-01-09" },
  { id: "c-103", name: "Aiko Tanaka", email: "aiko@tanaka.design", plan: "Starter", status: "trial", seats: 2, mrr: 0, joined: "2026-11-28" },
  { id: "c-104", name: "Diego Alvarez", email: "diego@alvarezbakery.mx", plan: "Starter", status: "active", seats: 3, mrr: 30, joined: "2026-06-02" },
  { id: "c-105", name: "Priya Nair", email: "priya@nairhealth.in", plan: "Business", status: "paused", seats: 30, mrr: 0, joined: "2025-12-20" },
  { id: "c-106", name: "Tom Becker", email: "tom@beckerlegal.de", plan: "Team", status: "active", seats: 9, mrr: 180, joined: "2026-08-17" },
  { id: "c-107", name: "Sofia Rossi", email: "sofia@rossiwines.it", plan: "Team", status: "trial", seats: 5, mrr: 0, joined: "2026-11-30" },
  { id: "c-108", name: "Kwame Mensah", email: "kwame@mensahsolar.gh", plan: "Business", status: "active", seats: 64, mrr: 1920, joined: "2026-02-11" },
];

export const monthlyRevenue = [
  { month: "Jun", revenue: 3120, signups: 18 },
  { month: "Jul", revenue: 3480, signups: 22 },
  { month: "Aug", revenue: 3710, signups: 19 },
  { month: "Sep", revenue: 4050, signups: 27 },
  { month: "Oct", revenue: 4390, signups: 31 },
  { month: "Nov", revenue: 4810, signups: 35 },
];

// Lets you see every screen state: add ?state=loading, ?state=empty or ?state=error to the URL.
export function sampleQuery<T>(data: T[]): () => Promise<T[]> {
  const state = new URLSearchParams(window.location.search).get("state");
  return () =>
    new Promise((resolve, reject) => {
      if (state === "loading") return;
      setTimeout(() => {
        if (state === "error") reject(new Error("The server did not answer. Check your connection and try again."));
        else resolve(state === "empty" ? [] : data);
      }, 400);
    });
}

