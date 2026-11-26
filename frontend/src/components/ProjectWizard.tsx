import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { createProject, updateProject, projectStatuses, SessionExpiredError, type Project, type ProjectInput } from '@/lib/projects';

export const industries = ['AI / Machine Learning', 'Technology / Software', 'Business Services', 'Education', 'Finance', 'Healthcare', 'Food & Beverage', 'E-commerce / Retail', 'Agriculture', 'Travel & Hospitality', 'Transport & Logistics', 'Sustainability', 'Media & Entertainment', 'Other'];
const steps = ['Basic Information', 'Business Problem', 'Solution', 'Review'];
const fields = {
  title: { label: 'Project Name', limit: 150, placeholder: 'Name your startup project' },
  ideaDescription: { label: 'Description', limit: 5000, placeholder: 'Describe your startup idea…' },
  problemStatement: { label: 'Problem Statement', limit: 3000, placeholder: 'What problem does your startup solve?' },
  targetCustomers: { label: 'Target Customers', limit: 2000, placeholder: 'Who experiences this problem most?' },
  proposedSolution: { label: 'Proposed Solution', limit: 5000, placeholder: 'How does your product solve the problem?' },
  innovation: { label: 'Innovation', limit: 3000, placeholder: 'What makes your approach different?' },
};
type Field = keyof typeof fields;
type Values = Record<Field | 'industry', string>;
const empty: Values = { title: '', industry: '', ideaDescription: '', problemStatement: '', targetCustomers: '', proposedSolution: '', innovation: '' };
const stepFields: Field[][] = [['title', 'ideaDescription'], ['problemStatement', 'targetCustomers'], ['proposedSolution', 'innovation']];

