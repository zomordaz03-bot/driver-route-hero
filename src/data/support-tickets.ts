import { localStore } from "@/lib/storage";

export type TicketCategory = "customer" | "restaurant" | "technical" | "payment" | "other";
export type TicketStatus = "open" | "in_review" | "resolved";

export type SupportTicket = {
  id: string;
  category: TicketCategory;
  subject: string;
  message: string;
  orderCode?: string;
  status: TicketStatus;
  createdAt: string;
};

const KEY = "driver.supportTickets";

export function listTickets(): SupportTicket[] {
  return (localStore.get<SupportTicket[]>(KEY) ?? []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function createTicket(input: {
  category: TicketCategory;
  subject: string;
  message: string;
  orderCode?: string;
}): SupportTicket {
  const ticket: SupportTicket = {
    id: `tkt-${Date.now()}`,
    status: "open",
    createdAt: new Date().toISOString(),
    ...input,
  };
  localStore.set(KEY, [ticket, ...listTickets()]);
  return ticket;
}
