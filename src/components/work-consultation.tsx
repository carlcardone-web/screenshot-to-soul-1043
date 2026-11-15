import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BriefcaseBusiness, Mic, MicOff, RotateCcw, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import {
  loadConsultation,
  restartConsultation,
  approveConsultation,
  dismissConsultation,
} from "@/lib/ai.functions";
import {
  consultationMessageSchema,
  consultationProposalSchema,
  openingMessage,
  type ConsultationMessage,
  type ConsultationProposal,
} from "@/lib/consultation";
import { useDictation } from "@/hooks/use-dictation";
import { CareerEntryForm } from "@/components/career-entry-form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";

const eventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("user"), message: consultationMessageSchema }),
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("done"),
    messages: z.array(consultationMessageSchema),
    proposals: z.array(consultationProposalSchema),
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export function WorkConsultation({ onSaved }: { onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <BriefcaseBusiness /> Work consultation
      </Button>
      <SheetContent
        aria-describedby={undefined}
        className="!fixed flex h-dvh w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl shadow-none"
      >
        <div className="flex shrink-0 items-center gap-3 border-b px-6 py-5 pr-12">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-soft text-primary font-medium"
            aria-hidden
          >
            W
          </span>
          <div>
            <SheetTitle className="font-medium">Work consultation</SheetTitle>
            <p className="text-sm text-muted-foreground">Your career, in your own words</p>
          </div>
        </div>
        {open && <ConsultationChat onSaved={onSaved} />}
      </SheetContent>
    </Sheet>
  );
}

