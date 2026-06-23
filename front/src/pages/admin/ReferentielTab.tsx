import { AxiosError } from 'axios';
import { useCallback, useMemo, useState } from 'react';
import {
  Button,
  Combobox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  DialogTrigger,
  Field,
  MessageBar,
  MessageBarBody,
  Option,
  Spinner,
  Text,
  Toast,
  ToastBody,
  ToastTitle,
  Toaster,
  makeStyles,
  tokens,
  useId,
  useToastController,
  type ComboboxProps,
} from '@fluentui/react-components';
import {
  DataGrid,
  DataGridBody,
  DataGridCell,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridRow,
  createTableColumn,
} from '@fluentui/react-components';
import type { TableColumnDefinition } from '@fluentui/react-components';
import { Add24Regular, Delete24Regular, Edit24Regular } from '@fluentui/react-icons';
import { useAppContext } from '../../context/AppContext';
import { getApiErrorMessage } from '../../api/client';
import { generateBuCode } from '../../utils/buCode';
import { isValidSiren } from '../../utils/fecValidation';
import type { ReferentielEntry } from '../../types';

const useStyles = makeStyles({
  toolbar: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: tokens.spacingVerticalL,
  },
  grid: {
    overflowX: 'auto',
  },
  actions: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    alignItems: 'center',
    minWidth: '120px',
  },
  deleteProgress: {
    width: '72px',
    minWidth: '72px',
  },
  progressTrack: {
    width: '100%',
    height: '4px',
    backgroundColor: tokens.colorNeutralBackground4,
    borderRadius: '2px',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: tokens.colorBrandBackground,
    transitionProperty: 'width',
    transitionDuration: '0.2s',
    transitionTimingFunction: 'ease',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  codePreview: {
    color: tokens.colorNeutralForeground3,
  },
  hint: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
  },
});

interface ReferentielFormState {
  siren: string;
  buId: string;
  buName: string;
}

const emptyForm: ReferentielFormState = { siren: '', buId: '', buName: '' };

interface SelectOption {
  value: string;
  label: string;
}

function filterOptions(options: SelectOption[], query: string): SelectOption[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return options;
  return options.filter(
    (option) =>
      option.label.toLowerCase().includes(normalized) ||
      option.value.toLowerCase().includes(normalized),
  );
}

interface SearchableComboboxProps {
  label: string;
  required?: boolean;
  placeholder: string;
  hint?: string;
  options: SelectOption[];
  displayValue: string;
  onInputChange: (value: string) => void;
  onSelect: (value: string, label: string) => void;
}

function SearchableCombobox({
  label,
  required,
  placeholder,
  hint,
  options,
  displayValue,
  onInputChange,
  onSelect,
}: SearchableComboboxProps) {
  const [matchingOptions, setMatchingOptions] = useState(options);

  const handleChange: ComboboxProps['onChange'] = (event) => {
    const value = event.target.value;
    onInputChange(value);
    setMatchingOptions(filterOptions(options, value));
  };

  const handleOptionSelect: ComboboxProps['onOptionSelect'] = (_, data) => {
    const value = data.optionValue ?? '';
    onSelect(value, data.optionText ?? value);
    setMatchingOptions(options);
  };

  const handleBlur = () => {
    setMatchingOptions(options);
  };

  return (
    <Field label={label} required={required} hint={hint}>
      <Combobox
        placeholder={placeholder}
        freeform
        value={displayValue}
        onChange={handleChange}
        onOptionSelect={handleOptionSelect}
        onFocus={() => setMatchingOptions(filterOptions(options, displayValue))}
        onBlur={handleBlur}
      >
        {matchingOptions.map((option) => (
          <Option key={option.value} value={option.value} text={option.label}>
            {option.label}
          </Option>
        ))}
      </Combobox>
    </Field>
  );
}

