export type Person = {
  id: string;
  owner_id: string | null;
  created_by: string | null;
  full_name: string;
  nickname: string | null;
  headline: string | null;
  bio: string | null;
  birth_year: number | null;
  birth_month: number | null;
  birth_day: number | null;
  deceased: boolean;
  death_year: number | null;
  location_name: string | null;
  lat: number | null;
  lng: number | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
};

export type PersonInput = Pick<
  Person,
  | "full_name"
  | "nickname"
  | "headline"
  | "bio"
  | "birth_year"
  | "birth_month"
  | "birth_day"
  | "deceased"
  | "death_year"
  | "location_name"
  | "lat"
  | "lng"
  | "photo_url"
>;

export type Relationship = {
  id: string;
  kind: "parent" | "partner";
  /** For "parent": the parent. For "partner": either partner. */
  person_a: string;
  /** For "parent": the child. For "partner": the other partner. */
  person_b: string;
  created_by: string | null;
  created_at: string;
};

export type FamilyInfo = {
  name: string;
  join_code: string;
  /** False while an admin has paused the invite link. */
  joining_open: boolean;
};

export type RelationChoice = "parent" | "child" | "partner" | "sibling";
