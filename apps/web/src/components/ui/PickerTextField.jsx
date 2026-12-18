import { useId, useRef } from 'react';
import { frDateToIsoValue, isoDateToFr, normalizeTimeInput } from '../../lib/parisDateTime.js';
import styles from './PickerTextField.module.css';

function timeToPickerValue(time) {
  return normalizeTimeInput(time) ?? '';
}

/**
 * Text field in French display format, with a native date/time picker trigger.
 * @param {{ kind: 'date' | 'time', label: string, name: string, value: string, onChange: Function, disabled?: boolean, required?: boolean }} props
 */
export default function PickerTextField({ kind, label, name, value, onChange, disabled, required }) {
  const inputId = useId();
  const pickerRef = useRef(null);
  const isDate = kind === 'date';
  const pickerValue = isDate ? frDateToIsoValue(value) : timeToPickerValue(value);

  const emit = (next) => {
    onChange({ target: { name, value: next } });
  };

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker || disabled) return;
    if (typeof picker.showPicker === 'function') {
      try {
        picker.showPicker();
        return;
      } catch {
        // Fall through to click() when showPicker is blocked.
      }
    }
    picker.click();
  };

  const handlePickerChange = (event) => {
    const raw = event.target.value;
    if (!raw) {
      emit('');
      return;
    }
    emit(isDate ? isoDateToFr(raw) : (normalizeTimeInput(raw) ?? raw));
  };

  const handleTextChange = (event) => {
    emit(event.target.value);
  };

  const handleBlur = () => {
    if (isDate || !value) return;
    const normalized = normalizeTimeInput(value);
    if (normalized && normalized !== value) emit(normalized);
  };

  return (
    <div className={styles.pickerField}>
      <label htmlFor={inputId} className={styles.pickerLabel}>
        {label}
      </label>
      <div className={styles.pickerControl}>
        <input
          id={inputId}
          className={styles.pickerText}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={isDate ? 'jj/mm/aaaa' : 'hh:mm'}
          title={isDate ? 'Format : jj/mm/aaaa' : 'Heure 24 h : 9, 9:30, 09:00…'}
          value={value}
          onChange={handleTextChange}
          onBlur={handleBlur}
          required={required}
          disabled={disabled}
        />
        <input
          ref={pickerRef}
          className={styles.nativePicker}
          type={isDate ? 'date' : 'time'}
          value={pickerValue}
          onChange={handlePickerChange}
          disabled={disabled}
          tabIndex={-1}
          step={isDate ? undefined : 60}
          aria-label={
            isDate ? `Choisir ${label.toLowerCase()}` : `Choisir l'heure ${label.toLowerCase()}`
          }
        />
        <button
          type="button"
          className={styles.pickerButton}
          onClick={openPicker}
          disabled={disabled}
          aria-label={isDate ? 'Ouvrir le calendrier' : 'Ouvrir le sélecteur d’heure'}
        >
          <span className={isDate ? styles.iconCalendar : styles.iconClock} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
