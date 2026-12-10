import { errorTextClass, labelClass } from "./styles";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
          {required ? <span className="ml-0.5 text-rose-500">*</span> : null}
        </label>
        {hint ? (
          <span className="text-[11px] font-medium text-slate-400">{hint}</span>
        ) : null}
      </div>
      <div className="mt-1.5">{children}</div>
      {error ? <p className={errorTextClass}>{error}</p> : null}
    </div>
  );
}
