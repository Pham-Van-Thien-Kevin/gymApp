"use client";
// Client Component: "Exporteren naar Excel" voor de trainer. Bij één cliënt is het
// meteen een downloadlink, bij meer cliënten klapt een lijst open.
import { DownloadIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const exportHref = (client: string) => `/trainer/clients/${client}/export`;

export function ExportMenu({ clients }: { clients: { id: string; name: string }[] }) {
  const label = (
    <>
      <DownloadIcon aria-hidden="true" />
      Exporteren naar Excel
    </>
  );
  if (clients.length === 1) {
    return (
      // Gewone <a>: een bestand, geen pagina.
      <a href={exportHref(clients[0].id)} download className={buttonVariants()}>
        {label}
      </a>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants()}>{label}</DropdownMenuTrigger>
      <DropdownMenuContent>
        {clients.map((client) => (
          <DropdownMenuItem key={client.id} className="min-h-11 text-base" render={<a href={exportHref(client.id)} download />}>
            {client.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