function ConsultationChat({ onSaved }: { onSaved: () => void }) {
  const load = useServerFn(loadConsultation);
  const restart = useServerFn(restartConsultation);
  const approve = useServerFn(approveConsultation);
  const dismiss = useServerFn(dismissConsultation);
  const [messages, setMessages] = useState<ConsultationMessage[]>([]);
  const [proposals, setProposals] = useState<ConsultationProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [text, setText] = useState("");
  const [partial, setPartial] = useState("");
  const [status, setStatus] = useState<"ready" | "submitted" | "streaming" | "error">("ready");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const mounted = useRef(true);
  const generating = status === "submitted" || status === "streaming";
  const dictation = useDictation(
    useCallback((words: string) => setText((t) => [t, words].filter(Boolean).join(" ")), []),
  );
  const focus = () => requestAnimationFrame(() => input.current?.focus());
  useEffect(() => {
    mounted.current = true;
    load()
      .then((saved) => {
        if (mounted.current) {
          setMessages(saved.messages);
          setProposals(saved.proposals);
        }
      })
      .catch(() => {
        if (mounted.current) setLoadError(true);
      })
      .finally(() => {
        if (mounted.current) {
          setLoading(false);
          requestAnimationFrame(() => input.current?.focus());
        }
      });
    return () => {
      mounted.current = false;
      abort.current?.abort();
    };
  }, [load]);

  const send = async () => {
    if (
      !text.trim() ||
      generating ||
      loading ||
      loadError ||
      busy ||
      editing !== null ||
      confirmRestart
    )
      return;
    const answer = text.trim();
    dictation.stop();
    const prior = messages;
    setMessages([
      ...prior,
      { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: answer }] },
    ]);
    setText("");
    setPartial("");
    setError("");
    setStatus("submitted");
    focus();
    const controller = new AbortController();
    abort.current = controller;
    let acknowledged = false;
    let finished = false;
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Sign in to continue your consultation.");
      const response = await fetch("/api/consultation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.session.access_token}`,
        },
        body: JSON.stringify({ text: answer }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await response.text());
      if (!response.body) throw new Error("Couldn't open the consultation.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = eventSchema.parse(JSON.parse(line));
          if (!mounted.current) return;
          if (event.type === "user") {
            acknowledged = true;
            setMessages([...prior, event.message]);
          } else if (event.type === "text") {
            setPartial(event.text);
            setStatus("streaming");
          } else if (event.type === "done") {
            finished = true;
            setMessages(event.messages);
            setProposals(event.proposals);
            setPartial("");
          } else throw new Error(event.message);
        }
      }
      if (!finished) throw new Error("The reply was interrupted. Your saved conversation is safe.");
      setStatus("ready");
    } catch (e) {
      if (!mounted.current) return;
      if (!acknowledged) {
        setMessages(prior);
        setText(answer);
      }
      setError(
        controller.signal.aborted
          ? "Stopped. No career entries were changed."
          : e instanceof Error
            ? e.message
            : "Couldn't finish the consultation.",
      );
      setStatus("error");
    } finally {
      if (mounted.current) focus();
    }
  };

  return (
    <>
      <div className="flex shrink-0 justify-end px-5 py-2">
        <Button
          size="sm"
          variant="ghost"
          disabled={generating || busy || loading || loadError}
          onClick={() => setConfirmRestart(true)}
        >
          <RotateCcw /> Restart consultation
        </Button>
      </div>
      {confirmRestart && (
        <div className="mx-5 mb-3 space-y-3 rounded-lg border p-4">
          <p className="text-sm">
            Clear this conversation and unsaved suggestions? Your saved career entries stay
            unchanged.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmRestart(false);
                focus();
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await restart();
                  setMessages([]);
                  setProposals([]);
                  setPartial("");
                  setError("");
                  setStatus("ready");
                  setConfirmRestart(false);
                  setEditing(null);
                  focus();
                } catch {
                  toast.error("Couldn't restart your consultation.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Restart
            </Button>
          </div>
        </div>
      )}
      <Conversation className="min-h-0">
        <ConversationContent className="gap-6 px-5 py-4 sm:px-7">
          {loading ? (
            <Loader2 className="animate-spin text-primary" aria-label="Loading consultation" />
          ) : loadError ? (
            <p role="alert">Couldn't load your consultation. Close and reopen it to try again.</p>
          ) : (
            <>
              {(messages.length ? messages : [openingMessage]).map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent className="text-base leading-relaxed break-words group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                    {m.parts.map((part, i) => (
                      <MessageResponse key={i}>{part.text}</MessageResponse>
                    ))}
                  </MessageContent>
                </Message>
              ))}
              {partial && (
                <Message from="assistant">
                  <MessageContent className="text-base leading-relaxed">
                    <MessageResponse>{partial}</MessageResponse>
                  </MessageContent>
                </Message>
              )}
              {generating && !partial && (
                <Shimmer className="motion-reduce:animate-none">Thinking…</Shimmer>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {proposals.length > 0 && (
                <section aria-label="Career suggestions" className="space-y-4">
                  <h3 className="font-medium">
                    Ready for your review{" "}
                    <span className="text-muted-foreground">({proposals.length})</span>
                  </h3>
                  {proposals.map((p) => (
                    <div key={p.id}>
                      {editing === p.id ? (
                        <>
                          <blockquote className="mb-3 text-sm text-muted-foreground">
                            “{p.evidence}”
                          </blockquote>
                          <CareerEntryForm
                            initial={p.entry}
                            saveLabel={p.target_entry_id ? "Update career entry" : "Add to career entries"}
                            onCancel={() => setEditing(null)}
                            onSave={async (entry) => {
                              setBusy(true);
                              try {
                                await approve({
                                  data: { id: p.id, entry: { ...p.entry, ...entry }, target_entry_id: p.target_entry_id },
                                });
                                setProposals((all) => all.filter((item) => item.id !== p.id));
                                setEditing(null);
                                onSaved();
                                toast.success(p.target_entry_id ? "Career entry updated." : "Added to your career entries.");
                                focus();
                              } catch (e) {
                                toast.error(
                                  e instanceof Error ? e.message : "Couldn't save this suggestion.",
                                );
                              } finally {
                                setBusy(false);
                              }
                            }}
                          />
                        </>
                      ) : (
                        <div className="space-y-3 rounded-xl border p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs capitalize text-muted-foreground">
                                {p.target_entry_id ? `Update to existing ${p.entry.type}` : p.entry.type}
                              </p>
                              <h4 className="break-words font-medium">{p.entry.title}</h4>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Dismiss ${p.entry.title}`}
                              disabled={generating || busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  const result = await dismiss({ data: { id: p.id } });
                                  setProposals(result.proposals);
                                } catch {
                                  toast.error("Couldn't dismiss this suggestion.");
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              <X />
                            </Button>
                          </div>
                          <blockquote className="break-words text-sm text-muted-foreground">
                            “{p.evidence}”
                          </blockquote>
                          <div className="flex flex-wrap gap-2">
                            {p.target_entry_id && (
                              <Button
                                size="sm"
                                disabled={generating || busy}
                                onClick={async () => {
                                  setBusy(true);
                                  try {
                                    await approve({ data: { id: p.id, entry: p.entry, target_entry_id: p.target_entry_id } });
                                    setProposals((all) => all.filter((item) => item.id !== p.id));
                                    onSaved();
                                    toast.success("Career entry updated.");
                                  } catch (e) {
                                    toast.error(e instanceof Error ? e.message : "Couldn't apply this change.");
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                              >
                                Yes, apply change
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={generating || busy}
                              onClick={() => setEditing(p.id)}
                            >
                              {p.target_entry_id ? "Edit it myself" : "Review suggestion"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      <div className="shrink-0 border-t bg-background p-4 sm:p-5">
        <PromptInput onSubmit={send} className={generating ? "beam-active" : ""}>
          <PromptInputTextarea
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tell me about your work…"
            maxLength={12000}
            disabled={loading || loadError}
            className="min-h-24 text-base"
          />
          <PromptInputFooter className="justify-between">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={dictation.listening ? "Stop dictation" : "Start dictation"}
              title={
                dictation.supported
                  ? "Dictate your answer"
                  : "Dictation isn't supported in this browser"
              }
              disabled={!dictation.supported || generating || loading}
              onClick={dictation.toggle}
            >
              {dictation.listening ? <MicOff className="text-destructive" /> : <Mic />}
            </Button>
            {dictation.listening && (
              <span className="text-sm text-muted-foreground">Listening…</span>
            )}
            <PromptInputSubmit
              status={status}
              onStop={() => abort.current?.abort()}
              disabled={
                !generating && (!text.trim() || loading || loadError || busy || editing !== null)
              }
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </>
  );
}
