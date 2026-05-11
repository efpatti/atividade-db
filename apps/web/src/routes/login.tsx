import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";

export function Login() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  async function sendOtp(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { data, error: apiErr } = await api.auth["send-otp"].post({ email });
    setLoading(false);
    if (apiErr) {
      setError("Não foi possível enviar o código.");
      return;
    }
    if (data?.ok) {
      setStep("code");
    } else {
      setError(data?.error ?? "Erro desconhecido");
    }
  }

  async function verifyOtp(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { data, error: apiErr } = await api.auth["verify-otp"].post({ email, code });
    setLoading(false);
    if (apiErr) {
      setError("Código inválido ou expirado.");
      return;
    }
    if (data?.ok) {
      nav("/");
    } else {
      setError(data?.error ?? "Erro desconhecido");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="mb-16 text-center font-serif text-4xl font-normal italic text-neutral-900">
          shortener
        </h1>

        {step === "email" && (
          <form onSubmit={sendOtp} className="space-y-8">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input text-center"
              placeholder="email"
              autoFocus
            />
            <button type="submit" disabled={loading} className="btn w-full">
              {loading ? "Enviando" : "Continuar"}
            </button>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={verifyOtp} className="space-y-8">
            <p className="text-center text-sm text-neutral-500">
              enviamos um código para <span className="text-neutral-900">{email}</span>
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              pattern="[0-9]{6}"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="input text-center font-mono text-2xl tracking-[0.6em]"
              placeholder="······"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  setCode("");
                }}
                className="btn-secondary flex-1"
              >
                Voltar
              </button>
              <button type="submit" disabled={loading} className="btn flex-1">
                {loading ? "Verificando" : "Entrar"}
              </button>
            </div>
          </form>
        )}

        {error && (
          <p className="mt-8 text-center text-sm text-neutral-500">{error}</p>
        )}
      </div>
    </div>
  );
}
