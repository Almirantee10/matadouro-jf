"use client";
import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";

/** Campo de senha com o olho para mostrar ou esconder o que foi digitado. */
export function CampoSenha(props: InputHTMLAttributes<HTMLInputElement>) {
  const [ver, setVer] = useState(false);
  return (
    <span className="senha">
      <input {...props} type={ver ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" aria-pressed={ver} aria-label={ver ? "Esconder senha" : "Mostrar senha"} onClick={() => setVer(!ver)}>{ver ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}</button>
    </span>
  );
}
