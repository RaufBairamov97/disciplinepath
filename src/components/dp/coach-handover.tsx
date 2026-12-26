/** Passing clients from one coach to another. Nobody is without a coach in between. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { CoachClient } from "@/components/dp/coach-clients";
import { SOFT_BUTTON } from "@/components/dp/plain";
import { apiClient } from "@/lib/api/client";

const PATH = "/v1/coach/open-clients";
type OpenClient = { id: string; name: string; monthlyAmount: number };

/** Leaves clients for another coach, or keeps them after all. No client id means everyone. */
export function useLeaveClients() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: { clientId?: string; open: boolean }) => apiClient.patch(PATH, change),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["coach", "clients"] }),
    onError: () => toast.error("It was not saved. Please try again."),
  });
}

/** On the coach's home page. Shows nothing when nobody needs a coach. */
export function ClientsToPickUp({ userId }: { userId: string | undefined }) {
  const queryClient = useQueryClient();
  const open = useQuery({
    queryKey: ["coach", "open-clients"],
    enabled: Boolean(userId),
    staleTime: 60_000,
    queryFn: async () =>
      (await apiClient.get<{ data: { clients: OpenClient[] } }>(PATH)).data.clients,
  });
  const pickUp = useMutation({
    mutationFn: (client: OpenClient) => apiClient.post(PATH, { clientId: client.id }),
    onSuccess: (_, client) => toast.success(`${client.name} is your client now.`),
    onError: () => toast.error("That did not work. Another coach may have them already."),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["coach"] });
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
  if (!open.data?.length) return null;
  return (
    <section>
      <h2 className="dp-wide text-xl">They need a coach</h2>
      <ul className="mt-2 divide-y divide-border">
        {open.data.map((client) => (
          <li key={client.id} className="flex min-h-18 items-center gap-4 py-3">
            <span className="min-w-0 flex-1">
              <span translate="no" className="block truncate font-semibold">
                {client.name}
              </span>
              <span className="block text-sm text-muted-foreground">
                {client.monthlyAmount ? `$${client.monthlyAmount} a month` : "No plan"}
              </span>
            </span>
            <button
              type="button"
              className="min-h-12 rounded-full bg-black px-6 font-semibold text-gold hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50"
              disabled={pickUp.isPending}
              aria-label={`Pick up ${client.name}`}
              onClick={() => pickUp.mutate(client)}
            >
              Pick up
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** On the page of one client. */
export function LeaveClient({ client }: { client: CoachClient }) {
  const leave = useLeaveClients();
  return (
    <div className="mt-3 rounded-2xl bg-background p-4">
      <p className="font-semibold">
        {client.waitingForCoach ? "Waiting for another coach" : "Another coach"}
      </p>
      <p className="mt-1 text-muted-foreground">
        They stay with you until another coach picks them up. The new coach sees their plan and
        health answers, not your chat.
      </p>
      <button
        type="button"
        className={`${SOFT_BUTTON} mt-3`}
        disabled={leave.isPending}
        onClick={() => leave.mutate({ clientId: client.id, open: !client.waitingForCoach })}
      >
        {client.waitingForCoach ? "Keep them" : "Leave for another coach"}
      </button>
    </div>
  );
}
