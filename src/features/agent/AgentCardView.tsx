import type { AgentCard } from '../../types/agent';

interface AgentCardViewProps {
  card: AgentCard | null;
}

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function AgentCardView({ card }: AgentCardViewProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">A2A Agent Card</h2>
          <p className="text-xs text-slate-500">
            Public discovery: <code className="font-mono">/.well-known/agent-card.json</code> &amp;{' '}
            <code className="font-mono">/.well-known/agent.json</code>
          </p>
        </div>
        {card && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
            v{card.version} · A2A {card.protocolVersion}
          </span>
        )}
      </div>

      {card && (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{card.name}</h3>
              <span className="text-[11px] text-slate-500">
                Modes: {card.defaultInputModes.join(', ')} → {card.defaultOutputModes.join(', ')}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{card.description}</p>
            <div className="mt-2 text-[11px] text-slate-500">
              Endpoint:{' '}
              {isSafeHttpsUrl(card.url) ? (
                <a
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-indigo-600 underline"
                >
                  {card.url}
                </a>
              ) : (
                <code className="font-mono text-slate-700">{card.url}</code>
              )}
            </div>
            {card.supportedInterfaces && card.supportedInterfaces.length > 0 && (
              <div className="mt-1.5 text-[11px] text-slate-500">
                Interfaces:{' '}
                {card.supportedInterfaces.map((iface) => (
                  <code
                    key={`${iface.protocolBinding}-${iface.protocolVersion}`}
                    className="mr-1.5 rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                  >
                    {iface.protocolBinding} v{iface.protocolVersion} ({iface.url})
                  </code>
                ))}
              </div>
            )}
          </div>

          {card.skills.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-slate-700">
                Advertised Inbound Skills ({card.skills.length})
              </p>
              <ul className="space-y-1.5 text-xs">
                {card.skills.map((skill) => (
                  <li key={skill.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">{skill.name}</span>
                      <span className="font-mono text-[10px] text-slate-500">{skill.id}</span>
                    </div>
                    <p className="mt-0.5 text-slate-600">{skill.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <details className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <summary className="cursor-pointer text-xs font-medium text-slate-700">
              Raw Agent Card JSON
            </summary>
            <pre className="mt-2 max-h-52 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] text-slate-100">
              {JSON.stringify(card, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
}
