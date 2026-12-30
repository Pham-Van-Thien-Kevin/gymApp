// De profielpagina heet nu Instellingen. Oude links en bladwijzers blijven werken.
import { redirect } from "next/navigation";

export default function ProfilePage() {
  redirect("/app/instellingen");
}
