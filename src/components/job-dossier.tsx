import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TagInput } from "@/components/tag-input";

type Job = Database["public"]["Tables"]["jobs"]["Row"];
type Contact = Database["public"]["Tables"]["job_contacts"]["Row"];
type JobPatch = Partial<Pick<Job, "notes" | "salary_target" | "referral_source" | "deadline" | "company_themes">>;

const RELATIONSHIPS = ["recruiter", "hiring manager", "referrer", "peer", "other"];

export function JobDossier({ job, userId, onChange }: { job: Job; userId: string; onChange: (patch: JobPatch) => void }) {
  const [contacts, setContacts] = useState<Contact[]>([]);

  useEffect(() => {
    supabase.from("job_contacts").select("*").eq("job_id", job.id).order("created_at").then(({ data }) => setContacts(data ?? []));
  }, [job.id]);

  const saveJob = async (patch: JobPatch) => {
    onChange(patch);
    const { error } = await supabase.from("jobs").update(patch).eq("id", job.id);
    if (error) toast.error(error.message);
  };

  const addContact = async () => {
    const { data, error } = await supabase.from("job_contacts").insert({ job_id: job.id, user_id: userId, name: "New contact" }).select().single();
    if (error) { toast.error(error.message); return; }
    setContacts((c) => [...c, data]);
  };
  const editContact = (id: string, patch: Partial<Contact>) => setContacts((c) => c.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const saveContact = async (contact: Contact) => {
    const { id, name, role, relationship, email, link, notes } = contact;
    if (!name.trim()) { toast.error("Contacts need a name."); return; }
    const { error } = await supabase.from("job_contacts").update({ name, role, relationship, email, link, notes }).eq("id", id);
    if (error) toast.error(error.message);
  };
  const removeContact = async (id: string) => {
    setContacts((c) => c.filter((x) => x.id !== id));
    const { error } = await supabase.from("job_contacts").delete().eq("id", id);
    if (error) toast.error(error.message);
  };

  const field = (key: "salary_target" | "referral_source", label: string, placeholder: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={key}>{label}</Label>
      <Input id={key} defaultValue={job[key] ?? ""} placeholder={placeholder} onBlur={(e) => e.target.value !== (job[key] ?? "") && saveJob({ [key]: e.target.value || null })} />
    </div>
  );

  return (
    <section aria-label="Application details" className="space-y-8">
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Your notes for this job</h3>
          <p className="mt-1 text-sm text-muted-foreground">Only what's specific to this application. Your salary target and strengths live once in Career → Your preferences.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {field("referral_source", "Referral / source", "e.g. Anna via LinkedIn")}
          <div className="space-y-1.5">
            <Label htmlFor="deadline">Your deadline</Label>
            <Input id="deadline" type="date" defaultValue={job.deadline ?? ""} onBlur={(e) => e.target.value !== (job.deadline ?? "") && saveJob({ deadline: e.target.value || null })} />
          </div>
          {field("salary_target", "Salary for this role", "Leave blank to use your preference")}
        </div>
        {job.company_themes.length > 0 && (
          <div className="space-y-1.5">
            <Label>Extra themes for this role</Label>
            <TagInput value={job.company_themes} onChange={(v) => saveJob({ company_themes: v })} />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="job-notes">Notes</Label>
          <Textarea id="job-notes" rows={4} defaultValue={job.notes ?? ""} placeholder="Why you fit, what you learned about the team, interview prep…" onBlur={(e) => e.target.value !== (job.notes ?? "") && saveJob({ notes: e.target.value || null })} />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Contacts</h3>
          <Button size="sm" variant="outline" onClick={addContact}><Plus /> Add contact</Button>
        </div>
        {contacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No contacts yet. Add the recruiter, hiring manager or referrer for this role.</p>
        ) : (
          <ul className="space-y-3">
            {contacts.map((c) => (
              <li key={c.id} className="space-y-3 rounded-xl border border-border p-4 beam">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input aria-label="Name" value={c.name} onChange={(e) => editContact(c.id, { name: e.target.value })} onBlur={() => saveContact(c)} placeholder="Name" />
                  <Input aria-label="Title" value={c.role ?? ""} onChange={(e) => editContact(c.id, { role: e.target.value || null })} onBlur={() => saveContact(c)} placeholder="Title" />
                  <Select value={c.relationship} onValueChange={(v) => { const next = { ...c, relationship: v }; editContact(c.id, { relationship: v }); saveContact(next); }}>
                    <SelectTrigger aria-label="Relationship"><SelectValue /></SelectTrigger>
                    <SelectContent>{RELATIONSHIPS.map((r) => <SelectItem key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}</SelectContent>
                  </Select>
                  <Input aria-label="Email" type="email" value={c.email ?? ""} onChange={(e) => editContact(c.id, { email: e.target.value || null })} onBlur={() => saveContact(c)} placeholder="Email" />
                  <Input aria-label="Profile link" value={c.link ?? ""} onChange={(e) => editContact(c.id, { link: e.target.value || null })} onBlur={() => saveContact(c)} placeholder="LinkedIn or profile link" className="sm:col-span-2" />
                </div>
                <div className="flex gap-2">
                  <Textarea aria-label="Contact notes" rows={2} value={c.notes ?? ""} onChange={(e) => editContact(c.id, { notes: e.target.value || null })} onBlur={() => saveContact(c)} placeholder="Notes" />
                  <Button variant="ghost" size="icon" aria-label={`Remove ${c.name}`} onClick={() => removeContact(c.id)}><Trash2 /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
