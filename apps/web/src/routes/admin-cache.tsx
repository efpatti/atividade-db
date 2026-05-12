import { useEffect, useState } from "react";
import { api } from "../lib/api";

type CacheData = {
  app: { hits: number; misses: number; total: number; hitRate: number };
  top10: { slug: string; url: string; clicks: number }[];
  top10Source: "HIT" | "MISS";
  memcached: Record<string, string | undefined>;
};

export function CacheAdmin() {
  const [data, setData] = useState<CacheData | null>(null);
  const [flushing, setFlushing] = useState(false);
  const [lastAction, setLastAction] = useState<string | null>(null);

  async function load() {
    const { data } = await api.api.admin.cache.get();
    if (data) setData(data as CacheData);
  }

  useEffect(() => {
    load();
    const id = setInterval(load, 1000);
    return () => clearInterval(id);
  }, []);

  async function flushNow() {
    setFlushing(true);
    const { data } = await api.api.admin.cache["flush-now"].post();
    setFlushing(false);
    const d = data as { flushed?: number; totalDelta?: number } | null;
    setLastAction(
      d?.flushed
        ? `Flush executado: ${d.flushed} link(s), +${d.totalDelta} cliques persistidos no Mongo.`
        : "Flush executado: nada pra persistir.",
    );
    load();
  }

  if (!data) {
    return <p className="text-neutral-500">Carregando…</p>;
  }

  const { app, top10, top10Source, memcached } = data;

  return (
    <div className="space-y-12">
      <header>
        <h2 className="font-serif text-3xl italic">Observabilidade do cache</h2>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          Métricas em tempo real do cache de redirecionamento (
          <code className="text-neutral-900">GET /r/:slug</code>). Atualiza
          automaticamente a cada 1s.
        </p>
      </header>

      <section>
        <SectionTitle
          title="Aplicação"
          subtitle="Contadores do seu código a cada redirecionamento de link curto."
        />
        <div className="grid grid-cols-2 gap-px overflow-hidden border border-neutral-200 bg-neutral-200 md:grid-cols-4">
          <Stat
            label="Cache HIT"
            value={app.hits.toLocaleString("pt-BR")}
            hint="Respondidos direto do Memcached."
          />
          <Stat
            label="Cache MISS"
            value={app.misses.toLocaleString("pt-BR")}
            hint="Tiveram que consultar o Mongo."
            muted
          />
          <Stat
            label="Total"
            value={app.total.toLocaleString("pt-BR")}
            hint="Soma de redirects desde o último reset."
          />
          <Stat
            label="Hit rate"
            value={`${app.hitRate}%`}
            hint="Quanto maior, mais o cache está economizando consulta ao banco."
            bar={app.hitRate}
          />
        </div>
      </section>

      <section>
        <SectionTitle
          title="Forçar flush"
          subtitle="Persiste agora os cliques acumulados no Memcached para o Mongo (normalmente roda a cada 30s)."
        />
        <button
          type="button"
          onClick={flushNow}
          disabled={flushing}
          className="btn-secondary"
        >
          {flushing ? "Executando…" : "Forçar flush"}
        </button>
        {lastAction && (
          <p className="mt-3 text-xs text-neutral-500">↳ {lastAction}</p>
        )}
      </section>

      <section>
        <SectionTitle
          title="Top 10 links mais clicados"
          subtitle="Lista cacheada por 5 minutos. O badge mostra se a lista atual veio do cache ou foi recalculada do Mongo."
          right={
            <span className={top10Source === "HIT" ? "badge-hit" : "badge-miss"}>
              {top10Source === "HIT" ? "do cache" : "recalculado"}
            </span>
          }
        />
        {top10.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nada ainda — crie alguns links e clique neles.
          </p>
        ) : (
          <ol className="border-t border-neutral-200 text-sm">
            {top10.map((t, i) => (
              <li
                key={t.slug}
                className="flex items-center justify-between gap-4 border-b border-neutral-200 py-3"
              >
                <div className="flex min-w-0 items-baseline gap-3">
                  <span className="w-6 shrink-0 font-mono text-xs text-neutral-400">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <code className="shrink-0 text-neutral-900">/r/{t.slug}</code>
                  <span className="truncate text-neutral-500">→ {t.url}</span>
                </div>
                <span className="shrink-0 font-mono text-neutral-700">
                  {t.clicks.toLocaleString("pt-BR")}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <SectionTitle
          title="Servidor Memcached"
          subtitle="Estatísticas internas do processo memcached — diferentes das métricas da aplicação acima."
        />
        <dl className="grid grid-cols-1 gap-px border border-neutral-200 bg-neutral-200 sm:grid-cols-2 lg:grid-cols-3">
          <ServerStat
            label="Chaves armazenadas"
            value={memcached.curr_items ?? "—"}
            hint="Quantas entradas existem agora."
          />
          <ServerStat
            label="Total já criadas"
            value={memcached.total_items ?? "—"}
            hint="Acumulado desde o boot, inclui expiradas."
          />
          <ServerStat
            label="Memória usada"
            value={formatBytes(memcached.bytes)}
            hint="Quantos bytes os valores ocupam."
          />
          <ServerStat
            label="GETs com sucesso"
            value={memcached.get_hits ?? "—"}
            hint="Comandos GET que acharam a chave."
          />
          <ServerStat
            label="GETs sem chave"
            value={memcached.get_misses ?? "—"}
            hint="Comandos GET que vieram vazios."
          />
          <ServerStat
            label="Total de GETs"
            value={memcached.cmd_get ?? "—"}
            hint="Soma de hits + misses."
          />
          <ServerStat
            label="Total de SETs"
            value={memcached.cmd_set ?? "—"}
            hint="Quantas vezes algo foi gravado."
          />
          <ServerStat
            label="Uptime"
            value={formatUptime(memcached.uptime)}
            hint="Tempo ligado desde o último boot."
          />
          <ServerStat
            label="Versão"
            value={memcached.version ?? "—"}
            hint="Build do memcached em execução."
          />
        </dl>
      </section>

      <section>
        <SectionTitle
          title="Glossário"
          subtitle="O que cada termo significa, em linguagem simples."
        />
        <dl className="space-y-3 text-sm">
          <Term label="Cache">
            Memória rápida onde a aplicação guarda respostas prontas pra
            reusar, evitando consultar o banco toda hora.
          </Term>
          <Term label="Memcached">
            O programa que faz o papel de cache neste projeto. Mantém tudo em
            RAM, sem disco — é por isso que é rápido e que os dados somem se o
            container reiniciar.
          </Term>
          <Term label="Mongo">
            O banco de dados onde os links e contadores ficam guardados de
            forma permanente. Mais lento que o cache, mas confiável.
          </Term>
          <Term label="HIT">
            Quando a aplicação pede um dado e o cache responde — o Mongo nem
            foi consultado.
          </Term>
          <Term label="MISS">
            Quando o cache não tem o dado pedido e a aplicação precisa ir até
            o Mongo. Depois disso, normalmente, a resposta é salva no cache
            pra próxima vez ser HIT.
          </Term>
          <Term label="Hit rate">
            Porcentagem de pedidos que foram HIT. Quanto maior, menos o banco
            está sendo incomodado. Em produção, &gt;90% é considerado bom.
          </Term>
          <Term label="Flush">
            Ato de pegar dados acumulados em memória (no caso, contadores de
            cliques) e gravar no banco de uma vez só. Acontece automaticamente
            a cada 30s e pode ser forçado pelo botão.
          </Term>
          <Term label="TTL (time to live)">
            Tempo que uma chave fica viva no cache antes de expirar
            automaticamente. Ex.: o código de login dura 5 min, o cache de
            slug 1 h, o Top 10 dura 5 min.
          </Term>
          <Term label="Slug">
            O pedaço final da URL curta (ex.: <code>/r/abc123</code> — o slug
            é <code>abc123</code>). Cada slug aponta pra uma URL longa.
          </Term>
          <Term label="GET / SET">
            Os dois comandos básicos do Memcached. <code>GET</code> lê uma
            chave, <code>SET</code> escreve uma chave (com um valor e um TTL).
          </Term>
          <Term label="Chave / valor">
            O Memcached só guarda pares chave→valor (tipo um dicionário
            gigante). Ex.: a chave <code>top10</code> aponta pra um JSON com
            os links mais clicados.
          </Term>
          <Term label="Uptime">
            Há quanto tempo o servidor Memcached está rodando sem reiniciar.
            Se ele reinicia, perde tudo que tava em memória.
          </Term>
        </dl>
      </section>
    </div>
  );
}

function Term({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-neutral-200 pb-3">
      <dt className="text-sm font-medium text-neutral-900">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-neutral-600">
        {children}
      </dd>
    </div>
  );
}

function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h3 className="font-serif text-xl italic">{title}</h3>
        {subtitle && (
          <p className="mt-1 max-w-2xl text-sm text-neutral-500">{subtitle}</p>
        )}
      </div>
      {right}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  muted,
  bar,
}: {
  label: string;
  value: string;
  hint?: string;
  muted?: boolean;
  bar?: number;
}) {
  return (
    <div className="bg-white p-5">
      <div className="text-xs uppercase tracking-wider text-neutral-500">
        {label}
      </div>
      <div
        className={`mt-2 font-mono text-3xl ${
          muted ? "text-neutral-400" : "text-neutral-900"
        }`}
      >
        {value}
      </div>
      {typeof bar === "number" && (
        <div className="mt-3 h-1 w-full bg-neutral-200">
          <div
            className="h-1 bg-neutral-900 transition-all"
            style={{ width: `${Math.min(100, Math.max(0, bar))}%` }}
          />
        </div>
      )}
      {hint && <p className="mt-3 text-xs leading-relaxed text-neutral-500">{hint}</p>}
    </div>
  );
}

function ServerStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-neutral-700">{label}</span>
        <span className="font-mono text-sm text-neutral-900">{value}</span>
      </div>
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

function formatBytes(raw: string | undefined): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUptime(raw: string | undefined): string {
  const s = Number(raw);
  if (!Number.isFinite(s)) return "—";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}
