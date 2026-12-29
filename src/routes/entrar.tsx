import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { z } from "zod";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Brand, GoogleMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FormError } from "@/components/form-fields";
import {
  isDevBypassAuthEnabled,
  readAuthorizedSellerSession,
  startDevBypassLogin,
} from "@/lib/sellerAuth";
import { clearAdminSession } from "@/lib/local-session";
import {
  getRememberedAdminEmail,
  saveAdminLoginPreference,
  shouldRememberAdminSession,
} from "@/integrations/supabase/adminAuthStorage";

const searchSchema = z.object({ access: z.string().optional() });

export const Route = createFileRoute("/entrar")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Entrar no painel — Mimo Shop — Impressão 3D" },
      {
        name: "description",
        content: "Acesso privado da vendedora ao painel da Mimo Shop.",
      },
      {
        property: "og:title",
        content: "Entrar no painel — Mimo Shop — Impressão 3D",
      },
      {
        property: "og:description",
        content: "Acesso privado da vendedora ao painel da Mimo Shop.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { access } = Route.useSearch();
  const [email, setEmail] = useState(getRememberedAdminEmail);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(shouldRememberAdminSession);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [success, setSuccess] = useState<string>();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        void readAuthorizedSellerSession()
          .then((seller) => {
            if (seller) {
              void navigate({ to: "/painel" });
            } else {
              clearAdminSession();
              void supabase.auth.signOut();
              setMessage("Acesso restrito à administração da Mimo Shop.");
            }
          })
          .catch(() =>
            setMessage("Não foi possível validar o acesso à administração."),
          );
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  async function passwordLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(undefined);
    setSuccess(undefined);
    if (!isSupabaseConfigured()) {
      setMessage(
        "O acesso está indisponível no momento. Tente novamente mais tarde.",
      );
      setBusy(false);
      return;
    }
    try {
      saveAdminLoginPreference(email, rememberMe);
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setMessage(translateSupabaseAuthError(error.message));
      } else {
        const seller = await readAuthorizedSellerSession();
        if (!seller) {
          await supabase.auth.signOut();
          clearAdminSession();
          setMessage("Acesso restrito à administração da Mimo Shop.");
        } else {
          await navigate({ to: "/painel" });
        }
      }
    } catch {
      setMessage("Não foi possível concluir o acesso. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function socialLogin() {
    setBusy(true);
    setMessage(undefined);
    if (!isSupabaseConfigured()) {
      setMessage("O acesso Google precisa de uma conta Supabase configurada.");
      setBusy(false);
      return;
    }
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/painel` },
      });
      if (error) {
        setMessage("Não foi possível abrir o acesso. Tente novamente.");
        setBusy(false);
      }
    } catch {
      setMessage("Não foi possível abrir o acesso. Tente novamente.");
      setBusy(false);
    }
  }

  function devBypassLogin() {
    setMessage(undefined);
    try {
      startDevBypassLogin();
      void navigate({ to: "/painel" });
    } catch (error) {
      console.error("Não foi possível iniciar o modo Preview.", error);
      setMessage("Não foi possível iniciar o modo Preview. Tente novamente.");
    }
  }

  async function forgotPassword() {
    setMessage(undefined);
    setSuccess(undefined);
    if (!email.trim()) {
      setMessage("Preencha seu e-mail para receber o link de recuperação.");
      return;
    }
    if (!isSupabaseConfigured()) {
      setMessage(
        "A recuperação por e-mail precisa de uma conta Supabase configurada.",
      );
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir-senha`,
      });
      if (error)
        setMessage("Não foi possível enviar o link agora. Tente novamente.");
      else
        setSuccess(
          "Se o e-mail estiver autorizado, você receberá um link para redefinir a senha.",
        );
    } catch {
      setMessage("Não foi possível enviar o link agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page grid min-h-screen lg:grid-cols-2">
      <section className="login-mobile-visual lg:hidden">
        <Brand className="mb-6" />
        <h1 className="max-w-sm text-balance text-3xl font-extrabold leading-tight">
          Cuide dos pedidos. Guarde cada conquista.
        </h1>
      </section>
      <section
        aria-label="Mimo Shop: impressão 3D, produção e embalagens"
        className="login-visual hidden lg:block"
      />
      <section className="login-content flex items-center justify-center px-4 py-8 sm:px-8 lg:min-h-screen lg:px-10 lg:py-8">
        <div className="login-card w-full max-w-lg rounded-[1.75rem] border p-6 sm:p-9 lg:p-10">
          <div className="mb-7 flex flex-col items-start gap-5">
            <Brand className="lg:hidden" />
            <span className="login-badge inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wide sm:text-sm">
              <LockKeyhole className="size-4" />
              Área privada · Gestão interna
            </span>
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Entrar no painel
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Acesso exclusivo para a vendedora. Não há cadastro público.
          </p>
          {access === "denied" && (
            <div className="mt-5">
              <FormError message="Acesso restrito à administração da Mimo Shop." />
            </div>
          )}
          <form onSubmit={passwordLogin} className="mt-7 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-semibold">
                E-mail
              </Label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="login-input pl-11"
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-semibold">
                  Senha
                </Label>
                <button
                  type="button"
                  onClick={forgotPassword}
                  className="text-xs font-semibold text-primary underline-offset-4 hover:underline sm:text-sm"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <LockKeyhole className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="login-input pl-11 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Checkbox
                id="remember-admin-session"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked === true)}
              />
              <Label
                htmlFor="remember-admin-session"
                className="cursor-pointer text-sm font-normal text-foreground"
              >
                Lembrar de mim neste dispositivo
              </Label>
            </div>
            <FormError message={message} />
            {success && (
              <p
                role="status"
                className="rounded-2xl bg-secondary p-3 text-sm text-secondary-foreground"
              >
                {success}
              </p>
            )}
            <Button
              type="submit"
              size="lg"
              className="login-submit w-full"
              disabled={busy}
            >
              {busy ? (
                "Aguarde…"
              ) : (
                <>
                  Entrar no painel
                  <ArrowRight className="size-4" />
                </>
              )}
            </Button>
          </form>
          <div className="login-divider my-6 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="login-google w-full bg-white"
              onClick={socialLogin}
              disabled={busy}
            >
              <GoogleMark />
              Entrar com Google
            </Button>
            {isDevBypassAuthEnabled() && (
              <Button
                type="button"
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={devBypassLogin}
                disabled={busy}
              >
                Entrar direto (Modo Preview)
              </Button>
            )}
          </div>
          <div className="mt-7 flex flex-col items-center gap-5">
            <Link
              to="/loja"
              className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-foreground hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" />
              Voltar para a loja pública
            </Link>
            <p className="inline-flex items-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
              <LockKeyhole className="size-3.5 shrink-0" />
              Acesso restrito à administração da Mimo Shop
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function translateSupabaseAuthError(message: string) {
  switch (message.toLowerCase().trim()) {
    case "invalid login credentials":
      return "E-mail ou senha inválidos.";
    case "email not confirmed":
      return "Confirme seu e-mail antes de entrar.";
    default:
      return "Não foi possível entrar. Confira seus dados e tente novamente.";
  }
}
