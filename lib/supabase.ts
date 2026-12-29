import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function servidor() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (lista) => {
        // Em páginas (Server Components) não dá para gravar cookie; o proxy já renova a sessão.
        try { lista.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {}
      },
    },
  });
}
