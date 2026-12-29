import { createBrowserClient } from "@supabase/ssr";

/** Envia o arquivo direto do navegador; devolve a mensagem de erro, se houver. */
export async function enviarComprovante(cliente: string, arquivo: File) {
  if (arquivo.size > 10 * 1024 * 1024) return "O arquivo passa de 10 MB.";
  const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const caminho = `${cliente}/${crypto.randomUUID()}.${arquivo.name.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
  const envio = await sb.storage.from("comprovantes").upload(caminho, arquivo);
  const erro = envio.error ?? (await sb.from("anexos").insert({ cliente_id: cliente, nome: arquivo.name, caminho })).error;
  return erro ? "Não foi possível enviar. Use PDF ou imagem de até 10 MB." : null;
}
