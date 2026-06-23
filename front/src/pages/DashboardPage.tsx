import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Input,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  Building24Regular,
  ChevronDown16Regular,
  ChevronLeft24Regular,
  ChevronRight24Regular,
  Document24Regular,
  Organization24Regular,
} from '@fluentui/react-icons';
import { useAppContext } from '../context/AppContext';

const MAX_YEAR_COLUMNS = 10;
const PAGE_SIZE = 20;

const useStyles = makeStyles({
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: tokens.spacingHorizontalM,
    marginBottom: tokens.spacingVerticalL,
  },
  card: {
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
  },
  cardContent: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  cardIcon: {
    color: tokens.colorBrandForeground1,
    fontSize: '22px',
    flexShrink: 0,
  },
  cardText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
  },
  cardTitle: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2,
    lineHeight: 1.2,
  },
  cardValue: {
    fontSize: tokens.fontSizeHero700,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorBrandForeground1,
    lineHeight: 1,
  },
  tableSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  yearNav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: tokens.spacingHorizontalS,
  },
  tableWrapper: {
    overflowX: 'auto',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: tokens.fontSizeBase200,
  },
  th: {
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    textAlign: 'left',
    fontWeight: tokens.fontWeightSemibold,
    whiteSpace: 'nowrap',
    position: 'sticky',
    top: 0,
    zIndex: 2,
  },
  thSticky: {
    zIndex: 3,
    backgroundColor: tokens.colorNeutralBackground3,
  },
  thStickySiren: {
    left: 0,
    minWidth: '110px',
  },
  thStickyBu: {
    left: '110px',
    minWidth: '140px',
  },
  tdSticky: {
    position: 'sticky',
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    whiteSpace: 'nowrap',
    zIndex: 1,
  },
  tdStickySiren: {
    left: 0,
  },
  tdStickyBu: {
    left: '110px',
  },
  thYear: {
    textAlign: 'center',
    minWidth: '52px',
  },
  tdYear: {
    padding: 0,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    textAlign: 'center',
  },
  cellPresent: {
    backgroundColor: tokens.colorPaletteGreenBackground2,
    width: '100%',
    height: '32px',
  },
  cellMissing: {
    backgroundColor: tokens.colorPaletteRedBackground2,
    width: '100%',
    height: '32px',
  },
  headerFilter: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXXS,
  },
  filterTrigger: {
    minWidth: 'auto',
    padding: '2px',
    height: 'auto',
  },
  filterPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalS,
    minWidth: '220px',
    maxHeight: '280px',
  },
  filterOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    overflowY: 'auto',
    maxHeight: '200px',
  },
  pagination: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalS,
  },
});

interface FilterOption {
  value: string;
  label: string;
}

interface ColumnFilterProps {
  options: FilterOption[];
  selected: Set<string>;
  onChange: (value: string, checked: boolean) => void;
}

function ColumnFilter({ options, selected, onChange }: ColumnFilterProps) {
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(query) ||
        option.value.toLowerCase().includes(query),
    );
  }, [options, search]);

  return (
    <Popover
      open={open}
      onOpenChange={(_, data) => {
        setOpen(data.open);
        if (!data.open) setSearch('');
      }}
      positioning="below-start"
    >
      <PopoverTrigger disableButtonEnhancement>
        <Button
          appearance="subtle"
          className={styles.filterTrigger}
          icon={<ChevronDown16Regular />}
          aria-label="Filtrer"
        />
      </PopoverTrigger>
      <PopoverSurface>
        <div className={styles.filterPanel}>
          <Input
            placeholder="Rechercher…"
            value={search}
            onChange={(_, data) => setSearch(data.value)}
            size="small"
          />
          <div className={styles.filterOptions}>
            {filteredOptions.map((option) => (
              <Checkbox
                key={option.value}
                label={option.label}
                checked={selected.has(option.value)}
                onChange={(_, data) => onChange(option.value, Boolean(data.checked))}
              />
            ))}
          </div>
        </div>
      </PopoverSurface>
    </Popover>
  );
}

function getClosingYear(closingDate: string): number {
  return Number(closingDate.slice(0, 4));
}

