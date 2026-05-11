import { Link, Navigate, NavLink, Outlet } from "react-router-dom";
import { logout, useSession } from "../lib/session";

export function Layout() {
  const { user, loading } = useSession();
  if (loading) return <div className="p-6 text-neutral-400">Carregando…</div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen">
      <header className="border-b border-neutral-900 bg-neutral-900 text-neutral-100">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <Link to="/" className="font-serif text-xl italic text-white">
            shortener
          </Link>
          <nav className="flex items-center gap-6 text-sm">
            <NavLink to="/" end className={navClass}>Meus links</NavLink>
            <NavLink to="/admin/cache" className={navClass}>Cache</NavLink>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-400">{user.email}</span>
            <button
              type="button"
              onClick={logout}
              className="text-neutral-400 hover:text-white"
            >
              sair
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  );
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? "text-white underline underline-offset-4"
    : "text-neutral-400 hover:text-white";
