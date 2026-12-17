import { useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from './contexts/ThemeContext.jsx';
import { buildInstapayLink, buildRoomSummary, calculateReceiptTotal, calculateShares, confirmParticipantPaid, createFriend, createRoom, DEFAULT_EMOJIS, getSettlementStatus, getStoredState, isValidInstapayLink, isValidInstapayShareCode, joinRoom, markParticipantPaid, removeFriend, resetParticipantPaid, saveStoredState, SETTLEMENT_STATUS, updateFriend } from './lib/splitShareStore';
import { parseReceiptText } from './lib/receiptParser';
import { createRemoteRoom, getRemoteRoom, subscribeToRoom, updateRemoteRoom } from './lib/syncApi';

const money = (value) => `EGP ${Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const iconPaths = {
  alert: 'M12 8v5m0 3.5h.01M10.3 4.2 2.7 17.5a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  camera: 'M4 8h3l1.5-2h7L17 8h3v10H4V8Zm5 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z',
  check: 'm5 12 4 4L19 6',
  copy: 'M8 8V5h11v11h-3M5 8h11v11H5V8Z',
  download: 'M12 4v12m0 0-4-4m4 4 4-4M5 20h14',
  edit: 'm14 6 4 4M5 19l3.4-.7L19 8a2.1 2.1 0 0 0-3-3L5.4 15.3 5 19Z',
  logout: 'M10 5H5v14h5M15 8l4 4-4 4M19 12H9',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  plus: 'M12 5v14M5 12h14',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6M9 16h3',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8M12 8v8',
  share: 'M18 8a3 3 0 1 0-2.8-4A3 3 0 0 0 15 5.3l-6.1 3.4a3 3 0 1 0 0 6.6l6.1 3.4A3 3 0 1 0 16 17l-6.1-3.4a3 3 0 0 0 0-2.6L16 7.6c.5.3 1.1.4 2 .4Z',
  spark: 'm12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4L12 3Zm6 13 .6 2.4L21 19l-2.4.6L18 22l-.6-2.4L15 19l2.4-.6L18 16Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  text: 'M5 6h14M5 10h14M5 14h9M5 18h6',
  trash: 'M5 7h14M10 11v5M14 11v5M7 7l1 13h8l1-13M9 7l1-3h4l1 3',
  users: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20m6-8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm6-6a3 3 0 0 1 2 5.2M20 20v-1.5a3.5 3.5 0 0 0-2-3.2',
  x: 'M6 6l12 12M18 6 6 18',
};

function Icon({ name, size = 18 }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>;
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  return <button type="button" className="icon-btn theme-toggle" onClick={toggleTheme} aria-label={label} title={label}><Icon name={isDark ? 'sun' : 'moon'} /></button>;
}

function Brand() {
  return <div className="brand"><span className="brand-mark"><Icon name="receipt" size={20} /></span><span className="brand-name">SplitShare</span></div>;
}

function Avatar({ person, small = false }) {
  return <span className={`avatar ${small ? 'avatar-sm' : ''}`}>{person?.emoji || person?.initials}</span>;
}

function Field({ label, hint, children }) {
  return <label className="field"><span className="field-label">{label}{hint && <span className="field-hint"> · {hint}</span>}</span>{children}</label>;
}

function EmojiPicker({ value, onChange, compact = false }) {
  return <div className={`emoji-picker ${compact ? 'emoji-picker-compact' : ''}`} role="group" aria-label="Choose a profile emoji">
    {DEFAULT_EMOJIS.map((emoji) => <button key={emoji} type="button" className={`emoji-option ${value === emoji ? 'is-selected' : ''}`} onClick={() => onChange(emoji)} aria-label={`Use ${emoji} as profile picture`} aria-pressed={value === emoji}>{emoji}</button>)}
  </div>;
}

function Modal({ label, onClose, children }) {
  const closeRef = useRef(onClose);
  const dialogRef = useRef(null);
  const openerRef = useRef(document.activeElement); // read at first render: autoFocus inside the dialog moves focus before effects run
  closeRef.current = onClose;
  useEffect(() => {
    const opener = openerRef.current;
    const previousOverflow = document.body.style.overflow;
    const focusables = () => [...dialogRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')];
    if (!dialogRef.current.contains(document.activeElement)) (focusables()[0] || dialogRef.current).focus();
    const onKey = (event) => {
      if (event.key === 'Escape') return closeRef.current();
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) return event.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = previousOverflow; opener?.focus?.(); };
  }, []);
  return <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={label} ref={dialogRef} tabIndex={-1}>{children}</div>
  </div>;
}

function ModalHead({ kicker, title, onClose }) {
  return <div className="modal-head"><div><span className="kicker">{kicker}</span><h2>{title}</h2></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>;
}

function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel, icon = 'trash', danger = true }) {
  return <Modal label={title} onClose={onCancel}>
    <div className="confirm"><span className={`confirm-icon ${danger ? '' : 'is-neutral'}`}><Icon name={icon} size={20} /></span><h2>{title}</h2><p>{children}</p></div>
    <div className="confirm-actions"><button type="button" className="btn btn-ghost" onClick={onCancel} autoFocus>Cancel</button><button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button></div>
  </Modal>;
}

function installPlatform() {
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

function InstallGuide({ canNativeInstall, onNativeInstall, onClose }) {
  const [platform, setPlatform] = useState(installPlatform);
  return <Modal label="Add SplitShare to your home screen" onClose={onClose}>
    <ModalHead kicker="Take us to the table" title="Add to home screen" onClose={onClose} />
    <p className="lede-sm">SplitShare works best from your home screen — full-screen, one tap away, still fine on restaurant wifi.</p>
    {canNativeInstall && <button type="button" className="btn btn-accent btn-block" onClick={onNativeInstall}><Icon name="download" size={16} /> Install SplitShare now</button>}
    <div className="segmented" role="tablist" aria-label="Choose your device">
      {[['ios', 'iPhone / iPad'], ['android', 'Android'], ['desktop', 'Computer']].map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={platform === id} className={platform === id ? 'is-active' : ''} onClick={() => setPlatform(id)}>{label}</button>)}
    </div>
    {platform === 'ios' && <ol className="install-steps">
      <li>Open SplitShare in <strong>Safari</strong> — not Chrome or an in-app browser.</li>
      <li>Tap the <strong>Share</strong> button in the toolbar.</li>
      <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
      <li>Tap <strong>Add</strong>. SplitShare now opens full-screen from your home screen.</li>
    </ol>}
    {platform === 'android' && <ol className="install-steps">
      <li>Open SplitShare in <strong>Chrome</strong>.</li>
      <li>Tap the <strong>⋮ menu</strong> in the top corner.</li>
      <li>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
      <li>Confirm — SplitShare now opens full-screen from your home screen.</li>
    </ol>}
    {platform === 'desktop' && <ol className="install-steps">
      <li>Open SplitShare in <strong>Chrome or Edge</strong>.</li>
      <li>Click the <strong>install icon</strong> in the address bar — or open the <strong>⋮ menu → Save and share → Install page as app</strong>.</li>
      <li>Confirm — SplitShare opens in its own window, ready for the next dinner.</li>
    </ol>}
  </Modal>;
}

function Welcome({ mode, setMode, form, setForm, onCreate, onJoin, error, onInstall, isInstalled }) {
  const [busy, setBusy] = useState(false);
  const isCreate = mode === 'create';
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try { await (isCreate ? onCreate() : onJoin()); } finally { setBusy(false); }
  };
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  return <div className="welcome-page">
    <header className="topbar"><div className="page topbar-in">
      <Brand />
      <div className="topbar-actions">
        {!isInstalled && <button type="button" className="btn btn-text btn-sm" onClick={onInstall}><Icon name="download" size={16} /><span className="hide-sm">Install app</span></button>}
        <ThemeToggle />
      </div>
    </div></header>
    <main className="page welcome">
      <section className="welcome-copy">
        <span className="eyebrow"><span className="eyebrow-dot" /> Bill splitting, without the group chat math</span>
        <h1 className="display">Good food.<br /><em>Fair share.</em></h1>
        <p className="lede">Snap the receipt, invite your people, and leave the awkward arithmetic to us.</p>
        <ol className="steps">
          <li><span className="step-icon"><Icon name="scan" size={20} /></span><div><strong>Scan</strong><span>Photo, pasted text, or type it in.</span></div></li>
          <li><span className="step-icon"><Icon name="users" size={20} /></span><div><strong>Claim</strong><span>Everyone taps the items they had.</span></div></li>
          <li><span className="step-icon"><Icon name="check" size={20} /></span><div><strong>Settle</strong><span>Tax and service split fairly, paid over InstaPay.</span></div></li>
        </ol>
      </section>
      <form className="card entry" onSubmit={submit} noValidate>
        <div className="segmented" role="tablist" aria-label="Room action">
          <button type="button" role="tab" aria-selected={isCreate} className={isCreate ? 'is-active' : ''} onClick={() => setMode('create')}>Start a split</button>
          <button type="button" role="tab" aria-selected={!isCreate} className={!isCreate ? 'is-active' : ''} onClick={() => setMode('join')}>Join a room</button>
        </div>
        <div className="entry-head">
          <h2>{isCreate ? 'Let’s get the table together.' : 'Someone saved you a seat.'}</h2>
          <p>{isCreate ? 'Start a room and invite everyone with one simple code.' : 'Enter the code your friend sent you to see the shared bill.'}</p>
        </div>
        <div className="form-stack">
          {!isCreate && <Field label="Room code"><input className="input input-code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase().slice(0, 6) })} placeholder="A8K2QF" maxLength={6} autoCapitalize="characters" autoCorrect="off" spellCheck={false} /></Field>}
          <Field label={isCreate ? 'What should we call you' : 'Your name'}><input className="input" value={form.name} onChange={set('name')} placeholder={isCreate ? 'e.g. Mina' : 'e.g. Omar'} autoComplete="nickname" /></Field>
          <div className="field"><span className="field-label">Profile picture</span><EmojiPicker value={form.emoji} onChange={(emoji) => setForm({ ...form, emoji })} /></div>
          {isCreate && <Field label="InstaPay shareable link"><input className="input" value={form.instapayLink} onChange={(event) => setForm({ ...form, instapayLink: event.target.value.trim().slice(0, 200) })} placeholder="https://ipn.eg/S/..." inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>}
          <Field label="InstaPay share code" hint="optional"><input className="input" value={form.instapayShareCode} onChange={(event) => setForm({ ...form, instapayShareCode: event.target.value.slice(0, 32) })} placeholder="e.g. 23bZwC" maxLength={32} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>
        </div>
        {error && <p className="alert" role="alert"><Icon name="alert" size={16} />{error}</p>}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? (isCreate ? 'Creating…' : 'Joining…') : isCreate ? 'Create my room' : 'Enter the room'} {!busy && <Icon name="arrow" size={18} />}</button>
        <p className="fine-print">Your details stay on this device for now. Shared rooms auto-delete from the server after 48 hours.</p>
      </form>
    </main>
    <footer className="page page-foot"><span>Scan · claim · settle</span><span>Built around InstaPay</span></footer>
  </div>;
}

function EmptyReceipt({ onUpload, onManualReceipt, onPasteReceipt }) {
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  return <div className="empty">
    <span className="empty-icon"><Icon name="receipt" size={30} /></span>
    <h2>Put the receipt <em>on the table.</em></h2>
    <p>Take a photo or pick one from your camera roll. We’ll pull out the items and numbers.</p>
    <label className="btn btn-accent btn-lg upload-button"><Icon name="camera" size={18} /> Upload receipt<input type="file" accept="image/*,.txt" onChange={onUpload} /></label>
    <div className="empty-alt">
      <button type="button" className="btn btn-ghost btn-sm" onClick={onManualReceipt}><Icon name="edit" size={15} /> Enter items manually</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPaste(!showPaste)} aria-expanded={showPaste}><Icon name="text" size={15} /> Paste receipt text</button>
    </div>
    {showPaste && <div className="paste">
      <Field label="Paste receipt text"><textarea className="input textarea" value={pasteText} onChange={(event) => setPasteText(event.target.value)} placeholder={'2  Flat white  180\n1  Halloumi toast  240'} rows={5} autoFocus /></Field>
      <button type="button" className="btn btn-primary btn-block" disabled={!pasteText.trim()} onClick={() => onPasteReceipt(pasteText)}>Use pasted text</button>
    </div>}
    <span className="fine-print">JPG, PNG or a clear screenshot</span>
  </div>;
}

function Claimants({ item, participants, viewerId }) {
  const people = (item.assignedTo || []).map((id) => participants.find((person) => person.id === id)).filter(Boolean);
  if (!people.length) return <span className="claimants"><span className="claimants-text">Split by everyone</span></span>;
  return <span className="claimants">
    <span className="avatar-stack">{people.slice(0, 4).map((person) => <Avatar key={person.id} person={person} small />)}</span>
    <span className="claimants-text">{people.map((person) => person.id === viewerId ? 'You' : person.name).join(', ')}</span>
  </span>;
}

function ReceiptEditor({ room, receipt, receiptImage, isParsing, ocrError, viewerId, onUpload, onAnalyze, onManualReceipt, onPasteReceipt, onItemChange, onFeeChange, onAddItem, onRemoveItem, onToggleAssignment }) {
  const subtotal = receipt ? receipt.items.reduce((sum, item) => sum + item.price * item.quantity, 0) : 0;
  const [removeId, setRemoveId] = useState(null);
  const removing = receipt?.items.find((item) => item.id === removeId);
  return <section className="receipt-column" aria-label="Receipt">
    <div className="content-heading">
      <div><span className="kicker">The shared receipt</span><h1>{receipt?.merchant || 'Add your receipt'}</h1></div>
      {receipt && <span className="date-chip">{receipt.date}</span>}
    </div>
    {!receipt && !receiptImage && <EmptyReceipt onUpload={onUpload} onManualReceipt={onManualReceipt} onPasteReceipt={onPasteReceipt} />}
    {receiptImage && <div className={`photo ${isParsing ? 'is-parsing' : ''}`}><img src={receiptImage} alt="Uploaded receipt preview" /><div className="photo-bar"><span>{isParsing ? 'Reading the receipt…' : 'Receipt photo'}</span></div>{isParsing && <span className="scan-line" />}</div>}
    {receiptImage && !receipt && !isParsing && !ocrError && <div className="notice">
      <span className="notice-icon"><Icon name="spark" size={18} /></span>
      <div className="notice-body"><strong>Ready when you are</strong><span>We found a receipt image. Let’s turn it into a split.</span></div>
      <button type="button" className="btn btn-primary" onClick={onAnalyze}>Analyze receipt <Icon name="arrow" size={16} /></button>
    </div>}
    {receiptImage && !receipt && !isParsing && ocrError && <div className="notice notice-error" role="alert">
      <span className="notice-icon"><Icon name="alert" size={18} /></span>
      <div className="notice-body"><strong>Couldn’t read that photo</strong><span>Try again with a clearer shot, paste the text, or enter items manually.</span></div>
      <div className="notice-actions"><button type="button" className="btn btn-primary" onClick={onAnalyze}>Try again</button><button type="button" className="btn btn-ghost" onClick={onManualReceipt}>Enter manually</button></div>
    </div>}
    {isParsing && <div className="notice" role="status" aria-live="polite">
      <span className="loader" />
      <div className="notice-body"><strong>Finding the details</strong><span>Looking for items, quantities, and totals…</span><span className="skeleton" /><span className="skeleton skeleton-short" /></div>
    </div>}
    {receipt && !isParsing && <div className="panel receipt-panel">
      <div className="panel-head">
        <div><h2>Items <span className="count">{receipt.items.length}</span></h2><p className="hint">Tap “Add me” on the items you had. Items nobody claims are split by everyone.</p></div>
        <label className="btn btn-ghost btn-sm upload-button"><Icon name="camera" size={15} /> Replace<input type="file" accept="image/*,.txt" onChange={onUpload} /></label>
      </div>
      {!receipt.items.length && <p className="items-empty">No items yet. Add the first one below.</p>}
      <ul className="items">{receipt.items.map((item) => {
        const claimed = item.assignedTo?.includes(viewerId);
        return <li className="item" key={item.id}>
          <input className="qty" aria-label={`${item.name} quantity`} type="number" inputMode="numeric" min="1" value={item.quantity} onChange={(event) => onItemChange(item.id, 'quantity', Math.max(1, Number(event.target.value)))} />
          <div className="item-main">
            <input className="inline-input item-name" aria-label={`${item.name} name`} value={item.name} placeholder="Item name" onChange={(event) => onItemChange(item.id, 'name', event.target.value)} />
            <Claimants item={item} participants={room.participants} viewerId={viewerId} />
          </div>
          <div className="item-price"><span>EGP</span><input className="inline-input" aria-label={`${item.name} price`} type="number" inputMode="decimal" min="0" step="0.01" value={item.price} onChange={(event) => onItemChange(item.id, 'price', Math.max(0, Number(event.target.value)))} /><button type="button" className="icon-btn icon-btn-sm" onClick={() => setRemoveId(item.id)} aria-label={`Remove ${item.name || 'item'}`}><Icon name="trash" size={15} /></button></div>
          <button type="button" className={`claim ${claimed ? 'is-claimed' : ''}`} onClick={() => onToggleAssignment(item.id, viewerId)} aria-pressed={Boolean(claimed)}><Icon name={claimed ? 'check' : 'plus'} size={14} />{claimed ? 'Added' : 'Add me'}</button>
        </li>;
      })}</ul>
      {removing && <ConfirmDialog title="Remove this item?" confirmLabel="Remove item" onCancel={() => setRemoveId(null)} onConfirm={() => { onRemoveItem(removing.id); setRemoveId(null); }}><strong>{removing.name || 'Unnamed item'}</strong> ({money(removing.price * removing.quantity)}) will be removed for everyone in the room, and everyone’s totals will update.</ConfirmDialog>}
      <button type="button" className="add-row" onClick={onAddItem}><Icon name="plus" size={16} /> Add another item</button>
      <dl className="summary">
        <div className="sum-row"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
        <div className="sum-row"><dt><label htmlFor="fee-tax">Tax</label></dt><dd><span className="money-input"><span>EGP</span><input id="fee-tax" type="number" inputMode="decimal" min="0" step="0.01" value={receipt.tax} onChange={(event) => onFeeChange('tax', event.target.value)} /></span></dd></div>
        <div className="sum-row"><dt><label htmlFor="fee-service">Service</label></dt><dd><span className="money-input"><span>EGP</span><input id="fee-service" type="number" inputMode="decimal" min="0" step="0.01" value={receipt.service} onChange={(event) => onFeeChange('service', event.target.value)} /></span></dd></div>
        <div className="sum-row sum-total"><dt>Total</dt><dd>{money(calculateReceiptTotal(receipt))}</dd></div>
      </dl>
    </div>}
  </section>;
}

function RoomSidebar({ room, shares, viewerId, onCopyInvite, copied, onCopySummary, summaryCopied, summaryCopyError, onAddParticipant, onMarkPaid, onResetPaid, onConfirmPaid, showAddPerson, setShowAddPerson, friends, onSaveFriend, onDeleteFriend, onAddFriendToRoom }) {
  const [newPerson, setNewPerson] = useState('');
  const [newPersonEmoji, setNewPersonEmoji] = useState(DEFAULT_EMOJIS[1]);
  const owner = room.participants.find((person) => person.id === room.ownerId);
  const viewer = room.participants.find((person) => person.id === viewerId);
  const viewerSettlementStatus = getSettlementStatus(viewer);
  const ownerInstapayLink = owner?.instapayLink || owner?.instapayUsername;
  const isHost = viewerId === room.ownerId;
  const guests = room.participants.filter((person) => person.id !== room.ownerId);
  const settledCount = guests.filter((person) => getSettlementStatus(person) === SETTLEMENT_STATUS.CONFIRMED).length;
  const addPerson = () => {
    if (!newPerson.trim()) return;
    onAddParticipant(newPerson, newPersonEmoji);
    setNewPerson('');
    setShowAddPerson(false);
  };
  const myShare = shares[viewerId];
  return <aside className="room-sidebar" aria-label="Room details">
    {room.receipt && <section className="owe" id="your-total" aria-label="Your total">
      <span className="kicker">Your total</span>
      <strong className="owe-amount">{money(myShare?.amount)}</strong>
      <span className="owe-note">includes your share of tax & service</span>
      <dl className="owe-breakdown">
        <div><dt>Items</dt><dd>{money(myShare?.items)}</dd></div>
        <div><dt>Tax + service</dt><dd>{money((myShare?.taxShare || 0) + (myShare?.serviceShare || 0))}</dd></div>
      </dl>
      {!isHost && viewerSettlementStatus === SETTLEMENT_STATUS.UNPAID && <div className="owe-actions">
        {ownerInstapayLink && <a className="btn btn-primary btn-block" href={buildInstapayLink(ownerInstapayLink, owner?.instapayShareCode)} target="_blank" rel="noreferrer"><Icon name="arrow" size={16} /> Pay the host</a>}
        <button type="button" className="btn btn-accent btn-block" onClick={onMarkPaid}><Icon name="check" size={16} /> I’ve paid</button>
      </div>}
      {!isHost && viewerSettlementStatus === SETTLEMENT_STATUS.MARKED_PAID && <div className="owe-actions">
        <p className="owe-status is-pending" role="status">Payment marked. Waiting for the host to confirm.</p>
        <button type="button" className="btn btn-ghost btn-block" onClick={onResetPaid}>Undo paid</button>
      </div>}
      {!isHost && viewerSettlementStatus === SETTLEMENT_STATUS.CONFIRMED && <p className="owe-status is-confirmed" role="status"><Icon name="check" size={16} /> Payment confirmed by the host.</p>}
    </section>}

    <section className="invite">
      <div className="invite-top"><span className="kicker">Room invite</span><span className="live-dot">Live</span></div>
      <p>Send this code to your table so everyone can join.</p>
      <button type="button" className={`invite-code ${copied ? 'is-copied' : ''}`} onClick={onCopyInvite} aria-label="Copy invite code"><span>{room.code.slice(0, 3)}</span><strong>{room.code.slice(3)}</strong></button>
      <div className="invite-actions">
        <button type="button" className={`invite-btn ${copied ? 'is-copied' : ''}`} onClick={onCopyInvite} aria-live="polite"><Icon name={copied ? 'check' : 'share'} size={15} /> {copied ? 'Code copied' : 'Copy code'}</button>
        <button type="button" className={`invite-btn ${summaryCopied ? 'is-copied' : ''} ${summaryCopyError ? 'is-error' : ''}`} onClick={onCopySummary} aria-live="polite"><Icon name={summaryCopied ? 'check' : summaryCopyError ? 'alert' : 'copy'} size={15} /> {summaryCopied ? 'Summary copied' : summaryCopyError ? 'Copy unavailable' : 'Copy summary'}</button>
      </div>
    </section>

    <section className="panel side-panel" aria-labelledby="people-heading">
      <div className="side-head"><div><span className="kicker">At the table{guests.length ? ` · ${settledCount}/${guests.length} settled` : ''}</span><h2 id="people-heading">People <span className="count">{room.participants.length}</span></h2></div><button type="button" className="icon-btn icon-btn-outline" onClick={() => setShowAddPerson(!showAddPerson)} aria-label={showAddPerson ? 'Close add person form' : 'Add friend'} aria-expanded={showAddPerson}><Icon name={showAddPerson ? 'x' : 'plus'} /></button></div>
      {showAddPerson && <form className="mini-form" onSubmit={(event) => { event.preventDefault(); addPerson(); }}>
        <div className="mini-form-row"><input className="input" autoFocus value={newPerson} onChange={(event) => setNewPerson(event.target.value)} placeholder="Friend’s name" aria-label="Friend’s name" /><button type="submit" className="btn btn-primary btn-icon" aria-label="Save friend" disabled={!newPerson.trim()}><Icon name="check" size={16} /></button></div>
        <EmojiPicker compact value={newPersonEmoji} onChange={setNewPersonEmoji} />
      </form>}
      <ul className="people">{room.participants.map((person) => {
        const status = getSettlementStatus(person);
        const isOwner = person.id === room.ownerId;
        return <li className="person" key={person.id}>
          <Avatar person={person} />
          <div className="person-main"><strong>{person.name}{person.id === viewerId && <span className="you-tag"> (you)</span>}</strong>{isOwner ? <span className="badge">Host</span> : status === SETTLEMENT_STATUS.CONFIRMED ? <span className="badge badge-success"><Icon name="check" size={11} /> Confirmed</span> : status === SETTLEMENT_STATUS.MARKED_PAID ? <span className="badge badge-pending">Marked paid</span> : <span className="badge badge-muted">Not paid</span>}</div>
          <div className="person-side">
            {room.receipt && <span className="person-amount">{money(shares[person.id]?.amount)}</span>}
            {isHost && !isOwner && status === SETTLEMENT_STATUS.MARKED_PAID && <button type="button" className="btn btn-accent btn-sm" onClick={() => onConfirmPaid(person.id)}>Confirm payment</button>}
          </div>
        </li>;
      })}</ul>
    </section>

    <FriendsPanel friends={friends} room={room} onSave={onSaveFriend} onDelete={onDeleteFriend} onAddToRoom={onAddFriendToRoom} />
  </aside>;
}

function FriendsPanel({ friends, room, onSave, onDelete, onAddToRoom }) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', instapayLink: '' });
  const [formError, setFormError] = useState('');
  const [removeId, setRemoveId] = useState(null);
  const removing = friends.find((friend) => friend.id === removeId);

  const resetForm = () => { setForm({ name: '', instapayLink: '' }); setFormError(''); setEditingId(null); setShowForm(false); };
  const startEdit = (friend) => { setForm({ name: friend.name, instapayLink: friend.instapayLink }); setFormError(''); setEditingId(friend.id); setShowForm(true); };
  const submit = () => {
    const name = form.name.trim();
    const instapayLink = form.instapayLink.trim();
    if (!name || !instapayLink) return setFormError('Add your friend’s name and InstaPay shareable link.');
    if (!isValidInstapayLink(instapayLink)) return setFormError('Enter a valid InstaPay shareable link.');
    onSave({ name, instapayLink }, editingId);
    resetForm();
  };

  return <section className="panel side-panel" aria-labelledby="friends-heading">
    {removing && <ConfirmDialog title="Remove this friend?" confirmLabel="Remove friend" onCancel={() => setRemoveId(null)} onConfirm={() => { onDelete(removing.id); if (editingId === removing.id) resetForm(); setRemoveId(null); }}><strong>{removing.name}</strong> will be removed from your saved friends on this device. People already in the room stay.</ConfirmDialog>}
    <div className="side-head"><div><span className="kicker">Your local list</span><h2 id="friends-heading">Friends <span className="count">{friends.length}</span></h2></div><button type="button" className="icon-btn icon-btn-outline" onClick={() => showForm ? resetForm() : setShowForm(true)} aria-label={showForm ? 'Close friend form' : 'Add saved friend'} aria-expanded={showForm}><Icon name={showForm ? 'x' : 'plus'} /></button></div>
    {showForm && <form className="mini-form" onSubmit={(event) => { event.preventDefault(); submit(); }} aria-label={editingId ? 'Edit saved friend' : 'Add saved friend'}>
      <Field label="Name"><input className="input" autoFocus value={form.name} onChange={(event) => { setForm({ ...form, name: event.target.value }); setFormError(''); }} placeholder="Friend’s name" /></Field>
      <Field label="InstaPay link"><input className="input" value={form.instapayLink} onChange={(event) => { setForm({ ...form, instapayLink: event.target.value.trim().slice(0, 200) }); setFormError(''); }} placeholder="https://ipn.eg/S/..." inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={formError ? 'friend-form-error' : undefined} aria-invalid={Boolean(formError)} /></Field>
      {formError && <p id="friend-form-error" className="alert" role="alert"><Icon name="alert" size={16} />{formError}</p>}
      <div className="form-actions"><button type="submit" className="btn btn-primary">{editingId ? 'Save changes' : 'Save friend'}</button><button type="button" className="btn btn-text" onClick={resetForm}>Cancel</button></div>
    </form>}
    {friends.length ? <ul className="friends">{friends.map((friend) => {
      const added = room.participants.some((person) => person.name === friend.name && (person.instapayLink || person.instapayUsername) === friend.instapayLink);
      return <li className="friend" key={friend.id}>
        <Avatar person={friend} small />
        <div className="friend-details"><strong>{friend.name}</strong><span title={friend.instapayLink}>{friend.instapayLink}</span></div>
        <div className="friend-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAddToRoom(friend)} disabled={added}>{added ? 'In room' : 'Add'}</button>
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => startEdit(friend)} aria-label={`Edit ${friend.name}`}><Icon name="edit" size={15} /></button>
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => setRemoveId(friend.id)} aria-label={`Delete ${friend.name}`}><Icon name="trash" size={15} /></button>
        </div>
      </li>;
    })}</ul> : <p className="hint side-empty">Save people you split with often. They stay on this device only.</p>}
  </section>;
}

function RoomView({ state, onLogout, onUpload, onAnalyze, onManualReceipt, onPasteReceipt, isParsing, ocrError, receiptImage, onItemChange, onFeeChange, onAddItem, onRemoveItem, onToggleAssignment, onCopyInvite, copied, onCopySummary, summaryCopied, summaryCopyError, onAddParticipant, onMarkPaid, onResetPaid, onConfirmPaid, onSaveFriend, onDeleteFriend, onAddFriendToRoom, onSaveProfile, syncError, onInstall, isInstalled }) {
  const { room, profile } = state;
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [profileForm, setProfileForm] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const shares = useMemo(() => calculateShares(room.receipt, room.participants.map((person) => person.id)), [room.receipt, room.participants]);
  const viewer = room.participants.find((person) => person.id === profile.id) || room.participants.find((person) => person.name === profile.name) || room.participants[0];
  const openProfile = () => { setProfileForm({ name: profile.name, instapayShareCode: profile.instapayShareCode || '', emoji: profile.emoji || DEFAULT_EMOJIS[0] }); setProfileError(''); };
  const closeProfile = () => setProfileForm(null);
  const saveProfile = () => {
    const name = profileForm.name.trim();
    const instapayShareCode = profileForm.instapayShareCode.trim();
    if (!name) return setProfileError('Add your name to continue.');
    if (!isValidInstapayShareCode(instapayShareCode)) return setProfileError('Use 1–32 letters or numbers for the share code.');
    onSaveProfile({ name, instapayShareCode, emoji: profileForm.emoji });
    setProfileForm(null);
  };
  const scrollToTotal = () => document.getElementById('your-total')?.scrollIntoView({ block: 'start' });
  return <div className="room-page">
    <header className="topbar"><div className="page topbar-in">
      <Brand />
      <button type="button" className={`room-chip ${copied ? 'is-copied' : ''}`} onClick={onCopyInvite} aria-label={`Room ${room.code}. Copy invite code`} title="Copy invite code"><span className={`status-dot ${syncError ? 'is-error' : ''}`} /><span className="room-chip-label">Room</span><strong>{room.code}</strong><Icon name={copied ? 'check' : 'copy'} size={14} /></button>
      <div className="topbar-actions">
        {!isInstalled && <button type="button" className="btn btn-text btn-sm" onClick={onInstall} aria-label="Install app"><Icon name="download" size={16} /><span className="hide-sm">Install</span></button>}
        <button type="button" className="btn btn-text btn-sm" onClick={() => setConfirmLeave(true)} aria-label="Leave room"><Icon name="logout" size={16} /><span className="hide-sm">Leave</span></button>
        <ThemeToggle />
        <button type="button" className="avatar-button" onClick={openProfile} aria-label="Edit profile" aria-haspopup="dialog" aria-expanded={Boolean(profileForm)}><Avatar person={viewer} small /></button>
      </div>
    </div></header>
    {syncError && <div className="page"><div className="banner" role="status"><Icon name="alert" size={16} />{syncError}</div></div>}
    {confirmLeave && <ConfirmDialog title="Leave this room?" icon="logout" danger={false} confirmLabel="Leave room" onCancel={() => setConfirmLeave(false)} onConfirm={onLogout}>You’ll leave room <strong>{room.code}</strong> on this device. Rejoining with the code adds you as a new person, and the room keeps everything as it is now.</ConfirmDialog>}
    {profileForm && <Modal label="Edit profile" onClose={closeProfile}>
      <ModalHead kicker="Your profile" title="Edit profile" onClose={closeProfile} />
      <form className="form-stack" onSubmit={(event) => { event.preventDefault(); saveProfile(); }}>
        <Field label="Name"><input className="input" autoFocus value={profileForm.name} onChange={(event) => { setProfileForm({ ...profileForm, name: event.target.value }); setProfileError(''); }} /></Field>
        <div className="field"><span className="field-label">Profile picture</span><EmojiPicker value={profileForm.emoji} onChange={(emoji) => setProfileForm({ ...profileForm, emoji })} /></div>
        <Field label="InstaPay share code" hint="optional"><input className="input" value={profileForm.instapayShareCode} onChange={(event) => { setProfileForm({ ...profileForm, instapayShareCode: event.target.value.slice(0, 32) }); setProfileError(''); }} placeholder="e.g. 23bZwC" maxLength={32} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={profileError ? 'profile-form-error' : undefined} aria-invalid={Boolean(profileError)} /></Field>
        {profileError && <p id="profile-form-error" className="alert" role="alert"><Icon name="alert" size={16} />{profileError}</p>}
        <div className="form-actions"><button type="submit" className="btn btn-primary">Save profile</button><button type="button" className="btn btn-text" onClick={closeProfile}>Cancel</button></div>
      </form>
    </Modal>}

    <main className="page room-layout">
      <ReceiptEditor room={room} receipt={room.receipt} receiptImage={receiptImage} isParsing={isParsing} ocrError={ocrError} viewerId={viewer.id} onUpload={onUpload} onAnalyze={onAnalyze} onManualReceipt={onManualReceipt} onPasteReceipt={onPasteReceipt} onItemChange={onItemChange} onFeeChange={onFeeChange} onAddItem={onAddItem} onRemoveItem={onRemoveItem} onToggleAssignment={onToggleAssignment} />
      <RoomSidebar room={room} shares={shares} viewerId={viewer.id} onCopyInvite={onCopyInvite} copied={copied} onCopySummary={onCopySummary} summaryCopied={summaryCopied} summaryCopyError={summaryCopyError} onAddParticipant={onAddParticipant} onMarkPaid={() => onMarkPaid(viewer.id)} onResetPaid={() => onResetPaid(viewer.id)} onConfirmPaid={onConfirmPaid} showAddPerson={showAddPerson} setShowAddPerson={setShowAddPerson} friends={state.friends} onSaveFriend={onSaveFriend} onDeleteFriend={onDeleteFriend} onAddFriendToRoom={onAddFriendToRoom} />
    </main>
    <footer className="page page-foot"><span>SplitShare</span><span>Fair shares, good company.</span></footer>
    {room.receipt && <div className="total-bar"><div><span className="kicker">Your total</span><strong>{money(shares[viewer.id]?.amount)}</strong></div><button type="button" className="btn btn-primary btn-sm" onClick={scrollToTotal}>Details <Icon name="arrow" size={15} /></button></div>}
  </div>;
}

export default function App() {
  const [state, setState] = useState(() => getStoredState());
  const [mode, setMode] = useState('create');
  const [form, setForm] = useState(() => { const profile = getStoredState().profile; return { name: profile?.name || '', instapayLink: profile?.instapayLink || profile?.instapayUsername || '', instapayShareCode: profile?.instapayShareCode || '', code: '', emoji: profile?.emoji || DEFAULT_EMOJIS[0] }; });
  const [error, setError] = useState('');
  const [receiptImage, setReceiptImage] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const [ocrError, setOcrError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const [summaryCopyError, setSummaryCopyError] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);
  const stateRef = useRef(state);
  const syncQueueRef = useRef(Promise.resolve());
  const dirtyRoomRef = useRef(null);
  const syncRetryRef = useRef(null);
  const syncErrorMessage = (error) => error?.status === 404 ? 'Room not found on sync server.' : error?.status === 410 ? 'This room expired after 48 hours. Start a new split.' : 'Sync server unavailable.';

  useEffect(() => { stateRef.current = state; }, [state]);
  useEffect(() => {
    const onPrompt = (event) => { event.preventDefault(); setInstallPrompt(event); };
    const onInstalled = () => { setIsInstalled(true); setInstallPrompt(null); setShowInstallGuide(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (outcome === 'accepted') { setShowInstallGuide(false); return; }
    }
    setShowInstallGuide(true);
  };

  useEffect(() => {
    const code = state.room?.code;
    if (!code) return undefined;
    let active = true;
    let fallbackTimer = null;
    let eventSequence = 0;
    const applyRoom = (room) => {
      if (!active || room?.code !== code || dirtyRoomRef.current || stateRef.current.room?.code !== code) return;
      if (JSON.stringify(room) !== JSON.stringify(stateRef.current.room)) {
        const next = { ...stateRef.current, room };
        stateRef.current = next;
        setState(next);
        saveStoredState(next);
      }
    };
    const pullRoom = async (sequence = eventSequence) => {
      if (dirtyRoomRef.current) return;
      try {
        const room = await getRemoteRoom(code);
        if (!active || sequence !== eventSequence) return;
        applyRoom(room);
        setSyncError('');
      } catch (error) {
        if (active) setSyncError(syncErrorMessage(error));
      }
    };
    const clearFallback = () => {
      if (!fallbackTimer) return;
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    };
    const startFallback = () => {
      if (fallbackTimer) return;
      pullRoom();
      fallbackTimer = setInterval(pullRoom, 2000);
    };
    let closeChannel;
    try {
      closeChannel = subscribeToRoom(code, {
        onOpen: () => {
          clearFallback();
          setSyncError('');
          pullRoom(eventSequence);
        },
        onRoom: (room) => {
          eventSequence += 1;
          applyRoom(room);
        },
        onError: () => {
          if (!active) return;
          setSyncError('Sync server unavailable.');
          startFallback();
        },
      });
    } catch {
      startFallback();
    }
    return () => { active = false; clearFallback(); closeChannel?.(); };
  }, [state.room?.code]);

  const queueRemoteRoom = (room) => {
    dirtyRoomRef.current = room;
    const request = syncQueueRef.current.then(() => updateRemoteRoom(room));
    syncQueueRef.current = request.catch(() => {});
    request.then(() => {
      if (JSON.stringify(dirtyRoomRef.current) === JSON.stringify(room)) {
        dirtyRoomRef.current = null;
        if (syncRetryRef.current) clearTimeout(syncRetryRef.current);
        syncRetryRef.current = null;
      }
      setSyncError('');
    }, (error) => {
      const isCurrentRoom = JSON.stringify(dirtyRoomRef.current) === JSON.stringify(room);
      setSyncError(syncErrorMessage(error));
      if (error?.status === 404 || error?.status === 410) {
        if (isCurrentRoom) dirtyRoomRef.current = null;
        return;
      }
      if (JSON.stringify(dirtyRoomRef.current) === JSON.stringify(room) && !syncRetryRef.current) {
        syncRetryRef.current = setTimeout(() => {
          syncRetryRef.current = null;
          if (JSON.stringify(dirtyRoomRef.current) === JSON.stringify(room)) queueRemoteRoom(room);
        }, 2000);
      }
    });
  };

  const updateRoom = (updater) => {
    const next = { ...stateRef.current, room: updater(stateRef.current.room) };
    stateRef.current = next;
    saveStoredState(next);
    setState(next);
    queueRemoteRoom(next.room);
  };

  const updateFriends = (friends) => {
    const next = { ...stateRef.current, friends };
    stateRef.current = next;
    saveStoredState(next);
    setState(next);
  };

  const handleCreate = async () => {
    if (!form.name.trim() || !form.instapayLink.trim()) return setError('Add your name and InstaPay shareable link to continue.');
    if (!isValidInstapayShareCode(form.instapayShareCode)) return setError('Use 1–32 letters or numbers for the share code.');
    let link;
    try { const url = new URL(form.instapayLink.trim()); if (!isValidInstapayLink(form.instapayLink)) throw new Error(); link = url.href; } catch { return setError('Enter a valid InstaPay shareable link.'); }
    const profile = { name: form.name.trim(), instapayLink: link, instapayShareCode: form.instapayShareCode.trim(), emoji: form.emoji };
    const savedState = { ...stateRef.current, profile };
    stateRef.current = savedState;
    saveStoredState(savedState);
    try {
      let room = null;
      for (let attempt = 0; attempt < 3 && !room; attempt += 1) {
        try {
          room = await createRemoteRoom(createRoom(profile));
        } catch (error) {
          if (error?.status !== 409 || attempt === 2) throw error;
        }
      }
      const nextState = { ...stateRef.current, profile: { ...profile, id: room.ownerId }, room };
      stateRef.current = nextState;
      saveStoredState(nextState);
      setState(nextState);
    } catch {
      setError('Could not reach the sync server. Start it and try again.');
    }
  };

  const handleJoin = async () => {
    if (!form.name.trim() || form.code.length !== 6) return setError('Add your name and the six-character room code.');
    if (!isValidInstapayShareCode(form.instapayShareCode)) return setError('Use 1–32 letters or numbers for the share code.');
    const profile = { name: form.name.trim(), instapayLink: stateRef.current.profile?.instapayLink || '', instapayShareCode: form.instapayShareCode.trim(), emoji: form.emoji };
    try {
      const room = await getRemoteRoom(form.code.toUpperCase());
      const joinedRoom = joinRoom(room, profile);
      const nextState = { ...stateRef.current, profile: { ...profile, id: joinedRoom.participants.at(-1).id }, room: await updateRemoteRoom(joinedRoom) };
      stateRef.current = nextState;
      saveStoredState(nextState);
      setState(nextState);
    } catch (error) {
      setError(error.message === 'Room not found.' ? 'That room code does not exist.' : 'Could not reach the sync server. Try again.');
    }
  };

  const handleUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setOcrError(false);
    const reader = new FileReader();
    reader.onload = () => setReceiptImage(reader.result);
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    setIsParsing(true);
    setOcrError(false);
    let text = pendingFile?.type === 'text/plain' ? await pendingFile.text() : '';
    let failed = false;
    if (pendingFile?.type.startsWith('image/')) {
      try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        const result = await worker.recognize(pendingFile);
        text = result.data.text;
        await worker.terminate();
      } catch {
        failed = true;
        text = '';
      }
    }
    if (failed || !text.trim()) {
      setOcrError(true);
      setIsParsing(false);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
    const receipt = parseReceiptText(text);
    updateRoom((room) => ({ ...room, receipt }));
    setIsParsing(false);
  };
  const handlePasteReceipt = (text) => {
    setReceiptImage('');
    setPendingFile(null);
    setOcrError(false);
    updateRoom((room) => ({ ...room, receipt: parseReceiptText(text) }));
  };

  const updateReceipt = (updater) => updateRoom((room) => ({ ...room, receipt: updater(room.receipt) }));
  const handleItemChange = (id, key, value) => updateReceipt((receipt) => ({ ...receipt, items: receipt.items.map((item) => item.id === id ? { ...item, [key]: value } : item) }));
  const handleFeeChange = (key, value) => updateReceipt((receipt) => ({ ...receipt, [key]: Math.max(0, Number(value)) }));
  const handleManualReceipt = () => { setReceiptImage(''); setPendingFile(null); setOcrError(false); updateRoom((room) => ({ ...room, receipt: { merchant: 'Manual receipt', date: 'Today', items: [], subtotal: 0, tax: 0, service: 0, total: 0 } })); };
  const handleAddItem = () => updateReceipt((receipt) => ({ ...receipt, items: [...receipt.items, { id: `item-${Date.now()}`, name: '', quantity: 1, price: 0, assignedTo: [] }] }));
  const handleRemoveItem = (id) => updateReceipt((receipt) => ({ ...receipt, items: receipt.items.filter((item) => item.id !== id) }));
  const handleToggleAssignment = (id, participantId) => updateReceipt((receipt) => ({ ...receipt, items: receipt.items.map((item) => {
    if (item.id !== id) return item;
    const assignedTo = item.assignedTo?.length ? item.assignedTo : [];
    return { ...item, assignedTo: assignedTo.includes(participantId) ? assignedTo.filter((id) => id !== participantId) : [...assignedTo, participantId] };
  }) }));
  const handleMarkPaid = (participantId) => updateRoom((room) => markParticipantPaid(room, participantId));
  const handleResetPaid = (participantId) => updateRoom((room) => resetParticipantPaid(room, participantId));
  const handleConfirmPaid = (participantId) => { if (stateRef.current.room?.ownerId !== stateRef.current.profile?.id) return; updateRoom((room) => confirmParticipantPaid(room, participantId)); };
  const handleCopyInvite = async () => {
    try {
      if (!navigator.clipboard || !stateRef.current.room) return;
      await navigator.clipboard.writeText(stateRef.current.room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  const handleCopySummary = async () => {
    setSummaryCopyError(false);
    try {
      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(buildRoomSummary(stateRef.current.room));
      setSummaryCopied(true);
      setTimeout(() => setSummaryCopied(false), 1800);
    } catch {
      setSummaryCopyError(true);
      setTimeout(() => setSummaryCopyError(false), 3000);
    }
  };
  const handleAddParticipant = (name, emoji) => updateRoom((room) => joinRoom(room, { name, instapayLink: '', emoji }));
  const handleSaveFriend = (friend, friendId) => updateFriends(friendId ? updateFriend(stateRef.current.friends, friendId, friend) : [...stateRef.current.friends, createFriend(friend)]);
  const handleDeleteFriend = (friendId) => updateFriends(removeFriend(stateRef.current.friends, friendId));
  const handleAddFriendToRoom = (friend) => updateRoom((room) => joinRoom(room, friend));
  const handleSaveProfile = (changes) => {
    const current = stateRef.current;
    const profile = { ...current.profile, ...changes };
    stateRef.current = { ...current, profile };
    saveStoredState(stateRef.current);
    setState(stateRef.current);
    const participant = current.room?.participants.find((person) => person.id === current.profile.id) || current.room?.participants.find((person) => person.name === current.profile.name);
    if (!participant) return;
    updateRoom((room) => ({ ...room, participants: room.participants.map((person) => person.id === participant.id ? { ...person, name: profile.name, instapayShareCode: profile.instapayShareCode, emoji: profile.emoji, initials: profile.name.split(/\s+/).map((word) => word[0]).join('').slice(0, 2).toUpperCase() } : person) }));
  };
  const handleLogout = () => { const cleared = { ...stateRef.current, room: null }; dirtyRoomRef.current = null; if (syncRetryRef.current) clearTimeout(syncRetryRef.current); syncRetryRef.current = null; stateRef.current = cleared; saveStoredState(cleared); setState(cleared); setSyncError(''); setReceiptImage(''); setPendingFile(null); setCopied(false); setSummaryCopied(false); setSummaryCopyError(false); setForm({ name: cleared.profile?.name || '', instapayLink: cleared.profile?.instapayLink || '', instapayShareCode: cleared.profile?.instapayShareCode || '', code: '', emoji: cleared.profile?.emoji || DEFAULT_EMOJIS[0] }); };

  const installGuide = showInstallGuide && <InstallGuide canNativeInstall={Boolean(installPrompt)} onNativeInstall={handleInstallClick} onClose={() => setShowInstallGuide(false)} />;
  if (!state.profile || !state.room) return <><Welcome mode={mode} setMode={(nextMode) => { setMode(nextMode); setError(''); }} form={form} setForm={setForm} onCreate={handleCreate} onJoin={handleJoin} error={error} onInstall={handleInstallClick} isInstalled={isInstalled} />{installGuide}</>;
  return <><RoomView state={state} onLogout={handleLogout} onUpload={handleUpload} onAnalyze={handleAnalyze} onManualReceipt={handleManualReceipt} onPasteReceipt={handlePasteReceipt} isParsing={isParsing} ocrError={ocrError} receiptImage={receiptImage} onItemChange={handleItemChange} onFeeChange={handleFeeChange} onAddItem={handleAddItem} onRemoveItem={handleRemoveItem} onToggleAssignment={handleToggleAssignment} onCopyInvite={handleCopyInvite} copied={copied} onCopySummary={handleCopySummary} summaryCopied={summaryCopied} summaryCopyError={summaryCopyError} onAddParticipant={handleAddParticipant} onMarkPaid={handleMarkPaid} onResetPaid={handleResetPaid} onConfirmPaid={handleConfirmPaid} onSaveFriend={handleSaveFriend} onDeleteFriend={handleDeleteFriend} onAddFriendToRoom={handleAddFriendToRoom} onSaveProfile={handleSaveProfile} syncError={syncError} onInstall={handleInstallClick} isInstalled={isInstalled} />{installGuide}</>;
}
