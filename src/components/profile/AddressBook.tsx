import { useState } from "react";
import { MapPin, Plus, Pencil, Trash2, Star, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { addressProblem, useSavedAddresses, type AddressInput, type SavedAddress } from "@/hooks/useSavedAddresses";

const EMPTY: AddressInput = { label: "", full_name: "", phone: "", address: "", city: "" };

// Profile → Addresses: delivery addresses to pick from at checkout.
const AddressBook = () => {
  const { addresses, loading, save, remove, setDefault } = useSavedAddresses();
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [form, setForm] = useState<AddressInput>(EMPTY);
  const [busy, setBusy] = useState(false);

  const open = (a: SavedAddress | "new") => {
    setEditing(a);
    setForm(a === "new" ? EMPTY : { label: a.label, full_name: a.full_name, phone: a.phone, address: a.address, city: a.city });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = addressProblem(form);
    if (problem) { toast.error(problem); return; }
    setBusy(true);
    const { error } = await save(form, editing && editing !== "new" ? editing.id : undefined);
    setBusy(false);
    if (error) { toast.error(error.includes("20 addresses") ? "You can save up to 20 addresses." : "The address could not be saved."); return; }
    toast.success("Address saved");
    setEditing(null);
  };

  const field = (key: keyof AddressInput, label: string, placeholder: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`addr-${key}`}>{label}</Label>
      <Input id={`addr-${key}`} value={form[key]} placeholder={placeholder}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
    </div>
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" /> Delivery addresses</CardTitle>
          <CardDescription>Pick one at checkout instead of typing it again.</CardDescription>
        </div>
        {!editing && (
          <Button size="sm" className="gap-1.5 shrink-0" onClick={() => open("new")}><Plus className="h-4 w-4" /> Add address</Button>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {editing && (
          <form onSubmit={submit} className="rounded-2xl border border-border p-4 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {field("label", "Label", "Home, Farm, Shop…")}
              {field("full_name", "Receiver's name", "Jane Wanjiku")}
              {field("phone", "Phone", "0712 345 678")}
              {field("city", "Town or city", "Nakuru")}
            </div>
            {field("address", "Address", "Plot, road, landmark")}
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={busy} className="gap-2">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save address</Button>
            </div>
          </form>
        )}

        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : addresses.length === 0 && !editing ? (
          <p className="text-sm text-muted-foreground">No saved addresses yet. Addresses you save at checkout appear here too.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-6">
            {addresses.map((a) => (
              <div key={a.id} className="rounded-2xl border border-border p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{a.label}</p>
                  {a.is_default && (
                    <span className="text-xs rounded-full bg-primary/10 text-primary border border-primary/20 px-2 py-0.5">Default</span>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {a.full_name} · {a.phone}<br />{a.address}, {a.city}
                </p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {!a.is_default && (
                    <Button variant="ghost" size="sm" className="gap-1.5" onClick={async () => {
                      const { error } = await setDefault(a.id);
                      if (error) toast.error("Could not change the default address.");
                    }}><Star className="h-3.5 w-3.5" /> Make default</Button>
                  )}
                  <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => open(a)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                  <Button variant="ghost" size="sm" className="gap-1.5 text-destructive" onClick={async () => {
                    const { error } = await remove(a.id);
                    if (error) toast.error("Could not delete the address.");
                  }}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AddressBook;
