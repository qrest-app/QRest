/**
 * Building blocks of the staff, manager and admin screens. WCAG 2.1 AA
 * (D-A11Y-1): every button has a text label, every field a linked label,
 * status and priority are written as text (US-A11Y-04 4.2), targets are at
 * least 44 px high (4.4) and the colours keep 4.5:1 contrast (4.1).
 */
import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { RequestPriority, type RequestStatus } from '@qrest/shared';
import { errorKey } from './errors';
import { useI18n } from './i18n';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variants: Record<Variant, string> = {
  primary: 'bg-blue-800 text-white hover:bg-blue-900 border border-blue-800',
  secondary: 'bg-white text-gray-900 hover:bg-gray-50 border border-gray-300',
  danger: 'bg-white text-red-800 hover:bg-red-50 border border-red-700',
  ghost: 'bg-transparent text-blue-800 hover:bg-blue-50 border border-transparent underline-offset-2 hover:underline',
};

export function Button({
  variant = 'secondary',
  busy = false,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '', labelledBy }: { children: ReactNode; className?: string; labelledBy?: string }) {
  return (
    <section aria-labelledby={labelledBy} className={`min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-sm ${className}`}>
      {children}
    </section>
  );
}

/**
 * A wide table on a narrow screen scrolls inside this box, not the whole page
 * (US-A11Y-04 4.3; WCAG 1.4.10 lets data tables scroll in two directions).
 * It can take the focus, so the keyboard can scroll it too. `relative` keeps the
 * screen-reader-only texts inside it from widening the page.
 */
export function TableScroll({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <div role="region" aria-labelledby={labelledBy} tabIndex={0} className="relative overflow-x-auto">
      {children}
    </div>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center rounded-md border border-gray-300 bg-white px-2 py-0.5 text-sm font-semibold tracking-wide text-gray-800 uppercase">
      <span className="sr-only">{t('queue.statusLabel')}: </span>
      {t(`status.${status}`)}
    </span>
  );
}

const priorityStyle: Record<RequestPriority, { className: string; mark: string }> = {
  HIGH: { className: 'bg-red-50 text-red-800 border-red-200', mark: '▲' },
  NORMAL: { className: 'bg-blue-50 text-blue-900 border-blue-200', mark: '●' },
  LOW: { className: 'bg-gray-100 text-gray-800 border-gray-300', mark: '▼' },
};

export function PriorityBadge({ priority }: { priority: RequestPriority }) {
  const { t } = useI18n();
  const style = priorityStyle[priority] ?? priorityStyle[RequestPriority.NORMAL];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm font-semibold uppercase ${style.className}`}>
      <span aria-hidden="true">{style.mark}</span>
      <span className="sr-only">{t('queue.priorityLabel')}: </span>
      {t(`priority.${priority}`)}
    </span>
  );
}

export function Tag({ tone, children }: { tone: 'warning' | 'success' | 'muted' | 'info'; children: ReactNode }) {
  const tones = {
    warning: 'bg-amber-50 text-amber-900 border-amber-300',
    success: 'bg-green-50 text-green-800 border-green-200',
    muted: 'bg-gray-100 text-gray-800 border-gray-300',
    info: 'bg-blue-50 text-blue-900 border-blue-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm font-semibold uppercase ${tones[tone]}`}>
      {children}
    </span>
  );
}

const inputClass =
  'block min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-base text-gray-900 aria-[invalid=true]:border-red-700 aria-[invalid=true]:border-2 border-gray-400';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string | null;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
  className?: string;
}

/** A label linked to its control, with a hint and an error read out by screen readers. */
export function Field({ label, hint, error, children, className = '' }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-gray-800">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p id={errorId} className="mt-1 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="mt-1 text-sm text-gray-600">
          {hint}
        </p>
      )}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput(props, ref) {
  return <input ref={ref} {...props} className={`${inputClass} ${props.className ?? ''}`} />;
});

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ''}`} />;
}

export function Alert({ tone, title, children, id }: { tone: 'error' | 'info' | 'success'; title?: string; children?: ReactNode; id?: string }) {
  const tones = {
    error: 'border-red-300 bg-red-50 text-red-900',
    info: 'border-blue-200 bg-blue-50 text-blue-900',
    success: 'border-green-300 bg-green-50 text-green-900',
  };
  return (
    <div id={id} role={tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 ${tones[tone]}`}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1' : 'font-semibold'}>{children}</div>}
    </div>
  );
}

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t('common.language')} className="inline-flex overflow-hidden rounded-lg border border-gray-300">
      {(['tr', 'en'] as const).map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={`min-h-11 min-w-11 px-3 font-semibold ${lang === code ? 'bg-gray-900 text-white' : 'bg-white text-gray-800 hover:bg-gray-50'}`}
        >
          {code.toUpperCase()}
          <span className="sr-only"> — {t(`common.languageName.${code}`)}</span>
        </button>
      ))}
    </div>
  );
}

/** The sentence for an API error, in the chosen language (D-I18N-3). */
export function useErrorText(): (error: unknown) => string {
  const { t } = useI18n();
  return (error) => t(errorKey(error));
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
      {subtitle && <p className="mt-1 text-gray-700">{subtitle}</p>}
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <p role="status" className="py-6 text-gray-700">
      {t('common.loading')}
    </p>
  );
}

/** Save a file the API returned (QR codes). */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
