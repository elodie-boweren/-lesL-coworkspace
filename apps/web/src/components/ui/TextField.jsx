import { useId } from 'react';
import styles from './TextField.module.css';

/**
 * Labelled input with an optional error message (linked for screen readers).
 * @param {{ label: string, error?: string } & React.InputHTMLAttributes<HTMLInputElement>} props
 */
export default function TextField({ label, error, id, className = '', ...inputProps }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={`${styles.field} ${className}`}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <input
        id={inputId}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
