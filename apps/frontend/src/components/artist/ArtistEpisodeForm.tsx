"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, Loader2, Save, Trash2, Upload } from "lucide-react";
import type {
  ArtistEpisodePayload,
  ArtistManagedEpisode,
} from "@/lib/artistSeriesApi";

interface ArtistEpisodeFormProps {
  seriesId: string;
  initialEpisode?: ArtistManagedEpisode;
  onSubmit: (payload: ArtistEpisodePayload, images: ArtistEpisodePayload["images"]) => Promise<void>;
  onUploadImage?: (file: File, onProgress?: (progress: number) => void) => Promise<ArtistManagedEpisode>;
}

interface EpisodeFormState {
  episodeNumber: string;
  title: string;
  accessType: "FREE" | "PAID";
  priceFiat: string;
  priceKtn: string;
  imagePrefix: string;
  publishedAt: string;
  imageUrls: string;
}

export default function ArtistEpisodeForm({
  seriesId,
  initialEpisode,
  onSubmit,
  onUploadImage,
}: ArtistEpisodeFormProps) {
  const [form, setForm] = useState<EpisodeFormState>(() => ({
    episodeNumber: String(initialEpisode?.episodeNumber ?? ""),
    title: initialEpisode?.title ?? "",
    accessType: initialEpisode?.accessType ?? "FREE",
    priceFiat: initialEpisode?.priceFiat === null ? "" : String(initialEpisode?.priceFiat ?? ""),
    priceKtn: initialEpisode?.priceKtn === null ? "" : String(initialEpisode?.priceKtn ?? ""),
    imagePrefix: initialEpisode?.imagePrefix ?? "",
    publishedAt: toInputDateTime(initialEpisode?.publishedAt),
    imageUrls: initialEpisode?.images.map(formatImageEntry).join("\n") ?? "",
  }));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const imageEntries = useMemo(() => parseImageEntries(form.imageUrls), [form.imageUrls]);

  const previewUrls = useMemo(
    () => imageEntries.map((image) => image.url).slice(0, 3),
    [imageEntries],
  );

  const setField = <K extends keyof EpisodeFormState>(
    key: K,
    value: EpisodeFormState[K],
  ) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");

    const episodeNumber = Number(form.episodeNumber);
    if (!Number.isInteger(episodeNumber) || episodeNumber < 1) {
      setError("Episode number must be a positive integer.");
      return;
    }

    if (!form.title.trim()) {
      setError("Episode title is required.");
      return;
    }

    const images = parseImageEntries(form.imageUrls).map((image, index) => ({
      url: image.url,
      storageKey: image.storageKey,
      sortOrder: index + 1,
      width: null,
      height: null,
    }));

    setIsSaving(true);
    try {
      await onSubmit(
        {
          episodeNumber,
          title: form.title.trim(),
          accessType: form.accessType,
          priceFiat: numberOrNull(form.priceFiat),
          priceKtn: numberOrNull(form.priceKtn),
          imagePrefix: textOrNull(form.imagePrefix),
          publishedAt: textOrNull(form.publishedAt),
          images,
        },
        images,
      );
      setNotice("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setIsSaving(false);
    }
  };

  const uploadSelectedFile = async () => {
    if (!onUploadImage || !selectedFile) return;
    setError("");
    setNotice("");
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const updated = await onUploadImage(selectedFile, setUploadProgress);
      setForm((current) => ({
        ...current,
        imageUrls: updated.images.map(formatImageEntry).join("\n"),
      }));
      setSelectedFile(null);
      setNotice("Image uploaded and registered.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const setImageEntries = (entries: Array<{ url: string; storageKey: string | null }>) => {
    setField(
      "imageUrls",
      entries
        .map((image) => (image.storageKey ? `${image.url} | ${image.storageKey}` : image.url))
        .join("\n"),
    );
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= imageEntries.length) return;
    const next = [...imageEntries];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    setImageEntries(next);
  };

  const removeImage = (index: number) => {
    setImageEntries(imageEntries.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={`/artist/workbench/series/${seriesId}/episodes`}
          className="inline-flex w-fit items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to episodes
        </Link>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-55"
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isSaving ? "Saving" : "Save"}
        </button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {notice && <Notice tone="success">{notice}</Notice>}

      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Episode number" required>
            <input
              value={form.episodeNumber}
              onChange={(event) => setField("episodeNumber", event.target.value)}
              className={inputClassName}
              inputMode="numeric"
              placeholder="1"
            />
          </Field>
          <Field label="Title" required>
            <input
              value={form.title}
              onChange={(event) => setField("title", event.target.value)}
              className={inputClassName}
              maxLength={160}
            />
          </Field>
          <Field label="Access type">
            <select
              value={form.accessType}
              onChange={(event) => setField("accessType", event.target.value as "FREE" | "PAID")}
              className={inputClassName}
            >
              <option value="FREE">FREE</option>
              <option value="PAID">PAID</option>
            </select>
          </Field>
          <Field label="Published at">
            <input
              type="datetime-local"
              value={form.publishedAt}
              onChange={(event) => setField("publishedAt", event.target.value)}
              className={inputClassName}
            />
          </Field>
          <Field label="Fiat price">
            <input
              value={form.priceFiat}
              onChange={(event) => setField("priceFiat", event.target.value)}
              className={inputClassName}
              inputMode="decimal"
              disabled={form.accessType === "FREE"}
              placeholder="0.99"
            />
          </Field>
          <Field label="KTN price">
            <input
              value={form.priceKtn}
              onChange={(event) => setField("priceKtn", event.target.value)}
              className={inputClassName}
              inputMode="decimal"
              disabled={form.accessType === "FREE"}
              placeholder="8"
            />
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <Field label="Image prefix">
          <input
            value={form.imagePrefix}
            onChange={(event) => setField("imagePrefix", event.target.value)}
            className={inputClassName}
            placeholder="https://picsum.photos/seed/my-episode"
          />
        </Field>

        <div className="mt-4">
          <Field label="Image URLs">
            <textarea
              value={form.imageUrls}
              onChange={(event) => setField("imageUrls", event.target.value)}
              rows={8}
              className={inputClassName}
              placeholder={"https://cdn.example.com/episode-1/page-1.jpg | episodes/series-1/ep-1/page-1.jpg\nhttps://cdn.example.com/episode-1/page-2.jpg | episodes/series-1/ep-1/page-2.jpg"}
            />
          </Field>
          <p className="mt-2 text-xs text-white/40">
            One image per line. Use URL | storageKey to keep the public CDN URL and source object key together.
          </p>
        </div>

        {onUploadImage && (
          <div className="mt-4 rounded-md border border-white/10 bg-background/50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="file"
                accept="image/*"
                onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                className="min-w-0 flex-1 text-sm text-white/60 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-sm file:font-bold file:text-white"
              />
              <button
                type="button"
                onClick={() => void uploadSelectedFile()}
                disabled={!selectedFile || isUploading}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {isUploading ? "Uploading" : "Upload image"}
              </button>
            </div>
            {isUploading && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${Math.max(8, uploadProgress)}%` }}
                />
              </div>
            )}
            <p className="mt-2 text-xs text-white/40">
              Upload uses S3/R2 presigned PUT when object storage is configured. Otherwise it falls back to local /uploads.
            </p>
          </div>
        )}

        {imageEntries.length > 0 && (
          <div className="mt-4 overflow-hidden rounded-md border border-white/10">
            {imageEntries.map((image, index) => (
              <div
                key={`${image.url}-${index}`}
                className="grid gap-3 border-b border-white/5 bg-background/40 p-3 last:border-0 sm:grid-cols-[44px_1fr_auto]"
              >
                <div
                  className="h-14 w-11 rounded-md border border-white/10 bg-cover bg-center"
                  style={{ backgroundImage: `url("${image.url.replace(/"/g, "%22")}")` }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">
                    Page {index + 1}
                  </p>
                  <p className="truncate text-xs text-white/45">{image.url}</p>
                  {image.storageKey && (
                    <p className="truncate text-xs text-white/30">{image.storageKey}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveImage(index, -1)}
                    disabled={index === 0}
                    className={iconButtonClassName}
                    aria-label="Move image up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveImage(index, 1)}
                    disabled={index === imageEntries.length - 1}
                    className={iconButtonClassName}
                    aria-label="Move image down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className={iconButtonClassName}
                    aria-label="Remove image"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {previewUrls.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-3">
            {previewUrls.map((url) => (
              <div
                key={url}
                className="aspect-[3/4] overflow-hidden rounded-md border border-white/10 bg-cover bg-center"
                style={{ backgroundImage: `url("${url.replace(/"/g, "%22")}")` }}
              />
            ))}
          </div>
        )}
      </section>
    </form>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-white/45">
        {label}
        {required && <span className="text-primary"> *</span>}
      </span>
      {children}
    </label>
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return (
    <div
      className={`rounded-lg border p-4 text-sm ${
        tone === "error"
          ? "border-red-400/25 bg-red-500/10 text-red-200"
          : "border-green-400/25 bg-green-500/10 text-green-200"
      }`}
    >
      {children}
    </div>
  );
}

function parseImageEntries(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [url, storageKey] = line.split("|").map((part) => part.trim());
      return {
        url,
        storageKey: storageKey || null,
      };
    });
}

function formatImageEntry(image: ArtistManagedEpisode["images"][number]) {
  return image.storageKey ? `${image.url} | ${image.storageKey}` : image.url;
}

function toInputDateTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 16);
}

function numberOrNull(value: string) {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function textOrNull(value: string) {
  const text = value.trim();
  return text ? text : null;
}

const inputClassName =
  "w-full rounded-md border border-white/10 bg-background px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-primary/60 disabled:cursor-not-allowed disabled:opacity-45";

const iconButtonClassName =
  "inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/10 text-white/60 transition hover:border-primary/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-35";
