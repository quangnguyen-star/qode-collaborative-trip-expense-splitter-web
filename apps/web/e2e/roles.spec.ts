import { expect, test, type APIRequestContext } from "@playwright/test";

type Created = { trip: { id: string; inviteToken: string }; member: { id: string } };

async function post<T>(api: APIRequestContext, path: string, data: unknown): Promise<T> {
  const res = await api.post(path, { data });
  expect(res.ok(), `${path} -> ${res.status()}`).toBeTruthy();
  return (await res.json()) as T;
}

test("organizer edits and locks, member sees no controls and cannot add", async ({ browser }) => {
  const run = Date.now().toString(36);
  const organizerCtx = await browser.newContext();
  const memberCtx = await browser.newContext();
  const organizerPage = await organizerCtx.newPage();
  const memberPage = await memberCtx.newPage();

  const created = await post<Created>(organizerCtx.request, "/api/trips", { name: `Roles ${run}`, currency: "USD", displayName: `Olga ${run}` });
  const tripId = created.trip.id;
  const joined = await post<Created>(memberCtx.request, `/api/invites/${created.trip.inviteToken}/join`, { displayName: `Max ${run}` });

  const expense = await post<{ id: string }>(organizerCtx.request, `/api/trips/${tripId}/expenses`, {
    description: `Dinner ${run}`,
    amountCents: 10000,
    paidBy: created.member.id,
    splitMode: "equal",
    shares: [
      { memberId: created.member.id, shareCents: 5000 },
      { memberId: joined.member.id, shareCents: 5000 },
    ],
  });

  // Member: sees the organizer's expense with no edit or delete controls, and no organizer actions.
  await memberPage.goto(`/trips/${tripId}/expenses`);
  await expect(memberPage.getByTestId(`expense-${expense.id}`)).toBeVisible();
  await expect(memberPage.getByTestId(`expense-edit-${expense.id}`)).toHaveCount(0);
  await expect(memberPage.getByTestId(`expense-delete-${expense.id}`)).toHaveCount(0);
  await expect(memberPage.getByTestId("lock-toggle")).toHaveCount(0);

  // Organizer: edits the amount, and the member's balance changes.
  await organizerPage.goto(`/trips/${tripId}/settle`);
  await expect(organizerPage.getByTestId(`balance-amount-${joined.member.id}`)).toContainText("50.00");
  await organizerPage.goto(`/trips/${tripId}/expenses`);
  await organizerPage.getByTestId(`expense-edit-${expense.id}`).click();
  await organizerPage.getByTestId(`expense-${expense.id}-amount`).fill("60.00");
  await organizerPage.getByTestId("expense-save").click();
  await expect(organizerPage.getByTestId(`expense-${expense.id}`)).toContainText("60.00");
  await organizerPage.goto(`/trips/${tripId}/settle`);
  await expect(organizerPage.getByTestId(`balance-amount-${joined.member.id}`)).toContainText("30.00");

  // Organizer locks the trip; the member's Add button is disabled with a message.
  await organizerPage.goto(`/trips/${tripId}/expenses`);
  await organizerPage.getByTestId("lock-toggle").click();
  await expect(organizerPage.getByTestId("trip-locked-banner")).toBeVisible();
  await memberPage.goto(`/trips/${tripId}/expenses`);
  await expect(memberPage.getByTestId("trip-locked-banner")).toBeVisible();
  await expect(memberPage.getByTestId("expense-submit")).toBeDisabled();
  await expect(memberPage.getByTestId("expense-locked-message")).toBeVisible();

  await organizerCtx.close();
  await memberCtx.close();
});
