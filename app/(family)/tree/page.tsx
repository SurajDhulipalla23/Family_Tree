import { Suspense } from "react";
import { TreeView } from "./TreeView";

export const metadata = { title: "Tree · Family Tree" };

export default function TreePage() {
  return (
    <Suspense>
      <TreeView />
    </Suspense>
  );
}
