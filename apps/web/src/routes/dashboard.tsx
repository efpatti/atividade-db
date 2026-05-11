import { useEffect, useState, type FormEvent } from "react";
import { api, API_BASE } from "../lib/api";

type LinkRow = {
  id: string;
  slug: string;
  url: string;
  clicks: number;
  createdAt: string | Date;
};

export function Dashboard() {
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [url, setUrl] = useState("");
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  async function load() {
    const { data } = await api.api.links.get();
    if (data && "links" in data) {
      setLinks(data.links as LinkRow[]);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await api.api.links.post({
      url,
      slug: slug || undefined,
    });
    setLoading(false);
    if (error) {
      alert("Erro: confira a URL e o slug.");
      return;
    }
    if (data) {
      setUrl("");
      setSlug("");
      load();
    }
  }

  function shortUrl(s: string) {
    return `${API_BASE}/r/${s}`;
  }

  async function copy(s: string) {
    await navigator.clipboard.writeText(shortUrl(s));
    setCopied(s);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-4 font-serif text-2xl italic">Encurtar nova URL</h2>
        <form onSubmit={create} className="flex flex-col gap-3 md:flex-row md:items-end">
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://exemplo.com/uma-pagina-muito-longa"
            className="input flex-1"
          />
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (opcional)"
            className="input md:w-48"
          />
          <button type="submit" disabled={loading} className="btn md:w-32">
            {loading ? "…" : "Criar"}
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-2xl italic">Meus links</h2>
        {links.length === 0 ? (
          <p className="text-sm text-neutral-500">Nenhum link ainda.</p>
        ) : (
          <div className="overflow-hidden border border-neutral-200">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Destino</th>
                  <th className="px-4 py-3 text-right font-medium">Cliques</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {links.map((l) => (
                  <tr key={l.id} className="border-t border-neutral-200">
                    <td className="px-4 py-3 font-mono text-neutral-900">
                      <a
                        href={shortUrl(l.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline"
                      >
                        /r/{l.slug}
                      </a>
                    </td>
                    <td className="max-w-md truncate px-4 py-3 text-neutral-700">
                      {l.url}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-neutral-700">
                      {l.clicks}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => copy(l.slug)}
                        className="text-xs text-neutral-500 hover:text-neutral-900"
                      >
                        {copied === l.slug ? "✓ copiado" : "copiar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-neutral-500">
          Cliques são contados via{" "}
          <code className="text-neutral-700">incr</code> no Memcached e
          sincronizados no Mongo a cada 30s pelo flush job.
        </p>
      </section>
    </div>
  );
}
