"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  KeyboardEvent,
} from "react";
import { motion } from "motion/react";
import {
  Send,
  LayoutTemplate,
  Paperclip,
  Image as ImageIcon,
  Video,
  FileText,
  Mic,
  Square,
  X,
  Loader2,
  Sparkles,
  Plus,
  MessageSquareDashed,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GatedButton } from "@/components/ui/gated-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCan } from "@/hooks/use-can";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  uploadAccountMedia,
  deleteAccountMedia,
  MEDIA_MAX_BYTES_BY_KIND,
} from "@/lib/storage/upload-media";
import { ReplyQuote } from "./reply-quote";
import { AiSuggestionGhost } from "./ai-suggestion-ghost";
import { TypingIndicator } from "./typing-indicator";
import { useTranslations } from "next-intl";
import {
  InteractiveBuilder,
  blankButtonsPayload,
} from "@/components/interactive/interactive-builder";
import { validateInteractivePayload } from "@/lib/whatsapp/interactive";
import type { InteractiveMessagePayload, QuickReply } from "@/types";
import { QuickReplyPicker } from "./quick-reply-picker";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { shouldAcceptAiSuggestionShortcut } from "@/lib/inbox/thread-helpers";
import { mergeDraftIntoSingleBubble } from "@/lib/whatsapp/cost-guard";

export type ComposerMediaKind = "image" | "video" | "document" | "audio";
export const CHAT_MEDIA_BUCKET = "chat-media" as const;
export const MEDIA_CAPTION_MAX = 1024;
const MAX_RECORDING_SECONDS = 5 * 60;
const MAX_TEXTAREA_HEIGHT = 144; // ~6 lines at 24px line-height

export interface SendMediaPayload {
  kind: ComposerMediaKind;
  mediaUrl: string;
  path: string;
  caption?: string;
  filename?: string;
  replyToId?: string;
}

interface ReplyDraft {
  id: string;
  authorLabel: string;
  preview: string;
}

const PICKER_ACCEPT: Record<"image" | "video" | "document", string> = {
  image: "image/png,image/jpeg,image/webp",
  video: "video/mp4,video/3gpp",
  document:
    "application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain",
};

interface MediaDraft {
  kind: ComposerMediaKind;
  mediaUrl: string;
  path: string;
  filename: string;
  caption: string;
}

