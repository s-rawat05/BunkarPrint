"use client";

import { ImageUp, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type DragEvent } from "react";

import { cn } from "@/lib/utils";

export interface Picked {
  file: File;
  url: string;
}

const ACCEPT = "image/*,.heic,.heif";

function isImage(f: File): boolean {
  return f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);
}

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Click-or-drop photo picker with a preview. The object URL lives with the picked file. */
export function FileDrop({
  id,
  label,
  hint,
  value,
  onChange,
  disabled = false,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  value: Picked | null;
  onChange: (p: Picked | null) => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("lab.drop");
  const [dragging, setDragging] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const current = useRef<Picked | null>(value);

  useEffect(() => {
    current.current = value;
  }, [value]);

  // Free the last preview when the picker goes away.
  useEffect(
    () => () => {
      if (current.current) URL.revokeObjectURL(current.current.url);
    },
    [],
  );

  function pick(file: File | undefined | null) {
    if (!file) return;
    if (!isImage(file)) {
      setRejected(true);
      return;
    }
    setRejected(false);
    if (value) URL.revokeObjectURL(value.url);
    onChange({ file, url: URL.createObjectURL(file) });
  }

  function clear() {
    if (value) URL.revokeObjectURL(value.url);
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    pick(e.dataTransfer.files?.[0]);
  }

  const noPreview = value !== null && failedUrl === value.url;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span id={`${id}-label`} className="text-sm font-semibold">
          {label}
        </span>
        {hint && <span className="truncate text-xs text-muted-foreground">{hint}</span>}
      </div>
      <div className="relative">
        <label
          htmlFor={id}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "group relative flex h-52 cursor-pointer sm:h-64 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed text-center transition",
            "border-foreground/15 bg-white/40 hover:border-leaf/60 hover:bg-white/60 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]",
            "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring",
            dragging && "border-leaf bg-leaf/10",
            value && "border-solid border-foreground/10",
            disabled && "pointer-events-none opacity-60",
          )}
        >
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            disabled={disabled}
            aria-describedby={`${id}-label`}
            onChange={(e) => pick(e.target.files?.[0])}
          />
          {value && !noPreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
            <img
              src={value.url}
              alt={t("previewAlt", { name: value.file.name })}
              className="absolute inset-0 size-full object-cover"
              onError={() => setFailedUrl(value.url)}
            />
          ) : value ? (
            <span className="px-6 text-sm text-muted-foreground">{t("noPreview")}</span>
          ) : (
            <>
              <span className="grid size-12 place-items-center rounded-full bg-leaf/15 text-leaf-deep dark:text-lime">
                <ImageUp className="size-6" aria-hidden />
              </span>
              <span className="text-sm font-semibold">{t("choose")}</span>
              <span className="text-xs text-muted-foreground">
                {t("or")} · {t("formats")}
              </span>
            </>
          )}
          {value && (
            <span className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-xl bg-black/55 px-3 py-2 text-left text-xs text-white backdrop-blur">
              <span className="min-w-0 flex-1 truncate">{value.file.name}</span>
              <span className="shrink-0 opacity-80">{sizeLabel(value.file.size)}</span>
              <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 font-medium">{t("replace")}</span>
            </span>
          )}
        </label>
        {value && !disabled && (
          <button
            type="button"
            onClick={clear}
            aria-label={t("remove", { name: value.file.name })}
            className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition hover:bg-black/70"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {rejected && (
        <p role="alert" className="text-xs text-[#a3242a] dark:text-[#ff9a9d]">
          {t("notImage")}
        </p>
      )}
    </div>
  );
}
