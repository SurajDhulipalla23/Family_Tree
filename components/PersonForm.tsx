"use client";

import { useEffect, useRef, useState } from "react";
import { daysInMonth, MONTHS } from "@/lib/family";
import { uploadPhoto } from "@/lib/photo";
import type { Crop } from "@/lib/photoCrop";
import type { PersonInput } from "@/lib/types";
import { Avatar } from "./Avatar";
import { useFamily } from "./FamilyProvider";
import { LocationInput } from "./LocationInput";
import { PhotoCropper } from "./PhotoCropper";

const EMPTY: PersonInput = {
  full_name: "",
  nickname: null,
  headline: null,
  bio: null,
  birth_year: null,
  birth_month: null,
  birth_day: null,
  deceased: false,
  death_year: null,
  location_name: null,
  lat: null,
  lng: null,
  photo_url: null,
};

const BIO_MAX = 500;

function toYear(s: string) {
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

export function PersonForm({
  initial,
  isSelf,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  initial?: Partial<PersonInput>;
  /** Changes the wording from "them" to "you" and hides "passed away". */
  isSelf: boolean;
  submitLabel: string;
  onSubmit: (values: PersonInput) => Promise<void>;
  onCancel?: () => void;
  /** Extra fields rendered above the submit button. */
  children?: React.ReactNode;
}) {
  const { supabase, userId } = useFamily();
  const [values, setValues] = useState<PersonInput>({ ...EMPTY, ...initial });
  // A newly framed photo, waiting to be uploaded when the form is saved.
  const [photoFile, setPhotoFile] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(initial?.photo_url ?? null);
  // The picture just chosen from the device, kept so its framing can be adjusted again.
  const [picked, setPicked] = useState<{ url: string; crop: Crop | null } | null>(null);
  const [framing, setFraming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Local picture addresses hold memory until released.
  const urls = useRef(new Set<string>());
  const localUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  };
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const set = <K extends keyof PersonInput>(key: K, v: PersonInput[K]) =>
    setValues((prev) => ({ ...prev, [key]: v }));
  const text = (s: string) => (s.trim() === "" ? null : s);
  // Changing month or year can make the chosen day impossible (Feb 30); clear it then.
  const setBirth = (month: number | null, year: number | null) =>
    setValues((prev) => ({
      ...prev,
      birth_month: month,
      birth_year: year,
      birth_day: !month || !prev.birth_day || prev.birth_day <= daysInMonth(month, year) ? prev.birth_day : null,
    }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!values.full_name.trim()) {
      setError("Please add a name.");
      return;
    }
    const thisYear = new Date().getFullYear();
    for (const y of [values.birth_year, values.deceased ? values.death_year : null]) {
      if (y !== null && (y < 1500 || y > thisYear)) {
        setError("Years should be four digits, like 1962.");
        return;
      }
    }
    if (values.birth_day && !values.birth_month) {
      setError("Pick the month of the birthday too.");
      return;
    }
    if (values.birth_day && values.birth_month && values.birth_day > daysInMonth(values.birth_month, values.birth_year)) {
      setError(`${MONTHS[values.birth_month - 1]} doesn't have ${values.birth_day} days${values.birth_year ? ` in ${values.birth_year}` : ""}.`);
      return;
    }
    setBusy(true);
    try {
      let photo_url = photoPreview && !photoFile ? values.photo_url : null;
      if (photoFile) photo_url = await uploadPhoto(supabase, userId, photoFile);
      await onSubmit({
        full_name: values.full_name.trim(),
        nickname: values.nickname?.trim() || null,
        headline: values.headline?.trim() || null,
        bio: values.bio?.trim() || null,
        birth_year: values.birth_year,
        birth_month: values.birth_month,
        birth_day: values.birth_month ? values.birth_day : null,
        deceased: !isSelf && values.deceased,
        death_year: !isSelf && values.deceased ? values.death_year : null,
        location_name: values.location_name?.trim() || null,
        lat: values.lat,
        lng: values.lng,
        photo_url,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const you = isSelf ? "you" : "they";

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center gap-4">
        {photoPreview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview or storage URL
          <img src={photoPreview} alt="" className="h-20 w-20 rounded-full object-cover" />
        ) : (
          <Avatar person={{ id: values.full_name || "new", full_name: values.full_name || "?", photo_url: null }} size={80} />
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>
            {photoPreview ? "Change photo" : "Add a photo"}
          </button>
          {photoFile && picked && (
            <button type="button" className="btn-ghost" onClick={() => setFraming(true)}>
              Adjust
            </button>
          )}
          {photoPreview && (
            <button
              type="button"
              className="btn text-ink-3 hover:text-ink"
              onClick={() => {
                setPhotoFile(null);
                setPhotoPreview(null);
                setPicked(null);
                set("photo_url", null);
              }}
            >
              Remove
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              if (!f.type.startsWith("image/")) {
                setError("Please choose an image file.");
                return;
              }
              // Nothing changes until the photo has been framed and "Use photo" pressed.
              setPicked({ url: localUrl(f), crop: null });
              setFraming(true);
            }}
          />
        </div>
      </div>
      {framing && picked && (
        <PhotoCropper
          src={picked.url}
          initialCrop={picked.crop}
          onCancel={() => setFraming(false)}
          onDone={(photo, crop) => {
            setPhotoFile(photo);
            setPhotoPreview(localUrl(photo));
            setPicked({ url: picked.url, crop });
            setFraming(false);
          }}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div>
          <label className="label" htmlFor="pf-name">
            Full name
          </label>
          <input
            id="pf-name"
            className="field"
            required
            maxLength={80}
            value={values.full_name}
            onChange={(e) => set("full_name", e.target.value)}
            placeholder={isSelf ? "Your name" : "Their name"}
          />
        </div>
        <div>
          <label className="label" htmlFor="pf-nick">
            Nickname
          </label>
          <input
            id="pf-nick"
            className="field"
            maxLength={40}
            value={values.nickname ?? ""}
            onChange={(e) => set("nickname", text(e.target.value))}
          />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="pf-headline">
          {isSelf ? "What do you do?" : "What do/did they do?"}
        </label>
        <input
          id="pf-headline"
          className="field"
          maxLength={80}
          value={values.headline ?? ""}
          onChange={(e) => set("headline", text(e.target.value))}
          placeholder="e.g. ICU nurse, retired teacher, 2nd-year student"
        />
      </div>

      <div>
        <span className="label">{values.deceased ? "Where did they live?" : `Where do ${you} live?`}</span>
        <LocationInput
          value={{ location_name: values.location_name, lat: values.lat, lng: values.lng }}
          onChange={(v) => setValues((prev) => ({ ...prev, ...v }))}
        />
      </div>

      <div>
        <label className="label" htmlFor="pf-bio">
          A few words about {isSelf ? "you" : "them"}
        </label>
        <textarea
          id="pf-bio"
          className="field min-h-24 resize-y"
          maxLength={BIO_MAX}
          value={values.bio ?? ""}
          onChange={(e) => set("bio", text(e.target.value))}
          placeholder={`Family, hobbies, what ${you}'re up to, the thing everyone knows ${isSelf ? "you" : "them"} for…`}
        />
        <p className="mt-1 text-right text-xs text-ink-3">
          {(values.bio ?? "").length}/{BIO_MAX}
        </p>
      </div>

      <fieldset>
        <legend className="label">
          Birthday <span className="font-normal text-ink-3">(fill in whatever you know)</span>
        </legend>
        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
          <select
            aria-label="Birth month"
            className="field"
            value={values.birth_month ?? ""}
            onChange={(e) => setBirth(e.target.value ? Number(e.target.value) : null, values.birth_year)}
          >
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Birth day"
            className="field"
            value={values.birth_day ?? ""}
            onChange={(e) => set("birth_day", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Day</option>
            {Array.from({ length: values.birth_month ? daysInMonth(values.birth_month, values.birth_year) : 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          <input
            aria-label="Birth year"
            className="field"
            inputMode="numeric"
            pattern="[0-9]{4}"
            maxLength={4}
            placeholder="Year"
            value={values.birth_year ?? ""}
            onChange={(e) => setBirth(values.birth_month, toYear(e.target.value))}
          />
        </div>
      </fieldset>

      {!isSelf && (
        <div className="rounded-xl border border-line px-3 py-3">
          <label className="flex items-center gap-2 text-sm font-medium text-ink-2">
            <input
              type="checkbox"
              checked={values.deceased}
              onChange={(e) => set("deceased", e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            They have passed away
          </label>
          {values.deceased && (
            <input
              aria-label="Year they passed away"
              className="field mt-3"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              placeholder="Year they passed (optional)"
              value={values.death_year ?? ""}
              onChange={(e) => set("death_year", toYear(e.target.value))}
            />
          )}
        </div>
      )}

      {children}

      {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="flex justify-end gap-2 pt-1">
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
