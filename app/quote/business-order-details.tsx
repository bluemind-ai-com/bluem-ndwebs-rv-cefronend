import { useState } from "react";
import { Plus, X } from "lucide-react";
import { businessOrderCopy } from "./business-order-copy";
import styles from "./business-order-details.module.css";

export type BusinessPreferences = {
  pages: string[]; otherPages: string[]; help: boolean; style: string; palette: string;
  domain: string; domainUrl: string; logo: string; note: string;
  otherDraft: string; showOther: boolean;
};
export const emptyBusinessPreferences: BusinessPreferences = { pages: [], otherPages: [], help: false, style: "choose", palette: "choose", domain: "", domainUrl: "", logo: "", note: "", otherDraft: "", showOther: false };
const pageIds = ["Home", "About Us", "Services", "Booking", "Team", "Pricing", "Gallery", "Reviews", "FAQ", "Contact Us"];
const styleIds = ["simple", "modern", "classic", "choose"];
const paletteIds = ["navy-sky", "forest-mint", "charcoal-rose", "choose"];
const paletteColors = [["#142d4e", "#b3dcf2"], ["#245646", "#c2dfd0"], ["#34343d", "#e6bac9"]];

type Props = {
  locale: "en" | "sv" | "ar"; packageName: string; phase: "details" | "email";
  name: string; business: string; email: string; phone: string;
  onIdentity: (field: "name" | "business" | "email" | "phone", value: string) => void;
  value: BusinessPreferences; onChange: (value: BusinessPreferences) => void;
  error: string; sending: boolean; verifying: boolean; verified: boolean; code: string; cooldown: number; preview: boolean;
  onCode: (code: string) => void; onSend: () => void; onVerify: () => void;
  onPrevious: () => void; onEditEmail: () => void; onPayment: () => void;
};

