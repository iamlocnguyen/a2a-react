import { useState } from 'react';
import { ApiError } from '../../api/client';
import type { CreatePeerPayload, PeerAgent, PeerCategory, UpdatePeerPayload } from '../../types/agent';

const PEER_CATEGORIES: { value: PeerCategory; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'learning', label: 'Learning' },
  { value: 'developer-tools', label: 'Developer Tools' },
  { value: 'research', label: 'Research' },
  { value: 'productivity', label: 'Productivity' },
  { value: 'directory', label: 'Directory' },
  { value: 'other', label: 'Other' },
];

const TAG_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;

interface PeerFormProps {
  editingPeer: PeerAgent | null;
  onCreate: (payload: CreatePeerPayload) => Promise<void>;
  onUpdate: (id: string, payload: UpdatePeerPayload) => Promise<void>;
  onCancelEdit: () => void;
}

export function PeerForm({
  editingPeer,
  onCreate,
  onUpdate,
  onCancelEdit,
}: PeerFormProps) {
  const [name, setName] = useState(editingPeer?.name ?? '');
  const [baseUrl, setBaseUrl] = useState(editingPeer?.baseUrl ?? '');
  const [bearerToken, setBearerToken] = useState('');
  const [clearToken, setClearToken] = useState(false);
  const [enabled, setEnabled] = useState(editingPeer?.enabled ?? true);
  const [category, setCategory] = useState<string>(editingPeer?.category ?? 'general');
  const [tagsText, setTagsText] = useState((editingPeer?.tags ?? []).join(', '));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedName = name.trim();
    const trimmedUrl = baseUrl.trim();
    const clientErrors: Record<string, string> = {};

    if (!trimmedName) {
      clientErrors.name = 'Peer name is required.';
    } else if (trimmedName.length > 80) {
      clientErrors.name = 'Peer name must not exceed 80 characters.';
    }

    if (!trimmedUrl) {
      clientErrors.baseUrl = 'Base URL is required.';
    } else if (!/^https?:\/\/\S+$/i.test(trimmedUrl)) {
      clientErrors.baseUrl = 'Base URL must start with http:// or https:// without spaces.';
    }

    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length > 0);
    if (parsedTags.length > 10) {
      clientErrors.tags = 'At most 10 tags are allowed.';
    } else if (parsedTags.some((t) => !TAG_SLUG_RE.test(t))) {
      clientErrors.tags = 'Tags must be 1-32 lowercase letters, digits, or hyphens.';
    }

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const tokenValue = bearerToken.trim();
      const uniqueTags = Array.from(new Set(parsedTags));
      if (editingPeer) {
        await onUpdate(editingPeer.id, {
          version: editingPeer.version,
          name: trimmedName,
          baseUrl: trimmedUrl,
          bearerToken: tokenValue && !clearToken ? tokenValue : undefined,
          clearToken,
          enabled,
          category,
          tags: uniqueTags,
        });
      } else {
        await onCreate({
          name: trimmedName,
          baseUrl: trimmedUrl,
          bearerToken: tokenValue || undefined,
          enabled,
          category,
          tags: uniqueTags,
        });
        setName('');
        setBaseUrl('');
        setEnabled(true);
        setCategory('general');
        setTagsText('');
      }
      setBearerToken('');
      setClearToken(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setFormError('Failed to save peer agent.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-slate-800">
          {editingPeer ? `Edit Peer: ${editingPeer.name}` : 'Register Peer A2A Agent'}
        </h3>
        {editingPeer && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancelEdit}
            className="text-xs font-medium text-slate-600 hover:underline disabled:opacity-50"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700"
        >
          {formError}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor="peer-name" className="mb-1 block text-[11px] font-medium text-slate-700">
            Peer Name
          </label>
          <input
            id="peer-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Weather Agent"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-500 focus:outline-none"
          />
          {fieldErrors.name && (
            <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label htmlFor="peer-url" className="mb-1 block text-[11px] font-medium text-slate-700">
            Base URL
          </label>
          <input
            id="peer-url"
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://agent.example.com"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-500 focus:outline-none"
          />
          {fieldErrors.baseUrl && (
            <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.baseUrl}</p>
          )}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor="peer-category" className="mb-1 block text-[11px] font-medium text-slate-700">
            Domain Category
          </label>
          <select
            id="peer-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-500 focus:outline-none"
          >
            {PEER_CATEGORIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="peer-tags" className="mb-1 block text-[11px] font-medium text-slate-700">
            Tags (comma-separated slugs)
          </label>
          <input
            id="peer-tags"
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="english, speaking, study"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-500 focus:outline-none"
          />
          {fieldErrors.tags && (
            <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.tags}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="peer-token" className="mb-1 block text-[11px] font-medium text-slate-700">
          Bearer Token (optional)
        </label>
        <input
          id="peer-token"
          type="password"
          autoComplete="new-password"
          value={bearerToken}
          disabled={clearToken}
          onChange={(e) => setBearerToken(e.target.value)}
          placeholder={
            editingPeer?.hasToken
              ? 'Token saved (enter new token to replace)'
              : 'Optional outbound Bearer token'
          }
          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-500 focus:outline-none disabled:bg-slate-100"
        />
        {fieldErrors.bearerToken && (
          <p className="mt-1 text-[11px] text-rose-600">{fieldErrors.bearerToken}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded border-slate-300"
            />
            Enabled for agent delegation
          </label>
          {editingPeer?.hasToken && (
            <label className="flex items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={clearToken}
                onChange={(e) => setClearToken(e.target.checked)}
                className="rounded border-slate-300"
              />
              Clear saved token
            </label>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isSubmitting ? 'Saving...' : editingPeer ? 'Update Peer' : 'Add Peer'}
        </button>
      </div>
    </form>
  );
}
