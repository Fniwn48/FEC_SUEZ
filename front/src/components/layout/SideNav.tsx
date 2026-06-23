import { NavLink } from 'react-router-dom';
import {
  makeStyles,
  mergeClasses,
  tokens,
  Text,
} from '@fluentui/react-components';
import {
  Home24Regular,
  Search24Regular,
  Settings24Regular,
} from '@fluentui/react-icons';
import { useAppContext } from '../../context/AppContext';

const useStyles = makeStyles({
  link: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    textDecoration: 'none',
    color: tokens.colorNeutralForeground2,
    transition: 'background-color 0.15s ease',
    whiteSpace: 'nowrap',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
  },
  linkCollapsed: {
    justifyContent: 'center',
    padding: tokens.spacingVerticalM,
    gap: 0,
  },
  active: {
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
    ':hover': {
      backgroundColor: tokens.colorBrandBackground2Hover,
      color: tokens.colorBrandForeground1,
    },
  },
  labelHidden: {
    display: 'none',
  },
});

const navItems = [
  { to: '/', label: 'Tableau de bord', icon: <Home24Regular />, adminOnly: false },
  { to: '/recherche', label: 'Recherche / Consultation', icon: <Search24Regular />, adminOnly: false },
  { to: '/administration', label: 'Administration', icon: <Settings24Regular />, adminOnly: true },
];

interface SideNavProps {
  expanded: boolean;
}

export function SideNav({ expanded }: SideNavProps) {
  const styles = useStyles();
  const { isAdministrator } = useAppContext();

  const visibleNavItems = navItems.filter(
    (item) => !item.adminOnly || isAdministrator,
  );

  return (
    <>
      {visibleNavItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          title={!expanded ? item.label : ''}
          className={({ isActive }) =>
            mergeClasses(
              styles.link,
              !expanded && styles.linkCollapsed,
              isActive && styles.active,
            )
          }
        >
          {item.icon}
          <Text className={!expanded ? styles.labelHidden : undefined}>{item.label}</Text>
        </NavLink>
      ))}
    </>
  );
}
