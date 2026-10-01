import { initials } from "@/lib/family";
import type { Person } from "@/lib/types";

const TINTS = [
  "bg-[#dfe9df] text-[#2f5a3e] dark:bg-[#24352a] dark:text-[#a9d4b5]",
  "bg-[#f3e0d5] text-[#8a4529] dark:bg-[#3b2a22] dark:text-[#ecb497]",
  "bg-[#e3e3f1] text-[#45457f] dark:bg-[#2b2b40] dark:text-[#b9b9ea]",
  "bg-[#f1e8cf] text-[#7a5f17] dark:bg-[#3a321c] dark:text-[#e2c97c]",
  "bg-[#dcebee] text-[#2c5d68] dark:bg-[#1f3439] dark:text-[#9fd0db]",
];

function tintFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function Avatar({
  person,
  size = 40,
  className = "",
}: {
  person: Pick<Person, "id" | "full_name" | "photo_url">;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.36) };
  if (person.photo_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- user photos come from Supabase Storage
      <img
        src={person.photo_url}
        alt=""
        style={style}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <span
      style={style}
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-serif font-semibold ${tintFor(person.id)} ${className}`}
    >
      {initials(person.full_name)}
    </span>
  );
}