export function ProjectWizard({ token, onClose, onCreated, onExpired, project }: {
  token: string; onClose: () => void; onCreated: () => void; onExpired: () => void; project?: Project;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const [step, setStep] = useState(0);
  const initial: Values = Object.fromEntries(Object.keys(empty).map(key => [key, project?.[key as keyof ProjectInput] ?? ''])) as Values;
  const [values, setValues] = useState<Values>(initial);
  const [status, setStatus] = useState<NonNullable<Project['status']>>(project?.status ?? 'draft');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { element.close(); document.body.style.overflow = previous; };
  }, []);
  useEffect(() => { title.current?.focus(); }, [step]);

  function close() {
    if (busy.current) return;
    if (JSON.stringify(values) !== JSON.stringify(initial) || status !== (project?.status ?? 'draft')) setDiscarding(true);
    else onClose();
  }

  function validate(keys: Field[]) {
    const next: Partial<Record<Field, string>> = {};
    for (const key of keys) {
      const value = values[key].trim();
      if ((key === 'title' || key === 'ideaDescription') && !value) next[key] = `${fields[key].label} is required.`;
      else if ([...value].length > fields[key].limit) next[key] = `Use no more than ${fields[key].limit.toLocaleString()} characters.`;
    }
    setErrors(next);
    const firstInvalid = Object.keys(next)[0];
    if (firstInvalid) queueMicrotask(() => dialog.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus());
    return !Object.keys(next).length;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy.current) return;
    setError('');
    if (step < 3) {
      if (validate(stepFields[step])) setStep(step + 1);
      return;
    }
    busy.current = true;
    setPending(true);
    const input = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim() || null])) as unknown as ProjectInput;
    try {
      if (project) await updateProject(token, project.id, { ...input, status });
      else await createProject(token, input);
      onCreated();
    }
    catch (failure) {
      if (failure instanceof SessionExpiredError) onExpired();
      else setError(failure instanceof Error ? failure.message : 'Unable to create your project.');
    } finally { busy.current = false; setPending(false); }
  }

  function field(key: Field) {
    const definition = fields[key];
    const props = { id: `project-${key}`, name: key, value: values[key], placeholder: definition.placeholder,
      maxLength: definition.limit, 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] ? `error-${key}` : undefined,
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setValues(previous => ({ ...previous, [key]: event.target.value }));
        setErrors(previous => ({ ...previous, [key]: undefined }));
      } };
    return <div className="project-field" key={key}><label htmlFor={props.id}>{definition.label}{key !== 'title' && key !== 'ideaDescription' && <span className="optional"> (optional)</span>}</label>
      {key === 'title' ? <input {...props} required /> : <textarea {...props} required={key === 'ideaDescription'} rows={4} />}
      {errors[key] && <p id={`error-${key}`} className="workspace-error">{errors[key]}</p>}</div>;
  }

  return <dialog className="project-dialog" ref={dialog} aria-labelledby="wizard-title" onCancel={event => { event.preventDefault(); close(); }}>
    <header className="wizard-header"><div><h2 id="wizard-title" tabIndex={-1} ref={title}>{project ? 'Edit startup project' : 'Create a new startup project'}</h2><p>Build your startup brief in four short steps.</p></div><button type="button" className="icon-button" aria-label={project ? 'Close edit project' : 'Close new project'} onClick={close} disabled={pending}><X size={21} /></button></header>
    {discarding ? <section className="discard-confirmation" role="alertdialog" aria-labelledby="discard-title"><h3 id="discard-title">Discard this project?</h3><p>Your unsaved information will be lost.</p><div className="wizard-actions"><button className="secondary-action" onClick={() => setDiscarding(false)} autoFocus>Keep editing</button><button className="workspace-button" onClick={onClose}>Discard project</button></div></section> : <>
      <div className="wizard-progress"><div role="progressbar" aria-label="Project creation steps" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}><span style={{ width: `${(step + 1) * 25}%` }} /></div>
        <ol>{steps.map((label, index) => <li key={label} className={index === step ? 'current' : index < step ? 'complete' : ''} aria-current={index === step ? 'step' : undefined}><span>{index < step ? <Check size={13} aria-hidden="true" /> : index + 1}</span>{label}</li>)}</ol>
      </div>
      <form onSubmit={submit} noValidate className="wizard-form" aria-label="New project" aria-busy={pending}>
        <div className="wizard-content"><fieldset disabled={pending}><h3>{steps[step]}</h3><p className="step-description">{['Name, industry and a short description.', 'What problem are you solving and for whom?', 'How do you solve it and what makes it new?', 'Check everything before creating the project.'][step]}</p>
          {step === 0 && project && <div className="project-field"><label htmlFor="project-status">Status</label><select id="project-status" value={status} onChange={event => setStatus(event.target.value as NonNullable<Project['status']>)}>{Object.entries(projectStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><p className="optional">Choose the status that reflects your work.</p></div>}
          {step === 0 && <>{field('title')}<div className="project-field"><label htmlFor="project-industry">Industry <span className="optional">(optional)</span></label><select id="project-industry" value={values.industry} onChange={event => setValues(previous => ({ ...previous, industry: event.target.value }))}><option value="">Select an industry</option>{industries.map(industry => <option key={industry}>{industry}</option>)}</select></div>{field('ideaDescription')}</>}
          {(step === 1 || step === 2) && stepFields[step].map(field)}
          {step === 3 && <dl className="project-review">{project && <div><dt>Status</dt><dd>{projectStatuses[status]}</dd></div>}{Object.entries(values).map(([key, value]) => <div key={key}><dt>{key === 'industry' ? 'Industry' : fields[key as Field].label}</dt><dd>{value.trim() || 'Not provided'}</dd></div>)}</dl>}
          {error && <p role="alert" className="workspace-error">{error}</p>}
        </fieldset></div>
        <footer className="wizard-footer"><button type="button" className="secondary-action" disabled={pending} onClick={() => { if (step === 0) close(); else { setErrors({}); setError(''); setStep(step - 1); } }}>{step === 0 ? 'Cancel' : 'Back'}</button><button className="workspace-button" type="submit" disabled={pending}>{pending ? project ? 'Saving project…' : 'Creating project…' : step === 3 ? project ? 'Save Changes' : 'Create Startup Project' : 'Continue'}</button></footer>
      </form>
    </>}
  </dialog>;
}
