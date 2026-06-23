import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Caption1,
  Combobox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Option,
  Spinner,
  Text,
  makeStyles,
  tokens,
  type ComboboxProps,
} from '@fluentui/react-components';
import { ArrowUpload24Regular, Document24Regular } from '@fluentui/react-icons';
import { useAppContext } from '../../context/AppContext';
import { getApiErrorMessage, getUploadConflict } from '../../api/client';

interface PendingUpload {
  file: File;
  sirenBuId: string;
  closingDate: string;
}

const useStyles = makeStyles({
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  fieldsRow: {
    display: 'flex',
    gap: tokens.spacingHorizontalL,
    alignItems: 'flex-end',
    flexWrap: 'wrap',
  },
  field: {
    flex: '1 1 200px',
    minWidth: '180px',
  },
  dropZone: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingVerticalXXL,
    border: `2px dashed ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
    cursor: 'pointer',
    transition: 'border-color 0.15s ease, background-color 0.15s ease',
    ':hover': {
      borderTopColor: tokens.colorBrandStroke1,
      borderRightColor: tokens.colorBrandStroke1,
      borderBottomColor: tokens.colorBrandStroke1,
      borderLeftColor: tokens.colorBrandStroke1,
      backgroundColor: tokens.colorNeutralBackground1Hover,
    },
  },
  dropZoneActive: {
    borderTopColor: tokens.colorBrandStroke1,
    borderRightColor: tokens.colorBrandStroke1,
    borderBottomColor: tokens.colorBrandStroke1,
    borderLeftColor: tokens.colorBrandStroke1,
    backgroundColor: tokens.colorBrandBackground2,
  },
  dropIcon: {
    fontSize: '48px',
    color: tokens.colorBrandForeground1,
  },
  result: {
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
  hiddenInput: {
    display: 'none',
  },
});

interface SelectOption {
  value: string;
  label: string;
}

interface SearchableComboboxProps {
  label: string;
  required?: boolean;
  placeholder: string;
  options: SelectOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  className?: string;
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

function SearchableCombobox({
  label,
  required,
  placeholder,
  options,
  selectedValue,
  onSelect,
  className,
}: SearchableComboboxProps) {
  const selectedOption = options.find((option) => option.value === selectedValue);
  const [query, setQuery] = useState(selectedOption?.label ?? '');
  const [matchingOptions, setMatchingOptions] = useState(options);

  useEffect(() => {
    const option = options.find((item) => item.value === selectedValue);
    setQuery(option?.label ?? '');
    setMatchingOptions(options);
  }, [options, selectedValue]);

  const handleChange: ComboboxProps['onChange'] = (event) => {
    const value = event.target.value;
    setQuery(value);
    setMatchingOptions(filterOptions(options, value));
  };

  const handleOptionSelect: ComboboxProps['onOptionSelect'] = (_, data) => {
    const value = data.optionValue ?? '';
    onSelect(value);
    setQuery(data.optionText ?? '');
    setMatchingOptions(options);
  };

  const handleBlur = () => {
    const option = options.find((item) => item.value === selectedValue);
    setQuery(option?.label ?? '');
    setMatchingOptions(options);
  };

  return (
    <Field label={label} required={required} className={className}>
      <Combobox
        placeholder={placeholder}
        value={query}
        onChange={handleChange}
        onOptionSelect={handleOptionSelect}
        onFocus={() => setMatchingOptions(filterOptions(options, query))}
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

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function ImportTab() {
  const styles = useStyles();
  const { referentielEntries, getBuName, uploadFecFile } = useAppContext();

  const uniqueSirens = useMemo(
    () => [...new Set(referentielEntries.map((e) => e.siren))],
    [referentielEntries],
  );

  const [isDragging, setIsDragging] = useState(false);
  const [selectedSiren, setSelectedSiren] = useState('');
  const [selectedBu, setSelectedBu] = useState('');
  const [closingDate, setClosingDate] = useState('');
  const [importedFileName, setImportedFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState<PendingUpload | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);

  const sirenOptions = useMemo(
    () => uniqueSirens.map((siren) => ({ value: siren, label: siren })),
    [uniqueSirens],
  );

  const availableBus = useMemo(
    () => referentielEntries.filter((e) => e.siren === selectedSiren),
    [referentielEntries, selectedSiren],
  );

  const buOptions = useMemo(
    () =>
      availableBus.map((entry) => ({
        value: entry.buId,
        label: getBuName(entry.buId),
      })),
    [availableBus, getBuName],
  );

  const handleSirenChange = (siren: string) => {
    setSelectedSiren(siren);
    setSelectedBu('');
  };

  const processFile = useCallback(
    async (file: File) => {
      setError(null);
      setSuccess(null);
      setImportedFileName(null);

      if (!selectedSiren) {
        setError('Veuillez sélectionner un SIREN avant l\'import.');
        return;
      }

      if (!selectedBu) {
        setError('Veuillez sélectionner une Business Unit avant l\'import.');
        return;
      }

      if (!closingDate) {
        setError('Veuillez renseigner la date de clôture avant l\'import.');
        return;
      }

      const entry = referentielEntries.find(
        (e) => e.siren === selectedSiren && e.buId === selectedBu,
      );
      if (!entry) {
        setError('La combinaison SIREN + BU sélectionnée n\'existe pas dans le référentiel.');
        return;
      }

      setUploading(true);
      try {
        const created = await uploadFecFile({
          file,
          sirenBuId: entry.id,
          closingDate,
          replace: false,
        });
        setImportedFileName(created.filename);
        setSuccess(`Fichier importé et indexé sous « ${created.filename} ».`);
      } catch (err) {
        const conflict = getUploadConflict(err);
        if (conflict) {
          // Un fichier existe déjà : on demande confirmation avant remplacement.
          setPending({ file, sirenBuId: entry.id, closingDate });
          setConflictMessage(conflict.detail);
        } else {
          setError(getApiErrorMessage(err));
        }
      } finally {
        setUploading(false);
      }
    },
    [closingDate, referentielEntries, selectedBu, selectedSiren, uploadFecFile],
  );

  const handleConfirmReplace = async () => {
    if (!pending) return;
    setReplacing(true);
    setError(null);
    try {
      const created = await uploadFecFile({
        file: pending.file,
        sirenBuId: pending.sirenBuId,
        closingDate: pending.closingDate,
        replace: true,
      });
      setImportedFileName(created.filename);
      setSuccess(`Ancien fichier remplacé. Nouveau fichier : « ${created.filename} ».`);
      setPending(null);
      setConflictMessage(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
      setPending(null);
      setConflictMessage(null);
    } finally {
      setReplacing(false);
    }
  };

  const handleCancelReplace = () => {
    setPending(null);
    setConflictMessage(null);
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    void processFile(files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className={styles.container}>
      <div className={styles.fieldsRow}>
        <SearchableCombobox
          className={styles.field}
          label="SIREN"
          required
          placeholder="Rechercher un SIREN"
          options={sirenOptions}
          selectedValue={selectedSiren}
          onSelect={handleSirenChange}
        />

        <SearchableCombobox
          className={styles.field}
          label="Business Unit"
          required
          placeholder="Rechercher une BU"
          options={buOptions}
          selectedValue={selectedBu}
          onSelect={setSelectedBu}
        />

        <Field label="Date de clôture" required className={styles.field}>
          <Input
            type="date"
            value={closingDate}
            onChange={(_, data) => setClosingDate(data.value)}
          />
        </Field>
      </div>

      <label
        className={`${styles.dropZone} ${isDragging ? styles.dropZoneActive : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        {uploading ? (
          <Spinner label="Import en cours…" />
        ) : (
          <>
            <ArrowUpload24Regular className={styles.dropIcon} />
            <Text weight="semibold">Déposez un fichier FEC ici</Text>
            <Caption1>ou cliquez pour sélectionner un fichier</Caption1>
            <Caption1>
              Le fichier sera renommé au format{' '}
              <strong>{'{SIREN}FEC{AAAAMMJJ}'}</strong>
            </Caption1>
          </>
        )}
        <input
          type="file"
          className={styles.hiddenInput}
          accept="*/*"
          disabled={uploading}
          onChange={(e) => handleFiles(e.target.files)}
        />
      </label>

      {error && (
        <MessageBar intent="error">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}

      {success && (
        <MessageBar intent="success">
          <MessageBarBody>{success}</MessageBarBody>
        </MessageBar>
      )}

      {importedFileName && !error && (
        <div className={styles.result}>
          <Text weight="semibold">
            <Document24Regular style={{ marginRight: 8, verticalAlign: 'middle' }} />
            Fichier indexé : {importedFileName}
          </Text>
          <Text>SIREN : <strong>{selectedSiren}</strong></Text>
          <Text>
            Date de clôture : <strong>{formatDate(closingDate)}</strong>
          </Text>
        </div>
      )}

      <Dialog
        open={pending !== null}
        onOpenChange={(_, data) => {
          if (!data.open) handleCancelReplace();
        }}
      >
        <DialogSurface>
          <DialogBody>
            <DialogTitle>Remplacer le fichier existant ?</DialogTitle>
            <DialogContent>
              <Text>{conflictMessage}</Text>
            </DialogContent>
            <DialogActions>
              <Button
                appearance="secondary"
                onClick={handleCancelReplace}
                disabled={replacing}
              >
                Annuler
              </Button>
              <Button
                appearance="primary"
                onClick={handleConfirmReplace}
                disabled={replacing}
                icon={replacing ? <Spinner size="tiny" /> : undefined}
              >
                Remplacer
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}
