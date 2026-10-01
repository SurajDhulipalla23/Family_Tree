import { Suspense } from "react";
import { MapLoader } from "./MapLoader";

export const metadata = { title: "Map · Family Tree" };

export default function MapPage() {
  return (
    <Suspense>
      <MapLoader />
    </Suspense>
  );
}
