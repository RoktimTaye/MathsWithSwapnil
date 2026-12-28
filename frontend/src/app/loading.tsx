import { LoaderThree } from "@/components/ui/loader";

export default function Loading() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-paper)]">
      <LoaderThree className="h-16 w-16" />
    </div>
  );
}
