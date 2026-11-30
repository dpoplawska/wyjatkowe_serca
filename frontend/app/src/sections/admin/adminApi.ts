import { API } from "../../app/config.ts";

export const WRONG_PASSWORD = "Błędne hasło. Odśwież stronę i wpisz je ponownie.";

// Calls to /admin/* endpoints, authorized with the panel's shared password.
// Throws an Error whose message can be shown to the user as is.
export async function adminFetch<T = any>(password: string, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", "x-password": password, ...init.headers },
    });
  } catch {
    throw new Error("Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.");
  }
  if (res.status === 401) throw new Error(WRONG_PASSWORD);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(errorMessage(body.detail, res.status));
  }
  return res.json();
}

// FastAPI returns a string for HTTPException and a list of field errors for 422.
function errorMessage(detail: unknown, status: number): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((d) => String(d?.msg ?? "").replace(/^Value error, /, ""))
      .filter(Boolean)
      .join(" ");
  }
  if (status === 429) return "Za dużo prób w krótkim czasie. Odczekaj chwilę.";
  return `Błąd serwera (${status})`;
}
