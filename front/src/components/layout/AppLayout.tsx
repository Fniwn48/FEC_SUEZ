import { useState } from 'react';
import {
  Avatar,
  Button,
  makeStyles,
  mergeClasses,
  Text,
  Title1,
  tokens,
} from '@fluentui/react-components';
import { useAppContext } from '../../context/AppContext';
import { SideNav } from './SideNav';

const SIDEBAR_WIDTH_EXPANDED = '260px';
const SIDEBAR_WIDTH_COLLAPSED = '56px';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: tokens.colorNeutralBackground2,
  },
  sidebar: {
    width: SIDEBAR_WIDTH_EXPANDED,
    minWidth: SIDEBAR_WIDTH_EXPANDED,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    display: 'flex',
    flexDirection: 'column',
    padding: tokens.spacingVerticalM,
    gap: tokens.spacingVerticalM,
    transitionProperty: 'width, min-width',
    transitionDuration: '0.2s',
    transitionTimingFunction: 'ease',
    overflow: 'hidden',
  },
  sidebarCollapsed: {
    width: SIDEBAR_WIDTH_COLLAPSED,
    minWidth: SIDEBAR_WIDTH_COLLAPSED,
    padding: tokens.spacingVerticalS,
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingBottom: tokens.spacingVerticalM,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    marginBottom: tokens.spacingVerticalXS,
    flexShrink: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
  sidebarHeaderCollapsed: {
    justifyContent: 'center',
    gap: 0,
  },
  menuButton: {
    fontSize: '20px',
    lineHeight: 1,
    minWidth: '36px',
    flexShrink: 0,
  },
  brandTitle: {
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
    flex: 1,
  },
  main: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalXXL}`,
    '@media (max-width: 768px)': {
      padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    },
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    flexShrink: 0,
  },
  userName: {
    whiteSpace: 'nowrap',
    '@media (max-width: 480px)': {
      display: 'none',
    },
  },
  content: {
    flex: 1,
    padding: tokens.spacingHorizontalXXL,
    overflow: 'auto',
    '@media (max-width: 768px)': {
      padding: tokens.spacingHorizontalL,
    },
  },
});

interface AppLayoutProps {
  title: string;
  children: React.ReactNode;
}

export function AppLayout({ title, children }: AppLayoutProps) {
  const styles = useStyles();
  const { currentUser } = useAppContext();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const toggleSidebar = () => {
    setSidebarOpen((open) => !open);
  };

  return (
    <div className={styles.root}>
      <aside
        className={mergeClasses(styles.sidebar, !sidebarOpen && styles.sidebarCollapsed)}
      >
        <div
          className={mergeClasses(
            styles.sidebarHeader,
            !sidebarOpen && styles.sidebarHeaderCollapsed,
          )}
        >
          <Button
            appearance="subtle"
            className={styles.menuButton}
            aria-label={sidebarOpen ? 'Réduire le menu' : 'Ouvrir le menu'}
            onClick={toggleSidebar}
          >
            ☰
          </Button>
          {sidebarOpen && (
            <Text className={styles.brandTitle} size={500} weight="semibold">
              Stockage FEC
            </Text>
          )}
        </div>
        <nav className={styles.nav}>
          <SideNav expanded={sidebarOpen} />
        </nav>
      </aside>
      <div className={styles.main}>
        <header className={styles.header}>
          <Title1>{title}</Title1>
          <div className={styles.headerRight}>
            <Avatar name={currentUser?.name} color="brand" />
            <Text className={styles.userName} weight="semibold">
              {currentUser?.name ?? 'Non connecté'}
            </Text>
          </div>
        </header>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
