import { initials } from "@/lib/family";
import type { Person } from "@/lib/types";

const TINTS = [
  "bg-[#d7e9df] text-[#14533a] dark:bg-[#173a2a] dark:text-[#8fd6b0]",
  "bg-[#e4ead2] text-[#525e1c] dark:bg-[#2b321a] dark:text-[#c6d285]",
  "bg-[#d4e9e9] text-[#1b585d] dark:bg-[#15363a] dark:text-[#8fd0d6]",
  "bg-[#f3e9cf] text-[#775710] dark:bg-[#3a2f14] dark:text-[#e3c77a]",
  "bg-[#dde6ee] text-[#33506d] dark:bg-[#1f2c3b] dark:text-[#a5c0de]",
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
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-display ${tintFor(person.id)} ${className}`}
    >
      {initials(person.full_name)}
    </span>
  );
}
