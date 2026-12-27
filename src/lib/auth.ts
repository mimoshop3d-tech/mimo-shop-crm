type StoredCredential = {
  email: string;
  cpf: string;
  salt: string;
  passwordHash: string;
};

const CREDENTIALS_KEY = "mimo_customer_credentials";
const ITERATIONS = 210_000;

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function readCredentials(): StoredCredential[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CREDENTIALS_KEY) ?? "[]");
    if (!Array.isArray(value)) throw new Error("O índice de contas locais está inválido.");
    return value.filter(
      (row): row is StoredCredential =>
        Boolean(row) &&
        typeof row === "object" &&
        typeof row.email === "string" &&
        typeof row.cpf === "string" &&
        typeof row.salt === "string" &&
        typeof row.passwordHash === "string",
    );
  } catch (error) {
    console.error("Não foi possível ler o índice de autenticação local.", error);
    throw new Error("Não foi possível acessar as contas salvas neste dispositivo.");
  }
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

export async function registerLocalCredentials(
  emailValue: string,
  cpfValue: string,
  password: string,
) {
  const email = normalizeEmail(emailValue);
  const cpf = onlyDigits(cpfValue);
  if (!email || cpf.length !== 11) throw new Error("Informe um e-mail e CPF válidos.");
  if (password.length < 8) throw new Error("A senha deve ter pelo menos 8 caracteres.");

  const credentials = readCredentials();
  if (credentials.some((row) => row.email === email || row.cpf === cpf)) {
    throw new Error("Já existe uma conta cadastrada com este e-mail ou CPF.");
  }
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Este navegador não oferece suporte à autenticação local.");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const encodedSalt = toHex(salt);
  const passwordHash = await hashPassword(password, salt);
  const next = [...credentials, { email, cpf, salt: encodedSalt, passwordHash }];
  localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(next));
}

export async function authenticateLocalCredentials(identifier: string, password: string) {
  const value = identifier.trim();
  const email = normalizeEmail(value);
  const cpf = onlyDigits(value);
  const credential = readCredentials().find((row) =>
    value.includes("@") ? row.email === email : row.cpf === cpf && cpf.length === 11,
  );
  if (!credential || typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("E-mail/CPF ou senha não conferem. Confira os dados e tente novamente.");
  }

  const salt = Uint8Array.from(
    credential.salt.match(/.{2}/g)?.map((byte) => Number.parseInt(byte, 16)) ?? [],
  );
  const candidate = await hashPassword(password, salt);
  if (candidate !== credential.passwordHash) {
    throw new Error("E-mail/CPF ou senha não conferem. Confira os dados e tente novamente.");
  }
  return credential.email;
}

export function isCustomerGoogleOAuthConfigured() {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  );
}

export async function startCustomerGoogleOAuth() {
  if (!isCustomerGoogleOAuthConfigured()) {
    throw new Error(
      "Google indisponível: configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Você pode usar uma conta de demonstração local.",
    );
  }
  const { supabase } = await import("@/integrations/supabase/client");
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.href.split("#")[0] },
  });
  if (error) throw new Error(`Não foi possível entrar com Google: ${error.message}`);
}

export async function readGoogleOAuthCustomer() {
  if (typeof window === "undefined" || !isCustomerGoogleOAuthConfigured()) return null;
  const callbackStarted =
    new URLSearchParams(window.location.search).has("code") ||
    new URLSearchParams(window.location.hash.slice(1)).has("access_token");
  if (!callbackStarted) return null;

  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(`Não foi possível concluir o acesso Google: ${error.message}`);
  const user = data.session?.user;
  const email = user?.email ? normalizeEmail(user.email) : "";
  if (!email) return null;

  const fullName =
    typeof user.user_metadata["full_name"] === "string"
      ? user.user_metadata["full_name"]
      : typeof user.user_metadata["name"] === "string"
        ? user.user_metadata["name"]
        : "";
  const [firstName = "", ...lastName] = fullName.trim().split(/\s+/);
  return { email, firstName, lastName: lastName.join(" ") };
}
