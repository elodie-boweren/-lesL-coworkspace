import styles from './InviteePicker.module.css';

function memberDisplayName(member) {
  const name = [member?.firstName, member?.lastName].filter(Boolean).join(' ').trim();
  return name || 'Collègue';
}

/**
 * Checkbox list of active colleagues. Selecting someone only sends an email.
 */
export default function InviteePicker({
  candidates = [],
  selectedIds = [],
  alreadyInvitedIds = [],
  onToggle,
  disabled = false,
  legend = 'prévenir des collègues',
  hint = 'Un e-mail d’invitation leur sera envoyé. Aucune réservation n’est créée pour eux.',
}) {
  const invited = new Set(alreadyInvitedIds);
  const selected = new Set(selectedIds);

  return (
    <fieldset className={styles.picker} disabled={disabled}>
      <legend className={styles.legend}>{legend}</legend>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
      {candidates.length === 0 ? (
        <p className={styles.empty}>Aucun collègue actif à inviter pour le moment.</p>
      ) : (
        <ul className={styles.list}>
          {candidates.map((member) => {
            const already = invited.has(member.id);
            const checked = already || selected.has(member.id);
            return (
              <li key={member.id}>
                <label className={styles.row}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled || already}
                    onChange={() => onToggle?.(member.id)}
                  />
                  <span>
                    {memberDisplayName(member)}
                    {already ? ' (déjà prévenu)' : ''}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </fieldset>
  );
}