export function ReferentielTab() {
  const styles = useStyles();
  const toasterId = useId('referentiel-toaster');
  const { dispatchToast } = useToastController(toasterId);
  const {
    referentielEntries,
    businessUnits,
    sirens,
    getBuName,
    getBuCode,
    addReferentielEntry,
    updateReferentielEntry,
    deleteReferentielEntry,
    refresh,
  } = useAppContext();

  const [form, setForm] = useState<ReferentielFormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ReferentielEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState<Record<string, number>>({});
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleEntries = useMemo(
    () => referentielEntries.filter((entry) => !removedIds.has(entry.id)),
    [referentielEntries, removedIds],
  );

  const sirenOptions = useMemo(
    () => sirens.map((s) => ({ value: s.siren, label: s.siren })),
    [sirens],
  );

  const buOptions = useMemo(
    () =>
      businessUnits.map((bu) => ({
        value: bu.id,
        label: `${bu.name} (${bu.code})`,
      })),
    [businessUnits],
  );

  const isDuplicate = useMemo(() => {
    if (!isValidSiren(form.siren.trim())) return false;
    const siren = form.siren.trim();
    const buId = form.buId || businessUnits.find(
      (bu) => bu.name.toLowerCase() === form.buName.trim().toLowerCase(),
    )?.id;
    if (!buId) return false;
    return referentielEntries.some(
      (entry) => entry.siren === siren && entry.buId === buId && entry.id !== editingId,
    );
  }, [businessUnits, editingId, form.buId, form.buName, form.siren, referentielEntries]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError(null);
    setDialogOpen(true);
  };

  const openEdit = (entry: ReferentielEntry) => {
    setEditingId(entry.id);
    setForm({
      siren: entry.siren,
      buId: entry.buId,
      buName: getBuName(entry.buId),
    });
    setError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const siren = form.siren.trim();
    const buName = form.buName.trim();
    if (!isValidSiren(siren) || (!form.buId && !buName)) return;
    if (isDuplicate) {
      setError('Cette combinaison SIREN / Business Unit existe déjà dans le référentiel.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        siren,
        buId: form.buId || undefined,
        buName: form.buId ? undefined : buName,
      };
      if (editingId) {
        await updateReferentielEntry(editingId, payload);
      } else {
        await addReferentielEntry(payload);
      }
      setDialogOpen(false);
      setForm(emptyForm);
      setEditingId(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const entry = deleteTarget;
    setDeleting(true);
    setError(null);
    setDeleteTarget(null);
    setDeleteProgress((current) => ({ ...current, [entry.id]: 0 }));

    try {
      const result = await deleteReferentielEntry(entry.id, (progress) => {
        setDeleteProgress((current) => ({
          ...current,
          [entry.id]: progress.progress_percent,
        }));
      });

      setRemovedIds((current) => new Set(current).add(entry.id));
      setDeleteProgress((current) => {
        const next = { ...current };
        delete next[entry.id];
        return next;
      });

      const filesLabel =
        result.fec_files_deleted > 0
          ? ` et ${result.fec_files_deleted} fichier${result.fec_files_deleted > 1 ? 's' : ''} FEC associé${result.fec_files_deleted > 1 ? 's' : ''}`
          : '';

      dispatchToast(
        <Toast>
          <ToastTitle>Suppression réussie</ToastTitle>
          <ToastBody>
            La liaison SIREN {result.siren} / BU {result.bu_name}
            {filesLabel} a été supprimée.
          </ToastBody>
        </Toast>,
        { intent: 'success', timeout: 5000 },
      );
    } catch (err) {
      setDeleteProgress((current) => {
        const next = { ...current };
        delete next[entry.id];
        return next;
      });

      if (err instanceof AxiosError && err.response?.status === 404) {
        setRemovedIds((current) => new Set(current).add(entry.id));
        await refresh();
        dispatchToast(
          <Toast>
            <ToastTitle>Entrée déjà supprimée</ToastTitle>
            <ToastBody>
              Cette liaison SIREN / BU n&apos;existait plus en base. La liste a été
              actualisée.
            </ToastBody>
          </Toast>,
          { intent: 'warning', timeout: 4000 },
        );
        return;
      }

      setError(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteClick = useCallback((entry: ReferentielEntry) => {
    setDeleteTarget(entry);
  }, []);

  const previewBuCode = form.buName.trim()
    ? generateBuCode(form.buName)
    : form.buId
      ? getBuCode(form.buId)
      : '—';

  const columns: TableColumnDefinition<ReferentielEntry>[] = useMemo(
    () => [
      createTableColumn<ReferentielEntry>({
        columnId: 'siren',
        renderHeaderCell: () => 'SIREN',
        renderCell: (item) => item.siren,
      }),
      createTableColumn<ReferentielEntry>({
        columnId: 'code',
        renderHeaderCell: () => 'Code BU',
        renderCell: (item) => getBuCode(item.buId),
      }),
      createTableColumn<ReferentielEntry>({
        columnId: 'name',
        renderHeaderCell: () => 'Nom BU',
        renderCell: (item) => getBuName(item.buId),
      }),
      createTableColumn<ReferentielEntry>({
        columnId: 'actions',
        renderHeaderCell: () => 'Actions',
        renderCell: (item) => {
          const progress = deleteProgress[item.id];
          const isDeleting = progress !== undefined;

          return (
            <div className={styles.actions}>
              <Button
                appearance="subtle"
                icon={<Edit24Regular />}
                aria-label="Modifier"
                disabled={isDeleting}
                onClick={() => openEdit(item)}
              />
              {isDeleting ? (
                <div
                  className={styles.deleteProgress}
                  aria-label={`Suppression en cours : ${progress}%`}
                  title={`Suppression en cours : ${progress}%`}
                >
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <Button
                  appearance="subtle"
                  icon={<Delete24Regular />}
                  aria-label="Supprimer"
                  onClick={() => handleDeleteClick(item)}
                />
              )}
            </div>
          );
        },
      }),
    ],
    [deleteProgress, getBuCode, getBuName, handleDeleteClick, styles.actions, styles.deleteProgress, styles.progressFill, styles.progressTrack],
  );

  return (
    <>
      <Toaster toasterId={toasterId} />
      {error && !dialogOpen && (
        <MessageBar intent="error" style={{ marginBottom: tokens.spacingVerticalM }}>
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}

      <div className={styles.toolbar}>
        <Dialog open={dialogOpen} onOpenChange={(_, data) => setDialogOpen(data.open)}>
          <DialogTrigger disableButtonEnhancement>
            <Button appearance="primary" icon={<Add24Regular />} onClick={openAdd}>
              Ajouter
            </Button>
          </DialogTrigger>
          <DialogSurface>
            <DialogBody>
              <DialogTitle>
                {editingId ? 'Modifier l\'entrée' : 'Ajouter une entrée'}
              </DialogTitle>
              <DialogContent className={styles.form}>
                <SearchableCombobox
                  label="SIREN"
                  required
                  placeholder="Sélectionner ou saisir un SIREN"
                  hint="Choisissez un SIREN existant ou saisissez-en un nouveau (9 chiffres)."
                  options={sirenOptions}
                  displayValue={form.siren}
                  onInputChange={(value) =>
                    setForm((f) => ({ ...f, siren: value.replace(/\D/g, '').slice(0, 9) }))
                  }
                  onSelect={(value) => setForm((f) => ({ ...f, siren: value }))}
                />
                {form.siren && !isValidSiren(form.siren.trim()) && (
                  <Text className={styles.hint}>
                    Le SIREN doit contenir exactement 9 chiffres.
                  </Text>
                )}
                <SearchableCombobox
                  label="Business Unit"
                  required
                  placeholder="Sélectionner ou saisir une BU"
                  hint="Choisissez une BU existante ou saisissez un nouveau nom."
                  options={buOptions}
                  displayValue={form.buName}
                  onInputChange={(value) =>
                    setForm((f) => ({ ...f, buId: '', buName: value }))
                  }
                  onSelect={(value, label) => {
                    const bu = businessUnits.find((item) => item.id === value);
                    setForm((f) => ({
                      ...f,
                      buId: value,
                      buName: bu?.name ?? label,
                    }));
                  }}
                />
                <Text className={styles.codePreview}>
                  Code généré : <strong>{previewBuCode}</strong>
                </Text>
                {isDuplicate && (
                  <MessageBar intent="warning">
                    <MessageBarBody>
                      Cette combinaison SIREN / Business Unit existe déjà.
                    </MessageBarBody>
                  </MessageBar>
                )}
                {error && (
                  <MessageBar intent="error">
                    <MessageBarBody>{error}</MessageBarBody>
                  </MessageBar>
                )}
              </DialogContent>
              <DialogActions>
                <DialogTrigger disableButtonEnhancement>
                  <Button appearance="secondary" disabled={saving}>
                    Annuler
                  </Button>
                </DialogTrigger>
                <Button
                  appearance="primary"
                  onClick={handleSave}
                  disabled={
                    saving ||
                    !isValidSiren(form.siren.trim()) ||
                    (!form.buId && !form.buName.trim()) ||
                    isDuplicate
                  }
                  icon={saving ? <Spinner size="tiny" /> : undefined}
                >
                  Enregistrer
                </Button>
              </DialogActions>
            </DialogBody>
          </DialogSurface>
        </Dialog>
      </div>

      <div className={styles.grid}>
        <DataGrid items={visibleEntries} columns={columns}>
          <DataGridHeader>
            <DataGridRow>
              {({ renderHeaderCell }) => (
                <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>
              )}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<ReferentielEntry>>
            {({ item, rowId }) => (
              <DataGridRow<ReferentielEntry> key={rowId}>
                {({ renderCell }) => (
                  <DataGridCell>{renderCell(item)}</DataGridCell>
                )}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
      </div>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(_, data) => {
          if (!data.open) setDeleteTarget(null);
        }}
      >
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Confirmer la suppression</DialogTitle>
            <DialogContent>
              <Text>
                Êtes-vous sûr de vouloir supprimer la BU{' '}
                <strong>
                  {deleteTarget ? getBuName(deleteTarget.buId) : ''}
                </strong>{' '}
                liée au SIREN{' '}
                <strong>{deleteTarget?.siren}</strong> ?
              </Text>
              <Text className={styles.hint} style={{ marginTop: tokens.spacingVerticalM }}>
                Les fichiers FEC associés seront également supprimés (Azure Blob et
                base de données).
              </Text>
            </DialogContent>
            <DialogActions>
              <Button
                appearance="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Annuler
              </Button>
              <Button
                appearance="primary"
                onClick={handleConfirmDelete}
                disabled={deleting}
                icon={deleting ? <Spinner size="tiny" /> : undefined}
              >
                Supprimer
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  );
}
