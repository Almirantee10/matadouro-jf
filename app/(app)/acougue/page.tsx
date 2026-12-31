import { EmBreve } from "@/components/EmBreve";
import { exigir } from "@/lib/auth";

export default async function Pagina() {
  await exigir();
  return <EmBreve titulo="Açougue JF" />;
}
