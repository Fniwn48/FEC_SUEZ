import { useCallback, useMemo, useState } from 'react';
import {
  Button,
  Dropdown,
  Field,
  Option,
  Spinner,
  Text,
  Tooltip,
  makeStyles,
  tokens,
  useToastController,
  Toast,
  ToastTitle,
  ToastBody,
  Toaster,
  useId,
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
import type { TableColumnDefinition, TableColumnSizingOptions } from '@fluentui/react-components';
import {
  ArrowDownload24Regular,
  ChevronLeft24Regular,
  ChevronRight24Regular,
  Search24Regular,
} from '@fluentui/react-icons';
import { useAppContext } from '../context/AppContext';
import { fecApi, getApiErrorMessage, type FecFileDTO } from '../api/client';
import type { FecFile } from '../types';
import { isBlobSasDownloadUrl, triggerBlobSasDownload } from '../utils/download';

const PAGE_SIZE = 15;
const ALL_VALUE = '';
const FIXED_COLUMN_WIDTH = 200;

const useStyles = makeStyles({
  filters: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: tokens.spacingHorizontalL,
    marginBottom: tokens.spacingVerticalL,
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  searchRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: tokens.spacingVerticalXXL,
  },
  grid: {
    overflowX: 'auto',
    width: '100%',
    '& .fui-Table': {
      width: '100%',
      minWidth: '100%',
    },
  },
  fixedCell: {
    width: `${FIXED_COLUMN_WIDTH}px`,
    minWidth: `${FIXED_COLUMN_WIDTH}px`,
    maxWidth: `${FIXED_COLUMN_WIDTH}px`,
    flexShrink: 0,
  },
  fileNameCell: {
    minWidth: 0,
    overflow: 'hidden',
  },
  truncatedFileName: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    width: '100%',
  },
  statusRow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    padding: tokens.spacingVerticalM,
    color: tokens.colorNeutralForeground2,
  },
  pagination: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: tokens.spacingHorizontalM,
    marginTop: tokens.spacingVerticalL,
  },
  emptyState: {
    padding: tokens.spacingVerticalXXL,
    textAlign: 'center',
    color: tokens.colorNeutralForeground3,
  },
});

const columnSizingOptions: TableColumnSizingOptions = {
  siren: {
    minWidth: FIXED_COLUMN_WIDTH,
    idealWidth: FIXED_COLUMN_WIDTH,
    defaultWidth: FIXED_COLUMN_WIDTH,
  },
  closingDate: {
    minWidth: FIXED_COLUMN_WIDTH,
    idealWidth: FIXED_COLUMN_WIDTH,
    defaultWidth: FIXED_COLUMN_WIDTH,
  },
  bu: {
    minWidth: FIXED_COLUMN_WIDTH,
    idealWidth: FIXED_COLUMN_WIDTH,
    defaultWidth: FIXED_COLUMN_WIDTH,
  },
  actions: {
    minWidth: FIXED_COLUMN_WIDTH,
    idealWidth: FIXED_COLUMN_WIDTH,
    defaultWidth: FIXED_COLUMN_WIDTH,
  },
  fileName: {
    minWidth: 120,
    idealWidth: 10_000,
  },
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('fr-FR');
}

function getYear(closingDate: string): string {
  return closingDate.slice(0, 4);
}

function filterFiles(
  files: FecFile[],
  filters: { siren: string; year: string; bu: string },
  exclude: 'siren' | 'year' | 'bu' | null = null,
): FecFile[] {
  return files.filter((file) => {
    if (exclude !== 'siren' && filters.siren && file.siren !== filters.siren) return false;
    if (exclude !== 'year' && filters.year && getYear(file.closingDate) !== filters.year) {
      return false;
    }
    if (exclude !== 'bu' && filters.bu && file.buId !== filters.bu) return false;
    return true;
  });
}