interface MessageComposerProps {
  conversationId: string;
  sessionExpired: boolean;
  isPaidServiceMode?: boolean;
  lastOutboundAt?: string | null;
  lastOutboundText?: string | null;
  onSend: (text: string, replyToId?: string) => void;
  onSendMedia: (payload: SendMediaPayload) => void;
  onSendInteractive: (
    payload: InteractiveMessagePayload,
    replyToId?: string,
  ) => void;
  onOpenTemplates: () => void;
  replyTo?: ReplyDraft | null;
  onClearReply?: () => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const OPUS_ENCODER_PATH = "/opus/encoderWorker.min.js";

export function MessageComposer({
  conversationId,
  sessionExpired,
  isPaidServiceMode = false,
  lastOutboundAt,
  lastOutboundText,
  onSend,
  onSendMedia,
  onSendInteractive,
  onOpenTemplates,
  replyTo,
  onClearReply,
}: MessageComposerProps) {
  const t = useTranslations("Inbox.composer");
  const tThread = useTranslations("Inbox.messageThread");
  const tGate = useTranslations("GatedButton");
  const reducedMotion = useReducedMotion();

  const [text, setText] = useState("");
  const [textareaHeight, setTextareaHeight] = useState(40);
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [acceptedFlash, setAcceptedFlash] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [enterSends, setEnterSends] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(pointer: fine)");
    const apply = () => setEnterSends(mq.matches);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  // Clear pending AI suggestion when switching conversations
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setAiSuggestion(null);
      setAcceptedFlash(false);
    });
    return () => window.cancelAnimationFrame(id);
  }, [conversationId]);

  const [interactiveOpen, setInteractiveOpen] = useState(false);
  const [interactivePayload, setInteractivePayload] =
    useState<InteractiveMessagePayload>(blankButtonsPayload);
  const [savingQuickReply, setSavingQuickReply] = useState(false);
  const [quickReplyOpen, setQuickReplyOpen] = useState(false);

  const [draft, setDraft] = useState<MediaDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<MediaDraft | null>(null);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const removeStaged = useCallback((path: string | undefined) => {
    if (!path) return;
    void deleteAccountMedia(CHAT_MEDIA_BUCKET, path).catch(() => {});
  }, []);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<import("opus-recorder").default | null>(null);
  const cancelledRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const canSend = useCan("send-messages");
  const readOnly = !canSend;
  const inputsDisabled = readOnly || sessionExpired;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      cancelledRef.current = true;
      void recorderRef.current?.stop().catch(() => {});
      removeStaged(draftRef.current?.path);
    };
  }, [clearTimer, removeStaged]);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const prev = el.style.height;
    el.style.height = "auto";
    const measured = Math.max(40, Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT));
    el.style.height = prev;
    setTextareaHeight(measured);
  }, []);

  const insertIntoTextarea = useCallback(
    (value: string, flashHighlight: boolean) => {
      setText(value);
      setAiSuggestion(null);
      if (flashHighlight) {
        setAcceptedFlash(true);
        window.setTimeout(() => setAcceptedFlash(false), 600);
      }
      requestAnimationFrame(() => {
        adjustHeight();
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(value.length, value.length);
        }
      });
    },
    [adjustHeight],
  );

  const handleSend = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || sending || sessionExpired) return;

    setSending(true);
    try {
      onSend(trimmed, replyTo?.id);
      setText("");
      setAiSuggestion(null);
      setTextareaHeight(40);
    } finally {
      setSending(false);
    }
  }, [text, sending, sessionExpired, onSend, replyTo?.id]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (shouldAcceptAiSuggestionShortcut(e, Boolean(aiSuggestion))) {
        e.preventDefault();
        if (aiSuggestion) insertIntoTextarea(aiSuggestion, true);
        return;
      }
      if (e.key === "Enter" && !e.shiftKey && enterSends) {
        e.preventDefault();
        handleSend();
      }
    },
    [aiSuggestion, insertIntoTextarea, handleSend, enterSends],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setText(e.target.value);
      adjustHeight();
    },
    [adjustHeight],
  );

  const handleDraft = useCallback(async () => {
    if (drafting) return;
    setDrafting(true);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: conversationId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === "ai_not_configured") {
          toast.error(t("aiNotConfigured"));
        } else {
          toast.error(data.error ?? t("draftFailed"));
        }
        return;
      }
      const draftText = typeof data.draft === "string" ? data.draft.trim() : "";
      if (!draftText) {
        toast.error(t("draftEmpty"));
        return;
      }
      setAiSuggestion(draftText);
    } catch {
      toast.error(t("aiUnreachable"));
    } finally {
      setDrafting(false);
    }
  }, [drafting, conversationId, t]);

  const openInteractiveBuilder = useCallback(
    (seed?: InteractiveMessagePayload) => {
      setInteractivePayload(seed ?? blankButtonsPayload());
      setInteractiveOpen(true);
    },
    [],
  );

  const sendInteractive = useCallback(() => {
    const result = validateInteractivePayload(interactivePayload);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    onSendInteractive(interactivePayload, replyTo?.id);
    setInteractiveOpen(false);
    onClearReply?.();
  }, [interactivePayload, onSendInteractive, replyTo?.id, onClearReply]);

  const saveAsQuickReply = useCallback(async () => {
    const result = validateInteractivePayload(interactivePayload);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const title = window.prompt(t("quickReplyNamePrompt"))?.trim();
    if (!title) return;
    setSavingQuickReply(true);
    try {
      const res = await fetch("/api/quick-replies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          kind: "interactive",
          interactive_payload: interactivePayload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? t("quickReplySaveError"));
        return;
      }
      toast.success(t("quickReplySaved"));
    } catch {
      toast.error(t("quickReplySaveError"));
    } finally {
      setSavingQuickReply(false);
    }
  }, [interactivePayload, t]);

  const handlePickQuickReply = useCallback(
    (qr: QuickReply) => {
      setQuickReplyOpen(false);
      if (qr.kind === "interactive" && qr.interactive_payload) {
        openInteractiveBuilder(qr.interactive_payload);
        return;
      }
      const body = qr.content_text ?? "";
      setText((prev) =>
        prev && !/\s$/.test(prev) ? `${prev}\n${body}` : `${prev}${body}`,
      );
      requestAnimationFrame(() => {
        adjustHeight();
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(el.value.length, el.value.length);
        }
      });
    },
    [openInteractiveBuilder, adjustHeight],
  );

  const stageUpload = useCallback(
    async (kind: ComposerMediaKind, file: File) => {
      const max = MEDIA_MAX_BYTES_BY_KIND[kind];
      if (file.size > max) {
        toast.error(
          t("fileTooLarge", {
            size: (file.size / 1024 / 1024).toFixed(1),
            kind: t(`mediaKind.${kind}`),
            max: Math.round(max / 1024 / 1024),
          }),
        );
        return;
      }
      setBusy(true);
      try {
        const { mediaUrl, path } = await uploadAccountMedia(
          CHAT_MEDIA_BUCKET,
          file,
        );
        removeStaged(draftRef.current?.path);
        setDraft({ kind, mediaUrl, path, filename: file.name, caption: "" });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("uploadFailed"));
      } finally {
        setBusy(false);
      }
    },
    [removeStaged, t],
  );

  const handlePicked = useCallback(
    (kind: "image" | "video" | "document", file: File | undefined) => {
      if (file) void stageUpload(kind, file);
    },
    [stageUpload],
  );

  const finalizeRecording = useCallback(
    async (bytes: Uint8Array) => {
      const file = new File(
        [bytes as unknown as BlobPart],
        `voice-${Date.now()}.ogg`,
        { type: "audio/ogg" },
      );
      if (file.size === 0) return;
      if (file.size > MEDIA_MAX_BYTES_BY_KIND.audio) {
        toast.error(t("recordingTooLong"));
        return;
      }
      setBusy(true);
      try {
        const { mediaUrl, path } = await uploadAccountMedia(
          CHAT_MEDIA_BUCKET,
          file,
        );
        removeStaged(draftRef.current?.path);
        setDraft({
          kind: "audio",
          mediaUrl,
          path,
          filename: file.name,
          caption: "",
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("uploadFailed"));
      } finally {
        setBusy(false);
      }
    },
    [removeStaged, t],
  );

  const startRecording = useCallback(async () => {
    if (inputsDisabled || busy || recording) return;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof AudioContext === "undefined"
    ) {
      toast.error(t("recordingUnsupported"));
      return;
    }
    try {
      const { default: Recorder } = await import("opus-recorder");
      const recorder = new Recorder({
        encoderPath: OPUS_ENCODER_PATH,
        numberOfChannels: 1,
        encoderApplication: 2048,
        encoderSampleRate: 48000,
        streamPages: false,
      });
      cancelledRef.current = false;
      recorder.ondataavailable = (bytes) => {
        if (cancelledRef.current) return;
        void finalizeRecording(bytes);
      };
      recorderRef.current = recorder;
      await recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(
        () => setRecordSeconds((s) => s + 1),
        1000,
      );
    } catch {
      void recorderRef.current?.stop().catch(() => {});
      recorderRef.current = null;
      toast.error(t("microphoneDenied"));
    }
  }, [inputsDisabled, busy, recording, finalizeRecording, t]);

  const stopRecording = useCallback(() => {
    clearTimer();
    setRecording(false);
    void recorderRef.current?.stop().catch(() => {});
  }, [clearTimer]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    clearTimer();
    setRecording(false);
    void recorderRef.current?.stop().catch(() => {});
  }, [clearTimer]);

  useEffect(() => {
    if (recording && recordSeconds >= MAX_RECORDING_SECONDS) {
      stopRecording();
    }
  }, [recording, recordSeconds, stopRecording]);

  const sendDraft = useCallback(() => {
    if (!draft || busy) return;
    onSendMedia({
      kind: draft.kind,
      mediaUrl: draft.mediaUrl,
      path: draft.path,
      caption:
        draft.kind === "audio" ? undefined : draft.caption.trim() || undefined,
      filename: draft.kind === "document" ? draft.filename : undefined,
      replyToId: replyTo?.id,
    });
    setDraft(null);
    onClearReply?.();
  }, [draft, busy, onSendMedia, replyTo?.id, onClearReply]);

  const discardDraft = useCallback(() => {
    removeStaged(draft?.path);
    setDraft(null);
  }, [draft?.path, removeStaged]);

  const setCaption = useCallback((caption: string) => {
    setDraft((d) => (d ? { ...d, caption } : d));
  }, []);

  const recentOutboundWithin60s =
    Boolean(lastOutboundAt) &&
    Number.isFinite(Date.parse(lastOutboundAt!)) &&
    Date.now() - Date.parse(lastOutboundAt!) <= 60_000;
  const hasFragmentedDraft = text.includes("\n");
  const showCondenserNudge =
    isPaidServiceMode &&
    !sessionExpired &&
    text.trim().length > 0 &&
    (recentOutboundWithin60s || hasFragmentedDraft);

  return (
    <div className="shrink-0 border-t border-border bg-surface p-3 sm:px-4">
      {showCondenserNudge && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/35 bg-warning/10 px-3 py-1.5 text-xs text-foreground">
          <span>Combine into 1 message to save ₹0.115/bubble</span>
          <button
            type="button"
            onClick={() =>
              insertIntoTextarea(
                mergeDraftIntoSingleBubble(
                  recentOutboundWithin60s ? lastOutboundText : null,
                  text,
                ),
                false,
              )
            }
            className="rounded-md bg-warning/20 px-2 py-0.5 text-[11px] font-semibold text-foreground hover:bg-warning/30"
          >
            Merge Draft
          </button>
        </div>
      )}
      {replyTo && (
        <div className="mb-2">
          <ReplyQuote
            authorLabel={replyTo.authorLabel}
            preview={replyTo.preview}
            onDismiss={onClearReply}
          />
        </div>
      )}

      {drafting && (
        <div className="mb-2">
          <TypingIndicator active={drafting} label={tThread("typingLabel")} />
        </div>
      )}

      <AiSuggestionGhost
        key={aiSuggestion ?? "none"}
        draftText={aiSuggestion}
        onAccept={(val) => insertIntoTextarea(val, true)}
        onEdit={(val) => insertIntoTextarea(val, false)}
        onDismiss={() => setAiSuggestion(null)}
      />

      {busy && !draft && (
        <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-surface-muted">
          <div className="skeleton-shimmer h-full w-full" />
        </div>
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept={PICKER_ACCEPT.image}
        className="hidden"
        onChange={(e) => {
          handlePicked("image", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept={PICKER_ACCEPT.video}
        className="hidden"
        onChange={(e) => {
          handlePicked("video", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={documentInputRef}
        type="file"
        accept={PICKER_ACCEPT.document}
        className="hidden"
        onChange={(e) => {
          handlePicked("document", e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {draft ? (
        <MediaDraftPreview
          draft={draft}
          busy={busy}
          readOnly={readOnly}
          onCaptionChange={setCaption}
          onDiscard={discardDraft}
          onSend={sendDraft}
          t={t}
        />
      ) : recording ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-muted px-4 py-2.5">
          <span className="flex size-2.5 shrink-0 animate-pulse rounded-full bg-danger motion-reduce:animate-none" />
          <span className="flex-1 text-sm tabular-nums text-foreground">
            {t("recording", {
              current: formatDuration(recordSeconds),
              max: formatDuration(MAX_RECORDING_SECONDS),
            })}
          </span>
          <button
            type="button"
            onClick={cancelRecording}
            className="min-h-[36px] rounded-sm px-2.5 py-1 text-xs font-medium text-text-secondary hover:bg-surface hover:text-foreground"
          >
            {t("cancel")}
          </button>
          <Button
            size="icon"
            onClick={stopRecording}
            className="size-10 shrink-0 md:size-9"
            aria-label={t("stopAndAttach")}
            title={t("stopAndAttach")}
          >
            <Square className="size-4" strokeWidth={1.5} />
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <div className="order-2 flex basis-full items-center gap-1 sm:order-1 sm:basis-auto">
            <DropdownMenu>
              <DropdownMenuTrigger
                disabled={inputsDisabled || busy}
                aria-label={t("attachMedia")}
                title={
                  readOnly
                    ? t("readOnlyTitle")
                    : inputsDisabled
                      ? undefined
                      : t("attachMedia")
                }
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:size-8"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Paperclip className="size-4" strokeWidth={1.5} />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="border-border bg-popover shadow-soft-2"
              >
                <DropdownMenuItem onClick={() => imageInputRef.current?.click()}>
                  <ImageIcon className="mr-2 size-4" strokeWidth={1.5} />
                  {t("photo")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => videoInputRef.current?.click()}>
                  <Video className="mr-2 size-4" strokeWidth={1.5} />
                  {t("video")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => documentInputRef.current?.click()}
                >
                  <FileText className="mr-2 size-4" strokeWidth={1.5} />
                  {t("document")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void startRecording()}>
                  <Mic className="mr-2 size-4" strokeWidth={1.5} />
                  {t("voiceNote")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                disabled={inputsDisabled}
                aria-label={t("moreActions")}
                title={
                  readOnly
                    ? t("readOnlyTitle")
                    : inputsDisabled
                      ? undefined
                      : t("moreActions")
                }
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:size-8"
              >
                <Plus className="size-4" strokeWidth={1.5} />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="border-border bg-popover shadow-soft-2"
              >
                <DropdownMenuItem onClick={() => openInteractiveBuilder()}>
                  <MessageSquareDashed className="mr-2 size-4" strokeWidth={1.5} />
                  {t("interactiveMessage")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setQuickReplyOpen(true)}>
                  <Zap className="mr-2 size-4" strokeWidth={1.5} />
                  {t("quickReplies")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <GatedButton
              variant="ghost"
              size="icon"
              canAct={!readOnly}
              gateReason={tGate("reasons.sendMessages")}
              aria-label={t("sendTemplate")}
              title={readOnly ? undefined : t("sendTemplate")}
              className="size-11 shrink-0 md:size-8"
              onClick={onOpenTemplates}
            >
              <LayoutTemplate className="size-4" strokeWidth={1.5} />
            </GatedButton>

            <GatedButton
              variant="ghost"
              size="icon"
              canAct={!readOnly}
              gateReason={tGate("reasons.sendMessages")}
              disabled={drafting}
              aria-label={t("draftWithAI")}
              title={readOnly ? undefined : t("draftWithAI")}
              className="size-11 shrink-0 text-primary hover:bg-primary-soft hover:text-primary md:size-8"
              onClick={handleDraft}
            >
              {drafting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" strokeWidth={1.5} />
              )}
            </GatedButton>
          </div>

          <motion.textarea
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            animate={
              reducedMotion
                ? undefined
                : { height: textareaHeight }
            }
            transition={reducedMotion ? { duration: 0 } : SPRING.snappy}
            style={{
              maxHeight: MAX_TEXTAREA_HEIGHT,
              height: reducedMotion ? textareaHeight : undefined,
            }}
            placeholder={
              readOnly
                ? t("readOnlyPlaceholder")
                : sessionExpired
                  ? t("sessionExpiredPlaceholder")
                  : t("typeMessagePlaceholder")
            }
            disabled={sessionExpired || readOnly}
            rows={1}
            title={readOnly ? t("readOnlyTitle") : undefined}
            className={cn(
              "order-1 min-h-10 min-w-0 flex-1 resize-none overflow-y-auto rounded-lg border border-input px-3.5 py-2 text-sm leading-6 text-foreground placeholder:text-text-tertiary transition-[border-color,background-color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35 sm:order-2",
              acceptedFlash ? "bg-primary-soft" : "bg-surface-muted",
              (sessionExpired || readOnly) && "cursor-not-allowed opacity-50",
            )}
          />

          <GatedButton
            size="icon"
            canAct={!readOnly}
            gateReason={tGate("reasons.sendMessages")}
            loading={sending}
            disabled={!text.trim() || sessionExpired || sending}
            onClick={handleSend}
            aria-label={t("send")}
            className="order-1 size-11 shrink-0 sm:order-3 md:size-9"
          >
            <Send className="size-4" strokeWidth={1.5} />
          </GatedButton>
        </div>
      )}

      {!draft && !recording && (
        <p className="mt-1.5 pl-1 text-[11px] text-text-tertiary sm:pl-[8.5rem]">
          {t("draftHint")}
        </p>
      )}

      <Dialog open={interactiveOpen} onOpenChange={setInteractiveOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("interactiveMessage")}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-y-auto">
            <InteractiveBuilder
              value={interactivePayload}
              onChange={setInteractivePayload}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              loading={savingQuickReply}
              disabled={savingQuickReply}
              onClick={saveAsQuickReply}
            >
              <Zap className="mr-1 size-4" strokeWidth={1.5} />
              {t("saveAsQuickReply")}
            </Button>
            <Button onClick={sendInteractive}>
              <Send className="mr-1 size-4" strokeWidth={1.5} />
              {t("send")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <QuickReplyPicker
        open={quickReplyOpen}
        onOpenChange={setQuickReplyOpen}
        onPick={handlePickQuickReply}
      />
    </div>
  );
}

function MediaDraftPreview({
  draft,
  busy,
  readOnly,
  onCaptionChange,
  onDiscard,
  onSend,
  t,
}: {
  draft: MediaDraft;
  busy: boolean;
  readOnly: boolean;
  onCaptionChange: (caption: string) => void;
  onDiscard: () => void;
  onSend: () => void;
  t: ReturnType<typeof useTranslations>;
}) {
  const tGate = useTranslations("GatedButton");
  return (
    <div className="rounded-lg border border-border bg-surface-muted/70 p-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {draft.kind === "image" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={draft.mediaUrl}
              alt={draft.filename}
              className="max-h-40 rounded-lg object-cover"
            />
          )}
          {draft.kind === "video" && (
            <video src={draft.mediaUrl} controls className="max-h-40 rounded-lg" />
          )}
          {draft.kind === "audio" && (
            <audio src={draft.mediaUrl} controls className="w-full" />
          )}
          {draft.kind === "document" && (
            <div className="flex items-center gap-2 text-sm text-foreground">
              <FileText className="size-5 shrink-0 text-text-secondary" strokeWidth={1.5} />
              <span className="truncate">{draft.filename}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onDiscard}
          aria-label={t("removeAttachment")}
          className="inline-flex size-8 items-center justify-center rounded-sm text-text-secondary hover:bg-surface hover:text-foreground"
        >
          <X className="size-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="mt-2.5 flex items-end gap-2">
        {draft.kind !== "audio" && (
          <input
            value={draft.caption}
            maxLength={MEDIA_CAPTION_MAX}
            onChange={(e) => onCaptionChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSend();
              }
            }}
            placeholder={t("addCaption")}
            className="h-9 flex-1 rounded-sm border border-input bg-surface px-3 text-sm text-foreground placeholder:text-text-tertiary outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/35"
          />
        )}
        <GatedButton
          size="icon"
          canAct={!readOnly}
          gateReason={tGate("reasons.sendMessages")}
          disabled={busy}
          loading={busy}
          onClick={onSend}
          aria-label={t("send")}
          className={cn(
            "size-10 shrink-0 md:size-9",
            draft.kind === "audio" && "ml-auto",
          )}
        >
          <Send className="size-4" strokeWidth={1.5} />
        </GatedButton>
      </div>
    </div>
  );
}