export function DashboardPage() {
  const styles = useStyles();
  const { fecFiles, referentielEntries, stats, getBuName } = useAppContext();

  const currentYear = new Date().getFullYear();
  const [endYear, setEndYear] = useState(currentYear);
  const [currentPage, setCurrentPage] = useState(1);

  const visibleYears = useMemo(() => {
    const startYear = endYear - MAX_YEAR_COLUMNS + 1;
    return Array.from({ length: MAX_YEAR_COLUMNS }, (_, index) => startYear + index);
  }, [endYear]);

  const canGoNext = endYear < currentYear;

  const rows = useMemo(
    () =>
      referentielEntries.map((entry) => ({
        id: entry.id,
        siren: entry.siren,
        buId: entry.buId,
        buName: getBuName(entry.buId),
      })),
    [getBuName, referentielEntries],
  );

  const sirenOptions = useMemo(() => {
    const sirens = [...new Set(referentielEntries.map((e) => e.siren))].sort();
    return sirens.map((siren) => ({ value: siren, label: siren }));
  }, [referentielEntries]);

  const buOptions = useMemo(() => {
    const buIds = [...new Set(referentielEntries.map((e) => e.buId))];
    return buIds
      .map((buId) => ({ value: buId, label: getBuName(buId) }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [getBuName, referentielEntries]);

  const [sirenFilter, setSirenFilter] = useState<Set<string>>(
    () => new Set(sirenOptions.map((o) => o.value)),
  );
  const [buFilter, setBuFilter] = useState<Set<string>>(
    () => new Set(buOptions.map((o) => o.value)),
  );

  useEffect(() => {
    setSirenFilter(new Set(sirenOptions.map((o) => o.value)));
  }, [sirenOptions]);

  useEffect(() => {
    setBuFilter(new Set(buOptions.map((o) => o.value)));
  }, [buOptions]);

  const fileIndex = useMemo(() => {
    const index = new Set<string>();
    fecFiles.forEach((file) => {
      index.add(`${file.siren}|${file.buId}|${getClosingYear(file.closingDate)}`);
    });
    return index;
  }, [fecFiles]);

  const filteredRows = useMemo(
    () =>
      rows.filter((row) => sirenFilter.has(row.siren) && buFilter.has(row.buId)),
    [rows, sirenFilter, buFilter],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [currentPage, filteredRows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [sirenFilter, buFilter, endYear]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const toggleFilter = (
    setter: Dispatch<SetStateAction<Set<string>>>,
    value: string,
    checked: boolean,
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(value);
      } else {
        next.delete(value);
      }
      return next;
    });
  };

  const handlePrevYears = () => {
    setEndYear((prev) => prev - MAX_YEAR_COLUMNS);
  };

  const handleNextYears = () => {
    setEndYear((prev) => Math.min(prev + MAX_YEAR_COLUMNS, currentYear));
  };

  const kpiCards = [
    {
      title: 'Fichiers FEC stockés',
      value: stats.totalFec,
      icon: <Document24Regular className={styles.cardIcon} />,
    },
    {
      title: 'SIRENs distincts',
      value: stats.totalSiren,
      icon: <Building24Regular className={styles.cardIcon} />,
    },
    {
      title: 'Business Units',
      value: stats.totalBu,
      icon: <Organization24Regular className={styles.cardIcon} />,
    },
  ];

  return (
    <>
      <div className={styles.cards}>
        {kpiCards.map((card) => (
          <Card key={card.title} className={styles.card}>
            <div className={styles.cardContent}>
              {card.icon}
              <div className={styles.cardText}>
                <span className={styles.cardTitle}>{card.title}</span>
                <span className={styles.cardValue}>{card.value}</span>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <section className={styles.tableSection}>
        <div className={styles.yearNav}>
          <Button
            appearance="subtle"
            icon={<ChevronLeft24Regular />}
            onClick={handlePrevYears}
          >
            Précédent
          </Button>
          <Text size={200}>
            {visibleYears[0]} – {visibleYears[visibleYears.length - 1]}
          </Text>
          <Button
            appearance="subtle"
            icon={<ChevronRight24Regular />}
            iconPosition="after"
            disabled={!canGoNext}
            onClick={handleNextYears}
          >
            Suivant
          </Button>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={`${styles.th} ${styles.thSticky} ${styles.thStickySiren}`}>
                  <div className={styles.headerFilter}>
                    <span>SIREN</span>
                    <ColumnFilter
                      options={sirenOptions}
                      selected={sirenFilter}
                      onChange={(value, checked) =>
                        toggleFilter(setSirenFilter, value, checked)
                      }
                    />
                  </div>
                </th>
                <th className={`${styles.th} ${styles.thSticky} ${styles.thStickyBu}`}>
                  <div className={styles.headerFilter}>
                    <span>BU</span>
                    <ColumnFilter
                      options={buOptions}
                      selected={buFilter}
                      onChange={(value, checked) => toggleFilter(setBuFilter, value, checked)}
                    />
                  </div>
                </th>
                {visibleYears.map((year) => (
                  <th key={year} className={`${styles.th} ${styles.thYear}`}>
                    {year}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((row) => (
                <tr key={row.id}>
                  <td className={`${styles.tdSticky} ${styles.tdStickySiren}`}>
                    {row.siren}
                  </td>
                  <td className={`${styles.tdSticky} ${styles.tdStickyBu}`}>
                    {row.buName}
                  </td>
                  {visibleYears.map((year) => {
                    const exists = fileIndex.has(`${row.siren}|${row.buId}|${year}`);
                    return (
                      <td key={year} className={styles.tdYear}>
                        <div
                          className={exists ? styles.cellPresent : styles.cellMissing}
                          title={
                            exists
                              ? `FEC présent pour ${year}`
                              : `FEC manquant pour ${year}`
                          }
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <Button
            appearance="subtle"
            icon={<ChevronLeft24Regular />}
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => p - 1)}
          >
            Précédent
          </Button>
          <Text size={200}>
            Page {currentPage} sur {totalPages}
          </Text>
          <Button
            appearance="subtle"
            icon={<ChevronRight24Regular />}
            iconPosition="after"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => p + 1)}
          >
            Suivant
          </Button>
        </div>
      </section>
    </>
  );
}
