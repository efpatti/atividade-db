import { useEffect, useState } from "react";
import { api } from "./api";

export type User = { id: string; email: string };

export function useSession() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.auth.me.get().then(({ data }) => {
      if (data && "authenticated" in data && data.authenticated && data.user) {
        setUser(data.user);
      }
      setLoading(false);
    });
  }, []);

  return { user, loading };
}

export async function logout() {
  await api.auth.logout.post();
  window.location.href = "/login";
}
