import { useRef } from 'react';
import { X } from 'lucide-react';

const terms = [
  ['About StartupPilot', 'StartupPilot is a university project for startup planning and business idea evaluation. Features may change during development. Only functionality currently available in the application is provided.'],
  ['Your account', 'Provide accurate account information, keep your password and access tokens private, and do not use another person’s account without permission.'],
  ['Acceptable use', 'Do not use StartupPilot for unlawful activities, submit content you have no right to use, attempt unauthorized access, disrupt the service, or bypass security controls.'],
  ['Submitted content', 'You retain any rights you hold in your submitted content. You authorize StartupPilot to process it as necessary to provide the features you choose to use. Do not submit another person’s personal information or confidential business material.'],
  ['AI features', 'AI-generated scores, plans, and recommendations may contain errors or unsupported assumptions. Verify significant claims independently. Outputs do not guarantee business success or replace professional advice.'],
  ['Availability', 'As a development project, StartupPilot may experience interruptions, changes, or data loss. Keep independent copies of important work.'],
  ['Project status', 'These documents describe a school-project prototype. Operator contact details, an effective date, and arrangements for broader use have not yet been established. Material changes should be communicated before they apply.'],
];
const privacy = [
  ['Account information', 'StartupPilot stores your name, normalized email address, salted password hash, user ID, and account creation date. Your password is processed during registration and login and is not stored as readable text. This information supports account creation, authentication, and identification of the signed-in user.'],
  ['Email confirmation', 'New email/password accounts must confirm their email address before sign-in. Six-digit confirmation codes expire in 10 minutes and can be used once, with at most five attempts per code. Codes are stored only as keyed hashes. Gmail receives the recipient address and code to deliver the email. Pending email addresses and resend timestamps are kept in browser session storage during confirmation. Existing verified prototype accounts remain usable.'],
  ['Authentication', 'Login issues an access token valid for one hour. Anyone holding that token may access your protected account endpoints until it expires. The frontend keeps this token in memory only; refreshing the page requires signing in again.'],
  ['Project data and AI processing', 'StartupPilot stores saved project briefs, evaluations, business model notes, MVP features, and roadmap milestones in PostgreSQL. When you acknowledge external processing and request an AI feature, the relevant saved brief and planning context are sent to the configured external AI provider. With the current gateway configuration, requests pass through 1gw.gwai.cloud and its upstream provider. The app does not control those providers’ retention practices. Use non-sensitive project information. Account passwords, password hashes, and access tokens are not included in AI prompts. Generated drafts are saved only when you apply them, except idea evaluations, which are saved to evaluation history after a successful analysis.'],
  ['Storage and access', 'Development data is currently stored in PostgreSQL through Docker. Hosting location, hosting providers, administrator access, backups, and any university-assessor access must be specified before broader access is offered.'],
  ['Retention and requests', 'A retention period and a contact for access, correction, or deletion requests have not yet been established. Self-service account deletion is not currently available. These arrangements must be completed before publication beyond the project prototype.'],
  ['Browser storage and external fonts', 'The account pages load Plus Jakarta Sans and Sora from Google Fonts. Your browser connects to Google to retrieve these font resources. Authentication tokens are held in memory, not cookies, local storage, or session storage. Your selected appearance preference is stored locally in this browser. If you choose Remember me, your email address is stored on this device until you uncheck the option. Password saving and autofill are controlled by your browser password manager; the app does not store readable passwords in browser storage. This prototype does not retain a record of your agreement to these documents.'],
];

export function LegalDialog({ document }: { document: 'terms' | 'privacy' }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = document === 'terms' ? 'Terms and Conditions' : 'Privacy Notice';
  return <>
    <button type="button" className="text-link" onClick={() => dialog.current?.showModal()}>{title}</button>
    <dialog ref={dialog} className="legal-dialog" aria-labelledby={`${document}-title`} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }}>
      <header><h2 id={`${document}-title`}>{title}</h2><button type="button" className="close-button" aria-label={`Close ${title}`} onClick={() => dialog.current?.close()}><X size={22} /></button></header>
      <p className="legal-intro">StartupPilot · School project prototype</p>
      {(document === 'terms' ? terms : privacy).map(([heading, text]) => <section key={heading}><h3>{heading}</h3><p>{text}</p></section>)}
      {document === 'privacy' && <p><a className="text-link" href="https://aistudio.google.com/docs/terms" target="_blank" rel="noreferrer">Read Google’s Gemini API terms</a></p>}
      <button type="button" className="primary-button" onClick={() => dialog.current?.close()}>Close</button>
    </dialog>
  </>;
}