export function SearchPage() {
  const styles = useStyles();
  const toasterId = useId('toaster');
  const { dispatchToast } = useToastController(toasterId);
  const { fecFiles, getBuName } = useAppContext();

  const [sirenFilter, setSirenFilter] = useState(ALL_VALUE);
  const [yearFilter, setYearFilter] = useState(ALL_VALUE);
  const [buFilter, setBuFilter] = useState(ALL_VALUE);

  const [files, setFiles] = useState<FecFileDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const activeFilters = useMemo(
    () => ({ siren: sirenFilter, year: yearFilter, bu: buFilter }),
    [buFilter, sirenFilter, yearFilter],
  );

  const sirenOptions = useMemo(() => {
    const values = [
      ...new Set(filterFiles(fecFiles, activeFilters, 'siren').map((f) => f.siren)),
    ].sort();
    return values;
  }, [activeFilters, fecFiles]);

  const yearOptions = useMemo(() => {
    const values = [
      ...new Set(
        filterFiles(fecFiles, activeFilters, 'year').map((f) => getYear(f.closingDate)),
      ),
    ].sort((a, b) => Number(b) - Number(a));
    return values;
  }, [activeFilters, fecFiles]);

  const buOptions = useMemo(() => {
    const buIds = [
      ...new Set(filterFiles(fecFiles, activeFilters, 'bu').map((f) => f.buId)),
    ];
    return buIds
      .map((id) => ({
        id,
        name: getBuName(id),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [activeFilters, fecFiles, getBuName]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const runSearch = useCallback(
    async (pageNum = 1) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fecApi.list({
          siren: sirenFilter || undefined,
          year: yearFilter || undefined,
          business_unit: buFilter || undefined,
          page: pageNum,
        });
        setFiles(data.results);
        setTotalCount(data.count);
        setPage(pageNum);
        setHasSearched(true);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [buFilter, sirenFilter, yearFilter],
  );

  const handleSirenChange = (value: string) => {
    setSirenFilter(value);
    setYearFilter(ALL_VALUE);
    setBuFilter(ALL_VALUE);
  };

  const handleYearChange = (value: string) => {
    setYearFilter(value);
    setBuFilter(ALL_VALUE);
  };

  const handleDownload = useCallback(
    async (file: FecFileDTO) => {
      try {
        const { sas_url: sasUrl, filename } = await fecApi.download(file.id);
        if (!isBlobSasDownloadUrl(sasUrl)) {
          throw new Error('Le serveur n\'a pas renvoyé de lien SAS valide.');
        }
        triggerBlobSasDownload(sasUrl, filename);
        dispatchToast(
          <Toast>
            <ToastTitle>Téléchargement</ToastTitle>
            <ToastBody>{file.filename}</ToastBody>
          </Toast>,
          { intent: 'success', timeout: 3000 },
        );
      } catch (err) {
        dispatchToast(
          <Toast>
            <ToastTitle>Erreur de téléchargement</ToastTitle>
            <ToastBody>{getApiErrorMessage(err)}</ToastBody>
          </Toast>,
          { intent: 'error', timeout: 4000 },
        );
      }
    },
    [dispatchToast],
  );

  const columns: TableColumnDefinition<FecFileDTO>[] = useMemo(
    () => [
      createTableColumn<FecFileDTO>({
        columnId: 'siren',
        renderHeaderCell: () => 'SIREN',
        renderCell: (item) => item.siren,
      }),
      createTableColumn<FecFileDTO>({
        columnId: 'fileName',
        renderHeaderCell: () => 'Nom du fichier',
        renderCell: (item) => (
          <Tooltip content={item.filename} relationship="description" withArrow>
            <span className={styles.truncatedFileName}>{item.filename}</span>
          </Tooltip>
        ),
      }),
      createTableColumn<FecFileDTO>({
        columnId: 'closingDate',
        renderHeaderCell: () => 'Date de clôture',
        renderCell: (item) => formatDate(item.closing_date),
      }),
      createTableColumn<FecFileDTO>({
        columnId: 'bu',
        renderHeaderCell: () => 'BU',
        renderCell: (item) => item.bu_name,
      }),
      createTableColumn<FecFileDTO>({
        columnId: 'actions',
        renderHeaderCell: () => 'Actions',
        renderCell: (item) => (
          <Button
            appearance="subtle"
            icon={<ArrowDownload24Regular />}
            aria-label="Télécharger"
            onClick={() => handleDownload(item)}
          />
        ),
      }),
    ],
    [handleDownload, styles.truncatedFileName],
  );

  return (
    <>
      <Toaster toasterId={toasterId} />
      <div className={styles.filters}>
        <Field label="SIREN">
          <Dropdown
            placeholder="Tous"
            value={sirenFilter || 'Tous'}
            selectedOptions={[sirenFilter || ALL_VALUE]}
            onOptionSelect={(_, data) => handleSirenChange(data.optionValue ?? ALL_VALUE)}
          >
            <Option value={ALL_VALUE} text="Tous">
              Tous
            </Option>
            {sirenOptions.map((siren) => (
              <Option key={siren} value={siren} text={siren}>
                {siren}
              </Option>
            ))}
          </Dropdown>
        </Field>
        <Field label="Année">
          <Dropdown
            placeholder="Tous"
            value={yearFilter || 'Tous'}
            selectedOptions={[yearFilter || ALL_VALUE]}
            onOptionSelect={(_, data) => handleYearChange(data.optionValue ?? ALL_VALUE)}
          >
            <Option value={ALL_VALUE} text="Tous">
              Tous
            </Option>
            {yearOptions.map((year) => (
              <Option key={year} value={year} text={year}>
                {year}
              </Option>
            ))}
          </Dropdown>
        </Field>
        <Field label="BU">
          <Dropdown
            placeholder="Tous"
            value={
              buFilter
                ? (buOptions.find((bu) => bu.id === buFilter)?.name ?? 'Tous')
                : 'Tous'
            }
            selectedOptions={[buFilter || ALL_VALUE]}
            onOptionSelect={(_, data) => setBuFilter(data.optionValue ?? ALL_VALUE)}
          >
            <Option value={ALL_VALUE} text="Tous">
              Tous
            </Option>
            {buOptions.map((bu) => (
              <Option key={bu.id} value={bu.id} text={bu.name}>
                {bu.name}
              </Option>
            ))}
          </Dropdown>
        </Field>
      </div>

      <div className={styles.searchRow}>
        <Button
          appearance="primary"
          icon={<Search24Regular />}
          onClick={() => void runSearch(1)}
          disabled={loading}
        >
          Rechercher
        </Button>
      </div>

      {loading && (
        <div className={styles.statusRow}>
          <Spinner size="tiny" />
          <span>Chargement des fichiers FEC…</span>
        </div>
      )}
      {error && <div className={styles.statusRow}>{error}</div>}

      {!hasSearched && !loading && (
        <div className={styles.emptyState}>
          <Text>Sélectionnez vos filtres puis cliquez sur « Rechercher ».</Text>
        </div>
      )}

      {hasSearched && !loading && files.length === 0 && !error && (
        <div className={styles.emptyState}>
          <Text>Aucun fichier FEC ne correspond à votre recherche.</Text>
        </div>
      )}

      {hasSearched && files.length > 0 && (
        <>
          <div className={styles.grid}>
            <DataGrid
              items={files}
              columns={columns}
              sortable
              resizableColumns={false}
              columnSizingOptions={columnSizingOptions}
            >
              <DataGridHeader>
                <DataGridRow>
                  {({ columnId, renderHeaderCell }) => (
                    <DataGridHeaderCell
                      className={
                        columnId === 'fileName' ? styles.fileNameCell : styles.fixedCell
                      }
                    >
                      {renderHeaderCell()}
                    </DataGridHeaderCell>
                  )}
                </DataGridRow>
              </DataGridHeader>
              <DataGridBody<FecFileDTO>>
                {({ item, rowId }) => (
                  <DataGridRow<FecFileDTO> key={rowId}>
                    {({ columnId, renderCell }) => (
                      <DataGridCell
                        className={
                          columnId === 'fileName' ? styles.fileNameCell : styles.fixedCell
                        }
                      >
                        {renderCell(item)}
                      </DataGridCell>
                    )}
                  </DataGridRow>
                )}
              </DataGridBody>
            </DataGrid>
          </div>

          {totalCount > PAGE_SIZE && (
            <div className={styles.pagination}>
              <Text>
                Page {page} sur {totalPages} ({totalCount} résultat
                {totalCount > 1 ? 's' : ''})
              </Text>
              <Button
                appearance="subtle"
                icon={<ChevronLeft24Regular />}
                disabled={page <= 1 || loading}
                onClick={() => void runSearch(page - 1)}
                aria-label="Page précédente"
              />
              <Button
                appearance="subtle"
                icon={<ChevronRight24Regular />}
                disabled={page >= totalPages || loading}
                onClick={() => void runSearch(page + 1)}
                aria-label="Page suivante"
              />
            </div>
          )}
        </>
      )}
    </>
  );
}
