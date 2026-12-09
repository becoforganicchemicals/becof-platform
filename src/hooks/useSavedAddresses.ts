import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type SavedAddress = {
  id: string;
  label: string;
  full_name: string;
  phone: string;
  address: string;
  city: string;
  is_default: boolean;
};

export type AddressInput = Omit<SavedAddress, "id" | "is_default">;

const FIELDS = "id, label, full_name, phone, address, city, is_default";

// The signed-in person's delivery addresses, default first (table from
// migration 0010; RLS limits it to their own rows).
export const useSavedAddresses = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = ["saved-addresses", user?.id];

  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_addresses")
        .select(FIELDS)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as SavedAddress[];
    },
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  // Only one address can be the default (a unique index enforces it), so
  // clear the old default before setting the new one.
  const setDefault = async (id: string) => {
    if (!user) return { error: "Not signed in" };
    const { error: clearErr } = await supabase
      .from("saved_addresses").update({ is_default: false }).eq("user_id", user.id).eq("is_default", true);
    if (clearErr) return { error: clearErr.message };
    const { error } = await supabase.from("saved_addresses").update({ is_default: true }).eq("id", id);
    await refresh();
    return { error: error?.message };
  };

  const save = async (input: AddressInput, id?: string) => {
    if (!user) return { error: "Not signed in" };
    const clean = {
      label: input.label.trim() || "Home",
      full_name: input.full_name.trim(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      city: input.city.trim(),
    };
    if (id) {
      const { error } = await supabase.from("saved_addresses").update(clean).eq("id", id);
      await refresh();
      return { error: error?.message };
    }
    // The first address saved becomes the default.
    const isFirst = (query.data?.length ?? 0) === 0;
    const { error } = await supabase.from("saved_addresses").insert({ ...clean, user_id: user.id, is_default: isFirst });
    await refresh();
    return { error: error?.message };
  };

  const remove = async (id: string) => {
    const wasDefault = query.data?.find((a) => a.id === id)?.is_default;
    const { error } = await supabase.from("saved_addresses").delete().eq("id", id);
    if (!error && wasDefault) {
      const next = query.data?.find((a) => a.id !== id);
      if (next) await supabase.from("saved_addresses").update({ is_default: true }).eq("id", next.id);
    }
    await refresh();
    return { error: error?.message };
  };

  return { addresses: query.data ?? [], loading: query.isLoading, save, remove, setDefault };
};

/** Checks that match the saved_addresses table (migration 0010). */
export const addressProblem = (a: AddressInput): string | null => {
  if (a.full_name.trim().length < 2) return "Enter the name of the person receiving the delivery.";
  if (a.phone.trim().length < 7 || a.phone.trim().length > 40) return "Enter a valid phone number.";
  if (a.address.trim().length < 2) return "Enter the delivery address.";
  if (a.city.trim().length < 2) return "Enter the town or city.";
  if (a.label.trim().length > 40) return "Keep the label under 40 characters.";
  return null;
};
