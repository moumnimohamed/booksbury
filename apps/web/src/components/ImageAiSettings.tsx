'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, KeyRound, Sparkles, Trash2 } from 'lucide-react';
import { orderedProviders, type ImageProviderInfo, type ImageSettings } from '@/lib/imageSettings';
import { browserImageTools } from '@/lib/browserImageTools';
import { imageAuthToken } from '@/lib/appwrite';

type Props = {
  providers: ImageProviderInfo[];
  settings: ImageSettings;
  onChange: (next: ImageSettings) => void;
  loading: boolean;
  error: string;
};

export function ImageAiSettings({ providers, settings, onChange, loading, error }: Props) {
  const [draftKeys, setDraftKeys] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const ordered = orderedProviders(providers, settings.order);

  const move = (id: string, direction: number) => {
    const ids = ordered.map((item) => item.id);
    const index = ids.indexOf(id);
    const swap = index + direction;
    if (swap < 0 || swap >= ids.length) return;
    [ids[index], ids[swap]] = [ids[swap]!, ids[index]!];
    onChange({ ...settings, order: ids });
  };

  const connect = async (provider: ImageProviderInfo) => {
    const key = draftKeys[provider.id]?.trim();
    if (!key) { setNotice(`Enter your ${provider.name} API key first.`); return; }
    setChecking(provider.id);
    setNotice('');
    try {
      const jwt = await imageAuthToken();
      const response = await fetch('/api/image/verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Booksbury-JWT': jwt },
        body: JSON.stringify({ id: provider.id, key }),
      });
      const result = await response.json() as { status?: string };
      if (result.status !== 'valid') throw new Error(result.status === 'refused'
        ? `${provider.name} rejected this key.` : `Could not verify ${provider.name} right now. Try again.`);
      onChange({ keys: { ...settings.keys, [provider.id]: key },
        order: [provider.id, ...ordered.map((item) => item.id).filter((id) => id !== provider.id)] });
      setDraftKeys((items) => ({ ...items, [provider.id]: '' }));
      setNotice(`${provider.name} connected. It will be tried first.`);
    } catch (cause) { setNotice(cause instanceof Error ? cause.message : 'Could not connect this provider.'); }
    finally { setChecking(null); }
  };

  return (
    <section className="settings-card ai-settings">
      <div className="section-heading">
        <div className="settings-symbol yellow"><Sparkles size={20} /></div>
        <div><h2>Image AI order</h2><p className="muted">The first available AI paints. If it fails, the next one is tried.</p></div>
      </div>
      <p className="settings-note">Connect paid AIs with your own API keys. They may charge your account. Keys are saved only in this browser for your signed-in account and are sent to a provider only when it is tried. Mobile keys stay on your phone.</p>
      {loading && <p role="status">Loading image AIs…</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p role="status" className="settings-note">{notice}</p>}
      <ol className="ai-provider-list">
        {ordered.map((provider, index) => {
          const isFree = provider.group === 'free';
          const connected = isFree || !!settings.keys[provider.id];
          return <li className="ai-provider" key={provider.id}>
            <div className="ai-provider-main">
              <span className="ai-provider-rank">{index + 1}</span>
              <div className="ai-provider-info">
                <strong>{provider.name}</strong>
                <small>{provider.company} · {isFree ? 'Free' : connected ? 'Connected' : 'Not connected'}{provider.hasSafeFilter ? ' · Kids mode' : ''}</small>
                <small>{provider.note}</small>
              </div>
              <div className="ai-order-actions">
                <button type="button" aria-label={`Move ${provider.name} up`} disabled={index === 0} onClick={() => move(provider.id, -1)}><ArrowUp size={17} /></button>
                <button type="button" aria-label={`Move ${provider.name} down`} disabled={index === ordered.length - 1} onClick={() => move(provider.id, 1)}><ArrowDown size={17} /></button>
              </div>
            </div>
            {!isFree && <div className="ai-provider-connect">
              {connected ? <button className="secondary-btn" type="button" onClick={() => {
                const keys = { ...settings.keys }; delete keys[provider.id];
                onChange({ ...settings, keys }); setNotice(`${provider.name} disconnected from this browser.`);
              }}><Trash2 size={15} /> Disconnect</button> : <>
                <details className="ai-connect-details">
                  <summary>Connect API key</summary>
                  <div className="ai-connect-fields">
                    <a href={provider.keysPage} target="_blank" rel="noreferrer">Get a key <ExternalLink size={14} /></a>
                    <input aria-label={`${provider.name} API key`} type="password" autoComplete="off" value={draftKeys[provider.id] ?? ''}
                      placeholder={`${provider.name} API key`} onChange={(event) => setDraftKeys((keys) => ({ ...keys, [provider.id]: event.target.value }))} />
                    <button className="secondary-btn" type="button" disabled={checking !== null} onClick={() => void connect(provider)}>
                      <KeyRound size={15} /> {checking === provider.id ? 'Checking…' : 'Connect'}
                    </button>
                  </div>
                </details>
              </>}
            </div>}
          </li>;
        })}
      </ol>
      <div className="browser-image-tools">
        <h3>Generate on a website</h3>
        <p className="muted">These sites have separate browser accounts and limits. Their free website access cannot join the automatic API fallback. Download an image there, then upload it in the card editor.</p>
        <div className="browser-image-tools-links">
          {browserImageTools.map((tool) => <a key={tool.name} href={tool.url} target="_blank" rel="noreferrer">{tool.name} <ExternalLink size={13} /></a>)}
        </div>
      </div>
    </section>
  );
}
