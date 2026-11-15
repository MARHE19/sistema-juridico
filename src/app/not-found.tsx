import { FileQuestion } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function NoEncontrado() {
  return (
    <main className="grid min-h-svh place-items-center px-4">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <FileQuestion className="size-7" aria-hidden />
        </div>
        <h1 className="font-heading text-2xl font-bold">Página no encontrada</h1>
        <p className="text-sm text-muted-foreground">La dirección no existe o el registro fue eliminado.</p>
        <Link href="/dashboard" className={buttonVariants()}>
          Ir al dashboard
        </Link>
      </div>
    </main>
  );
}