export default function BusinessOrderDetails(p: Props) {
  const c = businessOrderCopy[p.locale];
  const [validation, setValidation] = useState("");
  const other = p.value.otherDraft;
  const showOther = p.value.showOther;
  const setOther = (value: string) => update("otherDraft", value);
  const setShowOther = (value: boolean) => update("showOther", value);
  const count = p.value.pages.length + p.value.otherPages.length;
  const update = <K extends keyof BusinessPreferences>(key: K, value: BusinessPreferences[K]) => p.onChange({ ...p.value, [key]: value });
  const addOther = () => p.onChange({ ...p.value, otherPages: [...p.value.otherPages, other.trim()], otherDraft: "" });
  const error = validation || p.error;
  return <div className={styles.root} data-no-translate dir={p.locale === "ar" ? "rtl" : "ltr"}>
    <h2 id="checkout-title">{p.phase === "details" ? c.title : p.verified ? c.verified : c.check}</h2>
    <p className={styles.package}>{p.packageName}</p>
    {p.phase === "details" ? <form noValidate onSubmit={event => {
      event.preventDefault();
      if (!p.name.trim() || !p.business.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())) { setValidation(c.required); return; }
      setValidation("");
      if (showOther && other.trim() && count < 12 && !p.value.otherPages.includes(other.trim())) addOther();
      p.onSend();
    }}>
      <fieldset disabled={p.sending} className={styles.identity}><div className={styles.fields}>
        {([['name', c.name, p.name, 'name'], ['business', c.business, p.business, 'organization'], ['email', c.email, p.email, 'email'], ['phone', c.phone, p.phone, 'tel']] as const).map(([field, label, value, autoComplete]) => <label key={field}>{label}<input required={field !== "phone"} type={field === "email" ? "email" : field === "phone" ? "tel" : "text"} autoComplete={autoComplete} maxLength={field === "email" ? 320 : 160} dir={field === "email" || field === "phone" ? "ltr" : "auto"} value={value} onChange={event => { setValidation(""); p.onIdentity(field, event.target.value); }} /></label>)}
      </div></fieldset>
      <fieldset><legend>{c.pages}</legend>
        <p className={styles.counter} aria-live="polite">{count} {c.count}</p>
        <div className={styles.pages}>{pageIds.map((id, i) => <label key={id}><input type="checkbox" checked={p.value.pages.includes(id)} disabled={count >= 12 && !p.value.pages.includes(id)} onChange={event => update("pages", event.target.checked ? [...p.value.pages, id] : p.value.pages.filter(page => page !== id))} />{c.pageNames[i]}</label>)}</div>
        {p.value.otherPages.map(name => <div className={styles.customPage} key={name}><span dir="auto">{name}</span><button type="button" className={styles.icon} aria-label={`${c.remove} ${name}`} onClick={() => update("otherPages", p.value.otherPages.filter(page => page !== name))}><X size={18}/></button></div>)}
        <label className={styles.check}><input type="checkbox" checked={showOther} onChange={event => setShowOther(event.target.checked)}/>{c.other}</label>
        {showOther && <div className={styles.other}><label>{c.otherName}<input value={other} maxLength={80} dir="auto" onChange={event => setOther(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); if (other.trim() && count < 12 && !p.value.otherPages.includes(other.trim())) addOther(); } }} /></label><button type="button" className={styles.icon} aria-label={c.add} disabled={!other.trim() || count >= 12 || p.value.otherPages.includes(other.trim())} onClick={addOther}><Plus size={20}/></button></div>}
        <label className={styles.check}><input type="checkbox" checked={p.value.help} onChange={event => update("help", event.target.checked)}/>{c.help}</label>
      </fieldset>
      <details className={styles.preferences}><summary>{c.preferences}</summary>
        <fieldset><legend>{c.style}</legend><div className={styles.choices}>{styleIds.map((id, i) => <label key={id} className={styles.styleChoice} data-style={id}><input type="radio" name="business-style" checked={p.value.style === id} onChange={() => update("style", id)}/><span aria-hidden="true" className={styles.stylePreview}/>{c.styles[i]}</label>)}</div></fieldset>
        <fieldset><legend>{c.colors}</legend><div className={styles.choices}>{paletteIds.map((id, i) => <label key={id}><input type="radio" name="business-colors" checked={p.value.palette === id} onChange={() => update("palette", id)}/>{i < 3 && <span className={styles.swatches} aria-hidden="true">{paletteColors[i].map(color => <span key={color} style={{ background: color }}/>)}</span>}{c.palettes[i]}</label>)}</div></fieldset>
        <fieldset><legend>{c.domain}</legend><div className={styles.choices}>{[c.yes, c.no, c.unsure].map((label, i) => <label key={label}><input type="radio" name="business-domain" checked={p.value.domain === ["yes", "no", "unsure"][i]} onChange={() => update("domain", ["yes", "no", "unsure"][i])}/>{label}</label>)}</div></fieldset>
        {p.value.domain === "yes" && <label>{c.domainUrl}<input dir="ltr" inputMode="url" maxLength={250} value={p.value.domainUrl} onChange={event => update("domainUrl", event.target.value)}/></label>}
        <fieldset><legend>{c.logo}</legend><div className={styles.choices}>{[c.yes, c.no].map((label, i) => <label key={label}><input type="radio" name="business-logo" checked={p.value.logo === ["yes", "no"][i]} onChange={() => update("logo", ["yes", "no"][i])}/>{label}</label>)}</div></fieldset>
        <label>{c.note}<textarea rows={3} maxLength={500} dir="auto" value={p.value.note} onChange={event => update("note", event.target.value)}/></label>
      </details>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.primary} type="submit" disabled={p.sending}>{p.sending ? c.sending : c.send}</button>
      <button className={styles.link} type="button" disabled={p.sending} onClick={p.onPrevious}>{c.previous}</button>
    </form> : <div className={styles.verification}>
      <p>{!p.verified && c.sent} <bdi>{p.email}</bdi></p>
      {p.preview && <p>{c.preview}</p>}
      {p.verified ? <button className={styles.primary} type="button" onClick={p.onPayment}>{c.payment}</button> : <form onSubmit={event => { event.preventDefault(); p.onVerify(); }}>
        <label>{c.code}<input autoFocus autoComplete="one-time-code" inputMode="numeric" dir="ltr" value={p.code} onChange={event => p.onCode(event.target.value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776)).replace(/\D/g, "").slice(0, 6))} /></label>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.primary} type="submit" disabled={p.verifying || p.sending || p.code.length !== 6}>{p.verifying ? c.verifying : c.confirm}</button>
        <div className={styles.actions}><button className={styles.link} type="button" disabled={p.verifying || p.sending} onClick={p.onEditEmail}>{c.edit}</button><button className={styles.link} type="button" disabled={p.cooldown > 0 || p.sending || p.verifying} onClick={p.onSend}>{p.sending ? c.sending : p.cooldown > 0 ? `${c.wait} ${p.cooldown}${c.seconds}` : c.resend}</button></div>
      </form>}
      <button className={styles.link} type="button" disabled={p.verifying || p.sending} onClick={p.onPrevious}>{c.previous}</button>
    </div>}
  </div>;
}
