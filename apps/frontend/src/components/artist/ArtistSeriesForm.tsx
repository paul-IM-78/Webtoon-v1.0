"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import type {
  ArtistManagedSeries,
  ArtistSeriesLanguage,
  ArtistSeriesPayload,
  ArtistSeriesUpdateDay,
} from "@/lib/artistSeriesApi";

const languageOptions: ArtistSeriesLanguage[] = ["KO", "EN", "PT", "JA"];
const updateDayOptions: ArtistSeriesUpdateDay[] = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
  "IRREGULAR",
];

interface ArtistSeriesFormProps {
  initialSeries?: ArtistManagedSeries;
  artistGroups?: Array<{ id: string; name: string }>;
  mode: "create" | "edit";
  onSubmit: (payload: ArtistSeriesPayload) => Promise<void>;
}

interface FormState {
  title: string;
  slug: string;
  artistGroupId: string;
  shortDescription: string;
  description: string;
  coverImageUrl: string;
  bannerImageUrl: string;
  originalLang: ArtistSeriesLanguage;
  updateDay: "" | ArtistSeriesUpdateDay;
  ageRating: string;
  isWaitFree: boolean;
  genres: string;
  seoTitle: string;
  seoDescription: string;
}

export default function ArtistSeriesForm({
  initialSeries,
  artistGroups = [],
  mode,
  onSubmit,
}: ArtistSeriesFormProps) {
  const { t } = useI18n();
  const [form, setForm] = useState<FormState>(() => ({
    title: initialSeries?.title ?? "",
    slug: initialSeries?.slug ?? "",
    artistGroupId:
      initialSeries?.artistGroup.id ?? artistGroups[0]?.id ?? "",
    shortDescription: initialSeries?.shortDescription ?? "",
    description: initialSeries?.description ?? "",
    coverImageUrl: initialSeries?.coverImageUrl ?? "",
    bannerImageUrl: initialSeries?.bannerImageUrl ?? "",
    originalLang: initialSeries?.originalLang ?? "KO",
    updateDay: initialSeries?.updateDay ?? "",
    ageRating: initialSeries?.ageRating ?? "",
    isWaitFree: initialSeries?.isWaitFree ?? false,
    genres: initialSeries?.genres.join(", ") ?? "",
    seoTitle: initialSeries?.seoTitle ?? "",
    seoDescription: initialSeries?.seoDescription ?? "",
  }));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const coverPreview = useMemo(
    () => (isValidUrl(form.coverImageUrl) ? form.coverImageUrl : null),
    [form.coverImageUrl],
  );
  const bannerPreview = useMemo(
    () => (isValidUrl(form.bannerImageUrl) ? form.bannerImageUrl : null),
    [form.bannerImageUrl],
  );

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const validationError = validateForm(form, t);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit(toPayload(form, mode));
      setNotice(t("artist.series.saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("artist.series.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/artist/workbench/series"
          className="inline-flex w-fit items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold text-white/70 transition hover:border-primary/40 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("artist.series.backToList")}
        </Link>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-55"
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isSaving ? t("artist.series.saving") : t("artist.series.save")}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-400/25 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-green-400/25 bg-green-500/10 p-4 text-sm text-green-200">
          {notice}
        </div>
      )}

      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label={t("artist.series.title")} required>
            <input
              value={form.title}
              onChange={(event) => setField("title", event.target.value)}
              maxLength={120}
              className={inputClassName}
              placeholder={t("artist.series.titlePlaceholder")}
            />
          </Field>

          <Field label={t("artist.series.slug")}>
            <input
              value={form.slug}
              onChange={(event) => setField("slug", event.target.value)}
              maxLength={80}
              className={inputClassName}
              placeholder={t("artist.series.slugPlaceholder")}
            />
          </Field>

          {mode === "create" && artistGroups.length > 1 && (
            <Field label={t("artist.series.artistGroup")}>
              <select
                value={form.artistGroupId}
                onChange={(event) => setField("artistGroupId", event.target.value)}
                className={inputClassName}
              >
                {artistGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field label={t("artist.series.originalLang")} required>
            <select
              value={form.originalLang}
              onChange={(event) =>
                setField("originalLang", event.target.value as ArtistSeriesLanguage)
              }
              className={inputClassName}
            >
              {languageOptions.map((language) => (
                <option key={language} value={language}>
                  {language}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t("artist.series.updateDay")}>
            <select
              value={form.updateDay}
              onChange={(event) =>
                setField("updateDay", event.target.value as FormState["updateDay"])
              }
              className={inputClassName}
            >
              <option value="">{t("artist.series.updateDayNone")}</option>
              {updateDayOptions.map((day) => (
                <option key={day} value={day}>
                  {t(`artist.series.day.${day}`)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t("artist.series.ageRating")}>
            <input
              value={form.ageRating}
              onChange={(event) => setField("ageRating", event.target.value)}
              maxLength={20}
              className={inputClassName}
              placeholder="ALL, 12+, 15+"
            />
          </Field>

          <Field label={t("artist.series.genres")}>
            <input
              value={form.genres}
              onChange={(event) => setField("genres", event.target.value)}
              className={inputClassName}
              placeholder="romance, fantasy"
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Field label={t("artist.series.shortDescription")}>
            <textarea
              value={form.shortDescription}
              onChange={(event) => setField("shortDescription", event.target.value)}
              maxLength={240}
              rows={3}
              className={inputClassName}
            />
          </Field>
          <Field label={t("artist.series.description")}>
            <textarea
              value={form.description}
              onChange={(event) => setField("description", event.target.value)}
              maxLength={5000}
              rows={6}
              className={inputClassName}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label={t("artist.series.coverImageUrl")}>
            <input
              value={form.coverImageUrl}
              onChange={(event) => setField("coverImageUrl", event.target.value)}
              className={inputClassName}
              placeholder="https://..."
            />
            {coverPreview && <ImagePreview src={coverPreview} />}
          </Field>
          <Field label={t("artist.series.bannerImageUrl")}>
            <input
              value={form.bannerImageUrl}
              onChange={(event) => setField("bannerImageUrl", event.target.value)}
              className={inputClassName}
              placeholder="https://..."
            />
            {bannerPreview && <ImagePreview src={bannerPreview} wide />}
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label={t("artist.series.seoTitle")}>
            <input
              value={form.seoTitle}
              onChange={(event) => setField("seoTitle", event.target.value)}
              maxLength={120}
              className={inputClassName}
            />
          </Field>
          <Field label={t("artist.series.seoDescription")}>
            <textarea
              value={form.seoDescription}
              onChange={(event) => setField("seoDescription", event.target.value)}
              maxLength={200}
              rows={3}
              className={inputClassName}
            />
          </Field>
        </div>

        <label className="mt-5 flex items-center gap-3 rounded-md border border-white/10 bg-white/[0.03] p-3 text-sm font-bold text-white/75">
          <input
            type="checkbox"
            checked={form.isWaitFree}
            onChange={(event) => setField("isWaitFree", event.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          {t("artist.series.isWaitFree")}
        </label>

        <p className="mt-4 text-xs leading-5 text-white/40">
          {t("artist.series.adminOnlyNote")}
        </p>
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

function ImagePreview({ src, wide = false }: { src: string; wide?: boolean }) {
  return (
    <div
      className={`relative mt-3 overflow-hidden rounded-md border border-white/10 bg-black/20 ${
        wide ? "aspect-[16/6]" : "aspect-[3/4] max-w-40"
      }`}
    >
      <div
        aria-hidden="true"
        className="h-full w-full bg-cover bg-center"
        style={{ backgroundImage: `url("${src.replace(/"/g, "%22")}")` }}
      />
    </div>
  );
}

function validateForm(form: FormState, t: (key: string) => string) {
  if (!form.title.trim()) return t("artist.series.titleRequired");
  if (!form.originalLang) return t("artist.series.originalLangRequired");
  if (form.coverImageUrl.trim() && !isValidUrl(form.coverImageUrl)) {
    return t("artist.series.invalidUrl");
  }
  if (form.bannerImageUrl.trim() && !isValidUrl(form.bannerImageUrl)) {
    return t("artist.series.invalidUrl");
  }
  return null;
}

function toPayload(form: FormState, mode: "create" | "edit"): ArtistSeriesPayload {
  return {
    title: form.title.trim(),
    ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
    ...(mode === "create" && form.artistGroupId
      ? { artistGroupId: form.artistGroupId }
      : {}),
    shortDescription: nullableText(form.shortDescription),
    description: nullableText(form.description),
    coverImageUrl: nullableText(form.coverImageUrl),
    bannerImageUrl: nullableText(form.bannerImageUrl),
    originalLang: form.originalLang,
    updateDay: form.updateDay || null,
    ageRating: nullableText(form.ageRating),
    isWaitFree: form.isWaitFree,
    genres: form.genres
      .split(",")
      .map((genre) => genre.trim())
      .filter(Boolean)
      .slice(0, 10),
    seoTitle: nullableText(form.seoTitle),
    seoDescription: nullableText(form.seoDescription),
  };
}

function nullableText(value: string) {
  const text = value.trim();
  return text ? text : null;
}

function isValidUrl(value: string) {
  if (!value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const inputClassName =
  "w-full rounded-md border border-white/10 bg-background px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-primary/60";
