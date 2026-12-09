// Pure role checks. The server stays the authority; these only decide which controls to show.
export function canEditExpense(expense: { canEdit?: boolean }): boolean {
  return expense.canEdit === true;
}

export function isOrganizer(member: { role: string } | null | undefined): boolean {
  return member?.role === "owner";
}
